/* DOZE 5.8.0 */
  const VERSION = "6.19.16";
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const cfg = window.ECRIN_CONFIG || {};
  const ready = !!(cfg.supabaseUrl && cfg.supabaseAnonKey && window.supabase);
  const sb = ready ? window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey) : null;

  // ---------- mémoire locale (propre à chaque auditeur) ----------
  const store = {
    get(k, d) { try { const v = localStorage.getItem("ecrin." + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem("ecrin." + k, JSON.stringify(v)); } catch {} }
  };
  // 6.19.13 : image de playlist choisie par son propriétaire (gardée sur ce téléphone, 256 px).
  // 6.19.14 : niveau du Volume nivelé au choix (Calme −19, Normal −14, Fort −11 LUFS).
  // 6.19.15 : recherche dans les coups de cœur et dans les téléchargements (un filtre par liste).
  // 6.19.16 : « Déjà écoutés » dans la file d'attente (les 5 titres précédents, touchables pour réécouter).
  let plCovers = store.get("plcovers", {});
  const plCoverImg = id => plCovers[id] ? `<img class="pl-cover" src="${plCovers[id]}" alt="">` : "";
  const favs = new Set(store.get("favs", []));
  let myLists = store.get("playlists", []);
  // Corbeille : playlists supprimées et coups de cœur retirés, récupérables 30 jours (plainte Apple Music « 400 sons disparus »)
  let trash = store.get("trash", []);                 // [{ k: "pl" | "fav", id, key?, name?, at }]
  const TRASH_DAYS = 30;
  const offline = store.get("offline", {});
  const owned = store.get("owned", {});               // { idTitre: clé } : titres publiés depuis cet appareil
  let adminKey = store.get("admin", null);
  const editKey = t => t && (owned[t.id] || adminKey);
  const canEditTrack = t => !!t && (!!editKey(t) || (!!S.user && t.user_id === S.user.id));            // { id: { t: titre, lyrics, size, at } } : chansons téléchargées          // [{ id, key, name }] (key nulle = playlist d'un autre, enregistrée)
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16)));
  let device = store.get("device", null); if (!device) { device = uuid(); store.set("device", device); }
  // Pays approximatif de l'auditeur, déduit du fuseau horaire puis de la langue (aucune donnée personnelle envoyée).
  const TZ_CC = { "Africa/Abidjan": "CI", "Africa/Accra": "GH", "Africa/Bamako": "ML", "Africa/Dakar": "SN", "Africa/Lome": "TG", "Africa/Ouagadougou": "BF", "Africa/Conakry": "GN", "Africa/Porto-Novo": "BJ", "Africa/Lagos": "NG", "Africa/Douala": "CM", "Africa/Libreville": "GA", "Africa/Kinshasa": "CD", "Africa/Lubumbashi": "CD", "Africa/Brazzaville": "CG", "Africa/Niamey": "NE", "Africa/Ndjamena": "TD", "Africa/Bangui": "CF", "Africa/Malabo": "GQ", "Africa/Nouakchott": "MR", "Africa/Freetown": "SL", "Africa/Monrovia": "LR", "Africa/Banjul": "GM", "Africa/Bissau": "GW", "Africa/Casablanca": "MA", "Africa/Algiers": "DZ", "Africa/Tunis": "TN", "Africa/Cairo": "EG", "Africa/Johannesburg": "ZA", "Africa/Nairobi": "KE", "Africa/Kigali": "RW", "Africa/Bujumbura": "BI", "Africa/Addis_Ababa": "ET", "Africa/Dar_es_Salaam": "TZ", "Africa/Kampala": "UG", "Indian/Antananarivo": "MG", "Indian/Reunion": "RE", "Indian/Mauritius": "MU", "Europe/Paris": "FR", "Europe/Brussels": "BE", "Europe/Zurich": "CH", "Europe/Luxembourg": "LU", "Europe/Monaco": "MC", "Europe/London": "GB", "Europe/Dublin": "IE", "Europe/Berlin": "DE", "Europe/Madrid": "ES", "Europe/Rome": "IT", "Europe/Lisbon": "PT", "Europe/Amsterdam": "NL", "America/Montreal": "CA", "America/Toronto": "CA", "America/Vancouver": "CA", "America/New_York": "US", "America/Chicago": "US", "America/Denver": "US", "America/Los_Angeles": "US", "America/Phoenix": "US", "America/Port-au-Prince": "HT", "America/Martinique": "MQ", "America/Guadeloupe": "GP", "America/Cayenne": "GF", "America/Sao_Paulo": "BR", "America/Mexico_City": "MX", "Asia/Dubai": "AE", "Asia/Tokyo": "JP", "Asia/Shanghai": "CN", "Asia/Kolkata": "IN", "Asia/Beirut": "LB" };
  function myCountry() {
    try { const tz = Intl.DateTimeFormat().resolvedOptions().timeZone; if (TZ_CC[tz]) return TZ_CC[tz]; } catch {}
    for (const l of navigator.languages || [navigator.language || ""]) { const m = /[-_]([A-Z]{2})$/i.exec(l); if (m) return m[1].toUpperCase(); }
    return null;
  }
  const regionName = (() => { try { const d = new Intl.DisplayNames(["fr"], { type: "region" }); return c => { try { return d.of(c); } catch { return c; } }; } catch { return c => c; } })();
  const flag = c => /^[A-Z]{2}$/.test(c) ? String.fromCodePoint(...[...c].map(x => 0x1F1E6 + x.charCodeAt(0) - 65)) : "🌍";
  let history = store.get("history", []);

  // ---------- état ----------
  const S = {
    all: [], loaded: false, error: false, week: [], hasV2: false,
    view: "accueil", param: null, q: "", genre: null,
    ctx: {},                               // listes affichées, pour lancer la lecture depuis n'importe quel rayon
    queue: [], order: [], pos: -1,
    shuffle: store.get("shuffle", false),
    repeat: store.get("repeat", "off"),    // off | all | one
    counted: false,
    sleepAt: 0, sleepEnd: false
  };
  // Un seul lecteur pour toutes les sources : fichier ou Suno (élément <audio>), SoundCloud et YouTube
  // (leurs lecteurs officiels, affichés à l'écran comme l'exigent leurs conditions).
  const media = $("audio");
  const EXT_SC = /^https:\/\/soundcloud\.com\//, EXT_YT = /^https:\/\/www\.youtube\.com\/watch\?v=([A-Za-z0-9_-]{11})/;
  // Lecteur officiel de Suno (page « embed », faite pour être intégrée à d'autres sites) : depuis décembre 2026, Suno
  // refuse la lecture directe de ses fichiers et chiffre son .m4a ; son propre lecteur, lui, lit la chanson.
  const EXT_SUNO = /^https:\/\/suno\.com\/embed\/([0-9a-f-]{36})/i;
  // Fin novembre 2026, Suno a fermé l'accès direct aux vidéos MP4 (cdn1.suno.ai/<id>.mp4 → 403). Le son reste publié
  // en .m4a sur CloudFront : DOZE s'en sert en secours. Ce serveur autorise-t-il la lecture par le moteur audio (CORS) ?
  // On l'essaie une fois ; s'il refuse, on lit le .m4a en direct, sans égaliseur ni Orbite pour ce titre.
  const SUNO_ALT = "https://d2lwuy8qc234o3.cloudfront.net/1/clip/";
  let cfCors = store.get("cfCors", null), cdn1Dead = store.get("cdn1Dead", 0);
  const sunoIdOf = t => t && t.source === "suno" ? (t.suno_id || (String(t.audio_url || "").match(/suno\.ai\/([0-9a-f-]{36})\./i) || [])[1] || null) : null;
  const corsOk = u => /^https:\/\/(cdn\d?\.suno\.ai|[a-z0-9]+\.supabase\.co)\//.test(u) || (cfCors !== false && String(u).startsWith(SUNO_ALT));
  const loadScript = src => new Promise((res, rej) => { const sc = document.createElement("script"); sc.src = src; sc.onload = res; sc.onerror = rej; document.head.appendChild(sc); });
  let scApi, ytApi;
  const scReady = () => scApi || (scApi = loadScript("https://w.soundcloud.com/player/api.js"));
  const ytReady = () => ytApi || (ytApi = new Promise((res, rej) => { if (window.YT && YT.Player) return res(); window.onYouTubeIframeAPIReady = res; loadScript("https://www.youtube.com/iframe_api").catch(rej); }));
  class Player extends EventTarget {
    constructor(el) { super(); this.el = el; this.ext = null; this.bind(el); }
    bind(el) { for (const ev of ["play", "playing", "pause", "timeupdate", "ended", "loadedmetadata", "error"]) el.addEventListener(ev, () => { if (el === this.el && !this.ext) this.emit(ev); }); }
    // Remplace l'élément <audio> par un neuf, au même endroit du morceau : seule façon de « débrancher »
    // le moteur d'effets sur Safari, où ce branchement est définitif.
    swapElement(srcOverride) {
      const old = this.el, n = document.createElement("audio");
      const src = srcOverride || old.getAttribute("src"), t = old.currentTime, playing = !old.paused;
      n.preload = "metadata"; n.volume = old.volume; n.loop = old.loop; n.playbackRate = old.playbackRate;
      this.el = n; this.bind(n);
      old.pause(); old.removeAttribute("src"); old.load(); old.replaceWith(n); n.id = "audio";
      if (src && !this.ext) {
        if (corsOk(src)) n.crossOrigin = "anonymous";
        n.src = src;
        n.addEventListener("loadedmetadata", () => { try { n.currentTime = t; } catch {} }, { once: true });
        if (playing) n.play().catch(() => {});
      }
    }
    emit(ev) { this.dispatchEvent(new Event(ev)); }
    get paused() { return this.ext ? this.ext.paused : this.el.paused; }
    get currentTime() { return this.ext ? this.ext.time : this.el.currentTime; }
    set currentTime(v) { this.lastSeek = Date.now(); if (this.ext) this.ext.seek(v); else this.el.currentTime = v; }
    get duration() { return this.ext ? this.ext.dur : this.el.duration; }
    get error() { return this.ext ? this.ext.err : this.el.error; }
    get src() { return this.ext ? this.ext.url : (this.el.getAttribute("src") || ""); }
    set src(u) { this.load(u); }
    get loop() { return this.el.loop; } set loop(v) { this.el.loop = v; }
    get volume() { return this.el.volume; } set volume(v) { this.el.volume = v; if (this.ext) this.ext.setVolume(v); }
    get playbackRate() { return this.el.playbackRate; } set playbackRate(v) { this.el.playbackRate = v; }
    get webkitShowPlaybackTargetPicker() { return this.ext || !this.el.webkitShowPlaybackTargetPicker ? undefined : this.el.webkitShowPlaybackTargetPicker.bind(this.el); }
    get remote() { return this.ext ? undefined : this.el.remote; }
    get isExternal() { return !!this.ext; }
    play() { if (this.ext) { this.ext.play(); return Promise.resolve(); } return this.el.play(); }
    pause() { if (this.ext) this.ext.pause(); else this.el.pause(); }
    removeAttribute(a) { if (a === "src") { this.dropExt(); this.el.removeAttribute("src"); this.el.load(); } }
    dropExt() { if (this.ext) { this.ext.destroy(); this.ext = null; } }
    load(u) {
      if (this.ext && this.ext.kind === "sc" && EXT_SC.test(u) && this.ext.w) { this.ext.swap(u); return; }
      this.dropExt();
      if (EXT_SC.test(u) || EXT_YT.test(u) || EXT_SUNO.test(u)) { this.el.pause(); this.el.removeAttribute("src"); this.el.load(); this.ext = (EXT_SC.test(u) ? makeSC : EXT_YT.test(u) ? makeYT : makeSuno)(u, this); return; }
      if (corsOk(u)) this.el.crossOrigin = "anonymous"; else this.el.removeAttribute("crossorigin");
      this.el.src = u;
    }
  }
  function extHost() { const h = $("ext-host"); h.innerHTML = ""; h.hidden = false; placeExt(); return h; }
  function makeSC(url, P) {
    const host = extHost(), ifr = document.createElement("iframe");
    ifr.allow = "autoplay; encrypted-media"; ifr.title = "Lecteur SoundCloud";
    host.appendChild(ifr); host.dataset.kind = "sc";
    // Le lecteur est créé juste après l'appui : on lui demande de démarrer seul si la lecture a été demandée.
    queueMicrotask(() => { ifr.src = `https://w.soundcloud.com/player/?url=${encodeURIComponent(url)}&auto_play=${x.pending}&visual=true&show_comments=false&hide_related=true&show_teaser=false&show_reposts=false`; });
    const x = { kind: "sc", url, paused: true, time: 0, dur: NaN, err: null, w: null, pending: false,
      swap(u) {
        x.url = u; x.time = 0; x.dur = NaN; x.err = null;
        x.w.load(u, { auto_play: true, visual: true, show_comments: false, hide_related: true, show_teaser: false, show_reposts: false,
          callback: () => { x.unavailable = false; x.check(); x.w.getDuration(d => { x.dur = d / 1000; P.emit("loadedmetadata"); }); x.w.setVolume(Math.round(P.volume * 100)); if (x.pending) x.w.play(); else x.w.pause(); } });
      },
      play() { x.pending = true; if (x.w) x.w.play(); }, pause() { x.pending = false; if (x.w) x.w.pause(); },
      seek(sec) { if (x.w) x.w.seekTo(sec * 1000); }, setVolume(v) { if (x.w) x.w.setVolume(Math.round(v * 100)); },
      destroy() { x.dead = true; host.innerHTML = ""; host.hidden = true; } };
    // Titre bloqué dans le pays de l'auditeur, ou limité à un extrait : on le signale pour passer au suivant
    x.check = () => x.w.getCurrentSound(snd => {
      const bad = !snd || snd.policy === "BLOCK" || snd.policy === "SNIP" || snd.streamable === false;
      if (bad) { x.unavailable = true; P.emit("unavailable"); }
    });
    scReady().then(() => {
      if (x.dead) return;
      const w = SC.Widget(ifr), E = SC.Widget.Events; x.w = w;
      w.bind(E.READY, () => { x.check(); w.getDuration(d => { x.dur = d / 1000; P.emit("loadedmetadata"); }); w.setVolume(Math.round(P.volume * 100)); if (x.pending) w.play(); });
      w.bind(E.PLAY, () => { x.paused = false; P.emit("play"); });
      w.bind(E.PAUSE, () => { x.paused = true; P.emit("pause"); });
      w.bind(E.FINISH, () => { x.paused = true; P.emit("pause"); P.emit("ended"); });
      w.bind(E.PLAY_PROGRESS, e => { x.time = e.currentPosition / 1000; P.emit("timeupdate"); });
      w.bind(E.ERROR, () => { x.err = { code: 4 }; P.emit("error"); });
    }).catch(() => { x.err = { code: 4 }; P.emit("error"); });
    return x;
  }
  // Lecteur Suno intégré : pas d'interface de commande publique, on l'affiche et l'auditeur touche ▶ dedans.
  // La durée vient de la fiche du titre ; « suivant » et « précédent » changent de chanson normalement.
  function makeSuno(url, P) {
    const host = extHost(), ifr = document.createElement("iframe");
    ifr.allow = "autoplay; encrypted-media"; ifr.title = "Lecteur Suno"; ifr.src = url;
    host.appendChild(ifr); host.dataset.kind = "suno";
    const x = { kind: "suno", url, paused: true, time: 0, dur: NaN, err: null, pending: false,
      play() { x.pending = true; }, pause() { x.pending = false; }, seek() {}, setVolume() {},
      destroy() { x.dead = true; host.innerHTML = ""; host.hidden = true; } };
    return x;
  }
  function makeYT(url, P) {
    const id = EXT_YT.exec(url)[1], host = extHost(), div = document.createElement("div");
    host.appendChild(div); host.dataset.kind = "yt";
    const x = { url, paused: true, time: 0, dur: NaN, err: null, p: null, pending: false, timer: 0,
      play() { x.pending = true; if (x.p && x.p.playVideo) x.p.playVideo(); }, pause() { x.pending = false; if (x.p && x.p.pauseVideo) x.p.pauseVideo(); },
      seek(sec) { if (x.p && x.p.seekTo) x.p.seekTo(sec, true); }, setVolume(v) { if (x.p && x.p.setVolume) x.p.setVolume(Math.round(v * 100)); },
      destroy() { x.dead = true; clearInterval(x.timer); try { if (x.p) x.p.destroy(); } catch {} host.innerHTML = ""; host.hidden = true; } };
    ytReady().then(() => {
      if (x.dead) return;
      x.p = new YT.Player(div, { videoId: id, width: "100%", height: "100%", playerVars: { playsinline: 1, rel: 0, modestbranding: 1 }, events: {
        onReady: () => { x.dur = x.p.getDuration() || NaN; P.emit("loadedmetadata"); x.p.setVolume(Math.round(P.volume * 100)); if (x.pending) x.p.playVideo(); },
        onStateChange: e => {
          if (e.data === 1) { x.paused = false; if (!(x.dur > 0)) { x.dur = x.p.getDuration(); P.emit("loadedmetadata"); } P.emit("play"); }
          else if (e.data === 2) { x.paused = true; P.emit("pause"); }
          else if (e.data === 0) { x.paused = true; P.emit("pause"); P.emit("ended"); }
        },
        onError: () => { x.err = { code: 4 }; P.emit("error"); } } });
      x.timer = setInterval(() => { if (x.p && x.p.getCurrentTime && !x.paused) { x.time = x.p.getCurrentTime(); P.emit("timeupdate"); } }, 250);
    }).catch(() => { x.err = { code: 4 }; P.emit("error"); });
    return x;
  }
  // Le lecteur SoundCloud / YouTube se place sur la pochette en plein écran, sinon dans une petite fenêtre.
  function placeExt() {
    const h = $("ext-host"); if (!h || h.hidden) return;
    const npOpen = !$("np").hidden;
    if (npOpen) {
      const r = document.querySelector(".np-art").getBoundingClientRect();
      Object.assign(h.style, { left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px" });
      h.classList.remove("docked");
    } else if (h.dataset.kind === "suno") { h.removeAttribute("style"); h.classList.remove("docked"); h.classList.add("tucked"); }
    else { h.removeAttribute("style"); h.classList.remove("tucked"); h.classList.add("docked"); }
  }
  addEventListener("resize", placeExt);
  const audio = new Player(media);
  audio.volume = store.get("vol", 1);
  $("vol").value = audio.volume;

  // ---------- utilitaires ----------
  const fmt = s => { if (!isFinite(s)) return "0:00"; s = Math.floor(s); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
  const nf = new Intl.NumberFormat("fr-FR");
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const norm = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
  const plural = (n, w) => nf.format(n) + " " + w + (n > 1 ? "s" : "");
  function hue(str) { let h = 0; for (const c of String(str)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; }
  function fallbackCover(t) {
    const h = hue((t.title || "") + (t.artist || ""));
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${h},75%,58%)"/><stop offset="1" stop-color="hsl(${(h + 70) % 360},70%,28%)"/></linearGradient></defs><rect width="100" height="100" fill="url(#g)"/><text x="50" y="63" font-family="sans-serif" font-size="36" font-weight="800" text-anchor="middle" fill="rgba(255,255,255,.9)">${esc((t.title || "?")[0].toUpperCase())}</text></svg>`;
    return "data:image/svg+xml;utf8," + encodeURIComponent(svg);
  }
  const coverOf = t => t.cover_url || fallbackCover(t);
  const imgTag = (t, cls = "") => `<img class="${cls}" src="${esc(coverOf(t))}" data-fb="${esc(t.id)}" alt="" loading="lazy">`;
  document.addEventListener("error", e => {
    const img = e.target;
    if (img.tagName === "IMG" && img.dataset.fb && !img.dataset.failed) {
      img.dataset.failed = "1";
      const t = S.all.find(x => x.id === img.dataset.fb) || { title: "?", artist: "" };
      img.src = fallbackCover(t);
    }
  }, true);
  // Suno bloque le MP3 direct : la vidéo MP4 publique contient la même piste audio.
  const playable = url => String(url || "").replace(/^(https:\/\/cdn1\.suno\.ai\/[0-9a-f-]{36})\.mp3$/i, "$1.mp4");
  const current = () => S.queue[S.order[S.pos]];
  let toastTimer;
  function toast(msg) { const el = $("toast"); el.textContent = msg; el.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => el.hidden = true, Math.max(2800, msg.length * 55)); }
  // Lien partagé : page t/<id>.html (pochette et titre dans l'aperçu WhatsApp, Facebook, X…), qui ouvre aussitôt le titre dans DOZE.
  function shareUrl(t) { if (/^[0-9a-f-]{36}$/.test(t.id)) return new URL("t/" + t.id + ".html", appUrl()).href; const u = new URL(location.href); u.search = "?t=" + t.id; u.hash = ""; return u.toString(); }
  function share(t) {
    openShare({ kind: "titre", title: `« ${t.title} » de ${t.artist}`, text: `🎧 Écoute « ${t.title} » de ${t.artist} sur DOZE`, url: shareUrl(t), cover: coverOf(t) });
  }
  // Même règle que slug() dans veille/outils/partage.py (pages a/<slug>.html) et que 404.html
  const artistSlug = n => String(n || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "artiste";
  const appUrl = () => { const u = new URL(location.href); u.search = ""; u.hash = ""; return u.toString(); };
  function shareApp() {
    openShare({ kind: "appli", title: "DOZE", text: "🎧 Découvre DOZE : la musique des talents en herbe, des artistes et des créateurs IA. Gratuit et sans pub. Chaque talent mérite d'être entendu.", url: appUrl(), cover: "icon-192.png" });
  }
  function shuffled(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  const GENRE_COLORS = {
    "afrobeat": ["#FF7A18", "#AF002D"], "coupe-decale": ["#00C9A7", "#005F73"], "zouglou": ["#F9D423", "#E65C00"],
    "rap": ["#8E2DE2", "#4A00E0"], "r&b": ["#EC008C", "#7A0BC0"], "pop": ["#FF5F6D", "#FFC371"], "gospel": ["#F2C766", "#8A5A00"],
    "reggae": ["#56AB2F", "#1D5C2F"], "electro": ["#00D2FF", "#3A47D5"], "rock": ["#CB356B", "#3D0F1F"], "jazz": ["#3A6073", "#16222A"],
    "classique": ["#C9B07A", "#4B3B1F"]
  };
  function genreColors(g) { const k = norm(g); if (GENRE_COLORS[k]) return GENRE_COLORS[k]; const h = hue(k); return [`hsl(${h},70%,52%)`, `hsl(${(h + 50) % 360},70%,26%)`]; }
  const genreBg = g => { const [a, b] = genreColors(g); return `linear-gradient(135deg, ${a}, ${b})`; };

  // ---------- Suno ----------
  const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
  function parseSuno(input) {
    const s = String(input || "").trim();
    const m = s.match(new RegExp("suno\\.(?:com|ai)/song/(" + UUID + ")", "i"))
      || s.match(new RegExp("cdn\\d?\\.suno\\.ai/(?:image_(?:large_)?)?(" + UUID + ")", "i"))
      || s.match(new RegExp("^(" + UUID + ")$", "i"));
    if (m) return { id: m[1].toLowerCase() };
    if (/suno\.(com|ai)\/s\//i.test(s)) return { short: true };
    return null;
  }
  const sunoAudio = id => `https://cdn1.suno.ai/${id}.mp4`;
  const sunoCover = id => `https://cdn2.suno.ai/image_large_${id}.jpeg`;

  // ---------- données ----------
  // Extrait la piste audio d'une vidéo dans le navigateur et la rend en WAV (pour servir d'inspiration au moteur).
  async function extractAudio(file) {
    try {
      const buf = await file.arrayBuffer();
      const AC = window.AudioContext || window.webkitAudioContext; const ctx = new AC();
      const audio = await ctx.decodeAudioData(buf); ctx.close();
      const n = audio.length, ch = Math.min(2, audio.numberOfChannels), sr = audio.sampleRate;
      const data = [...Array(ch)].map((_, c) => audio.getChannelData(c));
      const bytes = 44 + n * ch * 2, out = new DataView(new ArrayBuffer(bytes));
      const wr = (o, str) => { for (let i = 0; i < str.length; i++) out.setUint8(o + i, str.charCodeAt(i)); };
      wr(0, "RIFF"); out.setUint32(4, bytes - 8, true); wr(8, "WAVE"); wr(12, "fmt "); out.setUint32(16, 16, true);
      out.setUint16(20, 1, true); out.setUint16(22, ch, true); out.setUint32(24, sr, true); out.setUint32(28, sr * ch * 2, true);
      out.setUint16(32, ch * 2, true); out.setUint16(34, 16, true); wr(36, "data"); out.setUint32(40, n * ch * 2, true);
      let o = 44; for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) { let v = Math.max(-1, Math.min(1, data[c][i])); out.setInt16(o, v < 0 ? v * 32768 : v * 32767, true); o += 2; }
      return new Blob([out.buffer], { type: "audio/wav" });
    } catch (e) { console.warn("extraction audio", e); return null; }
  }

  // ---------- Studio IA : publier une chanson générée directement dans DOZE ----------
  // La chanson est générée par l'assistant DOZE (style + idée), puis l'admin dépose le fichier ici : DOZE l'héberge
  // dans son propre stockage et l'ajoute au catalogue. Son DOZE complet dès la première seconde, indépendant de Suno.
  const GENRES = ["Drill", "Afro", "Coupé-décalé", "Rumba", "Gospel", "Zouk", "Afrobeats", "Rap", "Amapiano", "Ndombolo"];
  function openStudio() {
    if (!sb || !adminKey) { toast("Réservé à l'administrateur."); return; }
    const me = (S.profile && S.profile.username) || "LA MEUTE";
    const ov = document.createElement("div"); ov.className = "import-ov"; ov.id = "studio-ov";
    ov.innerHTML = `<div class="import-box">
      <button class="import-x" type="button" aria-label="Fermer">×</button>
      <h2>✨ Créer une chanson</h2>
      <p class="import-help">Demande une chanson à l'assistant DOZE (un style + une idée ou des paroles) : il te la génère et te l'envoie. Dépose le fichier ici, remplis la fiche, et la chanson naît dans DOZE — son complet, égaliseur et Orbite, sans Suno.</p>
      <label class="studio-drop"><input id="st-file" type="file" accept="audio/mpeg,audio/mp3,audio/wav,audio/x-wav,audio/mp4,audio/x-m4a,.mp3,.wav,.m4a"><span id="st-file-lbl">🎵 Choisir le fichier audio</span></label>
      <div class="field"><label for="st-url">…ou colle le lien de la chanson (celui envoyé par l'assistant DOZE)</label><input id="st-url" type="url" placeholder="https://…/chanson.mp3"></div>
      <div class="field"><label for="st-title">Titre</label><input id="st-title" maxlength="120" placeholder="Titre de la chanson"></div>
      <div class="field"><label for="st-artist">Artiste</label><input id="st-artist" maxlength="80" value="${esc(me)}"></div>
      <div class="field"><label>Style</label><div class="chips" id="st-genres">${GENRES.map(g => `<button type="button" class="chip" data-g="${esc(g)}">${esc(g)}</button>`).join("")}</div></div>
      <div class="field"><label for="st-lyrics">Paroles (facultatif)</label><textarea id="st-lyrics" rows="4" placeholder="Colle les paroles pour l'affichage karaoké (facultatif)"></textarea></div>
      <div class="field"><label>🎧 Inspiration (facultatif) — une musique ou une vidéo dont DOZE reprend le style</label>
        <label class="studio-drop small ref"><input id="st-ref" type="file" accept="audio/*,video/*"><span id="st-ref-lbl">⬆️ Téléverser un audio ou une vidéo</span></label>
        <p id="st-ref-note" class="st-ref-note" hidden></p></div>
      <label class="studio-drop small"><input id="st-cover" type="file" accept="image/*"><span id="st-cover-lbl">🖼️ Pochette (facultatif)</span></label>
      <div class="import-foot"><span id="st-msg"></span><button class="btn btn-gold" id="st-go" type="button" disabled>Publier dans DOZE</button></div>
    </div>`;
    document.body.appendChild(ov);
    const close = () => ov.remove();
    ov.querySelector(".import-x").onclick = close;
    ov.addEventListener("click", e => { if (e.target === ov) close(); });
    let genre = "";
    ov.querySelector("#st-genres").onclick = e => { const b = e.target.closest("[data-g]"); if (!b) return; genre = b.dataset.g; ov.querySelectorAll("[data-g]").forEach(x => x.classList.toggle("is-on", x === b)); };
    const file = () => $("st-file").files[0], srcUrl = () => $("st-url").value.trim();
    const check = () => { $("st-go").disabled = !((file() || /^https:\/\//.test(srcUrl())) && $("st-title").value.trim() && $("st-artist").value.trim()); };
    $("st-file").onchange = () => { const f = file(); if (f) { $("st-file-lbl").textContent = "🎵 " + f.name; if (!$("st-title").value) $("st-title").value = f.name.replace(/\.[a-z0-9]+$/i, "").replace(/\s*\(\d+\)$/, ""); } check(); };
    $("st-cover").onchange = () => { const c = $("st-cover").files[0]; if (c) $("st-cover-lbl").textContent = "🖼️ " + c.name; };
    let refUrl = null;
    $("st-ref").onchange = async () => {
      const rf = $("st-ref").files[0]; if (!rf) return;
      const note = $("st-ref-note"); note.hidden = false; refUrl = null;
      if (rf.size > 40 * 1024 * 1024) { note.textContent = "Fichier trop lourd (40 Mo max). Choisis un extrait plus court."; return; }
      $("st-ref-lbl").textContent = "⬆️ " + rf.name; note.textContent = "Envoi de l'inspiration…";
      try {
        const isVideo = /^video\//.test(rf.type) || /\.(mp4|mov|webm|mkv|avi|m4v)$/i.test(rf.name);
        let blob = rf, ext = (rf.name.match(/\.([a-z0-9]+)$/i) || [, "mp3"])[1].toLowerCase(), ctype = rf.type || "audio/mpeg";
        if (isVideo) { const ex = await extractAudio(rf); if (ex) { blob = ex; ext = "wav"; ctype = "audio/wav"; } }   // on garde la piste audio de la vidéo
        const id = (crypto.randomUUID ? crypto.randomUUID() : Date.now() + "");
        const path = `refs/ref-${id}.${ext}`;
        const up = await sb.storage.from("songs").upload(path, blob, { contentType: ctype, upsert: true });
        if (up.error) throw up.error;
        refUrl = sb.storage.from("songs").getPublicUrl(path).data.publicUrl;
        note.innerHTML = `✓ Inspiration prête. <button type="button" class="link" data-copy-ref>Copier le lien</button> pour que l'assistant DOZE compose dans ce style.`;
        note.querySelector("[data-copy-ref]").onclick = () => { navigator.clipboard.writeText(refUrl).then(() => toast("Lien de l'inspiration copié"), () => toast(refUrl)); };
      } catch (err) { console.warn(err); note.textContent = "Envoi impossible : " + (err.message || err); }
    };
    $("st-title").oninput = $("st-artist").oninput = $("st-url").oninput = check;
    $("st-url").oninput = () => { if (srcUrl() && !$("st-title").value) { const n = srcUrl().split("/").pop().replace(/\.[a-z0-9]+$/i, "").replace(/[-_]+/g, " ").trim(); if (n) $("st-title").value = decodeURIComponent(n).slice(0, 120); } check(); };
    $("st-go").onclick = async () => {
      const go = $("st-go"); go.disabled = true; const m = $("st-msg"); m.textContent = "Envoi…";
      try {
        const f = file(), id = (crypto.randomUUID ? crypto.randomUUID() : Date.now() + "");
        let url;
        if (f) {
          const ext = (f.name.match(/\.([a-z0-9]+)$/i) || [, "mp3"])[1].toLowerCase();
          const path = `audio/studio-${id}.${ext}`;
          const up = await sb.storage.from("songs").upload(path, f, { contentType: f.type || "audio/mpeg", upsert: true });
          if (up.error) throw up.error;
          url = sb.storage.from("songs").getPublicUrl(path).data.publicUrl;
        } else { url = srcUrl(); }   // lien direct : le serveur DOZE va chercher le fichier et l'héberge lui-même
        let cover = null; const cf = $("st-cover").files[0];
        if (cf) { const cp = `covers/studio-${id}.${(cf.name.match(/\.([a-z0-9]+)$/i) || [, "jpg"])[1].toLowerCase()}`; const cu = await sb.storage.from("songs").upload(cp, cf, { contentType: cf.type, upsert: true }); if (!cu.error) cover = sb.storage.from("songs").getPublicUrl(cp).data.publicUrl; }
        const resp = await fetch(`${cfg.supabaseUrl}/functions/v1/suno-sync?addtrack`, { method: "POST",
          headers: { apikey: cfg.supabaseAnonKey, Authorization: "Bearer " + cfg.supabaseAnonKey, "Content-Type": "application/json" },
          body: JSON.stringify({ url, title: $("st-title").value.trim(), artist: $("st-artist").value.trim(), genre: genre || null, lyrics: $("st-lyrics").value.trim() || null, cover, made_with: "DOZE Studio IA", key: adminKey }) });
        const j = await resp.json().catch(() => null);
        if (!j || !j.ok) throw new Error(j && j.error || "échec");
        toast("🎉 « " + $("st-title").value.trim() + " » est dans DOZE, avec le son complet !");
        await load(); close();
      } catch (err) { console.warn(err); m.textContent = "Échec : " + (err.message || err); go.disabled = false; }
    };
  }

  // ---------- Import groupé des vrais fichiers Suno (administrateur) ----------
  // Suno chiffre son flux depuis déc. 2026 : la seule façon de retrouver le son DOZE complet (égaliseur, Orbite,
  // hors ligne) est d'héberger les fichiers d'origine. L'admin télécharge ses MP3 depuis son compte Suno et les dépose
  // ici d'un coup ; DOZE les range sur les bons titres par le nom, les envoie dans le stockage et répare chaque titre.
  // Archive .zip de Suno (sélection multiple › « Download All », aide officielle Suno) : on lit seulement le répertoire
  // central puis chaque son, morceau par morceau (file.slice), sans charger tout le zip en mémoire. Méthodes 0 (stocké)
  // et 8 (deflate, via DecompressionStream du navigateur). Renvoie des File audio prêts pour la reconnaissance par nom.
  async function unzipAudio(file) {
    const u8 = async (a, b) => new Uint8Array(await file.slice(a, b).arrayBuffer());
    const le = (b, o, n) => n === 2 ? b[o] | b[o + 1] << 8 : (b[o] | b[o + 1] << 8 | b[o + 2] << 16) + b[o + 3] * 16777216;
    const tailStart = Math.max(0, file.size - 65557), tail = await u8(tailStart, file.size);
    let e = -1; for (let i = tail.length - 22; i >= 0; i--) if (le(tail, i, 4) === 0x06054b50) { e = i; break; }
    if (e < 0) throw new Error("archive illisible");
    const count = le(tail, e + 10, 2), cdSize = le(tail, e + 12, 4), cdOff = le(tail, e + 16, 4);
    const cd = await u8(cdOff, cdOff + cdSize), dec = new TextDecoder(), out = [];
    const TYPES = { mp3: "audio/mpeg", wav: "audio/wav", m4a: "audio/mp4", mp4: "audio/mp4" };
    for (let p = 0, k = 0; k < count && p + 46 <= cd.length; k++) {
      if (le(cd, p, 4) !== 0x02014b50) break;
      const method = le(cd, p + 10, 2), csize = le(cd, p + 20, 4), nl = le(cd, p + 28, 2), xl = le(cd, p + 30, 2), cl = le(cd, p + 32, 2), loc = le(cd, p + 42, 4);
      const name = dec.decode(cd.subarray(p + 46, p + 46 + nl)); p += 46 + nl + xl + cl;
      const ext = (name.match(/\.([a-z0-9]+)$/i) || [, ""])[1].toLowerCase();
      if (!TYPES[ext] || /(^|\/)(__MACOSX|\.)/.test(name)) continue;
      const lh = await u8(loc, loc + 30), start = loc + 30 + le(lh, 26, 2) + le(lh, 28, 2);
      let blob = file.slice(start, start + csize);
      if (method === 8) {
        if (typeof DecompressionStream === "undefined") throw new Error("décompresse le .zip d'abord (navigateur trop ancien)");
        blob = await new Response(blob.stream().pipeThrough(new DecompressionStream("deflate-raw"))).blob();
      } else if (method !== 0) continue;
      out.push(new File([blob], name.split("/").pop(), { type: TYPES[ext] }));
    }
    return out;
  }
  function openSunoImport() {
    if (!sb || !adminKey) { toast("Réservé à l'administrateur."); return; }
    const sunoTracks = S.all.filter(t => t.source === "suno");
    const onDoze = t => /\/storage\/v1\/object\/public\/songs\//.test(t.audio_url || "");
    const remaining = () => sunoTracks.filter(t => !onDoze(t));
    const ov = document.createElement("div"); ov.className = "import-ov"; ov.id = "import-ov";
    ov.innerHTML = `<div class="import-box">
      <button class="import-x" type="button" aria-label="Fermer">×</button>
      <h2>Remplacer les sons par tes fichiers Suno</h2>
      <p class="import-help">Sur Suno (ordinateur), sélectionne toutes tes chansons (clic sur la première, Maj + clic sur la dernière) puis ⋯ › <b>Download All</b> : Suno te donne un fichier .zip. Dépose ce .zip (ou tes MP3) ici : DOZE reconnaît chaque titre par son nom et remet l'égaliseur et Orbite.</p>
      <label class="import-drop"><input id="import-files" type="file" accept="audio/mpeg,audio/mp3,audio/wav,audio/x-wav,audio/mp4,audio/x-m4a,.mp3,.wav,.m4a,.zip,application/zip,application/x-zip-compressed" multiple>
        <span>📂 Choisir le .zip ou mes fichiers</span></label>
      <div id="import-local" class="import-local" hidden></div>
      <div id="import-list" class="import-list"></div>
      <div class="import-foot"><span id="import-count"></span><button class="btn btn-gold" id="import-go" type="button" disabled>Envoyer</button></div>
      <div id="import-progress" class="import-progress"></div>
    </div>`;
    document.body.appendChild(ov);
    const paintProgress = () => {
      const tot = sunoTracks.length, left = remaining(), done = tot - left.length, el = ov.querySelector("#import-progress"); if (!el) return;
      el.innerHTML = `<div class="import-bar"><i style="width:${tot ? Math.round(done / tot * 100) : 0}%"></i></div>
        <b>${done} / ${tot} déjà en son DOZE complet.</b>
        ${left.length ? `<details><summary>${plural(left.length, "titre")} encore chez Suno (à remplacer quand tu peux)</summary><ul>${left.slice(0, 80).map(t => `<li>${esc(t.title)}${onDoze(t) ? "" : ""} <span>${esc(t.artist)}</span></li>`).join("")}</ul></details>` : "🎉 Tout ton catalogue est hébergé par DOZE, indépendant de Suno."}`;
    };
    paintProgress();
    const close = () => { ov.remove(); };
    ov.querySelector(".import-x").onclick = close;
    ov.addEventListener("click", e => { if (e.target === ov) close(); });
    // Envoi d'un son dans le stockage DOZE puis réparation du titre (clé admin vérifiée côté serveur)
    const sendAudio = async (tid, blob, ext, type) => {
      const path = `audio/repl-${tid}-${Date.now()}.${ext}`;
      const up = await sb.storage.from("songs").upload(path, blob, { contentType: type, upsert: true });
      if (up.error) throw up.error;
      const url = sb.storage.from("songs").getPublicUrl(path).data.publicUrl;
      const resp = await fetch(`${cfg.supabaseUrl}/functions/v1/suno-sync?setaudio`, { method: "POST",
        headers: { apikey: cfg.supabaseAnonKey, Authorization: "Bearer " + cfg.supabaseAnonKey, "Content-Type": "application/json" },
        body: JSON.stringify({ id: tid, url, key: adminKey }) });
      const j = await resp.json().catch(() => null);
      if (!j || !j.ok) throw new Error(j && j.error || "échec");
      const t = byId(tid); if (t) t.audio_url = url;
    };
    // Sons déjà téléchargés sur CE téléphone (copies d'avant la fermeture de Suno, intactes) : on les met à l'abri
    // dans le stockage DOZE pour que tout le monde retrouve le son DOZE complet. Chaque copie est vérifiée (en-tête audio).
    const localBox = ov.querySelector("#import-local");
    const paintLocal = () => {
      const ids = remaining().filter(t => offline[t.id]).map(t => t.id);
      localBox.hidden = !ids.length || !("caches" in window);
      if (localBox.hidden) return;
      localBox.innerHTML = `<p><b>📱 ${plural(ids.length, "son")} téléchargé${ids.length > 1 ? "s" : ""} sur ce téléphone</b> encore chez Suno. Mets-les à l'abri dans DOZE : ils retrouvent l'égaliseur, Orbite et la lecture pour tout le monde.</p>
        <button class="btn btn-gold" type="button" id="import-local-go">${ids.length > 1 ? `Mettre à l'abri ces ${ids.length} sons` : "Mettre ce son à l'abri"}</button><div id="import-local-st" class="import-local-st"></div>`;
      ov.querySelector("#import-local-go").onclick = async e => {
        const b = e.currentTarget, st = ov.querySelector("#import-local-st"); b.disabled = true;
        let cache; try { cache = await caches.open(OFF_CACHE); } catch { st.textContent = "Stockage du téléphone inaccessible."; return; }
        let done = 0, fail = 0;
        for (const id of ids) {
          const o = offline[id]; st.textContent = `⏳ ${done + fail + 1} / ${ids.length} : ${o.t.title || ""}`;
          try {
            const hit = await cache.match(playable(o.t.audio_url)); if (!hit) throw new Error("copie absente");
            const blob = await hit.blob();
            if (!isAudioHead(new Uint8Array(await blob.slice(0, 12).arrayBuffer()))) throw new Error("copie illisible");
            const mp4 = /\.(mp4|m4a)(\?|$)/i.test(playable(o.t.audio_url));
            await sendAudio(id, blob, mp4 ? "mp4" : "mp3", blob.type && blob.type.startsWith("audio") ? blob.type : (mp4 ? "audio/mp4" : "audio/mpeg"));
            done++;
          } catch (err) { console.warn(err); fail++; }
        }
        st.textContent = `✅ ${plural(done, "son")} mis à l'abri${fail ? ` · ${fail} en échec (copie absente ou abîmée)` : ""}.`;
        toast(`${plural(done, "son")} remis en son DOZE complet.`);
        if (done) { await load(); paintProgress(); paintLocal(); }
      };
    };
    paintLocal();
    let rows = [];
    const normName = s => norm(String(s).replace(/\.[a-z0-9]+$/i, "").replace(/\s*\(\d+\)$/, "").replace(/[_-]+/g, " "));
    const paint = () => {
      const list = $("import-list"), opts = t => sunoTracks.map(x => `<option value="${x.id}"${rows.find(r => r.tid === x.id && r.file !== null) ? "" : ""}>${esc(x.title)} — ${esc(x.artist)}</option>`).join("");
      list.innerHTML = rows.map((r, i) => `<div class="import-row ${r.tid ? "ok" : "no"}">
        <span class="import-fn" title="${esc(r.file.name)}">${esc(r.file.name)}</span>
        <select data-ir="${i}"><option value="">— ignorer —</option>${sunoTracks.map(x => `<option value="${x.id}" ${r.tid === x.id ? "selected" : ""}>${esc(x.title)} — ${esc(x.artist)}</option>`).join("")}</select>
        <span class="import-st" id="import-st-${i}">${r.tid ? "✓" : "?"}</span></div>`).join("");
      list.querySelectorAll("[data-ir]").forEach(sel => sel.onchange = () => { rows[+sel.dataset.ir].tid = sel.value || null; paint(); });
      const n = rows.filter(r => r.tid).length;
      $("import-count").textContent = rows.length ? `${n} / ${rows.length} reconnu${n > 1 ? "s" : ""}` : "";
      $("import-go").disabled = !n;
    };
    $("import-files").onchange = async e => {
      const used = new Set(), files = [];
      for (const f of e.target.files) {
        if (!/\.zip$/i.test(f.name) && !/zip/.test(f.type)) { files.push(f); continue; }
        $("import-count").textContent = "⏳ Ouverture du .zip…";
        try { const got = await unzipAudio(f); files.push(...got); toast(`${plural(got.length, "son")} trouvé${got.length > 1 ? "s" : ""} dans ${f.name}`); }
        catch (err) { console.warn(err); toast(`Impossible d'ouvrir ${f.name} : ${err.message}`); }
      }
      rows = files.map(f => {
        const nm = normName(f.name);
        let m = sunoTracks.find(t => !used.has(t.id) && norm(t.title) === nm);
        if (!m) m = sunoTracks.find(t => !used.has(t.id) && (norm(t.title).includes(nm) || nm.includes(norm(t.title))) && nm.length > 3);
        if (m) used.add(m.id);
        return { file: f, tid: m ? m.id : null };
      });
      paint();
    };
    $("import-go").onclick = async () => {
      const go = $("import-go"); go.disabled = true; let done = 0, fail = 0;
      for (let i = 0; i < rows.length; i++) {
        const r = rows[i]; if (!r.tid) continue;
        const st = $("import-st-" + i); st.textContent = "⏳";
        try {
          const ext = (r.file.name.match(/\.([a-z0-9]+)$/i) || [, "mp3"])[1].toLowerCase();
          await sendAudio(r.tid, r.file, ext, r.file.type || "audio/mpeg");
          st.textContent = "✅"; done++;
        } catch (err) { console.warn(err); st.textContent = "❌"; fail++; }
      }
      toast(`${done} son${done > 1 ? "s" : ""} remplacé${done > 1 ? "s" : ""}${fail ? ", " + fail + " en échec" : ""}. L'égaliseur et Orbite fonctionnent de nouveau.`);
      go.textContent = "Terminé";
      if (done) { await load(); paintProgress(); }
    };
  }

  async function load() {
    if (!sb) { S.loaded = true; const off = Object.values(offline); if (off.length) { S.offlineMode = true; S.all = off.map(o => ({ likes: 0, ...o.t })); } render(); return; }
    const cols = "id,title,artist,genre,source,suno_id,audio_url,cover_url,plays,likes,created_at";
    let { data, error } = await sb.from("tracks").select(cols + ",ai,made_with,user_id").order("created_at", { ascending: false }).limit(1000);
    if (error) ({ data, error } = await sb.from("tracks").select(cols + ",ai,made_with").order("created_at", { ascending: false }).limit(1000));
    S.hasV3 = !error;
    if (error) ({ data, error } = await sb.from("tracks").select(cols).order("created_at", { ascending: false }).limit(1000));
    S.hasV2 = S.hasV3 || !error;
    if (error) ({ data, error } = await sb.from("tracks").select("*").order("created_at", { ascending: false }).limit(1000));
    S.loaded = true;
    if (error) {
      const off = Object.values(offline);
      if (off.length) { S.offlineMode = true; S.all = off.map(o => ({ likes: 0, ...o.t })); render(); return; }
      S.error = true; render(); return;
    }
    S.offlineMode = false;
    S.all = (data || []).map(t => ({ likes: 0, ...t }));
    S.loadedAt = Date.now();
    render();
    setTimeout(() => { (S.ctx.hero || []).concat(S.all.slice(0, 2)).forEach(warmTrack); }, 1500);   // le titre à la une démarrera tout de suite
    sb.rpc("can_edit", { p_id: "00000000-0000-4000-8000-000000000000", p_key: "00000000-0000-4000-8000-000000000000" }).then(r => { S.hasV4 = !r.error; });
    if (S.hasV2) {
      const w = await sb.rpc("top_week", { p_limit: 20 });
      if (!w.error && w.data) { S.week = w.data.map(r => { const t = byId(r.track_id); return t && { ...t, weekLikes: r.n }; }).filter(Boolean); if (S.view === "accueil") render(); }
    }
  }
  const byId = id => S.all.find(t => t.id === id) || (S.trends || []).find(t => t.id === id);
  // ---------- 🔥 Tendances : les sons en vogue (Afrique, France, Europe, États-Unis), lus via le lecteur officiel YouTube ----------
  S.trends = []; S.trendReg = store.get("trendReg", "");
  const blockedHere = new Set(store.get("scBlocked", []));   // titres SoundCloud bloqués dans le pays de cet appareil
  async function loadTrends() {
    try {
      const r = await fetch("trends.json?d=" + new Date().toISOString().slice(0, 10), { cache: "no-store" }); if (!r.ok) return;
      const j = await r.json();
      S.trends = (j.items || []).map(x => ({ ...x, trend: true, source: /soundcloud\.com/.test(x.audio_url) ? "soundcloud" : "youtube", plays: 0, likes: 0, genre: x.region, created_at: j.updated }));
      S.trendsUpdated = j.updated;
      if (S.trends.some(t => t.source === "soundcloud")) scReady().catch(() => {});
      if (S.view === "accueil") render();
    } catch {}
  }
  const REG = { "": "Tout", "Afrique": "🌍 Afrique", "France": "🇫🇷 France", "Europe": "🇪🇺 Europe", "États-Unis": "🇺🇸 États-Unis" };
  function trendShelf() {
    if (!S.trends.length) return "";
    const list = S.trends.filter(t => (!S.trendReg || t.region === S.trendReg) && !blockedHere.has(t.id));
    S.ctx.trends = list;
    const d = S.trendsUpdated ? new Date(S.trendsUpdated + "T12:00:00").toLocaleDateString("fr-FR", { day: "numeric", month: "long" }) : "";
    return `<section class="trends"><div class="sec-head"><div><h2>🔥 Tendances</h2><p>Les sons qui cartonnent cette semaine${d ? " · mis à jour le " + d : ""} · lecteur officiel SoundCloud · continue écran verrouillé</p></div><span class="trend-acts"><button class="link" type="button" data-shuffle-ctx="trends">🔀 Aléatoire</button><button class="link" type="button" data-play-ctx="trends">Tout écouter</button></span></div>
      ${isIOS ? `<p class="trend-note">📱 Sur iPhone : touche ▶ dans le lecteur SoundCloud pour lancer chaque titre. Il continue ensuite écran verrouillé.</p>` : ""}
      <div class="chips trend-chips">${Object.entries(REG).map(([k, n]) => `<button class="chip${S.trendReg === k ? " is-on" : ""}" type="button" data-trend-reg="${k}">${n}</button>`).join("")}</div>
      <div class="shelf">${list.map((t, i) => card(t, "trends", i)).join("")}</div></section>`;
  }
  const newest = () => S.all.slice();
  // Nouveaux sons : publiés depuis moins de 7 jours, ou depuis la dernière visite de l'auditeur.
  const NEW_DAYS = 7, prevSeen = store.get("seenAt", 0);
  setTimeout(() => store.set("seenAt", Date.now()), 15000);   // la visite compte une fois l'accueil vu
  const ts = t => { const v = Date.parse(t && t.created_at); return isNaN(v) ? 0 : v; };
  const isNew = t => !!t && !t.trend && Date.now() - ts(t) < NEW_DAYS * 864e5;
  const isUnseen = t => !!t && !t.trend && prevSeen > 0 && ts(t) > prevSeen;
  const fresh = () => S.all.filter(isNew);
  function ago(t) {
    const m = Math.max(1, Math.round((Date.now() - ts(t)) / 6e4));
    return m < 60 ? `il y a ${m} min` : m < 1440 ? `il y a ${Math.round(m / 60)} h` : m < 2880 ? "hier" : `il y a ${Math.round(m / 1440)} jours`;
  }
  const newTag = t => isNew(t) ? `<span class="new-tag${isUnseen(t) ? " unseen" : ""}">${isUnseen(t) ? "NOUVEAU ●" : "NOUVEAU"}</span>` : "";
  const popular = () => S.all.slice().sort((a, b) => b.plays - a.plays || (b.created_at > a.created_at ? 1 : -1));
  function gems() {
    // Pépites : les titres encore peu écoutés, mélangés à chaque visite, pour que chacun ait sa chance.
    if (S.all.length < 2) return [];
    const sorted = S.all.slice().sort((a, b) => a.plays - b.plays);
    return shuffled(sorted.slice(0, Math.max(6, Math.ceil(sorted.length / 2)))).slice(0, 14);
  }
  function artists() {
    const m = new Map();
    for (const t of S.all) {
      const k = norm(t.artist);
      if (!m.has(k)) m.set(k, { name: t.artist, tracks: [], plays: 0 });
      const a = m.get(k); a.tracks.push(t); a.plays += t.plays;
    }
    return [...m.values()].sort((a, b) => b.plays - a.plays || b.tracks.length - a.tracks.length);
  }
  function genres() {
    const m = new Map();
    for (const t of S.all) { if (!t.genre) continue; const k = norm(t.genre); if (!m.has(k)) m.set(k, { name: t.genre, n: 0 }); m.get(k).n++; }
    return [...m.values()].sort((a, b) => b.n - a.n);
  }

  // ---------- rendu : composants ----------
  const offBadge = `<span class="off-badge" title="Disponible hors ligne" aria-label="Disponible hors ligne"><svg viewBox="0 0 24 24"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20m-1 5h2v6l2.6-2.6L17 11.8 12 16.8l-5-5 1.4-1.4L11 13z"/></svg></span>`;
  // Bouton « Hors ligne » d'une liste : télécharge tous ses titres en un clic, avec la progression
  S.packs = {}; S.packRun = {};
  function offBtn(list, key) {
    const ok = list.filter(canOffline); if (!ok.length) return "";
    S.packs[key] = ok.map(t => t.id);
    return `<button class="btn btn-off${ok.every(t => offline[t.id]) ? " is-done" : ""}${S.packRun[key] ? " is-run" : ""}" type="button" data-pack="${key}">${packLabel(key)}</button>`;
  }
  function packLabel(key) {
    const ids = S.packs[key] || [], done = ids.filter(id => offline[id]).length, run = S.packRun[key];
    if (run) return `<span class="spin" aria-hidden="true"></span> Téléchargement ${done}/${ids.length}`;
    if (done === ids.length) return `<svg viewBox="0 0 24 24"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20m-1 5h2v6l2.6-2.6L17 11.8 12 16.8l-5-5 1.4-1.4L11 13z"/></svg> Hors ligne ✓`;
    return `<svg viewBox="0 0 24 24"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20m-1 5h2v6l2.6-2.6L17 11.8 12 16.8l-5-5 1.4-1.4L11 13z"/></svg> ${done ? `Hors ligne (${done}/${ids.length})` : "Télécharger"}`;
  }
  function paintPack(key) { document.querySelectorAll(`[data-pack="${key}"]`).forEach(b => { b.innerHTML = packLabel(key); b.classList.toggle("is-done", (S.packs[key] || []).every(id => offline[id])); b.classList.toggle("is-run", !!S.packRun[key]); }); }
  async function runPack(key) {
    const ids = S.packs[key] || [];
    if (S.packRun[key]) { S.packRun[key] = "stop"; return; }
    if (ids.every(id => offline[id])) {
      const np = ids.filter(precious).length;
      if (!confirm(np ? PRECIOUS_MSG(np) : "Retirer ces " + ids.length + " titres des téléchargements ?")) return;
      for (const id of ids) await removeOffline(id, true, true);
      toast("Retiré des téléchargements"); paintPack(key); refreshMarks(); return;
    }
    if (!("caches" in window) || !("serviceWorker" in navigator)) { toast("Ce navigateur ne permet pas l'écoute hors ligne. Ouvre DOZE dans Safari ou Chrome."); return; }
    S.packRun[key] = true; paintPack(key);
    const todo = ids.filter(id => !offline[id]).map(byId).filter(Boolean); let fail = 0, held = 0;
    const worker = async () => { while (todo.length && S.packRun[key] === true) { const t = todo.shift(); await downloadTrack(t, true, true); if (!offline[t.id]) { if (onSuno(t) && navigator.onLine !== false) held++; else fail++; } paintPack(key); } };
    await Promise.all([worker(), worker()]);           // deux titres à la fois
    const stopped = S.packRun[key] === "stop"; delete S.packRun[key]; paintPack(key); refreshMarks();
    const ok = ids.filter(id => offline[id]).length;
    toast(stopped ? "Téléchargement interrompu" : held || fail ? `${plural(ok, "titre")} disponible${ok > 1 ? "s" : ""} hors ligne${held ? ` · ${held} encore chez Suno (bloqué${held > 1 ? "s" : ""} par Suno, ${held > 1 ? "ils reviendront" : "il reviendra"} une fois mis à l'abri dans DOZE)` : ""}${fail ? ` · ${fail} échec(s), réessaie plus tard` : ""}` : "Tout est disponible hors ligne ✓ Écoute même sans connexion");
  }
  function card(t, ctx, i) {
    const cur = current();
    return `<div class="card${cur && cur.id === t.id ? " is-current" : ""}${isNew(t) ? " is-new" : ""}" style="--i:${Math.min(i, 12)}" data-ctx="${ctx}" data-i="${i}" role="button" tabindex="0" aria-label="Écouter ${esc(t.title)} de ${esc(t.artist)}">
      <div class="art">${imgTag(t)}${t.ai ? '<span class="ai-tag">IA</span>' : ""}${newTag(t)}${t.bg ? '<span class="bg-tag" title="Continue écran verrouillé">🎧</span>' : ""}${offline[t.id] ? offBadge : ""}
        <button class="fab" type="button" tabindex="-1" aria-hidden="true">${cur && cur.id === t.id && !audio.paused ? '<svg viewBox="0 0 24 24"><path d="M6 19h4V5H6zm8-14v14h4V5z"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>'}</button></div>
      <strong>${esc(t.title)}</strong><span class="sub">${esc(t.artist)}</span></div>`;
  }
  function shelf(title, sub, tracks, ctx, more, cls) {
    if (!tracks.length) return "";
    S.ctx[ctx] = tracks;
    return `<section${cls ? ` class="${cls}"` : ""}><div class="sec-head"><div><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ""}</div>${more || ""}</div>
      <div class="shelf">${tracks.map((t, i) => card(t, ctx, i)).join("")}</div></section>`;
  }
  function artistShelf(list) {
    if (!list.length) return "";
    return `<section><div class="sec-head"><div><h2>Artistes</h2><p>Les talents de DOZE, connus ou en herbe</p></div></div>
      <div class="shelf">${list.slice(0, 20).map(a => `<div class="card artist" data-artist="${esc(a.name)}" role="button" tabindex="0">
        <div class="art">${imgTag(a.tracks[0])}</div><strong>${esc(a.name)}</strong><span class="sub">${plural(a.tracks.length, "titre")}</span></div>`).join("")}</div></section>`;
  }
  function rows(tracks, ctx, opts = {}) {
    if (!tracks.length) return "";
    S.ctx[ctx] = tracks;
    const cur = current();
    return `<ol class="list">${tracks.map((t, i) => {
      const playing = cur && cur.id === t.id;
      return `<li class="row-t${playing ? " is-current" : ""}" data-ctx="${ctx}" data-i="${i}" tabindex="0">
        <span class="t-num">${playing ? `<span class="eq${audio.paused ? " paused" : ""}"><i></i><i></i><i></i></span>` : i + 1}</span>
        ${imgTag(t, "t-cover")}
        <span class="t-text"><span class="t-title">${offline[t.id] ? '<svg class="dl-mark" viewBox="0 0 24 24" role="img" aria-label="Disponible hors ligne"><title>Disponible hors ligne</title><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20m-1 5h2v6l2.6-2.6L17 11.8 12 16.8l-5-5 1.4-1.4L11 13z"/></svg>' : ""}${esc(t.title)}${isNew(t) ? '<span class="new-pill">NOUVEAU</span>' : ""}</span><span class="t-sub">${opts.noArtist ? (t.genre ? esc(t.genre) : "Single") : `<button type="button" data-artist="${esc(t.artist)}">${esc(t.artist)}</button>`}</span></span>
        <span class="t-genre">${t.genre ? esc(t.genre) : ""}</span>
        <span class="t-plays">${plural(t.plays, "écoute")}${t.likes ? ` · ${nf.format(t.likes)} ♥` : ""}</span>
        <span class="t-acts">
          <button class="ic like" type="button" data-like="${t.id}" aria-pressed="${favs.has(t.id)}" aria-label="Coup de cœur"><svg viewBox="0 0 24 24"><path d="M12 21 10.6 19.7C5.4 15 2 11.9 2 8.1 2 5 4.4 2.6 7.5 2.6c1.7 0 3.4.8 4.5 2.1a6 6 0 0 1 4.5-2.1C19.6 2.6 22 5 22 8.1c0 3.8-3.4 6.9-8.6 11.6z"/></svg></button>
          ${opts.removable ? `<button class="ic" type="button" data-remove="${i}" aria-label="Retirer de la playlist"><svg viewBox="0 0 24 24"><path d="M19 6.4 17.6 5 12 10.6 6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12z"/></svg></button>` : ""}
          <button class="ic" type="button" data-menu="${t.id}" aria-label="Plus d'options"><svg viewBox="0 0 24 24"><path d="M12 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4m0 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4m0 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4"/></svg></button>
        </span></li>`;
    }).join("")}</ol>`;
  }
  const mobileBrand = `<div class="mobile-brand"><a class="brand" href="#accueil"><img class="brand-logo" src="brand/logo-doze.webp" alt="DOZE"></a><span class="mb-actions"><a class="ic" href="#compte" title="Mon compte" aria-label="Mon compte"><svg viewBox="0 0 24 24"><path d="M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9m0 2c-3.3 0-9 1.7-9 5v2h18v-2c0-3.3-5.7-5-9-5"/></svg></a><button class="ic" type="button" data-install title="Installer l'appli" aria-label="Installer l'appli"><svg viewBox="0 0 24 24"><path d="M5 20h14v-2H5zM19 9h-4V3H9v6H5l7 7z"/></svg></button><button class="ic" type="button" data-share-app title="Partager DOZE" aria-label="Partager DOZE"><svg viewBox="0 0 24 24"><path d="M18 16a3 3 0 0 0-2 .8L8.9 12.7a3 3 0 0 0 0-1.4L16 7.2A3 3 0 1 0 15 5l.1.7L8 9.8a3 3 0 1 0 0 4.4l7.1 4.2-.1.6a3 3 0 1 0 3-3"/></svg></button><span class="ver">v${VERSION}</span></span></div>`;
  const playIcon = '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>';
  const shuffleIcon = '<svg viewBox="0 0 24 24"><path d="M10.6 9.2 5.4 4 4 5.4l5.2 5.2zM14.5 4l2 2L4 18.6 5.4 20 18 7.5l2 2V4zm.3 9.4-1.4 1.4 3.1 3.1-2 2H20v-5.5l-2 2z"/></svg>';
  function greeting() { const h = new Date().getHours(); return h < 5 ? "Bonne nuit" : h < 12 ? "Bonjour" : h < 18 ? "Bon après-midi" : "Bonsoir"; }

  // ---------- vues ----------
  const views = {
    orbite() { return orbView(); },
    accueil() {
      if (!S.loaded) return mobileBrand + `<h1 class="greet">${greeting()}</h1><div class="empty">Chargement des créations…</div>`;
      if (S.offlineMode && !S.all.length) return mobileBrand + `<div class="empty">Pas de connexion et aucun titre téléchargé.</div>`;
      if (S.error) return mobileBrand + `<div class="empty">Impossible de charger les chansons. Vérifie ta connexion, puis recharge la page.</div>`;
      if (!S.all.length) return mobileBrand + `<h1 class="greet">${greeting()}</h1><div class="empty"><strong>DOZE attend sa première chanson.</strong><span>Publie la tienne : elle sera la première que le monde entendra ici.</span><a class="btn btn-gold" href="#publier">Publier ma chanson</a></div>`;
      const latest = newest()[0], heroNew = latest && Date.now() - ts(latest) < 3 * 864e5;
      const top = heroNew ? latest : popular()[0];
      S.ctx.hero = [top];
      const fr = fresh(), unseen = S.all.filter(isUnseen);
      const recent = history.map(byId).filter(Boolean).slice(0, 12);
      const showInstall = !isInstalled() && matchMedia("(max-width: 860px)").matches && !store.get("noInstallBanner", false);
      return mobileBrand + `${S.offlineMode ? '<div class="offline-banner">📴 Hors connexion : tu écoutes tes titres téléchargés.</div>' : ""}${showInstall ? `<div class="install-banner"><img src="icon-192.png" alt=""><span><b>Installe DOZE</b>Sur ton écran d'accueil, comme une vraie appli, même hors connexion.</span><button class="btn btn-gold" type="button" data-install>Installer</button><button class="ic" type="button" data-hide-install aria-label="Masquer"><svg viewBox="0 0 24 24"><path d="M19 6.4 17.6 5 12 10.6 6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12z"/></svg></button></div>` : ""}<h1 class="greet">${greeting()}</h1>
        <section class="hero">
          <div class="hero-bg" style="background-image:url('${esc(coverOf(top))}')"></div>
          ${imgTag(top)}
          <div class="hero-text">
            <span class="eyebrow${heroNew ? " eyebrow-new" : ""}">${heroNew ? `🆕 Nouveau son · publié ${ago(top)}` : "À la une · le plus écouté"}</span>
            <h1>${esc(top.title)}</h1>
            <span class="by">${esc(top.artist)}${top.genre ? " · " + esc(top.genre) : ""}</span>
            <div class="stats"><span>${plural(top.plays, "écoute")}</span>${top.likes ? `<span>${nf.format(top.likes)} ♥</span>` : ""}</div>
            <div class="hero-actions">
              <button class="btn btn-gold" type="button" data-ctx="hero" data-i="0">${playIcon} Écouter</button>
              <button class="btn" type="button" data-shuffle-all>${shuffleIcon} Tout en aléatoire</button>
            </div>
          </div>
        </section>
        ${unseen.length ? `<button class="new-banner" type="button" data-play-unseen><span class="nb-dot"></span><span><b>${unseen.length > 1 ? `${unseen.length} nouveaux sons` : "1 nouveau son"} depuis ta dernière visite</b><small>${esc(unseen.slice(0, 3).map(t => t.title).join(" · "))}${unseen.length > 3 ? "…" : ""}</small></span><span class="nb-play">${playIcon} Écouter</span></button>` : ""}
        <a class="orb-teaser" href="#orbite"><span class="ot-orbs"><i></i><i></i><i></i></span><span><small>Exclusivité DOZE</small><b>Orbite : sculpte le son autour de toi</b><em>Place la voix, les basses et l'ambiance où tu veux, en 3D, sur n'importe quel titre.</em></span><span class="ot-go">Essayer</span></a>
        ${shelf("Nouveaux sons", fr.length ? `${plural(fr.length, "titre")} publié${fr.length > 1 ? "s" : ""} ces ${NEW_DAYS} derniers jours` : "Les dernières créations publiées", (fr.length >= 4 ? fr : newest()).slice(0, 20), "new", `<a class="link" href="#rechercher">Tout voir</a>`, "sec-new")}
        ${shelf("Écoutés récemment", "", recent, "recent")}
        ${trendShelf()}
        ${shelf("Coups de cœur de la semaine", "Les titres les plus aimés ces 7 derniers jours", S.week, "week")}
        ${shelf("Pépites à découvrir", "Des titres encore peu écoutés, mis en avant à tour de rôle", gems(), "gems")}
        ${shelf("Les plus écoutées", "", popular().slice(0, 16), "top")}
        ${artistShelf(artists())}
        ${genres().length ? `<section><div class="sec-head"><div><h2>Parcourir par genre</h2></div></div><div class="genres">${genres().map(g => `<button class="genre" type="button" data-genre="${esc(g.name)}" style="background:${genreBg(g.name)}">${esc(g.name)}<small>${plural(g.n, "titre")}</small></button>`).join("")}</div></section>` : ""}`;
    },
    rechercher() {
      const q = norm(S.q);
      const g = S.genre ? norm(S.genre) : null;
      const res = S.all.filter(t => (!g || norm(t.genre) === g) && (!q || norm(t.title + " " + t.artist + " " + (t.genre || "")).includes(q)));
      const gs = genres();
      return mobileBrand + `<h1 class="greet">Rechercher</h1>
        <label class="search"><svg viewBox="0 0 24 24"><path d="M15.5 14h-.8l-.3-.3A6.5 6.5 0 1 0 9.5 16a6.5 6.5 0 0 0 4.2-1.6l.3.3v.8l5 5 1.5-1.5zm-6 0a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9"/></svg>
          <input id="q" type="search" placeholder="Titre, artiste ou genre" value="${esc(S.q)}" autocomplete="off" aria-label="Rechercher"></label>
        ${gs.length ? `<div class="chips"><button class="chip${!S.genre ? " is-on" : ""}" type="button" data-chip="">Tout</button>${gs.map(x => `<button class="chip${g === norm(x.name) ? " is-on" : ""}" type="button" data-chip="${esc(x.name)}">${esc(x.name)}</button>`).join("")}</div>` : ""}
        <div class="sec-head"><div><h2>${q || g ? plural(res.length, "résultat") : "Tous les titres"}</h2></div>${res.length ? `<button class="link" type="button" data-play-ctx="search">Tout écouter</button>` : ""}</div>
        ${res.length ? rows(res, "search") : `<div class="empty">Aucune chanson ne correspond${S.q ? ` à « ${esc(S.q)} »` : ""}.</div>`}`;
    },
    bibliotheque() {
      if (!S.offCheck || Date.now() - S.offCheck.at > 60000) setTimeout(() => verifyOffline(), 0);
      const f = [...favs].map(byId).filter(Boolean);
      const h = history.map(byId).filter(Boolean);
      return mobileBrand + `<div class="page-head"><div class="ph-bg" style="background:linear-gradient(135deg,#2E4A8C,#0F121B 75%)"></div>
          <div class="ph-text"><span class="eyebrow">Ma bibliothèque</span><h1>Coups de cœur</h1><span class="stats">${plural(f.length, "titre")} · gardés sur cet appareil, sans compte</span></div></div>
        ${f.length ? `<div class="page-actions"><button class="btn btn-gold" type="button" data-play-ctx="favs">${playIcon} Écouter</button><button class="btn" type="button" data-shuffle-ctx="favs">${shuffleIcon} Aléatoire</button>${offBtn(f, "favs")}</div>${listFilter("favs", f.length, "tes coups de cœur")}${rows(f, "favs")}`
          : `<div class="empty">Touche le cœur à côté d'une chanson pour la retrouver ici.</div>`}
        <div class="sec-head"><div><h2>Téléchargés</h2><p>${Object.keys(offline).length ? plural(Object.keys(offline).length, "titre") + " · " + fmtSize(Object.values(offline).reduce((a, o) => a + (o.size || 0), 0)) + " · écoutables sans connexion" : "Écoute tes titres sans connexion, comme sur Deezer"}${offStatus() ? "<br>" + offStatus() : ""}</p></div></div>
        ${Object.keys(offline).length ? `<div class="page-actions"><button class="btn btn-gold" type="button" data-play-ctx="off">${playIcon} Écouter</button><button class="btn" type="button" data-shuffle-ctx="off">${shuffleIcon} Aléatoire</button></div>${listFilter("off", Object.keys(offline).length, "tes téléchargements")}${rows(Object.values(offline).sort((a, b) => b.at - a.at).map(o => byId(o.t.id) || o.t), "off")}`
          : `<div class="empty">Touche ⋮ sur une chanson puis « Télécharger », ou le bouton ⬇ dans le lecteur.</div>`}
        <div class="sec-head"><div><h2>Mes playlists</h2><p>Partage-les avec un simple lien</p></div><button class="link" type="button" data-newlist>+ Nouvelle playlist</button></div>
        ${myLists.length ? `<div class="shelf">${myLists.map(pl => `<div class="card" data-open-list="${esc(pl.id)}" role="button" tabindex="0"><div class="art playlist-art" style="background:${genreBg(pl.name)}"><svg viewBox="0 0 24 24"><path d="M3 6h12v2H3zm0 5h12v2H3zm0 5h8v2H3zm14-2V8h2v6.2a3 3 0 1 1-2 2.8z"/></svg>${plCoverImg(pl.id)}</div><strong>${esc(pl.name)}</strong><span class="sub">${pl.key ? "Ma playlist" : "Enregistrée"}</span></div>`).join("")}</div>`
          : `<div class="empty">Crée une playlist, puis ajoute des titres avec le menu ⋮ d'une chanson.</div>`}
        ${h.length ? `<div class="sec-head"><div><h2>Historique</h2><p>Tes dernières écoutes</p></div></div>${rows(h.slice(0, 30), "hist")}` : ""}
        ${trashHtml()}`;
    },
    playlist() {
      const pl = S.list;
      if (!pl) return mobileBrand + `<div class="empty">Chargement de la playlist…</div>`;
      if (pl.missing) return mobileBrand + `<div class="empty">Cette playlist n'existe plus.</div>`;
      const mine = myLists.find(x => x.id === pl.id);
      const owner = !!(mine && mine.key);
      const list = pl.tracks.map(byId).filter(Boolean);
      return mobileBrand + `<div class="page-head"><div class="ph-bg" style="background:linear-gradient(135deg, ${genreColors(pl.name)[0]}, #0F121B 80%)"></div>
          <div class="ph-art square playlist-art" style="background:${genreBg(pl.name)}"><svg viewBox="0 0 24 24"><path d="M3 6h12v2H3zm0 5h12v2H3zm0 5h8v2H3zm14-2V8h2v6.2a3 3 0 1 1-2 2.8z"/></svg>${plCoverImg(pl.id)}</div>
          <div class="ph-text"><span class="eyebrow">Playlist</span><h1>${esc(pl.name)}</h1><span class="stats">${plural(list.length, "titre")}</span></div></div>
        <div class="page-actions">
          ${list.length ? `<button class="btn btn-gold" type="button" data-play-ctx="pl">${playIcon} Écouter</button><button class="btn" type="button" data-shuffle-ctx="pl">${shuffleIcon} Aléatoire</button>${offBtn(list, "pl")}` : ""}
          <button class="btn" type="button" data-share-list>Partager</button>
          ${owner ? `<button class="btn" type="button" data-rename-list>Renommer</button><button class="btn" type="button" data-list-cover>${plCovers[pl.id] ? "Changer l'image" : "Image"}</button>${plCovers[pl.id] ? '<button class="btn" type="button" data-list-cover-del>Retirer l\'image</button>' : ""}<button class="btn" type="button" data-delete-list>Supprimer</button>` : mine ? "" : `<button class="btn" type="button" data-save-list>Enregistrer</button>`}
        </div>
        ${list.length ? listFilter("pl", list.length, "cette playlist") + rows(list, "pl", { removable: owner }) : `<div class="empty">${owner ? "Ajoute des titres avec le menu ⋮ d'une chanson, puis « Ajouter à une playlist »." : "Cette playlist est vide."}</div>`}`;
    },
    artiste() {
      const name = S.param || "";
      const list = S.all.filter(t => norm(t.artist) === norm(name));
      if (!list.length) return mobileBrand + `<div class="empty">Cet artiste n'a pas encore de chanson sur DOZE.</div>`;
      const plays = list.reduce((s, t) => s + t.plays, 0);
      const [a, b] = genreColors(name);
      return mobileBrand + `<div class="page-head"><div class="ph-bg" style="background:linear-gradient(135deg, ${a}, #0F121B 80%)"></div>
          ${imgTag(list[0], "ph-art")}
          <div class="ph-text"><span class="eyebrow">Artiste</span><h1>${esc(name)}</h1><span class="stats">${plural(list.length, "titre")} · ${plural(plays, "écoute")}</span></div></div>
        <div class="page-actions"><button class="btn btn-gold" type="button" data-play-ctx="artist">${playIcon} Écouter</button><button class="btn" type="button" data-shuffle-ctx="artist">${shuffleIcon} Aléatoire</button>${offBtn(list, "artist")}<button class="btn" type="button" data-share-artist><svg viewBox="0 0 24 24"><path d="M18 16a3 3 0 0 0-2 .8L8.9 12.7a3 3 0 0 0 0-1.4L16 7.2A3 3 0 1 0 15 5l.1.7L8 9.8a3 3 0 1 0 0 4.4l7.1 4.2-.1.6a3 3 0 1 0 3-3"/></svg> Partager</button></div>
        ${listFilter("artist", list.length, "les titres de " + name)}${rows(list.sort((x, y) => y.plays - x.plays), "artist", { noArtist: true })}
        <section class="stats-box" id="stats" aria-live="polite"></section>`;
    },
    genre() {
      const name = S.param || "";
      const list = S.all.filter(t => norm(t.genre) === norm(name)).sort((x, y) => y.plays - x.plays);
      return mobileBrand + `<div class="page-head"><div class="ph-bg" style="background:${genreBg(name)}"></div>
          <div class="ph-text"><span class="eyebrow">Genre</span><h1>${esc(name)}</h1><span class="stats">${plural(list.length, "titre")}</span></div></div>
        ${list.length ? `<div class="page-actions"><button class="btn btn-gold" type="button" data-play-ctx="genre">${playIcon} Écouter</button><button class="btn" type="button" data-shuffle-ctx="genre">${shuffleIcon} Aléatoire</button>${offBtn(list, "genre")}</div>${rows(list, "genre")}` : `<div class="empty">Aucun titre dans ce genre pour l'instant.</div>`}`;
    },
    compte() {
      const p = S.profile, u = S.user;
      const adminStrip = adminKey ? `<div class="admin-strip"><button class="acc-card acc-admin acc-studio" type="button" data-studio><b>✨ Créer une chanson (Studio IA)</b><span>Publie une chanson générée directement dans DOZE : son complet, égaliseur et Orbite, sans Suno.</span></button><button class="acc-card acc-admin" type="button" data-import-suno><b>🎵 Remplacer les sons (admin)${(() => { const n = Object.keys(offline).filter(precious).length; return n ? ` <span class="acc-badge">📱 ${n} à mettre à l'abri</span>` : ""; })()}</b><span>Envoie tes fichiers Suno (MP3/WAV) : DOZE les range sur les bons titres et rend l'égaliseur et Orbite.</span></button></div>` : "";
      if (u) return mobileBrand + adminStrip + `<div class="acc">
        <div class="page-head"><div class="ph-bg" style="background:linear-gradient(135deg,#2E4A8C,#0F121B 80%)"></div>
          <div class="acc-avatar">${esc(((p && p.username) || u.email || "?")[0].toUpperCase())}</div>
          <div class="ph-text"><span class="eyebrow">Mon compte</span><h1>${esc((p && p.username) || "Bienvenue")}</h1><span class="stats">${esc(u.email || "")}</span></div></div>
        <div class="acc-grid">
          <a class="acc-card" href="#publier"><b>Publier un titre</b><span>Suno, fichier, playlist ou profil Suno, SoundCloud, YouTube.</span></a>
          <button class="acc-card" type="button" data-mine><b>Mes titres</b><span>Ta page d'artiste et tes statistiques.</span></button>
          <a class="acc-card" href="#avis"><b>Donner mon avis</b><span>Note DOZE et aide-nous à l'améliorer.</span></a>
        </div>
        <label class="set-row acc-row"><span><b>Recevoir les nouveautés de DOZE par e-mail</b><small>${p && p.newsletter ? "Tu as accepté le " + new Date(p.newsletter_at || Date.now()).toLocaleDateString("fr-FR") + ". Décoche pour te désinscrire à tout moment." : "Nouvelles fonctions, concours, artistes à la une. Jamais de pub de tiers, jamais de revente de ton adresse."}</small></span><input type="checkbox" class="switch" data-newsletter ${p && p.newsletter ? "checked" : ""} ${p ? "" : "disabled"}></label>
        <section class="follows" id="follows" hidden></section>
        <div class="acc-actions"><button class="btn" type="button" data-auth="logout">Me déconnecter</button></div>
        ${privacyNote()}</div>`;
      const mode = S.authMode || "signup";
      return mobileBrand + adminStrip + `<div class="acc auth">
        <div class="auth-head"><img src="brand/logo-doze.webp" alt="" class="auth-logo"><h1>${mode === "signup" ? "Crée ton compte DOZE" : "Content de te revoir"}</h1>
          <p>${mode === "signup" ? "Gratuit. Indispensable pour publier tes sons. L'écoute reste libre pour tous, sans compte." : "Connecte-toi avec ton e-mail et ton mot de passe."}</p></div>
        <div class="seg"><button class="${mode === "signup" ? "is-on" : ""}" type="button" data-auth-mode="signup">Créer un compte</button><button class="${mode === "login" ? "is-on" : ""}" type="button" data-auth-mode="login">Se connecter</button></div>
        <form id="auth-form" novalidate>
          ${mode === "signup" ? `<div class="field"><label for="a-user">Pseudo (ton nom d'artiste public)</label><input id="a-user" maxlength="30" autocomplete="nickname" required><small id="a-user-msg">2 à 30 caractères : lettres, chiffres, espaces, - _ . '</small></div>` : ""}
          <div class="field"><label for="a-mail">E-mail</label><input id="a-mail" type="email" inputmode="email" autocomplete="email" required></div>
          <div class="field"><label for="a-pass">Mot de passe</label><input id="a-pass" type="password" minlength="8" autocomplete="${mode === "signup" ? "new-password" : "current-password"}" required>${mode === "signup" ? "<small>8 caractères minimum.</small>" : `<button class="link" type="button" data-auth="forgot">Mot de passe oublié ?</button>`}</div>
          ${mode === "signup" ? `<div class="field"><label for="a-pass2">Confirme le mot de passe</label><input id="a-pass2" type="password" autocomplete="new-password" required></div>
          <label class="check"><input id="a-news" type="checkbox"><span>J'accepte de recevoir par e-mail les nouveautés de DOZE. <small>Facultatif. Désinscription possible à tout moment depuis « Mon compte ».</small></span></label>
          <label class="check"><input id="a-terms" type="checkbox" required><span>J'accepte les règles de DOZE : je ne publie que des sons dont je suis l'auteur ou que j'ai le droit de diffuser. <small>Voir la confidentialité ci-dessous.</small></span></label>` : ""}
          <p id="auth-msg" class="form-msg" role="status"></p>
          <button class="btn btn-gold" type="submit" id="auth-submit">${mode === "signup" ? "Créer mon compte" : "Me connecter"}</button>
        </form>
        ${privacyNote()}</div>`;
    },
    avis() {
      const R2 = S.reviews || { summary: null, list: null };
      const sm = R2.summary, avg = sm && sm.count ? (+sm.avg).toFixed(1).replace(".", ",") : "–";
      const mine = S.user && R2.list ? R2.list.find(r => r.user_id === S.user.id) : null;
      const stars = (n, cls = "") => `<span class="stars ${cls}" aria-label="${n} sur 5">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= Math.round(n) ? "on" : ""}">★</i>`).join("")}</span>`;
      return mobileBrand + `<div class="rev">
        <div class="page-head"><div class="ph-bg" style="background:linear-gradient(135deg,#B06C3E,#0F121B 80%)"></div>
          <div class="ph-text"><span class="eyebrow">Avis</span><h1>Ton avis compte</h1><span class="stats">Note DOZE et dis-nous ce qu'on peut améliorer.</span></div></div>
        ${S.hasV6 === false ? `<div class="empty">Les avis arrivent très bientôt (mise à jour de la base en cours).</div>` : `
        <div class="rev-sum">${sm ? `<div class="rev-avg"><strong>${avg}</strong>${stars(sm.avg || 0, "big")}<span>${plural(sm.count, "avis")}</span></div>
          <div class="rev-dist">${[5, 4, 3, 2, 1].map(n => { const c = sm.dist[n - 1], pc = sm.count ? Math.round(c / sm.count * 100) : 0; return `<div><span>${n} ★</span><i><b style="width:${pc}%"></b></i><em>${c}</em></div>`; }).join("")}</div>` : `<div class="empty">Chargement…</div>`}</div>
        ${S.user ? `<form id="rev-form" class="rev-form"><b>${mine ? "Modifier mon avis" : "Mon avis"}</b>
            <div class="star-input" role="radiogroup" aria-label="Note">${[1, 2, 3, 4, 5].map(i => `<button type="button" role="radio" aria-checked="${S.revRating === i}" data-star="${i}" class="${i <= (S.revRating || 0) ? "on" : ""}" aria-label="${i} étoile${i > 1 ? "s" : ""}">★</button>`).join("")}</div>
            <textarea id="rev-text" rows="3" maxlength="600" placeholder="Ce que tu aimes, ce qui manque, ce qui bloque…">${esc(S.revDraft != null ? S.revDraft : (mine && mine.comment) || "")}</textarea>
            <p id="rev-msg" class="form-msg"></p><button class="btn btn-gold" type="submit">${mine ? "Mettre à jour" : "Publier mon avis"}</button></form>`
          : `<div class="rev-login"><span>Connecte-toi pour donner ton avis : un avis par compte, pour éviter les faux avis.</span><a class="btn btn-gold" href="#compte">Se connecter</a></div>`}
        <ol class="rev-list">${(R2.list || []).map(r => `<li><div class="rev-top"><b>${esc(r.author)}</b>${stars(r.rating)}<time>${new Date(r.updated_at || r.created_at).toLocaleDateString("fr-FR")}</time>${adminKey ? `<button class="link" type="button" data-hide-rev="${r.id}">Masquer</button>` : ""}</div>${r.comment ? `<p>${esc(r.comment)}</p>` : ""}</li>`).join("")}</ol>`}
      </div>`;
    },
    publier() {
      if (sb && S.hasV6 && !S.user) return mobileBrand + `<div class="acc auth gate"><img src="brand/logo-doze.webp" alt="" class="auth-logo"><h1>Publie tes sons sur DOZE</h1>
        <p>Crée ton compte gratuit en 30 secondes pour publier. Ton pseudo devient ton nom d'artiste, et tu pourras modifier tes titres et voir tes statistiques.</p>
        <div class="acc-actions"><button class="btn btn-gold" type="button" data-goauth="signup">Créer mon compte</button><button class="btn" type="button" data-goauth="login">J'ai déjà un compte</button></div></div>`;
      const tools = ["Suno", "Udio", "BandLab", "FL Studio", "GarageBand", "Logic Pro", "Ableton Live", "Mureka", "Enregistrement maison", "Studio"];
      return mobileBrand + `<div class="publish">
        <div>
          <div class="publish-head"><span class="eyebrow">Gratuit · sans compte · ouvert à tous</span><h1>Publie ta chanson</h1>
            <p>Talent en herbe, artiste confirmé ou créateur IA : ta musique rejoint DOZE et devient écoutable par tout le monde. Les nouveaux titres passent dans « Pépites à découvrir » pour trouver leurs premiers auditeurs.</p></div>
          <div class="seg seg4" role="group" aria-label="Méthode">
            <button class="${pubMode === "link" ? "is-on" : ""}" data-mode="link" type="button">Suno</button>
            <button class="${pubMode === "pl" ? "is-on" : ""}" data-mode="pl" type="button">Playlist · profil Suno</button>
            <button class="${pubMode === "file" ? "is-on" : ""}" data-mode="file" type="button">Fichier audio</button>
            <button class="${pubMode === "ext" ? "is-on" : ""}" data-mode="ext" type="button">SoundCloud · YouTube</button>
          </div>
          <form id="add-form" novalidate>
            <div class="suno-steps" data-for="link" ${pubMode === "link" ? "" : "hidden"}>
              <strong>Avant de coller ton lien : ta chanson doit être <em>publique</em> sur Suno</strong>
              <ol>
                <li>Sur Suno, ouvre ta chanson, touche <b>⋯</b> puis <b>Visibilité › Publique</b>.</li>
                <li>Attends une à deux minutes que Suno prépare la version publique.</li>
                <li>Touche <b>⋯ › Partager › Copier le lien</b>, puis colle-le ci-dessous.</li>
              </ol>
              <span>Une chanson privée n'a pas de son pour les autres : DOZE la refusera. Tu peux aussi choisir « Fichier audio ».</span>
            </div>
            <div class="field" data-for="link" ${pubMode === "link" ? "" : "hidden"}>
              <label for="f-link">Lien de la chanson sur Suno</label>
              <input id="f-link" type="url" inputmode="url" placeholder="https://suno.com/song/…" autocomplete="off">
              <small>Format attendu : https://suno.com/song/…</small>
            </div>
            <div class="suno-steps" data-for="file" ${pubMode === "file" ? "" : "hidden"}>
              <strong>Depuis n'importe quelle appli ou ton studio</strong>
              <span>Udio, BandLab, FL Studio, GarageBand, Mureka, un enregistrement au téléphone… Exporte ta chanson en <b>MP3</b>, <b>M4A</b> ou <b>WAV</b> (15 Mo max), puis choisis le fichier ci-dessous.</span>
            </div>
            <div class="field" data-for="file" ${pubMode === "file" ? "" : "hidden"}>
              <label for="f-audio">Fichier audio</label>
              <input id="f-audio" type="file" accept="audio/mpeg,audio/mp3,audio/wav,audio/x-wav,audio/mp4,audio/x-m4a,.mp3,.wav,.m4a">
            </div>
            <div class="field" data-for="file" ${pubMode === "file" ? "" : "hidden"}>
              <label for="f-cover">Pochette (facultatif, JPG ou PNG)</label>
              <input id="f-cover" type="file" accept="image/jpeg,image/png,image/webp">
            </div>
            <div class="suno-steps" data-for="pl" ${pubMode === "pl" ? "" : "hidden"}>
              <strong>Importe une playlist ou tout ton profil Suno en une fois</strong>
              <span>Colle le lien d'une <b>playlist</b> (⋯ › Partager › Copier le lien) ou de ton <b>profil</b> (suno.com/@ton-pseudo) : DOZE liste tes chansons, tu coches et tu importes. Seules les chansons <b>publiques</b> sur Suno peuvent être importées. Ta liste « J'aime » n'est pas accessible : elle n'est visible que connecté à ton compte.</span>
            </div>
            <div class="field" data-for="pl" ${pubMode === "pl" ? "" : "hidden"}>
              <label for="f-pl">Lien de la playlist ou de ton profil Suno</label>
              <input id="f-pl" type="url" inputmode="url" placeholder="https://suno.com/playlist/… ou https://suno.com/@ton-pseudo" autocomplete="off">
            </div>
            <div id="pl-box" class="pl-box" data-for="pl" ${pubMode === "pl" ? "" : "hidden"}></div>
            <div class="suno-steps" data-for="ext" ${pubMode === "ext" ? "" : "hidden"}>
              <strong>Ta chanson est déjà sur SoundCloud ou YouTube ?</strong>
              <span>Colle son lien : elle sera lue sur DOZE avec le lecteur officiel de SoundCloud ou YouTube, qui s'affiche sur la pochette. La chanson doit être publique et autoriser l'intégration.</span>
            </div>
            <div class="field" data-for="ext" ${pubMode === "ext" ? "" : "hidden"}>
              <label for="f-ext">Lien SoundCloud ou YouTube</label>
              <input id="f-ext" type="url" inputmode="url" placeholder="https://soundcloud.com/… ou https://youtu.be/…" autocomplete="off">
              <small>Exemples : soundcloud.com/artiste/titre · youtube.com/watch?v=… · youtu.be/…</small>
            </div>
            <div class="two">
              <div class="field" ${pubMode === "pl" ? "hidden" : ""}><label for="f-title">Titre</label><input id="f-title" maxlength="120" required autocomplete="off"></div>
              <div class="field"><label for="f-artist">Nom d'artiste</label><input id="f-artist" maxlength="80" required autocomplete="nickname" value="${esc(store.get("artist", "") || (S.profile && S.profile.username) || "")}"></div>
            </div>
            <div class="two">
              <div class="field"><label for="f-genre">Genre (facultatif)</label><input id="f-genre" maxlength="40" list="genres-list" autocomplete="off">
                <datalist id="genres-list">${["Afrobeat", "Coupé-décalé", "Zouglou", "Rap", "R&B", "Pop", "Gospel", "Reggae", "Électro", "Rock", "Jazz", "Classique", ...genres().map(g => g.name)].filter((v, i, a) => a.indexOf(v) === i).map(g => `<option>${esc(g)}</option>`).join("")}</datalist></div>
              <div class="field"><label for="f-made">Créé avec (facultatif)</label><input id="f-made" maxlength="40" list="tools-list" autocomplete="off" ${pubMode === "link" || pubMode === "pl" ? 'value="Suno"' : ""}>
                <datalist id="tools-list">${tools.map(x => `<option>${x}</option>`).join("")}</datalist></div>
            </div>
            <label class="check" ${pubMode === "pl" ? "hidden" : ""}><input id="f-ai" type="checkbox" ${pubMode === "link" ? "checked disabled" : ""}><span>Cette chanson a été créée avec l'aide de l'IA. <small>Les auditeurs voient une petite mention « IA » : la transparence rassure.</small></span></label>
            <div class="field" ${pubMode === "pl" ? "hidden" : ""}><label for="f-lyrics">Paroles (facultatif)</label><textarea id="f-lyrics" rows="6" maxlength="8000" placeholder="Colle ici les paroles. Elles défileront sur la pochette pendant l'écoute."></textarea>
              <small>Astuce : au format LRC (<code>[01:23.45] ma ligne</code>), elles seront parfaitement synchronisées. Sinon, DOZE estime le rythme.</small></div>
            <label class="check"><input id="f-rights" type="checkbox" required><span>Je suis l'auteur de cette chanson (ou j'ai le droit de la diffuser) et j'accepte qu'elle soit écoutée gratuitement par tous.</span></label>
            <p id="form-msg" class="form-msg" role="status"></p>
            <div><button id="submit" class="btn btn-gold" type="submit">Publier</button></div>
          </form>
          <ul class="perks"><li>Aucun compte à créer, aucune pub, aucun frais.</li><li>Ouvert à tous : débutants, artistes confirmés et créateurs IA.</li><li>Les nouveaux titres sont mis en avant, pas seulement les plus écoutés.</li></ul>
        </div>
        <aside class="preview-card" id="preview" aria-live="polite">
          <div class="art"><img id="pv-cover" alt="" hidden></div>
          <strong id="pv-title">Aperçu</strong><span class="t-sub" id="pv-artist">Ta pochette et ton son apparaîtront ici</span>
          <audio id="pv-audio" controls preload="none" hidden></audio>
          <p class="hint">Vérifie que le son se lance avant de publier.</p>
        </aside></div>`;
    }
  };

  // Recherche dans une playlist ou une page d'artiste (6.19.11) : filtre les lignes sans redessiner.
  function listFilter(ctx, n, what) {
    if (n < 7) return "";
    // 6.19.15 : un filtre par liste (la Bibliothèque en a deux : coups de cœur et téléchargés)
    const key = S.view + ":" + (S.param || "") + ":" + ctx, q = S.lf && S.lf[key] || "";
    return `<div class="list-filter"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 3a6.5 6.5 0 0 1 5.2 10.4l5.4 5.4-1.4 1.4-5.4-5.4A6.5 6.5 0 1 1 9.5 3m0 2a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9"/></svg><input type="search" data-list-filter="${ctx}" value="${esc(q)}" placeholder="Chercher dans ${esc(what)}" aria-label="Chercher dans ${esc(what)}" enterkeyhint="search" autocomplete="off"><span class="lf-none" role="status" hidden>Aucun titre ne correspond.</span></div>`;
  }
  function applyListFilter(input) {
    const ctx = input.dataset.listFilter, q = norm(input.value), list = S.ctx[ctx] || [];
    S.lf = S.lf || {}; S.lf[S.view + ":" + (S.param || "") + ":" + ctx] = input.value;
    let shown = 0;
    document.querySelectorAll(`#view .row-t[data-ctx="${ctx}"]`).forEach(el => {
      const t = list[+el.dataset.i]; const ok = !q || !!t && norm([t.title, t.artist, t.genre].join(" ")).includes(q);
      el.hidden = !ok; if (ok) shown++;
    });
    const none = input.parentNode.querySelector(".lf-none"); if (none) none.hidden = shown > 0;
  }
  $("view").addEventListener("input", e => { const f = e.target.closest("[data-list-filter]"); if (f) applyListFilter(f); });
  $("view").addEventListener("keydown", e => { const f = e.target.closest("[data-list-filter]"); if (f && e.key === "Escape" && f.value) { e.preventDefault(); f.value = ""; applyListFilter(f); } });
  function pickListCover(id) {
    const inp = document.createElement("input"); inp.type = "file"; inp.accept = "image/*";
    inp.onchange = async () => {
      const file = inp.files && inp.files[0]; if (!file) return;
      try {
        const bmp = await createImageBitmap(file); const side = Math.min(bmp.width, bmp.height), N = 256;
        const c = document.createElement("canvas"); c.width = c.height = N;
        c.getContext("2d").drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, N, N);
        const url = c.toDataURL("image/jpeg", 0.82); bmp.close && bmp.close();
        const next = { ...plCovers, [id]: url };
        try { localStorage.setItem("ecrin.plcovers", JSON.stringify(next)); } catch { toast("Plus assez de place sur ce téléphone pour l'image."); return; }
        plCovers = next; render(); toast("Image de la playlist enregistrée sur ce téléphone");
      } catch { toast("Cette image ne peut pas être ouverte. Essaie une photo JPG ou PNG."); }
    };
    inp.click();
  }
  function render() {
    $("setup").hidden = ready;
    S.ctx = {};
    const v = views[S.view] ? S.view : "accueil";
    try { $("view").innerHTML = views[v](); }
    catch (err) { console.error(err); $("view").innerHTML = `<div class="empty"><strong>Un souci d'affichage est survenu.</strong><button class="btn btn-gold" type="button" onclick="location.reload()">Recharger</button></div>`; return; }
    document.querySelectorAll("[data-nav]").forEach(a => a.classList.toggle("is-on", a.dataset.nav === (v === "artiste" || v === "genre" ? "rechercher" : v === "playlist" ? "bibliotheque" : v)));
    syncInstall();
    if (v === "publier" && !(sb && S.hasV6 && !S.user)) bindPublish();
    if (v === "compte") { bindAuth(); loadFollows(); }
    if (v === "avis") loadReviews();
    if (v === "orbite") orbMount();
    if (v === "artiste") loadStats(S.param);
    document.querySelectorAll("#view [data-list-filter]").forEach(lfIn => { if (lfIn.value) applyListFilter(lfIn); });
    if (v === "rechercher") { const q = $("q"); q.oninput = e => { clearTimeout(qTimer); qTimer = setTimeout(() => { S.q = e.target.value; const pos = q.selectionStart; render(); const nq = $("q"); nq.focus(); nq.setSelectionRange(pos, pos); }, 250); }; }
  }
  let qTimer;
  // Mise à jour légère de l'état « en cours » sans tout redessiner (garde le défilement des rayons).
  function refreshCurrent() {
    const cur = current();
    document.querySelectorAll(".card[data-ctx], .row-t[data-ctx]").forEach(el => {
      const t = (S.ctx[el.dataset.ctx] || [])[+el.dataset.i]; if (!t) return;
      const on = !!cur && cur.id === t.id;
      el.classList.toggle("is-current", on);
      if (el.classList.contains("row-t")) el.querySelector(".t-num").innerHTML = on ? `<span class="eq${audio.paused ? " paused" : ""}"><i></i><i></i><i></i></span>` : (+el.dataset.i + 1);
      const fab = el.querySelector(".fab"); if (fab) fab.innerHTML = on && !audio.paused ? '<svg viewBox="0 0 24 24"><path d="M6 19h4V5H6zm8-14v14h4V5z"/></svg>' : playIcon;
    });
  }

  // ---------- navigation ----------
  const ROUTES = ["accueil", "rechercher", "bibliotheque", "publier", "compte", "avis", "orbite"];
  function go(view, param) {
    S.view = view; S.param = param ?? null;
    if (ROUTES.includes(view) && location.hash !== "#" + view) location.hash = view;
    render(); $("main").scrollTop = 0; closeNP();
  }
  document.querySelectorAll("[data-nav]").forEach(a => a.addEventListener("click", e => { e.preventDefault(); go(a.dataset.nav); }));
  document.querySelectorAll(".brand").forEach(a => a.addEventListener("click", e => { e.preventDefault(); go("accueil"); }));
  $("view").addEventListener("click", e => { const a = e.target.closest('a[href^="#"]'); if (a && ROUTES.includes(a.getAttribute("href").slice(1))) { e.preventDefault(); go(a.getAttribute("href").slice(1)); } });
  window.addEventListener("hashchange", () => {
    const h = location.hash.slice(1);
    if (ROUTES.includes(h) && (S.view !== h)) { S.view = h; S.param = null; render(); $("main").scrollTop = 0; closeNP(); }
  });

  // ---------- clics dans les vues ----------
  $("view").addEventListener("click", e => {
    if (e.target.closest("[data-studio]")) { openStudio(); return; }
    if (e.target.closest("[data-import-suno]")) { openSunoImport(); return; }
    const like = e.target.closest("[data-like]"); if (like) { toggleFav(like.dataset.like); return; }
    if (e.target.closest("[data-newlist]")) { newList(); return; }
    const pk = e.target.closest("[data-pack]"); if (pk) { runPack(pk.dataset.pack); return; }
    if (e.target.closest("[data-dl-favs]")) { (async () => { for (const x of [...favs].map(byId).filter(x => x && canOffline(x) && !offline[x.id])) await downloadTrack(x, true); toast("Tes coups de cœur sont disponibles hors ligne"); })(); return; }
    const ol = e.target.closest("[data-open-list]"); if (ol) { openList(ol.dataset.openList); return; }
    const rm = e.target.closest("[data-remove]"); if (rm) { editList(S.list.id, ids => ids.filter((_, k) => k !== +rm.dataset.remove)); return; }
    if (e.target.closest("[data-share-list]")) { shareList(S.list); return; }
    if (e.target.closest("[data-list-cover]")) { pickListCover(S.list.id); return; }
    if (e.target.closest("[data-list-cover-del]")) { delete plCovers[S.list.id]; store.set("plcovers", plCovers); render(); toast("Image retirée"); return; }
    if (e.target.closest("[data-rename-list]")) { const n = prompt("Nouveau nom de la playlist", S.list.name); if (n && n.trim()) editList(S.list.id, ids => ids, n.trim().slice(0, 80)); return; }
    if (trashAct(e)) return;
    if (e.target.closest("[data-delete-list]")) { deleteList(e.target.closest("[data-delete-list]")); return; }
    if (e.target.closest("[data-save-list]")) { myLists.push({ id: S.list.id, key: null, name: S.list.name }); store.set("playlists", myLists); toast("Playlist enregistrée dans ta bibliothèque"); render(); return; }
    const menu = e.target.closest("[data-menu]"); if (menu) { openMenu(menu, byId(menu.dataset.menu)); return; }
    const art = e.target.closest("[data-artist]"); if (art) { go("artiste", art.dataset.artist); return; }
    // Page d'artiste à partager (l'artiste envoie lui-même le lien de sa page DOZE) : ?a=<nom>
    if (e.target.closest("[data-share-artist]")) { const name = S.param || "", list = S.all.filter(t => norm(t.artist) === norm(name)); if (!list.length) return; const u = new URL("a/" + artistSlug(name) + ".html", appUrl()); openShare({ kind: "artiste", title: `la page de ${name}`, text: `🎧 Écoute ${name} sur DOZE : ${plural(list.length, "titre")}, gratuit et sans pub`, url: u.toString(), cover: coverOf(list[0]) }); return; }
    const gen = e.target.closest("[data-genre]"); if (gen) { go("genre", gen.dataset.genre); return; }
    const chip = e.target.closest("[data-chip]"); if (chip) { S.genre = chip.dataset.chip || null; render(); return; }
    const tr = e.target.closest("[data-trend-reg]"); if (tr) { S.trendReg = tr.dataset.trendReg; store.set("trendReg", S.trendReg); const y = $("main").scrollTop; render(); $("main").scrollTop = y; return; }
    const pc = e.target.closest("[data-play-ctx]"); if (pc) { const l = S.ctx[pc.dataset.playCtx]; if (l) { setShuffle(false); startQueue(l, 0, true, ctxLabel(pc.dataset.playCtx)); } return; }
    const sc = e.target.closest("[data-shuffle-ctx]"); if (sc) { const l = S.ctx[sc.dataset.shuffleCtx]; if (l) { setShuffle(true); startQueue(l, Math.floor(Math.random() * l.length), true, ctxLabel(sc.dataset.shuffleCtx)); } return; }
    if (e.target.closest("[data-play-unseen]")) { const u = S.all.filter(isUnseen); if (u.length) startQueue(u, 0, true, ["Nouveaux sons", "Depuis ta dernière visite"]); return; }
    if (e.target.closest("[data-shuffle-all]")) { setShuffle(true); startQueue(S.all, Math.floor(Math.random() * S.all.length), true, ["Aléatoire", "Tout DOZE"]); return; }
    const item = e.target.closest("[data-ctx]");
    if (item) {
      const list = S.ctx[item.dataset.ctx]; const i = +item.dataset.i; const t = list && list[i]; if (!t) return;
      const cur = current();
      if (cur && cur.id === t.id) { togglePlay(); return; }
      startQueue(list, i, true, ctxLabel(item.dataset.ctx));
    }
  });
  $("view").addEventListener("keydown", e => {
    if ((e.key === "Enter" || e.key === " ") && e.target.matches("[data-ctx][tabindex], [data-artist][tabindex], [data-open-list][tabindex]")) { e.preventDefault(); e.target.click(); }
  });

  document.addEventListener("click", e => {
    if (e.target.closest("[data-install]")) { e.preventDefault(); installApp(); }
    else if (e.target.closest("[data-share-app]")) { e.preventDefault(); shareApp(); }
    else if (e.target.closest("[data-hide-install]")) { store.set("noInstallBanner", true); const b = e.target.closest(".install-banner"); if (b) b.remove(); }
  });

  // ---------- coups de cœur ----------
  function toggleFav(id) {
    const on = !favs.has(id);
    if (on) { favs.add(id); toast("Ajouté à tes coups de cœur"); } else { favs.delete(id); toast("Retiré de tes coups de cœur (récupérable 30 jours dans la Corbeille)"); }
    store.set("favs", [...favs]);
    trash = trash.filter(x => !(x.k === "fav" && x.id === id));
    if (!on) { trash.unshift({ k: "fav", id, at: Date.now() }); if (trash.length > 300) trash.length = 300; }
    store.set("trash", trash);
    if (sb && S.hasV2 && !String(id).startsWith("yt-")) sb.rpc("like_track", { p_track: id, p_device: device, p_on: on }).then(r => {
      if (r.error || typeof r.data !== "number") return;
      const t = byId(id); if (t) t.likes = r.data;
      const c = current(); if (c && c.id === id) { c.likes = r.data; renderTags(c); }
    });
    document.querySelectorAll(`[data-like="${CSS.escape(id)}"]`).forEach(b => b.setAttribute("aria-pressed", favs.has(id)));
    syncLike();
    if (S.view === "bibliotheque") render();
  }
  function syncLike() { const t = current(); const on = !!t && favs.has(t.id); ["b-like", "np-like"].forEach(i => { $(i).setAttribute("aria-pressed", on); $(i).disabled = !t; }); }

  // ---------- menu contextuel ----------
  let menuEl;
  function closeMenu() { if (menuEl) { menuEl.remove(); menuEl = null; } }
  function openMenu(btn, t, items) {
    closeMenu();
    menuEl = document.createElement("div");
    menuEl.className = "menu";
    if (!items && t && t.trend) items = `<button type="button" data-a="next">Écouter juste après</button><button type="button" data-a="addlist">Ajouter à une playlist</button><button type="button" data-a="ytopen">▶ Ouvrir sur YouTube</button><button type="button" data-a="ytshare">Partager</button>`;
    menuEl.innerHTML = items || `<button type="button" data-a="next">Écouter juste après</button><button type="button" data-a="radio">📻 Radio de ce titre</button><button type="button" data-a="dedic">🎁 Dédicacer ce son</button>${t && canOffline(t) ? (offline[t.id] ? '<button type="button" data-a="undl">✓ Retirer des téléchargements</button>' : '<button type="button" data-a="dl">⬇ Télécharger (hors ligne)</button>') : ""}<button type="button" data-a="addlist">Ajouter à une playlist</button><button type="button" data-a="artist">Voir l'artiste</button><button type="button" data-a="share">Partager</button><button type="button" data-a="fixsound">🔧 Réparer le son</button>${t && canEditTrack(t) && S.hasV4 ? '<button type="button" data-a="lyredit">✎ Paroles et synchro</button>' : ""}<div class="sep"></div><button type="button" data-a="report" class="danger">Signaler un abus</button>${t && adminKey && S.hasV4 ? '<button type="button" data-a="admdel" class="danger">🗑 Supprimer ce titre (admin)</button>' : ""}`;
    document.body.appendChild(menuEl);
    const r = btn.getBoundingClientRect(), mh = menuEl.offsetHeight;
    const top = r.bottom + 6 + mh > innerHeight ? r.top - mh - 6 : r.bottom + 6;
    menuEl.style.top = (scrollY + Math.max(8, top)) + "px";
    menuEl.style.left = Math.max(8, Math.min(scrollX + r.right - menuEl.offsetWidth, innerWidth - menuEl.offsetWidth - 8)) + "px";
    menuEl.onclick = async ev => {
      const b = ev.target.closest("button"); if (!b) return;
      const a = b.dataset.a;
      if (a === "share") share(t);
      if (a === "ytopen") { window.open(t.audio_url, "_blank", "noopener"); closeMenu(); return; }
      if (a === "ytshare") { closeMenu(); openShare({ kind: "titre", title: "« " + t.title + " »", text: `🔥 ${t.title} · ${t.artist}, en ce moment sur DOZE 🎧`, url: appUrl(), cover: t.cover_url }); return; }
      if (a === "artist") go("artiste", t.artist);
      if (a === "next") playNext(t);
      if (a === "dl") downloadTrack(t);
      if (a === "lyredit") { S.editTrack = t; closeMenu(); openSheet("lyredit"); return; }
      if (a === "admdel") {
        if (menuEl.dataset.del !== "1") { menuEl.dataset.del = "1"; b.textContent = "Confirmer la suppression définitive"; return; }
        const r = await sb.rpc("admin_delete_track", { p_id: t.id, p_key: adminKey });
        toast(r.data === true ? "Titre supprimé" : "Suppression impossible"); if (r.data === true) { if (offline[t.id]) removeOffline(t.id, false, true); await load(); }
      }
      if (a === "undl") removeOffline(t.id);
      if (a === "radio") { startRadio(t); closeMenu(); return; }
      if (a === "fixsound") { closeMenu(); fixSound(); return; }
      if (a === "dedic") { S.dedTrack = t; closeMenu(); openSheet("dedic"); return; }
      if (a === "addlist") {
        const own = myLists.filter(x => x.key), many = own.length >= 6; closeMenu();
        // 6.19.12 : avec beaucoup de playlists, champ de recherche et liste qui défile (avis Tidal ZA).
        const list = own.map(x => `<button type="button" data-a="to:${esc(x.id)}">${esc(x.name)}</button>`).join("");
        openMenu(btn, t, (many ? `<input type="search" class="menu-find" placeholder="Chercher une playlist" aria-label="Chercher une playlist" autocomplete="off" enterkeyhint="search"><div class="menu-lists">${list}</div><span class="menu-none" role="status" hidden>Aucune playlist ne correspond.</span>` : list) + (own.length ? '<div class="sep"></div>' : "") + '<button type="button" data-a="tonew">+ Nouvelle playlist…</button>');
        const f = menuEl && menuEl.querySelector(".menu-find");
        if (f) {
          const items = [...menuEl.querySelectorAll('.menu-lists [data-a^="to:"]')];
          f.oninput = () => { const q = norm(f.value); let n = 0; items.forEach(b => { const ok = !q || norm(b.textContent).includes(q); b.hidden = !ok; if (ok) n++; }); menuEl.querySelector(".menu-none").hidden = n > 0; };
          f.onkeydown = ev => { if (ev.key === "Enter") { const vis = items.filter(b => !b.hidden); if (vis.length === 1) { ev.preventDefault(); vis[0].click(); } } };
          if (matchMedia("(pointer: fine)").matches) f.focus();
        }
        return;
      }
      if (a && a.startsWith("to:")) editList(a.slice(3), ids => ids.includes(t.id) ? ids : [...ids, t.id], null, "Ajouté à « %s »");
      if (a === "tonew") newList([t.id]);
      if (a === "report") {
        if (menuEl.dataset.confirm !== "1") { menuEl.dataset.confirm = "1"; b.textContent = "Confirmer le signalement"; return; }
        if (sb) await sb.rpc("report_track", { track: t.id });
        toast("Merci, la chanson a été signalée.");
      }
      if (a && a.startsWith("sleep")) setSleep(a.slice(6));
      closeMenu();
    };
  }
  document.addEventListener("click", e => { if (menuEl && e.target.isConnected && !menuEl.contains(e.target) && !e.target.closest("[data-menu], #b-sleep, #np-more")) closeMenu(); });

  // ---------- étiquettes, paroles ----------
  function renderTags(t) {
    $("np-tags").innerHTML = `${t.ai ? `<span class="ai">Créé avec l'IA${t.made_with ? " · " + esc(t.made_with) : ""}</span>` : t.made_with ? `<span>${esc(t.made_with)}</span>` : ""}${t.trend ? `<span>🔥 Tendance · ${esc(t.region)}</span>${t.bg ? `<span class="bg-ok">🎧 Écoute en fond</span>` : ""}<span>Lecteur officiel ${t.source === "soundcloud" ? "SoundCloud" : "YouTube"}</span>` : `${t.genre ? `<span>${esc(t.genre)}</span>` : ""}<span>${plural(t.plays, "écoute")}</span>`}${t.likes ? `<span>${nf.format(t.likes)} ♥</span>` : ""}`;
  }
  S.npTab = "queue";
  S.showLyr = store.get("showLyr", true);
  // Paroles : format LRC ([01:23.45] ligne) si l'artiste l'a fourni, sinon synchronisation estimée sur la durée.
  function parseLyrics(text) {
    const timed = [], plain = [];
    for (const raw of String(text || "").split(/\r?\n/)) {
      const tags = [...raw.matchAll(/\[(\d{1,2}):(\d{1,2}(?:[.,]\d{1,3})?)\]/g)];
      const line = raw.replace(/\[[^\]]*\]/g, "").trim();
      if (tags.length) { for (const m of tags) timed.push({ t: +m[1] * 60 + parseFloat(m[2].replace(",", ".")), text: line }); continue; }
      if (!line) { if (/^\s*\[[^\]]+\]\s*$/.test(raw) && plain.length) plain[plain.length - 1].gap = true; continue; }
      if (/^\(.*\)$/.test(line)) continue;
      plain.push({ text: line });
    }
    if (timed.length >= 3) return { lines: timed.filter(l => l.text).sort((a, b) => a.t - b.t), timed: true };
    return { lines: plain, timed: false };
  }
  function estimateTimes(L, dur) {
    if (L.timed || !(dur > 0) || !L.lines.length) return;
    // Durée de chaque ligne proportionnelle à sa longueur, plus une respiration après chaque section.
    const start = Math.min(14, dur * .07), end = dur * .94, w = L.lines.map(l => l.text.length + 14 + (l.gap ? 40 : 0)), tot = w.reduce((a, b) => a + b, 0);
    let acc = start; L.lines.forEach((l, i) => { l.t = acc; acc += (end - start) * w[i] / tot; });
    L.estimated = true;
  }
  // Paroles calées sur la voix : pour chaque titre, une transcription mot à mot de la chanson (ElevenLabs Scribe) a été
  // alignée sur les paroles écrites (alignement global de séquences, mots approchants tolérés). Le résultat, publié avec
  // le site (lyrics/<id>.json), donne le début et la fin de chaque ligne et de chaque mot : karaoké mot par mot.
  async function syncedLyrics(t) {
    if (t.trend) return null;
    try { const r = await fetch(`lyrics/${t.id}.json`, { cache: "no-cache" }); if (!r.ok) return null;
      const j = await r.json(); return j && Array.isArray(j.lines) && j.lines.length ? j : null; } catch { return null; }
  }
  async function loadLyr(t) {
    S.lyr = { id: t.id, lines: [], timed: false, loading: true }; renderLyr(true);
    const sy = await syncedLyrics(t);
    if (!current() || current().id !== t.id) return;
    if (sy) { S.lyrRaw = sy.lines.map(l => l.text).join("\n"); S.lyr = { id: t.id, lines: sy.lines.map(l => ({ text: l.text, t: l.t, e: l.e, w: l.w })), timed: true, synced: true }; S.lyrIdx = -1; renderLyr(true); return; }
    let text = null;
    if (offline[t.id] && offline[t.id].lyrics) text = offline[t.id].lyrics;
    else if (sb && S.hasV2 && !S.offlineMode && !t.trend) { try { const r = await sb.from("tracks").select("lyrics").eq("id", t.id).maybeSingle(); text = r.data && r.data.lyrics; } catch {} }
    if (!current() || current().id !== t.id) return;
    S.lyrRaw = text || "";
    S.lyr = { id: t.id, ...parseLyrics(text) }; applyMySync(S.lyr); estimateTimes(S.lyr, audio.duration); S.lyrIdx = -1; renderLyr(true);
  }
  function renderLyr(full) {
    const L = S.lyr, box = $("lyr"), pill = $("lyr-pill");
    const has = !!(L && L.lines && L.lines.length);
    pill.hidden = !has; pill.setAttribute("aria-pressed", S.showLyr);
    box.hidden = !(has && S.showLyr);
    if (!has || !S.showLyr) return;
    if (full) {
      $("lyr-lines").innerHTML = L.lines.map((l, i) => `<p data-l="${i}"${l.w ? ' class="kara"' : ""}>${l.w ? karaHTML(l) : esc(l.text)}</p>`).join("");
      $("lyr").classList.toggle("synced", !!L.synced);
      $("lyr-note").textContent = L.synced ? "Paroles calées sur la voix ✓" : L.mine ? "Ta synchronisation" : L.timed ? "Paroles synchronisées" : "Synchronisation estimée · ajustable";
      $("lyr-off").textContent = fmtOff(lyrOff[L.id] || 0);
      S.lyrIdx = -1;
    }
    syncLyr();
  }
  // Mots de la ligne : mêmes règles de découpe que l'alignement (lettres, chiffres, apostrophes, traits d'union)
  const WORD_RE = /[\p{L}\p{N}_'’-]+/gu, hasLN = w => /[\p{L}\p{N}]/u.test(w);
  function karaHTML(l) {
    let out = "", last = 0, k = 0;
    for (const m of l.text.matchAll(WORD_RE)) {
      if (!hasLN(m[0])) continue;
      out += esc(l.text.slice(last, m.index)) + `<span class="w" data-k="${k++}">${esc(m[0])}</span>`; last = m.index + m[0].length;
    }
    return out + esc(l.text.slice(last));
  }
  // Karaoké : 60 fois par seconde, le mot chanté se remplit de gauche à droite au rythme de la voix
  let karaRaf = 0;
  function karaLoop() {
    karaRaf = 0;
    const L = S.lyr; if (!L || !L.synced || $("lyr").hidden || $("np").hidden || S.lyrIdx < 0) return;
    const l = L.lines[S.lyrIdx], p = $("lyr-lines").children[S.lyrIdx]; if (!l || !l.w || !p) return;
    const tt = audio.currentTime + (lyrOff[L.id] || 0), ws = p.querySelectorAll(".w");
    ws.forEach((el, k) => { const w = l.w[k]; if (!w) return; const a = w[1], b = Math.max(w[2], a + .08);
      const f = tt <= a ? 0 : tt >= b ? 1 : (tt - a) / (b - a); el.style.setProperty("--p", (f * 100).toFixed(1) + "%"); el.classList.toggle("sung", f >= 1); });
    if (!audio.paused) karaRaf = requestAnimationFrame(karaLoop);
  }
  audio.addEventListener("play", () => { if (!karaRaf) karaRaf = requestAnimationFrame(karaLoop); });
  function syncLyr() {
    const L = S.lyr; if (!L || !L.lines.length || $("lyr").hidden || $("np").hidden) return;
    if (!L.timed && !L.estimated) estimateTimes(L, audio.duration);
    if (S.tap) return;
    const tt = audio.currentTime + (lyrOff[L.id] || 0); let i = -1;
    for (let k = 0; k < L.lines.length; k++) { if (L.lines[k].t <= tt + .15) i = k; else break; }
    if (i === S.lyrIdx) return;
    S.lyrIdx = i; if (L.synced && !karaRaf) karaRaf = requestAnimationFrame(karaLoop);
    const ps = $("lyr-lines").children;
    for (let k = 0; k < ps.length; k++) { ps[k].classList.toggle("on", k === i); ps[k].classList.toggle("past", k < i); }
    const cur = ps[Math.max(0, i)];
    if (cur) { const box = $("lyr-lines"); box.scrollTo({ top: cur.offsetTop - box.clientHeight * .38, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }
  }
  $("lyr-pill").onclick = () => { S.showLyr = !S.showLyr; store.set("showLyr", S.showLyr); renderLyr(true); };
  // Réglages propres à cet appareil : décalage (secondes) et synchronisation faite au toucher
  const lyrOff = store.get("lyrOff", {}), mySync = store.get("lyrSync", {});
  const fmtOff = v => (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(1).replace(".", ",") + " s";
  function applyMySync(L) {
    const m = mySync[L.id];
    if (m && m.length === L.lines.length && !L.timed) { L.lines.forEach((l, i) => l.t = m[i]); L.timed = true; L.mine = true; }
  }
  function toLRC(L) { return L.lines.map(l => { const m = Math.floor(l.t / 60), sec = (l.t - m * 60).toFixed(2).padStart(5, "0"); return `[${String(m).padStart(2, "0")}:${sec}] ${l.text}`; }).join("\n"); }
  $("lyr").addEventListener("click", async e => {
    const b = e.target.closest("[data-lt]"); if (!b || !S.lyr) return;
    e.stopPropagation();
    const L = S.lyr, act = b.dataset.lt;
    if (act === "earlier" || act === "later") {
      lyrOff[L.id] = Math.round(((lyrOff[L.id] || 0) + (act === "earlier" ? .5 : -.5)) * 10) / 10; store.set("lyrOff", lyrOff);
      $("lyr-off").textContent = fmtOff(lyrOff[L.id]); S.lyrIdx = -2; syncLyr(); return;
    }
    if (act === "tap") { startTap(); return; }
    if (act === "next") { tapNext(); return; }
    if (act === "cancel") { S.tap = null; $("lyr").classList.remove("tapping"); renderLyr(true); return; }
    if (act === "publish") { publishSync(); return; }
  });
  function startTap() {
    const L = S.lyr; if (!L || !L.lines.length) return;
    S.tap = { i: 0, times: [] };
    $("lyr").classList.add("tapping");
    markTap();
    audio.currentTime = 0; if (audio.paused) audio.play().catch(() => {});
    toast("Touche « Ligne suivante » au moment où chaque ligne commence");
  }
  function markTap() {
    const ps = $("lyr-lines").children, i = S.tap.i;
    for (let k = 0; k < ps.length; k++) { ps[k].classList.toggle("on", k === i); ps[k].classList.toggle("past", k < i); }
    const cur = ps[i]; if (cur) $("lyr-lines").scrollTo({ top: cur.offsetTop - $("lyr-lines").clientHeight * .38, behavior: "smooth" });
    $("lyr-tap-count").textContent = `Ligne ${Math.min(i + 1, ps.length)} / ${ps.length}`;
  }
  function tapNext() {
    const T = S.tap, L = S.lyr; if (!T) return;
    T.times[T.i] = Math.max(0, audio.currentTime - .15); T.i++;
    if (T.i < L.lines.length) { markTap(); return; }
    mySync[L.id] = T.times; store.set("lyrSync", mySync);
    L.lines.forEach((l, i) => l.t = T.times[i]); L.timed = true; L.mine = true; lyrOff[L.id] = 0; store.set("lyrOff", lyrOff);
    S.tap = null; $("lyr").classList.remove("tapping"); renderLyr(true);
    const t = current();
    $("lyr-publish").hidden = !(t && canEditTrack(t) && S.hasV4);
    toast(t && canEditTrack(t) && S.hasV4 ? "Synchro enregistrée. Touche « Publier pour tous » pour la partager." : "Synchro enregistrée sur cet appareil");
  }
  async function publishSync() {
    const t = current(), L = S.lyr; if (!t || !L || !L.timed) return;
    const r = await sb.rpc("update_track_lyrics", { p_id: t.id, p_key: editKey(t) || null, p_lyrics: toLRC(L) });
    if (r.data === true) { toast("Paroles synchronisées publiées pour tout le monde"); $("lyr-publish").hidden = true; if (offline[t.id]) { offline[t.id].lyrics = toLRC(L); store.set("offline", offline); } }
    else toast("Publication impossible : seul l'appareil qui a publié ce titre peut le modifier.");
  }
  document.addEventListener("keydown", e => { if (S.tap && (e.code === "Space" || e.key === "Enter") && !e.target.matches("input, textarea")) { e.preventDefault(); tapNext(); } }, true);
  $("lyr-lines").addEventListener("click", e => { const p = e.target.closest("[data-l]"); if (p && S.lyr && S.lyr.lines[+p.dataset.l].t != null) { audio.currentTime = S.lyr.lines[+p.dataset.l].t; if (audio.paused) audio.play(); } });
  async function loadLyrics() {
    const t = current(), box = $("np-lyrics"); if (!t) return;
    if (S.lyricsFor === t.id) return;
    S.lyricsFor = t.id; box.textContent = "Chargement des paroles…";
    let text = null;
    if (sb && S.hasV2) { const r = await sb.from("tracks").select("lyrics").eq("id", t.id).maybeSingle(); text = r.data && r.data.lyrics; }
    if (current() !== t) return;
    box.textContent = text || "Pas de paroles pour ce titre. L'artiste peut les ajouter en le publiant.";
    box.classList.toggle("none", !text);
  }
  document.querySelectorAll("[data-np-tab]").forEach(b => b.onclick = () => {
    S.npTab = b.dataset.npTab;
    document.querySelectorAll("[data-np-tab]").forEach(x => x.setAttribute("aria-selected", x === b));
    $("np-queue").hidden = S.npTab !== "queue"; $("np-lyrics").hidden = S.npTab !== "lyrics";
    if (S.npTab === "lyrics") loadLyrics();
  });

  // ---------- statistiques d'artiste ----------
  async function loadStats(name) {
    const box = $("stats"); if (!box || !sb || !S.hasV2) return;
    const r = await sb.rpc("artist_stats", { p_artist: name });
    if (r.error || !r.data || S.view !== "artiste" || S.param !== name) return;
    const st = r.data, days = [], map = new Map((st.days || []).map(d => [d.day, d.n]));
    for (let i = 29; i >= 0; i--) { const d = new Date(Date.now() - i * 864e5); const k = d.toISOString().slice(0, 10); days.push({ k, d, n: map.get(k) || 0 }); }
    const max = Math.max(1, ...days.map(d => d.n));
    const W = 600, H = 150, bw = W / 30;
    const df = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" });
    const bars = days.map((d, i) => { const h = d.n ? Math.max(4, d.n / max * (H - 8)) : 0; const x = i * bw + 1;
      return `<g class="bar"><rect class="hit" x="${i * bw}" y="0" width="${bw}" height="${H}"></rect>${h ? `<path d="M${x} ${H}V${H - h + 4}q0-4 4-4h${bw - 10}q4 0 4 4V${H}z"></path>` : `<rect class="zero" x="${x}" y="${H - 1}" width="${bw - 2}" height="1"></rect>`}<title>${df.format(d.d)} : ${plural(d.n, "écoute")}</title></g>`; }).join("");
    const cs = (st.countries || []); const cmax = Math.max(1, ...cs.map(c => c.n)); const ctot = cs.reduce((s, c) => s + c.n, 0);
    box.innerHTML = `<div class="sec-head"><div><h2>Statistiques</h2><p>Chiffres publics et anonymes, mis à jour à chaque écoute de plus de 30 secondes</p></div></div>
      <div class="stats-grid">
        <div class="kpi"><span>7 derniers jours</span><strong>${nf.format(st.week || 0)}</strong><em>écoutes</em></div>
        <div class="kpi"><span>30 derniers jours</span><strong>${nf.format(st.month || 0)}</strong><em>écoutes</em></div>
        <div class="chart-card"><h3>Écoutes par jour · 30 derniers jours</h3>
          <svg class="chart" viewBox="0 0 ${W} ${H + 22}" preserveAspectRatio="none" role="img" aria-label="Écoutes par jour sur 30 jours, maximum ${max}">
            <line class="base" x1="0" y1="${H}" x2="${W}" y2="${H}"></line>${bars}
          </svg>
          <div class="chart-x"><span>${df.format(days[0].d)}</span><span>${df.format(days[14].d)}</span><span>Aujourd'hui</span></div>
          <p class="chart-note">Plus haute journée : ${plural(max === 1 && !days.some(d => d.n) ? 0 : max, "écoute")}</p></div>
        <div class="chart-card"><h3>Pays des auditeurs</h3>
          ${cs.length ? `<ol class="countries">${cs.map(c => `<li><span class="cn">${flag(c.country)} ${c.country === "??" ? "Inconnu" : esc(regionName(c.country))}</span><span class="cbar"><i style="width:${(c.n / cmax * 100).toFixed(1)}%"></i></span><span class="cv">${Math.round(c.n / ctot * 100)} %</span></li>`).join("")}</ol>` : `<p class="chart-note">Les pays apparaîtront après les premières écoutes.</p>`}
          <p class="chart-note">Pays estimé d'après le fuseau horaire de l'appareil.</p></div>
      </div>`;
  }

  // ---------- playlists ----------
  async function openList(id) {
    S.view = "playlist"; S.param = id; S.list = null; render(); $("main").scrollTop = 0; closeNP();
    if (!sb) return;
    const r = await sb.rpc("get_playlist", { p_id: id });
    if (S.param !== id) return;
    S.list = r.data ? r.data : { missing: true };
    const mine = myLists.find(x => x.id === id); if (mine && r.data && mine.name !== r.data.name) { mine.name = r.data.name; store.set("playlists", myLists); }
    render();
  }
  async function newList(initial = []) {
    if (!sb || !S.hasV2) { toast("Les playlists arrivent bientôt."); return; }
    const name = prompt("Nom de la nouvelle playlist", "Ma playlist");
    if (!name || !name.trim()) return;
    const key = uuid();
    const r = await sb.rpc("save_playlist", { p_id: null, p_key: key, p_name: name.trim().slice(0, 80), p_tracks: initial });
    if (r.error) { toast("Impossible de créer la playlist. Réessaie."); return; }
    myLists.unshift({ id: r.data, key, name: name.trim().slice(0, 80) }); store.set("playlists", myLists);
    toast(initial.length ? "Playlist créée avec ce titre" : "Playlist créée");
    if (S.view === "bibliotheque") render();
  }
  async function editList(id, fn, newName, okMsg) {
    const mine = myLists.find(x => x.id === id && x.key); if (!mine) return;
    const cur = (S.list && S.list.id === id) ? S.list : (await sb.rpc("get_playlist", { p_id: id })).data;
    if (!cur) { toast("Cette playlist n'existe plus."); return; }
    const tracks = fn(cur.tracks.slice()), name = newName || cur.name;
    const r = await sb.rpc("save_playlist", { p_id: id, p_key: mine.key, p_name: name, p_tracks: tracks });
    if (r.error) { toast("Modification impossible. Réessaie."); return; }
    mine.name = name; store.set("playlists", myLists);
    if (S.list && S.list.id === id) { S.list = { ...cur, name, tracks }; render(); }
    if (okMsg) toast(okMsg.replace("%s", name));
  }
  async function deleteList(btn) {
    if (btn.dataset.confirm !== "1") { btn.dataset.confirm = "1"; btn.textContent = "Confirmer la suppression"; return; }
    const mine = myLists.find(x => x.id === S.list.id);
    if (mine) { trash = trash.filter(x => !(x.k === "pl" && x.id === mine.id)); trash.unshift({ k: "pl", id: mine.id, key: mine.key || null, name: mine.name || S.list.name || "Playlist", at: Date.now() }); store.set("trash", trash); }
    myLists = myLists.filter(x => x.id !== S.list.id); store.set("playlists", myLists);
    toast("Playlist mise à la corbeille : récupérable 30 jours dans ta Bibliothèque"); go("bibliotheque");
  }
  // ---------- corbeille ----------
  function trashHtml() {
    const items = trash.map((x, i) => ({ ...x, i, t: x.k === "fav" ? byId(x.id) : null })).filter(x => x.k === "pl" || x.t);
    if (!items.length) return "";
    const left = at => Math.max(1, TRASH_DAYS - Math.floor((Date.now() - at) / 864e5));
    return `<details class="trash"${S.trashOpen ? " open" : ""}><summary><span><b>🗑️ Corbeille</b><small>${plural(items.length, "élément")} · récupérables ${TRASH_DAYS} jours, puis effacés</small></span></summary>
      <ul class="trash-list">${items.map(x => `<li><span><b>${esc(x.k === "pl" ? "Playlist « " + x.name + " »" : x.t.title)}</b><small>${x.k === "pl" ? "Playlist supprimée" : "Coup de cœur retiré · " + esc(x.t.artist)} · encore ${plural(left(x.at), "jour")}</small></span>
        <button class="chip" type="button" data-trash-restore="${x.i}">Restaurer</button><button class="chip chip-x2" type="button" data-trash-del="${x.i}" aria-label="Effacer définitivement">Effacer</button></li>`).join("")}</ul>
      <button class="link" type="button" data-trash-empty>Vider la corbeille</button></details>`;
  }
  function trashErase(x) { if (x.k === "pl" && x.key && sb) sb.rpc("delete_playlist", { p_id: x.id, p_key: x.key }).then(() => {}, () => {}); }
  function trashAct(e) {
    const rs = e.target.closest("[data-trash-restore]"), dl = e.target.closest("[data-trash-del]"), em = e.target.closest("[data-trash-empty]");
    if (!rs && !dl && !em) return false;
    S.trashOpen = true;
    if (em) { if (!confirm("Effacer définitivement tout le contenu de la corbeille ?")) return true; trash.forEach(trashErase); trash = []; store.set("trash", trash); toast("Corbeille vidée"); render(); return true; }
    const x = trash[+(rs || dl).dataset[rs ? "trashRestore" : "trashDel"]]; if (!x) return true;
    trash = trash.filter(y => y !== x); store.set("trash", trash);
    if (dl) { trashErase(x); toast("Effacé définitivement"); }
    else if (x.k === "pl") { if (!myLists.some(y => y.id === x.id)) myLists.unshift({ id: x.id, key: x.key, name: x.name }); store.set("playlists", myLists); toast("Playlist « " + x.name + " » restaurée"); }
    else { if (!favs.has(x.id)) toggleFav(x.id); toast("Coup de cœur restauré"); }
    render(); return true;
  }
  document.addEventListener("toggle", e => { if (e.target.classList && e.target.classList.contains("trash")) S.trashOpen = e.target.open; }, true);
  // Au démarrage : ce qui dort depuis plus de 30 jours est effacé pour de bon
  setTimeout(() => { const lim = Date.now() - TRASH_DAYS * 864e5, old = trash.filter(x => x.at < lim); if (!old.length) return; old.forEach(trashErase); trash = trash.filter(x => x.at >= lim); store.set("trash", trash); }, 6000);
  function shareList(pl) {
    const u = new URL(location.href); u.search = "?p=" + pl.id; u.hash = "";
    openShare({ kind: "playlist", title: `la playlist « ${pl.name} »`, text: `🎧 Écoute ma playlist « ${pl.name} » sur DOZE`, url: u.toString(), cover: "icon-192.png" });
  }

  // ---------- effets audio : égaliseur, halo, volume ----------
  const isIOS = /iP(hone|ad|od)/.test(navigator.platform) || (navigator.userAgent.includes("Mac") && "ontouchend" in document);
  // iPhone : par défaut, le moteur Web Audio (égaliseur, Orbite, Moments 3D) se tait quand le téléphone est en mode
  // silencieux, alors que la lecture simple reste audible. La session audio « playback » (Safari 17+) le garde audible,
  // comme une vraie appli de musique. Sans cette API, DOZE n'utilise pas le moteur Web Audio automatiquement.
  const playbackSession = () => { try { if (navigator.audioSession && navigator.audioSession.type !== "playback") navigator.audioSession.type = "playback"; } catch {} };
  // (6.12.1) la session « playback » n'est plus imposée au démarrage : seulement quand un moteur d'effets est réellement créé
  const iosWebAudioOk = !isIOS || !!navigator.audioSession;
  const BANDS = [[31, "lowshelf", "Sub"], [62, "peaking", "Basses"], [125, "peaking", "Kick"], [250, "peaking", "Chaleur"], [500, "peaking", "Corps"],
    [1000, "peaking", "Médiums"], [2000, "peaking", "Voix"], [4000, "peaking", "Présence"], [8000, "peaking", "Brillance"], [16000, "highshelf", "Air"]];
  const NB = BANDS.length, ZERO = () => Array(NB).fill(0);
  const PRESETS = {
    plat: ["Plat", [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]],
    rap: ["Rap · Drill", [6, 6, 3, -1, -2, -1, 1, 2, 3, 2]],
    afro: ["Afro", [4, 4, 2, 0, -1, 0, 1, 2, 3, 3]],
    coupe: ["Coupé-décalé", [5, 5, 3, 0, -1, 0, 1, 2, 3, 3]],
    rumba: ["Rumba · Ndombolo", [2, 3, 2, 0, 0, 1, 2, 3, 3, 2]],
    gospel: ["Gospel · Louange", [2, 2, 1, 1, 0, 1, 2, 3, 2, 2]],
    rnb: ["R&B · Soul", [4, 4, 2, 0, -1, 0, 1, 2, 2, 2]],
    reggae: ["Reggae · Dancehall", [5, 5, 3, 0, -1, -1, 0, 1, 2, 1]],
    electro: ["Électro", [6, 5, 2, -1, -2, -1, 0, 2, 4, 4]],
    pop: ["Pop", [1, 2, 1, 0, -1, 0, 1, 2, 2, 2]],
    rock: ["Rock", [3, 2, 1, 0, -1, 0, 2, 3, 3, 2]],
    jazz: ["Jazz · Acoustique", [1, 1, 1, 1, 0, 0, 1, 1, 2, 2]],
    classique: ["Classique", [0, 0, 0, 0, 0, 0, 0, 1, 2, 2]],
    basses: ["Basses+", [7, 6, 4, 1, 0, 0, 0, 0, 1, 1]],
    voix: ["Voix claire", [-2, -1, 0, -1, 0, 2, 3, 4, 2, 1]],
    voiture: ["Voiture", [3, 3, 2, -1, -2, 0, 1, 2, 2, 1]],
    douceur: ["Nuit douce", [2, 2, 1, 0, 0, -1, -2, -3, -4, -4]]
  };
  const STYLE_KEYS = ["rap", "afro", "coupe", "rumba", "gospel", "rnb", "reggae", "electro", "pop", "rock", "jazz", "classique"];
  // Mots qui trahissent le style (genre indiqué par l'artiste, sinon titre)
  const GENRE_WORDS = [
    ["gospel", /gospel|louange|adoration|worship|praise|chorale|cantique|\bchrist|jesus|seigneur|\bdieu\b|\bgod\b|\blord\b|allel|jehovah|eternel|\bgrace\b|\bdivin|psaume|\bamen\b|priere|\bsaint\b/],
    ["coupe", /coupe.?decale|\bdecale|ambianceur|\bfarot/],
    ["rumba", /rumba|ndombolo|soukous|\bseben/],
    ["rap", /\brap\b|\bdrill|\btrap\b|hip.?hop|\bgrime|freestyle|\bkpaka|rappeur|\bbars\b|\b808|boom.?bap/],
    ["afro", /\bafro|amapiano|log.?drum|zouglou|makossa|highlife|naija|bikutsi|mapouka|kompa|konpa|\bzouk|azonto|bongo/],
    ["reggae", /reggae|dancehall|ragga|\bdub\b|\bska\b|shatta/],
    ["electro", /electro|\bhouse\b|techno|\bedm\b|\bdance\b|trance|dubstep|drum.?(and|n|&).?bass|\bdnb\b|synthwave/],
    ["rnb", /r.?(&|n|and).?b\b|\bsoul\b|\bslow\b|ballade?/],
    ["rock", /\brock|\bmetal|\bpunk|grunge/],
    ["jazz", /\bjazz|\bblues|acousti|\bfolk\b|bossa|unplugged/],
    ["classique", /classi|orchestr|symphon|\bopera\b|baroque/],
    ["pop", /\bpop\b|variete|\bchanson\b/]
  ];
  const textStyle = s => { const n = norm(s); if (!n) return null; for (const [k, re] of GENRE_WORDS) if (re.test(n)) return k; return null; };

  const oldCustom = store.get("eqCustom", null);
  const FX = { ctx: null, filters: [], knobs: null, analyser: null, spec: null, gain: null, bins: null, bypass: false,
    enabled: store.get("fx", !isIOS), preset: (p0 => PRESETS[p0] || ["auto", "perso"].includes(p0) || String(p0).startsWith("mine:") ? p0 : "auto")(store.get("eq", "auto")),
    custom: Array.isArray(oldCustom) && oldCustom.length === NB ? oldCustom : ZERO(),
    k: Object.assign({ bass: 0, clar: 0, width: 0, level: false }, store.get("eqKnobs", {})),
    tonal: store.get("eqTonal", true), mine: store.get("eqMine", []), halo: store.get("halo", true) };
  if (FX.preset === "perso" && !(Array.isArray(oldCustom) && oldCustom.length === NB)) FX.preset = "auto";
  const saveKnobs = () => store.set("eqKnobs", FX.k);
  // Préréglages bs2b (d'après Bauer 1961, Linkwitz 1971, Chu Moy, Jan Meier) : gain du canal croisé filtré et du direct, en dB
  const XFEED = [null, { n: "Léger", lo: -10.917, hi: -1.417 }, { n: "Naturel", lo: -6.75, hi: -2.25 }, { n: "Fort", lo: -8, hi: -2 }];

  function fxGraph() {
    if (FX.ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
      playbackSession();
      const c = FX.ctx = FX.pre && FX.pre.state !== "closed" ? FX.pre : new AC(); FX.pre = null;
      const src = c.createMediaElementSource(audio.el);
      c.onstatechange = () => { if (FX.ctx && FX.ctx.state !== "running" && !audio.paused) FX.ctx.resume().catch(() => {}); };
      const pre = c.createGain();
      FX.filters = BANDS.map(([f, type]) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = type === "peaking" ? 1.2 : .7; b.gain.value = 0; return b; });
      const bass = c.createBiquadFilter(); bass.type = "lowshelf"; bass.frequency.value = 85;
      const pres = c.createBiquadFilter(); pres.type = "peaking"; pres.frequency.value = 3200; pres.Q.value = .9;
      const air = c.createBiquadFilter(); air.type = "highshelf"; air.frequency.value = 10000;
      // Élargisseur stéréo (mid/side) : L' = aL + bR, R' = aR + bL
      const up = c.createGain(); up.channelCount = 2; up.channelCountMode = "explicit"; up.channelInterpretation = "speakers";
      const split = c.createChannelSplitter(2), merge = c.createChannelMerger(2);
      const [ll, rl, rr, lr] = [0, 0, 0, 0].map(() => c.createGain());
      up.connect(split); split.connect(ll, 0); split.connect(lr, 0); split.connect(rr, 1); split.connect(rl, 1);
      ll.connect(merge, 0, 0); rl.connect(merge, 0, 0); rr.connect(merge, 0, 1); lr.connect(merge, 0, 1);
      const level = c.createDynamicsCompressor(), makeup = c.createGain();
      const lim = c.createDynamicsCompressor();           // limiteur : empêche toute saturation
      lim.threshold.value = -1.5; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = .002; lim.release.value = .1;
      FX.gain = c.createGain();
      FX.analyser = c.createAnalyser(); FX.analyser.fftSize = 256; FX.analyser.smoothingTimeConstant = .8;
      FX.bins = new Uint8Array(FX.analyser.frequencyBinCount);
      FX.spec = c.createAnalyser(); FX.spec.fftSize = 4096; FX.spec.smoothingTimeConstant = .82;
      [src, pre, ...FX.filters, bass, pres, air, up].reduce((a, b) => (a.connect(b), b));
      // Point d'insertion d'Orbite : chemin direct (dry) par défaut, scène 3D (wet) construite seulement à l'activation
      FX.orbIn = c.createGain(); FX.orbDry = c.createGain(); FX.orbWet = c.createGain(); FX.orbOut = c.createGain(); FX.orbWet.gain.value = 0;
      // Confort casque (crossfeed Bauer / Linkwitz, préréglages bs2b) : chaque oreille reçoit un peu du canal opposé, filtré
      // en passe-bas du 1er ordre à 700 Hz (ombre de la tête ; son retard de groupe ≈ 0,23 ms = trajet vers l'oreille éloignée).
      const xs = c.createChannelSplitter(2), xm = c.createChannelMerger(2), xf = {};
      merge.connect(xs);
      ["L", "R"].forEach((ch, i) => {
        const dg = c.createGain(), dh = c.createBiquadFilter(); dh.type = "highshelf"; dh.frequency.value = 1100; dh.gain.value = 0;
        xs.connect(dg, i); dg.connect(dh); dh.connect(xm, 0, i);
        let lp; try { const x = Math.exp(-2 * Math.PI * 700 / c.sampleRate); lp = c.createIIRFilter([1 - x], [1, -x]); }
        catch { lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.Q.value = .5; lp.frequency.value = 700; }
        const cg = c.createGain(); cg.gain.value = 0;
        xs.connect(lp, 1 - i); lp.connect(cg); cg.connect(xm, 0, i);
        xf[ch] = { dg, dh, cg };
      });
      xm.connect(FX.orbIn); FX.orbIn.connect(FX.orbDry); FX.orbDry.connect(FX.orbOut); FX.orbWet.connect(FX.orbOut);
      [FX.orbOut, level, makeup, lim, FX.gain, FX.analyser, c.destination].reduce((a, b) => (a.connect(b), b));
      FX.gain.connect(FX.spec);
      FX.knobs = { pre, bass, pres, air, ll, rl, rr, lr, level, makeup, xf };
      return true;
    } catch (e) { console.warn(e); FX.ctx = null; return false; }
  }
  function fxResume() {
    const src = audio.src || "", fxOk = !src || corsOk(src) || /^blob:/.test(src);   // son sans CORS : le moteur audio le rendrait muet
    if (FX.enabled && fxOk && !(S.baked && isIOS)) fxGraph();                            // version 3D pré-calculée : lecteur direct, pour l'écran verrouillé
    if (FX.ctx && FX.ctx.state !== "running") FX.ctx.resume().catch(() => {});
    applyEq();
  }
  // Désactiver les effets : on ferme le moteur et on repart sur un lecteur neuf, branché directement aux haut-parleurs.
  function fxTeardown(srcOverride) {
    if (!FX.ctx) return;
    try { FX.ctx.close(); } catch {}
    FX.ctx = null; FX.filters = []; FX.knobs = null; FX.gain = null; FX.analyser = null; FX.spec = null; FX.bins = null;
    FX.orbIn = FX.orbDry = FX.orbWet = FX.orbOut = null; ORB.nodes = null; ORB.on = false; ORB.auto = null; if (typeof MOM !== "undefined") { MOM.cur = null; MOM.byMom = false; MOM.w = 0; }
    audio.swapElement(srcOverride);
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden && FX.ctx && FX.ctx.state !== "running") FX.ctx.resume().catch(() => {}); });

  // ======================================================================================================
  //  ORBITE 2 · le son voyage autour de ta tête (exclusivité DOZE)
  //  1. Démontage en direct, sans IA ni serveur : mid = (L+R)/2 coupé à 150 Hz (Linkwitz-Riley 4e ordre, recomposition
  //     à plat) → « Voix » (centre) et « Basses » ; side = (L−R)/2 → « Ambiance G » (+side) et « Ambiance D » (−side).
  //  2. Double moteur binaural par objet, mélangé par le curseur « Intensité » :
  //     · PannerNode HRTF (filtrage réel tête + pavillon de l'oreille : avant / arrière / hauteur) ;
  //     · moteur DOZE « exagéré » : retard interaural de Woodworth (jusqu'à 0,66 ms sur l'oreille éloignée),
  //       ombre de la tête (passe-bas sur l'oreille éloignée), écart de niveau, assourdissement quand le son passe
  //       DERRIÈRE toi (c'est l'indice qui manque le plus aux écouteurs), loi de distance.
  //  3. Externalisation : une petite salle synthétique (réponse impulsionnelle stéréo décorrélée générée en JS, envoyée
  //     dans un ConvolverNode) sort le son de l'intérieur du crâne pour le placer AUTOUR de la tête.
  //  4. Trajectoires automatiques calées sur l'horloge du morceau × BPM : le voyage reste en rythme après pause ou saut.
  //  5. Scène en perspective 3D (canvas, Retina, 60 i/s) avec traînées lumineuses, et boussole du téléphone.
  // ======================================================================================================
  const ORB_SRC = [
    { k: "voix", n: "Voix", c: "#F6CFA9" }, { k: "basses", n: "Basses", c: "#E0794F" },
    { k: "gauche", n: "Ambiance G", c: "#A9C0F5" }, { k: "droite", n: "Ambiance D", c: "#9BE3C6" }];
  // Positions en mètres [x, y, z] : x à droite, y en haut, z vers l'arrière (devant toi = z négatif)
  const ORB_PRESETS = {
    voyage: { n: "Voyage 8D", d: "Toute la musique tourne autour de ta tête", p: [[0, 0, -1.6], [0, 0, -1.1], [-.8, 0, -1.4], [.8, 0, -1.4]], m: "cercle" },
    papillon: { n: "Papillon", d: "La voix dessine un 8 autour de toi", p: [[0, 0, -1.6], [0, 0, -1.1], [-1.2, 0, .6], [1.2, 0, .6]], m: "huit" },
    envol: { n: "Envol", d: "Le son tourne et monte au-dessus de ta tête", p: [[0, 0, -1.6], [0, 0, -1.1], [-.8, 0, -1.4], [.8, 0, -1.4]], m: "envol" },
    origine: { n: "Original", d: "Le mixage tel qu'il a été pensé", p: [[0, 0, -2.6], [0, 0, -1.1], [-2.4, 0, -1.5], [2.4, 0, -1.5]], m: "aucun" },
    cabine: { n: "Dans la cabine", d: "La voix contre ton oreille, la musique autour", p: [[0, 0, -.5], [0, 0, .5], [-2.5, 0, 1.9], [2.5, 0, 1.9]], m: "aucun" },
    karaoke: { n: "Karaoké", d: "La voix s'efface : à toi de chanter", p: [[0, 0, -2.6], [0, 0, -1.1], [-2.4, 0, -1.5], [2.4, 0, -1.5]], m: "aucun", mute: [1, 0, 0, 0] }
  };
  const ORB_MOTIONS = { aucun: "Immobile", cercle: "Cercle", huit: "En huit", balancier: "Gauche ⇄ droite", spirale: "Spirale", envol: "Envol" };
  const orbSaved = store.get("orb3", {});
  const ORB = { on: false, nodes: null, preset: ORB_PRESETS[orbSaved.preset] || orbSaved.preset === "perso" ? orbSaved.preset : "voyage",
    pos: Array.isArray(orbSaved.pos) && orbSaved.pos.length === 4 && orbSaved.pos[0].length === 3 ? orbSaved.pos : ORB_PRESETS.voyage.p.map(p => p.slice()),
    mute: Array.isArray(orbSaved.mute) ? orbSaved.mute : [0, 0, 0, 0], motion: ORB_MOTIONS[orbSaved.motion] ? orbSaved.motion : "cercle",
    beats: orbSaved.beats || 8, inten: orbSaved.inten ?? .9, room: orbSaved.room ?? .2,
    yaw: 0, gyro: false, gyroRef: null, raf: 0, lv: [0, 0, 0, 0], drag: null, buf: null, trail: [[], [], [], []], lastTxt: 0 };
  const orbSave = () => store.set("orb3", { preset: ORB.preset, pos: ORB.pos, mute: ORB.mute, motion: ORB.motion, beats: ORB.beats, inten: ORB.inten, room: ORB.room });
  if (location.hostname === "localhost") window.__doze = { ORB, FX };      // aide aux tests automatiques, uniquement en local
  const orbOk = () => !audio.isExternal && (corsOk(audio.src || "") || /^blob:/.test(audio.src || ""));
  const orbBpm = () => { const t = current(), a = t && anaCache[t.id]; return a && a.bpm > 40 && a.bpm < 220 ? a.bpm : 0; };

  // Petite salle synthétique : premières réflexions décorrélées G/D + queue exponentielle adoucie (≈ 1,1 s)
  function orbRoomIR(c) {
    const sr = c.sampleRate, n = Math.floor(sr * 1.1), b = c.createBuffer(2, n, sr);
    const early = [[.007, .5, -.3], [.011, -.4, .45], [.017, .35, .3], [.023, -.3, -.35], [.031, .25, .2], [.043, -.2, .22]];
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch); let lp = 0;
      for (let i = 0; i < n; i++) { const t = i / sr, w = Math.random() * 2 - 1; lp += (w - lp) * (.35 - .25 * Math.min(1, t / .8)); d[i] = lp * Math.exp(-t * 6.2) * (t < .012 ? t / .012 : 1) * .55; }
      for (const [t, l, r] of early) d[Math.floor(t * sr) + ch * 7] += ch ? r : l;
    }
    return b;
  }
  // Graphe « humide » construit à la demande : tant qu'Orbite est éteint, aucun calcul binaural ne tourne.
  // Graphe de spatialisation, réutilisable en direct (FX.ctx) ou hors ligne (OfflineAudioContext, 3D pré-calculée)
  function orbGraph(c, input, wetOut, inten, room0) {
    const g = v => { const n = c.createGain(); n.gain.value = v; return n; };
    const lp = f => { const b = c.createBiquadFilter(); b.type = "lowpass"; b.frequency.value = f; b.Q.value = .5; return b; };
    const split = c.createChannelSplitter(2), hl = g(.5), hr = g(.5), nr = g(-.5), mid = g(1), side = g(1);
    input.connect(split); split.connect(hl, 0); split.connect(hr, 1); split.connect(nr, 1);
    hl.connect(mid); hr.connect(mid); hl.connect(side); nr.connect(side);
    const lr4 = (type, from) => [0, 1].reduce(prev => { const f = c.createBiquadFilter(); f.type = type; f.frequency.value = 150; f.Q.value = Math.SQRT1_2; prev.connect(f); return f; }, from);
    const inv = g(-1); side.connect(inv);
    const outs = [lr4("highpass", mid), lr4("lowpass", mid), g(1.25), g(1.25)];   // l'ambiance est remontée de 2 dB : elle porte le mouvement
    side.connect(outs[2]); inv.connect(outs[3]);
    const sum = g(1), send = g(room0), room = c.createConvolver();
    room.normalize = true; room.buffer = orbRoomIR(c);
    sum.connect(wetOut); sum.connect(send); send.connect(room); room.connect(wetOut);
    const nodes = outs.map(o => {
      const mute = g(1), rear = lp(20000), an = c.createAnalyser();
      const p = c.createPanner(); p.panningModel = "HRTF"; p.distanceModel = "inverse"; p.refDistance = 1; p.rolloffFactor = .8; p.maxDistance = 40;
      const hrtf = g(1 - inten), ex = g(inten);
      // moteur exagéré : deux oreilles = deux lignes à retard + ombre + niveau, réunies en stéréo
      const merge = c.createChannelMerger(2), ears = [0, 1].map(ch => { const d = c.createDelay(.01), sh = lp(20000), gn = g(1); rear.connect(d); d.connect(sh); sh.connect(gn); gn.connect(merge, 0, ch); return { d, sh, gn }; });
      o.connect(mute); mute.connect(rear); mute.connect(an);
      rear.connect(p); p.connect(hrtf); hrtf.connect(sum);
      merge.connect(ex); ex.connect(sum);
      return { mute, rear, p, hrtf, ex, ears, an };
    });
    return { nodes, send };
  }
  function orbBuild() {
    if (ORB.nodes) return true;
    if (!FX.ctx || !FX.orbIn) return false;
    const c = FX.ctx, G = orbGraph(c, FX.orbIn, FX.orbWet, ORB.inten, ORB.room);
    ORB.nodes = G.nodes;
    const ms = c.createChannelSplitter(2); ORB.meter = [c.createAnalyser(), c.createAnalyser()];
    FX.orbWet.connect(ms); ORB.meter.forEach((a, ch) => { a.fftSize = 1024; ms.connect(a, ch); });
    ORB.send = G.send; ORB.buf = new Float32Array(512); ORB.mbuf = new Float32Array(1024); ORB.ear = [0, 0];
    return true;
  }
  const setP = (prm, v, t, k = .03) => prm.setTargetAtTime(v, t, k);
  // Trajectoires : toute la musique voyage en bloc (voix, basses, ambiances), comme une source unique qui tourne autour de toi.
  // Réglages en vigueur : ceux de l'auditeur quand Orbite est allumé, sinon ceux d'un « Moment 3D » automatique
  const orbCfg = () => !ORB.on && ORB.auto ? ORB.auto : ORB;
  function orbWorld() { return orbWorldAt(orbCfg(), audio.currentTime || 0, orbBpm() || 100); }
  function orbWorldAt(C, time, bpm) {
    const beat = time * bpm / 60, m = C.motion;
    const phi = m === "aucun" ? 0 : C.frozen != null ? C.frozen : 2 * Math.PI * beat / C.beats + (C.phOff || 0);
    const rot = ([x, y, z], a) => [x * Math.cos(a) - z * Math.sin(a), y, x * Math.sin(a) + z * Math.cos(a)];
    const pts = C.pos.map((p, i) => {
      if (m === "aucun") return p;
      if (m === "vague") return rot(p, 1.45 * Math.sin(phi));                 // toute la musique glisse de gauche à droite
      const r = Math.max(.6, Math.hypot(p[0], p[2]));
      if (m === "cercle") return rot(p, phi);
      if (m === "envol") { const q = rot(p, phi); return [q[0], 1.6 * Math.sin(phi * .5) ** 2, q[2]]; }
      if (m === "spirale") { const k = .45 + .75 * (.5 + .5 * Math.sin(phi * .5)); const q = rot(p, phi); return [q[0] * k, q[1], q[2] * k]; }
      if (m === "balancier") { const a = (i === 0 ? 1 : i === 2 ? -1 : 1) * 1.45 * Math.sin(phi); return rot(p, a); }
      if (m === "huit") {
        if (i !== 0) return rot(p, -phi * .5);
        return [1.9 * Math.sin(phi), .4 * Math.sin(2 * phi), -1.9 * Math.sin(phi) * Math.cos(phi) * 1.3 - .2];   // lemniscate de Gerono autour de la tête
      }
      return p;
    });
    return { beat, phi, pts };
  }
  // Angle de rotation appliqué à un objet par le mouvement en cours (pour replacer sa base quand on le déplace en route)
  function orbAngle(i, phi, m = ORB.motion) {
    if (m === "cercle" || m === "envol" || m === "spirale") return phi;
    if (m === "balancier") return (i === 0 ? 1 : i === 2 ? -1 : 1) * 1.45 * Math.sin(phi);
    if (m === "huit") return i === 0 ? 0 : -phi * .5;
    return 0;
  }
  function orbSpin() {
    if (ORB.motion === "aucun") { ORB.motion = ORB.lastMotion || "cercle"; ORB.phOff = 0; ORB.trail = [[], [], [], []]; if (!ORB.on) orbSet(true); }
    else { ORB.lastMotion = ORB.motion; ORB.motion = "aucun"; }
    ORB.preset = "perso"; orbSave(); orbPaint();
  }
  // Repère de la tête : on tourne le monde de −yaw (boussole ou glisser)
  const toHead = ([x, y, z]) => { const a = -ORB.yaw; return [x * Math.cos(a) - z * Math.sin(a), y, x * Math.sin(a) + z * Math.cos(a)]; };
  // Calcule et pose les réglages de chaque objet (position, retard et ombre de chaque oreille, assourdissement arrière…)
  function orbDrive(nodes, send, pts, K, set) {
    const A = .0875, C = 343;                                  // rayon de tête moyen et vitesse du son
    nodes.forEach((n, i) => {
      const [x, y, z] = pts[i], d = Math.max(.3, Math.hypot(x, y, z)), p = n.p;
      if (p.positionX) { set(p.positionX, x); set(p.positionY, y); set(p.positionZ, z); } else p.setPosition(x, y, z);
      const az = Math.atan2(x, -z), lat = Math.asin(Math.max(-1, Math.min(1, Math.sin(az) * Math.cos(Math.atan2(y, Math.hypot(x, z)))))), s = Math.abs(lat);
      const sl = Math.abs(Math.sin(lat)), back = Math.max(0, Math.cos(az) < 0 ? -Math.cos(az) : 0), dist = Math.min(1.5, 1 / Math.max(d, .6));
      const itd = A / C * (s + Math.sin(s));                     // formule de Woodworth
      const near = lat >= 0 ? 1 : 0;                             // oreille droite proche si le son est à droite
      n.ears.forEach((e, ch) => {
        const far = ch !== near;
        set(e.d.delayTime, far ? itd : 0, .02);
        set(e.sh.frequency, far ? 19000 * Math.pow(1 - .88 * sl, 1.6) + 900 : 20000);
        set(e.gn.gain, (far ? 1 - .92 * sl : 1 + .22 * sl) * dist * (1 - .25 * back));
      });
      set(n.rear.frequency, Math.min(20000, 20000 - 15500 * Math.pow(back, 1.3) + (y > .3 ? 2500 : 0)));   // derrière toi : le son s'assourdit
      set(n.mute.gain, K.mute[i] ? 0 : 1);
      set(n.hrtf.gain, 1 - K.inten, .1); set(n.ex.gain, K.inten, .1);
    });
    if (send) set(send.gain, K.room * .9, .1);
  }
  function orbApply(w = orbWorld()) {
    if (!ORB.nodes || !FX.ctx) return;
    const t = FX.ctx.currentTime;
    orbDrive(ORB.nodes, ORB.send, w.pts.map(toHead), orbCfg(), (prm, v, k) => setP(prm, v, t, k));
    const l = FX.ctx.listener;                                   // l'auditeur regarde toujours devant lui (le monde a déjà été tourné)
    if (l.forwardX) { l.forwardX.value = 0; l.forwardY.value = 0; l.forwardZ.value = -1; l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0; }
    else if (l.setOrientation) l.setOrientation(0, 0, -1, 0, 1, 0);
  }
  function orbSet(on) {
    if (on) {
      const t = current();
      if (!t) { toast("Lance d'abord une chanson, puis reviens dans Orbite"); return orbPaint(); }
      if (!orbOk()) { toast("Orbite fonctionne avec les titres publiés sur DOZE et Suno (pas SoundCloud ni YouTube)"); return orbPaint(); }
      if (!fxGraph() || !orbBuild()) { toast("Ton navigateur ne permet pas Orbite"); return orbPaint(); }
      if (!iosWebAudioOk) setTimeout(() => toast("iPhone : si tu n'entends rien, désactive le mode silencieux (bouton sur le côté du téléphone)"), 1200);
      FX.ctx.resume().catch(() => {}); applyEq();
      const n = FX.ctx.currentTime; ORB.on = true; ORB.auto = null; MOM.cur = null; momPill(); orbApply();
      FX.orbWet.gain.setTargetAtTime(1, n, .15); FX.orbDry.gain.setTargetAtTime(0, n, .15);
      if (!orbBpm()) later(t, () => ensureAnalysis(t), 1500);
      if (!store.get("orbTip", false) && isIOS) { store.set("orbTip", true); setTimeout(() => toast("AirPods : coupe « Audio spatial » dans le Centre de contrôle pour entendre Orbite à 100 %"), 900); }
    } else {
      ORB.on = false;
      if (FX.ctx && FX.orbWet) { const n = FX.ctx.currentTime; FX.orbWet.gain.setTargetAtTime(0, n, .12); FX.orbDry.gain.setTargetAtTime(1, n, .12); applyEq(); }
      if (!FX.enabled && !MOM.on) setTimeout(() => { if (!ORB.on) fxTeardown(); }, 700);   // effets éteints par l'auditeur : on rend le lecteur d'origine
    }
    orbPaint();
  }
  function orbPreset(k) {
    const pr = ORB_PRESETS[k]; if (!pr) return;
    ORB.preset = k; ORB.pos = pr.p.map(p => p.slice()); ORB.mute = (pr.mute || [0, 0, 0, 0]).slice(); ORB.motion = pr.m;
    ORB.trail = [[], [], [], []]; orbSave(); orbApply(); orbPaint();
    if (!ORB.on) orbSet(true);
  }
  // Boussole : le téléphone devient ta tête. Tourne-toi, la scène reste ancrée dans la pièce.
  function orbGyro(e) {
    const h = e.webkitCompassHeading != null ? e.webkitCompassHeading : e.alpha != null ? 360 - e.alpha : null;
    if (h == null) return;
    if (ORB.gyroRef == null) ORB.gyroRef = h;
    ORB.yaw = ((h - ORB.gyroRef + 540) % 360 - 180) * Math.PI / 180;
  }
  async function orbGyroToggle() {
    if (ORB.gyro) { window.removeEventListener("deviceorientation", orbGyro); ORB.gyro = false; ORB.yaw = 0; orbApply(); return orbPaint(); }
    const D = window.DeviceOrientationEvent;
    if (!D) return toast("Pas de boussole sur cet appareil : glisse le fond de la scène pour tourner la tête");
    try { if (typeof D.requestPermission === "function" && (await D.requestPermission()) !== "granted") return toast("Autorise l'accès aux mouvements pour utiliser la boussole"); } catch { return toast("Boussole indisponible"); }
    ORB.gyroRef = null; ORB.gyro = true; window.addEventListener("deviceorientation", orbGyro); orbPaint();
    toast("Tiens ton téléphone devant toi et tourne-toi : le son reste à sa place dans la pièce");
  }
  function orbShare() {
    const t = current(); if (!t) return toast("Lance d'abord une chanson");
    const r1 = v => Math.round(v * 10) / 10;
    const code = b64.enc({ v: 2, p: ORB.pos.map(p => p.map(r1)), m: ORB.mute, mo: ORB.motion, b: ORB.beats, i: r1(ORB.inten), r: r1(ORB.room) });
    const url = `${location.origin}${location.pathname}?t=${encodeURIComponent(t.id)}&o=${code}#orbite`;
    const txt = `Écoute « ${t.title} » en voyage 3D autour de ta tête, dans DOZE Orbite 🎧`;
    if (navigator.share) navigator.share({ title: "DOZE Orbite", text: txt, url }).catch(() => {});
    else navigator.clipboard.writeText(url).then(() => toast("Lien copié : ta version 3D de ce titre"), () => prompt("Copie ce lien", url));
  }
  function orbLoadShared(code) {
    const o = b64.dec(code || ""); if (!o || !Array.isArray(o.p) || o.p.length !== 4) return false;
    const cl = v => Math.max(-5, Math.min(5, +v || 0));
    ORB.pos = o.p.map(q => q.length === 3 ? q.map(cl) : [cl(q[0]), 0, cl(q[1])]);
    ORB.mute = Array.isArray(o.m) ? o.m.map(v => v ? 1 : 0).slice(0, 4) : [0, 0, 0, 0];
    ORB.motion = ORB_MOTIONS[o.mo] ? o.mo : o.o ? "cercle" : "aucun";
    ORB.beats = [2, 4, 8, 16].includes(+(o.b || o.o)) ? +(o.b || o.o) : 8;
    if (o.i != null) ORB.inten = Math.max(0, Math.min(1, +o.i)); if (o.r != null) ORB.room = Math.max(0, Math.min(1, +o.r));
    ORB.preset = "partage";
    return true;
  }

  // Test des oreilles : indépendant de la chanson. Si « gauche » s'entend au centre, c'est un réglage de l'iPhone ou des AirPods.
  let earTest = null;
  function orbEarTest() {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return toast("Ton navigateur ne permet pas le test");
    if (earTest) { try { earTest.close(); } catch {} earTest = null; }
    const c = earTest = new AC(), out = $("orb-test-msg"), was = !audio.paused; if (was) audio.pause();
    const n = c.createBuffer(1, c.sampleRate * 9, c.sampleRate), d = n.getChannelData(0);
    for (let i = 0; i < d.length; i++) { const t = i / c.sampleRate, beat = (t * 4) % 1; d[i] = (Math.random() * 2 - 1) * Math.exp(-beat * 9) * .5 + Math.sin(2 * Math.PI * 660 * t) * Math.exp(-beat * 5) * .25; }
    const src = c.createBufferSource(), pan = c.createStereoPanner ? c.createStereoPanner() : null; src.buffer = n;
    if (pan) { src.connect(pan); pan.connect(c.destination); } else src.connect(c.destination);
    const t0 = c.currentTime + .05; src.start(t0);
    const steps = [[0, -1, "◀ Tu dois l'entendre uniquement à GAUCHE"], [2.2, 1, "Maintenant uniquement à DROITE ▶"], [4.4, null, "Il tourne d'une oreille à l'autre…"]];
    steps.forEach(([t, v, msg]) => { if (pan && v != null) pan.pan.setValueAtTime(v, t0 + t); setTimeout(() => { if (earTest === c && out) out.textContent = msg; }, t * 1000); });
    if (pan) for (let k = 0; k <= 46; k++) pan.pan.setValueAtTime(Math.sin(k / 46 * 4 * Math.PI), t0 + 4.4 + k * .1);
    setTimeout(() => { if (earTest !== c) return; try { c.close(); } catch {} earTest = null; if (out) out.innerHTML = "Tu as bien entendu gauche puis droite ? Alors Orbite marche sur ton appareil. Sinon, vérifie les 3 réglages ci-dessous."; if (was) audio.play().catch(() => {}); }, 9300);
  }
  // ----- Scène en perspective 3D : caméra derrière et au-dessus de ta tête -----
  const ORB_R = 3, CAM_T = .82, CAM_D = 6, CAM_P = Math.sin(CAM_T) * .5;
  const camK = z => CAM_D / (CAM_D - z * CAM_P);      // perspective : ce qui est devant toi s'éloigne
  function orbProj([x, y, z], cx, cy, s) { const k = camK(z); return [cx + x * s * k, cy + (z * Math.cos(CAM_T) - y * Math.sin(CAM_T) * 1.15) * s * k, k]; }
  function orbUnproj(X, Y, cx, cy, s) {                                      // inverse exacte sur le sol (y = 0)
    const u = (Y - cy) / (s * Math.cos(CAM_T)), z = u * CAM_D / (CAM_D + u * CAM_P);
    return [(X - cx) / (s * camK(z)), 0, z];
  }
  const where = ([x, , z]) => { const a = Math.atan2(x, -z) * 180 / Math.PI, A = Math.abs(a);
    return A < 25 ? "devant toi" : A > 155 ? "derrière toi" : A < 70 ? `devant à ${a > 0 ? "droite" : "gauche"}` : A <= 110 ? `à ta ${a > 0 ? "droite" : "gauche"}` : `derrière à ${a > 0 ? "droite" : "gauche"}`; };
  function orbLevels() {
    if (!ORB.nodes || !ORB.on) { ORB.lv = ORB.lv.map(v => v * .9); return; }
    ORB.nodes.forEach((n, i) => {
      let s = 0;
      if (n.an.getFloatTimeDomainData) { n.an.getFloatTimeDomainData(ORB.buf); for (let k = 0; k < ORB.buf.length; k++) s += ORB.buf[k] * ORB.buf[k]; s = Math.sqrt(s / ORB.buf.length); }
      const v = Math.min(1, s * 4.5);
      ORB.lv[i] = v > ORB.lv[i] ? v : ORB.lv[i] * .86 + v * .14;          // attaque rapide, retombée douce (comme un VU-mètre)
    });
  }
  function orbDraw() {
    const cv = $("orb-canvas"); if (!cv) { ORB.raf = 0; return; }
    ORB.raf = requestAnimationFrame(orbDraw);
    const dpr = Math.min(2, devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight;
    if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    const x = cv.getContext("2d"); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H);
    const cx = W / 2, cy = H * .5, sc = Math.min(W, H) / 2 / ORB_R * .88, w = orbWorld();
    if (ORB.on) orbApply(w);
    orbLevels();
    const playing = ORB.on && !audio.paused, pulse = playing ? Math.pow(1 - (w.beat % 1), 3) : 0;
    // sol : anneaux en perspective
    const ring = (r, style, lw, dash = []) => { x.beginPath(); for (let k = 0; k <= 64; k++) { const a = k / 64 * 2 * Math.PI, [X, Y] = orbProj([r * Math.cos(a), 0, r * Math.sin(a)], cx, cy, sc); k ? x.lineTo(X, Y) : x.moveTo(X, Y); } x.setLineDash(dash); x.strokeStyle = style; x.lineWidth = lw; x.stroke(); x.setLineDash([]); };
    ring(3, "rgba(218,154,104,.4)", 1.2); ring(2, "rgba(218,154,104,.24)", 1, [3, 6]); ring(1, "rgba(218,154,104,.24)", 1, [3, 6]);
    if (pulse > .01) ring((1 - pulse) * ORB_R, `rgba(169,192,245,${pulse * .55})`, 2.5);
    const front = orbProj([0, 0, -3], cx, cy, sc);
    x.fillStyle = "rgba(255,255,255,.4)"; x.font = "700 10px Montserrat, system-ui"; x.textAlign = "center"; x.fillText("DEVANT", front[0], front[1] - 6);
    const backP = orbProj([0, 0, 3], cx, cy, sc); x.fillText("DERRIÈRE", backP[0], Math.min(H - 6, backP[1] + 14));
    // objets : position dans le repère de la tête, triés du plus loin au plus proche
    const items = w.pts.map((p, i) => { const hp = toHead(p), [X, Y, k] = orbProj(hp, cx, cy, sc); return { i, hp, X, Y, k }; });
    items.forEach(o => { const tr = ORB.trail[o.i]; if (ORB.on && ORB.motion !== "aucun") { tr.push([o.X, o.Y]); if (tr.length > 46) tr.shift(); } else tr.length = 0; });
    const head = { i: -1, k: camK(0), X: cx, Y: cy };
    [...items, head].sort((a, b) => a.k - b.k).forEach(o => {
      if (o.i < 0) {          // la tête de l'auditeur, vue de derrière
        x.save(); x.translate(cx, cy - 18 * o.k);
        const hg = x.createRadialGradient(-6, -8, 3, 0, 0, 24); hg.addColorStop(0, "#3a4154"); hg.addColorStop(1, "#11141c");
        x.fillStyle = hg; x.strokeStyle = "rgba(255,255,255,.55)"; x.lineWidth = 1.5;
        x.beginPath(); x.ellipse(0, 0, 17, 20, 0, 0, 7); x.fill(); x.stroke();
        x.fillStyle = "#DA9A68"; x.beginPath(); x.ellipse(-18, 2, 4, 7, 0, 0, 7); x.ellipse(18, 2, 4, 7, 0, 0, 7); x.fill();
        x.strokeStyle = "rgba(246,207,169,.8)"; x.lineWidth = 3; x.beginPath(); x.arc(0, 0, 19, Math.PI * 1.08, Math.PI * 1.92); x.stroke();   // casque
        x.restore(); return;
      }
      const s = ORB_SRC[o.i], lv = ORB.lv[o.i], m = ORB.mute[o.i], tr = ORB.trail[o.i];
      if (tr.length > 2 && !m) { for (let k = 1; k < tr.length; k++) { x.beginPath(); x.moveTo(...tr[k - 1]); x.lineTo(...tr[k]); x.strokeStyle = s.c; x.globalAlpha = k / tr.length * .55; x.lineWidth = 1 + 7 * k / tr.length * o.k; x.stroke(); } x.globalAlpha = 1; }
      // ombre portée au sol : on voit la hauteur quand le son s'envole
      const [gx, gy] = orbProj([o.hp[0], 0, o.hp[2]], cx, cy, sc);
      x.fillStyle = "rgba(0,0,0,.35)"; x.beginPath(); x.ellipse(gx, gy, 14 * o.k, 5 * o.k, 0, 0, 7); x.fill();
      const r = (12 + lv * 16) * o.k * (ORB.drag && ORB.drag.i === o.i ? 1.2 : 1);
      x.globalAlpha = m ? .35 : 1;
      if (!m) { x.shadowColor = s.c; x.shadowBlur = 16 + lv * 34; }
      const gr = x.createRadialGradient(o.X - r * .35, o.Y - r * .35, 2, o.X, o.Y, r); gr.addColorStop(0, "#fff"); gr.addColorStop(.25, s.c); gr.addColorStop(1, s.c + "55");
      x.fillStyle = gr; x.beginPath(); x.arc(o.X, o.Y, r, 0, 7); x.fill(); x.shadowBlur = 0;
      x.fillStyle = "#fff"; x.font = `700 ${Math.round(11 * Math.max(.85, o.k))}px Montserrat, system-ui`; x.fillText(s.n + (m ? " · coupé" : ""), o.X, o.Y + r + 14);
      x.globalAlpha = 1;
    });
    x.textAlign = "start";
    // vu-mètres des deux oreilles : la preuve visible que le son passe d'un côté à l'autre
    if (ORB.meter) ORB.meter.forEach((a, ch) => { let s2 = 0; a.getFloatTimeDomainData(ORB.mbuf); for (let k = 0; k < ORB.mbuf.length; k++) s2 += ORB.mbuf[k] * ORB.mbuf[k]; const v = ORB.on ? Math.min(1, Math.sqrt(s2 / ORB.mbuf.length) * 6) : 0; ORB.ear[ch] = v > ORB.ear[ch] ? v : ORB.ear[ch] * .88 + v * .12; });
    const eL = $("orb-l"), eR = $("orb-r"); if (eL && ORB.ear) { eL.style.transform = `scaleX(${ORB.ear[0].toFixed(3)})`; eR.style.transform = `scaleX(${ORB.ear[1].toFixed(3)})`; }
    // où est la voix ? (texte en direct, 4 fois par seconde)
    const now = performance.now();
    if (now - ORB.lastTxt > 250) { ORB.lastTxt = now; const el = $("orb-where"); if (el) el.textContent = ORB.on ? `🎤 La voix est ${where(items[0].hp)}${items[0].hp[1] > .5 ? ", au-dessus de toi" : ""}` : "Allume Orbite pour faire voyager le son"; }
  }
  function orbBindStage() {
    const cv = $("orb-canvas"); if (!cv) return;
    const geo = () => { const b = cv.getBoundingClientRect(); return { b, cx: b.width / 2, cy: b.height * .5, s: Math.min(b.width, b.height) / 2 / ORB_R * .88 }; };
    cv.onpointerdown = e => {
      const { b, cx, cy, s } = geo(), X = e.clientX - b.left, Y = e.clientY - b.top, w = orbWorld();
      let best = -1, bd = 30;
      w.pts.forEach((p, i) => { const [px, py] = orbProj(toHead(p), cx, cy, s), d = Math.hypot(px - X, py - Y); if (d < bd) { bd = d; best = i; } });
      ORB.drag = best >= 0 ? { i: best, t0: performance.now(), moved: false } : { yaw: ORB.yaw, x0: e.clientX };
      if (best >= 0 && ORB.motion !== "aucun") ORB.frozen = w.phi;                 // on fige le voyage le temps de déplacer la sphère
      cv.setPointerCapture(e.pointerId);
    };
    cv.onpointermove = e => {
      const d = ORB.drag; if (!d) return;
      if (d.i == null) { if (!ORB.gyro) ORB.yaw = d.yaw - (e.clientX - d.x0) / 90; return; }
      const { b, cx, cy, s } = geo();
      let [hx, , hz] = orbUnproj(e.clientX - b.left, e.clientY - b.top, cx, cy, s);
      const r = Math.hypot(hx, hz);
      if (r > ORB_R) { hx *= ORB_R / r; hz *= ORB_R / r; }
      if (r < .35) { const k = .35 / Math.max(r, .01); hx *= k; hz *= k; }               // jamais à l'intérieur de la tête
      const a = ORB.yaw, wx = hx * Math.cos(a) - hz * Math.sin(a), wz = hx * Math.sin(a) + hz * Math.cos(a);   // repère tête → pièce
      // la sphère est posée là où tu la lâches, puis repart dans le voyage depuis cet endroit
      const ph = ORB.frozen != null ? ORB.frozen : 0, a2 = -orbAngle(d.i, ph), k = ORB.motion === "spirale" ? .45 + .75 * (.5 + .5 * Math.sin(ph * .5)) : 1;
      ORB.pos[d.i] = [(wx * Math.cos(a2) - wz * Math.sin(a2)) / k, ORB.pos[d.i][1] || 0, (wx * Math.sin(a2) + wz * Math.cos(a2)) / k];
      d.moved = true; ORB.preset = "perso";
      if (!ORB.on) orbSet(true);
    };
    cv.onpointerup = cv.onpointercancel = () => {
      const d = ORB.drag; ORB.drag = null; if (!d) return;
      if (ORB.frozen != null) { const bpm = orbBpm() || 100; ORB.phOff = ORB.frozen - 2 * Math.PI * ((audio.currentTime || 0) * bpm / 60) / ORB.beats; ORB.frozen = null; }   // reprise sans à-coup
      if (d.i != null && !d.moved && performance.now() - d.t0 < 300) { ORB.mute[d.i] ^= 1; ORB.preset = "perso"; orbApply(); }  // un appui court : couper / rétablir
      orbSave(); orbPaint();
    };
  }
  function orbPaint() {
    const p = $("orb-panel"); if (!p) return;
    const t = current(), ok = t && orbOk(), bpm = orbBpm();
    p.querySelector("[data-orb-power]").checked = ORB.on;
    p.querySelectorAll("[data-orb-preset]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.orbPreset === ORB.preset)));
    p.querySelectorAll("[data-orb-motion]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.orbMotion === ORB.motion)));
    p.querySelectorAll("[data-orb-mute]").forEach(b => b.setAttribute("aria-pressed", String(!ORB.mute[+b.dataset.orbMute])));
    p.querySelector("[data-orb-beats]").value = String(ORB.beats);
    p.querySelector("[data-orb-inten]").value = String(Math.round(ORB.inten * 100));
    p.querySelector("[data-orb-room]").value = String(Math.round(ORB.room * 100));
    p.querySelector("[data-orb-gyro]").setAttribute("aria-pressed", String(ORB.gyro));
    $("orb-now").innerHTML = t ? `${imgTag(t, "orb-cover")}<span><b>${esc(t.title)}</b><small>${esc(t.artist)}${bpm ? ` · ${bpm} BPM` : ""}</small></span><button class="ic ic-play" type="button" data-orb-play aria-label="${audio.paused ? "Lecture" : "Pause"}">${audio.paused ? playIcon : '<svg viewBox="0 0 24 24"><path d="M6 19h4V5H6zm8-14v14h4V5z"/></svg>'}</button>`
      : `<span><b>Aucun titre en cours</b><small>Choisis une chanson : elle s'ouvrira dans Orbite</small></span><button class="btn btn-gold" type="button" data-orb-pick>Choisir pour moi</button>`;
    $("orb-warn").hidden = !t || ok;
    const sec = bpm ? Math.round(ORB.beats * 60 / bpm * 10) / 10 : null;
    $("orb-state").textContent = !ORB.on ? "Éteint : tu entends le mixage d'origine" : ORB.motion === "aucun" ? "Actif : glisse les sphères où tu veux" : `${ORB_MOTIONS[ORB.motion]} : un tour toutes les ${ORB.beats} temps${sec ? ` (${String(sec).replace(".", ",")} s)` : ""}`;
    $("orb-start").hidden = ORB.on;
    const st = $("orb-stop"); if (st) st.hidden = !ORB.on;
    const mo = p.querySelector("[data-mom-power]"); if (mo) mo.checked = MOM.on;
    const bs = $("bake-state"); if (bs) { const t0 = current(), k = t0 && (S.baked ? "ok" : BAKE.status[t0.id]); bs.hidden = !BAKE.on;
      const n1 = S.queue[S.order[S.pos + 1]], kn = n1 && BAKE.status[n1.id];
      bs.textContent = !t0 ? "📱 Écran verrouillé : lance une liste, les titres suivants seront préparés en 3D pendant l'écoute." : k === "ok" ? "📱 Ce titre est en 3D, même écran verrouillé ✓" : kn === "ok" ? "📱 Le titre suivant est prêt en 3D, même écran verrouillé ✓" : kn === "prep" ? "📱 Le titre suivant est en préparation 3D…" : "📱 Le titre suivant sera préparé en 3D pendant l'écoute (sans couper la musique)."; }
    const sp = $("orb-spin"); if (sp) { sp.hidden = !ORB.on; sp.textContent = ORB.motion === "aucun" ? "▶ Faire tourner" : "❚❚ Figer"; sp.setAttribute("aria-pressed", String(ORB.motion !== "aucun")); }
  }
  function orbMount() {
    orbBindStage(); orbPaint();
    if (!ORB.raf) ORB.raf = requestAnimationFrame(orbDraw);
  }
  function orbView() {
    const presets = Object.entries(ORB_PRESETS).map(([k, p]) => `<button class="orb-chip" type="button" data-orb-preset="${k}" aria-pressed="false"><b>${p.n}</b><small>${p.d}</small></button>`).join("");
    const motions = Object.entries(ORB_MOTIONS).map(([k, n]) => `<button class="orb-mo" type="button" data-orb-motion="${k}" aria-pressed="false">${n}</button>`).join("");
    const mutes = ORB_SRC.map((s, i) => `<button class="orb-src" type="button" data-orb-mute="${i}" aria-pressed="true" style="--c:${s.c}"><i></i>${s.n}</button>`).join("");
    return mobileBrand + `<section class="orb-hero">
        <span class="orb-kicker">Exclusivité DOZE · laboratoire sonore</span>
        <h1>Orbite</h1>
        <p>Le son <b>voyage autour de ta tête</b>. DOZE démonte la chanson en direct : la voix, les basses et l'ambiance deviennent des sphères qui tournent autour de toi au rythme du morceau, passent derrière toi, s'envolent au-dessus de ta tête.</p>
        <p class="orb-phones">🎧 Avec un casque ou des écouteurs.</p>
      </section>
      <div class="orb-grid">
        <div class="orb-stage"><canvas id="orb-canvas" aria-label="Scène 3D : la tête au centre, les sphères de son autour"></canvas>
          <button class="orb-start" id="orb-start" type="button" data-orb-go>▶ Lancer le voyage 3D</button>
          <button class="orb-spin" id="orb-spin" type="button" data-orb-spin hidden>❚❚ Figer</button>
          <button class="orb-stop" id="orb-stop" type="button" data-orb-stop hidden>⏻ Arrêter Orbite</button>
          <div class="orb-ears" aria-hidden="true"><b>G</b><span><i id="orb-l"></i></span><span><i id="orb-r"></i></span><b>D</b></div>
          <p class="orb-where" id="orb-where" aria-live="off"></p>
          <p class="orb-hint">Glisse une sphère pour la placer · touche-la pour la couper · glisse le fond pour tourner la tête · moteur Orbite v${VERSION}</p></div>
        <aside class="orb-panel" id="orb-panel">
          <div class="orb-now" id="orb-now"></div>
          <p class="orb-warn" id="orb-warn" hidden>Ce titre est lu par le lecteur SoundCloud ou YouTube : Orbite fonctionne avec les titres publiés sur DOZE et Suno.</p>
          <label class="set-row orb-power"><span><b>Orbite</b><small id="orb-state"></small></span><input type="checkbox" class="switch" data-orb-power></label>
          <label class="set-row orb-mom"><span><b>🌀 Moments 3D automatiques</b><small>Pendant l'écoute normale, le son voyage de gauche à droite seulement sur certains passages (intro, pont, outro), puis revient au son normal. Repéré tout seul dans chaque titre.</small><small id="bake-state" class="bake-state" hidden></small></span><input type="checkbox" class="switch" data-mom-power></label>
          <h3>Voyages et scènes</h3><div class="orb-chips">${presets}</div>
          <h3>Mouvement automatique</h3><div class="orb-mos">${motions}</div>
          <label class="set-row"><span><b>Vitesse</b><small>Un tour complet tous les…</small></span><select data-orb-beats class="orb-sel"><option value="2">2 temps (très rapide)</option><option value="4">4 temps (rapide)</option><option value="8">8 temps</option><option value="16">16 temps (lent)</option></select></label>
          <label class="set-row col"><span><b>Intensité de l'effet 3D</b><small>Vers la droite : mouvement plus marqué d'une oreille à l'autre</small></span><input type="range" min="0" max="100" step="5" data-orb-inten class="orb-range"></label>
          <label class="set-row col"><span><b>Espace</b><small>Une salle autour de toi : le son sort de ta tête</small></span><input type="range" min="0" max="100" step="5" data-orb-room class="orb-range"></label>
          <h3>Les éléments du son</h3><div class="orb-srcs">${mutes}</div>
          <div class="orb-actions">
            <button class="btn" type="button" data-orb-gyro aria-pressed="false">🧭 Boussole</button>
            <button class="btn btn-gold" type="button" data-orb-share>Partager ma version 3D</button>
          </div>
          <div class="orb-diag">
            <b>Tu ne sens pas l'effet ?</b>
            <button class="btn" type="button" data-orb-ears>🔊 Test gauche / droite (9 s)</button>
            <p id="orb-test-msg" class="orb-test-msg">Mets tes deux AirPods et lance le test.</p>
          </div>
          <details class="orb-how" open><summary>🎧 AirPods : les 3 réglages qui bloquent la 3D</summary>
            <p><b>1. Audio spatial désactivé</b> : Centre de contrôle › appui long sur le curseur de volume (avec les AirPods connectés) › touche « Audio spatial » ou « Spatialiser la stéréo » › <b>Désactivé</b>. Sinon l'iPhone remélange le son et efface l'effet d'Orbite.</p>
            <p><b>2. Audio mono désactivé</b> : Réglages › Accessibilité › Audio et visuel › « Audio mono » doit être <b>éteint</b>, et le curseur « Équilibre » bien <b>au centre</b>.</p>
            <p><b>3. Les deux écouteurs dans les oreilles</b> (avec un seul AirPod, l'iPhone passe en mono), et l'onglet Orbite indique la version ${VERSION} en bas.</p>
          </details>
          <details class="orb-how"><summary>Comment ça marche ?</summary>
            <p>Leur <b>somme</b> des deux canaux stéréo donne le centre (la voix), leur <b>différence</b> donne l'ambiance. Un filtre à 150 Hz isole les basses.</p>
            <p>Pour te faire sentir la direction, Orbite reproduit ce que fait ta tête : le son arrive quelques dixièmes de milliseconde plus tard à l'oreille la plus éloignée, plus faible et plus sourd (l'ombre de la tête), et s'assourdit quand il passe derrière toi. Une petite salle virtuelle le place autour de toi plutôt que dans ta tête.</p>
            <p>Tout se calcule en direct sur ton téléphone, sans serveur, sur n'importe quel titre de DOZE.</p>
          </details>
        </aside>
      </div>`;
  }

  // ======================================================================================================
  //  MOMENTS 3D : Orbite s'invite tout seul sur certains passages (intro, pont, outro), le reste reste normal.
  //  Repérage : enveloppe d'énergie du titre (RMS par demi-seconde, lissée sur 4 s) comparée à sa médiane :
  //  · intro = début plus calme que le cœur du morceau (6 à 40 s) ;
  //  · pont = creux d'énergie d'au moins 6 s au milieu (2 au maximum, les plus longs) ;
  //  · sans pont : 14 s d'envolée sur la plus forte montée d'énergie du milieu (souvent un refrain) ;
  //  · outro = fin plus calme, ou au moins les 18 dernières secondes.
  //  Le résultat (quelques nombres) est gardé sur l'appareil. Fondu de 2,5 s à l'entrée et à la sortie.
  // ======================================================================================================
  const MOM = { on: store.get("moments", true), cache: store.get("mom", {}), cur: null, w: 0, byMom: false };
  const MOM_CFG = {
    intro: { n: "Intro", motion: "vague", beats: 8 },
    pont: { n: "Pont", motion: "vague", beats: 4 },
    refrain: { n: "Envolée", motion: "vague", beats: 4 },
    outro: { n: "Outro", motion: "cercle", beats: 8 }
  };
  function computeMoments(ab) {
    const d = ab.getChannelData(0), sr = ab.sampleRate, hop = Math.floor(sr / 2), n = Math.floor(d.length / hop);
    if (n < 40) return [];
    const e = new Float32Array(n);
    for (let i = 0; i < n; i++) { let s2 = 0; for (let k = i * hop, end = k + hop; k < end; k++) s2 += d[k] * d[k]; e[i] = Math.sqrt(s2 / hop); }
    const sm = e.map((_, i) => { let s2 = 0, c = 0; for (let k = Math.max(0, i - 4); k <= Math.min(n - 1, i + 4); k++) { s2 += e[k]; c++; } return s2 / c; });
    const med = [...sm].sort((a, b) => a - b)[n >> 1] || 1e-6, T = i => i / 2, dur = d.length / sr, out = [];
    let i0 = 0; while (i0 < n && sm[i0] < .72 * med) i0++;
    const introEnd = T(i0); if (introEnd >= 6 && introEnd <= 40) out.push([0, introEnd, "intro"]);
    let i1 = n - 1; while (i1 > i0 && sm[i1] < .68 * med) i1--;
    let os = T(i1); if (dur - os < 18) os = Math.max(dur - 18, dur * .8);
    const runs = []; let st = -1;
    for (let i = 0; i < n; i++) {
      const low = sm[i] < .55 * med && T(i) > introEnd + 10 && T(i) < os - 10;
      if (low && st < 0) st = i; if ((!low || i === n - 1) && st >= 0) { if (T(i) - T(st) >= 6) runs.push([T(st), T(i), "pont"]); st = -1; }
    }
    runs.sort((a, b) => (b[1] - b[0]) - (a[1] - a[0])).slice(0, 2).forEach(r => out.push(r));
    if (!runs.length) {                                             // pas de pont : on fait décoller la plus forte montée d'énergie du milieu (souvent un refrain)
      let best = -1, gain = 0;
      for (let i = Math.max(8, Math.floor(n * .35)); i < n - 8 && T(i) < os - 20; i++) { const g = sm[i + 8] - sm[i - 8]; if (g > gain) { gain = g; best = i; } }
      if (best > 0 && gain > .15 * med) out.push([T(best), T(best) + 14, "refrain"]);
    }
    out.push([os, dur + 1, "outro"]);
    return out.sort((a, b) => a[0] - b[0]).map(([a, b, k]) => [Math.round(a * 10) / 10, Math.round(b * 10) / 10, k]);
  }
  async function ensureMoments(t) {
    if (BAKE.on) return;                                            // iPhone : repérés pendant la préparation de la 3D pré-calculée
    if (!MOM.on || !t || MOM.cache[t.id] || !t.audio_url || ["soundcloud", "youtube"].includes(t.source)) return;
    MOM.cache[t.id] = "…";                                          // une seule analyse à la fois par titre
    const ab = await decodeTrack(playable(t.audio_url));
    if (!ab) { delete MOM.cache[t.id]; return; }
    MOM.cache[t.id] = computeMoments(ab);
    const ks = Object.keys(MOM.cache); if (ks.length > 300) delete MOM.cache[ks[0]];
    store.set("mom", MOM.cache);
  }
  // Prépare le moteur audio pendant un appui de l'auditeur : iPhone n'autorise à démarrer le son 3D qu'à ce moment-là
  function momPrime() {
    if (isIOS) return;                     // iPhone : aucun moteur audio créé en arrière-plan (il pouvait rendre la musique muette après une pause)
    if (!MOM.on || !iosWebAudioOk || FX.ctx || (FX.pre && FX.pre.state !== "closed")) return;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try { FX.pre = new AC(); FX.pre.resume().catch(() => {}); } catch { FX.pre = null; }
  }
  ["touchend", "click", "keydown"].forEach(ev => document.addEventListener(ev, momPrime, { capture: true, passive: true }));
  function momPill() {
    let el = $("mom-pill");
    if (!el) { el = document.createElement("button"); el.id = "mom-pill"; el.type = "button"; el.className = "mom-pill"; el.onclick = () => go("orbite"); document.body.appendChild(el); }
    const on = (ORB.on && !audio.paused) || (MOM.cur && MOM.w > .05);
    el.hidden = !on;
    if (on) el.innerHTML = ORB.on ? "🌀 Orbite 3D actif" : `🌀 Moment 3D · ${MOM_CFG[MOM.cur[2]].n}`;
  }
  function momFade(w) {
    MOM.w = w; if (!FX.ctx || !FX.orbWet) return;
    const n = FX.ctx.currentTime;
    FX.orbWet.gain.setTargetAtTime(Math.sin(w * Math.PI / 2), n, .12); FX.orbDry.gain.setTargetAtTime(Math.cos(w * Math.PI / 2), n, .12);
  }
  function momTick() {
    if (ORB.on) return;
    const t = current(), ms = t && MOM.cache[t.id];
    const live = MOM.on && iosWebAudioOk && !BAKE.on && !S.baked && t && Array.isArray(ms) && !audio.paused && orbOk() && !(isIOS && document.hidden);
    const ct = audio.currentTime || 0, m = live ? ms.find(([a, b]) => ct >= a && ct < b) : null;
    const w = m ? Math.max(0, Math.min(1, (ct - m[0]) / 2.5, (m[1] - ct) / 2.5)) : 0;
    if (!m) { if (MOM.cur) { MOM.cur = null; ORB.auto = null; momFade(0); momPill(); } return; }
    if (!ORB.nodes) {
      if (isIOS && !FX.ctx && !(FX.pre && FX.pre.state === "running")) return;    // sur iPhone, jamais de moteur démarré hors d'un appui
      const had = !!FX.ctx; if (!fxGraph() || !orbBuild()) return; FX.ctx.resume().catch(() => {}); applyEq(); if (!had && !FX.enabled) MOM.byMom = true;
    }
    if (!MOM.cur || MOM.cur[0] !== m[0]) {
      const c = MOM_CFG[m[2]];
      MOM.cur = m; ORB.auto = { pos: ORB_PRESETS.voyage.p.map(p => p.slice()), motion: c.motion, beats: c.beats, mute: [0, 0, 0, 0], inten: .85, room: .2, phOff: -2 * Math.PI * (ct * (orbBpm() || 100) / 60) / c.beats, frozen: null };
    }
    orbApply(); momFade(w); momPill();
  }
  setInterval(momTick, 80);
  if (window.__doze) window.__doze.MOM = MOM;
  function momSet(on) {
    MOM.on = on; store.set("moments", on);
    if (!on) { MOM.cur = null; ORB.auto = null; momFade(0); momPill(); if (MOM.byMom && !FX.enabled && !ORB.on) { MOM.byMom = false; fxTeardown(); } }
    else { momPrime(); const t = current(); if (t) ensureMoments(t); }
    toast(on ? "Moments 3D activés : le son voyagera sur l'intro, les ponts et l'outro" : "Moments 3D désactivés");
    orbPaint();
  }
  // iPhone : le moteur audio s'arrête écran verrouillé ; s'il n'a été lancé que pour les Moments 3D, on rend le lecteur d'origine.
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden || !isIOS) return;
    if (MOM.byMom && !ORB.on && !FX.enabled) { MOM.byMom = false; MOM.cur = null; ORB.auto = null; fxTeardown(); momPill(); }
  });

  // ======================================================================================================
  //  3D PRÉ-CALCULÉE (écran verrouillé) : sur iPhone, le moteur Web Audio s'arrête dès que l'écran se verrouille.
  //  DOZE calcule donc à l'avance, dans un OfflineAudioContext (le même moteur Orbite, sans temps réel), une version du
  //  titre où les Moments 3D sont « gravés » dans le son, puis la fait lire par le lecteur audio normal du téléphone :
  //  elle continue écran verrouillé, en arrière-plan et en mode silencieux, comme n'importe quelle chanson.
  //  Préparée pour le titre en cours et le suivant ; le passage se fait au début d'un moment 3D (la coupure se fond dans l'effet).
  // ======================================================================================================
  const BAKE = { ready: new Map(), jobs: new Map(), status: {}, on: isIOS || location.search.includes("bake=1") };
  // Sécurité anti-plantage : si la page a été fermée par le téléphone pendant un calcul (mémoire), on suspend la 3D
  // pré-calculée 3 jours pour que DOZE s'ouvre et joue normalement.
  (() => { const busy = store.get("bakeBusy", 0), off = store.get("bakeOffUntil", 0);
    if (busy) { store.set("bakeBusy", 0); store.set("bakeOffUntil", Date.now() + 3 * 864e5); BAKE.on = false; BAKE.disabled = true; setTimeout(() => toast("DOZE a mis en pause la 3D écran verrouillé : ton téléphone manquait de mémoire. La musique marche normalement."), 2500); }
    else if (off > Date.now()) { BAKE.on = false; BAKE.disabled = true; } })();
  // Pré-calcul voulu : sur iPhone (3D écran verrouillé), et partout en mode Radio (signatures et fondus enchaînés)
  const bakeWanted = () => !BAKE.disabled && (BAKE.on || radioMode());
  const XF = 6;                                                          // durée du fondu enchaîné entre deux titres (s)
  BAKE.tails = {};
  if (window.__doze) window.__doze.BAKE = BAKE;
  function wavBlob(ab) {
    const ch = ab.numberOfChannels, n = ab.length, sr = ab.sampleRate, buf = new ArrayBuffer(44 + n * ch * 2), dv = new DataView(buf);
    const W = (o, str) => { for (let i = 0; i < str.length; i++) dv.setUint8(o + i, str.charCodeAt(i)); };
    W(0, "RIFF"); dv.setUint32(4, 36 + n * ch * 2, true); W(8, "WAVE"); W(12, "fmt "); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, ch, true);
    dv.setUint32(24, sr, true); dv.setUint32(28, sr * ch * 2, true); dv.setUint16(32, ch * 2, true); dv.setUint16(34, 16, true); W(36, "data"); dv.setUint32(40, n * ch * 2, true);
    const pcm = new Int16Array(buf, 44, n * ch), data = [...Array(ch).keys()].map(c => ab.getChannelData(c));
    for (let i = 0, o = 0; i < n; i++) for (let c = 0; c < ch; c++, o++) { const v = data[c][i]; pcm[o] = v >= 1 ? 32767 : v <= -1 ? -32768 : v * 32767; }
    return new Blob([buf], { type: "audio/wav" });
  }
  // Calcul léger (6.9.1) : décodage à 32 kHz, et seuls les passages qui changent (moments 3D, signature) sont recalculés ;
  // le reste est recopié tel quel. Mémoire divisée par ~3 par rapport à un rendu du titre entier.
  const BAKE_SR = 32000;
  function bakeTrack(t, prev) {
    const old = t && BAKE.ready.get(t.id);
    if (old && radioMode() && prev && old.xfFrom !== prev.id && !BAKE.jobs.has(t.id)) { URL.revokeObjectURL(old.url); BAKE.ready.delete(t.id); }   // préparé avec un autre titre avant : on refait le fondu
    if (!bakeWanted() || !(MOM.on || radioMode()) || !t || BAKE.ready.has(t.id) || !t.audio_url || ["soundcloud", "youtube"].includes(t.source)) return Promise.resolve();
    if (BAKE.jobs.has(t.id)) return BAKE.jobs.get(t.id);
    if (BAKE.jobs.size) return Promise.resolve();                         // un seul calcul à la fois
    const cn = navigator.connection; if (cn && (cn.saveData || /(^|-)2g/.test(cn.effectiveType || ""))) return Promise.resolve();
    const job = (async () => {
      const url = playable(t.audio_url), OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (!OAC) return;
      const raw0 = await fetchRaw(url); if (!raw0) return;
      store.set("bakeBusy", Date.now());                                    // si iOS ferme la page pendant le calcul, on le saura au retour
      let dec = await new Promise((ok, ko) => { const pr = new OAC(2, BAKE_SR, BAKE_SR).decodeAudioData(raw0.slice(0), ok, ko); if (pr && pr.catch) pr.catch(ko); });
      const SR = dec.sampleRate, dur = dec.duration;
      let ms = MOM.cache[t.id]; if (!Array.isArray(ms)) { ms = computeMoments(dec); MOM.cache[t.id] = ms; store.set("mom", MOM.cache); }
      const radio = radioMode();
      // fin du titre gardée pour le fondu enchaîné vers le titre qui suivra
      BAKE.tails[t.id] = [0, 1].map(ch => dec.getChannelData(ch).slice(Math.max(0, dec.length - XF * SR)));
      const tk = Object.keys(BAKE.tails); if (tk.length > 3) delete BAKE.tails[tk[0]];
      // Radio : signature à la transition (sur le fondu enchaîné) et sur le moment chaud (envolée, pont)
      let sigs = [], sb = null;
      if (radio && voiceOn) { sb = await sigBuffer(); if (sb) { sigs.push(.25); const hot = sigTime(ms, dur); if (hot != null && hot > sb.duration + 8) sigs.push(hot); } }
      const sigAt = sigs.length ? sigs[0] : null;
      if (!MOM.on) ms = [];                                               // Moments 3D coupés : seulement la radio
      // fondu enchaîné : la fin du titre précédent (gardée, ou décodée à part puis libérée)
      let tail = null;
      if (radio && prev && prev.id !== t.id) {
        tail = BAKE.tails[prev.id];
        if (!tail && prev.audio_url) { try { const pr0 = await fetchRaw(playable(prev.audio_url)); if (pr0) { const pd = await new Promise((ok, ko) => { const q = new OAC(2, BAKE_SR, BAKE_SR).decodeAudioData(pr0.slice(0), ok, ko); if (q && q.catch) q.catch(ko); });
          tail = [0, 1].map(ch => pd.getChannelData(ch).slice(Math.max(0, pd.length - XF * SR))); } } catch { tail = null; } }
      }
      if (!ms.length && !sigs.length && !tail) { store.set("bakeBusy", 0); return; }
      // passages à recalculer, fusionnés s'ils se chevauchent
      let segs = ms.map(([a, b]) => [Math.max(0, a - .2), Math.min(dur, b)]);
      for (const at of sigs) segs.push([Math.max(0, at - .6), Math.min(dur, at + sb.duration + .3)]);
      segs.sort((x, y) => x[0] - y[0]); segs = segs.reduce((acc, g) => { const l = acc[acc.length - 1]; if (l && g[0] <= l[1]) l[1] = Math.max(l[1], g[1]); else acc.push(g.slice()); return acc; }, []);
      // le titre d'origine en WAV 16 bits, puis on remplace les passages recalculés
      const n = dec.length, buf = new ArrayBuffer(44 + n * 4), dv = new DataView(buf), pcm = new Int16Array(buf, 44, n * 2);
      const W = (o, str) => { for (let i = 0; i < str.length; i++) dv.setUint8(o + i, str.charCodeAt(i)); };
      W(0, "RIFF"); dv.setUint32(4, 36 + n * 4, true); W(8, "WAVE"); W(12, "fmt "); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 2, true);
      dv.setUint32(24, SR, true); dv.setUint32(28, SR * 4, true); dv.setUint16(32, 4, true); dv.setUint16(34, 16, true); W(36, "data"); dv.setUint32(40, n * 4, true);
      const put = (L, R, at) => { for (let i = 0, o = at * 2; i < L.length && at + i < n; i++, o += 2) { const l = L[i], r = R[i]; pcm[o] = l >= 1 ? 32767 : l <= -1 ? -32768 : l * 32767; pcm[o + 1] = r >= 1 ? 32767 : r <= -1 ? -32768 : r * 32767; } };
      put(dec.getChannelData(0), dec.getChannelData(1), 0);
      const bpm = (anaCache[t.id] && anaCache[t.id].bpm) || 100;
      for (const [s0, s1] of segs) {
        const c = new OAC(2, Math.max(1, Math.ceil((s1 - s0) * SR)), SR), src = c.createBufferSource(); src.buffer = dec;
        const input = c.createGain(), dry = c.createGain(), wet = c.createGain(), duck = c.createGain(), lim = c.createDynamicsCompressor();
        lim.threshold.value = -1.5; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = .002; lim.release.value = .1;
        src.connect(input); input.connect(dry); dry.connect(duck); wet.connect(duck); duck.connect(lim); lim.connect(c.destination);
        const G = orbGraph(c, input, wet, .85, .2);
        dry.gain.setValueAtTime(1, 0); wet.gain.setValueAtTime(0, 0);
        for (const [a, b, k] of ms) {
          if (b <= s0 || a >= s1) continue;
          const cf = MOM_CFG[k] || MOM_CFG.outro, C = { pos: ORB_PRESETS.voyage.p, motion: cf.motion, beats: cf.beats, mute: [0, 0, 0, 0], inten: .85, room: .2, phOff: -2 * Math.PI * (a * bpm / 60) / cf.beats, frozen: null };
          for (let T = Math.max(a, s0 + .01); T <= Math.min(b, s1); T += .05) {
            const w = Math.max(0, Math.min(1, (T - a) / 2.5, (b - T) / 2.5)), r = T - s0;
            orbDrive(G.nodes, G.send, orbWorldAt(C, T, bpm).pts, C, (prm, v) => prm.linearRampToValueAtTime(v, r));
            wet.gain.linearRampToValueAtTime(Math.sin(w * Math.PI / 2), r); dry.gain.linearRampToValueAtTime(Math.cos(w * Math.PI / 2), r);
          }
        }
        for (const at of sigs) if (at >= s0 && at < s1) {              // Radio DOZE : signature gravée, musique baissée
          const ss = c.createBufferSource(), r = at - s0; ss.buffer = sb; ss.connect(lim); ss.start(r);
          duck.gain.setValueAtTime(1, Math.max(0, r - .3)); duck.gain.linearRampToValueAtTime(.32, r); duck.gain.setValueAtTime(.32, r + sb.duration - 2.4); duck.gain.linearRampToValueAtTime(1, r + sb.duration - .4);
        }
        src.start(0, s0, s1 - s0);
        const out = await c.startRendering();
        put(out.getChannelData(0), out.getChannelData(1), Math.floor(s0 * SR));
      }
      // fondu enchaîné : la fin du titre précédent s'efface pendant que celui-ci monte (puissance constante),
      // baissée elle aussi pendant la signature de transition
      if (tail) {
        const nX = Math.min(tail[0].length, n), off = tail[0].length - nX, sd = sb ? sb.duration : 0;
        for (let i = 0; i < nX; i++) {
          const x = i / nX, gIn = Math.sin(x * Math.PI / 2), gOut = Math.cos(x * Math.PI / 2), tt = i / SR;
          const dk = sigAt == null || tt < sigAt - .3 || tt > sigAt + sd - .4 ? 1 : tt < sigAt + sd - 2.4 ? .32 : .32 + .68 * (tt - (sigAt + sd - 2.4)) / 2, o = i * 2;
          for (let ch = 0; ch < 2; ch++) { const v = pcm[o + ch] / 32767 * gIn + tail[ch][off + i] * gOut * dk; pcm[o + ch] = v >= 1 ? 32767 : v <= -1 ? -32768 : v * 32767; }
        }
      }
      dec = null;
      BAKE.ready.set(t.id, { url: URL.createObjectURL(new Blob([buf], { type: "audio/wav" })), moments: ms, sig: sigAt, sigs, xfFrom: tail && prev ? prev.id : null }); BAKE.status[t.id] = "ok";
      store.set("bakeBusy", 0);
      if (current() !== t && !BAKE.told) { BAKE.told = true; toast("🌀 Le titre suivant démarrera en 3D, même écran verrouillé"); }
      const keep = new Set([current() && current().id, t.id, ...S.order.slice(S.pos + 1, S.pos + 3).map(i => S.queue[i] && S.queue[i].id)]);
      for (const [id, x] of BAKE.ready) if (!keep.has(id)) { URL.revokeObjectURL(x.url); BAKE.ready.delete(id); }
    })().catch(e => { store.set("bakeBusy", 0); console.warn("3D pré-calculée", e); BAKE.status[t.id] = "err"; }).finally(() => { BAKE.jobs.delete(t.id); if (BAKE.status[t.id] === "prep") BAKE.status[t.id] = "none"; orbPaint(); });
    BAKE.status[t.id] = "prep"; orbPaint();
    BAKE.jobs.set(t.id, job); return job;
  }
  audio.addEventListener("play", () => { const t = current(); if (t && MOM.on) later(t, () => ensureMoments(t), 2500); momPill(); });
  audio.addEventListener("pause", momPill);
  // Commandes de la page Orbite
  document.addEventListener("change", e => {
    const el = e.target;
    if (el.matches("[data-orb-power]")) orbSet(el.checked);
    else if (el.matches("[data-mom-power]")) momSet(el.checked);
    else if (el.matches("[data-orb-beats]")) { ORB.beats = +el.value; orbSave(); orbPaint(); }
  });
  document.addEventListener("input", e => {
    const el = e.target;
    if (el.matches("[data-orb-inten]")) { ORB.inten = el.value / 100; orbSave(); orbApply(); }
    else if (el.matches("[data-orb-room]")) { ORB.room = el.value / 100; orbSave(); orbApply(); }
  });
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-orb-preset],[data-orb-motion],[data-orb-mute],[data-orb-gyro],[data-orb-share],[data-orb-play],[data-orb-pick],[data-orb-go],[data-orb-ears],[data-orb-spin],[data-orb-stop]"); if (!b) return;
    if (b.dataset.orbPreset) orbPreset(b.dataset.orbPreset);
    else if (b.dataset.orbMotion) { ORB.motion = b.dataset.orbMotion; ORB.phOff = 0; if (ORB.motion !== "aucun") ORB.lastMotion = ORB.motion; ORB.preset = "perso"; ORB.trail = [[], [], [], []]; orbSave(); if (!ORB.on) orbSet(true); else orbPaint(); }
    else if (b.dataset.orbMute != null) { const i = +b.dataset.orbMute; ORB.mute[i] ^= 1; ORB.preset = "perso"; orbSave(); if (!ORB.on) orbSet(true); else { orbApply(); orbPaint(); } }
    else if (b.hasAttribute("data-orb-gyro")) orbGyroToggle();
    else if (b.hasAttribute("data-orb-ears")) orbEarTest();
    else if (b.hasAttribute("data-orb-spin")) orbSpin();
    else if (b.hasAttribute("data-orb-stop")) { orbSet(false); toast(MOM.on ? "Orbite arrêté. Les Moments 3D restent actifs (réglage juste en dessous)." : "Orbite arrêté : tu entends le mixage d'origine"); }
    else if (b.hasAttribute("data-orb-share")) orbShare();
    else if (b.hasAttribute("data-orb-play")) { if (audio.paused) { audio.play().catch(() => {}); if (FX.ctx) FX.ctx.resume().catch(() => {}); } else audio.pause(); }
    else if (b.hasAttribute("data-orb-pick") || b.hasAttribute("data-orb-go")) {
      // tout se fait dans le même geste : iPhone n'autorise le son qu'à l'intérieur d'un appui
      if (!current() || !orbOk()) {
        const list = S.all.filter(t => corsOk(playable(t.audio_url || "")) && !["soundcloud", "youtube"].includes(t.source));
        if (!list.length) return toast("Aucun titre compatible pour l'instant");
        startQueue(shuffled(list), 0, true, ["Orbite", "Voyage 3D"]);
      } else if (audio.paused) audio.play().catch(() => {});
      if (ORB.motion === "aucun" && b.hasAttribute("data-orb-go")) { ORB.motion = "cercle"; orbSave(); }
      orbSet(true);
    }
  });
  audio.addEventListener("play", () => { if ($("orb-panel")) orbPaint(); if (ORB.on && FX.ctx) FX.ctx.resume().catch(() => {}); });
  audio.addEventListener("pause", () => { if ($("orb-panel")) orbPaint(); });
  audio.addEventListener("loadedmetadata", () => {
    if ($("orb-panel")) orbPaint();
    if (ORB.on && !orbOk()) { orbSet(false); toast("Orbite en pause : ce titre est lu par SoundCloud ou YouTube"); }
    const t = current(); if (ORB.on && t && !orbBpm()) later(t, () => ensureAnalysis(t), 3000);
  });

  // ----- Style de la chanson : artiste > titre > analyse IA du son -----
  const anaCache = store.get("ana", {});               // { idTitre: analyse } gardée sur l'appareil
  const titleTags = t => ((t.title || "").match(/[([][^)\]]+[)\]]/g) || []).join(" ");     // « (Naija Vibes Remix) », « (Drill Rumba) »
  const lyricCues = l => ((l || "").match(/\[[^\]\n]{3,120}\]/g) || []).join(" ");          // « [140 BPM - Heavy Sliding 808] »
  function styleOf(t) {
    if (!t) return null;
    const a = anaCache[t.id];
    let k = textStyle(t.genre); if (k) return { key: k, src: "artiste" };
    k = textStyle(titleTags(t)); if (k) return { key: k, src: "titre" };
    if (a && a.txt && PRESETS[a.txt]) return { key: a.txt, src: "suno" };
    if (a && a.fam && a.conf >= .3) return { key: a.fam, src: "ia", conf: a.conf };
    k = textStyle(t.title); if (k) return { key: k, src: "titre" };
    return null;
  }
  function autoGains(t = current()) {
    const st = styleOf(t), base = PRESETS[st ? st.key : "plat"][1], a = t && anaCache[t.id];
    const corr = FX.tonal && a && a.corr ? a.corr : ZERO();
    return base.map((v, i) => Math.max(-12, Math.min(12, Math.round((v + (corr[i] || 0)) * 2) / 2)));
  }
  function currentGains(t = current()) {
    if (FX.preset === "auto") return autoGains(t);
    if (FX.preset === "perso") return FX.custom;
    if (FX.preset.startsWith("mine:")) { const m = FX.mine[+FX.preset.slice(5)]; return m ? m.g : ZERO(); }
    return (PRESETS[FX.preset] || PRESETS.plat)[1];
  }

  // Réponse en fréquence calculée (pour la courbe affichée et la réserve anti-saturation)
  const RESP_F = new Float32Array(160).map((_, i) => 20 * Math.pow(1000, i / 159));
  let respNodes = null;
  function responseDb(g, k) {
    try {
      if (!respNodes) {
        const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext; const c = new OAC(1, 128, 44100);
        respNodes = [...BANDS.map(([f, type]) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = type === "peaking" ? 1.2 : .7; return b; }),
          ...[["lowshelf", 85, .7], ["peaking", 3200, .9], ["highshelf", 10000, .7]].map(([type, f, q]) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; })];
      }
      const gains = [...g, k.bass, k.clar * .6, k.clar * .8], out = new Float32Array(RESP_F.length).fill(0);
      const mag = new Float32Array(RESP_F.length), ph = new Float32Array(RESP_F.length);
      respNodes.forEach((b, i) => { if (!gains[i]) return; b.gain.value = gains[i]; b.getFrequencyResponse(RESP_F, mag, ph); for (let j = 0; j < mag.length; j++) out[j] += 20 * Math.log10(mag[j] || 1e-6); });
      return out;
    } catch { return new Float32Array(RESP_F.length); }
  }
  function effState() {
    if (FX.bypass || !FX.enabled) return { g: ZERO(), k: { bass: 0, clar: 0, width: 0, level: false } };
    return { g: currentGains(), k: FX.k };
  }
  function applyEq() {
    if (!FX.ctx || !FX.knobs) return;
    const { g, k } = effState(), now = FX.ctx.currentTime, K = FX.knobs, set = (p, v) => p.setTargetAtTime(v, now, .05);
    FX.filters.forEach((f, i) => set(f.gain, g[i]));
    set(K.bass.gain, k.bass); set(K.pres.gain, k.clar * .6); set(K.air.gain, k.clar * .8);
    const boost = Math.max(0, ...responseDb(g, k));
    set(K.pre.gain, Math.pow(10, -boost * .8 / 20));      // réserve automatique : on baisse l'entrée d'autant qu'on amplifie
    const w = 1 + (k.width / 100) * .8, a = (1 + w) / 2, b = (1 - w) / 2;
    set(K.ll.gain, a); set(K.rr.gain, a); set(K.rl.gain, b); set(K.lr.gain, b);
    // Confort casque : direct atténué dans les graves puis rendu dans les aigus (étagère), canal opposé filtré ajouté.
    // Coupé pendant Orbite, qui a déjà son propre moteur binaural.
    const xp = !ORB.on && XFEED[k.xfeed | 0];
    ["L", "R"].forEach(ch => { const n = K.xf[ch];
      set(n.dg.gain, xp ? Math.pow(10, xp.hi / 20) : 1); set(n.cg.gain, xp ? Math.pow(10, xp.lo / 20) : 0); set(n.dh.gain, xp ? -xp.hi : 0); });
    // Volume nivelé : titre mesuré (ITU-R BS.1770) → un seul gain fixe vers −14 LUFS, sans écraser les nuances ;
    // tant que la mesure n'est pas prête, nivellement dynamique (compresseur doux) comme avant.
    const L = k.level && loudOf(current());
    if (L) { K.level.threshold.value = 0; K.level.ratio.value = 1; set(K.makeup.gain, Math.pow(10, L.gain / 20)); }
    else if (k.level) { K.level.threshold.value = -28; K.level.ratio.value = 3; K.level.knee.value = 12; K.level.attack.value = .01; K.level.release.value = .3; set(K.makeup.gain, Math.pow(10, 6 / 20)); }
    else { K.level.threshold.value = 0; K.level.ratio.value = 1; set(K.makeup.gain, 1); }
  }
  function applyAutoEq(t) { applyEq(); if (FX.enabled && FX.preset === "auto") later(t, () => ensureAnalysis(t), anaCache[t && t.id] ? 0 : 8000);
    if (FX.enabled && FX.k.level) later(t, () => ensureLoudness(t), loud[t && t.id] ? 0 : 3000); }

  // ----- Sonie intégrée selon ITU-R BS.1770-5 / EBU R 128 -----
  // Pondération K (étagère haute +4 dB vers 1,7 kHz puis passe-haut ~38 Hz), blocs de 400 ms tous les 100 ms,
  // porte absolue −70 LUFS puis porte relative −10 LU. Calcul sur le décodage mono 16 kHz déjà utilisé par l'IA :
  // +3,01 dB pour retrouver la sonie stéréo d'un mixage centré (L = R).
  const loud = store.get("loud", {});                 // { idTitre: [LUFS, crête dBFS] }
  const loudPending = new Set();
  function kBiquads(fs) {
    let K = Math.tan(Math.PI * 1681.974450955533 / fs), Q = .7071752369554196, Vh = Math.pow(10, 3.999843853973347 / 20), Vb = Math.pow(Vh, .4996667741545416), a0 = 1 + K / Q + K * K;
    const sh = [(Vh + Vb * K / Q + K * K) / a0, 2 * (K * K - Vh) / a0, (Vh - Vb * K / Q + K * K) / a0, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0];
    K = Math.tan(Math.PI * 38.13547087602444 / fs); Q = .5003270373238773; a0 = 1 + K / Q + K * K;
    return [sh, [1, -2, 1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0]];
  }
  function measureLoudness(ab) {
    const fs = ab.sampleRate, x = ab.getChannelData(0), n = x.length; if (n < fs * 3) return null;
    const y = new Float32Array(n); let pk = 0;
    for (let i = 0; i < n; i++) { const v = Math.abs(x[i]); if (v > pk) pk = v; }
    let src = x;
    for (const [b0, b1, b2, a1, a2] of kBiquads(fs)) {
      let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
      for (let i = 0; i < n; i++) { const v = src[i], o = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = o; y[i] = o; }
      src = y;
    }
    const hop = Math.round(fs * .1), blk = hop * 4, sq = [];
    let acc = 0; const pre = new Float64Array(Math.floor(n / hop) + 1);
    for (let i = 0, h = 0; i < n; i++) { acc += y[i] * y[i]; if ((i + 1) % hop === 0) pre[++h] = acc; }
    for (let h = 4; h < pre.length; h++) sq.push((pre[h] - pre[h - 4]) / blk);
    const lk = z => -.691 + 10 * Math.log10(z);
    const g1 = sq.filter(z => z > 0 && lk(z) > -70); if (!g1.length) return null;
    const rel = lk(g1.reduce((a, b) => a + b, 0) / g1.length) - 10;
    const g2 = g1.filter(z => lk(z) > rel); if (!g2.length) return null;
    return [Math.round((lk(g2.reduce((a, b) => a + b, 0) / g2.length) + 3.01) * 10) / 10, Math.round(20 * Math.log10(pk || 1e-6) * 10) / 10];
  }
  async function ensureLoudness(t) {
    if (!t || loud[t.id] || loudPending.has(t.id) || !t.audio_url || ["soundcloud", "youtube"].includes(t.source)) return;
    loudPending.add(t.id);
    try {
      const ab = await decodeTrack(playable(t.audio_url)), m = ab && measureLoudness(ab);
      if (m) { loud[t.id] = m; const ks = Object.keys(loud); if (ks.length > 400) delete loud[ks[0]]; store.set("loud", loud); }
    } catch (e) { console.warn("sonie", e); }
    loudPending.delete(t.id);
    if (current() && current().id === t.id) { applyEq(); paintAi(); }
  }
  // Gain vers la cible choisie (−14 LUFS par défaut) : on baisse sans limite raisonnable (−12 dB), on ne remonte que tant que la crête reste sous −1 dBFS (+6 dB max).
  const sdb = v => (v < 0 ? "−" : v > 0 ? "+" : "") + String(Math.abs(v)).replace(".", ",");
  // Niveau choisi (6.19.14) : Calme −19, Normal −14, Fort −11 LUFS, comme les trois réglages de Spotify.
  const LOUD_T = [["Calme", -19], ["Normal", -14], ["Fort", -11]];
  let loudT = (v => LOUD_T.some(x => x[1] === v) ? v : -14)(store.get("loudt", -14));
  const lufsTxt = v => "−" + Math.abs(v);
  function loudOf(t) {
    const m = t && loud[t.id]; if (!m) return null;
    const want = loudT - m[0], gain = Math.max(-12, Math.min(want, 6, -1 - m[1]));
    return { lufs: m[0], peak: m[1], gain: Math.round(gain * 10) / 10 };
  }
  // Lance un calcul lourd seulement quand la chanson joue déjà depuis un moment, et si elle est toujours en cours
  function later(t, fn, ms) { if (!t) return; setTimeout(() => { const c = current(); if (c && c.id === t.id) (window.requestIdleCallback || setTimeout)(() => fn()); }, ms); }
  function setOutVolume(v) { if (FX.gain) FX.gain.gain.setTargetAtTime(Math.max(0, v), FX.ctx.currentTime, .1); else audio.volume = Math.max(0, Math.min(1, v * (+$("vol").value))); }

  // ----- Analyse IA du son : tempo, énergie par octave, dynamique, attaques → style + correction tonale -----
  // Un seul téléchargement complet par titre, partagé entre l'analyse, les Moments 3D et la 3D pré-calculée
  const rawJobs = new Map();
  function fetchRaw(url) {
    if (rawJobs.has(url)) return rawJobs.get(url);
    const job = (async () => {
      let res = null; try { res = await (await caches.open(OFF_CACHE)).match(url); } catch {}
      if (!res) res = await fetch(url, { mode: "cors" });
      return res && res.ok ? await res.arrayBuffer() : null;
    })().catch(() => null);
    rawJobs.set(url, job); setTimeout(() => rawJobs.delete(url), 90000);
    return job;
  }
  const decodeJobs = new Map();
  function decodeTrack(url) {
    if (decodeJobs.has(url)) return decodeJobs.get(url);
    const job = (async () => {
      const c = navigator.connection; if (c && (c.saveData || /(^|-)2g|3g/.test(c.effectiveType || ""))) return null;   // économise les données mobiles lentes
      const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (!OAC) return null;
      const raw = await fetchRaw(url); if (!raw || raw.byteLength > 18e6) return null;
      const buf = raw.slice(0);                          // decodeAudioData consomme le tampon : on garde l'original pour les autres
      const ctx = new OAC(1, 16000, 16000);              // décodage mono à 16 kHz : léger en mémoire
      return await new Promise((ok, ko) => { const p = ctx.decodeAudioData(buf, ok, ko); if (p && p.catch) p.catch(ko); });
    })().catch(e => { console.warn("décodage", e); return null; });
    decodeJobs.set(url, job); setTimeout(() => decodeJobs.delete(url), 60000);
    return job;
  }
  function fft(re, im) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
    for (let len = 2; len <= n; len <<= 1) {
      const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
      for (let i = 0; i < n; i += len) {
        let cr = 1, ci = 0;
        for (let j = 0; j < len / 2; j++) {
          const a = i + j, b = a + len / 2, tr = re[b] * cr - im[b] * ci, ti = re[b] * ci + im[b] * cr;
          re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
          const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr;
        }
      }
    }
  }
  const OCT = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000];
  const TONAL_REF = [-1.8, 5.2, 2.5, 1.5, 2.3, 0.4, -4.2, -6.8, -11.9];   // équilibre moyen d'un mixage (dB par octave, relatif aux médiums), mesuré sur le catalogue DOZE
  function analyzeBuffer(ab) {
    const sr = ab.sampleRate, d = ab.getChannelData(0), N = 1024, H = 256, fr = sr / H, half = N / 2, binHz = sr / N;
    let st = 0, len = d.length;
    if (len > sr * 50) { st = Math.floor(len * .3); len = Math.min(Math.floor(sr * 32), d.length - st); }   // 32 s au cœur du morceau
    const frames = Math.floor((len - N) / H); if (frames < 300) return null;
    const win = new Float32Array(N).map((_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / (N - 1)));
    const bandOf = new Int8Array(half + 1).fill(-1), nBins = new Float64Array(OCT.length);
    for (let k = 1; k <= half; k++) { const f = k * binHz; OCT.forEach((c, i) => { if (f >= c / Math.SQRT2 && f < c * Math.SQRT2) { bandOf[k] = i; nBins[i]++; } }); }
    const bp = new Float64Array(OCT.length), prev = new Float32Array(half + 1), re = new Float32Array(N), im = new Float32Array(N);
    const flux = new Float32Array(frames), lowF = new Float32Array(frames), hiF = new Float32Array(frames), rmsDb = new Float32Array(frames);
    let cenNum = 0, cenDen = 0;
    for (let f = 0; f < frames; f++) {
      const o = st + f * H; let e = 0;
      for (let i = 0; i < N; i++) { const s = d[o + i]; re[i] = s * win[i]; im[i] = 0; e += s * s; }
      rmsDb[f] = 10 * Math.log10(e / N + 1e-10);
      fft(re, im);
      let fl = 0, lo = 0, hi = 0;
      for (let k = 1; k <= half; k++) {
        const m2 = re[k] * re[k] + im[k] * im[k], b = bandOf[k];
        if (b >= 0) bp[b] += m2;
        const lm = Math.log(1 + 1000 * Math.sqrt(m2)), df = lm - prev[k]; prev[k] = lm;
        if (df > 0) { fl += df; if (k * binHz < 180) lo += df; else if (k * binHz > 3500) hi += df; }
        const m = Math.sqrt(m2); cenNum += k * binHz * m; cenDen += m;
      }
      flux[f] = fl; lowF[f] = lo; hiF[f] = hi;
    }
    // Courbe d'attaques → tempo par autocorrélation (préférence douce autour de 115 BPM)
    const env = new Float32Array(frames), W = Math.round(fr);
    for (let i = 0; i < frames; i++) { let s = 0, n = 0; for (let j = Math.max(0, i - W); j < Math.min(frames, i + W); j++) { s += flux[j]; n++; } env[i] = Math.max(0, flux[i] - s / n); }
    let ac0 = 0; for (let i = 0; i < frames; i++) ac0 += env[i] * env[i];
    const lagMin = Math.floor(fr * 60 / 185), lagMax = Math.ceil(fr * 60 / 62), ac = new Float32Array(lagMax + 2);
    for (let L = lagMin - 1; L <= lagMax + 1; L++) { let s = 0; for (let i = 0; i + L < frames; i++) s += env[i] * env[i + L]; ac[L] = s / (frames - L); }
    let best = lagMin, bestS = -1;
    for (let L = lagMin; L <= lagMax; L++) { const bpm = 60 * fr / L, w = Math.exp(-.5 * Math.pow(Math.log2(bpm / 115) / 1.1, 2)), s = ac[L] * w; if (s > bestS) { bestS = s; best = L; } }
    const y0 = ac[best - 1], y1 = ac[best], y2 = ac[best + 1], den = y0 - 2 * y1 + y2, off = den ? .5 * (y0 - y2) / den : 0;
    const bpm = Math.round(60 * fr / (best + Math.max(-.5, Math.min(.5, off))));
    const pc = ac0 ? Math.min(1, ac[best] / (ac0 / frames)) : 0;
    const mean = a => a.reduce((s, v) => s + v, 0) / a.length;
    const peaksPerSec = a => { const m = mean(a), sd = Math.sqrt(mean(a.map(v => (v - m) ** 2))); let n = 0; for (let i = 1; i < a.length - 1; i++) if (a[i] > m + sd && a[i] >= a[i - 1] && a[i] > a[i + 1]) n++; return n / (a.length / fr); };
    // Énergie par octave, ramenée à la largeur complète de l'octave (les octaves extrêmes sont partiellement mesurées)
    const B = Array.from(bp, (v, i) => 10 * Math.log10(v / frames / Math.max(1, nBins[i]) * (OCT[i] * (Math.SQRT2 - Math.SQRT1_2) / binHz) + 1e-12));
    const loud = Array.from(rmsDb).filter(v => v > -60), lm = mean(loud), dyn = Math.sqrt(mean(loud.map(v => (v - lm) ** 2)));
    const mids = (B[4] + B[5] + B[6]) / 3;
    const F = { bpm, pc: +pc.toFixed(2), lowR: +(((B[0] + B[1] + B[2]) / 3) - mids).toFixed(1), subR: +(((B[0] + B[1]) / 2) - mids).toFixed(1),
      hiR: +(((B[7] + B[8]) / 2) - mids).toFixed(1), dyn: +dyn.toFixed(1), cent: Math.round(cenNum / (cenDen || 1)),
      kick: +peaksPerSec(Array.from(lowF)).toFixed(2), hat: +peaksPerSec(Array.from(hiF)).toFixed(2) };
    // Correction tonale : écart entre l'équilibre du morceau et une référence moyenne de mixage, adouci (±3 dB max)
    const anchor = (B[3] + B[4] + B[5] + B[6]) / 4, rel = B.map(v => +(v - anchor).toFixed(1));
    const corr = rel.map((v, i) => Math.max(-3, Math.min(3, Math.round((TONAL_REF[i] - v) * .5 * 2) / 2)));
    corr.push(Math.round(corr[8] * .5 * 2) / 2);   // 16 kHz : au-delà de l'analyse, on suit 8 kHz à moitié
    F.rel = rel;
    const { fam, conf } = classify(F);
    return { v: 1, fam, conf, bpm, corr, f: F };
  }
  // Style estimé à partir des mesures (règles de musicologie : tempo, poids des basses, attaques, dynamique, brillance)
  function classify(F) {
    const G = (x, mu, sd) => Math.exp(-.5 * ((x - mu) / sd) ** 2), f = (x, mu, sd) => .5 + G(x, mu, sd);
    const tempo = (...mus) => .4 + Math.max(...mus.map(([mu, sd]) => Math.max(G(F.bpm, mu, sd), .7 * G(F.bpm * 2, mu, sd), .7 * G(F.bpm / 2, mu, sd))));
    const sc = {
      rap: tempo([140, 7], [88, 6]) * f(F.subR, 7, 5) * f(F.dyn, 4.5, 2),
      electro: tempo([124, 5], [174, 6]) * f(F.subR, 7, 5) * f(F.pc, .55, .2),
      afro: tempo([106, 7]) * f(F.lowR, 3, 4) * f(F.pc, .38, .12),
      coupe: tempo([128, 4]) * f(F.lowR, 5, 4) * f(F.pc, .45, .15),
      rumba: tempo([120, 8]) * f(F.lowR, 1, 4) * f(F.hiR, -10, 3),
      gospel: .85 * tempo([72, 10], [98, 8]) * f(F.lowR, 0, 4) * f(F.pc, .2, .1),
      rnb: .85 * tempo([70, 8], [94, 6]) * f(F.subR, 5, 4) * f(F.pc, .25, .12),
      reggae: tempo([90, 6]) * f(F.lowR, 6, 4) * f(F.hiR, -13, 3),
      pop: .9 * tempo([112, 12]) * f(F.lowR, 2, 4) * f(F.hiR, -8, 3),
      rock: tempo([125, 25]) * f(F.lowR, -3, 3) * f(F.cent, 2400, 500),
      jazz: .8 * 1.1 * f(F.pc, .12, .08) * f(F.dyn, 7, 2.5) * f(F.lowR, -2, 4),
      classique: .8 * 1.1 * f(F.pc, .06, .06) * f(F.dyn, 10, 3) * f(F.lowR, -6, 4)
    };
    const keys = Object.keys(sc), ex = keys.map(k => Math.exp(sc[k] * 4)), tot = ex.reduce((a, b) => a + b, 0);
    const i = ex.indexOf(Math.max(...ex));
    return { fam: keys[i], conf: +(ex[i] / tot).toFixed(2) };
  }
  const anaPending = new Set();
  async function ensureAnalysis(t) {
    if (!t || anaCache[t.id] || anaPending.has(t.id) || !t.audio_url || ["soundcloud", "youtube"].includes(t.source)) return;
    anaPending.add(t.id); paintAi();
    try {
      let a = null, lyr = t.lyrics || "";
      if (sb && !S.noAnaCol) { const r = await sb.from("tracks").select("analysis,lyrics").eq("id", t.id).maybeSingle(); if (r.error) S.noAnaCol = true; else if (r.data) { a = r.data.analysis; lyr = lyr || r.data.lyrics || ""; } }
      if (sb && S.noAnaCol && !lyr) { const r = await sb.from("tracks").select("lyrics").eq("id", t.id).maybeSingle(); lyr = (r.data && r.data.lyrics) || ""; }
      if (!a || a.v !== 1) {
        // Indices écrits : étiquettes de style Suno et indications de production entre crochets dans les paroles
        let txt = textStyle(lyricCues(lyr));
        if (!txt && t.source === "suno" && t.suno_id) { const j = await relay("song", t.suno_id); const sg = j && j.songs && j.songs[0]; if (sg) txt = textStyle(sg.tags) || textStyle(lyricCues(sg.lyrics)); }
        const ab = await decodeTrack(playable(t.audio_url));
        a = ab && analyzeBuffer(ab);
        if (a) { if (txt) a.txt = txt; if (sb && !S.noAnaCol) sb.rpc("set_track_analysis", { p_id: t.id, p_analysis: a }).then(() => {}, () => {}); }
        else if (txt) a = { v: 0, txt, corr: ZERO() };
      }
      if (a && a.v === 1) { anaCache[t.id] = a; const ks = Object.keys(anaCache); if (ks.length > 300) delete anaCache[ks[0]]; store.set("ana", anaCache); }
      else anaCache[t.id] = a || { v: 0 };
    } catch (e) { console.warn("analyse", e); }
    anaPending.delete(t.id);
    if (current() && current().id === t.id) { applyEq(); paintAi(); }
  }
  function aiText(t) {
    if (!t) return "Lance un titre pour que l'IA l'analyse.";
    const st = styleOf(t), a = anaCache[t.id], name = st ? PRESETS[st.key][0] : null;
    const how = !st ? "" : st.src === "artiste" ? "indiqué par l'artiste" : st.src === "titre" ? "repéré dans le titre" : st.src === "suno" ? "lu dans la fiche de création" : `détecté à l'écoute · confiance ${Math.round(st.conf * 100)} %`;
    let s = st ? `Style : <b>${name}</b> <small>(${how})</small>` : (a && a.v === 1 ? "Style incertain : réglage équilibré" : "");
    if (anaPending.has(t.id)) s += `${s ? "<br>" : ""}<span class="ai-busy">Analyse du son en cours…</span>`;
    else if (a && a.v === 1) {
      const tips = a.corr.map((v, i) => [v, BANDS[i]]).filter(([v]) => Math.abs(v) >= 1.5).slice(0, 3).map(([v, b]) => `${b[2]} ${v > 0 ? "+" : "−"}${Math.abs(v)}`).join(", ");
      s += `${s ? "<br>" : ""}~${a.bpm} BPM · correction tonale ${FX.tonal ? (tips ? `<b>${tips} dB</b>` : "<b>aucune nécessaire</b>") : "désactivée"}`;
    } else if (a && a.v === 0) s += `${s ? "<br>" : ""}Analyse impossible pour ce titre (lecteur externe ou fichier protégé).`;
    else if (!["soundcloud", "youtube"].includes(t.source)) s += `${s ? "<br>" : ""}<button class="link" type="button" data-analyze>Analyser ce titre</button>`;
    const L = FX.k.level && loudOf(t);
    if (L) s += `${s ? "<br>" : ""}Volume nivelé : ${sdb(L.lufs).replace("+", "")} LUFS mesurés → <b>${sdb(L.gain)} dB</b> (cible ${lufsTxt(loudT)} LUFS)`;
    return s;
  }
  function paintAi() { const el = $("eq-ai-txt"); if (el) el.innerHTML = aiText(current()); }

  // ----- Écran de l'égaliseur : courbe interactive + spectre en direct -----
  const fx2x = (f, w) => Math.log(f / 20) / Math.log(1000) * w, DB = 15;
  let eqRaf = 0, eqDrag = -1;
  function drawEqViz() {
    const cv = $("eq-cv"); if (!cv || $("sheet-wrap").hidden) { eqRaf = 0; return; }
    const w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
    if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const x = cv.getContext("2d"); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, w, h);
    const y = db => h / 2 - db / DB * (h / 2 - 10);
    x.strokeStyle = "rgba(244,238,230,.07)"; x.lineWidth = 1; x.fillStyle = "rgba(244,238,230,.35)"; x.font = "10px Inter, sans-serif";
    [50, 100, 200, 500, 1000, 2000, 5000, 10000].forEach(f => { const X = fx2x(f, w); x.beginPath(); x.moveTo(X, 0); x.lineTo(X, h); x.stroke(); x.fillText(f >= 1000 ? f / 1000 + "k" : f, X + 3, h - 4); });
    [-12, -6, 0, 6, 12].forEach(d => { x.strokeStyle = d ? "rgba(244,238,230,.07)" : "rgba(244,238,230,.18)"; x.beginPath(); x.moveTo(0, y(d)); x.lineTo(w, y(d)); x.stroke(); });
    // spectre en direct
    if (FX.spec && !audio.paused) {
      const n = FX.spec.frequencyBinCount, arr = new Uint8Array(n); FX.spec.getByteFrequencyData(arr);
      const ny = FX.ctx.sampleRate / 2, sg = x.createLinearGradient(0, 0, 0, h);
      sg.addColorStop(0, "rgba(218,154,104,.45)"); sg.addColorStop(1, "rgba(63,95,178,.05)");
      x.beginPath(); x.moveTo(0, h);
      for (let X = 0; X <= w; X += 2) { const f = 20 * Math.pow(1000, X / w), k = Math.min(n - 1, Math.round(f / ny * n)); x.lineTo(X, h - arr[k] / 255 * h * .9); }
      x.lineTo(w, h); x.closePath(); x.fillStyle = sg; x.fill();
    }
    // courbe de l'égaliseur
    const { g, k } = FX.enabled ? { g: currentGains(), k: FX.k } : { g: ZERO(), k: { bass: 0, clar: 0 } }, r = responseDb(g, k);
    const cg = x.createLinearGradient(0, 0, w, 0); cg.addColorStop(0, "#B06C3E"); cg.addColorStop(.5, "#F0BE92"); cg.addColorStop(1, "#DA9A68");
    x.beginPath(); r.forEach((v, i) => { const X = fx2x(RESP_F[i], w), Y = y(Math.max(-DB, Math.min(DB, v))); i ? x.lineTo(X, Y) : x.moveTo(X, Y); });
    x.strokeStyle = cg; x.lineWidth = 2.5; x.stroke();
    x.lineTo(w, y(0)); x.lineTo(0, y(0)); x.closePath(); x.fillStyle = "rgba(218,154,104,.10)"; x.fill();
    BANDS.forEach(([f], i) => { const X = fx2x(f, w), Y = y(g[i]); x.beginPath(); x.arc(X, Y, eqDrag === i ? 9 : 6, 0, Math.PI * 2); x.fillStyle = eqDrag === i ? "#F0BE92" : "#12141C"; x.fill(); x.lineWidth = 2; x.strokeStyle = "#DA9A68"; x.stroke(); });
    if (FX.bypass) { x.fillStyle = "rgba(10,12,18,.55)"; x.fillRect(0, 0, w, h); x.fillStyle = "#F4EEE6"; x.font = "600 13px Inter, sans-serif"; x.textAlign = "center"; x.fillText("Son d'origine (A/B)", w / 2, 22); x.textAlign = "start"; }
    eqRaf = requestAnimationFrame(drawEqViz);
  }
  function startEqViz() { if (!eqRaf) eqRaf = requestAnimationFrame(drawEqViz); }
  function toPerso() {
    if (FX.preset === "perso") return;
    FX.custom = currentGains().slice(); FX.preset = "perso"; store.set("eq", "perso");
    document.querySelectorAll("[data-preset]").forEach(c => c.classList.toggle("is-on", c.dataset.preset === "perso"));
  }
  function setBand(i, v) {
    toPerso(); FX.custom[i] = Math.max(-12, Math.min(12, Math.round(v * 2) / 2)); store.set("eqCustom", FX.custom); applyEq();
    const sl = document.querySelector(`[data-band="${i}"]`); if (sl) { sl.value = FX.custom[i]; sl.parentElement.querySelector(".db").textContent = (FX.custom[i] > 0 ? "+" : "") + FX.custom[i] + " dB"; }
  }
  function eqPointer(cv) {
    const pos = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top, r.width, r.height]; };
    const dbAt = (Y, h) => Math.max(-12, Math.min(12, (h / 2 - Y) / (h / 2 - 10) * DB));
    cv.addEventListener("pointerdown", e => {
      if (!FX.enabled) return;
      const [X, , w] = pos(e); let bi = -1, bd = 1e9;
      BANDS.forEach(([f], i) => { const dd = Math.abs(fx2x(f, w) - X); if (dd < bd) { bd = dd; bi = i; } });
      if (bd > 34) return;
      eqDrag = bi; cv.setPointerCapture(e.pointerId); e.preventDefault();
    });
    cv.addEventListener("pointermove", e => { if (eqDrag < 0) return; const [, Y, , h] = pos(e); setBand(eqDrag, dbAt(Y, h)); });
    const end = () => { eqDrag = -1; }; cv.addEventListener("pointerup", end); cv.addEventListener("pointercancel", end);
    cv.addEventListener("dblclick", e => { const [X, , w] = pos(e); BANDS.forEach(([f], i) => { if (Math.abs(fx2x(f, w) - X) < 20) setBand(i, 0); }); });
  }
  function eqSheetHtml(t) {
    const g = FX.enabled ? currentGains() : ZERO(), k = FX.k, on = FX.enabled;
    const chip = (key, name) => `<button class="chip${FX.preset === key ? " is-on" : ""}" type="button" data-preset="${key}">${name}</button>`;
    return `${!on ? `<div class="sheet-note">${isIOS ? "Sur iPhone, l'égaliseur passe par le moteur audio de DOZE : la musique peut s'arrêter quand l'écran se verrouille." : "Les effets audio sont désactivés."}</div>` : ""}
      <div class="eq-top"><label class="set-row eq-power"><span><b>Égaliseur DOZE</b><small>10 bandes · IA · anti-saturation</small></span><input type="checkbox" class="switch" data-set="fx" ${on ? "checked" : ""}></label>
        <button class="chip eq-ab${FX.bypass ? " is-on" : ""}" type="button" data-ab ${on ? "" : "disabled"}>A/B</button></div>
      <div class="eq-viz${on ? "" : " is-off"}"><canvas id="eq-cv" aria-label="Courbe de l'égaliseur : fais glisser les points"></canvas></div>
      <p class="eq-hint">Fais glisser les points de la courbe · double-clic pour remettre à zéro · A/B pour comparer avec le son d'origine.</p>
      <div class="eq-ai"><div class="eq-ai-head"><b>✨ IA DOZE</b><label class="eq-mini"><input type="checkbox" class="switch" data-set="tonal" ${FX.tonal ? "checked" : ""}> Correction tonale</label></div><p id="eq-ai-txt">${aiText(t)}</p></div>
      <div class="chips eq-presets">${chip("auto", "✨ Auto IA")}${chip("perso", "Personnalisé")}${FX.mine.map((m, i) => `<span class="chip-mine">${chip("mine:" + i, esc(m.n))}<button type="button" class="chip-x" data-del-mine="${i}" aria-label="Supprimer ${esc(m.n)}">×</button></span>`).join("")}
        <button class="chip chip-add" type="button" data-save-mine ${on ? "" : "disabled"}>＋ Enregistrer</button></div>
      <div class="chips eq-presets">${Object.entries(PRESETS).map(([key, v]) => chip(key, v[0])).join("")}</div>
      <div class="eq-knobs">
        ${[["bass", "Basses profondes", 0, 10, "dB", "Renfort sous 90 Hz, sans saturer."], ["clar", "Clarté", 0, 8, "dB", "Voix et détails plus nets."], ["width", "Espace 3D", 0, 100, "%", "Élargit la scène stéréo (idéal au casque)."]]
          .map(([key, n, mn, mx, u, hint]) => `<label class="knob"><span><b>${n}</b><small>${hint}</small></span><input type="range" min="${mn}" max="${mx}" step="1" value="${k[key]}" data-knob="${key}" ${on ? "" : "disabled"}><output>${k[key]} ${u}</output></label>`).join("")}
        <div class="set-row col"><span><b>🎧 Confort casque</b><small>Chaque oreille entend un peu l'autre côté, comme devant des enceintes : moins de fatigue sur les longues écoutes, son moins « collé dans la tête ».</small></span>
          <div class="chips">${["Aucun", ...XFEED.slice(1).map(x => x.n)].map((n, i) => `<button class="chip${(k.xfeed | 0) === i ? " is-on" : ""}" type="button" data-xfeed="${i}" ${on ? "" : "disabled"}>${n}</button>`).join("")}</div></div>
        <label class="set-row"><span><b>Volume nivelé</b><small>Chaque titre est mesuré et ramené au même niveau (norme ITU-R BS.1770, comme Spotify) : même volume d'une chanson à l'autre, sans écraser les nuances.${(() => { const L = loudOf(current()); return L && k.level ? ` <b>Ce titre : ${sdb(L.lufs).replace("+", "")} LUFS → ${sdb(L.gain)} dB.</b>` : ""; })()}</small></span><input type="checkbox" class="switch" data-set="level" ${k.level ? "checked" : ""} ${on ? "" : "disabled"}></label>
        <div class="set-row col"><span><b>Niveau</b><small>Calme pour la nuit ou un son très dynamique, Fort dans le bruit (rue, voiture). Le Fort reste sous −1 dB de crête : jamais de saturation.</small></span>
          <div class="chips">${LOUD_T.map(([n, v]) => `<button class="chip${loudT === v ? " is-on" : ""}" type="button" data-loudt="${v}" aria-pressed="${loudT === v}" ${on && k.level ? "" : "disabled"}>${n} <small>${lufsTxt(v)} LUFS</small></button>`).join("")}</div></div>
      </div>
      <details class="eq-fine"><summary>Réglage fin des 10 bandes</summary><div class="eq-bands">${BANDS.map(([f, , n], i) => `<label class="band"><span class="db">${g[i] > 0 ? "+" : ""}${g[i]} dB</span><input type="range" min="-12" max="12" step=".5" value="${g[i]}" data-band="${i}" aria-label="${n}" ${on ? "" : "disabled"}><span class="hz">${f >= 1000 ? f / 1000 + " k" : f} Hz</span><small>${n}</small></label>`).join("")}</div></details>
      <button class="btn" type="button" data-eq-reset ${on ? "" : "disabled"}>Tout remettre à zéro</button>`;
  }
  function qualityLabel(t) { return { upload: "Fichier d'origine de l'artiste", soundcloud: "Lecteur officiel SoundCloud", youtube: "Lecteur officiel YouTube" }[t.source] || "Qualité d'origine Suno · AAC"; }

  // Couleur dominante de la pochette pour teinter le lecteur plein écran
  function tintFrom(t) {
    const img = new Image(); img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const c = document.createElement("canvas"); c.width = c.height = 24; const x = c.getContext("2d"); x.drawImage(img, 0, 0, 24, 24);
        const d = x.getImageData(0, 0, 24, 24).data; let r = 0, g = 0, b = 0, w = 0;
        for (let i = 0; i < d.length; i += 4) { const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]); const sat = mx ? (mx - mn) / mx : 0; const k = .15 + sat * sat; r += d[i] * k; g += d[i + 1] * k; b += d[i + 2] * k; w += k; }
        r /= w; g /= w; b /= w;
        const m = Math.max(r, g, b) || 1, f = Math.min(1.4, 150 / m);              // éclaircit les pochettes sombres, borne les claires
        setTint(Math.round(r * f), Math.round(g * f), Math.round(b * f));
      } catch { setTint(46, 72, 140); }
    };
    img.onerror = () => setTint(46, 72, 140);
    img.src = coverOf(t);
  }
  function setTint(r, g, b) {
    const np = $("np"); np.style.setProperty("--tint", `rgb(${r},${g},${b})`); np.style.setProperty("--tint-rgb", `${r},${g},${b}`);
    // Ambiance : toute l'appli prend doucement la couleur de la pochette en cours.
    const root = document.documentElement.style; root.setProperty("--amb-rgb", `${r},${g},${b}`); document.body.classList.add("has-amb");
  }

  // Halo vivant : la lumière autour de la pochette suit les basses et le spectre de la musique
  let haloRaf = 0;
  function startHalo() { cancelAnimationFrame(haloRaf); haloRaf = requestAnimationFrame(drawHalo); }
  function drawHalo() {
    const cv = $("halo"), art = $("np-cover");
    if ($("np").hidden) return;
    const box = cv.parentElement.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
    const W = Math.round(box.width * 1.3), H = Math.round(box.height * 1.3);
    if (cv.width !== W * dpr) { cv.width = W * dpr; cv.height = H * dpr; }
    const x = cv.getContext("2d"); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H);
    const live = FX.halo && FX.analyser && !audio.paused && !matchMedia("(prefers-reduced-motion: reduce)").matches;
    let bass = 0;
    if (live) { FX.analyser.getByteFrequencyData(FX.bins); for (let i = 1; i < 8; i++) bass += FX.bins[i]; bass = bass / 7 / 255; }
    const rgb = getComputedStyle($("np")).getPropertyValue("--tint-rgb").trim() || "46,72,140";
    const cx = W / 2, cy = H / 2, base = box.width / 2;
    const glow = x.createRadialGradient(cx, cy, base * .6, cx, cy, base * (1.05 + bass * .25));
    glow.addColorStop(0, `rgba(${rgb},${.55 + bass * .4})`); glow.addColorStop(1, `rgba(${rgb},0)`);
    x.fillStyle = glow; x.fillRect(0, 0, W, H);
    if (live) {
      const n = 72, R = base * 1.02;
      x.lineCap = "round"; x.lineWidth = Math.max(2, base / 60);
      for (let i = 0; i < n; i++) {
        const v = FX.bins[Math.floor(4 + (i < n / 2 ? i : n - i) * 1.4)] / 255;
        const a = (i / n) * Math.PI * 2 - Math.PI / 2, len = base * .02 + v * base * .16;
        x.strokeStyle = `rgba(218,154,104,${.25 + v * .7})`;
        x.beginPath(); x.moveTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); x.lineTo(cx + Math.cos(a) * (R + len), cy + Math.sin(a) * (R + len)); x.stroke();
      }
      const tt = performance.now() / 1000;
      art.style.transform = `perspective(900px) rotateY(${Math.sin(tt * .7) * 5}deg) rotateX(${Math.cos(tt * .5) * 3}deg) scale(${1 + bass * .03})`;
    } else art.style.transform = "";
    haloRaf = requestAnimationFrame(drawHalo);
  }

  // ---------- panneaux « Sortie audio », « Égaliseur », « Réglages audio » ----------
  let sheetStack = [];
  function openSheet(view, push) {
    if (!push) sheetStack = []; sheetStack.push(view);
    $("sheet-wrap").hidden = false; $("sheet-back").hidden = sheetStack.length < 2;
    renderSheet();
  }
  function closeSheet() { $("sheet-wrap").hidden = true; sheetStack = []; }
  function renderSheet() {
    const view = sheetStack[sheetStack.length - 1], body = $("sheet-body"), t = current();
    if (view === "output") {
      $("sheet-title").textContent = "Sortie audio";
      const conn = navigator.connection && navigator.connection.type;
      const net = conn === "wifi" ? "Wi-Fi" : conn === "cellular" ? "Données mobiles" : "";
      const airplay = typeof audio.webkitShowPlaybackTargetPicker === "function";
      const remote = !airplay && audio.remote && typeof audio.remote.prompt === "function";
      body.innerHTML = `<div class="dev-card"><svg viewBox="0 0 24 24"><path d="M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2m0 2v16h10V4zm5 13.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3"/></svg>
          <span><b><span class="eqmini" aria-hidden="true"><i></i><i></i><i></i></span> Cet appareil</b><i>${esc(t ? qualityLabel(t) : "Qualité d'origine")}${net ? " · " + net : ""}</i></span></div>
        ${airplay ? `<button class="sheet-row" type="button" data-out="airplay"><svg viewBox="0 0 24 24"><path d="M6 22h12l-6-6zM21 3H3a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4v-2H3V5h18v12h-4v2h4a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2"/></svg><span>AirPlay</span></button>` : ""}
        ${remote ? `<button class="sheet-row" type="button" data-out="cast"><svg viewBox="0 0 24 24"><path d="M1 18v3h3a3 3 0 0 0-3-3m0-4v2a5 5 0 0 1 5 5h2a7 7 0 0 0-7-7m0-4v2a9 9 0 0 1 9 9h2A11 11 0 0 0 1 10m20-7H3a2 2 0 0 0-2 2v3h2V5h18v14h-7v2h7a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2"/></svg><span>Diffuser sur un appareil (Chromecast, TV…)</span></button>` : ""}
        <div class="sheet-row info"><svg viewBox="0 0 24 24"><path d="M17.7 7.7 12 2h-1v7.6L6.4 5 5 6.4 10.6 12 5 17.6 6.4 19l4.6-4.6V22h1l5.7-5.7-4.3-4.3zM13 5.8l1.9 1.9L13 9.6zm1.9 10.5L13 18.2v-3.8z"/></svg><span>Bluetooth<small>Connecte ton casque ou ton enceinte dans les réglages Bluetooth du téléphone : DOZE passe dessus automatiquement.</small></span></div>
        <div class="sheet-btns"><button class="btn" type="button" data-sheet="settings">Réglages audio</button><button class="btn" type="button" data-sheet="eq">Égaliseur</button></div>`;
    }
    if (view === "eq") {
      $("sheet-title").textContent = "Égaliseur";
      body.innerHTML = eqSheetHtml(t); eqPointer($("eq-cv")); startEqViz();
      if (FX.enabled && FX.preset === "auto") ensureAnalysis(t);
    }
    if (view === "newpass") {
      $("sheet-title").textContent = "Nouveau mot de passe";
      body.innerHTML = `<p class="sheet-note">Choisis ton nouveau mot de passe (8 caractères minimum).</p>
        <div class="field"><label for="np-pass">Nouveau mot de passe</label><input id="np-pass" type="password" autocomplete="new-password" minlength="8"></div>
        <button class="btn btn-gold" type="button" data-save-pass>Enregistrer</button>`;
    }
    if (view === "share") {
      const it = S.shareItem || { title: "DOZE", text: "", url: appUrl() };
      $("sheet-title").textContent = it.kind === "appli" ? "Partager DOZE" : "Partager " + (it.kind === "dédicace" ? "la dédicace" : it.kind === "playlist" ? "la playlist" : it.kind === "artiste" ? "cette page d'artiste" : "ce titre");
      body.innerHTML = `<div class="share-head">${it.cover ? `<img src="${esc(it.cover)}" alt="">` : ""}<span><b>${esc(it.title)}</b><i>${esc(it.url.replace(/^https?:\/\//, ""))}</i></span></div>
        ${navigator.share ? `<button class="btn btn-gold share-main" type="button" data-native-share><svg viewBox="0 0 24 24"><path d="M18 16a3 3 0 0 0-2 .8L8.9 12.7a3 3 0 0 0 0-1.4L16 7.2A3 3 0 1 0 15 5l.1.7L8 9.8a3 3 0 1 0 0 4.4l7.1 4.2-.1.6a3 3 0 1 0 3-3"/></svg> Partager avec mes applis…</button>` : ""}
        <div class="share-grid">${shareLinks(it).map(([n, href, cls, path]) => `<a class="share-app ${cls}" href="${href}" target="_blank" rel="noopener"><span><svg viewBox="0 0 24 24">${path}</svg></span>${n}</a>`).join("")}
          <button class="share-app copy" type="button" data-copy-link><span><svg viewBox="0 0 24 24"><path d="M16 1H4a2 2 0 0 0-2 2v14h2V3h12zm3 4H8a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2m0 16H8V7h11z"/></svg></span>Copier</button></div>
        <p class="sheet-note">💡 <b>Plusieurs contacts d'un coup</b> : touche WhatsApp, puis coche plusieurs discussions ou groupes (jusqu'à 5 à la fois) avant d'envoyer. Tu peux aussi le publier dans ton <b>Statut</b> WhatsApp.</p>
        <div class="qr-box"><canvas id="qr" aria-label="QR code du lien"></canvas><span><b>QR code</b>Montre-le à un ami : il le scanne avec l'appareil photo de son téléphone.</span></div>`;
      drawQR($("qr"), it.url);
    }
    if (view === "install") {
      $("sheet-title").textContent = "Installer DOZE";
      const android = /Android/i.test(navigator.userAgent);
      let steps;
      if (isInstalled()) steps = `<p class="sheet-note">DOZE est déjà installé sur cet appareil. Retrouve-le sur ton écran d'accueil.</p>`;
      else if (isInApp()) steps = `<p class="sheet-note">Tu as ouvert DOZE depuis une autre appli (WhatsApp, Instagram, Claude…). Pour l'installer, ouvre ce lien dans <b>${isIOSDev ? "Safari" : "Chrome"}</b> :</p>
          <ol class="steps"><li>Touche <b>Copier le lien</b> ci-dessous.</li><li>Ouvre <b>${isIOSDev ? "Safari" : "Chrome"}</b> et colle le lien dans la barre d'adresse.</li><li>Rouvre ce panneau avec le bouton <b>Installer</b>.</li></ol>
          <button class="btn btn-gold" type="button" data-copy-app>Copier le lien de DOZE</button>`;
      else if (isIOSDev) steps = `<ol class="steps big">
            <li><span class="ico"><svg viewBox="0 0 24 24"><path d="M12 2 7.5 6.5l1.4 1.4L11 5.8V16h2V5.8l2.1 2.1 1.4-1.4zM5 10v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V10h-2v10H7V10z"/></svg></span><span>Touche le bouton <b>Partager</b> de Safari (en bas de l'écran, ou en haut sur iPad).</span></li>
            <li><span class="ico"><svg viewBox="0 0 24 24"><path d="M19 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2m-2 10h-4v4h-2v-4H7v-2h4V7h2v4h4z"/></svg></span><span>Fais défiler et choisis <b>Sur l'écran d'accueil</b>.</span></li>
            <li><span class="ico"><svg viewBox="0 0 24 24"><path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z"/></svg></span><span>Touche <b>Ajouter</b> : l'icône DOZE apparaît sur ton écran d'accueil.</span></li></ol>
          <p class="sheet-note">Apple n'autorise pas les sites à s'installer en un seul bouton : ces 3 gestes sont nécessaires. Une fois installé, DOZE s'ouvre en plein écran et garde tes titres téléchargés.</p>`;
      else if (android) steps = `<ol class="steps big"><li><span class="ico"><svg viewBox="0 0 24 24"><path d="M12 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4m0 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4m0 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4"/></svg></span><span>Dans Chrome, touche le menu <b>⋮</b> en haut à droite.</span></li>
            <li><span class="ico"><svg viewBox="0 0 24 24"><path d="M5 20h14v-2H5zM19 9h-4V3H9v6H5l7 7z"/></svg></span><span>Choisis <b>Installer l'application</b> (ou <b>Ajouter à l'écran d'accueil</b>).</span></li>
            <li><span class="ico"><svg viewBox="0 0 24 24"><path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z"/></svg></span><span>Confirme : DOZE apparaît avec tes applis.</span></li></ol>`;
      else steps = `<p class="sheet-note">Sur ordinateur, avec Chrome ou Edge : clique sur l'icône d'installation (un écran avec une flèche) à droite de la barre d'adresse, puis sur <b>Installer</b>.</p>`;
      body.innerHTML = `<div class="share-head"><img src="icon-192.png" alt=""><span><b>DOZE</b><i>Gratuit · sans pub · fonctionne hors connexion</i></span></div>${steps}`;
    }
    if (view === "lyredit") {
      const d = S.editTrack || current();
      $("sheet-title").textContent = "Paroles et synchro";
      const raw = d && current() && d.id === current().id ? S.lyrRaw : "";
      body.innerHTML = `<div class="ded-track">${d ? imgTag(d) : ""}<span><b>${esc(d ? d.title : "")}</b><i>${esc(d ? d.artist : "")}</i></span></div>
        <p class="sheet-note">Colle les paroles. Pour une synchro parfaite, utilise le format LRC (<code>[01:23.45] ligne</code>) ou, après avoir enregistré, lance la chanson et touche <b>Synchroniser</b> sur la pochette.</p>
        <div class="field"><label for="le-text">Paroles</label><textarea id="le-text" rows="12" maxlength="8000">${esc(raw || "")}</textarea></div>
        <button class="btn btn-gold" type="button" data-save-lyr>Enregistrer pour tout le monde</button>`;
      if (d && (!current() || d.id !== current().id) && sb) sb.from("tracks").select("lyrics").eq("id", d.id).maybeSingle().then(r => { const ta = $("le-text"); if (ta && !ta.value && r.data && r.data.lyrics) ta.value = r.data.lyrics; });
    }
    if (view === "dedic") {
      const d = S.dedTrack || current();
      $("sheet-title").textContent = "Dédicacer ce son";
      body.innerHTML = `<div class="ded-track">${d ? imgTag(d) : ""}<span><b>${esc(d ? d.title : "")}</b><i>${esc(d ? d.artist : "")}</i></span></div>
        <p class="sheet-note">Comme à la radio : envoie cette chanson à quelqu'un avec un petit mot. Il le verra en l'ouvrant, juste avant d'écouter.</p>
        <div class="two"><div class="field"><label for="d-from">De la part de</label><input id="d-from" maxlength="40" value="${esc(store.get("myname", ""))}" placeholder="Ton prénom"></div>
        <div class="field"><label for="d-to">Pour</label><input id="d-to" maxlength="40" placeholder="Son prénom"></div></div>
        <div class="field"><label for="d-msg">Ton message</label><textarea id="d-msg" rows="3" maxlength="160" placeholder="Celle-là, c'est pour toi…"></textarea></div>
        <button class="btn btn-gold" type="button" data-send-dedic>Envoyer la dédicace</button>`;
    }
    if (view === "settings") {
      $("sheet-title").textContent = "Réglages audio";
      body.innerHTML = `<label class="set-row"><span><b>Effets audio</b><small>Égaliseur et halo vivant.${isIOS ? " Sur iPhone, la musique peut s'arrêter quand l'écran se verrouille si cette option est active." : ""}</small></span><input type="checkbox" class="switch" data-set="fx" ${FX.enabled ? "checked" : ""}></label>
        <label class="set-row"><span><b>Halo vivant</b><small>La lumière autour de la pochette suit les basses de la musique.</small></span><input type="checkbox" class="switch" data-set="halo" ${FX.halo ? "checked" : ""} ${FX.enabled ? "" : "disabled"}></label>
        <label class="set-row"><span><b>Radio DOZE automatique</b><small>À la fin de ta liste, DOZE enchaîne des titres proches (même artiste, même genre, pépites) au lieu de s'arrêter.</small></span><input type="checkbox" class="switch" data-set="radio" ${radioOn ? "checked" : ""}></label>
        <label class="set-row"><span><b>Voix DOZE</b><small>Une voix présente la Radio DOZE tous les 3 titres et introduit les dédicaces.</small></span><input type="checkbox" class="switch" data-set="voice" ${voiceOn ? "checked" : ""}></label>
        <label class="set-row"><span><b>Formes d'onde</b><small>Affiche l'onde réelle du morceau dans le lecteur. Calculée une seule fois par titre, puis partagée avec tous.</small></span><input type="checkbox" class="switch" data-set="wave" ${waveOn ? "checked" : ""}></label>
        <label class="set-row"><span><b>Rappel pour les oreilles</b><small>Après 2 h d'écoute presque sans pause, DOZE te suggère une pause ou un son un peu plus bas (repère OMS : 40 h par semaine à volume modéré). La musique n'est jamais coupée.</small></span><input type="checkbox" class="switch" data-set="ear" ${earOn ? "checked" : ""}></label>
        <div class="set-row col"><span><b>Vitesse de lecture</b><small>Pour apprendre les paroles ou chanter dessus.</small></span>
          <div class="chips">${[.75, .9, 1, 1.1, 1.25].map(r => `<button class="chip${audio.playbackRate === r ? " is-on" : ""}" type="button" data-rate="${r}">${String(r).replace(".", ",")}×</button>`).join("")}</div></div>
        <div class="set-row"><span><b>Minuteur de sommeil</b><small>${S.sleepAt ? "Arrêt prévu dans " + Math.max(1, Math.ceil((S.sleepAt - Date.now()) / 60000)) + " min, avec un fondu doux." : S.sleepEnd ? "Arrêt à la fin de ce titre." : "Le son baisse doucement avant de s'arrêter."}</small></span><button class="btn" type="button" data-sleepmenu>Régler</button></div>`;
    }
  }
  $("sheet-wrap").addEventListener("click", e => {
    if (e.target.closest("[data-close-sheet]")) { closeSheet(); return; }
    const sh = e.target.closest("[data-sheet]"); if (sh) { openSheet(sh.dataset.sheet, true); return; }
    const out = e.target.closest("[data-out]");
    if (out) { if (out.dataset.out === "airplay") audio.webkitShowPlaybackTargetPicker(); else audio.remote.prompt().catch(err => toast(err.name === "NotFoundError" ? "Aucun appareil trouvé sur ce réseau." : "Diffusion impossible depuis ce navigateur.")); return; }
    const pr = e.target.closest("[data-preset]"); if (pr) { FX.preset = pr.dataset.preset; store.set("eq", FX.preset); applyAutoEq(current()); renderSheet(); return; }
    const lb = e.target.closest("[data-loudt]"); if (lb) { loudT = +lb.dataset.loudt; store.set("loudt", loudT); applyEq();
      lb.parentElement.querySelectorAll("[data-loudt]").forEach(b => { b.classList.toggle("is-on", b === lb); b.setAttribute("aria-pressed", b === lb); });
      toast("Volume nivelé : " + LOUD_T.find(x => x[1] === loudT)[0] + " (" + lufsTxt(loudT) + " LUFS)"); return; }
    const xb = e.target.closest("[data-xfeed]"); if (xb) { FX.k.xfeed = +xb.dataset.xfeed; saveKnobs(); applyEq(); xb.parentElement.querySelectorAll("[data-xfeed]").forEach(b => b.classList.toggle("is-on", b === xb)); toast(FX.k.xfeed ? "Confort casque : " + XFEED[FX.k.xfeed].n + (ORB.on ? " (en pause pendant Orbite)" : "") : "Confort casque coupé"); return; }
    if (e.target.closest("[data-ab]")) { FX.bypass = !FX.bypass; applyEq(); e.target.closest("[data-ab]").classList.toggle("is-on", FX.bypass); toast(FX.bypass ? "Son d'origine" : "Son DOZE"); return; }
    if (e.target.closest("[data-analyze]")) { ensureAnalysis(current()); return; }
    if (e.target.closest("[data-eq-reset]")) { FX.custom = ZERO(); FX.k = { bass: 0, clar: 0, width: 0, level: false }; saveKnobs(); store.set("eqCustom", FX.custom); FX.preset = "plat"; store.set("eq", "plat"); applyEq(); renderSheet(); return; }
    const dm = e.target.closest("[data-del-mine]"); if (dm) { const i = +dm.dataset.delMine; FX.mine.splice(i, 1); store.set("eqMine", FX.mine); if (FX.preset.startsWith("mine:")) { FX.preset = "perso"; FX.custom = ZERO(); store.set("eq", "perso"); } applyEq(); renderSheet(); return; }
    if (e.target.closest("[data-save-mine]")) {
      const n = (prompt("Nom de ton réglage (ex. Casque, Voiture, Soirée) :", "Mon son") || "").trim().slice(0, 20); if (!n) return;
      const g = currentGains().slice(), i = FX.mine.findIndex(m => norm(m.n) === norm(n));
      if (i >= 0) FX.mine[i] = { n, g }; else { if (FX.mine.length >= 8) FX.mine.shift(); FX.mine.push({ n, g }); }
      store.set("eqMine", FX.mine); FX.preset = "mine:" + (i >= 0 ? i : FX.mine.length - 1); store.set("eq", FX.preset); renderSheet(); toast("Réglage « " + n + " » enregistré"); return;
    }
    const rt = e.target.closest("[data-rate]"); if (rt) { audio.playbackRate = +rt.dataset.rate; S.rate = audio.playbackRate; renderSheet(); return; }
    if (e.target.closest("[data-sleepmenu]")) { $("b-sleep").click(); return; }
    if (e.target.closest("[data-send-dedic]")) { sendDedic(); return; }
    if (e.target.closest("[data-save-pass]")) {
      const v = $("np-pass").value; if (v.length < 8) { toast("8 caractères minimum."); return; }
      sb.auth.updateUser({ password: v }).then(({ error }) => { if (error) toast(authErr(error)); else { closeSheet(); toast("Mot de passe modifié ✓"); } });
      return;
    }
    if (e.target.closest("[data-native-share]")) { const it = S.shareItem; navigator.share({ title: "DOZE", text: it.text, url: it.url }).catch(() => {}); return; }
    if (e.target.closest("[data-copy-link]")) { const it = S.shareItem; navigator.clipboard.writeText(it.text + "\n" + it.url).then(() => toast("Lien copié : colle-le où tu veux"), () => toast(it.url)); return; }
    if (e.target.closest("[data-copy-app]")) { navigator.clipboard.writeText(appUrl()).then(() => toast("Lien copié : colle-le dans " + (isIOSDev ? "Safari" : "Chrome")), () => toast(appUrl())); return; }
    if (e.target.closest("[data-save-lyr]")) {
      const d = S.editTrack || current(); if (!d) return;
      const txt = $("le-text").value.trim();
      sb.rpc("update_track_lyrics", { p_id: d.id, p_key: editKey(d) || null, p_lyrics: txt }).then(r => {
        if (r.data !== true) { toast("Enregistrement impossible : seul l'appareil qui a publié ce titre peut le modifier."); return; }
        delete mySync[d.id]; store.set("lyrSync", mySync);
        if (offline[d.id]) { offline[d.id].lyrics = txt; store.set("offline", offline); }
        closeSheet(); toast("Paroles enregistrées"); if (current() && current().id === d.id) loadLyr(d);
      });
      return;
    }
  });
  $("sheet-wrap").addEventListener("input", e => {
    const b = e.target.closest("[data-band]"); if (b) { setBand(+b.dataset.band, +b.value); return; }
    const kn = e.target.closest("[data-knob]");
    if (kn) { FX.k[kn.dataset.knob] = +kn.value; saveKnobs(); applyEq(); kn.parentElement.querySelector("output").textContent = kn.value + (kn.dataset.knob === "width" ? " %" : " dB"); }
  });
  $("sheet-wrap").addEventListener("change", e => {
    const s2 = e.target.closest("[data-set]"); if (!s2) return;
    if (s2.dataset.set === "fx") { FX.enabled = s2.checked; store.set("fx", FX.enabled); FX.bypass = false; if (FX.enabled) { fxGraph(); fxResume(); applyAutoEq(current()); } else fxTeardown(); }
    if (s2.dataset.set === "tonal") { FX.tonal = s2.checked; store.set("eqTonal", FX.tonal); applyEq(); paintAi(); return; }
    if (s2.dataset.set === "level") { FX.k.level = s2.checked; saveKnobs(); applyEq(); document.querySelectorAll("[data-loudt]").forEach(b => b.disabled = !FX.k.level); if (FX.k.level) ensureLoudness(current()); return; }
    if (s2.dataset.set === "halo") { FX.halo = s2.checked; store.set("halo", FX.halo); }
    if (s2.dataset.set === "voice") { voiceOn = s2.checked; store.set("voice", voiceOn); }
    if (s2.dataset.set === "radio") { radioOn = s2.checked; store.set("radio", radioOn); renderQueue(); }
    if (s2.dataset.set === "ear") { earOn = s2.checked; store.set("ear", earOn); }
    if (s2.dataset.set === "wave") { waveOn = s2.checked; store.set("wave", waveOn); const c = current(); if (c) loadWave(c); }
    renderSheet();
  });
  audio.addEventListener("loadedmetadata", () => { if (S.rate) audio.playbackRate = S.rate; });
  $("np-output").onclick = () => openSheet("output");
  $("np-eq").onclick = () => openSheet("eq");
  $("np-orb").onclick = () => go("orbite");
  $("b-output").onclick = () => openSheet("output");
  $("np-more").onclick = e => { const t = current(); if (t) openMenu(e.currentTarget, t); };
  document.addEventListener("keydown", e => { if (e.key === "Escape" && !$("sheet-wrap").hidden) { e.stopPropagation(); closeSheet(); } }, true);

  // ---------- écoute hors ligne ----------
  const OFF_CACHE = "ecrin-offline-v1";
  const canOffline = t => !!t && (t.source === "suno" || t.source === "upload");
  // Contrôle des téléchargements (plainte Audiomack / YouTube Music : « mes téléchargements disparaissent ») :
  // à l'ouverture et en ouvrant la Bibliothèque, chaque titre est cherché dans le cache ; s'il a été effacé par le
  // téléphone, il est re-téléchargé tout seul (sauf mode économie de données), et la Bibliothèque affiche « 34/34 ».
  S.offCheck = null;
  async function verifyOffline(repair = true) {
    const ids = Object.keys(offline); if (!ids.length || !("caches" in window)) { S.offCheck = null; return; }
    // WebKit n'accorde le stockage « persistant » (non effacé par le système) que sur demande, et plus volontiers à
    // l'appli installée sur l'écran d'accueil : on le redemande à chaque ouverture tant qu'il y a des téléchargements.
    try { if (navigator.storage && navigator.storage.persist && navigator.storage.persisted && !(await navigator.storage.persisted())) await navigator.storage.persist(); } catch {}
    let cache; try { cache = await caches.open(OFF_CACHE); } catch { return; }
    const missing = [];
    for (const id of ids) {
      const o = offline[id]; let hit = null; try { hit = await cache.match(playable(o.t.audio_url)); } catch {}
      if (hit) { try { const b = await hit.blob(); if (!isAudioHead(new Uint8Array(await b.slice(0, 12).arrayBuffer()))) { await cache.delete(playable(o.t.audio_url)); hit = null; } } catch {} }   // copie abîmée : effacée
      if (!hit) missing.push(id);
    }
    let persisted = null; try { persisted = navigator.storage && navigator.storage.persisted ? await navigator.storage.persisted() : null; } catch {}
    const c = navigator.connection, frugal = c && (c.saveData || /(^|-)2g/.test(c.effectiveType || ""));
    // Place encore libre pour DOZE sur ce téléphone (estimation du navigateur, StorageManager.estimate) : prévient avant que
    // de nouveaux téléchargements échouent faute de place. Valeur indicative ; absente si le navigateur ne la donne pas.
    let free = null; try { if (navigator.storage && navigator.storage.estimate) { const e = await navigator.storage.estimate(); if (e && e.quota > 0) free = Math.max(0, e.quota - (e.usage || 0)); } } catch {}
    S.offCheck = { total: ids.length, missing, at: Date.now(), persisted, free, waiting: !navigator.onLine || frugal };
    if (S.view === "bibliotheque") render();
    if (!missing.length || !repair || !navigator.onLine || frugal) return;
    for (const id of missing) {
      const o = offline[id]; if (!o) continue; const t = byId(id) || o.t, keep = o.lyrics;
      delete offline[id]; store.set("offline", offline);
      await downloadTrack(t, true, true);
      if (offline[id]) { if (keep && !offline[id].lyrics) offline[id].lyrics = keep; store.set("offline", offline); }
      else { offline[id] = o; store.set("offline", offline); }      // échec : le titre reste dans la liste, on réessaiera
    }
    const before = missing.length; await verifyOffline(false);
    if (S.offCheck && before > S.offCheck.missing.length) toast(`${plural(before - S.offCheck.missing.length, "téléchargement")} récupéré${before - S.offCheck.missing.length > 1 ? "s" : ""} automatiquement`);
  }
  function offStatus() {
    const n = Object.keys(offline).length, k = S.offCheck; if (!k || k.total !== n) return "";
    const ok = n - k.missing.length;
    const room = k.free == null ? "" : k.free < 200 * 1048576 ? `<br><span class="off-warn">⚠️ Plus que ${fmtSize(k.free)} de place pour DOZE sur ce téléphone : libère de l'espace avant de télécharger d'autres titres.</span>` : `<br><span class="off-room">Place encore libre pour DOZE : ${fmtSize(k.free)}</span>`;
    if (!k.missing.length) return `<span class="off-ok">✓ ${ok}/${n} disponibles hors ligne${k.persisted ? " · protégés contre l'effacement automatique" : ""}</span>${room}`;
    return `<span class="off-warn">${ok}/${n} disponibles · ${plural(k.missing.length, "titre")} effacé${k.missing.length > 1 ? "s" : ""} par le téléphone, ${k.waiting ? "récupération dès que tu seras connecté en Wi-Fi ou 4G" : "récupération en cours…"}</span>`;
  }
  window.addEventListener("online", () => { if (S.offCheck && S.offCheck.missing.length) verifyOffline(); });
  setTimeout(() => verifyOffline(), 7000);
  // Rappel à l'administrateur (une fois par jour) : des copies irremplaçables sont sur ce téléphone et attendent « Mettre à l'abri ».
  setTimeout(() => {
    if (!adminKey || !S.all.length) return;
    const n = Object.keys(offline).filter(precious).length, day = new Date().toISOString().slice(0, 10);
    if (!n || store.get("abriTip", "") === day) return;
    store.set("abriTip", day);
    toast(`📱 ${plural(n, "son")} de ce téléphone ${n > 1 ? "peuvent" : "peut"} retrouver le son DOZE complet : Mon compte › Remplacer les sons › Mettre à l'abri.`);
  }, 9000);
  // Vrai fichier audio ? MP4/M4A (« ftyp »), MP3 (« ID3 » ou trame 0xFFEx), WAV (« RIFF »)
  const isAudioHead = b => { const t = (i, s) => [...s].every((c, k) => b[i + k] === c.charCodeAt(0)); return t(4, "ftyp") || t(0, "ID3") || t(0, "RIFF") || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0); };
  const fmtSize = b => b >= 1e9 ? (b / 1e9).toFixed(1).replace(".", ",") + " Go" : Math.max(1, Math.round(b / 1e6)) + " Mo";
  S.dl = {};
  async function downloadTrack(t, quiet, inPack) {
    if (!("caches" in window) || !("serviceWorker" in navigator)) { toast("Ce navigateur ne permet pas l'écoute hors ligne. Ouvre DOZE dans Safari ou Chrome."); return; }
    if (!canOffline(t)) { toast("Les titres SoundCloud et YouTube ne peuvent pas être téléchargés."); return; }
    if (offline[t.id] || S.dl[t.id] != null) return;
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch {}
    S.dl[t.id] = 0; syncDl();
    try {
      const url = playable(t.audio_url);
      const res = await fetch(url, { mode: "cors" }).catch(() => null);
      if (!res || !res.ok) throw new Error("HTTP " + (res && res.status));
      const total = +res.headers.get("content-length") || 0, reader = res.body.getReader(), parts = []; let got = 0;
      for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); got += value.length; if (total) { S.dl[t.id] = got / total; syncDl(); } }
      const blob = new Blob(parts, { type: res.headers.get("content-type") || "audio/mp4" });
      if (!isAudioHead(new Uint8Array(await blob.slice(0, 12).arrayBuffer()))) throw new Error("fichier illisible");   // jamais de fichier chiffré ou abîmé
      const cache = await caches.open(OFF_CACHE);
      await cache.put(url, new Response(blob, { headers: { "Content-Type": blob.type, "Content-Length": String(blob.size) } }));
      if (t.cover_url) { try { const c = await fetch(t.cover_url, { mode: "cors" }); if (c.ok) await cache.put(t.cover_url, c); } catch {} }
      let lyrics = null;
      if (sb && S.hasV2) { try { const r = await sb.from("tracks").select("lyrics").eq("id", t.id).maybeSingle(); lyrics = r.data && r.data.lyrics; } catch {} }
      const { lyrics: _drop, ...meta } = t;
      offline[t.id] = { t: meta, lyrics, size: blob.size, at: Date.now() }; store.set("offline", offline);
      delete S.dl[t.id]; syncDl();
      if (!quiet) toast("« " + t.title + " » est disponible hors ligne");
      if (inPack) markRow(t.id); else if (S.view === "bibliotheque") render(); else refreshMarks();
    } catch (err) {
      console.warn(err); delete S.dl[t.id]; syncDl();
      if (!inPack) toast(onSuno(t) && navigator.onLine !== false ? "« " + t.title + " » est encore chez Suno, qui bloque ses fichiers : pas de téléchargement pour l'instant. Il reviendra dès que le titre sera mis à l'abri dans DOZE. L'écoute en ligne marche toujours." : "Téléchargement impossible pour « " + t.title + " ». Vérifie ta connexion.");
    }
  }
  // Pendant un téléchargement groupé : on ajoute le signe « hors ligne » sur la ligne sans tout redessiner
  function markRow(id) {
    document.querySelectorAll(".row-t").forEach(li => { const L = S.ctx[li.dataset.ctx]; const t = L && L[+li.dataset.i]; if (t && t.id === id) { const ti = li.querySelector(".t-title"); if (ti && !ti.querySelector(".dl-mark")) ti.insertAdjacentHTML("afterbegin", `<svg class="dl-mark" viewBox="0 0 24 24" role="img" aria-label="Disponible hors ligne"><title>Disponible hors ligne</title><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20m-1 5h2v6l2.6-2.6L17 11.8 12 16.8l-5-5 1.4-1.4L11 13z"/></svg>`); } });
    syncDl();
  }
  // Copie précieuse : titre Suno pas encore mis à l'abri dans DOZE. Depuis la fermeture des fichiers Suno (déc. 2026),
  // la copie du téléphone peut être la seule lisible : on demande confirmation avant de l'effacer.
  const onSuno = t => !!t && t.source === "suno" && !/\/storage\/v1\/object\/public\/songs\//.test(t.audio_url || "");   // son encore chez Suno (pas à l'abri)
  const precious = id => onSuno(byId(id) || (offline[id] && offline[id].t));
  const PRECIOUS_MSG = n => `⚠️ ${n > 1 ? n + " de ces sons ne sont" : "Ce son n'est"} plus disponible${n > 1 ? "s" : ""} chez Suno : la copie de ce téléphone est peut-être la seule. Si tu l'effaces, DOZE ne pourra plus ${n > 1 ? "les" : "le"} lire avec son propre lecteur.\n\nEffacer quand même ?`;
  async function removeOffline(id, quiet, force) {
    const o = offline[id]; if (!o) return;
    if (!force && precious(id) && !confirm(PRECIOUS_MSG(1))) return;
    try { const c = await caches.open(OFF_CACHE); await c.delete(playable(o.t.audio_url)); if (o.t.cover_url) await c.delete(o.t.cover_url); } catch {}
    delete offline[id]; store.set("offline", offline); syncDl();
    if (quiet) return; toast("Retiré des téléchargements"); if (S.view === "bibliotheque") render(); else refreshMarks();
  }
  function refreshMarks() { if (S.view !== "publier") { const y = $("main").scrollTop; render(); $("main").scrollTop = y; } }
  function syncDl() {
    const t = current(), b = $("np-dl"); if (!b) return;
    b.hidden = !canOffline(t);
    if (!t) return;
    const p = S.dl[t.id];
    b.classList.toggle("is-on", !!offline[t.id]);
    b.querySelector("span").textContent = p != null ? Math.round(p * 100) + " %" : "";
    b.setAttribute("aria-label", offline[t.id] ? "Retirer des téléchargements" : "Télécharger pour écouter hors ligne");
  }
  $("np-dl").onclick = () => { const t = current(); if (!t) return; if (offline[t.id]) removeOffline(t.id); else downloadTrack(t); };
  addEventListener("online", () => { if (S.offlineMode) { toast("Connexion retrouvée"); load(); } });
  addEventListener("offline", () => toast("Hors connexion : tes titres téléchargés restent écoutables"));

  // ---------- partage : feuille du téléphone, applis, QR code ----------
  const isIOSDev = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.userAgent.includes("Mac") && "ontouchend" in document);
  function openShare(item) { S.shareItem = item; openSheet("share"); }
  function shareLinks(it) {
    const t = encodeURIComponent(it.text), u = encodeURIComponent(it.url), tu = encodeURIComponent(it.text + "\n" + it.url);
    return [
      ["WhatsApp", `https://wa.me/?text=${tu}`, "wa", '<path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2m5.4 14.1c-.2.6-1.3 1.2-1.8 1.3-.5 0-1 .2-3.3-.7-2.8-1.1-4.5-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.9s.7-2.1 1-2.4c.3-.3.6-.3.8-.3h.6c.2 0 .4 0 .6.5l.8 2c.1.2.1.4 0 .6l-.4.6-.4.4c-.1.2-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.4 2.4 1.5.3.2.5.1.6 0l.9-1c.2-.3.4-.2.6-.1l1.9.9c.3.1.5.2.5.3.1.1.1.7-.1 1.3"/>'],
      ["Telegram", `https://t.me/share/url?url=${u}&text=${t}`, "tg", '<path d="M21.9 4.4 18.8 19c-.2 1-.8 1.3-1.7.8l-4.7-3.5-2.3 2.2c-.3.3-.5.5-1 .5l.3-4.8 8.8-7.9c.4-.3-.1-.5-.6-.2L6.8 13l-4.7-1.5c-1-.3-1-1 .2-1.5L20.6 3c.9-.3 1.6.2 1.3 1.4"/>'],
      ["Facebook", `https://www.facebook.com/sharer/sharer.php?u=${u}`, "fb", '<path d="M22 12a10 10 0 1 0-11.6 9.9v-7H7.9V12h2.5V9.8c0-2.5 1.5-3.9 3.8-3.9 1.1 0 2.2.2 2.2.2v2.5h-1.2c-1.2 0-1.6.8-1.6 1.6V12h2.8l-.4 2.9h-2.3v7A10 10 0 0 0 22 12"/>'],
      ["SMS", `sms:${isIOSDev ? "&" : "?"}body=${tu}`, "sms", '<path d="M20 2H4a2 2 0 0 0-2 2v18l4-4h14a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2M8 11H6V9h2zm5 0h-2V9h2zm5 0h-2V9h2z"/>'],
      ["E-mail", `mailto:?subject=${encodeURIComponent("DOZE : " + it.title)}&body=${tu}`, "mail", '<path d="M20 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2m0 4-8 5-8-5V6l8 5 8-5z"/>'],
      ["X", `https://twitter.com/intent/tweet?text=${t}&url=${u}`, "x", '<path d="M17.8 3h3.1l-6.8 7.7L22 21h-6.2l-4.9-6.4L5.3 21H2.2l7.2-8.3L1.8 3h6.4l4.4 5.8zm-1.1 16.2h1.7L7.4 4.7H5.6z"/>'],
    ];
  }
  let qrLoaded = null;
  function drawQR(canvas, text) {
    const go = () => {
      try {
        const q = qrcode(0, "M"); q.addData(text); q.make();
        const n = q.getModuleCount(), cell = Math.floor(220 / (n + 8)), size = cell * (n + 8), x = canvas.getContext("2d");
        canvas.width = canvas.height = size; x.fillStyle = "#fff"; x.fillRect(0, 0, size, size); x.fillStyle = "#070B1C";
        for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) x.fillRect((c + 4) * cell, (r + 4) * cell, cell, cell);
      } catch { canvas.hidden = true; }
    };
    if (window.qrcode) return go();
    qrLoaded = qrLoaded || loadScript("vendor/qrcode.js");
    qrLoaded.then(go, () => { canvas.hidden = true; });
  }

  // ---------- installation de l'appli ----------
  let installEvt = null;
  addEventListener("beforeinstallprompt", e => { e.preventDefault(); installEvt = e; syncInstall(); });
  addEventListener("appinstalled", () => { installEvt = null; toast("DOZE est installé sur ton appareil 🎉"); syncInstall(); });
  const isInstalled = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  const isInApp = () => /FBAN|FBAV|Instagram|WhatsApp|Snapchat|Line\/|TikTok|; wv\)/i.test(navigator.userAgent) || (isIOSDev && !/Safari\//.test(navigator.userAgent) && !isInstalled());
  function syncInstall() { document.querySelectorAll("[data-install]").forEach(b => b.hidden = isInstalled()); }
  async function installApp() {
    if (isInstalled()) { toast("DOZE est déjà installé sur cet appareil"); return; }
    if (installEvt) { installEvt.prompt(); const r = await installEvt.userChoice.catch(() => null); if (r && r.outcome === "accepted") installEvt = null; return; }
    openSheet("install");
  }

  // ---------- dédicaces (tout tient dans le lien : rien n'est stocké) ----------
  const b64 = { enc: o => btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""),
    dec: s => { try { return JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g, "+").replace(/_/g, "/"))))); } catch { return null; } } };
  function sendDedic() {
    const d = S.dedTrack || current(); if (!d) return;
    const f = $("d-from").value.trim().slice(0, 40), to = $("d-to").value.trim().slice(0, 40), m = $("d-msg").value.trim().slice(0, 160);
    if (!f || !to) { toast("Indique ton prénom et celui de la personne."); return; }
    store.set("myname", f);
    const u = new URL(location.href); u.search = "?t=" + d.id + "&d=" + b64.enc({ f, to, m }); u.hash = "";
    const url = u.toString(), text = `🎁 ${f} te dédicace « ${d.title} » de ${d.artist} sur DOZE`;
    openShare({ kind: "dédicace", title: `ta dédicace pour ${to}`, text, url, cover: coverOf(d) });
  }
  function showDedic(d) {
    const c = $("np-dedic"); if (!d || !d.f) { c.hidden = true; return; }
    c.innerHTML = `<span class="ded-ic">🎁</span><span><b>Dédicace de ${esc(d.f)} pour ${esc(d.to || "toi")}</b>${d.m ? `<q>${esc(d.m)}</q>` : ""}</span><button class="ic" type="button" aria-label="Masquer la dédicace" onclick="this.parentElement.hidden=true"><svg viewBox="0 0 24 24"><path d="M19 6.4 17.6 5 12 10.6 6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12z"/></svg></button>`;
    c.hidden = false;
  }

  // ---------- effets 3D ----------
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Pochettes qui s'inclinent sous le doigt ou la souris, avec un reflet qui glisse.
  const TILT = ".card .art, .hero > img, .page-head .ph-art, .np-art img";
  function tiltMove(e) {
    if (e.pointerType !== "mouse") return;            // au doigt, pas d'inclinaison : seulement à la souris
    const el = e.target.closest && e.target.closest(TILT); if (!el || calm) return;
    const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    el.style.setProperty("--rx", ((.5 - y) * 16).toFixed(2) + "deg"); el.style.setProperty("--ry", ((x - .5) * 18).toFixed(2) + "deg");
    el.style.setProperty("--gx", (x * 100).toFixed(1) + "%"); el.style.setProperty("--gy", (y * 100).toFixed(1) + "%");
    el.classList.add("tilting");
  }
  function tiltEnd(e) { const el = e.target.closest && e.target.closest(TILT); if (el) { el.classList.remove("tilting"); el.style.removeProperty("--rx"); el.style.removeProperty("--ry"); } }
  document.addEventListener("pointermove", tiltMove, { passive: true });
  document.addEventListener("pointerout", tiltEnd, { passive: true });
  document.addEventListener("pointerup", tiltEnd, { passive: true });

  // Fond vivant : des ondes cuivrées en perspective, comme sur le logo.
  (function waves() {
    const cv = $("bg3d"); if (!cv) return;
    const x = cv.getContext("2d"); let W = 0, H = 0, raf = 0, last = 0;
    const size = () => { const d = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * d; cv.height = H * d; x.setTransform(d, 0, 0, d, 0, 0); };
    size(); addEventListener("resize", size);
    function frame(ts) {
      raf = requestAnimationFrame(frame);
      if (document.hidden || !$("np").hidden) return;
      if (ts - last < 33) return; last = ts;                       // ~30 images/s, léger pour la batterie
      const t = calm ? 0 : ts / 1000;
      x.clearRect(0, 0, W, H);
      const lines = 14, base = H * .30, amp = Math.min(70, H * .08);
      for (let k = 0; k < lines; k++) {
        const depth = k / (lines - 1), y0 = base + depth * H * .34, a = amp * (0.4 + depth * .9);
        const g = x.createLinearGradient(0, 0, W, 0);
        g.addColorStop(0, "rgba(218,154,104,0)"); g.addColorStop(.25, `rgba(218,154,104,${.05 + depth * .16})`);
        g.addColorStop(.75, `rgba(240,190,146,${.05 + depth * .16})`); g.addColorStop(1, "rgba(218,154,104,0)");
        x.strokeStyle = g; x.lineWidth = .6 + depth * 1.4; x.beginPath();
        for (let px = 0; px <= W; px += 8) {
          const u = px / W;
          const y = y0 + Math.sin(u * 9 + t * (.6 + depth * .5) + k * .45) * a * Math.sin(u * Math.PI) + Math.cos(u * 4 - t * .4 + k) * a * .25;
          px ? x.lineTo(px, y) : x.moveTo(px, y);
        }
        x.stroke();
      }
    }
    raf = requestAnimationFrame(frame);
  })();

  // Ouverture : le logo DOZE apparaît en relief (une fois par visite).
  (function intro() {
    const el = $("intro"); if (!el) return;
    let seen = false; try { seen = sessionStorage.getItem("doze.intro") === "1"; sessionStorage.setItem("doze.intro", "1"); } catch {}
    if (seen || calm) { el.remove(); return; }
    el.hidden = false;
    const close = () => { el.classList.add("out"); setTimeout(() => el.remove(), 700); };
    el.addEventListener("click", close); setTimeout(close, 2300);
  })();

  // ---------- formes d'onde ----------
  let waveOn = store.get("wave", true);
  const waveCache = store.get("peaks", {});            // { idTitre: [0..100] } gardé sur l'appareil
  S.wave = null;
  async function computePeaks(url, n = 160) {
    const ab = await decodeTrack(url); if (!ab) return null;          // décodage partagé avec l'analyse IA
    const d = ab.getChannelData(0), step = Math.max(1, Math.floor(d.length / n)), out = [];
    for (let i = 0; i < n; i++) { let sum = 0; for (let j = i * step, e = Math.min(d.length, j + step); j < e; j++) sum += d[j] * d[j]; out.push(Math.sqrt(sum / step)); }
    const mx = Math.max(...out) || 1;
    return out.map(v => Math.round(Math.pow(v / mx, .8) * 100));
  }
  async function loadWave(t) {
    S.wave = null; drawWave();
    if (!waveOn || !t || audio.isExternal || !t.audio_url) return;
    let p = waveCache[t.id];
    if (!p && sb && S.hasV2) { try { const r = await sb.from("tracks").select("peaks").eq("id", t.id).maybeSingle(); p = r.data && r.data.peaks; } catch {} }
    if (!p) {
      await new Promise(r => setTimeout(r, 8000));                     // laisse la musique démarrer avant de télécharger de quoi calculer l'onde
      if (!current() || current().id !== t.id) return;
      try { p = await computePeaks(playable(t.audio_url)); } catch (e) { console.warn("onde", e); p = null; }
      if (p && sb) sb.rpc("set_track_peaks", { p_id: t.id, p_peaks: p }).then(() => {}, () => {});
    }
    if (!p || !current() || current().id !== t.id) return;
    waveCache[t.id] = p; const keys = Object.keys(waveCache); if (keys.length > 120) delete waveCache[keys[0]]; store.set("peaks", waveCache);
    S.wave = p; drawWave();
  }
  function drawWave() {
    const cv = $("np-wave"), wrap = cv && cv.parentElement; if (!cv) return;
    wrap.classList.toggle("has-wave", !!S.wave);
    if (!S.wave || $("np").hidden) return;
    const w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
    if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const x = cv.getContext("2d"); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, w, h);
    const n = S.wave.length, bw = w / n, prog = isFinite(audio.duration) && audio.duration ? audio.currentTime / audio.duration : 0;
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "#F0BE92"); g.addColorStop(1, "#B06C3E");
    for (let i = 0; i < n; i++) {
      const v = Math.max(4, S.wave[i] / 100 * h), y = (h - v) / 2;
      x.fillStyle = i / n < prog ? g : "rgba(244,238,230,.22)";
      x.fillRect(i * bw + bw * .18, y, Math.max(1, bw * .64), v);
    }
  }
  audio.addEventListener("timeupdate", () => { if (S.wave && !$("np").hidden) drawWave(); });
  addEventListener("resize", drawWave);

  // ---------- Reprise automatique après un appel (ou une autre coupure imposée par le téléphone) ----------
  // Safari signale les coupures via la session audio : « interrupted » pendant l'appel, puis retour à la normale.
  // On ne relance que si la musique jouait et que la pause ne venait pas de l'auditeur (pas après un débranchement de casque).
  let intentAt = 0, playingAt = 0;
  function pauseByUser() { intentAt = Date.now(); audio.pause(); }
  audio.addEventListener("timeupdate", () => { if (!audio.paused) playingAt = Date.now(); });
  // Mémorise la file d'attente et la position (toutes les 5 s pendant l'écoute) pour « Reprendre l'écoute ».
  let resumeAt = 0;
  audio.addEventListener("timeupdate", () => {
    if (audio.paused || Date.now() - resumeAt < 5000) return; const t = current(); if (!t) return;
    resumeAt = Date.now();
    store.set("resume", { ids: S.order.slice(S.pos, S.pos + 50).map(i => S.queue[i] && S.queue[i].id).filter(Boolean), t: Math.floor(audio.currentTime || 0), label: S.label, at: resumeAt });
  });
  // ---------- Rappel pour les oreilles (norme OMS-UIT H.870 : 80 dBA × 40 h/semaine ; chaque +3 dB divise le temps par deux) ----------
  // DOZE ne connaît pas le volume réel du téléphone : simple rappel après 2 h d'écoute quasi continue, jamais de coupure.
  let earOn = store.get("ear", true), earSec = 0, earTick = 0;
  audio.addEventListener("timeupdate", () => {
    if (audio.paused) return;
    const now = Date.now(), dt = earTick ? now - earTick : 0; earTick = now;
    if (dt > 15 * 60000) earSec = 0;                       // pause de plus de 15 min : les oreilles se sont reposées
    else earSec += Math.min(dt, 2000) / 1000;
    if (earOn && earSec >= 7200) { earSec = 0; toast("🎧 2 h d'écoute : pense à une petite pause ou à baisser un peu le son. Tes oreilles te diront merci."); }
  });
  (function resumeAfterCall() {
    const AS = navigator.audioSession; if (!AS) return;
    try { AS.type = "playback"; } catch {}
    let wasPlaying = false;
    const tryPlay = (n = 0) => {
      if (!audio.paused || Date.now() - intentAt < 1500) return;
      fxResume();
      audio.play().then(() => toast("Lecture reprise"), () => { if (n < 6) setTimeout(() => tryPlay(n + 1), 1500); else toast("Touche ▶ pour reprendre la musique"); });
    };
    AS.addEventListener("statechange", () => {
      if (AS.state === "interrupted") { if (Date.now() - playingAt < 4000 && Date.now() - intentAt > 1500) wasPlaying = true; }
      else if (wasPlaying) { wasPlaying = false; setTimeout(tryPlay, 700); }
    });
    // Au retour dans l'appli après l'appel, si la session n'a pas prévenu
    document.addEventListener("visibilitychange", () => { if (!document.hidden && wasPlaying && AS.state !== "interrupted") { wasPlaying = false; setTimeout(tryPlay, 400); } });
  })();

  // ---------- 1. Gestes ----------
  (function gestures() {
    const np = $("np"), art = document.querySelector(".np-art");
    let sx = 0, sy = 0, mode = null, t0 = 0;
    np.addEventListener("touchstart", e => {
      if (e.touches.length !== 1 || e.target.closest(".lyr-lines, .lyr-tools, .lyr-tapbar, input, .np-queue, .sheet-wrap, .wave-wrap")) { mode = "none"; return; }
      sx = e.touches[0].clientX; sy = e.touches[0].clientY; mode = null; t0 = Date.now();
    }, { passive: true });
    np.addEventListener("touchmove", e => {
      if (mode === "none") return;
      const dx = e.touches[0].clientX - sx, dy = e.touches[0].clientY - sy;
      if (!mode) {
        if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
        if (Math.abs(dx) > Math.abs(dy) && e.target.closest(".np-art") && !audio.isExternal) mode = "h";
        else if (dy > 0 && np.scrollTop <= 0 && Math.abs(dy) > Math.abs(dx)) mode = "v";
        else { mode = "none"; return; }
      }
      e.preventDefault();
      if (mode === "h") { art.style.transition = "none"; art.style.transform = `translateX(${dx}px) rotate(${dx / 40}deg)`; art.style.opacity = String(1 - Math.min(.5, Math.abs(dx) / 600)); }
      if (mode === "v") { np.style.transition = "none"; np.style.transform = `translateY(${Math.max(0, dy)}px)`; np.style.borderRadius = Math.min(28, dy / 6) + "px"; }
    }, { passive: false });
    np.addEventListener("touchend", e => {
      const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy, fast = Date.now() - t0 < 250;
      if (mode === "h") {
        art.style.transition = "transform .3s cubic-bezier(.2,.8,.2,1), opacity .3s";
        if (Math.abs(dx) > 90 || (fast && Math.abs(dx) > 40)) {
          art.style.transform = `translateX(${dx > 0 ? 120 : -120}%) rotate(${dx > 0 ? 8 : -8}deg)`; art.style.opacity = "0";
          setTimeout(() => { dx > 0 ? prev() : next(false); art.style.transition = "none"; art.style.transform = `translateX(${dx > 0 ? -60 : 60}%)`; art.style.opacity = "0";
            requestAnimationFrame(() => { art.style.transition = "transform .35s cubic-bezier(.2,.8,.2,1), opacity .35s"; art.style.transform = ""; art.style.opacity = ""; }); }, 220);
        } else { art.style.transform = ""; art.style.opacity = ""; }
      }
      if (mode === "v") {
        np.style.transition = "transform .3s cubic-bezier(.2,.8,.2,1), border-radius .3s";
        if (dy > 140 || (fast && dy > 60)) { np.style.transform = "translateY(100%)"; setTimeout(() => { closeNP(); np.style.transition = "none"; np.style.transform = ""; np.style.borderRadius = ""; }, 280); }
        else { np.style.transform = ""; np.style.borderRadius = ""; }
      }
      mode = null;
    });
    // Mini-lecteur : glisser vers le haut pour ouvrir, à gauche ou à droite pour changer de titre
    const mini = $("player"); let mx = 0, my = 0, mt = 0;
    mini.addEventListener("touchstart", e => { mx = e.touches[0].clientX; my = e.touches[0].clientY; mt = Date.now(); }, { passive: true });
    mini.addEventListener("touchend", e => {
      const dx = e.changedTouches[0].clientX - mx, dy = e.changedTouches[0].clientY - my;
      if (Date.now() - mt > 600) return;
      if (dy < -40 && Math.abs(dy) > Math.abs(dx)) { openNP(); return; }
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5 && current()) { dx < 0 ? next(false) : prev(); }
    }, { passive: true });
  })();

  // ---------- comptes ----------
  function privacyNote() {
    return `<details class="privacy"><summary>Confidentialité : ce que DOZE garde sur toi</summary>
      <p><b>Ton e-mail</b> sert à te connecter et à récupérer ton mot de passe. Il n'est jamais affiché, vendu ni donné à des tiers. Tu ne reçois des nouvelles de DOZE que si tu l'as accepté, et tu peux te désinscrire à tout moment dans « Mon compte ».</p>
      <p><b>Ton pseudo</b> est public : c'est ton nom d'artiste. <b>Ton mot de passe</b> est chiffré par Supabase, personne ne peut le lire.</p>
      <p>Pour supprimer ton compte et tes données, écris à l'équipe DOZE depuis l'adresse de ton compte.</p></details>`;
  }
  const AUTH_ERR = [[/already registered|already been registered|exists/i, "Un compte existe déjà avec cet e-mail. Connecte-toi plutôt."], [/invalid login|invalid credentials/i, "E-mail ou mot de passe incorrect."], [/email not confirmed/i, "Confirme d'abord ton adresse : clique sur le lien reçu par e-mail."], [/password.*(short|least|weak)/i, "Mot de passe trop faible : 8 caractères minimum."], [/rate limit|too many|security purposes/i, "Trop de tentatives. Patiente quelques minutes puis réessaie."], [/invalid.*email|email.*invalid/i, "Cette adresse e-mail n'est pas valide."]];
  const authErr = e => { const m = (e && e.message) || String(e); for (const [re, t] of AUTH_ERR) if (re.test(m)) return t; return "Une erreur est survenue (" + m + "). Réessaie."; };
  async function loadProfile() {
    if (!sb || !S.user) { S.profile = null; return; }
    const r = await sb.from("profiles").select("username,newsletter,newsletter_at").eq("id", S.user.id).maybeSingle();
    S.profile = r.data || null;
  }
  function bindAuth() {
    document.querySelectorAll("[data-auth-mode]").forEach(b => b.onclick = () => { S.authMode = b.dataset.authMode; render(); });
    const f = $("auth-form"); if (!f) return;
    const msg = (t, k = "") => { const el = $("auth-msg"); el.textContent = t; el.className = "form-msg " + k; };
    const user = $("a-user");
    if (user) user.addEventListener("blur", async () => {
      const v = user.value.trim(); if (v.length < 2 || !S.hasV6) return;
      const r = await sb.rpc("username_available", { p_name: v });
      $("a-user-msg").textContent = r.data === false ? "Ce pseudo est déjà pris : choisis-en un autre." : "Pseudo disponible ✓";
      $("a-user-msg").className = r.data === false ? "err" : "ok";
    });
    f.addEventListener("submit", async e => {
      e.preventDefault();
      if (!sb) return;
      const email = $("a-mail").value.trim(), pass = $("a-pass").value, btn = $("auth-submit");
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { msg("Indique une adresse e-mail valide.", "err"); return; }
      if (pass.length < 8) { msg("Le mot de passe doit faire au moins 8 caractères.", "err"); return; }
      btn.disabled = true;
      try {
        if ((S.authMode || "signup") === "signup") {
          const name = $("a-user").value.trim();
          if (!/^[A-Za-zÀ-ÿ0-9 _.'-]{2,30}$/.test(name)) { msg("Pseudo invalide : 2 à 30 caractères (lettres, chiffres, espaces, - _ . ').", "err"); return; }
          if (pass !== $("a-pass2").value) { msg("Les deux mots de passe ne sont pas identiques.", "err"); return; }
          if (!$("a-terms").checked) { msg("Coche la case des règles de DOZE pour continuer.", "err"); return; }
          if (S.hasV6) { const r = await sb.rpc("username_available", { p_name: name }); if (r.data === false) { msg("Ce pseudo est déjà pris : choisis-en un autre.", "err"); return; } }
          const { data, error } = await sb.auth.signUp({ email, password: pass, options: { data: { username: name, newsletter: $("a-news").checked }, emailRedirectTo: appUrl() + "#compte" } });
          if (error) throw error;
          store.set("artist", name);
          if (data.session) { toast("Bienvenue sur DOZE, " + name + " 🎉"); }
          else msg("Compte créé ! Ouvre l'e-mail que DOZE vient de t'envoyer et clique sur le lien pour l'activer (pense à regarder dans les spams).", "ok");
        } else {
          const { error } = await sb.auth.signInWithPassword({ email, password: pass });
          if (error) throw error;
          toast("Connexion réussie");
        }
      } catch (err) { msg(authErr(err), "err"); }
      finally { const b2 = $("auth-submit"); if (b2) b2.disabled = false; }
    });
  }
  $("view").addEventListener("click", async e => {
    const ga = e.target.closest("[data-goauth]"); if (ga) { S.authMode = ga.dataset.goauth; go("compte"); return; }
    const a = e.target.closest("[data-auth]");
    if (a && a.dataset.auth === "logout") { await sb.auth.signOut(); toast("Tu es déconnecté"); return; }
    if (a && a.dataset.auth === "forgot") {
      const email = ($("a-mail") && $("a-mail").value.trim()) || "";
      if (!email) { toast("Indique d'abord ton e-mail dans le champ, puis touche « Mot de passe oublié ? »."); return; }
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: appUrl() + "#compte" });
      toast(error ? authErr(error) : "Si un compte existe pour cette adresse, un e-mail de réinitialisation vient d'être envoyé.");
      return;
    }
    if (e.target.closest("[data-mine]") && S.profile) { go("artiste", S.profile.username); return; }
    const st = e.target.closest("[data-star]"); if (st) { S.revRating = +st.dataset.star; S.revDraft = $("rev-text") ? $("rev-text").value : null; render(); return; }
    const hr = e.target.closest("[data-hide-rev]"); if (hr) { await sb.rpc("admin_hide_review", { p_id: hr.dataset.hideRev, p_key: adminKey }); loadReviews(true); }
  });
  $("view").addEventListener("change", async e => {
    if (e.target.matches("[data-newsletter]") && S.user) {
      const on = e.target.checked;
      const { error } = await sb.from("profiles").update({ newsletter: on }).eq("id", S.user.id);
      if (error) { toast("Modification impossible, réessaie."); e.target.checked = !on; return; }
      await loadProfile(); render(); toast(on ? "Merci ! Tu recevras les nouveautés de DOZE." : "C'est noté, tu ne recevras plus d'e-mails de DOZE.");
    }
  });
  $("view").addEventListener("submit", async e => {
    if (e.target.id !== "rev-form") return;
    e.preventDefault();
    const m = $("rev-msg");
    if (!S.revRating) { m.textContent = "Choisis une note de 1 à 5 étoiles."; m.className = "form-msg err"; return; }
    const { data, error } = await sb.rpc("save_review", { p_rating: S.revRating, p_comment: $("rev-text").value });
    if (error || data !== true) { m.textContent = "Envoi impossible, réessaie dans un instant."; m.className = "form-msg err"; return; }
    S.revDraft = null; toast("Merci pour ton avis ⭐"); loadReviews(true);
  });
  async function loadReviews(force) {
    if (!sb) return;
    if (S.reviews && !force && Date.now() - S.reviews.at < 30000) return;
    const [sm, ls] = await Promise.all([sb.rpc("reviews_summary"), sb.from("app_reviews").select("id,author,rating,comment,created_at,updated_at,user_id").order("updated_at", { ascending: false }).limit(100)]);
    if (sm.error) { S.hasV6 = false; if (S.view === "avis") render(); return; }
    S.reviews = { summary: sm.data, list: ls.data || [], at: Date.now() };
    const mine = S.user && S.reviews.list.find(r => r.user_id === S.user.id);
    if (mine && !S.revRating) S.revRating = mine.rating;
    if (S.view === "avis") render();
  }
  if (sb) {
    sb.rpc("reviews_summary").then(r => { S.hasV6 = !r.error; if (S.view === "publier") render(); });
    sb.auth.getSession().then(async ({ data }) => { S.user = data.session ? data.session.user : null; await loadProfile(); if (["compte", "publier", "avis"].includes(S.view)) render(); syncAccountIcon(); });
    // Ne jamais attendre une requête Supabase dans ce rappel : cela bloque toutes les autres requêtes (verrou d'authentification).
    sb.auth.onAuthStateChange((ev, session) => {
      S.user = session ? session.user : null;
      setTimeout(async () => {
        if (ev === "PASSWORD_RECOVERY") { go("compte"); openSheet("newpass"); }
        await loadProfile(); syncAccountIcon();
        if (["compte", "publier", "avis"].includes(S.view)) render();
        if (ev === "SIGNED_IN" && location.hash.includes("access_token")) { window.history.replaceState(null, "", location.pathname + "#compte"); go("compte"); }
      }, 0);
    });
  }
  // Profils Suno suivis : liste, mise à jour immédiate, arrêt
  async function loadFollows() {
    const el = $("follows"); if (!el || !sb || !S.user) return;
    const { data, error } = await sb.from("suno_follows").select("*").order("created_at");
    if (error || !data || !data.length) { el.hidden = true; return; }
    el.hidden = false;
    el.innerHTML = `<h2>🔄 Mes profils Suno suivis</h2><p class="sub">Chaque matin vers 6 h, DOZE ajoute tes nouvelles chansons publiques.</p>` + data.map(f => `<div class="follow-row">
      <div><b>@${esc(f.handle)}</b> <small>· publié comme « ${esc(f.artist)} »</small><br><small>${f.last_sync ? `Dernier passage ${new Date(f.last_sync).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} · ${plural(f.last_added, "nouvelle chanson")}` : "Premier passage demain matin"}</small></div>
      <div class="follow-acts"><button class="btn" type="button" data-sync-now="${f.id}">Mettre à jour maintenant</button><button class="btn" type="button" data-unfollow="${f.id}">Arrêter</button></div></div>`).join("");
  }
  document.addEventListener("click", async e => {
    const sn = e.target.closest("[data-sync-now]");
    if (sn) {
      sn.disabled = true; sn.textContent = "Vérification chez Suno…";
      try {
        const r = await fetch(`${cfg.supabaseUrl}/functions/v1/suno-sync?follow=${sn.dataset.syncNow}`, { method: "POST", headers: { apikey: cfg.supabaseAnonKey, Authorization: "Bearer " + cfg.supabaseAnonKey } });
        const j = await r.json().catch(() => null);
        if (!r.ok || !j) toast(r.status === 404 ? "Le robot de mise à jour n'est pas encore installé sur Supabase." : "Mise à jour impossible pour le moment.");
        else { const a = j.added || 0; toast(a ? `${plural(a, "nouvelle chanson")} ajoutée${a > 1 ? "s" : ""} 🎉` : "Aucune nouvelle chanson publique pour l'instant."); if (a) await load(); }
      } catch { toast("Mise à jour impossible pour le moment."); }
      loadFollows(); return;
    }
    const uf = e.target.closest("[data-unfollow]");
    if (uf) { if (!confirm("Arrêter la mise à jour automatique de ce profil ? Les chansons déjà publiées restent sur DOZE.")) return; await sb.from("suno_follows").delete().eq("id", uf.dataset.unfollow); toast("Mise à jour automatique arrêtée"); loadFollows(); }
  });
  function syncAccountIcon() { document.querySelectorAll("[data-account-label]").forEach(el => el.textContent = S.profile ? S.profile.username : "Mon compte"); }

  // ---------- file de lecture ----------
  // Aléatoire DOZE : les titres écoutés récemment passent en fin de file, et les chansons d'un même artiste sont
  // espacées (tirage pondéré : on prend toujours l'artiste qui a le plus de titres restants, jamais deux fois de suite).
  S.pureShuffle = store.get("pureShuffle", false);
  function smartOrder(idx) {
    const recent = new Map(history.slice(0, 40).map((id, r) => [id, r]));
    const spread = list => {
      const by = new Map();
      for (const i of shuffled(list)) { const k = norm(S.queue[i].artist || "?"); if (!by.has(k)) by.set(k, []); by.get(k).push(i); }
      const out = []; let last = null;
      while (out.length < list.length) {
        const cand = [...by.entries()].filter(([k, a]) => a.length && (k !== last || by.size === 1 || [...by.values()].filter(x => x.length).length === 1));
        const max = Math.max(...cand.map(([, a]) => a.length)), top = cand.filter(([, a]) => a.length === max);
        const [k, a] = top[Math.floor(Math.random() * top.length)]; out.push(a.shift()); last = k;
      }
      return out;
    };
    const fresh = idx.filter(i => !recent.has(S.queue[i].id));
    const stale = idx.filter(i => recent.has(S.queue[i].id)).sort((a, b) => recent.get(S.queue[b].id) - recent.get(S.queue[a].id));   // le plus ancien d'abord, le dernier écouté tout au bout
    return [...spread(fresh), ...stale];
  }
  function buildOrder(startIdx) {
    const n = S.queue.length;
    let order = [...Array(n).keys()];
    if (S.shuffle) { order.splice(order.indexOf(startIdx), 1); order = S.pureShuffle ? shuffled(order) : smartOrder(order); order.unshift(startIdx); S.pos = 0; }
    else S.pos = startIdx;
    S.order = order;
  }
  const CTX_LABEL = { off: ["Bibliothèque", "Téléchargés"], hero: ["Accueil", "À la une"], recent: ["Accueil", "Écoutés récemment"], new: ["Accueil", "Nouveautés"], gems: ["Accueil", "Pépites à découvrir"], top: ["Accueil", "Les plus écoutées"], week: ["Accueil", "Coups de cœur de la semaine"], search: ["Recherche", "Résultats"], favs: ["Playlist", "Coups de cœur"], trends: ["Accueil", "🔥 Tendances"], hist: ["Bibliothèque", "Historique"] };
  function ctxLabel(key) {
    if (key === "artist") return ["Artiste", S.param || ""];
    if (key === "genre") return ["Genre", S.param || ""];
    if (key === "pl") return ["Playlist", (S.list && S.list.name) || ""];
    return CTX_LABEL[key] || ["Lecture en cours", "DOZE"];
  }
  function startQueue(list, idx, autoplay = true, label) {
    if (!list || !list.length) return;
    S.label = label || ["Lecture en cours", "DOZE"];
    $("np-ctx-type").textContent = S.label[0]; $("np-ctx-name").textContent = S.label[1];
    S.queue = list.slice(); buildOrder(idx); playCurrent(autoplay);
  }
  function playNext(t) {
    if (!S.queue.length) { startQueue([t], 0); return; }
    S.queue.push(t); S.order.splice(S.pos + 1, 0, S.queue.length - 1);
    toast("« " + t.title + " » passera juste après"); renderQueue();
  }
  function playCurrent(autoplay = true) {
    const t = current(); if (!t) return;
    S.counted = false;
    const prevId = S.lastPlayedId; S.lastPlayedId = t.id; S.xfGo = false; S.xfTry = false;
    const bk0 = BAKE.ready.get(t.id), bk = bk0 && (!bk0.xfFrom || bk0.xfFrom === prevId) ? bk0 : null; S.baked = !!bk;
    if (S.baked && FX.ctx && !ORB.on && isIOS) fxTeardown();            // iPhone : la version pré-calculée se lit sans moteur Web Audio
    let nu = S.baked ? bk.url : playable(t.audio_url);
    // MP4 de Suno fermé ces derniers jours : on va directement au .m4a (sauf titre téléchargé, lu depuis sa copie locale)
    const sidE = !S.baked && !offline[t.id] && /cdn1\.suno\.ai\//.test(nu) && Date.now() - store.get("sunoEmbed", 0) < 7 * 864e5 && sunoIdOf(t);
    if (sidE) nu = "https://suno.com/embed/" + sidE;
    if (FX.ctx && !corsOk(nu) && !/^blob:/.test(nu)) fxTeardown();       // lecture sans CORS : lecteur direct, sinon silence
    audio.src = nu;
    if (autoplay) { fxResume(); audio.play().catch(() => {}); }
    $("p-title").textContent = t.title; $("p-artist").textContent = t.artist;
    const img = $("p-cover"); img.src = coverOf(t); img.dataset.fb = t.id; delete img.dataset.failed; img.hidden = false;
    $("np-cover").src = coverOf(t); $("np-cover").dataset.fb = t.id; delete $("np-cover").dataset.failed;
    tintFrom(t); $("np-quality").textContent = qualityLabel(t); applyAutoEq(t);
    document.querySelector(".np-art").classList.toggle("is-ext", audio.isExternal);
    // Titre lu par le lecteur Suno : on efface les commandes DOZE qui ne servent à rien dessus (une seule barre de lecture).
    $("np").classList.toggle("np-suno", audio.isExternal && t.source === "suno");
    if (audio.isExternal && autoplay) { openNP(); toast(t.source === "youtube" ? "Lecture avec le lecteur YouTube. Touche ▶ sur la vidéo si elle ne démarre pas." : t.source === "suno" ? "Lecture avec le lecteur officiel de Suno : touche ▶ dans le lecteur." : "Lecture avec le lecteur SoundCloud. Touche ▶ s'il ne démarre pas."); }
    loadLyr(t); syncDl(); loadWave(t);
    $("np-title").textContent = t.title; $("np-artist").textContent = t.artist;
    renderTags(t); S.lyricsFor = null; if (!$("np").hidden && S.npTab === "lyrics") loadLyrics();
    document.title = t.title + " · " + t.artist + " | DOZE";
    if ("mediaSession" in navigator) {
      // Infos affichées sur l'écran verrouillé, la montre, CarPlay et l'écran de la voiture (Bluetooth).
      // Sans pochette : logo DOZE en PNG (l'écran verrouillé de l'iPhone n'affiche pas les images SVG).
      const abs = new URL(t.cover_url || "icon-512.png", location.href).href, png = /\.png(\?|$)/i.test(abs), webp = /\.webp(\?|$)/i.test(abs);
      navigator.mediaSession.metadata = new MediaMetadata({ title: t.title, artist: t.artist, album: t.genre ? "DOZE · " + t.genre : "DOZE",
        artwork: [96, 192, 256, 512].map(n => ({ src: abs, sizes: n + "x" + n, type: png ? "image/png" : webp ? "image/webp" : "image/jpeg" })) });
    }
    history = [t.id, ...history.filter(x => x !== t.id)].slice(0, 50); store.set("history", history);
    syncLike(); refreshCurrent(); renderQueue();
    setTimeout(warmUpcoming, 4000);
    // 3D pré-calculée : on attend que la lecture soit lancée depuis 4 s pour ne jamais retarder le démarrage du son,
    // et le titre suivant seulement quand le titre en cours est entièrement chargé (pas de coupure faute de réseau).
    if (bakeWanted() && (MOM.on || radioMode())) {
      const startBake = () => { if (current() !== t) return; if (audio.paused || (audio.currentTime || 0) < 4) { setTimeout(startBake, 1500); return; }
        Promise.resolve().then(() => { let tries = 0; const nextBake = (k = 0) => { if (current() !== t || k > 150) return;
          if (S.pos >= S.order.length - 1 && radioMode() && radioOn && S.repeat === "off") radioExtend(t, true);   // dernier titre : la radio prépare déjà la suite
          const n1 = S.queue[S.order[S.pos + 1]]; if (!n1) return;
          const r1 = BAKE.ready.get(n1.id); if (r1 && (!radioMode() || r1.xfFrom === t.id)) return;       // déjà prêt (fondu depuis ce titre)
          if (BAKE.jobs.size && !BAKE.jobs.has(n1.id)) { setTimeout(() => nextBake(k + 1), 2000); return; }   // un autre calcul tourne : on réessaie
          const el = audio.el, d = el.duration, full = el.buffered && el.buffered.length && isFinite(d) && el.buffered.end(el.buffered.length - 1) >= d - 1;
          if (full || k >= 30 || /^blob:/.test(el.src)) bakeTrack(n1, t).then(() => { if (BAKE.status[n1.id] === "err" && tries++ < 1) setTimeout(() => nextBake(k + 1), 5000); else if (!BAKE.ready.has(n1.id) && BAKE.status[n1.id] !== "err") setTimeout(() => nextBake(k + 1), 3000); });
          else setTimeout(() => nextBake(k + 1), 2000); }; nextBake(); }); };
      setTimeout(startBake, 1500);
    }
  }
  // Fondu enchaîné (Radio) : si le titre suivant est prêt avec la fin de celui-ci mélangée à son début, on y passe
  // XF secondes avant la fin. Événement « timeupdate » : il continue d'arriver écran verrouillé.
  audio.addEventListener("timeupdate", () => {
    if (S.xfGo || S.sigPlaying || !radioMode() || audio.paused || audio.isExternal) return;
    const t = current(), nx = S.queue[S.order[S.pos + 1]], bk = nx && BAKE.ready.get(nx.id), d = audio.duration, ct = audio.currentTime || 0;
    if (t && nx && isFinite(d) && ct > d - 25 && ct < d - XF && (!bk || bk.xfFrom !== t.id) && !BAKE.jobs.size && bakeWanted() && !S.xfTry) { S.xfTry = true; bakeTrack(nx, t); }
    if (!t || !bk || bk.xfFrom !== t.id || !isFinite(d) || ct < d - XF || ct > d - .25) return;
    S.xfGo = true; S.pos++; playCurrent();
  });
  function next(auto = false) {
    if (!S.queue.length) return;
    if (auto && S.sleepEnd) { S.sleepEnd = false; updateSleepBadge(); pauseByUser(); toast("Bonne nuit. Minuteur terminé."); return; }
    if (S.pos < S.order.length - 1) S.pos++;
    else if (S.repeat === "off" && radioOn && radioExtend(current())) S.pos++;     // fin de liste : la Radio DOZE prend le relais
    else if (S.repeat === "all" || !auto) {
      if (S.shuffle) { const last = S.order[S.pos]; buildOrder(Math.floor(Math.random() * S.queue.length)); if (S.queue.length > 1 && S.order[0] === last) S.pos = 1; }
      else S.pos = 0;
    } else { pauseByUser(); audio.currentTime = 0; return; }
    // Radio DOZE : la Voix DOZE fait une annonce tous les 3 titres enchaînés automatiquement
    // Radio DOZE : la signature « DOZE BY CLB » marque chaque transition.
    // · ordinateur / Android : elle passe par-dessus le début du titre suivant, musique baissée (sigTick) ;
    // · iPhone : elle est déjà gravée au début du titre suivant s'il est pré-calculé ; sinon elle passe entre les deux titres
    //   (l'iPhone ne joue qu'un lecteur audio à la fois : la superposer coupait la musique et bloquait l'enchaînement).
    if (radioMode() && voiceOn && isIOS) {
      const nx = current(), bk = nx && BAKE.ready.get(nx.id);
      // déjà gravée au début du titre pré-calculé ? sinon la signature passe par le lecteur principal lui-même :
      // c'est le seul lecteur que l'iPhone laisse jouer, y compris écran verrouillé (un second lecteur est refusé ou coupe la musique)
      const okBk = () => { const b = BAKE.ready.get(nx.id); return !!(b && b.sig != null && (!b.xfFrom || b.xfFrom === S.lastPlayedId)); };
      if (!(bk && okBk())) {
        // « suivant » touché avant que le fondu soit prêt : le titre en cours continue (comme un DJ qui cale le disque)
        // pendant que DOZE prépare le titre suivant avec la signature posée sur son début ; 4 s au plus.
        if (!auto && !audio.paused && bakeWanted() && nx && (!BAKE.jobs.size || BAKE.jobs.has(nx.id))) {
          const pos0 = S.pos; let over = false; S.sigPlaying = true; toast("🎧 Fondu DOZE en préparation…");
          const go = () => { if (over) return; over = true; clearTimeout(g); S.sigPlaying = false; if (S.pos !== pos0) return; if (okBk()) playCurrent(); else playSigThen(playCurrent); };
          const g = setTimeout(go, 4000); bakeTrack(nx, null).then(go, go); return;
        }
        playSigThen(playCurrent); return;
      }
    }
    playCurrent();
  }
  // ---------- Voix DOZE : annonces de la radio et introduction des dédicaces ----------
  let voiceOn = store.get("voice", true), radioCount = 0, lastVoice = "";
  const VOICE = { radio: [1, 2, 3, 4, 5, 6].map(i => `voice/radio-${i}.mp3`), dedic: [1, 2, 3].map(i => `voice/dedicace-${i}.mp3`), sig: ["voice/signature-doze-scratch.mp3"] };
  const vEl = new Audio(); vEl.preload = "none";
  // iOS n'autorise un lecteur audio qu'après un premier geste : on prépare la voix au premier appui sur l'écran.
  document.addEventListener("pointerdown", function prime() {
    document.removeEventListener("pointerdown", prime, true);
    try { vEl.muted = true; vEl.src = VOICE.radio[0]; const p = vEl.play(); if (p) p.then(() => { vEl.pause(); vEl.muted = false; }, () => { vEl.muted = false; }); } catch {}
  }, true);
  function sayThen(kind, done) {
    if (!voiceOn || document.hidden) { done(); return; }          // écran verrouillé : pas d'annonce, la musique continue directement
    const list = VOICE[kind]; let f; do { f = list[Math.floor(Math.random() * list.length)]; } while (list.length > 1 && f === lastVoice); lastVoice = f;
    let over = false; const go = () => { if (over) return; over = true; clearTimeout(guard); vEl.onended = vEl.onerror = null; done(); };
    const guard = setTimeout(go, 12000);
    vEl.onended = go; vEl.onerror = go; vEl.muted = false; vEl.volume = 1; vEl.src = f;
    const p = vEl.play(); if (p && p.catch) p.catch(go);
  }
  // Pendant un geste : on « débloque » le lecteur principal, la Voix DOZE parle, puis la chanson démarre.
  function playWithVoice(kind) {
    const el = audio.el;
    if (!voiceOn || audio.isExternal || !el) { fxResume(); audio.play().catch(() => {}); return; }
    try { el.muted = true; const p = el.play(); if (p) p.then(() => { el.pause(); el.currentTime = 0; el.muted = false; }, () => { el.muted = false; }); } catch { el.muted = false; }
    sayThen(kind, () => { el.muted = false; fxResume(); audio.play().catch(() => {}); });
  }

  // ---------- Radio DOZE : quand la liste se termine, la musique continue ----------
  let radioOn = store.get("radio", true);
  function radioPick(seed, n = 10) {
    if (!seed) return [];
    const recent = new Set([...history.slice(0, 15), ...S.queue.map(t => t.id), seed.id]);
    const pool = S.all.filter(t => !recent.has(t.id) && t.audio_url);
    const score = t => (norm(t.artist) === norm(seed.artist) ? 3 : 0) + (seed.genre && norm(t.genre) === norm(seed.genre) ? 2.5 : 0) + (favs.has(t.id) ? 1 : 0) + (t.plays < 10 ? .8 : 0) + Math.random() * 2;
    let out = pool.map(t => [score(t), t]).sort((a, b) => b[0] - a[0]).slice(0, n).map(x => x[1]);
    if (!out.length) out = shuffled(S.all.filter(t => t.id !== seed.id)).slice(0, n);   // tout a été écouté : on repart du catalogue
    return out;
  }
  function radioExtend(seed, quiet) {
    const add = radioPick(seed); if (!add.length) return false;
    for (const t of add) { S.queue.push(t); S.order.push(S.queue.length - 1); }
    S.label = ["Radio DOZE", "d'après « " + seed.title + " »"]; $("np-ctx-type").textContent = S.label[0]; $("np-ctx-name").textContent = S.label[1];
    if (!quiet) toast("📻 Radio DOZE : la musique continue avec des titres proches");
    return true;
  }
  function startRadio(t) { startQueue([t, ...radioPick(t, 15)], 0, true, ["Radio DOZE", "d'après « " + t.title + " »"]); }

  // ---------- Signature vocale « DOZE BY CLB » en mode Radio ----------
  // Une fois par titre, sur le moment chaud (envolée ou pont repéré par les Moments 3D, sinon vers 40 % du titre),
  // la grosse voix DOZE passe par-dessus la musique, qui baisse le temps de la signature puis remonte.
  // Sur iPhone, elle est gravée directement dans la version 3D pré-calculée (elle passe donc aussi écran verrouillé).
  const SIG_URL = "voice/signature-doze-scratch.mp3";
  // La signature jouée comme un court « titre » sur le lecteur principal, puis le titre suivant sur ce même lecteur
  function playSigThen(done) {
    const el = audio.el, loop0 = el.loop; let over = false;
    S.sigPlaying = true; el.loop = false;
    const fin = () => { if (over) return; over = true; clearTimeout(g); el.removeEventListener("ended", fin); el.removeEventListener("error", fin); S.sigPlaying = false; el.loop = loop0; done(); };
    const g = setTimeout(fin, 9500);
    el.addEventListener("ended", fin); el.addEventListener("error", fin);
    audio.src = SIG_URL; audio.play().catch(fin);
  }
  const radioMode = () => !!(S.label && S.label[0] === "Radio DOZE");
  function sigTime(ms, dur) {
    if (!isFinite(dur) || dur < 40) return null;
    const hot = (Array.isArray(ms) ? ms : []).find(m => m[2] === "refrain" || m[2] === "pont");
    const at = hot ? hot[0] + .5 : dur * .4;
    return at > 15 && at < dur - 15 ? at : dur * .4;
  }
  let sigBuf = null;
  async function sigBuffer() {
    if (sigBuf) return sigBuf;
    try { const raw = await (await fetch(SIG_URL)).arrayBuffer(); const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      sigBuf = await new Promise((ok, ko) => { const pr = new OAC(2, 44100, 44100).decodeAudioData(raw, ok, ko); if (pr && pr.catch) pr.catch(ko); }); } catch { sigBuf = null; }
    return sigBuf;
  }
  const sigEl = new Audio(); sigEl.preload = "auto";
  if (!isIOS) document.addEventListener("pointerdown", function primeSig() {    // hors iPhone : lecteur de la signature prêt au premier appui
    document.removeEventListener("pointerdown", primeSig, true);
    try { sigEl.muted = true; sigEl.src = SIG_URL; const p = sigEl.play(); if (p) p.then(() => { sigEl.pause(); sigEl.currentTime = 0; sigEl.muted = false; }, () => { sigEl.muted = false; }); } catch {}
  }, true);
  const SIG = { doneFor: null, el: sigEl };
  function sigDuck(on) {
    if (FX.gain && FX.ctx) { FX.gain.gain.setTargetAtTime(on ? .32 : 1, FX.ctx.currentTime, on ? .08 : .25); return; }
    if (!isIOS) { const v = +$("vol").value || 1; audio.volume = on ? v * .32 : v; }      // iPhone n'accepte pas le réglage de volume par l'appli
  }
  function sigTick() {
    const t = current();
    if (!t || S.sigPlaying || !radioMode() || !voiceOn || audio.paused || audio.isExternal) return;
    const bk = S.baked && BAKE.ready.get(t.id);
    if (bk && bk.sig != null) return;                                            // déjà gravées dans la version pré-calculée
    if (isIOS) return;                                                         // iPhone : jamais par-dessus (un seul lecteur à la fois)
    const ct = audio.currentTime || 0, hot = sigTime(MOM.cache[t.id], audio.duration), key = ct < 5 ? t.id + ":debut" : t.id + ":chaud";
    if (SIG.last === key) return;
    if (!((ct >= .15 && ct <= 4) || (hot != null && ct >= hot && ct <= hot + 3))) return;   // transition, puis moment chaud
    SIG.last = key;
    sigEl.onended = () => sigDuck(false); sigEl.onerror = () => sigDuck(false);
    sigDuck(true); sigEl.muted = false; sigEl.volume = 1; sigEl.currentTime = 0; if (!/signature-doze-scratch/.test(sigEl.src)) sigEl.src = SIG_URL;
    const p = sigEl.play(); if (p && p.catch) p.catch(() => sigDuck(false));
    setTimeout(() => sigDuck(false), 8000);
  }
  setInterval(sigTick, 250);
  if (window.__doze) window.__doze.SIG = SIG;

  function prev() {
    if (!S.queue.length) return;
    if (audio.currentTime > 3) { audio.currentTime = 0; return; }
    S.pos = S.pos > 0 ? S.pos - 1 : S.order.length - 1; playCurrent();
  }
  // Bouton de secours : repart sur un lecteur neuf, branché directement aux haut-parleurs, au même endroit du titre
  function fixSound() {
    const playing = !audio.paused;
    try { if (FX.pre) { FX.pre.close(); FX.pre = null; } } catch {}
    if (ORB.on) orbSet(false);
    if (FX.ctx) { FX.enabled = false; store.set("fx", false); fxTeardown(); } else audio.swapElement();
    setTimeout(() => { audio.play().catch(() => {}); }, 350);
    toast(playing ? "Son réinitialisé : lecteur direct, sans effets" : "Son réinitialisé : appuie sur lecture");
  }
  function togglePlay() {
    if (!audio.src) { const l = S.ctx.hero || S.all; if (l && l.length) startQueue(l, 0); return; }
    if (audio.paused && S.dedicVoice) { S.dedicVoice = false; playWithVoice("dedic"); return; }
    if (audio.paused) resumePlay(); else pauseByUser();
  }
  // Reprise fiable après une pause (écran verrouillé, appli mise en arrière-plan) :
  // 1. on réveille le moteur audio s'il a été suspendu par le téléphone ;
  // 2. si le son ne repart pas dans les 2,5 s (téléphone qui a vidé la mémoire du titre, réseau coupé entre-temps),
  //    on recharge le titre au même endroit et on relance, sans que l'auditeur ait à refaire quoi que ce soit.
  function resumePlay() {
    fxResume();
    if (FX.ctx && FX.ctx.state !== "running") FX.ctx.resume().catch(() => {});
    if (audio.isExternal) { audio.play(); return; }
    const src = audio.el.getAttribute("src"), t0 = audio.currentTime || 0, el = audio.el; let ok = false;
    const mark = () => { ok = true; }; el.addEventListener("playing", mark, { once: true });
    audio.play().catch(() => {});
    clearTimeout(S.resumeTimer);
    S.resumeTimer = setTimeout(() => {
      el.removeEventListener("playing", mark);
      if (ok || !src || audio.el !== el || audio.el.getAttribute("src") !== src || intentAt > Date.now() - 2500) return;
      if (!audio.paused && audio.currentTime > t0 + .3) return;             // ça joue bien, rien à faire
      el.addEventListener("loadedmetadata", () => { try { el.currentTime = t0; } catch {} el.play().catch(() => {}); }, { once: true });
      el.src = src; el.load();
      if (FX.ctx && FX.ctx.state !== "running") FX.ctx.resume().catch(() => {});
    }, 2500);
  }
  // Démarrage rapide : on prépare d'avance la fin des fichiers MP4 de Suno (leur sommaire) pour le titre à la une
  // et les deux titres suivants de la file. Le service worker la sert ensuite immédiatement au lecteur.
  const warmDone = new Set();
  async function warmTrack(t) {
    try {
      if (!t || !t.audio_url || ["soundcloud", "youtube"].includes(t.source) || !("caches" in window)) return;
      const url = playable(t.audio_url); if (!/^https:\/\/cdn\d?\.suno\.ai\//.test(url) || warmDone.has(url) || warmDone.size > 60) return;
      const c = navigator.connection; if (c && (c.saveData || /(^|-)2g/.test(c.effectiveType || ""))) return;
      warmDone.add(url);
      const cache = await caches.open("ecrin-warm-v1"), key = url + "?doze-tail";
      if (await cache.match(key)) return;
      const h = await fetch(url, { headers: { Range: "bytes=0-1" }, mode: "cors" });
      const tot = +((h.headers.get("content-range") || "").split("/")[1] || 0); if (!tot) return;
      const start = Math.max(0, tot - 196608), r = await fetch(url, { headers: { Range: `bytes=${start}-${tot - 1}` }, mode: "cors" });
      if (r.status !== 206) return;
      const body = await r.arrayBuffer();
      await cache.put(key, new Response(body, { headers: { "Content-Type": "video/mp4", "X-Start": String(start), "X-Total": String(tot) } }));
      const keys = await cache.keys(); for (const k of keys.slice(0, Math.max(0, keys.length - 40))) cache.delete(k);
    } catch {}
  }
  function warmUpcoming() { const ids = S.order.slice(S.pos + 1, S.pos + 3); ids.forEach(i => warmTrack(S.queue[i])); }
  function renderQueue() {
    const ol = $("np-queue");
    const upcoming = S.order.slice(S.pos + 1, S.pos + 31).map(i => ({ t: S.queue[i], k: i }));
    const mode = S.shuffle && S.queue.length > 2 ? `<li class="q-mode"><span>${S.pureShuffle ? "🎲 <b>Hasard pur</b> : mélange totalement au hasard" : "🔀 <b>Aléatoire DOZE</b> : artistes alternés, sons écoutés récemment à la fin"}</span><button type="button" data-shuffle-mode>${S.pureShuffle ? "Aléatoire DOZE" : "Hasard pur"}</button></li>` : "";
    // 6.19.16 : « Déjà écoutés » — les 5 titres précédents de la session, touchables pour revenir en arrière (Spotify GB)
    const past = [];
    for (let p = Math.max(0, S.pos - 5); p < S.pos; p++) { const t = S.queue[S.order[p]]; if (t) past.push({ t, p }); }
    const pastHtml = past.length ? `<li class="q-head">Déjà écoutés</li>` + past.map(({ t, p }) => `<li class="q-past" data-q="${p}" title="Réécouter">${imgTag(t)}<span><b>${esc(t.title)}</b><i>${esc(t.artist)}</i></span></li>`).join("") + `<li class="q-head">À suivre</li>` : "";
    ol.innerHTML = mode + pastHtml + (upcoming.length ? upcoming.map(({ t }, j) => `<li data-q="${S.pos + 1 + j}">${imgTag(t)}<span><b>${esc(t.title)}</b><i>${esc(t.artist)}</i></span></li>`).join("")
      : `<li class="q-empty">${S.repeat === "all" ? "La liste reprendra au début." : radioOn ? "📻 La Radio DOZE prendra le relais avec des titres proches." : "Rien après ce titre."}</li>`)
      // Lecture automatique toujours visible et réversible en un appui (YouTube Music a retiré ce bouton : 1re plainte au Nigeria)
      + `<li class="q-auto"><span><b>♾️ Lecture automatique</b><small>${S.repeat === "all" ? "Désactivée tant que « répéter la liste » est actif." : radioOn ? "À la fin de la liste, la Radio DOZE enchaîne des titres proches." : "À la fin de la liste, la musique s'arrête."}</small></span><input type="checkbox" class="switch" data-autoplay aria-label="Lecture automatique" ${radioOn ? "checked" : ""}></li>`;
    // La liste s'ouvre sur « À suivre » ; les titres déjà écoutés restent au-dessus, en remontant.
    if (past.length) { const nx = ol.querySelectorAll(".q-head")[1]; if (nx) ol.scrollTop = nx.offsetTop - ol.offsetTop; }
  }
  $("np-queue").addEventListener("change", e => { const c = e.target.closest("[data-autoplay]"); if (!c) return;
    radioOn = c.checked; store.set("radio", radioOn); renderQueue(); toast(radioOn ? "Lecture automatique : la Radio DOZE enchaînera à la fin de la liste" : "Lecture automatique coupée : la musique s'arrêtera à la fin de la liste"); });
  $("np-queue").addEventListener("click", e => { if (e.target.closest("[data-shuffle-mode]")) { S.pureShuffle = !S.pureShuffle; store.set("pureShuffle", S.pureShuffle); if (S.queue.length) buildOrder(S.order[S.pos]); renderQueue(); toast(S.pureShuffle ? "Hasard pur : mélange totalement au hasard" : "Aléatoire DOZE : artistes alternés, sons récents à la fin"); return; } const li = e.target.closest("[data-q]"); if (li) { S.pos = +li.dataset.q; playCurrent(); } });

  // ---------- modes ----------
  function setShuffle(on) { S.shuffle = on; store.set("shuffle", on); if (S.queue.length) buildOrder(S.order[S.pos]); syncModes(); renderQueue(); }
  function syncModes() {
    document.querySelectorAll("#b-shuffle, [data-act=shuffle]").forEach(b => b.setAttribute("aria-pressed", S.shuffle));
    document.querySelectorAll("#b-repeat, [data-act=repeat]").forEach(b => { b.setAttribute("aria-pressed", S.repeat !== "off"); b.querySelector(".badge").hidden = S.repeat !== "one"; b.title = { off: "Répéter : non", all: "Répéter : toute la liste", one: "Répéter : ce titre" }[S.repeat]; });
    // iPhone : l'élément audio tourne toujours en boucle, pour que « ended » ne ferme jamais la session audio
    // (écran verrouillé) ; le retour à 0:00 est détecté plus bas et déclenche le titre suivant.
    audio.loop = S.repeat === "one" || isIOS;
  }
  const actions = {
    play: togglePlay, next: () => next(false), prev,
    shuffle: () => { setShuffle(!S.shuffle); toast(S.shuffle ? "Lecture aléatoire activée" : "Lecture dans l'ordre"); },
    repeat: () => { S.repeat = { off: "all", all: "one", one: "off" }[S.repeat]; store.set("repeat", S.repeat); syncModes(); renderQueue(); toast({ off: "Répétition désactivée", all: "Toute la liste en boucle", one: "Ce titre en boucle" }[S.repeat]); }
  };
  $("b-play").onclick = actions.play; $("b-next").onclick = actions.next; $("b-prev").onclick = actions.prev;
  $("b-shuffle").onclick = actions.shuffle; $("b-repeat").onclick = actions.repeat;
  document.querySelectorAll("[data-act]").forEach(b => b.onclick = () => actions[b.dataset.act]());
  $("b-like").onclick = $("np-like").onclick = () => { const t = current(); if (t) toggleFav(t.id); };
  $("vol").oninput = e => { audio.volume = +e.target.value; store.set("vol", audio.volume); };
  $("np-share").onclick = () => { const t = current(); if (t) share(t); };
  $("np-artist").onclick = () => { const t = current(); if (t) go("artiste", t.artist); };

  // ---------- plein écran ----------
  function openNP() { if (!current()) return; $("np").hidden = false; renderQueue(); startHalo(); requestAnimationFrame(placeExt); renderLyr(true); requestAnimationFrame(drawWave); }
  function closeNP() { $("np").hidden = true; closeSheet(); placeExt(); }
  $("np").addEventListener("scroll", placeExt, { passive: true });
  $("p-open").onclick = openNP; $("b-queue").onclick = openNP; $("np-close").onclick = closeNP;
  document.addEventListener("keydown", e => {
    if (e.key === "Escape") { closeNP(); closeMenu(); }
    if (e.target.matches("input, textarea")) return;
    if (e.code === "Space" && !e.target.closest("button, [data-ctx], a")) { e.preventDefault(); togglePlay(); }
  });

  // ---------- minuteur de sommeil ----------
  function setSleep(v) {
    S.sleepEnd = false; S.sleepAt = 0;
    if (v === "end") S.sleepEnd = true;
    else if (v !== "off") S.sleepAt = Date.now() + (+v) * 60000;
    updateSleepBadge();
    toast(v === "off" ? "Minuteur désactivé" : v === "end" ? "Arrêt à la fin de ce titre" : `Arrêt dans ${v} minutes`);
  }
  function updateSleepBadge() {
    const b = $("sleep-badge");
    if (S.sleepEnd) { b.hidden = false; b.textContent = "fin"; }
    else if (S.sleepAt) { b.hidden = false; b.textContent = Math.max(1, Math.ceil((S.sleepAt - Date.now()) / 60000)) + "'"; }
    else b.hidden = true;
    $("b-sleep").setAttribute("aria-pressed", !b.hidden);
  }
  $("b-sleep").onclick = e => openMenu(e.currentTarget, null, `<button type="button" data-a="sleep-15">Dans 15 minutes</button><button type="button" data-a="sleep-30">Dans 30 minutes</button><button type="button" data-a="sleep-60">Dans 1 heure</button><button type="button" data-a="sleep-end">À la fin du titre</button><div class="sep"></div><button type="button" data-a="sleep-off">Désactiver</button>`);
  setInterval(() => {
    if (!S.sleepAt) { if (S.fading) { S.fading = false; setOutVolume(1); } return; }
    const left = S.sleepAt - Date.now();
    if (left <= 30000 && left > 0) { S.fading = true; setOutVolume(left / 30000); }    // fondu doux sur les 30 dernières secondes
    if (left <= 0) { S.sleepAt = 0; pauseByUser(); S.fading = false; setTimeout(() => setOutVolume(1), 500); toast("Bonne nuit. Minuteur terminé."); }
    updateSleepBadge();
  }, 1000);

  // ---------- progression ----------
  let seeking = false;
  for (const id of ["seek", "np-seek"]) {
    $(id).addEventListener("input", e => { seeking = true; const t = e.target.value / 1000 * audio.duration; $("t-cur").textContent = $("np-cur").textContent = fmt(t); });
    $(id).addEventListener("change", e => { if (isFinite(audio.duration)) audio.currentTime = e.target.value / 1000 * audio.duration; seeking = false; });
  }
  audio.addEventListener("timeupdate", () => {
    if (isFinite(audio.duration)) {
      const r = audio.currentTime / audio.duration;
      $("mini-bar").style.width = (r * 100) + "%";
      if (!seeking) { $("seek").value = $("np-seek").value = Math.round(r * 1000); $("t-cur").textContent = $("np-cur").textContent = fmt(audio.currentTime); }
    }
    if (!S.counted && audio.currentTime > 30) {
      S.counted = true;
      const t = current();
      if (t && sb && !t.trend) {
        // Avec l'identifiant anonyme de l'appareil (auditeurs uniques, mise à jour 8) ; sinon, ancienne forme
        const args = S.hasV2 ? { track: t.id, p_country: myCountry() } : { track: t.id };
        const call = withDev => sb.rpc("count_play", withDev ? { ...args, p_device: device } : args);
        call(S.hasV2 && !S.noPlayDev).then(r => { if (r.error && !S.noPlayDev && S.hasV2) { S.noPlayDev = true; return call(false); } return r; }).then(r => { if (r && !r.error) t.plays++; });
      }
    }
  });
  audio.addEventListener("loadedmetadata", () => { $("t-dur").textContent = $("np-dur").textContent = fmt(audio.duration); if (S.lyr && !S.lyr.timed) { S.lyr.estimated = false; estimateTimes(S.lyr, audio.duration); S.lyrIdx = -1; } });
  audio.addEventListener("timeupdate", syncLyr);
  function syncPlayIcons() { document.querySelectorAll(".i-play").forEach(i => i.toggleAttribute("hidden", !audio.paused)); document.querySelectorAll(".i-pause").forEach(i => i.toggleAttribute("hidden", audio.paused)); document.querySelectorAll("#b-play, [data-act=play]").forEach(b => b.title = audio.paused ? "Lecture" : "Pause"); refreshCurrent(); }
  audio.addEventListener("play", syncPlayIcons); audio.addEventListener("pause", syncPlayIcons);
  audio.addEventListener("unavailable", () => {
    const t = current(); if (!t) return;
    blockedHere.add(t.id); store.set("scBlocked", [...blockedHere]);
    toast(`« ${t.title} » n'est pas disponible dans ton pays. Titre suivant…`);
    setTimeout(() => { if (current() && current().id === t.id) next(true); if (S.view === "accueil") { const y = $("main").scrollTop; render(); $("main").scrollTop = y; } }, 1200);
  });
  // iPhone (élément en boucle) : un saut de la fin vers 0:00 sans action de l'auditeur = le titre est fini.
  { let lastT = 0;
    audio.addEventListener("timeupdate", () => {
      const t = audio.currentTime, d = audio.duration;
      if (isIOS && !S.sigPlaying && !audio.isExternal && S.repeat !== "one" && isFinite(d) && d > 5 && lastT > d - 1.5 && t < 1.5 && Date.now() - (audio.lastSeek || 0) > 1500) { lastT = 0; next(true); return; }
      lastT = t;
    });
    audio.addEventListener("loadedmetadata", () => { lastT = 0; }); }
  audio.addEventListener("ended", () => { if (S.sigPlaying) return; if (audio.isExternal && S.repeat === "one") { audio.currentTime = 0; audio.play(); return; } next(true); });
  audio.addEventListener("error", () => {
    if (S.sigPlaying) return;
    // Secours Suno : MP4 refusé → .m4a avec CORS → .m4a en lecture directe ; ensuite seulement on passe au suivant.
    // (Le .m4a CloudFront de Suno est chiffré depuis décembre 2026 : inutilisable, on ne s'en sert plus.)
    const t = current(), sid = !audio.isExternal && !S.baked && sunoIdOf(t);
    // Suno refuse la lecture directe : on passe à son lecteur officiel intégré (et les titres suivants y vont directement)
    if (sid && !audio.isExternal) {
      store.set("sunoEmbed", Date.now()); if (FX.ctx) fxTeardown();
      audio.src = "https://suno.com/embed/" + sid; document.querySelector(".np-art").classList.add("is-ext"); $("np").classList.add("np-suno"); openNP();
      toast("Lecture avec le lecteur officiel de Suno : touche ▶ dans le lecteur."); return;
    }
    // Dernier recours : le robot DOZE (Supabase) copie le son dans le stockage DOZE et répare le titre pour tout le monde
    if (sid && cfg.supabaseUrl && !(S.copyTried ||= {})[sid]) {
      S.copyTried[sid] = 1; toast("Récupération du son de ce titre…");
      fetch(`${cfg.supabaseUrl}/functions/v1/suno-sync?copy=${sid}`, { method: "POST", headers: { apikey: cfg.supabaseAnonKey, Authorization: "Bearer " + cfg.supabaseAnonKey } })
        .then(r => r.ok ? r.json() : null).catch(() => null).then(j => {
          const c = current();
          if (j && typeof j.url === "string" && /\/storage\/v1\/object\/public\/songs\//.test(j.url) && c && sunoIdOf(c) === sid) {
            c.audio_url = j.url; const o = byId(c.id); if (o) o.audio_url = j.url;
            audio.src = j.url; fxResume(); audio.play().catch(() => {}); toast("Son récupéré ✓");
          } else if (c && sunoIdOf(c) === sid) skipUnplayable();
        });
      return;
    }
    if (audio.src) skipUnplayable();
  });
  // Titre illisible : on passe au suivant, mais après 3 échecs d'affilée on s'arrête et on explique (pas de boucle sans fin)
  function skipUnplayable() {
    S.failRun = (S.failRun || 0) + 1;
    if (S.failRun >= 3) { S.failRun = 0; pauseByUser(); toast("Suno bloque la lecture de ses sons en ce moment. Tes titres téléchargés restent écoutables dans ta Bibliothèque."); return; }
    toast("Ce titre ne se lit pas pour le moment (Suno ne le sert plus). Passage au suivant."); setTimeout(() => next(true), 900);
  }
  audio.addEventListener("playing", () => { S.failRun = 0; });
  audio.addEventListener("playing", () => {
    if (!String(audio.src).startsWith(SUNO_ALT)) return;
    if (Date.now() - cdn1Dead > 864e5) { cdn1Dead = Date.now(); store.set("cdn1Dead", cdn1Dead); }
    if (cfCors === null && audio.el.crossOrigin) { cfCors = true; store.set("cfCors", true); }
  });
  if ("mediaSession" in navigator) {
    const ms = navigator.mediaSession;
    // iOS ignore les commandes enregistrées avant que la lecture ait vraiment démarré et affiche alors ses boutons
    // « ±10 s » : on les réenregistre à chaque démarrage (événement « playing »), comme le font les lecteurs web qui marchent.
    const handlers = () => {
      const on = (a, f) => { try { ms.setActionHandler(a, f); } catch {} };
      on("play", () => resumePlay()); on("pause", () => pauseByUser());
      on("nexttrack", () => next(false)); on("previoustrack", () => prev());
      on("seekto", d => { audio.currentTime = d.seekTime; });
      // Pas de boutons « ±10 s » : sur iPhone ils remplacent précédent / suivant sur l'écran verrouillé.
      on("seekbackward", null); on("seekforward", null);
      on("stop", () => pauseByUser());
    };
    handlers(); audio.addEventListener("playing", handlers); audio.addEventListener("play", handlers);
    // Barre de progression sur l'écran verrouillé et l'écran de la voiture
    const pos = () => { try { if (isFinite(audio.duration) && audio.duration > 0) ms.setPositionState({ duration: audio.duration, position: Math.min(audio.currentTime, audio.duration), playbackRate: audio.playbackRate || 1 }); } catch {} };
    ["loadedmetadata", "play", "pause"].forEach(ev => audio.addEventListener(ev, pos));
    audio.addEventListener("play", () => { ms.playbackState = "playing"; }); audio.addEventListener("pause", () => { ms.playbackState = "paused"; });
    let lastPos = 0; audio.addEventListener("timeupdate", () => { const n = Date.now(); if (n - lastPos > 5000) { lastPos = n; pos(); } });
  }

  // ---------- publication ----------
  let pubMode = "link", pvUrl;
  // Relais Supabase « suno-import » : lit les pages publiques de Suno à la place du navigateur.
  async function relay(type, id, extra = "") {
    if (!cfg.supabaseUrl) return null;
    try {
      // Le nom du relais dépend de la façon dont il a été créé sur Supabase (minuscules ou majuscules).
      const names = [store.get("relay", "suno-import"), "suno-import", "SUNO-IMPORT"].filter((v, i, x) => x.indexOf(v) === i);
      // Un nom inexistant fait échouer la pré-vérification du navigateur : on essaie alors le suivant.
      let r = null;
      for (const n of names) {
        try { r = await fetch(`${cfg.supabaseUrl}/functions/v1/${n}?type=${type}&id=${id}${extra}`, { headers: { apikey: cfg.supabaseAnonKey, Authorization: "Bearer " + cfg.supabaseAnonKey } }); }
        catch { r = null; continue; }
        if (r.status !== 404) { store.set("relay", n); break; }
      }
      if (!r) return { error: "network" };
      if (!r.ok) return { error: r.status };
      return await r.json();
    } catch { return { error: "network" }; }
  }
  // Vérifie qu'une adresse audio se lit vraiment dans ce navigateur.
  function probeUrl(url, ms = 12000) {
    return new Promise(res => {
      const a = new Audio(); a.crossOrigin = "anonymous"; a.preload = "metadata"; a.muted = true;
      let done = false; const end = ok => { if (done) return; done = true; a.removeAttribute("src"); res(ok); };
      a.onloadedmetadata = () => end(true); a.onerror = () => end(false); setTimeout(() => end(false), ms);
      a.src = url;
    });
  }
  // Paroles Suno : on retire le bloc de consignes de style placé en tête ([Style] …).
  function cleanSunoLyrics(text) {
    if (!text) return null;
    const out = []; let skip = false;
    for (const line of String(text).split(/\r?\n/)) {
      const t = line.trim();
      if (/^\[\s*(style|styles|genre|instruments?)\b[^\]]*\]$/i.test(t)) { skip = true; continue; }
      if (/^\[[^\]]+\]$/.test(t)) skip = false;
      if (!skip) out.push(line);
    }
    const r = out.join("\n").trim();
    return r ? r.slice(0, 8000) : null;
  }
  // Pour une chanson Suno : seule la version publique (MP4) est utilisée. Le relais sert à savoir
  // si la chanson est privée et à récupérer titre, pochette et paroles.
  async function sunoPlayable(id, info) {
    if (!info) { const r = await relay("song", id); info = r && r.songs && r.songs[0]; }
    if (await probeUrl(sunoAudio(id))) return { url: sunoAudio(id), info };
    if (info && !info.isPublic) return { error: "private", info };
    // Nouvelles chansons Suno sans vidéo MP4 publique : le robot DOZE copie leur son (.m4a) dans le stockage DOZE.
    if (cfg.supabaseUrl) {
      try {
        const r = await fetch(`${cfg.supabaseUrl}/functions/v1/suno-sync?copy=${id}`, { method: "POST", headers: { apikey: cfg.supabaseAnonKey, Authorization: "Bearer " + cfg.supabaseAnonKey } });
        const j = r.ok ? await r.json() : null;
        if (j && typeof j.url === "string" && corsOk(j.url) && await probeUrl(j.url)) return { url: j.url, info };
      } catch {}
    }
    return { error: "nosound", info };
  }

  // Liens SoundCloud / YouTube : normalisation vers une forme unique
  function parseExt(input) {
    const raw = String(input || "").trim(); let u; try { u = new URL(raw); } catch { return null; }
    const h = u.hostname.replace(/^(www\.|m\.|music\.)/, "");
    if (h === "youtu.be") { const id = u.pathname.slice(1, 12); return /^[\w-]{11}$/.test(id) ? { kind: "youtube", id, url: "https://www.youtube.com/watch?v=" + id } : null; }
    if (h === "youtube.com") {
      const id = u.searchParams.get("v") || (u.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]{11})/) || [])[1];
      return id && /^[\w-]{11}$/.test(id) ? { kind: "youtube", id, url: "https://www.youtube.com/watch?v=" + id } : null;
    }
    if (h === "on.soundcloud.com") return { short: true };
    if (h === "soundcloud.com") {
      const parts = u.pathname.split("/").filter(Boolean);
      if (parts.length < 2 || parts.length > 3 || ["sets", "likes", "reposts", "tracks", "albums"].includes(parts[1])) return null;
      if (!parts.every(p => /^[A-Za-z0-9_-]+$/.test(p))) return null;
      return { kind: "soundcloud", url: "https://soundcloud.com/" + parts.join("/") };
    }
    return null;
  }
  async function oembed(p) {
    const api = p.kind === "youtube" ? `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(p.url)}` : `https://soundcloud.com/oembed?format=json&url=${encodeURIComponent(p.url)}`;
    try { const r = await fetch(api); if (!r.ok) return null; return await r.json(); } catch { return null; }
  }

  function bindPublish() {
    document.querySelectorAll("[data-mode]").forEach(b => b.onclick = () => { pubMode = b.dataset.mode; render(); });
    const msg = (text, kind = "") => { const el = $("form-msg"); el.textContent = text; el.className = "form-msg " + kind; };
    // Vérifie que Suno sert vraiment le son avant d'autoriser la publication.
    const probe = { id: null, state: null, wait: null, url: null, info: null };
    function probeSuno(id) {
      if (probe.id === id) return;
      Object.assign(probe, { id, state: "pending", url: null, info: null });
      probe.wait = sunoPlayable(id).then(r => {
        if (probe.id !== id) return;
        probe.info = r.info || null;
        if (r.url) { probe.url = r.url; probe.state = "ok"; } else probe.state = r.error === "private" ? "private" : "fail";
        if (r.info) {
          if (!$("f-title").value && r.info.title) { $("f-title").value = r.info.title.slice(0, 120); }
          if (!$("f-lyrics").value && r.info.lyrics) $("f-lyrics").value = cleanSunoLyrics(r.info.lyrics) || "";
          update();
        }
        showProbe();
      });
      showProbe();
    }
    function showProbe() {
      if (pubMode !== "link") return;
      if (probe.state === "pending") msg("Vérification du son chez Suno…");
      else if (probe.state === "ok") msg("Son vérifié : ta chanson est prête à être publiée.", "ok");
      else if (probe.state === "private") msg("Cette chanson est privée sur Suno. Rends-la publique (⋯ › Visibilité › Publique), puis recolle le lien.", "err");
      else if (probe.state === "fail") msg("Suno ne rend pas encore ce son public. Sur Suno, rends la chanson publique (⋯ › Visibilité › Publique), attends quelques minutes puis recolle le lien. Sinon, choisis « Fichier audio » et envoie le fichier (Suno : ⋯ › Télécharger › MP3).", "err");
    }
    let extInfo = { url: null, meta: null };
    async function extPreview(p) {
      if (extInfo.url === p.url) return;
      extInfo = { url: p.url, meta: null };
      msg("Lecture des informations…");
      const m = await oembed(p);
      if (extInfo.url !== p.url) return;
      extInfo.meta = m;
      const img = $("pv-cover");
      const thumb = p.kind === "youtube" ? `https://i.ytimg.com/vi/${p.id}/hqdefault.jpg` : m && m.thumbnail_url;
      if (thumb) { img.src = thumb; img.hidden = false; }
      if (m) {
        if (!$("f-title").value && m.title) $("f-title").value = String(m.title).replace(/\s+by\s+.+$/i, "").slice(0, 120);
        if (!$("f-artist").value && m.author_name) $("f-artist").value = String(m.author_name).slice(0, 80);
        update();
      }
      msg(p.kind === "youtube" ? "Lien YouTube reconnu. La vidéo sera lue avec le lecteur YouTube." : "Lien SoundCloud reconnu. Le titre sera lu avec le lecteur SoundCloud.", "ok");
    }
    function update() {
      const a = $("pv-audio"), img = $("pv-cover");
      if (pvUrl) { URL.revokeObjectURL(pvUrl); pvUrl = null; }
      $("pv-title").textContent = $("f-title").value.trim() || "Aperçu";
      $("pv-artist").textContent = $("f-artist").value.trim() || "Ta pochette et ton son apparaîtront ici";
      if (pubMode === "link") {
        const p = parseSuno($("f-link").value);
        if (p && p.id) { probeSuno(p.id); if (a.dataset.id !== p.id) { a.src = sunoAudio(p.id); a.dataset.id = p.id; } img.src = sunoCover(p.id); img.hidden = false; a.hidden = false; img.onerror = () => { img.src = `https://cdn2.suno.ai/image_${p.id}.jpeg`; img.onerror = null; }; showProbe(); return; }
        if (p && p.short) msg("Ce lien court ne contient pas l'identifiant de la chanson. Ouvre-le dans ton navigateur, puis copie l'adresse complète (suno.com/song/…).", "err");
        img.hidden = true; a.hidden = true; a.removeAttribute("src"); delete a.dataset.id; return;
      }
      if (pubMode === "ext") {
        a.hidden = true;
        const p = parseExt($("f-ext").value);
        if (p && p.short) { msg("Ce lien court SoundCloud ne peut pas être lu. Ouvre-le, puis copie l'adresse complète (soundcloud.com/artiste/titre).", "err"); return; }
        if (p && p.url) { extPreview(p); return; }
        if ($("f-ext").value.trim()) msg("Ce lien n'est pas reconnu. Colle le lien d'un titre SoundCloud ou d'une vidéo YouTube.", "err");
        img.hidden = true; return;
      }
      const f = $("f-audio").files[0];
      if (f) { pvUrl = URL.createObjectURL(f); a.src = pvUrl; a.hidden = false; const c = $("f-cover").files[0]; if (c) { img.src = URL.createObjectURL(c); img.hidden = false; } else img.hidden = true; }
      else { a.hidden = true; img.hidden = true; }
    }
    ["f-link", "f-ext", "f-title", "f-artist"].forEach(id => $(id).addEventListener("input", update));
    let PL = null;
    async function loadPlaylist() {
      const v = $("f-pl").value.trim().replace(/[.,;:!?)\]]+$/, "");   // ponctuation collée par erreur en fin de lien
      const m = /suno\.(?:com|ai)\/playlist\/([0-9a-f-]{36})/i.exec(v), hm = /suno\.(?:com|ai)\/@([A-Za-z0-9_.-]{1,40})/i.exec(v) || /^@([A-Za-z0-9_.-]{1,40})$/.exec(v);
      const box = $("pl-box");
      if (!m && !hm) { box.innerHTML = v ? `<p class="form-msg err">Colle un lien de playlist (suno.com/playlist/…) ou de profil (suno.com/@ton-pseudo).</p>` : ""; PL = null; return; }
      const key = m ? m[1].toLowerCase() : "@" + hm[1].toLowerCase();
      if (PL && PL.id === key) return;
      PL = { id: key, songs: null };
      box.innerHTML = `<p class="form-msg">${m ? "Lecture de la playlist" : "Lecture du profil"} chez Suno…</p>`;
      const r = m ? await relay("playlist", key) : await relay("profile", "", "&handle=" + encodeURIComponent(hm[1]));
      if (!PL || PL.id !== key) return;
      if (!r || r.error || !r.songs) { box.innerHTML = `<p class="form-msg err">${r && r.error === 404 ? "Le relais DOZE n'est pas encore installé sur Supabase." : r && r.error === 400 && !m ? "Le relais doit être mis à jour pour lire les profils (voir le guide)." : "Impossible de lire ce lien. Vérifie qu'il est public sur Suno, puis réessaie."}</p>`; PL = null; return; }
      if (!r.songs.length) { box.innerHTML = `<p class="form-msg err">${m ? "Cette playlist ne contient aucune chanson lisible." : "Aucune chanson publique trouvée sur ce profil, ou le relais doit être mis à jour pour lire les profils."}</p>`; PL = null; return; }
      PL.title = r.title; PL.songs = r.songs;
      const have = new Set(S.all.map(t => t.suno_id).filter(Boolean));
      if (!$("f-artist").value && r.songs[0] && r.songs[0].artist) $("f-artist").value = r.songs[0].artist;
      box.innerHTML = `<div class="pl-head"><strong>${esc(r.title || "Playlist")}</strong><span>${plural(r.songs.length, "chanson")} · ${r.songs.filter(x => x.isPublic && !have.has(x.id)).length} à importer</span></div>
        <ul class="pl-list">${r.songs.map(x => { const ok = x.isPublic && !have.has(x.id);
          return `<li class="${ok ? "" : "off"}"><label><input type="checkbox" data-pl="${x.id}" ${ok ? "checked" : "disabled"}>${x.cover ? `<img src="${esc(x.cover)}" alt="" loading="lazy">` : ""}<span><b>${esc(x.title || "Sans titre")}</b><i>${have.has(x.id) ? "Déjà sur DOZE" : x.isPublic ? (x.duration ? fmt(x.duration) : "") + (x.lyrics ? " · paroles incluses" : "") : "Privée sur Suno : rends-la publique pour l'importer"}</i></span></label></li>`; }).join("")}</ul>`;
      PL.handle = hm ? hm[1].toLowerCase() : null;
      if (PL.handle && S.user) box.insertAdjacentHTML("beforeend", `<label class="check follow-check"><input id="f-follow" type="checkbox" checked><span>🔄 <b>Mettre à jour chaque matin</b> : tes nouvelles chansons publiques sur Suno seront ajoutées toutes seules à DOZE. <small>Tu peux arrêter à tout moment depuis « Mon compte ».</small></span></label>`);
      const priv = r.songs.filter(x => !x.isPublic).length;
      if (priv) box.insertAdjacentHTML("beforeend", `<p class="sheet-note pl-note">${priv === r.songs.length ? "Toutes les chansons sont privées." : plural(priv, "chanson") + " privée" + (priv > 1 ? "s" : "") + "."} Attention : sur Suno, rendre la <b>playlist</b> publique ne rend pas ses <b>chansons</b> publiques. Pour chaque chanson, touche le <b>⋯</b> à sa droite puis <b>Make public</b>, attends quelques minutes et recolle le lien.</p>`);
      $("submit").textContent = "Importer la sélection";
    }
    $("f-pl").addEventListener("input", () => { clearTimeout(S.plT); S.plT = setTimeout(loadPlaylist, 400); });
    async function importPlaylist() {
      const artist = $("f-artist").value.trim(), genre = $("f-genre").value.trim() || null, made = $("f-made").value.trim().slice(0, 40) || "Suno";
      if (!PL || !PL.songs) { msg("Colle d'abord le lien d'une playlist Suno.", "err"); return; }
      const ids = [...document.querySelectorAll("[data-pl]:checked")].map(c => c.dataset.pl);
      const follow = !!(PL.handle && S.user && $("f-follow") && $("f-follow").checked);
      if (!ids.length && !follow) { msg("Coche au moins une chanson publique à importer.", "err"); return; }
      if (!artist) { msg("Indique ton nom d'artiste.", "err"); return; }
      if (!$("f-rights").checked) { msg("Coche la case pour confirmer que tu as le droit de diffuser ces chansons.", "err"); return; }
      const btn = $("submit"); btn.disabled = true;
      let okN = 0; const fails = [];
      for (const [k, id] of ids.entries()) {
        const x = PL.songs.find(s2 => s2.id === id);
        msg(`Import ${k + 1} / ${ids.length} : « ${x.title} »…`);
        const pr = await sunoPlayable(id, x);
        if (!pr.url) { fails.push(x.title); continue; }
        const row = { title: (x.title || "Sans titre").slice(0, 120), artist, genre, source: "suno", suno_id: id, audio_url: pr.url, cover_url: x.cover || sunoCover(id) };
        const ly = cleanSunoLyrics(x.lyrics); if (ly && S.hasV2) row.lyrics = ly;
        if (S.hasV3) { row.ai = true; row.made_with = made; }
        const key = uuid(); if (S.hasV4) row.edit_key = key;
        const { data: ins, error } = await sb.from("tracks").insert(row).select("id");
        if (error) { fails.push(x.title + (error.code === "23505" ? " (déjà sur DOZE)" : "")); continue; }
        if (S.hasV4 && ins && ins[0]) { owned[ins[0].id] = key; store.set("owned", owned); }
        okN++;
      }
      store.set("artist", artist);
      let followMsg = "";
      if (follow) {
        const { error: fe } = await sb.from("suno_follows").upsert({ user_id: S.user.id, handle: PL.handle, artist: artist.slice(0, 80), genre, made_with: made, active: true }, { onConflict: "user_id,handle" });
        followMsg = fe ? " (La mise à jour automatique n'a pas pu être activée : la mise à jour 10 de la base doit être faite.)" : " 🔄 Ton profil sera vérifié chaque matin.";
      }
      btn.disabled = false;
      const summary = `${plural(okN, "chanson")} importée${okN > 1 ? "s" : ""}.${followMsg}${fails.length ? " Pas encore de son public chez Suno pour : " + fails.join(", ") + ". Réessaie dans quelques minutes." : ""}`;
      msg(summary, okN ? "ok" : "err"); toast(summary);
      if (okN) { await load(); setTimeout(() => go("artiste", artist), 1600); }
    }
    $("f-audio").addEventListener("change", () => { const f = $("f-audio").files[0]; if (f && !$("f-title").value) $("f-title").value = f.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim().slice(0, 120); update(); });
    $("f-cover").addEventListener("change", update);
    update();

    $("add-form").addEventListener("submit", async e => {
      e.preventDefault();
      if (!sb) { msg("L'appli n'est pas encore reliée à sa base de données.", "err"); return; }
      if (pubMode === "pl") { importPlaylist(); return; }
      const title = $("f-title").value.trim(), artist = $("f-artist").value.trim(), genre = $("f-genre").value.trim() || null;
      const lyrics = $("f-lyrics").value.trim() || null, made = $("f-made").value.trim().slice(0, 40) || null, ai = pubMode === "link" || $("f-ai").checked;
      if (!title || !artist) { msg("Indique le titre et ton nom d'artiste.", "err"); return; }
      if (!$("f-rights").checked) { msg("Coche la case pour confirmer que tu as le droit de diffuser cette chanson.", "err"); return; }
      if (pubMode === "ext" && !S.hasV3) { msg("La publication par lien SoundCloud ou YouTube arrive très bientôt (mise à jour de la base en cours).", "err"); return; }
      const btn = $("submit"); btn.disabled = true;
      try {
        let row;
        if (pubMode === "link") {
          const p = parseSuno($("f-link").value);
          if (!p || !p.id) { msg(p && p.short ? "Utilise l'adresse complète suno.com/song/…" : "Colle le lien de ta chanson Suno (suno.com/song/…).", "err"); return; }
          probeSuno(p.id); if (probe.state === "pending") await probe.wait;
          if (probe.state !== "ok") { showProbe(); return; }
          row = { title, artist, genre, source: "suno", suno_id: p.id, audio_url: probe.url || sunoAudio(p.id), cover_url: (probe.info && probe.info.cover) || sunoCover(p.id) };
        } else if (pubMode === "ext") {
          const p = parseExt($("f-ext").value);
          if (!p || !p.url) { msg("Colle le lien d'un titre SoundCloud ou d'une vidéo YouTube.", "err"); return; }
          const m = extInfo.url === p.url ? extInfo.meta : await oembed(p);
          const cover = p.kind === "youtube" ? `https://i.ytimg.com/vi/${p.id}/hqdefault.jpg` : (m && m.thumbnail_url) || null;
          row = { title, artist, genre, source: p.kind, audio_url: p.url, cover_url: cover };
        } else {
          const f = $("f-audio").files[0];
          if (!f) { msg("Choisis le fichier audio de ta chanson.", "err"); return; }
          if (f.size > 15 * 1024 * 1024) { msg("Le fichier dépasse 15 Mo. Exporte-le en MP3 depuis ton appli.", "err"); return; }
          msg("Envoi du fichier…");
          const id = uuid();
          const ext = (f.name.split(".").pop() || "mp3").toLowerCase().slice(0, 4);
          const up = await sb.storage.from("songs").upload(`audio/${id}.${ext}`, f, { contentType: f.type || "audio/mpeg" });
          if (up.error) throw up.error;
          const audioUrl = sb.storage.from("songs").getPublicUrl(`audio/${id}.${ext}`).data.publicUrl;
          let coverUrl = null;
          const c = $("f-cover").files[0];
          if (c) {
            const cext = (c.name.split(".").pop() || "jpg").toLowerCase().slice(0, 4);
            const cu = await sb.storage.from("songs").upload(`covers/${id}.${cext}`, c, { contentType: c.type });
            if (!cu.error) coverUrl = sb.storage.from("songs").getPublicUrl(`covers/${id}.${cext}`).data.publicUrl;
          }
          row = { title, artist, genre, source: "upload", audio_url: audioUrl, cover_url: coverUrl };
        }
        if (lyrics && S.hasV2) row.lyrics = lyrics;
        if (S.hasV3) { row.ai = ai; row.made_with = made || (pubMode === "link" ? "Suno" : null); }
        msg("Publication…");
        const key = uuid();
        if (S.hasV4) row.edit_key = key;
        const { data: ins, error } = await sb.from("tracks").insert(row).select("id");
        if (error) { if (error.code === "23505") { msg("Cette chanson est déjà sur DOZE.", "err"); return; } throw error; }
        store.set("artist", artist);
        if (S.hasV4 && ins && ins[0]) { owned[ins[0].id] = key; store.set("owned", owned); }
        msg("Publiée ! Ta chanson est maintenant écoutable par tout le monde.", "ok"); toast("Publiée ! Ta chanson est maintenant écoutable par tout le monde.");
        await load();
        setTimeout(() => go("artiste", artist), 1200);
      } catch (err) {
        console.error(err);
        msg("La publication a échoué (" + (err.message || "erreur réseau") + "). Réessaie dans un instant.", "err");
      } finally { const b = $("submit"); if (b) b.disabled = false; }
    });
  }

  // ---------- catalogue toujours à jour ----------
  // L'appli restée ouverte (ou rangée en arrière-plan sur le téléphone) va chercher les nouveaux sons d'elle-même :
  // au retour sur l'écran et toutes les 5 minutes. Le titre en cours et la file d'attente ne sont pas touchés.
  async function refreshCatalog(force) {
    if (!sb || S.offlineMode || S.refreshing || (!force && Date.now() - (S.loadedAt || 0) < 60000)) return;
    S.refreshing = true;
    try {
      const cols = "id,title,artist,genre,source,suno_id,audio_url,cover_url,plays,likes,created_at" + (S.hasV3 ? ",ai,made_with,user_id" : "");
      const { data, error } = await sb.from("tracks").select(cols).order("created_at", { ascending: false }).limit(1000);
      if (error || !data) return;
      const known = new Set(S.all.map(t => t.id)), fresh = data.filter(t => !known.has(t.id));
      S.all = data.map(t => ({ likes: 0, ...t })); S.loadedAt = Date.now();
      const typing = document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
      if (fresh.length) {
        toast(fresh.length > 1 ? `🆕 ${fresh.length} nouveaux sons sur DOZE : ${fresh[0].title}…` : `🆕 Nouveau son sur DOZE : ${fresh[0].title}`);
        if (["accueil", "rechercher"].includes(S.view) && !typing) { const m = $("main"), y = m.scrollTop; render(); m.scrollTop = y; }
      }
    } finally { S.refreshing = false; }
  }
  if (window.__doze) window.__doze.refreshCatalog = refreshCatalog;
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refreshCatalog(); });
  window.addEventListener("focus", () => refreshCatalog());
  setInterval(() => { if (!document.hidden) refreshCatalog(true); }, 5 * 60000);

  // ---------- mise à jour automatique de l'appli ----------
  // Une appli installée peut garder l'ancienne version en mémoire. On vérifie la version publiée ; si elle a changé,
  // on recharge tout de suite quand rien ne joue, sinon on propose de mettre à jour d'un appui.
  // Rechargement qui passe par le réseau (le service worker sert sinon la page gardée sur le téléphone)
  function freshReload() { const u = new URL(location.href); u.searchParams.set("doze-fresh", Date.now()); location.replace(u.href); }
  { const u = new URL(location.href); if (u.searchParams.has("doze-fresh")) { u.searchParams.delete("doze-fresh"); window.history.replaceState(null, "", u.pathname + u.search + u.hash); } }
  async function checkUpdate() {
    try {
      const r = await fetch("./index.html?u=" + Date.now(), { cache: "no-store" }); if (!r.ok) return;
      const m = /app\.js\?v=([0-9.]+)/.exec(await r.text()); if (!m || m[1] === VERSION) return;
      const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration(); if (reg) await reg.update().catch(() => {});
      const tried = store.get("updTried", {});
      if (audio.paused && !(tried.v === m[1] && Date.now() - tried.at < 15 * 60000)) { store.set("updTried", { v: m[1], at: Date.now() }); setTimeout(freshReload, 800); return; }
      let b = $("upd-banner");
      if (!b) { b = document.createElement("button"); b.id = "upd-banner"; b.type = "button"; b.className = "upd-banner"; b.onclick = () => { store.set("updTried", { v: m[1], at: Date.now() }); freshReload(); }; document.body.appendChild(b); }
      b.textContent = `✨ Nouvelle version ${m[1]} disponible · Mettre à jour`;
    } catch {}
  }
  setTimeout(checkUpdate, 4000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) checkUpdate(); });
  setInterval(checkUpdate, 30 * 60000);

  // ---------- démarrage ----------
  const h0 = location.hash.slice(1);
  if (ROUTES.includes(h0)) S.view = h0;
  syncModes(); syncLike(); render();
  (async () => {
    loadTrends();
    await load();
    const adm = new URLSearchParams(location.search).get("admin");
    if (adm && sb) {
      const r = await sb.rpc("is_admin", { p_key: adm });
      window.history.replaceState(null, "", location.pathname + location.hash);
      if (r.data === true) { adminKey = adm; store.set("admin", adm); toast("Mode administrateur activé sur cet appareil"); } else toast("Clé administrateur invalide");
    }
    const plId = new URLSearchParams(location.search).get("p");
    if (plId) openList(plId);
    const artQ = new URLSearchParams(location.search).get("a");
    if (artQ && !plId) { const hit = S.all.find(t => norm(t.artist) === norm(artQ)) || S.all.find(t => artistSlug(t.artist) === artistSlug(artQ)); go("artiste", hit ? hit.artist : artQ); }
    const id = new URLSearchParams(location.search).get("t");
    const orbCode = new URLSearchParams(location.search).get("o");
    if (orbCode && orbLoadShared(orbCode)) { orbSave(); go("orbite"); setTimeout(() => toast("Version 3D partagée : appuie sur lecture, puis active Orbite"), 1200); }
    if (id && sb) {
      let t = byId(id);
      if (!t) { const r = await sb.from("tracks").select("id,title,artist,genre,source,suno_id,audio_url,cover_url,plays,likes,created_at").eq("id", id).maybeSingle(); t = r.data; }
      const ded = b64.dec(new URLSearchParams(location.search).get("d") || "");
      if (t) { startQueue([t, ...S.all.filter(x => x.id !== t.id)], 0, false, ded ? ["Dédicace", "pour " + (ded.to || "toi")] : orbCode ? ["Orbite", "Version 3D partagée"] : ["Partagé avec toi", "DOZE"]); if (!orbCode) openNP(); showDedic(ded); if (ded) S.dedicVoice = true; toast("Appuie sur lecture pour écouter « " + t.title + " »"); }
    }
    // Reprendre l'écoute (plainte Deezer CI : « le mix repart de zéro ») : la file d'attente est retrouvée à l'ouverture,
    // prête à jouer, sans jamais démarrer la musique toute seule (plainte Apple Music FR).
    if (!id && !plId && !orbCode && !artQ && !current()) {
      const r = store.get("resume", null);
      const list = r && Date.now() - r.at < 7 * 864e5 ? (r.ids || []).map(byId).filter(Boolean) : [];
      if (list.length) {
        startQueue(list, 0, false, r.label);
        // Position : appliquée au premier démarrage du même titre (le fichier n'est chargé qu'à ce moment-là).
        if (r.t > 2 && !audio.isExternal) { let done = false; audio.addEventListener("playing", () => { if (done) return; done = true; const c = current(); if (c && c.id === list[0].id && audio.currentTime < 1) try { audio.currentTime = r.t; } catch {} }); }
        setTimeout(() => toast(`▶ Prêt à reprendre « ${list[0].title} » : appuie sur lecture.`), 1500);
      }
    }
  })();
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) navigator.serviceWorker.register("sw.js").catch(() => {});
})();
