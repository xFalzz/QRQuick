import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs) {
    return twMerge(clsx(inputs));
}

/**
 * Neutralizes CSV formula injection (=, +, -, @, tab, CR) and quotes per RFC 4180.
 */
export function escapeCsvCell(value) {
    let str = String(value ?? "");
    if (/^[\t\r ]*[=+\-@]/.test(str)) {
        str = `'${str}`;
    }
    return `"${str.replace(/"/g, '""')}"`;
}

/**
 * Safely parses JSON from a Fetch Response without throwing SyntaxError on 413/502 HTML bodies.
 */
export async function safeReadJson(response) {
    try {
        const text = await response.text();
        if (!text) return null;
        return JSON.parse(text);
    } catch {
        return null;
    }
}

/**
 * Triggers a browser blob download and defers object-URL revocation so Safari/Firefox never abort large downloads.
 */
export function triggerBlobDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/**
 * Returns "auto" if the user prefers reduced motion, otherwise "smooth".
 */
export function getPreferredScrollBehavior() {
    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
        return "auto";
    }
    return "smooth";
}
