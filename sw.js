// Väderkoll service worker: sparar själva appen i telefonen så att den startar utan täckning.
// Väderdatan sparas av appen själv, så den hämtas alltid direkt från vädertjänsterna här.
const VERSION = "vaderkoll-v1";
const APPFILER = ["./", "index.html", "manifest.webmanifest", "ikoner/ikon-180.png", "ikoner/ikon-192.png", "ikoner/ikon-512.png"];
const TYPSNITT = "vaderkoll-typsnitt";

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(APPFILER)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(nycklar => Promise.all(nycklar.filter(k => k !== VERSION && k !== TYPSNITT).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Appens egna filer: visa sparad version direkt och hämta en ny i bakgrunden till nästa gång
  if (url.origin === self.location.origin) {
    e.respondWith((async () => {
      const cache = await caches.open(VERSION);
      const sparad = await cache.match(req, { ignoreSearch: true }) || (req.mode === "navigate" ? await cache.match("index.html") : null);
      // no-cache: fråga alltid GitHub om det finns en nyare version, så att ändringar syns snabbt
      const natet = fetch(req.url, { cache: "no-cache" }).then(svar => {
        if (svar.ok) cache.put(req, svar.clone());
        return svar;
      }).catch(() => null);
      if (sparad) { e.waitUntil(natet); return sparad; }
      return (await natet) || new Response("Väderkoll är offline och appen är inte sparad än.", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
    })());
    return;
  }

  // Typsnitten från Google: spara första gången, sedan alltid från telefonen
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    e.respondWith((async () => {
      const cache = await caches.open(TYPSNITT);
      const sparad = await cache.match(req);
      if (sparad) return sparad;
      try {
        const svar = await fetch(req);
        if (svar.ok || svar.type === "opaque") cache.put(req, svar.clone());
        return svar;
      } catch (err) {
        return new Response("", { status: 504 });
      }
    })());
  }
  // Allt annat (väder, varningar) går direkt till nätet
});
