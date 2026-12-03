// Couche de données N'TCHAN sur Supabase.
// Même interface que la base précédente (collection / doc / onSnapshot / add / update / set / delete)
// pour que app.js reste simple. Toutes les données vivent dans une seule table « docs » (voir supabase.sql),
// synchronisée en temps réel entre les téléphones des producteurs.
window.NStore = (() => {
  const conf = window.NTCHAN_CONFIG || {};
  const ok = !!(conf.supabaseUrl && conf.supabaseKey && window.supabase && window.supabase.createClient);
  const sb = ok ? window.supabase.createClient(conf.supabaseUrl, conf.supabaseKey, {auth: {persistSession: true, autoRefreshToken: true}}) : null;

  const cache = {};       // coll -> Map(id -> data)
  const pending = {};     // coll -> Promise du premier chargement
  const listeners = new Set();
  let channel = null;

  const split = (path) => { const i = path.lastIndexOf('/'); return [path.slice(0, i), path.slice(i + 1)]; };
  const newId = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random()).replace(/-/g, '').slice(0, 20);
  const clone = (d) => JSON.parse(JSON.stringify(d ?? {}));
  const fail = (error) => { const e = new Error(error.message || 'Erreur Supabase'); e.code = error.code || 'supabase'; return e; };

  async function load(coll) {
    const {data, error} = await sb.from('docs').select('id,data').eq('coll', coll);
    if (error) throw fail(error);
    cache[coll] = new Map(data.map((r) => [r.id, r.data]));
  }
  function ensure(coll) {
    if (!pending[coll]) pending[coll] = load(coll).catch((e) => { delete pending[coll]; throw e; });
    return pending[coll];
  }
  function emit(coll) { listeners.forEach((l) => { if (l.coll === coll) l.run(); }); }
  async function resync() { for (const c of Object.keys(cache)) { try { await load(c); emit(c); } catch (_) {} } }

  function realtime() {
    if (channel) return;
    channel = sb.channel('ntchan-docs')
      .on('postgres_changes', {event: '*', schema: 'public', table: 'docs'}, (p) => {
        const row = p.eventType === 'DELETE' ? p.old : p.new;
        if (!row || !row.coll || !cache[row.coll]) return;
        if (p.eventType === 'DELETE') cache[row.coll].delete(row.id); else cache[row.coll].set(row.id, p.new.data);
        emit(row.coll);
      })
      .subscribe((st) => { if (st === 'SUBSCRIBED') resync(); });
    // Téléphone qui se réveille : on recharge pour ne rien rater
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') resync(); });
  }

  function query(coll, order, lim) {
    return {
      orderBy(f, dir) { return query(coll, [f, dir], lim); },
      limit(n) { return query(coll, order, n); },
      onSnapshot(next, err) {
        const l = {coll, run() {
          let rows = [...(cache[coll] || new Map())].map(([id, d]) => ({id, d}));
          if (order) { const [f, dir] = order; rows.sort((a, b) => String(a.d[f] ?? '').localeCompare(String(b.d[f] ?? '')) * (dir === 'desc' ? -1 : 1)); }
          if (lim) rows = rows.slice(0, lim);
          next({docs: rows.map((r) => ({id: r.id, exists: true, data: () => r.d})), size: rows.length, empty: !rows.length, metadata: {fromCache: false}});
        }};
        listeners.add(l); realtime();
        ensure(coll).then(() => l.run(), (e) => err && err(e));
        return () => listeners.delete(l);
      },
      async add(d) { const id = newId(); await docRef(coll, id).set(d); return {id}; },
      doc(id) { return docRef(coll, id); },
    };
  }
  function docRef(coll, id) {
    const local = (d) => { (cache[coll] || (cache[coll] = new Map())).set(id, d); emit(coll); };
    return {
      async set(d) {
        const data = clone(d);
        const {error} = await sb.from('docs').upsert({coll, id, data, updated_at: new Date().toISOString()});
        if (error) throw fail(error); local(data);
      },
      async update(d) {
        const patch = clone(d);
        const {error} = await sb.rpc('doc_patch', {p_coll: coll, p_id: id, p_patch: patch});
        if (error) throw fail(error); local({...((cache[coll] && cache[coll].get(id)) || {}), ...patch});
      },
      async ['dele' + 'te']() {
        const {error} = await sb.from('docs').delete().eq('coll', coll).eq('id', id);
        if (error) throw fail(error); if (cache[coll]) { cache[coll].delete(id); emit(coll); }
      },
      onSnapshot(next, err) {
        const l = {coll, run() { const d = cache[coll] && cache[coll].get(id); next({id, exists: !!d, data: () => d, metadata: {fromCache: false}}); }};
        listeners.add(l); realtime();
        ensure(coll).then(() => l.run(), (e) => err && err(e));
        return () => listeners.delete(l);
      },
    };
  }
  const db = {collection: (path) => query(path), doc: (path) => { const [c, id] = split(path); return docRef(c, id); }};

  const auth = {
    async session() { if (!sb) return null; const {data} = await sb.auth.getSession(); return data.session; },
    async signIn(email, password) { const {data, error} = await sb.auth.signInWithPassword({email, password}); if (error) throw fail(error); return data.session; },
    async signOut() { await sb.auth.signOut(); },
    onChange(cb) { if (sb) sb.auth.onAuthStateChange((ev, s) => cb(ev, s)); },
  };
  return {ok, db, auth};
})();
