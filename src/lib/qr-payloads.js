import { appendUtmParams, normalizeUrlInput, validateTargetUrl } from "./url-validation";

function msg(lang, en, id) {
    return lang === "id" ? id : en;
}

export function escapeWifiValue(str = "") {
    return String(str).replace(/([\\;,:"])/g, "\\$1");
}

export function escapeVCardValue(str = "") {
    return String(str)
        .replace(/\\/g, "\\\\")
        .replace(/\r?\n/g, "\\n")
        .replace(/;/g, "\\;")
        .replace(/,/g, "\\,");
}

export function sanitizePhoneDigits(raw = "") {
    return String(raw).replace(/[^\d]/g, "");
}

export function sanitizeTelNumber(raw = "") {
    const trimmed = String(raw).trim();
    const hasPlus = trimmed.startsWith("+");
    const digits = trimmed.replace(/[^\d]/g, "");
    return hasPlus ? `+${digits}` : digits;
}

function formatIcalDate(localDateTimeStr) {
    if (!localDateTimeStr) return "";
    const d = new Date(localDateTimeStr);
    if (Number.isNaN(d.getTime())) return "";
    return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

export function buildAppUrl(platform, rawUrlOrId = "") {
    const val = String(rawUrlOrId).trim();
    if (!val) return "";
    if (/^https?:\/\//i.test(val)) return val;

    if (platform === "android") {
        if (/^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z0-9_]+)+$/.test(val)) {
            return `https://play.google.com/store/apps/details?id=${encodeURIComponent(val)}`;
        }
    }
    if (platform === "ios") {
        const cleanId = val.replace(/^id/i, "");
        if (/^\d{5,15}$/.test(cleanId)) {
            return `https://apps.apple.com/app/id${cleanId}`;
        }
    }
    return normalizeUrlInput(val, { allowImplicitHttps: true });
}

export function buildQrPayload(qrType, forms) {
    switch (qrType) {
        case "url": {
            const normalized = normalizeUrlInput(forms.url?.value || "", { allowImplicitHttps: true });
            return appendUtmParams(normalized, forms.url?.utm);
        }
        case "text":
            return (forms.text?.value || "").trim();
        case "wifi": {
            const rawSsid = forms.wifi?.ssid?.trim() || "";
            if (!rawSsid) return "";
            const ssid = escapeWifiValue(rawSsid);
            const enc = forms.wifi?.encryption || "WPA";
            const pass = enc === "nopass" ? "" : escapeWifiValue(forms.wifi?.password || "");
            const hidden = forms.wifi?.hidden ? "H:true;" : "";
            return `WIFI:T:${enc};S:${ssid};P:${pass};${hidden};`;
        }
        case "whatsapp": {
            const digits = sanitizePhoneDigits(forms.whatsapp?.phone || "");
            if (!digits) return "";
            const msgText = forms.whatsapp?.message?.trim();
            if (!msgText) return `https://wa.me/${digits}`;
            const params = new URLSearchParams({ text: msgText });
            return `https://wa.me/${digits}?${params.toString()}`;
        }
        case "phone": {
            const tel = sanitizeTelNumber(forms.phone?.number || "");
            return tel ? `tel:${tel}` : "";
        }
        case "email": {
            const to = (forms.email?.to || "").trim();
            if (!to) return "";
            // Preserve literal '@' and encode query parameters with %20 (RFC 6068)
            const encodedTo = to
                .split("@")
                .map((part) => encodeURIComponent(part))
                .join("@");
            const queryParts = [];
            if (forms.email?.subject?.trim()) {
                queryParts.push(`subject=${encodeURIComponent(forms.email.subject.trim())}`);
            }
            if (forms.email?.body?.trim()) {
                queryParts.push(`body=${encodeURIComponent(forms.email.body.trim())}`);
            }
            return queryParts.length > 0 ? `mailto:${encodedTo}?${queryParts.join("&")}` : `mailto:${encodedTo}`;
        }
        case "sms": {
            const tel = sanitizeTelNumber(forms.sms?.phone || "");
            if (!tel) return "";
            const msgText = forms.sms?.message?.trim();
            return msgText ? `sms:${tel}?body=${encodeURIComponent(msgText)}` : `sms:${tel}`;
        }
        case "vcard": {
            const v = forms.vcard || {};
            const first = v.firstName?.trim() || "";
            const last = v.lastName?.trim() || "";
            const org = v.organization?.trim() || "";
            const fullName = [first, last].filter(Boolean).join(" ") || org;
            if (!fullName) return "";

            const lines = ["BEGIN:VCARD", "VERSION:3.0"];
            lines.push(`N:${escapeVCardValue(last)};${escapeVCardValue(first)};;;`);
            lines.push(`FN:${escapeVCardValue(fullName)}`);
            if (org) lines.push(`ORG:${escapeVCardValue(org)}`);
            if (v.title?.trim()) lines.push(`TITLE:${escapeVCardValue(v.title.trim())}`);
            if (v.phone?.trim()) lines.push(`TEL;TYPE=CELL:${sanitizeTelNumber(v.phone)}`);
            if (v.email?.trim()) lines.push(`EMAIL:${escapeVCardValue(v.email.trim())}`);
            if (v.address?.trim()) lines.push(`ADR:;;${escapeVCardValue(v.address.trim())};;;;`);
            if (v.website?.trim()) {
                const webCheck = validateTargetUrl(v.website.trim(), { allowImplicitHttps: true });
                if (webCheck.valid) {
                    lines.push(`URL:${escapeVCardValue(webCheck.url)}`);
                }
            }
            if (v.note?.trim()) lines.push(`NOTE:${escapeVCardValue(v.note.trim())}`);
            lines.push("END:VCARD");
            return lines.join("\n");
        }
        case "maps": {
            const loc = forms.maps?.location?.trim() || "";
            if (!loc) return "";
            const label = forms.maps?.label?.trim();
            const queryText = label && !loc.toLowerCase().includes(label.toLowerCase()) ? `${label}, ${loc}` : loc;
            const params = new URLSearchParams({ api: "1", query: queryText });
            return `https://www.google.com/maps/search/?${params.toString()}`;
        }
        case "event": {
            const ev = forms.event || {};
            const title = ev.title?.trim() || "";
            const start = formatIcalDate(ev.start);
            if (!title || !start) return "";
            const end = formatIcalDate(ev.end) || start;
            const lines = [
                "BEGIN:VCALENDAR",
                "VERSION:2.0",
                "BEGIN:VEVENT",
                `SUMMARY:${escapeVCardValue(title)}`,
                `DTSTART:${start}`,
                `DTEND:${end}`,
            ];
            if (ev.location?.trim()) lines.push(`LOCATION:${escapeVCardValue(ev.location.trim())}`);
            if (ev.description?.trim()) lines.push(`DESCRIPTION:${escapeVCardValue(ev.description.trim())}`);
            lines.push("END:VEVENT", "END:VCALENDAR");
            return lines.join("\n");
        }
        case "apps":
            return buildAppUrl(forms.apps?.platform, forms.apps?.url);
        case "pdf":
        case "gdocs":
        case "gdrive":
        case "image":
            return normalizeUrlInput(forms.file?.url || "", { allowImplicitHttps: true });
        default:
            return "";
    }
}

export function isTrackableType(qrType) {
    return ["url", "pdf", "gdocs", "gdrive", "image", "apps"].includes(qrType);
}

export function getFormSectionForType(qrType) {
    if (["pdf", "gdocs", "gdrive", "image"].includes(qrType)) return "file";
    return qrType;
}

export function validateQrForm(qrType, forms, lang = "en") {
    switch (qrType) {
        case "url": {
            const check = validateTargetUrl(forms.url?.value || "", { allowImplicitHttps: true, lang });
            return check.valid ? { valid: true } : { valid: false, message: check.error };
        }
        case "text": {
            const txt = (forms.text?.value || "").trim();
            if (!txt) return { valid: false, message: msg(lang, "Enter text content to encode.", "Masukkan teks yang akan dikodekan.") };
            if (txt.length > 1200) {
                return {
                    valid: false,
                    message: msg(
                        lang,
                        "Keep plain text under 1,200 characters for reliable scanning.",
                        "Batasi teks di bawah 1.200 karakter agar QR mudah dipindai.",
                    ),
                };
            }
            return { valid: true };
        }
        case "wifi": {
            if (!forms.wifi?.ssid?.trim()) {
                return { valid: false, message: msg(lang, "Network name (SSID) is required.", "Nama jaringan (SSID) wajib diisi.") };
            }
            if (forms.wifi?.encryption !== "nopass" && !forms.wifi?.password) {
                return {
                    valid: false,
                    message: msg(
                        lang,
                        "Enter a WiFi password or select No Password.",
                        "Masukkan kata sandi WiFi atau pilih Tanpa Kata Sandi.",
                    ),
                };
            }
            return { valid: true };
        }
        case "whatsapp": {
            const digits = sanitizePhoneDigits(forms.whatsapp?.phone || "");
            if (digits.length < 7 || digits.length > 15) {
                return {
                    valid: false,
                    message: msg(
                        lang,
                        "Enter a valid phone number with country code (e.g. +6281234567890).",
                        "Masukkan nomor WhatsApp valid beserta kode negara (mis. +6281234567890).",
                    ),
                };
            }
            return { valid: true };
        }
        case "phone": {
            const digits = sanitizePhoneDigits(forms.phone?.number || "");
            if (digits.length < 4 || digits.length > 15) {
                return { valid: false, message: msg(lang, "Enter a valid phone number.", "Masukkan nomor telepon yang valid.") };
            }
            return { valid: true };
        }
        case "email": {
            const to = (forms.email?.to || "").trim();
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
                return {
                    valid: false,
                    message: msg(
                        lang,
                        "Enter a valid recipient email address (e.g. hello@example.com).",
                        "Masukkan alamat email penerima yang valid (mis. halo@tokoku.id).",
                    ),
                };
            }
            return { valid: true };
        }
        case "sms": {
            const digits = sanitizePhoneDigits(forms.sms?.phone || "");
            if (digits.length < 4 || digits.length > 15) {
                return { valid: false, message: msg(lang, "Enter a valid recipient phone number.", "Masukkan nomor telepon penerima yang valid.") };
            }
            return { valid: true };
        }
        case "vcard": {
            const hasIdentity = Boolean(forms.vcard?.firstName?.trim() || forms.vcard?.organization?.trim());
            if (!hasIdentity) {
                return {
                    valid: false,
                    message: msg(lang, "Enter at least a first name or organization name.", "Isi minimal nama depan atau nama organisasi."),
                };
            }
            const hasContact = Boolean(forms.vcard?.phone?.trim() || forms.vcard?.email?.trim());
            if (!hasContact) {
                return {
                    valid: false,
                    message: msg(lang, "Enter at least a phone number or email address.", "Isi minimal nomor telepon atau alamat email."),
                };
            }
            if (forms.vcard?.website?.trim()) {
                const webCheck = validateTargetUrl(forms.vcard.website.trim(), { allowImplicitHttps: true, lang });
                if (!webCheck.valid) {
                    return {
                        valid: false,
                        message: msg(lang, `Website: ${webCheck.error}`, `Situs web: ${webCheck.error}`),
                    };
                }
            }
            return { valid: true };
        }
        case "maps":
            return forms.maps?.location?.trim()
                ? { valid: true }
                : {
                      valid: false,
                      message: msg(
                          lang,
                          "Enter an address, place name, or latitude,longitude coordinates.",
                          "Masukkan alamat, nama tempat, atau koordinat lintang,bujur.",
                      ),
                  };
        case "event": {
            if (!forms.event?.title?.trim()) {
                return { valid: false, message: msg(lang, "Event title is required.", "Judul acara wajib diisi.") };
            }
            if (!forms.event?.start) {
                return { valid: false, message: msg(lang, "Start date and time are required.", "Tanggal & waktu mulai wajib diisi.") };
            }
            const startDate = new Date(forms.event.start);
            if (Number.isNaN(startDate.getTime())) {
                return { valid: false, message: msg(lang, "Start date and time are invalid.", "Format tanggal & waktu mulai tidak valid.") };
            }
            if (forms.event?.end) {
                const endDate = new Date(forms.event.end);
                if (Number.isNaN(endDate.getTime()) || endDate < startDate) {
                    return {
                        valid: false,
                        message: msg(lang, "End time must be after the start time.", "Waktu selesai harus setelah waktu mulai."),
                    };
                }
            }
            return { valid: true };
        }
        case "apps": {
            const built = buildAppUrl(forms.apps?.platform, forms.apps?.url);
            const check = validateTargetUrl(built, { lang });
            return check.valid
                ? { valid: true }
                : {
                      valid: false,
                      message: msg(
                          lang,
                          "Enter a valid app URL, Android package ID (com.example.app), or numeric iOS App ID.",
                          "Masukkan URL aplikasi, Android package ID (com.example.app), atau iOS App ID numerik yang valid.",
                      ),
                  };
        }
        case "pdf":
        case "gdocs":
        case "gdrive":
        case "image": {
            const check = validateTargetUrl(forms.file?.url || "", { allowImplicitHttps: true, lang });
            return check.valid ? { valid: true } : { valid: false, message: check.error };
        }
        default:
            return { valid: false, message: msg(lang, "Unsupported QR type.", "Tipe QR tidak didukung.") };
    }
}
