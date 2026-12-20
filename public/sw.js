const CACHE_NAME = "qrquick-pwa-v5";
const OFFLINE_URL = "/offline";
const PRECACHE_URLS = [
    OFFLINE_URL,
    "/favicon/favicon-32x32.png",
    "/favicon/android-chrome-192x192.png",
    "/favicon/android-chrome-512x512.png",
    "/favicon/apple-touch-icon.png",
];

const BYPASS_PREFIXES = [
    "/api/",
    "/dashboard",
    "/admin",
    "/login",
    "/register",
    "/forgot-password",
    "/reset-password",
    "/invite",
    "/_vercel/",
];

self.addEventListener("install", (event) => {
    event.waitUntil(
        caches
            .open(CACHE_NAME)
            .then((cache) => cache.addAll(PRECACHE_URLS))
            .then(() => self.skipWaiting()),
    );
});

self.addEventListener("activate", (event) => {
    event.waitUntil(
        caches
            .keys()
            .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
            .then(() => self.clients.claim()),
    );
});

self.addEventListener("fetch", (event) => {
    const { request } = event;
    if (request.method !== "GET") return;

    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return;
    if (BYPASS_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) return;

    // Navigation requests: network-first with cached fallback -> /offline
    if (request.mode === "navigate") {
        event.respondWith(
            fetch(request)
                .then((response) => {
                    if (response.ok && (url.pathname === "/" || url.pathname === "/studio" || url.pathname === "/qris" || url.pathname === "/bulk")) {
                        const clone = response.clone();
                        caches.open(CACHE_NAME).then((cache) => cache.put(request, clone)).catch(() => {});
                    }
                    return response;
                })
                .catch(async () => {
                    const cached = await caches.match(request);
                    if (cached) return cached;
                    return caches.match(OFFLINE_URL);
                }),
        );
        return;
    }

    // Static assets (Next static chunks, icons, fonts): cache-first with background refresh
    if (
        url.pathname.startsWith("/_next/static/") ||
        url.pathname.startsWith("/favicon/")
    ) {
        event.respondWith(
            caches.match(request).then((cached) => {
                const networkFetch = fetch(request)
                    .then((response) => {
                        if (response.ok) {
                            const clone = response.clone();
                            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone)).catch(() => {});
                        }
                        return response;
                    })
                    .catch(() => cached);
                return cached || networkFetch;
            }),
        );
    }
});
