"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, Eye, EyeOff } from "lucide-react";
import { useLang } from "@/components/LanguageProvider";

function Field({ id, label, hint, required = false, rightLabel = null, children }) {
    return (
        <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
                <label htmlFor={id} className="block text-sm font-medium text-[var(--ink-primary)]">
                    {label}
                    {required ? (
                        <span className="ml-1 text-[var(--status-danger)]" aria-hidden="true">
                            *
                        </span>
                    ) : null}
                </label>
                {rightLabel}
            </div>
            {hint ? (
                <p id={`${id}-hint`} className="text-xs text-[var(--ink-secondary)]">
                    {hint}
                </p>
            ) : null}
            {children}
        </div>
    );
}

export default function QrFormFields({ qrType, forms, onUpdateSection, qrMode, dynamicOptions, onUpdateDynamic }) {
    const { pick } = useLang();
    const [showWifiPass, setShowWifiPass] = useState(false);
    const [showUtm, setShowUtm] = useState(false);

    const renderDynamicFields = () => {
        if (qrMode !== "dynamic") return null;
        return (
            <div className="animate-fade-slide-in mt-4 space-y-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Field
                        id="dynamic-slug"
                        label={pick("Custom alias (optional)", "Alias kustom (opsional)")}
                        hint={pick(
                            "3-40 letters, numbers, hyphens, or underscores.",
                            "3-40 huruf, angka, tanda hubung, atau garis bawah.",
                        )}
                    >
                        <div className="flex items-center">
                            <span className="inline-flex min-h-11 items-center rounded-l-lg border border-r-0 border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 font-mono text-xs text-[var(--ink-secondary)]">
                                /
                            </span>
                            <input
                                id="dynamic-slug"
                                type="text"
                                className="qr-input rounded-l-none font-mono text-sm"
                                placeholder={pick("summer-menu", "menu-promo")}
                                value={dynamicOptions.customSlug}
                                onChange={(e) => onUpdateDynamic({ customSlug: e.target.value })}
                                aria-describedby="dynamic-slug-hint"
                            />
                        </div>
                    </Field>

                    <Field
                        id="dynamic-label"
                        label={pick("Campaign label (optional)", "Label kampanye (opsional)")}
                        hint={pick(
                            "Helps identify this code in History and Tracking.",
                            "Membantu mengenali kode ini di Riwayat dan Pelacakan.",
                        )}
                    >
                        <input
                            id="dynamic-label"
                            type="text"
                            className="qr-input"
                            placeholder={pick("Table tent #1", "Meja Kasir #1")}
                            value={dynamicOptions.label}
                            onChange={(e) => onUpdateDynamic({ label: e.target.value })}
                            aria-describedby="dynamic-label-hint"
                        />
                    </Field>
                </div>
                <Field
                    id="dynamic-expires"
                    label={pick("Expiration date & time (optional)", "Tanggal & waktu kedaluwarsa (opsional)")}
                    hint={pick(
                        "Leave blank to keep the link active indefinitely.",
                        "Kosongkan agar link tetap aktif tanpa batas waktu.",
                    )}
                >
                    <input
                        id="dynamic-expires"
                        type="datetime-local"
                        className="qr-input text-sm"
                        value={dynamicOptions.expiresAt || ""}
                        onChange={(e) => onUpdateDynamic({ expiresAt: e.target.value })}
                        aria-describedby="dynamic-expires-hint"
                    />
                </Field>
            </div>
        );
    };

    switch (qrType) {
        case "url":
            return (
                <div className="space-y-4">
                    <Field
                        id="qr-url-input"
                        label={pick("Destination URL", "URL Tujuan")}
                        hint={pick(
                            "Include https:// or enter a domain like example.com/menu.",
                            "Sertakan https:// atau ketik domain seperti tokoku.id/menu.",
                        )}
                        required
                    >
                        <input
                            id="qr-url-input"
                            type="url"
                            inputMode="url"
                            autoComplete="url"
                            required
                            className="qr-input"
                            placeholder={pick("https://example.com/menu", "https://tokoku.id/menu")}
                            value={forms.url.value}
                            onChange={(e) => onUpdateSection("url", { value: e.target.value })}
                            aria-describedby="qr-url-input-hint"
                        />
                    </Field>

                    <div className="border-t border-[var(--border-hairline)] pt-3">
                        <button
                            type="button"
                            onClick={() => setShowUtm((v) => !v)}
                            aria-expanded={showUtm}
                            className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-[var(--brand-accent)] hover:underline"
                        >
                            {showUtm ? (
                                <ChevronUp className="h-4 w-4" aria-hidden="true" />
                            ) : (
                                <ChevronDown className="h-4 w-4" aria-hidden="true" />
                            )}
                            {pick("UTM campaign parameters (optional)", "Parameter kampanye UTM (opsional)")}
                        </button>
                        {showUtm ? (
                            <div className="animate-fade-slide-in mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                                <Field id="utm-source" label="utm_source">
                                    <input
                                        id="utm-source"
                                        type="text"
                                        className="qr-input text-sm"
                                        placeholder={pick("flyer", "brosur")}
                                        value={forms.url.utm.source}
                                        onChange={(e) =>
                                            onUpdateSection("url", { utm: { ...forms.url.utm, source: e.target.value } })
                                        }
                                    />
                                </Field>
                                <Field id="utm-medium" label="utm_medium">
                                    <input
                                        id="utm-medium"
                                        type="text"
                                        className="qr-input text-sm"
                                        placeholder="qr"
                                        value={forms.url.utm.medium}
                                        onChange={(e) =>
                                            onUpdateSection("url", { utm: { ...forms.url.utm, medium: e.target.value } })
                                        }
                                    />
                                </Field>
                                <Field id="utm-campaign" label="utm_campaign">
                                    <input
                                        id="utm-campaign"
                                        type="text"
                                        className="qr-input text-sm"
                                        placeholder={pick("launch-2026", "promo-2026")}
                                        value={forms.url.utm.campaign}
                                        onChange={(e) =>
                                            onUpdateSection("url", { utm: { ...forms.url.utm, campaign: e.target.value } })
                                        }
                                    />
                                </Field>
                            </div>
                        ) : null}
                    </div>
                    {renderDynamicFields()}
                </div>
            );

        case "text":
            return (
                <Field
                    id="qr-text-input"
                    label={pick("Plain text content", "Konten teks biasa")}
                    hint={pick(
                        "Encoded directly offline. Keep under 300 characters for easiest scanning.",
                        "Dikodekan langsung secara offline. Usahakan di bawah 300 karakter agar mudah dipindai.",
                    )}
                    required
                    rightLabel={
                        <span className="font-mono text-xs tabular-nums text-[var(--ink-secondary)]">
                            {(forms.text.value || "").length} / 1200
                        </span>
                    }
                >
                    <textarea
                        id="qr-text-input"
                        rows={4}
                        required
                        maxLength={1200}
                        className="qr-input min-h-28 resize-y"
                        placeholder={pick("Enter a promo code, note, or instructions...", "Masukkan kode promo, catatan, atau petunjuk...")}
                        value={forms.text.value}
                        onChange={(e) => onUpdateSection("text", { value: e.target.value })}
                        aria-describedby="qr-text-input-hint"
                    />
                </Field>
            );

        case "wifi":
            return (
                <div className="space-y-4">
                    <Field
                        id="wifi-ssid"
                        label={pick("Network Name (SSID)", "Nama Jaringan WiFi (SSID)")}
                        hint={pick(
                            "Exact WiFi name shown on your router (case-sensitive).",
                            "Nama persis WiFi di router Anda (membedakan huruf besar/kecil).",
                        )}
                        required
                    >
                        <input
                            id="wifi-ssid"
                            type="text"
                            required
                            className="qr-input"
                            placeholder="CoffeeShop_Guest"
                            value={forms.wifi.ssid}
                            onChange={(e) => onUpdateSection("wifi", { ssid: e.target.value })}
                            aria-describedby="wifi-ssid-hint"
                        />
                    </Field>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <Field id="wifi-encryption" label={pick("Security type", "Jenis keamanan")}>
                            <select
                                id="wifi-encryption"
                                className="qr-input"
                                value={forms.wifi.encryption}
                                onChange={(e) => onUpdateSection("wifi", { encryption: e.target.value })}
                            >
                                <option value="WPA">WPA / WPA2 / WPA3</option>
                                <option value="WEP">{pick("WEP (Legacy)", "WEP (Lama)")}</option>
                                <option value="nopass">{pick("No Password (Open)", "Tanpa Kata Sandi (Terbuka)")}</option>
                            </select>
                        </Field>

                        {forms.wifi.encryption !== "nopass" ? (
                            <Field id="wifi-password" label={pick("WiFi Password", "Kata Sandi WiFi")} required>
                                <div className="relative">
                                    <input
                                        id="wifi-password"
                                        type={showWifiPass ? "text" : "password"}
                                        required
                                        className="qr-input pr-12"
                                        placeholder={pick("Enter WiFi password", "Masukkan kata sandi WiFi")}
                                        value={forms.wifi.password}
                                        onChange={(e) => onUpdateSection("wifi", { password: e.target.value })}
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowWifiPass((v) => !v)}
                                        aria-label={
                                            showWifiPass
                                                ? pick("Hide password", "Sembunyikan kata sandi")
                                                : pick("Show password", "Tampilkan kata sandi")
                                        }
                                        className="absolute right-1 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-md text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                                    >
                                        {showWifiPass ? (
                                            <EyeOff className="h-4 w-4" aria-hidden="true" />
                                        ) : (
                                            <Eye className="h-4 w-4" aria-hidden="true" />
                                        )}
                                    </button>
                                </div>
                            </Field>
                        ) : null}
                    </div>

                    <label htmlFor="wifi-hidden" className="inline-flex min-h-11 items-center gap-2.5 text-sm text-[var(--ink-primary)]">
                        <input
                            id="wifi-hidden"
                            type="checkbox"
                            className="h-4 w-4 accent-[var(--brand-solid)]"
                            checked={forms.wifi.hidden}
                            onChange={(e) => onUpdateSection("wifi", { hidden: e.target.checked })}
                        />
                        {pick("Hidden network (SSID is not broadcast)", "Jaringan tersembunyi (SSID tidak disiarkan)")}
                    </label>
                </div>
            );

        case "whatsapp":
            return (
                <div className="space-y-4">
                    <Field
                        id="wa-phone"
                        label={pick("WhatsApp number (with country code)", "Nomor WhatsApp (dengan kode negara)")}
                        hint={pick(
                            "Symbols like + or dashes are cleaned automatically (example: +6281234567890).",
                            "Simbol seperti + atau tanda hubung dibersihkan otomatis (contoh: +6281234567890).",
                        )}
                        required
                    >
                        <input
                            id="wa-phone"
                            type="tel"
                            inputMode="tel"
                            autoComplete="tel"
                            required
                            className="qr-input font-mono"
                            placeholder="+6281234567890"
                            value={forms.whatsapp.phone}
                            onChange={(e) => onUpdateSection("whatsapp", { phone: e.target.value })}
                            aria-describedby="wa-phone-hint"
                        />
                    </Field>
                    <Field id="wa-message" label={pick("Pre-filled message (optional)", "Pesan otomatis (opsional)")}>
                        <textarea
                            id="wa-message"
                            rows={3}
                            className="qr-input min-h-24 resize-y"
                            placeholder={pick("Hi, I would like to ask about...", "Halo, saya ingin bertanya tentang...")}
                            value={forms.whatsapp.message}
                            onChange={(e) => onUpdateSection("whatsapp", { message: e.target.value })}
                        />
                    </Field>
                </div>
            );

        case "phone":
            return (
                <Field
                    id="tel-number"
                    label={pick("Phone number", "Nomor telepon")}
                    hint={pick(
                        "Include country code for international callers.",
                        "Sertakan kode negara agar bisa dihubungi dari luar negeri.",
                    )}
                    required
                >
                    <input
                        id="tel-number"
                        type="tel"
                        inputMode="tel"
                        autoComplete="tel"
                        required
                        className="qr-input font-mono"
                        placeholder="+6281234567890"
                        value={forms.phone.number}
                        onChange={(e) => onUpdateSection("phone", { number: e.target.value })}
                        aria-describedby="tel-number-hint"
                    />
                </Field>
            );

        case "email":
            return (
                <div className="space-y-4">
                    <Field
                        id="email-to"
                        label={pick("Recipient email", "Email penerima")}
                        hint={pick("Format: name@example.com", "Format: nama@tokoku.id")}
                        required
                    >
                        <input
                            id="email-to"
                            type="email"
                            inputMode="email"
                            autoComplete="email"
                            required
                            className="qr-input"
                            placeholder={pick("hello@example.com", "halo@tokoku.id")}
                            value={forms.email.to}
                            onChange={(e) => onUpdateSection("email", { to: e.target.value })}
                            aria-describedby="email-to-hint"
                        />
                    </Field>
                    <Field id="email-subject" label={pick("Subject (optional)", "Subjek (opsional)")}>
                        <input
                            id="email-subject"
                            type="text"
                            className="qr-input"
                            placeholder={pick("Project inquiry", "Permintaan penawaran")}
                            value={forms.email.subject}
                            onChange={(e) => onUpdateSection("email", { subject: e.target.value })}
                        />
                    </Field>
                    <Field id="email-body" label={pick("Message body (optional)", "Isi pesan (opsional)")}>
                        <textarea
                            id="email-body"
                            rows={3}
                            className="qr-input min-h-24 resize-y"
                            placeholder={pick("Write a starting message...", "Tulis pesan pembuka...")}
                            value={forms.email.body}
                            onChange={(e) => onUpdateSection("email", { body: e.target.value })}
                        />
                    </Field>
                </div>
            );

        case "sms":
            return (
                <div className="space-y-4">
                    <Field id="sms-phone" label={pick("Phone number", "Nomor telepon")} required>
                        <input
                            id="sms-phone"
                            type="tel"
                            inputMode="tel"
                            autoComplete="tel"
                            required
                            className="qr-input font-mono"
                            placeholder="+6281234567890"
                            value={forms.sms.phone}
                            onChange={(e) => onUpdateSection("sms", { phone: e.target.value })}
                        />
                    </Field>
                    <Field id="sms-message" label={pick("Message (optional)", "Pesan SMS (opsional)")}>
                        <textarea
                            id="sms-message"
                            rows={3}
                            className="qr-input min-h-24 resize-y"
                            placeholder={pick("Optional starter text", "Teks pembuka opsional")}
                            value={forms.sms.message}
                            onChange={(e) => onUpdateSection("sms", { message: e.target.value })}
                        />
                    </Field>
                </div>
            );

        case "vcard":
            return (
                <div className="space-y-4">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <Field
                            id="vc-first"
                            label={pick("First name", "Nama depan")}
                            hint={pick(
                                "First name or organization is required.",
                                "Nama depan atau nama organisasi wajib diisi.",
                            )}
                        >
                            <input
                                id="vc-first"
                                type="text"
                                autoComplete="given-name"
                                className="qr-input"
                                placeholder="Rina"
                                value={forms.vcard.firstName}
                                onChange={(e) => onUpdateSection("vcard", { firstName: e.target.value })}
                                aria-describedby="vc-first-hint"
                            />
                        </Field>
                        <Field id="vc-last" label={pick("Last name (optional)", "Nama belakang (opsional)")}>
                            <input
                                id="vc-last"
                                type="text"
                                autoComplete="family-name"
                                className="qr-input"
                                placeholder="Pratama"
                                value={forms.vcard.lastName}
                                onChange={(e) => onUpdateSection("vcard", { lastName: e.target.value })}
                            />
                        </Field>
                    </div>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <Field id="vc-org" label={pick("Organization / Store", "Perusahaan / Toko")}>
                            <input
                                id="vc-org"
                                type="text"
                                autoComplete="organization"
                                className="qr-input"
                                placeholder="Kopi Nusantara"
                                value={forms.vcard.organization}
                                onChange={(e) => onUpdateSection("vcard", { organization: e.target.value })}
                            />
                        </Field>
                        <Field id="vc-title" label={pick("Role / Title", "Jabatan / Peran")}>
                            <input
                                id="vc-title"
                                type="text"
                                autoComplete="organization-title"
                                className="qr-input"
                                placeholder={pick("Founder", "Pendiri")}
                                value={forms.vcard.title}
                                onChange={(e) => onUpdateSection("vcard", { title: e.target.value })}
                            />
                        </Field>
                    </div>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <Field
                            id="vc-phone"
                            label={pick("Phone", "Telepon")}
                            hint={pick("Phone or email is required.", "Telepon atau email wajib diisi.")}
                        >
                            <input
                                id="vc-phone"
                                type="tel"
                                inputMode="tel"
                                autoComplete="tel"
                                className="qr-input font-mono"
                                placeholder="+6281234567890"
                                value={forms.vcard.phone}
                                onChange={(e) => onUpdateSection("vcard", { phone: e.target.value })}
                                aria-describedby="vc-phone-hint"
                            />
                        </Field>
                        <Field id="vc-email" label="Email">
                            <input
                                id="vc-email"
                                type="email"
                                inputMode="email"
                                autoComplete="email"
                                className="qr-input"
                                placeholder="rina@kopinusantara.id"
                                value={forms.vcard.email}
                                onChange={(e) => onUpdateSection("vcard", { email: e.target.value })}
                            />
                        </Field>
                    </div>
                    <Field id="vc-website" label={pick("Website (optional)", "Situs web (opsional)")}>
                        <input
                            id="vc-website"
                            type="url"
                            inputMode="url"
                            className="qr-input"
                            placeholder="https://kopinusantara.id"
                            value={forms.vcard.website}
                            onChange={(e) => onUpdateSection("vcard", { website: e.target.value })}
                        />
                    </Field>
                    <Field id="vc-address" label={pick("Address (optional)", "Alamat (opsional)")}>
                        <input
                            id="vc-address"
                            type="text"
                            autoComplete="street-address"
                            className="qr-input"
                            placeholder="Jl. Kemang Raya No. 12, Jakarta"
                            value={forms.vcard.address}
                            onChange={(e) => onUpdateSection("vcard", { address: e.target.value })}
                        />
                    </Field>
                    <Field id="vc-note" label={pick("Note (optional)", "Catatan (opsional)")}>
                        <input
                            id="vc-note"
                            type="text"
                            maxLength={200}
                            className="qr-input"
                            placeholder={pick("Available Mon-Fri 09:00-17:00", "Tersedia Senin-Jumat 09.00-17.00")}
                            value={forms.vcard.note || ""}
                            onChange={(e) => onUpdateSection("vcard", { note: e.target.value })}
                        />
                    </Field>
                </div>
            );

        case "maps":
            return (
                <div className="space-y-4">
                    <Field
                        id="maps-location"
                        label={pick("Address or coordinates", "Alamat atau koordinat")}
                        hint={pick("Opens directly in HTTPS Google Maps.", "Langsung terbuka di Google Maps HTTPS.")}
                        required
                    >
                        <input
                            id="maps-location"
                            type="text"
                            required
                            className="qr-input"
                            placeholder={pick("-6.2088, 106.8456 or Monas, Jakarta", "-6.2088, 106.8456 atau Monas, Jakarta")}
                            value={forms.maps.location}
                            onChange={(e) => onUpdateSection("maps", { location: e.target.value })}
                            aria-describedby="maps-location-hint"
                        />
                    </Field>
                    <Field id="maps-label" label={pick("Place name / label (optional)", "Nama tempat / label (opsional)")}>
                        <input
                            id="maps-label"
                            type="text"
                            className="qr-input"
                            placeholder={pick("Main Entrance", "Pintu Masuk Utama")}
                            value={forms.maps.label}
                            onChange={(e) => onUpdateSection("maps", { label: e.target.value })}
                        />
                    </Field>
                </div>
            );

        case "event":
            return (
                <div className="space-y-4">
                    <Field id="ev-title" label={pick("Event title", "Judul acara")} required>
                        <input
                            id="ev-title"
                            type="text"
                            required
                            className="qr-input"
                            placeholder={pick("Product Design Meetup", "Lokakarya Desain Produk")}
                            value={forms.event.title}
                            onChange={(e) => onUpdateSection("event", { title: e.target.value })}
                        />
                    </Field>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <Field id="ev-start" label={pick("Start date & time", "Tanggal & waktu mulai")} required>
                            <input
                                id="ev-start"
                                type="datetime-local"
                                required
                                className="qr-input"
                                value={forms.event.start}
                                onChange={(e) => onUpdateSection("event", { start: e.target.value })}
                            />
                        </Field>
                        <Field id="ev-end" label={pick("End date & time (optional)", "Tanggal & waktu selesai (opsional)")}>
                            <input
                                id="ev-end"
                                type="datetime-local"
                                className="qr-input"
                                value={forms.event.end}
                                onChange={(e) => onUpdateSection("event", { end: e.target.value })}
                            />
                        </Field>
                    </div>
                    <Field id="ev-location" label={pick("Location (optional)", "Lokasi acara (opsional)")}>
                        <input
                            id="ev-location"
                            type="text"
                            className="qr-input"
                            placeholder="Hall B, Jakarta Convention Center"
                            value={forms.event.location}
                            onChange={(e) => onUpdateSection("event", { location: e.target.value })}
                        />
                    </Field>
                    <Field id="ev-desc" label={pick("Description (optional)", "Deskripsi singkat (opsional)")}>
                        <textarea
                            id="ev-desc"
                            rows={2}
                            maxLength={300}
                            className="qr-input min-h-20 resize-y"
                            placeholder={pick("Agenda notes or registration info...", "Catatan agenda atau info registrasi...")}
                            value={forms.event.description || ""}
                            onChange={(e) => onUpdateSection("event", { description: e.target.value })}
                        />
                    </Field>
                </div>
            );

        case "apps":
            return (
                <div className="space-y-4">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <Field id="apps-platform" label={pick("Platform", "Platform")}>
                            <select
                                id="apps-platform"
                                className="qr-input"
                                value={forms.apps.platform}
                                onChange={(e) => onUpdateSection("apps", { platform: e.target.value })}
                            >
                                <option value="web">{pick("Direct App URL", "URL Aplikasi Langsung")}</option>
                                <option value="android">{pick("Android (Play Store Package ID or URL)", "Android (Package ID Play Store atau URL)")}</option>
                                <option value="ios">{pick("iOS (App Store Numeric ID or URL)", "iOS (ID Numerik App Store atau URL)")}</option>
                            </select>
                        </Field>
                        <Field
                            id="apps-url"
                            label={pick("App URL or Store ID", "URL Aplikasi atau ID Toko")}
                            hint={
                                forms.apps.platform === "android"
                                    ? pick("Example: com.whatsapp or full Play Store URL", "Contoh: com.whatsapp atau URL lengkap Play Store")
                                    : forms.apps.platform === "ios"
                                      ? pick("Example: 310633997 or full App Store URL", "Contoh: 310633997 atau URL lengkap App Store")
                                      : pick("Example: https://app.example.com", "Contoh: https://app.tokoku.id")
                            }
                            required
                        >
                            <input
                                id="apps-url"
                                type="text"
                                required
                                className="qr-input"
                                placeholder={
                                    forms.apps.platform === "android"
                                        ? "com.example.app"
                                        : forms.apps.platform === "ios"
                                          ? "310633997"
                                          : "https://app.example.com"
                                }
                                value={forms.apps.url}
                                onChange={(e) => onUpdateSection("apps", { url: e.target.value })}
                                aria-describedby="apps-url-hint"
                            />
                        </Field>
                    </div>
                    {renderDynamicFields()}
                </div>
            );

        case "pdf":
        case "gdrive":
        case "image": {
            const labels = {
                pdf: {
                    label: pick("Hosted PDF URL", "URL File PDF Online"),
                    hint: pick(
                        "Paste a direct link to your PDF (Google Drive, Dropbox, website, or menu link).",
                        "Tempel tautan langsung ke file PDF Anda (Google Drive, Dropbox, situs web, atau menu).",
                    ),
                    placeholder: "https://example.com/menu.pdf",
                },
                gdrive: {
                    label: pick("Google Drive, Docs, or Slides URL", "URL Google Drive, Docs, atau Slides"),
                    hint: pick(
                        "Make sure sharing is set to 'Anyone with the link can view'.",
                        "Pastikan izin berbagi diatur ke 'Siapa saja yang memiliki link dapat melihat'.",
                    ),
                    placeholder: "https://drive.google.com/file/d/...",
                },
                image: {
                    label: pick("Hosted Image URL", "URL Gambar Online"),
                    hint: pick(
                        "Images cannot be stored inside raw QR dots (max 2.9 KB). Paste a hosted image URL instead.",
                        "Gambar tidak bisa disimpan di dalam titik QR mentah (maks 2,9 KB). Tempel tautan gambar yang sudah online.",
                    ),
                    placeholder: "https://example.com/poster.jpg",
                },
            }[qrType];

            return (
                <div className="space-y-4">
                    <Field id="file-url" label={labels.label} hint={labels.hint} required>
                        <input
                            id="file-url"
                            type="url"
                            inputMode="url"
                            required
                            className="qr-input"
                            placeholder={labels.placeholder}
                            value={forms.file.url}
                            onChange={(e) => onUpdateSection("file", { url: e.target.value })}
                            aria-describedby="file-url-hint"
                        />
                    </Field>
                    {renderDynamicFields()}
                </div>
            );
        }

        default:
            return null;
    }
}
