"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, Eye, EyeOff } from "lucide-react";

function Field({ id, label, hint, required = false, children }) {
    return (
        <div className="space-y-1.5">
            <label htmlFor={id} className="block text-sm font-medium text-[var(--ink-primary)]">
                {label}
                {required ? <span className="ml-1 text-[var(--status-danger)]" aria-hidden="true">*</span> : null}
            </label>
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
    const [showWifiPass, setShowWifiPass] = useState(false);
    const [showUtm, setShowUtm] = useState(false);

    const renderDynamicFields = () => {
        if (qrMode !== "dynamic") return null;
        return (
            <div className="mt-4 space-y-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Field
                        id="dynamic-slug"
                        label="Custom alias (optional)"
                        hint="3-40 letters, numbers, hyphens, or underscores."
                    >
                        <div className="flex items-center">
                            <span className="inline-flex min-h-11 items-center rounded-l-lg border border-r-0 border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 font-mono text-xs text-[var(--ink-secondary)]">
                                /
                            </span>
                            <input
                                id="dynamic-slug"
                                type="text"
                                className="qr-input rounded-l-none font-mono text-sm"
                                placeholder="summer-menu"
                                value={dynamicOptions.customSlug}
                                onChange={(e) => onUpdateDynamic({ customSlug: e.target.value })}
                                aria-describedby="dynamic-slug-hint"
                            />
                        </div>
                    </Field>

                    <Field
                        id="dynamic-label"
                        label="Campaign label (optional)"
                        hint="Helps identify this code in History and Tracking."
                    >
                        <input
                            id="dynamic-label"
                            type="text"
                            className="qr-input"
                            placeholder="Table tent #1"
                            value={dynamicOptions.label}
                            onChange={(e) => onUpdateDynamic({ label: e.target.value })}
                            aria-describedby="dynamic-label-hint"
                        />
                    </Field>
                </div>
                <Field
                    id="dynamic-expires"
                    label="Expiration date & time (optional)"
                    hint="Leave blank to keep the link active indefinitely."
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
                        label="Destination URL"
                        hint="Include https:// or enter a domain like example.com/menu."
                        required
                    >
                        <input
                            id="qr-url-input"
                            type="url"
                            inputMode="url"
                            autoComplete="url"
                            required
                            className="qr-input"
                            placeholder="https://example.com/menu"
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
                            {showUtm ? <ChevronUp className="h-4 w-4" aria-hidden="true" /> : <ChevronDown className="h-4 w-4" aria-hidden="true" />}
                            UTM campaign parameters (optional)
                        </button>
                        {showUtm ? (
                            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                                <Field id="utm-source" label="utm_source">
                                    <input
                                        id="utm-source"
                                        type="text"
                                        className="qr-input text-sm"
                                        placeholder="flyer"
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
                                        placeholder="launch-2026"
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
                    label="Plain text content"
                    hint="Encoded directly offline. Keep under 300 characters for easiest scanning."
                    required
                >
                    <textarea
                        id="qr-text-input"
                        rows={4}
                        required
                        maxLength={1200}
                        className="qr-input min-h-28 resize-y"
                        placeholder="Enter a promo code, note, or instructions..."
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
                        label="Network Name (SSID)"
                        hint="Exact WiFi name shown on your router (case-sensitive)."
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
                        <Field id="wifi-encryption" label="Security type">
                            <select
                                id="wifi-encryption"
                                className="qr-input"
                                value={forms.wifi.encryption}
                                onChange={(e) => onUpdateSection("wifi", { encryption: e.target.value })}
                            >
                                <option value="WPA">WPA / WPA2 / WPA3</option>
                                <option value="WEP">WEP (Legacy)</option>
                                <option value="nopass">No Password (Open)</option>
                            </select>
                        </Field>

                        {forms.wifi.encryption !== "nopass" ? (
                            <Field id="wifi-password" label="WiFi Password" required>
                                <div className="relative">
                                    <input
                                        id="wifi-password"
                                        type={showWifiPass ? "text" : "password"}
                                        required
                                        className="qr-input pr-12"
                                        placeholder="Enter WiFi password"
                                        value={forms.wifi.password}
                                        onChange={(e) => onUpdateSection("wifi", { password: e.target.value })}
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowWifiPass((v) => !v)}
                                        aria-label={showWifiPass ? "Hide password" : "Show password"}
                                        className="absolute right-1 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-md text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                                    >
                                        {showWifiPass ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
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
                        Hidden network (SSID is not broadcast)
                    </label>
                </div>
            );

        case "whatsapp":
            return (
                <div className="space-y-4">
                    <Field
                        id="wa-phone"
                        label="WhatsApp number (with country code)"
                        hint="Symbols like + or dashes are cleaned automatically (example: +6281234567890)."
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
                    <Field id="wa-message" label="Pre-filled message (optional)">
                        <textarea
                            id="wa-message"
                            rows={3}
                            className="qr-input min-h-24 resize-y"
                            placeholder="Hi, I would like to ask about..."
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
                    label="Phone number"
                    hint="Include country code for international callers."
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
                    <Field id="email-to" label="Recipient email" hint="Format: name@example.com" required>
                        <input
                            id="email-to"
                            type="email"
                            inputMode="email"
                            autoComplete="email"
                            required
                            className="qr-input"
                            placeholder="hello@example.com"
                            value={forms.email.to}
                            onChange={(e) => onUpdateSection("email", { to: e.target.value })}
                            aria-describedby="email-to-hint"
                        />
                    </Field>
                    <Field id="email-subject" label="Subject (optional)">
                        <input
                            id="email-subject"
                            type="text"
                            className="qr-input"
                            placeholder="Project inquiry"
                            value={forms.email.subject}
                            onChange={(e) => onUpdateSection("email", { subject: e.target.value })}
                        />
                    </Field>
                    <Field id="email-body" label="Message body (optional)">
                        <textarea
                            id="email-body"
                            rows={3}
                            className="qr-input min-h-24 resize-y"
                            placeholder="Write a starting message..."
                            value={forms.email.body}
                            onChange={(e) => onUpdateSection("email", { body: e.target.value })}
                        />
                    </Field>
                </div>
            );

        case "sms":
            return (
                <div className="space-y-4">
                    <Field id="sms-phone" label="Phone number" required>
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
                    <Field id="sms-message" label="Message (optional)">
                        <textarea
                            id="sms-message"
                            rows={3}
                            className="qr-input min-h-24 resize-y"
                            placeholder="Optional starter text"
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
                        <Field id="vc-first" label="First name" hint="First name or organization is required.">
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
                        <Field id="vc-last" label="Last name (optional)">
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
                        <Field id="vc-org" label="Organization / Store">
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
                        <Field id="vc-title" label="Role / Title">
                            <input
                                id="vc-title"
                                type="text"
                                autoComplete="organization-title"
                                className="qr-input"
                                placeholder="Founder"
                                value={forms.vcard.title}
                                onChange={(e) => onUpdateSection("vcard", { title: e.target.value })}
                            />
                        </Field>
                    </div>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <Field id="vc-phone" label="Phone" hint="Phone or email is required.">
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
                    <Field id="vc-website" label="Website (optional)">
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
                    <Field id="vc-address" label="Address (optional)">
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
                </div>
            );

        case "maps":
            return (
                <div className="space-y-4">
                    <Field
                        id="maps-location"
                        label="Address or coordinates"
                        hint="Opens directly in HTTPS Google Maps."
                        required
                    >
                        <input
                            id="maps-location"
                            type="text"
                            required
                            className="qr-input"
                            placeholder="-6.2088, 106.8456 or Monas, Jakarta"
                            value={forms.maps.location}
                            onChange={(e) => onUpdateSection("maps", { location: e.target.value })}
                            aria-describedby="maps-location-hint"
                        />
                    </Field>
                    <Field id="maps-label" label="Place name / label (optional)">
                        <input
                            id="maps-label"
                            type="text"
                            className="qr-input"
                            placeholder="Main Entrance"
                            value={forms.maps.label}
                            onChange={(e) => onUpdateSection("maps", { label: e.target.value })}
                        />
                    </Field>
                </div>
            );

        case "event":
            return (
                <div className="space-y-4">
                    <Field id="ev-title" label="Event title" required>
                        <input
                            id="ev-title"
                            type="text"
                            required
                            className="qr-input"
                            placeholder="Product Design Meetup"
                            value={forms.event.title}
                            onChange={(e) => onUpdateSection("event", { title: e.target.value })}
                        />
                    </Field>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <Field id="ev-start" label="Start date & time" required>
                            <input
                                id="ev-start"
                                type="datetime-local"
                                required
                                className="qr-input"
                                value={forms.event.start}
                                onChange={(e) => onUpdateSection("event", { start: e.target.value })}
                            />
                        </Field>
                        <Field id="ev-end" label="End date & time (optional)">
                            <input
                                id="ev-end"
                                type="datetime-local"
                                className="qr-input"
                                value={forms.event.end}
                                onChange={(e) => onUpdateSection("event", { end: e.target.value })}
                            />
                        </Field>
                    </div>
                    <Field id="ev-location" label="Location (optional)">
                        <input
                            id="ev-location"
                            type="text"
                            className="qr-input"
                            placeholder="Hall B, Jakarta Convention Center"
                            value={forms.event.location}
                            onChange={(e) => onUpdateSection("event", { location: e.target.value })}
                        />
                    </Field>
                </div>
            );

        case "apps":
            return (
                <div className="space-y-4">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <Field id="apps-platform" label="Platform">
                            <select
                                id="apps-platform"
                                className="qr-input"
                                value={forms.apps.platform}
                                onChange={(e) => onUpdateSection("apps", { platform: e.target.value })}
                            >
                                <option value="web">Direct App URL</option>
                                <option value="android">Android (Play Store Package ID or URL)</option>
                                <option value="ios">iOS (App Store Numeric ID or URL)</option>
                            </select>
                        </Field>
                        <Field
                            id="apps-url"
                            label="App URL or Store ID"
                            hint={
                                forms.apps.platform === "android"
                                    ? "Example: com.whatsapp or full Play Store URL"
                                    : forms.apps.platform === "ios"
                                      ? "Example: 310633997 or full App Store URL"
                                      : "Example: https://app.example.com"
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
                    label: "Hosted PDF URL",
                    hint: "Paste a direct link to your PDF (Google Drive, Dropbox, website, or menu link).",
                    placeholder: "https://example.com/menu.pdf",
                },
                gdrive: {
                    label: "Google Drive, Docs, or Slides URL",
                    hint: "Make sure sharing is set to 'Anyone with the link can view'.",
                    placeholder: "https://drive.google.com/file/d/...",
                },
                image: {
                    label: "Hosted Image URL",
                    hint: "Images cannot be stored inside raw QR dots (max 2.9 KB). Paste a hosted image URL instead.",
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
