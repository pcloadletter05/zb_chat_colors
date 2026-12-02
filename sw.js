// Service worker for the installed app (PWA).
//
// Online, it always asks the network for the page first, so a push to GitHub
// reaches installed copies on their next launch. The copy it keeps is only
// used when there is no connection, so the app still opens offline.
const CACHE = 'tics-v1';
const CORE = [
    './',
    './index.html',
    './favicon.svg',
    './manifest.webmanifest',
    './icons/icon-192.png',
    './icons/icon-512.png'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE)
            .then((cache) => cache.addAll(CORE))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
            .then(() => self.clients.claim())
    );
});

function saveCopy(request, response) {
    const copy = response.clone();
    caches.open(CACHE).then((cache) => cache.put(request, copy));
    return response;
}

self.addEventListener('fetch', (event) => {
    const request = event.request;
    if (request.method !== 'GET') return;
    const url = new URL(request.url);

    if (url.origin === self.location.origin) {
        // The app itself: network first, saved copy when offline
        event.respondWith(
            fetch(request)
                .then((response) => (response.ok ? saveCopy(request, response) : response))
                .catch(() => caches.match(request, { ignoreSearch: true })
                    .then((hit) => hit || caches.match('./index.html')))
        );
    } else if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
        // Fonts rarely change: saved copy first, network to fill it
        event.respondWith(
            caches.match(request).then((hit) => hit || fetch(request).then((response) => saveCopy(request, response)))
        );
    }
});
