/* FocusFlight Service Worker */
const VERSION = 'v15.0.0';
const CACHE = `focusflight-${VERSION}`;
const PRECACHE = [
    './',
    './index.html',
    './manifest.webmanifest',
    './css/app.css',
    './js/app.js',
    './fonts/inter-latin-wght-normal.woff2',
    './vendor/fontawesome/css/fontawesome.min.css',
    './vendor/fontawesome/css/solid.min.css',
    './vendor/fontawesome/webfonts/fa-solid-900.woff2',
    './data/countries-110m.json',
    './data/land-50m.json',
    './icons/icon.svg',
    './icons/icon-192.png',
    './icons/icon-512.png',
    './icons/maskable-512.png',
    './icons/apple-touch-icon.png',
    './icons/badge-96.png',
    './icons/favicon-32.png'
];

self.addEventListener('install', (event) => {
    event.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)));
});

self.addEventListener('activate', (event) => {
    event.waitUntil((async () => {
        const keys = await caches.keys();
        await Promise.all(keys.filter((k) => k.startsWith('focusflight-') && k !== CACHE).map((k) => caches.delete(k)));
        await self.clients.claim();
    })());
});

self.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
    const req = event.request;
    if (req.method !== 'GET') return;
    const url = new URL(req.url);
    if (url.origin !== self.location.origin) return;

    // 頁面：網路優先 (拿到最新版)，離線時退回快取
    if (req.mode === 'navigate') {
        event.respondWith((async () => {
            try {
                const res = await fetch(req);
                const c = await caches.open(CACHE); c.put('./index.html', res.clone());
                return res;
            } catch (e) {
                return (await caches.match('./index.html')) || (await caches.match('./'));
            }
        })());
        return;
    }

    // 靜態資源：快取優先，背景更新
    event.respondWith((async () => {
        const cached = await caches.match(req, { ignoreSearch: true });
        const network = fetch(req).then((res) => {
            if (res && res.ok) caches.open(CACHE).then((c) => c.put(req, res.clone()));
            return res;
        }).catch(() => cached);
        return cached || network;
    })());
});

// 點擊通知 → 回到 App
self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    event.waitUntil((async () => {
        const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
        for (const c of all) { if ('focus' in c) return c.focus(); }
        return self.clients.openWindow('./');
    })());
});
