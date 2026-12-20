/**
 * Pure EMVCo QRIS TLV parser and CRC-16/CCITT-FALSE verifier.
 * Safety invariants:
 * - Never mutates the merchant's raw EMVCo payload string.
 * - Rejects duplicate TLV tags to prevent merchant-name spoofing.
 */

function msg(lang, en, id) {
    return lang === "id" ? id : en;
}

export function computeCrc16CcittFalse(input) {
    let crc = 0xffff;
    const encoder = new TextEncoder();
    const bytes = encoder.encode(input);

    for (let i = 0; i < bytes.length; i += 1) {
        crc ^= bytes[i] << 8;
        for (let bit = 0; bit < 8; bit += 1) {
            if ((crc & 0x8000) !== 0) {
                crc = ((crc << 1) ^ 0x1021) & 0xffff;
            } else {
                crc = (crc << 1) & 0xffff;
            }
        }
    }

    return crc.toString(16).toUpperCase().padStart(4, "0");
}

export function parseEmvTlv(raw) {
    const tags = new Map();
    let idx = 0;
    while (idx + 4 <= raw.length) {
        const tag = raw.slice(idx, idx + 2);
        const lenStr = raw.slice(idx + 2, idx + 4);
        if (!/^\d{2}$/.test(lenStr)) return null;
        const len = Number.parseInt(lenStr, 10);
        const valStart = idx + 4;
        const valEnd = valStart + len;
        if (valEnd > raw.length) return null;
        if (tags.has(tag)) return null; // Reject duplicate TLV tags
        tags.set(tag, raw.slice(valStart, valEnd));
        idx = valEnd;
    }
    if (idx !== raw.length) return null;
    return tags;
}

export function parseAndVerifyQris(rawInput, lang = "en") {
    if (typeof rawInput !== "string") {
        return { valid: false, error: msg(lang, "Empty QR payload.", "Payload QR kosong.") };
    }

    const rawPayload = rawInput.trim();
    if (rawPayload.length < 30 || !rawPayload.startsWith("000201")) {
        return {
            valid: false,
            error: msg(
                lang,
                "Not a valid EMVCo QRIS payload (must start with Payload Format Indicator 000201).",
                "Bukan payload QRIS EMVCo yang valid (harus diawali indikator format 000201).",
            ),
        };
    }

    const tags = parseEmvTlv(rawPayload);
    if (!tags || tags.get("00") !== "01") {
        return {
            valid: false,
            error: msg(
                lang,
                "Malformed or duplicate-tag EMVCo TLV structure.",
                "Struktur TLV EMVCo tidak valid atau memiliki tag duplikat.",
            ),
        };
    }

    const expectedCrc = tags.get("63");
    if (!expectedCrc || expectedCrc.length !== 4 || !rawPayload.endsWith(`6304${expectedCrc}`)) {
        return {
            valid: false,
            error: msg(lang, "Missing or invalid EMVCo CRC-16 field (tag 63).", "Tag checksum CRC-16 EMVCo (tag 63) tidak ditemukan atau tidak valid."),
        };
    }

    const payloadWithoutCrc = rawPayload.slice(0, -4);
    const computedCrc = computeCrc16CcittFalse(payloadWithoutCrc);
    if (computedCrc !== expectedCrc.toUpperCase()) {
        return {
            valid: false,
            crcValid: false,
            error: msg(
                lang,
                `CRC-16 checksum mismatch (expected ${expectedCrc}, computed ${computedCrc}).`,
                `Checksum CRC-16 tidak cocok (tertera ${expectedCrc}, hasil hitung ${computedCrc}).`,
            ),
        };
    }

    let nmid = "";
    const tag51 = tags.get("51");
    if (tag51) {
        const subTags = parseEmvTlv(tag51);
        nmid = subTags?.get("02") || "";
    }
    if (!nmid) {
        for (let t = 26; t <= 45; t += 1) {
            const val = tags.get(String(t));
            if (val) {
                const sub = parseEmvTlv(val);
                const candidate = sub?.get("02");
                if (candidate && candidate.startsWith("ID")) {
                    nmid = candidate;
                    break;
                }
            }
        }
    }

    return {
        valid: true,
        crcValid: true,
        rawPayload,
        countryCode: tags.get("58") || "",
        merchantName: tags.get("59") || "Merchant",
        merchantCity: tags.get("60") || "",
        postalCode: tags.get("61") || "",
        currencyCode: tags.get("53") || "",
        amount: tags.get("54") || "",
        isDynamic: tags.get("01") === "12",
        nmid,
        crc: computedCrc,
    };
}

function encodeTlv(tag, value) {
    const str = String(value);
    return `${tag}${String(str.length).padStart(2, "0")}${str}`;
}

export function buildSampleDemoQris() {
    const tag26 = [
        encodeTlv("00", "ID.CO.DEMO.WWW"),
        encodeTlv("01", "936000000000000000"),
        encodeTlv("02", "ID1020000000001"),
        encodeTlv("03", "UMI"),
    ].join("");
    const tag51 = [
        encodeTlv("00", "ID.CO.QRIS.WWW"),
        encodeTlv("02", "ID1020000000001"),
        encodeTlv("03", "UMI"),
    ].join("");
    const body = [
        encodeTlv("00", "01"),
        encodeTlv("01", "11"),
        encodeTlv("26", tag26),
        encodeTlv("51", tag51),
        encodeTlv("52", "5812"),
        encodeTlv("53", "360"),
        encodeTlv("58", "ID"),
        encodeTlv("59", "KOPI NUSANTARA"),
        encodeTlv("60", "JAKARTA"),
        encodeTlv("61", "12190"),
        "6304",
    ].join("");
    return `${body}${computeCrc16CcittFalse(body)}`;
}
