// DOZE · robot « suno-sync » (Supabase Edge Function)
// Chaque matin (programmé par la mise à jour 10), il passe sur les profils Suno que les artistes ont choisi de suivre
// et ajoute à DOZE leurs nouvelles chansons PUBLIQUES qui n'y sont pas encore. Il ne touche jamais aux chansons existantes.
// Appel : POST /functions/v1/suno-sync            → tous les profils suivis
//         POST /functions/v1/suno-sync?migrate=1   → copie dans le stockage DOZE 8 titres encore lus chez Suno (à relancer)
//         POST /functions/v1/suno-sync?probe=<idSuno> → diagnostic des adresses audio de Suno
//         POST /functions/v1/suno-sync?follow=<id> → un seul profil (bouton « Mettre à jour maintenant »)
//         POST /functions/v1/suno-sync?copy=<idSuno> → copie le son public d'une chanson dans le stockage DOZE
//              (publication manuelle d'un lien Suno quand la vidéo MP4 n'existe pas) ; renvoie { url }
// Depuis fin novembre 2026, Suno ne crée plus toujours la vidéo MP4 publique (cdn1.suno.ai/<id>.mp4) des nouvelles
// chansons ; la page donne à la place un fichier audio .m4a (CloudFront). Ce fichier n'est pas autorisé tel quel dans
// la table (contrainte audio_origin) : on le copie dans le stockage « songs » de DOZE, comme un envoi de fichier.

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json; charset=utf-8" } });
const UA = { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36", "Accept-Language": "fr-FR,fr;q=0.9" };
const URL_DB = Deno.env.get("SUPABASE_URL")!, KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const db = (path: string, init: RequestInit = {}) => fetch(`${URL_DB}/rest/v1/${path}`, { ...init, headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json", ...(init.headers || {}) } });

// Les données de la page sont dans des appels self.__next_f.push([1,"…"]) : on les rassemble.
function flightText(html: string): string {
  let out = "";
  const re = /self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) { try { out += JSON.parse(m[1]); } catch { /* morceau illisible : ignoré */ } }
  return out;
}

// Extrait l'objet JSON qui entoure la position donnée.
function objectAround(text: string, pos: number): any {
  let depth = 0, start = -1;
  for (let i = pos; i >= 0; i--) {
    const c = text[i];
    if (c === "}") depth++;
    else if (c === "{") { if (depth === 0) { start = i; break; } depth--; }
  }
  if (start < 0) return null;
  let d = 0, inStr = false;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (inStr) { if (c === "\\") i++; else if (c === '"') inStr = false; continue; }
    if (c === '"') inStr = true;
    else if (c === "{") d++;
    else if (c === "}") { d--; if (d === 0) { try { return JSON.parse(text.slice(start, i + 1)); } catch { return null; } } }
  }
  return null;
}

// Résout une référence « $c6 » vers un bloc texte « c6:T<taille hex>,<texte> » (utilisé pour les paroles).
function resolveRef(text: string, ref: unknown): string | null {
  if (typeof ref !== "string") return null;
  if (!ref.startsWith("$")) return ref || null;
  const key = ref.slice(1), marker = "\n" + key + ":T";
  const k = text.indexOf(marker); if (k < 0) return null;
  const comma = text.indexOf(",", k + marker.length); if (comma < 0) return null;
  const len = parseInt(text.slice(k + marker.length, comma), 16); if (!(len > 0)) return null;
  const bytes = new TextEncoder().encode(text.slice(comma + 1));
  return new TextDecoder().decode(bytes.slice(0, len));
}

function parseSongs(html: string) {
  const text = flightText(html) || html;
  const seen = new Map<string, any>();
  const re = /"id":"([0-9a-f-]{36})","(?:entityType|entity_type)":"song_schema"/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const o = objectAround(text, m.index); if (!o || !o.id || seen.has(o.id)) continue;
    const meta = o.metadata || {};
    const media = (o.mediaUrls || o.media_urls || []).map((x: any) => x && x.url).filter(Boolean);
    const video = o.videoUrl || o.video_url || "";
    seen.set(o.id, {
      id: o.id,
      title: o.title || "",
      artist: o.displayName || o.display_name || o.handle || "",
      handle: String(o.handle || "").toLowerCase(),
      cover: o.imageLargeUrl || o.image_large_url || o.imageUrl || o.image_url || null,
      isPublic: (o.isPublic ?? o.is_public) === true,
      duration: meta.duration || null,
      tags: meta.tags || o.displayTags || o.display_tags || "",
      lyrics: resolveRef(text, meta.prompt),
      video: video || null,
      media: media[0] || null,
    });
  }
  const title = (/<title>([^<]*)<\/title>/.exec(html) || [])[1] || "";
  return { title: title.replace(/\s*\|\s*Suno\s*$/, "").replace(/\s+by\s+@?\S+$/i, "").replace(/&amp;/g, "&").replace(/&#x27;|&#39;/g, "'"), songs: [...seen.values()] };
}


// Paroles : on retire les blocs techniques de Suno ([Style], [Genre], [Instruments]…)
function cleanLyrics(text: string | null): string | null {
  if (!text) return null;
  const out: string[] = []; let skip = false;
  for (const line of String(text).split(/\r?\n/)) {
    const t = line.trim();
    if (/^\[\s*(style|styles|genre|instruments?)\b[^\]]*\]$/i.test(t)) { skip = true; continue; }
    if (/^\[[^\]]+\]$/.test(t)) skip = false;
    if (!skip) out.push(line);
  }
  const s = out.join("\n").trim();
  return s ? s.slice(0, 8000) : null;
}

// Le son public de Suno est-il prêt ? (fichier vidéo dont la piste audio est lue par DOZE)
async function playable(id: string): Promise<boolean> {
  try { const r = await fetch(`https://cdn1.suno.ai/${id}.mp4`, { headers: { Range: "bytes=0-1" } }); await r.body?.cancel(); return r.status === 200 || r.status === 206; }
  catch { return false; }
}

// Vrai fichier audio ? MP4/M4A (boîte « ftyp »), MP3 (« ID3 » ou trame 0xFFEx), WAV (« RIFF »).
function isAudio(b: Uint8Array): boolean {
  const t = (i: number, s: string) => [...s].every((c, k) => b[i + k] === c.charCodeAt(0));
  return t(4, "ftyp") || t(0, "ID3") || t(0, "RIFF") || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0);
}
// Toutes les adresses audio candidates d'une chanson : celles trouvées dans la page Suno (même signées), le .m4a
// CloudFront, puis les anciens fichiers cdn1. Suno a fermé cdn1 fin novembre 2026 (403).
function urlsIn(o: any, out: string[] = [], depth = 0): string[] {
  if (!o || depth > 6) return out;
  if (typeof o === "string") { if (/^https:\/\/\S+\.(m4a|mp3|mp4|aac|wav|ogg)(\?\S*)?$/i.test(o) && !out.includes(o)) out.push(o); return out; }
  if (Array.isArray(o)) { for (const x of o) urlsIn(x, out, depth + 1); return out; }
  if (typeof o === "object") for (const k of Object.keys(o)) urlsIn(o[k], out, depth + 1);
  return out;
}
function candidates(id: string, s: any): string[] {
  const list = [...(s && s.urls ? s.urls : []), ...(s && s.media ? [s.media] : []),
    `https://d2lwuy8qc234o3.cloudfront.net/1/clip/${id}.m4a`, `https://cdn1.suno.ai/${id}.mp3`, `https://cdn1.suno.ai/${id}.mp4`];
  return [...new Set(list)].filter((u) => !/\.mp4(\?|$)/i.test(u) || u.includes(id));
}
async function songInfo(id: string): Promise<any | null> {
  try {
    const page = await fetch(`https://suno.com/song/${id}`, { headers: UA });
    if (!page.ok) { await page.body?.cancel(); return null; }
    const html = await page.text(), s = parseSongs(html).songs.find((x: any) => x.id === id);
    if (!s) return null;
    const text = flightText(html) || html, k = text.indexOf(`"id":"${id}"`);
    s.urls = k >= 0 ? urlsIn(objectAround(text, k)) : [];
    return s;
  } catch { return null; }
}
// Copie le son dans le stockage public « songs » (15 Mo max, comme les envois) ; renvoie l'adresse publique.
async function copyAudio(id: string, s: any): Promise<string | null> {
  for (const u of candidates(id, s)) {
    try {
      const a = await fetch(u, { headers: UA });
      if (!a.ok) { await a.body?.cancel(); continue; }
      const buf = new Uint8Array(await a.arrayBuffer());
      if (buf.length < 50_000 || buf.length > 15_000_000) continue;
      if (!isAudio(buf)) continue;   // fichier chiffré ou illisible (cas du .m4a CloudFront de Suno depuis déc. 2026) : jamais stocké
      const ext = /\.mp3(\?|$)/i.test(u) ? "mp3" : "m4a", type = ext === "mp3" ? "audio/mpeg" : "audio/mp4";
      const path = `audio/suno-${id}.${ext}`;
      const up = await fetch(`${URL_DB}/storage/v1/object/songs/${path}`, { method: "POST",
        headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": type, "x-upsert": "true" }, body: buf });
      if (!up.ok) { await up.body?.cancel(); continue; }
      return `${URL_DB}/storage/v1/object/public/songs/${path}`;
    } catch { /* adresse suivante */ }
  }
  return null;
}
// Adresse audio lisible par DOZE : la vidéo MP4 publique si elle existe encore, sinon une copie dans le stockage DOZE.
async function audioFor(s: any): Promise<string | null> {
  if (await playable(s.id)) return `https://cdn1.suno.ai/${s.id}.mp4`;
  return await copyAudio(s.id, (await songInfo(s.id)) || s);
}
// Titre déjà sur DOZE : on remplace son adresse Suno par la copie (la contrainte audio_origin accepte le stockage).
async function healTrack(id: string, url: string) {
  await db(`tracks?suno_id=eq.${id}&audio_url=like.https://cdn1.suno.ai/*`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ audio_url: url }) });
}

async function syncOne(f: any) {
  const page = await fetch(`https://suno.com/@${f.handle}`, { headers: UA });
  if (!page.ok) return { handle: f.handle, error: `Suno a répondu ${page.status}` };
  const songs = parseSongs(await page.text()).songs.filter((s: any) => s.handle === f.handle && s.isPublic);
  if (!songs.length) return { handle: f.handle, added: 0 };
  const ids = songs.map((s: any) => s.id);
  const have = await (await db(`tracks?select=suno_id&suno_id=in.(${ids.join(",")})`)).json();
  const known = new Set((Array.isArray(have) ? have : []).map((x: any) => x.suno_id));
  const fresh = songs.filter((s: any) => !known.has(s.id)).slice(0, 30);
  let added = 0; const waiting: string[] = [];
  for (const s of fresh) {
    const audio = await audioFor(s);
    if (!audio) { waiting.push(s.title); continue; }   // son pas encore prêt : réessayé demain
    const row: any = { title: (s.title || "Sans titre").slice(0, 120), artist: f.artist, genre: f.genre || null, source: "suno", suno_id: s.id,
      audio_url: audio, cover_url: s.cover || `https://cdn2.suno.ai/image_large_${s.id}.jpeg`,
      lyrics: cleanLyrics(s.lyrics), ai: true, made_with: f.made_with || "Suno", user_id: f.user_id };
    const r = await db("tracks", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify(row) });
    if (r.ok) added++;
  }
  await db(`suno_follows?id=eq.${f.id}`, { method: "PATCH", body: JSON.stringify({ last_sync: new Date().toISOString(), last_added: added }) });
  return { handle: f.handle, added, waiting };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const qs = new URL(req.url).searchParams, copy = qs.get("copy");
  if (copy) {
    if (!/^[0-9a-f-]{36}$/i.test(copy)) return json({ error: "Identifiant invalide." }, 400);
    const id = copy.toLowerCase();
    if (await playable(id)) return json({ url: `https://cdn1.suno.ai/${id}.mp4` });
    const s = await songInfo(id);
    if (!s || !s.isPublic) return json({ error: "private" }, 404);
    const url = await copyAudio(id, s);
    if (url) await healTrack(id, url);
    return url ? json({ url }) : json({ error: "nosound" }, 404);
  }
  // Studio IA : publier dans DOZE une chanson générée (hébergée par DOZE dès la naissance, sans Suno).
  // POST ?addtrack  body { url, title, artist, genre?, lyrics?, cover?, made_with?, key } : key = clé admin.
  if (qs.get("addtrack") !== null) {
    let body: any = null; try { body = await req.json(); } catch {}
    const url = body && String(body.url || ""), title = body && String(body.title || "").slice(0, 120), artist = body && String(body.artist || "").slice(0, 80), key = body && String(body.key || "");
    if (!/^https:\/\//.test(url) || !title || !artist || !/^[0-9a-f-]{36}$/i.test(key)) return json({ error: "paramètres invalides" }, 400);
    const chk = await (await db("rpc/is_admin", { method: "POST", body: JSON.stringify({ p_key: key }) })).json().catch(() => null);
    if (chk !== true) return json({ error: "clé administrateur invalide" }, 403);
    let buf: Uint8Array;
    try { const a = await fetch(url, { headers: UA }); if (!a.ok) return json({ error: `source ${a.status}` }, 502); buf = new Uint8Array(await a.arrayBuffer()); } catch (e) { return json({ error: String(e) }, 502); }
    if (buf.length < 50_000 || buf.length > 15_000_000 || !isAudio(buf)) return json({ error: "fichier audio invalide" }, 400);
    const id = crypto.randomUUID(), ext = isAudio(buf) && buf[0] === 0x49 ? "mp3" : "mp3", path = `audio/doze-${id}.${ext}`;
    const up = await fetch(`${URL_DB}/storage/v1/object/songs/${path}`, { method: "POST", headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "audio/mpeg", "x-upsert": "true" }, body: buf });
    if (!up.ok) return json({ error: "stockage impossible" }, 500);
    const audio_url = `${URL_DB}/storage/v1/object/public/songs/${path}`;
    const row: any = { title, artist, genre: (body.genre && String(body.genre).slice(0, 40)) || null, source: "upload", audio_url,
      cover_url: (body.cover && /^https:\/\//.test(body.cover)) ? String(body.cover) : null, lyrics: (body.lyrics && String(body.lyrics).slice(0, 8000)) || null,
      ai: true, made_with: (body.made_with && String(body.made_with).slice(0, 40)) || "DOZE Studio IA" };
    const ins = await fetch(`${URL_DB}/rest/v1/tracks`, { method: "POST", headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json", Prefer: "return=representation" }, body: JSON.stringify(row) });
    if (!ins.ok) return json({ error: "ajout impossible : " + (await ins.text()).slice(0, 200) }, 500);
    const r = await ins.json(); return json({ ok: true, id: Array.isArray(r) ? r[0].id : null, audio_url });
  }
  // Remplacer le son d'un titre par un fichier envoyé par l'administrateur (import groupé des vrais fichiers Suno).
  // POST ?setaudio  body { id, key, url } : url doit être un fichier du stockage « songs » de DOZE ; key = clé admin.
  if (qs.get("setaudio") !== null) {
    let body: any = null; try { body = await req.json(); } catch {}
    const id = body && String(body.id || ""), url = body && String(body.url || ""), key = body && String(body.key || "");
    if (!/^[0-9a-f-]{36}$/i.test(id) || !/^[0-9a-f-]{36}$/i.test(key)) return json({ error: "paramètres invalides" }, 400);
    if (!url.startsWith(`${URL_DB}/storage/v1/object/public/songs/`)) return json({ error: "adresse de fichier non autorisée" }, 400);
    const chk = await (await db("rpc/is_admin", { method: "POST", body: JSON.stringify({ p_key: key }) })).json().catch(() => null);
    if (chk !== true) return json({ error: "clé administrateur invalide" }, 403);
    const up = await db(`tracks?id=eq.${id}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ audio_url: url }) });
    return up.ok ? json({ ok: true }) : json({ error: "mise à jour impossible" }, 500);
  }
  // Annulation : ?revert=1 remet l'adresse Suno d'origine aux titres copiés par erreur (fichiers chiffrés) et efface ces copies
  if (qs.get("revert")) {
    const rows = await (await db("tracks?select=id,suno_id,audio_url&audio_url=like.*/songs/audio/suno-*")).json();
    if (!Array.isArray(rows)) return json({ error: "lecture impossible" }, 500);
    let fixed = 0; const paths: string[] = [];
    for (const r of rows) {
      if (!r.suno_id) continue;
      const ok = await db(`tracks?id=eq.${r.id}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ audio_url: `https://cdn1.suno.ai/${r.suno_id}.mp4` }) });
      if (ok.ok) { fixed++; paths.push(String(r.audio_url).split("/public/songs/")[1]); }
    }
    let removed = 0;
    for (let i = 0; i < paths.length; i += 50) {
      const del = await fetch(`${URL_DB}/storage/v1/object/songs`, { method: "DELETE", headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" }, body: JSON.stringify({ prefixes: paths.slice(i, i + 50) }) });
      if (del.ok) { const j = await del.json().catch(() => []); removed += Array.isArray(j) ? j.length : 0; }
    }
    return json({ fixed, removed });
  }
  // Diagnostic du lecteur officiel : ?embed=<idSuno> → la page « embed » de Suno existe-t-elle, et que contient-elle ?
  const emb = qs.get("embed");
  if (emb && /^[0-9a-f-]{36}$/i.test(emb)) {
    const out: any = {};
    for (const path of [`embed/${emb}`, `song/${emb}`]) {
      try {
        const r = await fetch(`https://suno.com/${path}`, { headers: UA }); const t = await r.text();
        out[path] = { status: r.status, size: t.length, xfo: r.headers.get("x-frame-options"), csp: (r.headers.get("content-security-policy") || "").match(/frame-ancestors[^;]*/)?.[0] || null,
          audio: [...new Set(t.match(/https:\/\/[^"'\s\\]+\.(?:mp3|m4a|mp4|m3u8)[^"'\s\\]*/g) || [])].slice(0, 6),
          postMessage: /postMessage/.test(t), title: (/<title>([^<]*)/.exec(t) || [])[1] || null };
      } catch (e) { out[path] = { error: String(e) }; }
    }
    return json(out);
  }
  // Diagnostic : ?probe=<idSuno> → ce que répond chaque adresse audio, vue depuis le serveur Supabase
  const probe = qs.get("probe");
  if (probe && /^[0-9a-f-]{36}$/i.test(probe)) {
    const id = probe.toLowerCase(), s = await songInfo(id), out: any[] = [];
    for (const u of candidates(id, s)) { try { const r = await fetch(u, { headers: { ...UA, Range: "bytes=0-1" } }); await r.body?.cancel(); out.push({ url: u.replace(/\?.*/, "?…"), status: r.status, type: r.headers.get("content-type") }); } catch (e) { out.push({ url: u, error: String(e) }); } }
    return json({ page: !!s, public: s ? s.isPublic : null, found: s ? s.urls.length : 0, tests: out });
  }
  // Mise à l'abri du catalogue : ?migrate=1 copie dans le stockage DOZE les titres encore lus chez Suno (8 par appel)
  if (qs.get("migrate")) {
    const rows = await (await db("tracks?select=id,suno_id,title&source=eq.suno&audio_url=like.https://cdn1.suno.ai/*&suno_id=not.is.null&order=created_at.desc&limit=8")).json();
    if (!Array.isArray(rows)) return json({ error: "lecture des titres impossible" }, 500);
    const done: string[] = [], failed: string[] = [];
    for (const r of rows) { const url = await copyAudio(r.suno_id, await songInfo(r.suno_id)); if (url) { await healTrack(r.suno_id, url); done.push(r.title); } else failed.push(r.title); }
    const left = await db("tracks?select=id&source=eq.suno&audio_url=like.https://cdn1.suno.ai/*", { headers: { Prefer: "count=exact", Range: "0-0" } });
    return json({ copied: done, failed, remaining: Number((left.headers.get("content-range") || "/0").split("/")[1]) || 0 });
  }
  const only = new URL(req.url).searchParams.get("follow");
  const q = only && /^[0-9a-f-]{36}$/i.test(only) ? `suno_follows?select=*&active=eq.true&id=eq.${only}` : "suno_follows?select=*&active=eq.true";
  const follows = await (await db(q)).json();
  if (!Array.isArray(follows)) return json({ error: "Table suno_follows introuvable : lance la mise à jour 10." }, 500);
  const results = [];
  for (const f of follows) { try { results.push(await syncOne(f)); } catch (e) { results.push({ handle: f.handle, error: String(e) }); } }
  return json({ profiles: results.length, added: results.reduce((a, r: any) => a + (r.added || 0), 0), results });
});
