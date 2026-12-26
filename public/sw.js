/* This site has no service worker (4.112.0).
 *
 * The James OS of before installed one that kept every picture for good, so anybody who had opened it went on seeing
 * old pictures on every page. A browser that still has it asks for this file on its next visit. This one empties
 * what the old one kept and takes itself away. Do not delete the file: without it the old worker stays. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
    event.waitUntil((async () => {
        for (const name of await caches.keys()) await caches.delete(name);
        await self.registration.unregister();
    })());
});
