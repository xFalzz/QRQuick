import { metric } from "@vercel/functions";

const SCRUB_KEYS_RE = /(password|token|secret|authorization|cookie|apikey|api_key|keyhash)/i;

function scrubObject(input, depth = 0) {
    if (!input || typeof input !== "object" || depth > 3) return input;
    if (Array.isArray(input)) return input.slice(0, 12).map((item) => scrubObject(item, depth + 1));
    const out = {};
    for (const [k, v] of Object.entries(input)) {
        if (SCRUB_KEYS_RE.test(k)) {
            out[k] = "[REDACTED]";
        } else if (typeof v === "string") {
            out[k] = v.slice(0, 240);
        } else if (typeof v === "object" && v !== null) {
            out[k] = scrubObject(v, depth + 1);
        } else {
            out[k] = v;
        }
    }
    return out;
}

/**
 * Emit a low-cardinality Vercel Custom Metric safely (no-op in local/test runtimes).
 */
export function recordMetric(name, value, tags = {}) {
    try {
        if (typeof metric === "function" && Number.isFinite(value)) {
            metric(name, value, tags);
        }
    } catch {
        // Never disrupt request handling if telemetry runtime is unavailable
    }
}

function parseSentryDsn(dsn) {
    if (!dsn) return null;
    try {
        const parsed = new URL(dsn.trim());
        const publicKey = parsed.username;
        const projectId = parsed.pathname.replace(/^\/+/, "");
        if (!publicKey || !projectId) return null;
        return {
            endpoint: `${parsed.protocol}//${parsed.host}/api/${projectId}/envelope/`,
            publicKey,
        };
    } catch {
        return null;
    }
}

export function isSentryConfigured() {
    return Boolean(parseSentryDsn(process.env.SENTRY_DSN));
}

/**
 * Structured production server error capture with secret scrubbing
 * and optional lightweight Sentry envelope forwarding when SENTRY_DSN is set.
 */
export function captureServerError(context, error, metadata = {}) {
    const message = error instanceof Error ? error.message : String(error || "Unknown server error");
    const name = error instanceof Error ? error.name : "Error";
    const safeMeta = scrubObject(metadata);

    const payload = {
        level: "error",
        service: "qrquick",
        context,
        errorName: name,
        message: message.slice(0, 500),
        metadata: safeMeta,
        timestamp: new Date().toISOString(),
    };

    console.error(JSON.stringify(payload));
    recordMetric("qrquick.server.errors", 1, { context: String(context || "unknown").slice(0, 48) });

    const sentry = parseSentryDsn(process.env.SENTRY_DSN);
    if (!sentry) return;

    const eventId = crypto.randomUUID().replace(/-/g, "");
    const header = JSON.stringify({
        event_id: eventId,
        sent_at: payload.timestamp,
        dsn: process.env.SENTRY_DSN.trim(),
    });
    const itemHeader = JSON.stringify({ type: "event" });
    const eventBody = JSON.stringify({
        event_id: eventId,
        level: "error",
        platform: "node",
        environment: process.env.VERCEL_ENV || process.env.NODE_ENV || "production",
        logger: context,
        message: `${context}: ${payload.message}`,
        tags: { context },
        extra: safeMeta,
    });

    fetch(sentry.endpoint, {
        method: "POST",
        headers: {
            "Content-Type": "application/x-sentry-envelope",
            "X-Sentry-Auth": `Sentry sentry_version=7, sentry_key=${sentry.publicKey}, sentry_client=qrquick/5.0`,
        },
        body: `${header}\n${itemHeader}\n${eventBody}`,
        signal: AbortSignal.timeout(2_500),
    }).catch(() => {
        // Non-blocking error telemetry
    });
}
