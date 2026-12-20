function parseHex(hex) {
    if (typeof hex !== "string") return null;
    const clean = hex.trim().replace(/^#/, "");
    if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
    return [
        parseInt(clean.slice(0, 2), 16),
        parseInt(clean.slice(2, 4), 16),
        parseInt(clean.slice(4, 6), 16),
    ];
}

export function getRelativeLuminance(hex) {
    const rgb = parseHex(hex);
    if (!rgb) return 0;
    const [r, g, b] = rgb.map((v) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function getContrastRatio(fgHex, bgHex) {
    const l1 = getRelativeLuminance(fgHex);
    const l2 = getRelativeLuminance(bgHex);
    const lighter = Math.max(l1, l2);
    const darker = Math.min(l1, l2);
    return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

export function isValidHexColor(hex) {
    return typeof hex === "string" && /^#[0-9a-fA-F]{6}$/.test(hex.trim());
}

export function evaluateScannability({
    dotsColor = "#141413",
    bgColor = "#ffffff",
    cornerColor = "#141413",
    transparentBg = false,
    payloadLength = 0,
    lang = "en",
}) {
    const effectiveBg = transparentBg ? "#ffffff" : bgColor;
    const dotContrast = getContrastRatio(dotsColor, effectiveBg);
    const cornerContrast = getContrastRatio(cornerColor, effectiveBg);
    const minContrast = Math.min(dotContrast, cornerContrast);

    const dotLum = getRelativeLuminance(dotsColor);
    const bgLum = getRelativeLuminance(effectiveBg);

    const isId = lang === "id";
    const issues = [];
    let status = "good";

    if (minContrast < 3.0) {
        status = "danger";
        issues.push(
            isId
                ? `Kontras terlalu rendah (${minContrast}:1). Sebagian besar kamera akan gagal memindai QR ini.`
                : `Very low contrast (${minContrast}:1). Most cameras will fail to scan this QR code.`,
        );
    } else if (minContrast < 4.5) {
        status = "warning";
        issues.push(
            isId
                ? `Kontras sedang (${minContrast}:1). Gunakan minimal 4.5:1 agar hasil cetak mudah dipindai.`
                : `Moderate contrast (${minContrast}:1). Aim for at least 4.5:1 for reliable print scanning.`,
        );
    }

    if (!transparentBg && dotLum > bgLum) {
        status = status === "danger" ? "danger" : "warning";
        issues.push(
            isId
                ? "Modul terang di atas latar gelap (QR terbalik) bisa gagal terbaca di kamera lama."
                : "Light modules on a dark background (inverted QR) can fail on older scanners.",
        );
    }

    if (payloadLength > 320) {
        if (status === "good") status = "warning";
        issues.push(
            isId
                ? `Kepadatan data tinggi (${payloadLength} karakter). Gunakan mode Short Link Dinamis agar pola QR lebih renggang dan cepat dipindai.`
                : `High data density (${payloadLength} chars). Use Dynamic Short Link mode for a cleaner, faster-scanning pattern.`,
        );
    }

    return {
        status,
        contrastRatio: minContrast,
        issues,
    };
}
