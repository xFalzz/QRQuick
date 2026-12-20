import { describe, expect, it } from "vitest";
import {
    appendUtmParams,
    extractShortCodeFromInput,
    validateCustomSlug,
    validateTargetUrl,
} from "../src/lib/url-validation.js";
import {
    generateEditToken,
    generateShortCode,
    hashLinkPassword,
    hashToken,
    parseUserAgent,
    verifyLinkPassword,
    verifyTokenHash,
} from "../src/lib/security.js";
import { buildAppUrl, buildQrPayload, validateQrForm } from "../src/lib/qr-payloads.js";
import { evaluateScannability, getContrastRatio } from "../src/lib/qr-scannability.js";
import { buildSampleDemoQris, parseAndVerifyQris } from "../src/lib/qris.js";
import { extractJsonFromModelText } from "../src/lib/gemini.js";

describe("URL & Slug Security Validation", () => {
    it("blocks dangerous schemes, SSRF targets, and self-redirect loops", () => {
        expect(validateTargetUrl("javascript:alert(1)").valid).toBe(false);
        expect(validateTargetUrl("data:text/html,<script>alert(1)</script>").valid).toBe(false);
        expect(validateTargetUrl("http://127.0.0.1:3000/admin").valid).toBe(false);
        expect(validateTargetUrl("http://169.254.169.254/latest/meta-data").valid).toBe(false);
        expect(validateTargetUrl("http://localhost:5432").valid).toBe(false);
        expect(validateTargetUrl("https://qrquicks.vercel.app/abc123").valid).toBe(false);
    });

    it("normalizes and accepts safe public http/https URLs", () => {
        const res = validateTargetUrl("example.com/menu", { allowImplicitHttps: true });
        expect(res.valid).toBe(true);
        expect(res.url).toBe("https://example.com/menu");
    });

    it("enforces exact origin matching and blocks domain prefix spoofing", () => {
        const spoofed = extractShortCodeFromInput("https://qrquicks.vercel.app.evil.tld/abc12345");
        expect(spoofed.ok).toBe(false);
        expect(spoofed.reason).toBe("external_domain");

        const validUrl = extractShortCodeFromInput("https://qrquicks.vercel.app/promo-2026");
        expect(validUrl.ok).toBe(true);
        expect(validUrl.shortCode).toBe("promo-2026");

        const directCode = extractShortCodeFromInput("promo-2026");
        expect(directCode.ok).toBe(true);
        expect(directCode.shortCode).toBe("promo-2026");
    });

    it("rejects reserved multi-page routes and malformed custom slugs", () => {
        for (const reserved of [
            "api",
            "robots.txt",
            "studio",
            "shorten",
            "track",
            "bulk",
            "qris",
            "ai",
            "developers",
            "pricing",
            "security",
            "report",
            "login",
            "register",
            "dashboard",
            "billing",
            "account",
        ]) {
            expect(validateCustomSlug(reserved).valid).toBe(false);
        }
        expect(validateCustomSlug("ab").valid).toBe(false);
        expect(validateCustomSlug("summer-menu_2026").valid).toBe(true);
    });

    it("appends UTM parameters safely via URLSearchParams", () => {
        const out = appendUtmParams("https://shop.example.com/promo?ref=1", {
            source: "poster",
            medium: "qr",
            campaign: "ramadan",
        });
        expect(out).toBe("https://shop.example.com/promo?ref=1&utm_source=poster&utm_medium=qr&utm_campaign=ramadan");
    });
});

describe("Crypto & Analytics Security Helpers", () => {
    it("generates CSPRNG 8+ char codes and verifies hashed edit tokens", () => {
        const code = generateShortCode(8);
        expect(code).toMatch(/^[2-9A-HJ-NP-Za-km-z]{8}$/);

        const token = generateEditToken();
        const hashed = hashToken(token);
        expect(verifyTokenHash(token, hashed)).toBe(true);
        expect(verifyTokenHash("wrong-token", hashed)).toBe(false);
    });

    it("hashes and verifies link passwords using scrypt + timingSafeEqual", () => {
        const hash = hashLinkPassword("SecretPass2026!");
        expect(hash).toContain(":");
        expect(verifyLinkPassword("SecretPass2026!", hash)).toBe(true);
        expect(verifyLinkPassword("WrongPass!", hash)).toBe(false);
        expect(verifyLinkPassword("", hash)).toBe(false);
    });

    it("detects bots and mobile/desktop user agents accurately", () => {
        expect(parseUserAgent("Googlebot/2.1").isBot).toBe(true);
        const ios = parseUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/605.1");
        expect(ios.isBot).toBe(false);
        expect(ios.deviceType).toBe("mobile");
        expect(ios.os).toBe("iOS");
    });
});

describe("QR Payload Builders & Sanitizers", () => {
    it("sanitizes WhatsApp numbers with + and spaces", () => {
        const payload = buildQrPayload("whatsapp", {
            whatsapp: { phone: "+62 812-3456-7890", message: "Halo kopi" },
        });
        expect(payload).toBe("https://wa.me/6281234567890?text=Halo+kopi");
    });

    it("escapes WiFi special characters and handles hidden networks", () => {
        const payload = buildQrPayload("wifi", {
            wifi: { ssid: "Cafe;Main:1", password: "p@ss\\;word", encryption: "WPA", hidden: true },
        });
        expect(payload).toBe("WIFI:T:WPA;S:Cafe\\;Main\\:1;P:p@ss\\\\\\;word;H:true;;");
    });

    it("supports single-name/organization vCard without empty fields", () => {
        const vcard = { firstName: "", lastName: "", organization: "Kopi Nusantara", phone: "+628123456789" };
        expect(validateQrForm("vcard", { vcard }).valid).toBe(true);
        const payload = buildQrPayload("vcard", { vcard });
        expect(payload).toContain("FN:Kopi Nusantara");
        expect(payload).toContain("ORG:Kopi Nusantara");
        expect(payload).not.toContain("EMAIL:");
    });

    it("builds HTTPS Maps URL with label and platform-aware App Store URLs", () => {
        const maps = buildQrPayload("maps", { maps: { location: "-6.2088,106.8456", label: "Kopi HQ" } });
        expect(maps.startsWith("https://www.google.com/maps/search/")).toBe(true);
        expect(maps).toContain("Kopi+HQ");

        expect(buildAppUrl("android", "com.whatsapp")).toBe(
            "https://play.google.com/store/apps/details?id=com.whatsapp",
        );
        expect(buildAppUrl("ios", "310633997")).toBe("https://apps.apple.com/app/id310633997");
    });
});

describe("EMVCo QRIS CRC-16/CCITT-FALSE Verifier", () => {
    const validQris = buildSampleDemoQris();

    it("verifies a valid EMVCo QRIS string and preserves rawPayload byte-for-byte", () => {
        const res = parseAndVerifyQris(validQris);
        expect(res.valid).toBe(true);
        expect(res.crcValid).toBe(true);
        expect(res.rawPayload).toBe(validQris);
        expect(res.merchantName).toBe("KOPI NUSANTARA");
        expect(res.merchantCity).toBe("JAKARTA");
        expect(res.nmid).toBe("ID1020000000001");
    });

    it("rejects tampered QRIS payloads whose CRC-16 checksum does not match", () => {
        const tampered = validQris.replace("KOPI NUSANTARA", "KOPI PALSU XXX");
        const res = parseAndVerifyQris(tampered);
        expect(res.valid).toBe(false);
        expect(res.crcValid).toBe(false);
    });

    it("rejects non-EMVCo strings", () => {
        expect(parseAndVerifyQris("https://example.com").valid).toBe(false);
    });
});

describe("Gemini AI JSON Extraction Safety", () => {
    it("extracts valid JSON from raw and markdown-fenced model output", () => {
        expect(extractJsonFromModelText('{"ok":true,"n":3}')).toEqual({ ok: true, n: 3 });
        expect(extractJsonFromModelText('Here you go:\n```json\n{"dotsColor":"#141413"}\n```')).toEqual({
            dotsColor: "#141413",
        });
        expect(extractJsonFromModelText("not json at all")).toBeNull();
    });
});

describe("WCAG Contrast & QR Scannability Guardrail", () => {
    it("flags low-contrast and inverted QR color combinations", () => {
        expect(getContrastRatio("#141413", "#ffffff")).toBeGreaterThan(15);

        const low = evaluateScannability({ dotsColor: "#dddddd", bgColor: "#ffffff", cornerColor: "#dddddd" });
        expect(low.status).toBe("danger");

        const inverted = evaluateScannability({ dotsColor: "#ffffff", bgColor: "#141413", cornerColor: "#ffffff" });
        expect(inverted.status).toBe("warning");

        const good = evaluateScannability({ dotsColor: "#1D4ED8", bgColor: "#ffffff", cornerColor: "#141413" });
        expect(good.status).toBe("good");
    });
});
