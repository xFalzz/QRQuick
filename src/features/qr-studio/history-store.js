const STORAGE_KEY = "qrquick_history_v2";
const MAX_ITEMS = 30;
const EMPTY_ARRAY = [];

let cachedRaw = null;
let cachedItems = EMPTY_ARRAY;

function emitHistoryChange() {
    if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("qrquick-history-change"));
    }
}

export function subscribeHistory(listener) {
    if (typeof window === "undefined") return () => {};
    const handleStorage = (event) => {
        if (!event.key || event.key === STORAGE_KEY) listener();
    };
    window.addEventListener("qrquick-history-change", listener);
    window.addEventListener("storage", handleStorage);
    return () => {
        window.removeEventListener("qrquick-history-change", listener);
        window.removeEventListener("storage", handleStorage);
    };
}

export function loadHistory() {
    if (typeof window === "undefined") return EMPTY_ARRAY;
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) {
            cachedRaw = null;
            cachedItems = EMPTY_ARRAY;
            return EMPTY_ARRAY;
        }
        if (raw === cachedRaw) return cachedItems;
        const parsed = JSON.parse(raw);
        cachedRaw = raw;
        cachedItems = Array.isArray(parsed) ? parsed : EMPTY_ARRAY;
        return cachedItems;
    } catch {
        return EMPTY_ARRAY;
    }
}

export function saveHistory(items) {
    if (typeof window === "undefined") return;
    try {
        const serialized = JSON.stringify(items.slice(0, MAX_ITEMS));
        localStorage.setItem(STORAGE_KEY, serialized);
        cachedRaw = serialized;
        cachedItems = items.slice(0, MAX_ITEMS);
        emitHistoryChange();
    } catch {
        // Ignore storage blocked / quota errors
    }
}

export function addHistoryEntry(entry) {
    const existing = loadHistory();
    const deduped = existing.filter((item) => {
        if (entry.shortLink && item.shortLink === entry.shortLink) return false;
        if (!entry.shortLink && item.encodedValue === entry.encodedValue && item.qrType === entry.qrType) return false;
        return true;
    });
    const next = [entry, ...deduped].slice(0, MAX_ITEMS);
    saveHistory(next);
    return next;
}

export function updateHistoryEntry(shortLink, patch) {
    const existing = loadHistory();
    const next = existing.map((item) =>
        item.shortLink === shortLink ? { ...item, ...patch, updatedAt: new Date().toISOString() } : item,
    );
    saveHistory(next);
    return next;
}

export function removeHistoryEntry(id) {
    const existing = loadHistory();
    const next = existing.filter((item) => item.id !== id && item.shortLink !== id);
    saveHistory(next);
    return next;
}

export function findEditTokenByShortCode(shortCode) {
    if (!shortCode) return null;
    const match = loadHistory().find((item) => item.shortLink === shortCode && item.editToken);
    return match ? match.editToken : null;
}
