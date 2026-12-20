import { NextResponse } from "next/server";
import { authenticateApiKey, hasRequiredScopes } from "@/lib/api-keys";
import { captureServerError, recordMetric } from "@/lib/monitoring";
import { getPrisma } from "@/lib/prisma";
import { buildQrPayload } from "@/lib/qr-payloads";
import { evaluateScannability } from "@/lib/qr-scannability";
import { parseAndVerifyQris } from "@/lib/qris";
import { generateShortCode, isJsonContentType } from "@/lib/security";
import { screenUrlSafety } from "@/lib/url-safety";
import {
    getCanonicalBaseUrl,
    isValidShortCodeParam,
    validateCustomSlug,
    validateTargetUrl,
} from "@/lib/url-validation";

const MCP_PROTOCOL_VERSION = "2025-03-26";
const SERVER_INFO = {
    name: "qrquick-mcp",
    version: "5.0.0",
};

const MCP_TOOLS = [
    {
        name: "create_short_link",
        description:
            "Create a validated, anti-phishing-screened dynamic QRQuick short link in PostgreSQL. Requires scopes: mcp:use, links:write.",
        inputSchema: {
            type: "object",
            properties: {
                longLink: { type: "string", description: "Destination https:// or http:// URL." },
                customSlug: { type: "string", description: "Optional 3-40 character custom alias." },
                label: { type: "string", description: "Optional campaign or QR label." },
                maxClicks: { type: "integer", description: "Optional maximum scan/click cap." },
            },
            required: ["longLink"],
        },
    },
    {
        name: "list_links",
        description:
            "List dynamic short links belonging to the authenticated API key account or workspace. Requires scopes: mcp:use, links:read.",
        inputSchema: {
            type: "object",
            properties: {
                search: { type: "string", description: "Optional search string matching slug, label, or URL." },
                limit: { type: "integer", description: "Number of links to return (1-50, default 15)." },
            },
        },
    },
    {
        name: "get_link_stats",
        description:
            "Inspect 30-day scan telemetry and device/country breakdown for a QRQuick short code. Requires scopes: mcp:use, stats:read.",
        inputSchema: {
            type: "object",
            properties: {
                shortCode: { type: "string", description: "The short slug (e.g. launch-2026)." },
            },
            required: ["shortCode"],
        },
    },
    {
        name: "generate_qr_payload",
        description:
            "Generate a standards-compliant static QR payload string (URL, WiFi, WhatsApp, vCard, Email, Event, Maps) and verify WCAG optical contrast.",
        inputSchema: {
            type: "object",
            properties: {
                type: {
                    type: "string",
                    enum: ["url", "text", "wifi", "whatsapp", "vcard", "email", "phone", "sms", "maps", "event"],
                },
                data: { type: "object", description: "Structured fields matching the selected QR type." },
                dotsColor: { type: "string", description: "Optional foreground hex color (default #141413)." },
                bgColor: { type: "string", description: "Optional paper background hex color (default #FFFFFF)." },
            },
            required: ["type", "data"],
        },
    },
    {
        name: "verify_qris_payload",
        description:
            "Validate an Indonesian EMVCo QRIS string using CRC-16/CCITT-FALSE and extract Merchant Name, City, and NMID without altering the payload.",
        inputSchema: {
            type: "object",
            properties: {
                payload: { type: "string", description: "Raw EMVCo QRIS payload starting with 000201." },
            },
            required: ["payload"],
        },
    },
];

function jsonRpcOk(id, result) {
    return NextResponse.json(
        { jsonrpc: "2.0", id: id ?? null, result },
        { status: 200, headers: { "Cache-Control": "no-store" } },
    );
}

function jsonRpcErr(id, code, message, httpStatus = 200) {
    return NextResponse.json(
        { jsonrpc: "2.0", id: id ?? null, error: { code, message } },
        { status: httpStatus, headers: { "Cache-Control": "no-store" } },
    );
}

function toolTextResult(data, isError = false) {
    return {
        isError,
        content: [
            {
                type: "text",
                text: typeof data === "string" ? data : JSON.stringify(data, null, 2),
            },
        ],
    };
}

export async function GET() {
    const baseUrl = getCanonicalBaseUrl();
    return NextResponse.json(
        {
            protocol: "Model Context Protocol (Streamable HTTP JSON-RPC 2.0)",
            protocolVersion: MCP_PROTOCOL_VERSION,
            server: SERVER_INFO,
            endpoint: `${baseUrl}/api/mcp`,
            authentication: "Authorization: Bearer qrq_live_... (create scoped API key in /dashboard)",
            tools: MCP_TOOLS.map((t) => ({ name: t.name, description: t.description })),
        },
        { status: 200, headers: { "Cache-Control": "public, max-age=300" } },
    );
}

export async function POST(request) {
    if (!isJsonContentType(request.headers)) {
        return jsonRpcErr(null, -32600, "Content-Type must be application/json.", 415);
    }

    let rpc;
    try {
        rpc = await request.json();
    } catch {
        return jsonRpcErr(null, -32700, "Parse error: invalid JSON body.", 400);
    }

    if (!rpc || typeof rpc !== "object" || rpc.jsonrpc !== "2.0" || typeof rpc.method !== "string") {
        return jsonRpcErr(rpc?.id ?? null, -32600, "Invalid JSON-RPC 2.0 request.", 400);
    }

    const { id, method, params = {} } = rpc;

    // Lifecycle methods allowed for discovery/handshake
    if (method === "initialize") {
        return jsonRpcOk(id, {
            protocolVersion: MCP_PROTOCOL_VERSION,
            capabilities: { tools: {} },
            serverInfo: SERVER_INFO,
        });
    }

    if (method === "notifications/initialized") {
        return new NextResponse(null, { status: 202 });
    }

    if (method === "ping") {
        return jsonRpcOk(id, {});
    }

    if (method === "tools/list") {
        return jsonRpcOk(id, { tools: MCP_TOOLS });
    }

    if (method !== "tools/call") {
        return jsonRpcErr(id, -32601, `Method not found: ${method}`);
    }

    // All tool executions require a valid scoped QRQuick API key with mcp:use
    const auth = await authenticateApiKey(request.headers, ["mcp:use"]);
    if (!auth.ok) {
        return jsonRpcErr(id, -32001, auth.message, auth.status);
    }

    const toolName = String(params?.name || "");
    const args = params?.arguments && typeof params.arguments === "object" ? params.arguments : {};

    try {
        if (toolName === "verify_qris_payload") {
            const res = parseAndVerifyQris(String(args.payload || ""));
            recordMetric("qrquick.mcp.tool_calls", 1, { tool: toolName, outcome: res.valid ? "success" : "invalid" });
            return jsonRpcOk(id, toolTextResult(res, !res.valid));
        }

        if (toolName === "generate_qr_payload") {
            const type = String(args.type || "url");
            const data = args.data && typeof args.data === "object" ? args.data : {};
            const formState = {
                url: type === "url" ? String(data.url || "") : "",
                text: type === "text" ? String(data.text || "") : "",
                wifi: type === "wifi" ? data : {},
                whatsapp: type === "whatsapp" ? data : {},
                vcard: type === "vcard" ? data : {},
                email: type === "email" ? data : {},
                phone: type === "phone" ? String(data.phone || "") : "",
                sms: type === "sms" ? data : {},
                maps: type === "maps" ? data : {},
                event: type === "event" ? data : {},
            };
            const payload = buildQrPayload(type, formState);
            const scannability = evaluateScannability({
                dotsColor: args.dotsColor || "#141413",
                cornerColor: args.dotsColor || "#141413",
                bgColor: args.bgColor || "#FFFFFF",
                payloadLength: payload.length,
            });
            recordMetric("qrquick.mcp.tool_calls", 1, { tool: toolName, outcome: payload ? "success" : "empty" });
            return jsonRpcOk(
                id,
                toolTextResult(
                    {
                        type,
                        payload,
                        scannability,
                    },
                    !payload,
                ),
            );
        }

        if (toolName === "list_links") {
            if (!hasRequiredScopes(auth.scopes, ["links:read"])) {
                return jsonRpcOk(id, toolTextResult({ error: "API key requires links:read scope." }, true));
            }
            const limit = Math.min(50, Math.max(1, Number(args.limit || 15)));
            const search = String(args.search || "").trim();
            const baseWhere = auth.workspaceId ? { workspaceId: auth.workspaceId } : { userId: auth.userId };
            const where = search
                ? {
                      ...baseWhere,
                      OR: [
                          { shortLink: { contains: search, mode: "insensitive" } },
                          { label: { contains: search, mode: "insensitive" } },
                          { longLink: { contains: search, mode: "insensitive" } },
                      ],
                  }
                : baseWhere;

            const rows = await getPrisma().link.findMany({
                where,
                take: limit,
                orderBy: { createdAt: "desc" },
                select: {
                    shortLink: true,
                    longLink: true,
                    label: true,
                    clicks: true,
                    isActive: true,
                    createdAt: true,
                },
            });

            const baseUrl = getCanonicalBaseUrl();
            recordMetric("qrquick.mcp.tool_calls", 1, { tool: toolName, outcome: "success" });
            return jsonRpcOk(
                id,
                toolTextResult({
                    count: rows.length,
                    links: rows.map((r) => ({ ...r, shortUrl: `${baseUrl}/${r.shortLink}` })),
                }),
            );
        }

        if (toolName === "get_link_stats") {
            if (!hasRequiredScopes(auth.scopes, ["stats:read"])) {
                return jsonRpcOk(id, toolTextResult({ error: "API key requires stats:read scope." }, true));
            }
            const shortCode = String(args.shortCode || "").trim();
            if (!isValidShortCodeParam(shortCode)) {
                return jsonRpcOk(id, toolTextResult({ error: "Invalid shortCode format." }, true));
            }

            const prisma = getPrisma();
            const link = await prisma.link.findUnique({
                where: { shortLink: shortCode },
                select: {
                    id: true,
                    shortLink: true,
                    longLink: true,
                    label: true,
                    clicks: true,
                    isActive: true,
                    userId: true,
                    workspaceId: true,
                },
            });

            const allowed = link && (auth.workspaceId ? link.workspaceId === auth.workspaceId : link.userId === auth.userId);
            if (!allowed) {
                return jsonRpcOk(id, toolTextResult({ error: "Link not found in this API key scope." }, true));
            }

            const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
            const events = await prisma.scanEvent.findMany({
                where: { linkId: link.id, scannedAt: { gte: since } },
                select: { deviceType: true, country: true, visitorHash: true },
                take: 2500,
            });
            const unique30d = new Set(events.map((e) => e.visitorHash).filter(Boolean)).size;
            recordMetric("qrquick.mcp.tool_calls", 1, { tool: toolName, outcome: "success" });
            return jsonRpcOk(
                id,
                toolTextResult({
                    shortCode: link.shortLink,
                    shortUrl: `${getCanonicalBaseUrl()}/${link.shortLink}`,
                    longLink: link.longLink,
                    label: link.label,
                    isActive: link.isActive,
                    totalClicks: link.clicks,
                    scansLast30Days: events.length,
                    uniqueVisitors30Days: unique30d,
                }),
            );
        }

        if (toolName === "create_short_link") {
            if (!hasRequiredScopes(auth.scopes, ["links:write"])) {
                return jsonRpcOk(id, toolTextResult({ error: "API key requires links:write scope." }, true));
            }
            const urlCheck = validateTargetUrl(String(args.longLink || ""), { allowImplicitHttps: true });
            if (!urlCheck.valid) {
                return jsonRpcOk(id, toolTextResult({ error: urlCheck.error }, true));
            }
            const safety = await screenUrlSafety(urlCheck.url);
            if (!safety.safe) {
                recordMetric("qrquick.safety.blocked", 1, { category: safety.category || "phishing" });
                return jsonRpcOk(id, toolTextResult({ error: safety.reason, code: safety.code }, true));
            }
            const slugCheck = validateCustomSlug(args.customSlug ?? null);
            if (!slugCheck.valid) {
                return jsonRpcOk(id, toolTextResult({ error: slugCheck.error }, true));
            }

            const shortLink = slugCheck.slug || generateShortCode(8);
            const maxClicks =
                args.maxClicks !== undefined && args.maxClicks !== null
                    ? Math.min(1_000_000, Math.max(1, Number.parseInt(String(args.maxClicks), 10) || 1))
                    : null;

            const created = await getPrisma().link.create({
                data: {
                    shortLink,
                    longLink: urlCheck.url,
                    label: args.label ? String(args.label).trim().slice(0, 120) : null,
                    maxClicks,
                    qrType: "shortener",
                    userId: auth.userId,
                    workspaceId: auth.workspaceId || null,
                    isActive: true,
                },
                select: {
                    shortLink: true,
                    longLink: true,
                    label: true,
                    maxClicks: true,
                    createdAt: true,
                },
            });

            recordMetric("qrquick.mcp.tool_calls", 1, { tool: toolName, outcome: "success" });
            return jsonRpcOk(
                id,
                toolTextResult({
                    ...created,
                    shortUrl: `${getCanonicalBaseUrl()}/${created.shortLink}`,
                }),
            );
        }

        return jsonRpcErr(id, -32602, `Unknown MCP tool: ${toolName}`);
    } catch (error) {
        if (error?.code === "P2002") {
            return jsonRpcOk(id, toolTextResult({ error: "Custom slug is already taken." }, true));
        }
        captureServerError("api.mcp.tool_call", error, { toolName });
        recordMetric("qrquick.mcp.tool_calls", 1, { tool: toolName || "unknown", outcome: "error" });
        return jsonRpcOk(id, toolTextResult({ error: "Tool execution failed on server." }, true));
    }
}
