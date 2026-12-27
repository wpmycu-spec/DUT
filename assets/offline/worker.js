// Explicitly installed for the anonymous, single-document public campus.
// No background downloads, writes, claims, upgrades of data or API retries.
'use strict';
const home = self.location.origin + '/';
const copies = /^dut\.lingshui\.public-home\.1\.([a-f0-9]{24})$/;
const fromCopy = new Set();

self.addEventListener('message', event => {
  if (event.data !== 'dut.home.status.1' || event.source?.url !== home) return;
  event.ports[0]?.postMessage({kind:'dut.home.reply.1', offline:fromCopy.has(event.source.id)});
});

async function openHome(event) {
  try {
    // HTTP errors, redirects and all successful responses go straight back
    // to the browser. No private request is ever used as a storage key.
    return await fetch(event.request);
  } catch (error) {
    if (event.request.signal.aborted) throw error;
    for (const cacheName of (await caches.keys()).reverse()) {
      const hit = copies.exec(cacheName);
      if (!hit) continue;
      const r = await caches.match(home, {cacheName});
      if (!r || r.status !== 200 || r.type !== 'basic' || r.url !== home || r.redirected ||
          r.headers.get('X-Campus-Offline') !== hit[1] ||
          !/^text\/html(?:;|$)/i.test(r.headers.get('Content-Type') || '') ||
          /no-store/i.test(r.headers.get('Cache-Control') || '')) continue;
      // Keep this indication in memory. A reload must not edit the HTML or
      // store per-player identifiers in the snapshot.
      if (event.resultingClientId) {
        if (fromCopy.size >= 64) fromCopy.delete(fromCopy.values().next().value);
        fromCopy.add(event.resultingClientId);
      }
      return r;
    }
    throw error;
  }
}

self.addEventListener('fetch', event => {
  const r = event.request;
  if (r.method !== 'GET' || r.mode !== 'navigate' || r.destination !== 'document' ||
      r.url !== home || self.registration.scope !== home || r.headers.has('range')) return;
  for (const k of r.headers.keys()) {
    if (k === 'authorization' || k === 'cookie' || k === 'proxy-authorization' ||
        k.startsWith('x-campus-')) return;
  }
  event.respondWith(openHome(event));
});
