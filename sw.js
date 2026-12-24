// Version 6.19.11 : change le nom du cache à chaque version publiée.
const CACHE = "ecrin-6.19.11";
const OFFLINE = "ecrin-offline-v1";   // chansons téléchargées : jamais effacées lors d'une mise à jour
const LIBS = "ecrin-libs-v1";
const WARM = "ecrin-warm-v1";        // fin des fichiers MP4 de Suno (leur sommaire « moov ») gardée d'avance pour démarrer vite         // bibliothèque Supabase et polices, pour démarrer sans connexion
// À l'installation d'une nouvelle version, la page d'accueil est gardée d'avance : l'ouverture suivante est immédiate.
self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.add(new Request("./", { cache: "no-store" }))).catch(() => {})); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => ![CACHE, OFFLINE, LIBS, WARM].includes(k)).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

// Sert une chanson téléchargée depuis le téléphone, avec prise en charge des requêtes partielles (Range)
// qu'exigent Safari et Chrome pour lire l'audio et avancer dans le morceau.
async function fromOffline(req) {
  const hit = await (await caches.open(OFFLINE)).match(req.url);
  if (!hit) return (await fromWarm(req)) || fetch(req);
  const range = req.headers.get("range");
  if (!range) return hit;
  const blob = await hit.blob(), size = blob.size, m = /bytes=(\d*)-(\d*)/.exec(range) || [];
  let start = m[1] ? +m[1] : 0, end = m[2] ? +m[2] : size - 1;
  if (!m[1] && m[2]) { start = Math.max(0, size - +m[2]); end = size - 1; }
  end = Math.min(end, size - 1);
  return new Response(blob.slice(start, end + 1), { status: 206, headers: {
    "Content-Type": hit.headers.get("Content-Type") || "audio/mp4", "Content-Range": `bytes ${start}-${end}/${size}`,
    "Content-Length": String(end - start + 1), "Accept-Ranges": "bytes" } });
}

// Démarrage rapide : les MP4 de Suno ont leur sommaire (« moov ») à la fin du fichier. Le lecteur le demande après le
// premier morceau de données ; s'il a été préparé d'avance par l'appli, on le sert tout de suite depuis le téléphone.
async function fromWarm(req) {
  try {
    const m = /bytes=(\d+)-(\d*)/.exec(req.headers.get("range") || ""); if (!m) return null;
    const w = await (await caches.open(WARM)).match(req.url.split(/[?#]/)[0] + "?doze-tail"); if (!w) return null;
    const s0 = +w.headers.get("X-Start"), tot = +w.headers.get("X-Total"), a = +m[1];
    if (!(a >= s0 && a < tot)) return null;
    const b = Math.min(m[2] ? +m[2] : tot - 1, tot - 1), buf = await w.arrayBuffer();
    return new Response(buf.slice(a - s0, b - s0 + 1), { status: 206, headers: {
      "Content-Type": "video/mp4", "Content-Range": `bytes ${a}-${b}/${tot}`, "Content-Length": String(b - a + 1), "Accept-Ranges": "bytes" } });
  } catch { return null; }
}

self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  if (/^cdn\d?\.suno\.ai$/.test(url.hostname) || url.pathname.includes("/storage/v1/object/public/songs/")) { e.respondWith(fromOffline(e.request)); return; }
  if (["cdn.jsdelivr.net", "fonts.googleapis.com", "fonts.gstatic.com"].includes(url.hostname)) {
    e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => { const copy = r.clone(); caches.open(LIBS).then(c => c.put(e.request, copy)); return r; })));
    return;
  }
  if (url.origin !== location.origin) return;
  // Autres applis hébergées sur le même site (ex. /ntchan/) : jamais touchées par DOZE. Sans ce garde-fou, la page
  // N'TCHAN était gardée à la place de l'accueil de DOZE (incident du 11 déc. 2026).
  const scopePath = new URL(self.registration.scope).pathname;
  const rel = url.pathname.startsWith(scopePath) ? url.pathname.slice(scopePath.length) : url.pathname;
  if (/^ntchan\//.test(rel)) return;
  // Fichiers versionnés (?v=…) : servis directement depuis le téléphone, ils ne changent jamais pour une version donnée.
  if (url.search.includes("v=") && /\.(js|css)$/.test(url.pathname)) {
    e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r; })));
    return;
  }
  // Images et icônes de l'appli : copie locale d'abord, mise à jour en arrière-plan.
  if (/\.(png|webp|jpg|svg|mp3)$/.test(url.pathname)) {
    e.respondWith(caches.open(CACHE).then(async c => {
      const hit = await c.match(e.request);
      const net = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => hit);
      return hit || net;
    }));
    return;
  }
  // Page de partage d'un titre (t/<id>.html) : l'appli installée ouvre directement le titre, même hors connexion.
  const tp = e.request.mode === "navigate" && url.pathname.match(/\/t\/([0-9a-f-]{36})\.html$/);
  if (tp) { e.respondWith(Response.redirect(new URL("../?t=" + tp[1], url).href, 302)); return; }
  // Ouverture de l'appli : la page gardée sur le téléphone s'affiche tout de suite (plus de page blanche en 3G/4G),
  // et la version en ligne est rapatriée en arrière-plan ; l'appli se met ensuite à jour seule (contrôle de version).
  if (e.request.mode === "navigate" && (rel === "" || rel === "index.html")) {
    const net = fetch(e.request, { cache: "no-store" }).then(r => { if (r.ok) { const copy = r.clone(); return caches.open(CACHE).then(c => c.put("./", copy)).then(() => r, () => r); } return r; });
    e.waitUntil(net.catch(() => {}));
    e.respondWith((async () => {
      const local = (await caches.match("./", { ignoreSearch: true })) || (await caches.match(e.request, { ignoreSearch: true }));
      if (local && !url.searchParams.has("doze-fresh")) return local;   // doze-fresh : mise à jour demandée
      if (local) { try { return await Promise.race([net, new Promise((_, ko) => setTimeout(ko, 8000))]); } catch { return local; } }
      try { return await net; } catch { return Response.error(); }
    })());
    return;
  }
  // Le reste (page, config, tendances) : réseau d'abord, mais si le réseau traîne plus de 3 s, la copie locale prend le relais.
  e.respondWith((async () => {
    const net = fetch(e.request, { cache: "no-store" }).then(r => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r; });
    const local = caches.match(e.request, { ignoreSearch: e.request.mode === "navigate" });
    const slow = new Promise(res => setTimeout(res, 3000)).then(() => local);
    try { return (await Promise.race([net, slow])) || (await net); }
    catch { return (await local) || (e.request.mode === "navigate" ? (await caches.match("./")) || (await caches.match("./index.html", { ignoreSearch: true })) : Response.error()); }
  })());
});
