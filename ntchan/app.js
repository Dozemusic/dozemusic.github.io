{
// ================= Outils =================
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const grp = (n) => String(Math.round(num(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const fmt = (n) => grp(n).replace(/ /g, ' ');
const F = (n) => fmt(n) + ' FCFA';
const pad = (n, l = 2) => String(n).padStart(l, '0');
const ymd = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const today = () => ymd(new Date());
const parseD = (s) => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
const addDays = (s, n) => { const d = parseD(s); d.setDate(d.getDate() + n); return ymd(d); };
const dLong = (s) => (s ? parseD(s).toLocaleDateString('fr-FR', {weekday: 'long', day: 'numeric', month: 'long'}) : '');
const dShort = (s) => (s ? parseD(s).toLocaleDateString('fr-FR', {day: '2-digit', month: '2-digit', year: 'numeric'}) : '—');
const dMini = (s) => parseD(s).toLocaleDateString('fr-FR', {day: 'numeric', month: 'short'});
const nowHM = () => { const d = new Date(); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
const plusMin = (date, time, m) => { const [h, mi] = String(time || '18:00').split(':').map(Number); const d = parseD(date); d.setHours(h, mi + m, 0, 0); return ymd(d) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':00'; };
const color = (c) => (/^#[0-9a-f]{6}$/i.test(c || '') ? c : '#F2B735');
const pct = (a, b) => (b ? ((a - b) / b) * 100 : null);

const CANAUX = ['WhatsApp', 'Facebook', 'Instagram', 'TikTok', 'Appel', 'Boutique', 'Autre'];
const PAIEMENTS = ['Espèces', 'Wave', 'Orange Money', 'MTN MoMo', 'Moov Money', 'Virement'];
const STATUTS = {nouvelle: 'Nouvelle', programmee: 'Programmée', preparee: 'Préparée', livree: 'Livrée', annulee: 'Annulée'};
const DEF = {entreprise: "N'TCHAN", tel: '+225 05 54 42 99 99', slogan: 'Dans la pure tradition Abouré…', adresse: '', email: '', rappel: '18:00', seuil: 10, heureLivraison: '10:00'};

// La gamme N'TCHAN : photo et étiquette réelles quand on les a, couleur du liquide pour la 3D
const PRIX_BOUTEILLE = 5000; // même taille et même prix pour tous les parfums
const CATALOGUE = [
  {cle: 'secret', nom: 'Secret du chef', couleur: '#4E1410', desc: 'Aphrodisiaque', photo: true},
  {cle: 'ananas', nom: 'Ananas', couleur: '#F2B61E', photo: true},
  {cle: 'passion', nom: 'Passion', couleur: '#F0A21C'},
  {cle: 'mangue', nom: 'Mangue', couleur: '#F5A623'},
  {cle: 'gingembre', nom: 'Gingembre', couleur: '#E3CF8E', photo: true},
  {cle: 'tamarin', nom: 'Tamarin', couleur: '#3A1A0E', photo: true},
  {cle: 'pasteque', nom: 'Pastèque', couleur: '#E8692E', photo: true},
  {cle: 'bissap', nom: 'Bissap', couleur: '#5A0F18', photo: true},
  {cle: 'cocktail', nom: 'Cocktail', couleur: '#B8431F'},
];
const norm = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const catOf = (nom) => { const n = norm(nom); return CATALOGUE.find((x) => n.includes(x.cle)) || null; };
const photoOf = (nom) => { const k = catOf(nom); return k && k.photo ? 'produits/' + k.cle + '.jpg' : ''; };
const etiqOf = (nom) => { const k = catOf(nom); return k && k.photo ? 'etiquettes/' + k.cle + '.jpg' : ''; };
// Silhouette de la flasque N'TCHAN pour les parfums sans photo
const silhouette = (c, nom) => `<svg viewBox="0 0 60 100" aria-hidden="true"><defs><linearGradient id="g${norm(nom).replace(/[^a-z]/g, '')}" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></linearGradient></defs>
  <rect x="24" y="4" width="12" height="20" rx="2" fill="#0d0d0d"/><circle cx="30" cy="26" r="3.2" fill="#E8B53A"/>
  <path d="M25 26h10v6c10 4 19 10 19 22v38c0 3-2 5-5 5H11c-3 0-5-2-5-5V54c0-12 9-18 19-22z" fill="${c}"/>
  <path d="M25 26h10v6c10 4 19 10 19 22v38c0 3-2 5-5 5H11c-3 0-5-2-5-5V54c0-12 9-18 19-22z" fill="url(#g${norm(nom).replace(/[^a-z]/g, '')})"/>
  <rect x="11" y="54" width="38" height="28" rx="2" fill="#fbf3de" opacity=".92"/><text x="30" y="70" text-anchor="middle" font-size="7" font-weight="700" font-family="Josefin Sans,sans-serif" fill="#16130c">N'TCHAN</text></svg>`;
const thumb = (p) => { const u = photoOf(p.nom); return u ? `<img class="thumb" src="${u}" alt="" loading="lazy">` : `<span class="thumb ph">${silhouette(color(p.couleur), p.nom)}</span>`; };

const S = {parfums: [], commandes: [], factures: [], mouvements: [], config: {}, loaded: {}, db: null, dl: null, mcp: null,
  view: 'accueil', filtre: 'atraiter', tb: {range: '30j', parfum: ''}, cfg3d: {}, q: '', periode: {type: 'semaine', ref: today()}, offline: false};
let demarre = false; // vrai une fois le producteur connecté
const cfg = () => ({...DEF, ...S.config});
const actifs = () => S.parfums.filter((p) => p.actif !== false).sort((a, b) => String(a.nom).localeCompare(String(b.nom), 'fr'));
const pNom = (p) => p.nom + (p.format ? ' ' + p.format : '');
const qteTot = (c) => (c.lignes || []).reduce((s, l) => s + num(l.qte), 0);
const resume = (c) => (c.lignes || []).filter((l) => l.qte > 0).map((l) => l.qte + '× ' + l.nom).join(', ');
const dateVente = (c) => c.dateVente || c.dateLivraison || c.dateCommande;
const sousTotal = (c) => (c.lignes || []).reduce((s, l) => s + num(l.qte) * num(l.prix), 0);
const totalCmd = (c) => Math.max(0, sousTotal(c) - num(c.remise) + num(c.livraison));

// ================= Retours visuels =================
let toastT;
function toast(msg, kind) {
  const t = $('#toast'); t.textContent = msg; t.className = kind || ''; t.hidden = false;
  clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 4200);
}
function errMsg(e) {
  const c = e && e.code;
  if (c === 'invalid_argument') return 'Enregistrement refusé : tu n’as peut-être pas le droit de modifier cette application.';
  if (c === 'quota_exceeded') return 'La base de données est pleine : supprime d’anciens éléments.';
  if (c === 'declined') return 'Téléchargement annulé.';
  return (e && e.message) || 'Une erreur est survenue.';
}
function calErr(e) {
  const c = e && e.code;
  if (c === 'server_not_connected') return 'Google Agenda n’est pas connecté : ajoute-le dans Claude, Réglages, Connecteurs.';
  if (c === 'needs_reauth') return 'Reconnecte Google Agenda dans Claude, Réglages, Connecteurs.';
  if (c === 'approval_required' || c === 'not_in_manifest') return 'Autorise l’accès à Google Agenda pour cette application, puis réessaie.';
  if (c === 'unavailable') return 'Google Agenda n’est pas disponible ici.';
  return 'Le rappel n’a pas pu être ajouté à Google Agenda' + (e && e.message ? ' : ' + e.message : '.');
}

// ================= Fenêtres =================
function closeModal() { const m = $('#modal'); m.hidden = true; m.replaceChildren(); }
function modal(title, body, opts = {}) {
  const m = $('#modal');
  m.innerHTML = `<div class="ov" data-close></div><form class="box ${opts.wide ? 'wide' : ''}" id="mform" novalidate>
    <header><h2>${esc(title)}</h2><button type="button" class="x" data-close aria-label="Fermer">×</button></header>
    <div class="mb">${body}</div>
    <footer>${opts.extra || ''}<button type="button" class="btn" data-close>${opts.onSubmit ? 'Annuler' : 'Fermer'}</button>${opts.onSubmit ? `<button class="btn pri" type="submit">${esc(opts.submit || 'Enregistrer')}</button>` : ''}</footer></form>`;
  m.hidden = false;
  const f = $('#mform');
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!opts.onSubmit || f.dataset.busy) return;
    const bad = $$('[required]', f).find((i) => !String(i.value).trim());
    if (bad) { bad.focus(); toast('Remplis le champ « ' + (bad.closest('label')?.firstChild?.textContent || '').trim() + ' ».', 'bad'); return; }
    f.dataset.busy = '1'; const b = $('[type=submit]', f); b.disabled = true;
    try { const r = await opts.onSubmit(new FormData(f), f); if (r !== false) closeModal(); }
    catch (err) { toast(errMsg(err), 'bad'); }
    finally { delete f.dataset.busy; b.disabled = false; }
  });
  const first = $('input:not([type=hidden]),select,textarea', f); if (first && !opts.noFocus) first.focus();
  return f;
}
function confirmer(title, text, label, fn) {
  modal(title, `<p>${esc(text)}</p>`, {submit: label, onSubmit: fn, noFocus: true});
}

// ================= Base de données =================
const db = () => { if (!S.db) throw {message: 'Connecte-toi pour enregistrer des données.'}; return S.db; };
async function addMvt(p, qte, motif, ref) {
  if (!qte) return;
  await db().collection('mouvements').add({date: new Date().toISOString(), parfumId: p.id, parfumNom: pNom(p), qte, motif, ref: ref || ''});
}
// Applique au stock la différence entre anciennes et nouvelles lignes
async function stockDiff(oldL, newL, motif, ref) {
  const m = new Map();
  (oldL || []).forEach((l) => m.set(l.parfumId, (m.get(l.parfumId) || 0) + num(l.qte)));
  (newL || []).forEach((l) => m.set(l.parfumId, (m.get(l.parfumId) || 0) - num(l.qte)));
  for (const [id, delta] of m) {
    if (!delta) continue;
    const p = S.parfums.find((x) => x.id === id); if (!p) continue;
    const ns = num(p.stock) + delta;
    await db().doc('parfums/' + id).update({stock: ns}); p.stock = ns;
    await addMvt(p, delta, motif, ref);
  }
}
const nextSeq = (list, re) => list.reduce((mx, x) => { const m = re.exec(x.num || ''); return m ? Math.max(mx, Number(m[1])) : mx; }, 0) + 1;

// ================= Navigation =================
const VIEWS = ['accueil', 'tableau', 'commandes', 'stock', 'ventes', 'factures', 'bilans', 'reglages'];
const MOTION = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let animT;
function route() {
  const h = location.hash.slice(1); S.view = VIEWS.includes(h) ? h : 'accueil';
  const m = $('#main'); if (MOTION) { m.classList.add('anim'); clearTimeout(animT); animT = setTimeout(() => m.classList.remove('anim'), 1800); }
  render(); window.scrollTo(0, 0);
}
// Les chiffres défilent jusqu'à leur valeur à l'arrivée sur une page
function countUp(root) {
  $$('.kpi .v, .hero .big', root).forEach((el) => {
    const m = /^(\d[\d  ]*\d|\d)(.*)$/.exec(el.textContent); if (!m || m[2].startsWith(',')) return;
    const end = Number(m[1].replace(/[^\d]/g, '')), suf = m[2]; if (!end) return;
    const t0 = performance.now(), dur = 900;
    const step = (t) => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); if (!el.isConnected) return; el.textContent = fmt(end * e) + suf; if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  });
}
// Relief 3D des cartes sous le pointeur
document.addEventListener('pointermove', (e) => {
  if (!MOTION || e.pointerType === 'touch') return;
  const c = e.target.closest && e.target.closest('.kpi, .pipe a'); if (!c) return;
  const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
  c.style.transform = `perspective(700px) rotateX(${(-y * 8).toFixed(2)}deg) rotateY(${(x * 10).toFixed(2)}deg) translateZ(6px)`;
  c.style.setProperty('--mx', ((x + 0.5) * 100).toFixed(1) + '%'); c.style.setProperty('--my', ((y + 0.5) * 100).toFixed(1) + '%');
});
document.addEventListener('pointerout', (e) => { const c = e.target.closest && e.target.closest('.kpi, .pipe a'); if (c && !c.contains(e.relatedTarget)) c.style.transform = ''; });
window.addEventListener('hashchange', route);

function plusSheet(open) {
  const sh = $('#sheet'), b = $('#dock-plus'); if (!sh) return;
  sh.hidden = !open; b.setAttribute('aria-expanded', String(!!open));
  if (open) { const f = $('a', sh); if (f) f.focus(); }
}
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#sheet').hidden) { plusSheet(false); $('#dock-plus').focus(); } });
function render() {
  if (!demarre) return;
  $$('nav a').forEach((a) => { if (a.dataset.v === S.view) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  const more = $('#dock-plus'); if (more) more.classList.toggle('on', ['tableau', 'ventes', 'factures', 'bilans', 'reglages'].includes(S.view));
  plusSheet(false);
  const main = $('#main');
  if (S.offline) { main.innerHTML = `<div class="card empty"><b>Données indisponibles</b>Ouvre cette application depuis Claude, connecté à ton compte, pour enregistrer et retrouver tes commandes.</div>`; return; }
  if (!S.loaded.parfums || !S.loaded.commandes) { main.innerHTML = `<p class="muted">${S.slow ? 'Les données mettent du temps à arriver… vérifie ta connexion.' : 'Chargement de tes données…'}</p>`; return; }
  const a = document.activeElement, id = a && a.id, pos = a && a.selectionStart;
  main.innerHTML = V[S.view]();
  if (AFTER[S.view]) AFTER[S.view]();
  $$('[data-3d]', main).forEach((el) => { const k = el.dataset['3d']; if (S.cfg3d[k] && window.N3D) N3D.mount(el, k, S.cfg3d[k]); });
  if (main.classList.contains('anim')) countUp(main);
  if (id) { const e = document.getElementById(id); if (e) { e.focus(); try { e.setSelectionRange(pos, pos); } catch (_) {} } }
}

// ================= Morceaux d'interface =================
const badge = (c) => `<span class="badge b-${esc(c.statut)}">${esc(STATUTS[c.statut] || c.statut)}</span>`;
const payBadge = (c) => (c.statut === 'annulee' ? '' : c.paye ? `<span class="badge b-paye">Payée${c.modePaiement ? ' · ' + esc(c.modePaiement) : ''}</span>` : `<span class="badge b-du">À encaisser</span>`);
// ================= Partage de l'application =================
const LIEN_APPLI = location.href.split('#')[0];
async function partager() {
  if (navigator.share) { try { await navigator.share({title: "N'TCHAN · Gestion", text: "🍾 L'application N'TCHAN pour les commandes, le stock et les factures :", url: LIEN_APPLI}); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  const txt = `🍾 N'TCHAN · Gestion\nL'application pour gérer les commandes, le stock et les factures N'TCHAN :\n${LIEN_APPLI}`;
  const f = modal('📤 Partager l’application', `<p style="margin:0">Envoie ce lien aux producteurs N’TCHAN : ils retrouvent les mêmes commandes, le même stock et les mêmes factures.</p>
    <div class="lien" id="lien-appli">${esc(LIEN_APPLI)}</div>
    <div class="shbtns"><button type="button" class="btn gold" id="copier-lien">📋 Copier le lien</button>
    <a class="btn wa" href="https://wa.me/?text=${encodeURIComponent(txt)}" target="_blank" rel="noopener">💬 Envoyer sur WhatsApp</a></div>
    <p class="small muted" style="margin:0">🔒 Pour entrer, chaque producteur se connecte avec l’e-mail et le mot de passe créés pour lui dans Supabase.</p>`, {noFocus: true});
  $('#copier-lien', f).addEventListener('click', async (ev) => {
    const b = ev.currentTarget;
    try { await navigator.clipboard.writeText(LIEN_APPLI); b.textContent = '✅ Lien copié'; toast('📋 Lien copié : colle-le dans WhatsApp, SMS ou e-mail.'); }
    catch (_) { const r = document.createRange(); r.selectNodeContents($('#lien-appli', f)); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); toast('Copie bloquée : le lien est sélectionné, copie-le à la main.', 'bad'); }
  });
}
// ================= Rappels ntfy =================
// L'application publie elle-même sur ntfy.sh, avec livraison différée (« delay ») : rien à faire pour les producteurs.
const NTFY_MAX = 3 * 24 * 3600 - 600; // ntfy.sh garde un message programmé 3 jours au plus
const topic = () => (/^[A-Za-z0-9_-]{6,64}$/.test(cfg().ntfy || '') ? cfg().ntfy : '');
const quandPrep = (c) => (c.datePrep ? new Date(plusMin(c.datePrep, cfg().rappel, 0)) : null);
async function ntfyPublier(o) {
  const r = await fetch('https://ntfy.sh/', {method: 'POST', body: JSON.stringify({topic: topic(), priority: 4, ...o})});
  if (!r.ok) throw new Error('ntfy a refusé le message (' + r.status + ')');
}
async function ntfyCommande(c) {
  const w = quandPrep(c); if (!topic() || !w) return;
  const at = Math.floor(w.getTime() / 1000);
  const msg = `${c.client}${c.tel ? ' · ' + c.tel : ''}\n${resume(c)}\n🛵 Livraison ${dLong(c.dateLivraison)} à ${c.heureLivraison || ''}${c.adresse ? ' · ' + c.adresse : ''}\n💰 ${grp(totalCmd(c))} FCFA${c.paye ? ' (payée)' : ' à encaisser'}`;
  await db().doc('commandes/' + c.id).update({ntfyAt: w.toISOString()}); // marqué d'abord : l'autre téléphone ne le renvoie pas
  try { await ntfyPublier({title: `🍾 N'TCHAN · Préparer ${c.num} ce soir`, message: msg, tags: ['bell'], ...(at - Date.now() / 1000 > 90 ? {delay: String(at)} : {})}); }
  catch (e) { await db().doc('commandes/' + c.id).update({ntfyAt: ''}); throw e; }
}
// État du rappel d'une commande : 'ok' (programmé), 'go' (à programmer), 'tot' (trop tôt), '' (sans objet)
function ntfyEtat(c) {
  if (!topic() || !c.dateLivraison || !c.datePrep || c.statut === 'livree' || c.statut === 'annulee' || c.statut === 'preparee') return '';
  const w = quandPrep(c); if (c.ntfyAt === w.toISOString()) return 'ok';
  if (w.getTime() < Date.now() - 3600e3) return '';
  return (w.getTime() - Date.now()) / 1000 > NTFY_MAX ? 'tot' : 'go';
}
// Programme tout seul les rappels qui peuvent l'être (à l'ouverture et à chaque nouvelle commande)
let autoT = 0, autoEnCours = false;
function autoRappels() {
  clearTimeout(autoT);
  autoT = setTimeout(async () => {
    if (autoEnCours || !S.loaded.commandes || !S.loaded.config || !topic()) return;
    autoEnCours = true;
    try { for (const c of S.commandes.filter((x) => ntfyEtat(x) === 'go')) await ntfyCommande(c); }
    catch (e) { toast('🔔 Rappel ntfy non envoyé : ' + errMsg(e), 'bad'); }
    finally { autoEnCours = false; }
  }, 800 + Math.random() * 1200);
}
function ntfyBtn(c) {
  const e = ntfyEtat(c); if (!e) return '';
  if (e === 'tot') { const d = new Date(quandPrep(c).getTime() - NTFY_MAX * 1000); return `<span class="btn sm ghost" title="ntfy garde un rappel 3 jours au plus">🔔 Rappel programmé automatiquement le ${d.toLocaleDateString('fr-FR', {day: 'numeric', month: 'short'})}</span>`; }
  if (e === 'ok') return `<span class="btn sm ok">🔔 Rappel programmé ✓</span>`;
  return `<button class="btn sm gold" data-act="ntfyGo" data-id="${esc(c.id)}">🔔 Programmer le rappel</button>`;
}
function cmdRow(c) {
  const acts = [];
  const st = c.statut;
  const nb = ntfyBtn(c); if (nb) acts.push(nb);
  if (st !== 'annulee') acts.push(`<button class="btn sm fac" data-act="facture" data-id="${c.id}">🧾 ${c.factureNum ? 'Facture ' + esc(c.factureNum) : 'Facture'}</button>`);
  if (st !== 'livree' && st !== 'annulee') acts.push(`<button class="btn sm" data-act="prog" data-id="${c.id}">${c.dateLivraison ? 'Reprogrammer' : 'Programmer'}</button>`);
  if (st === 'nouvelle' || st === 'programmee') acts.push(`<button class="btn sm" data-act="prep" data-id="${c.id}">Marquer préparée</button>`);
  if (st !== 'livree' && st !== 'annulee') acts.push(`<button class="btn sm gold" data-act="livrer" data-id="${c.id}">Livrée</button>`);
  if (st === 'livree' && !c.paye) acts.push(`<button class="btn sm gold" data-act="payer" data-id="${c.id}">Encaisser</button>`);
  acts.push(`<button class="btn sm" data-act="editCmd" data-id="${c.id}">Modifier</button>`);
  if (st !== 'annulee' && st !== 'livree') acts.push(`<button class="btn sm danger" data-act="annuler" data-id="${c.id}">Annuler</button>`);
  acts.push(`<button class="btn sm danger" data-act="supprCmd" data-id="${c.id}">Supprimer</button>`);
  const quand = st === 'livree' ? 'Vendue le ' + dShort(dateVente(c)) : c.dateLivraison ? `Livraison ${dLong(c.dateLivraison)} à ${esc(c.heureLivraison || '')} · préparation ${dLong(c.datePrep)}` : 'Pas encore programmée';
  return `<div class="cmd"><div><div class="t">${esc(c.num)} · ${esc(c.client)} <span class="muted small">via ${esc(c.canal || '—')}</span></div>
    <div class="small">${esc(resume(c)) || '<span class="muted">Aucun article</span>'}</div>
    <div class="small muted">${quand}${c.adresse ? ' · ' + esc(c.adresse) : ''}${c.tel ? ' · ' + esc(c.tel) : ''}</div>
    <div class="row" style="margin-top:6px">${badge(c)} ${payBadge(c)}</div></div>
    <div class="amt">${F(totalCmd(c))}<div class="small muted">${fmt(qteTot(c))} bouteilles</div></div>
    <div class="acts">${acts.join('')}</div></div>`;
}
const kpi = (l, v, sub) => `<div class="card kpi"><div class="l">${l}</div><div class="v">${v}</div>${sub ? `<div class="small">${sub}</div>` : ''}</div>`;
const evol = (a, b, lib) => { const p = pct(a, b); return p === null ? `<span class="muted">${lib} : pas de point de comparaison</span>` : `<span class="${p >= 0 ? 'up' : 'down'}">${p >= 0 ? '+' : '−'}${Math.abs(p).toFixed(1).replace('.', ',')} %</span> <span class="muted">${lib}</span>`; };
function stats(list) {
  const s = {ca: 0, cout: 0, bouteilles: 0, nb: list.length, encaisse: 0, parParfum: new Map(), parCanal: new Map(), parClient: new Map(), parJour: new Map()};
  list.forEach((c) => {
    const t = totalCmd(c); s.ca += t; if (c.paye) s.encaisse += t;
    s.parCanal.set(c.canal || 'Autre', (s.parCanal.get(c.canal || 'Autre') || 0) + t);
    const k = (c.client || '—').trim(); s.parClient.set(k, (s.parClient.get(k) || 0) + t);
    s.parJour.set(dateVente(c), (s.parJour.get(dateVente(c)) || 0) + t);
    (c.lignes || []).forEach((l) => {
      s.bouteilles += num(l.qte); s.cout += num(l.qte) * num(l.cout);
      const o = s.parParfum.get(l.nom) || {q: 0, ca: 0}; o.q += num(l.qte); o.ca += num(l.qte) * num(l.prix); s.parParfum.set(l.nom, o);
    });
  });
  s.marge = s.ca - s.cout; s.panier = s.nb ? s.ca / s.nb : 0; s.du = s.ca - s.encaisse;
  return s;
}
const ventesEntre = (a, b) => S.commandes.filter((c) => c.statut === 'livree' && dateVente(c) >= a && dateVente(c) <= b);
function semaine(ref) { const d = parseD(ref); const dow = (d.getDay() + 6) % 7; const a = addDays(ref, -dow); return {a, b: addDays(a, 6)}; }
function periode() {
  const {type, ref} = S.periode;
  if (type === 'semaine') {
    const {a, b} = semaine(ref);
    return {a, b, pa: addDays(a, -7), pb: addDays(a, -1), label: `Semaine du ${dMini(a)} au ${dShort(b)}`, titre: 'Bilan hebdomadaire', comp: 'vs semaine précédente'};
  }
  const d = parseD(ref); const a = ymd(new Date(d.getFullYear(), d.getMonth(), 1)); const b = ymd(new Date(d.getFullYear(), d.getMonth() + 1, 0));
  const pa = ymd(new Date(d.getFullYear(), d.getMonth() - 1, 1)); const pb = ymd(new Date(d.getFullYear(), d.getMonth(), 0));
  const label = d.toLocaleDateString('fr-FR', {month: 'long', year: 'numeric'});
  return {a, b, pa, pb, label: label.charAt(0).toUpperCase() + label.slice(1), titre: 'Bilan mensuel', comp: 'vs mois précédent'};
}
const hbars = (entries, fmtV) => { const mx = Math.max(1, ...entries.map((e) => e[1])); return entries.map(([k, v]) => `<div class="hbar"><span>${esc(k)}</span><div class="tr"><div class="fi" style="width:${Math.max(1, (v / mx) * 100)}%"></div></div><b class="num">${fmtV(v)}</b></div>`).join(''); };
const alertesStock = () => actifs().filter((p) => num(p.stock) <= num(p.seuil ?? cfg().seuil));

// ================= Vues =================
const V = {};
V.accueil = () => {
  const t = today(), dem = addDays(t, 1), c = cfg();
  const actives = S.commandes.filter((x) => x.statut !== 'annulee' && x.statut !== 'livree');
  const ceSoir = actives.filter((x) => (x.statut === 'nouvelle' || x.statut === 'programmee') && x.datePrep && x.datePrep <= t).sort((a, b) => String(a.dateLivraison).localeCompare(String(b.dateLivraison)));
  const aProg = actives.filter((x) => x.statut === 'nouvelle' && !x.dateLivraison);
  const livAuj = actives.filter((x) => x.dateLivraison === t);
  const livDem = actives.filter((x) => x.dateLivraison === dem);
  const bt = ceSoir.reduce((s, x) => s + qteTot(x), 0);
  const parParfum = new Map(); ceSoir.forEach((x) => (x.lignes || []).forEach((l) => parParfum.set(l.nom, (parParfum.get(l.nom) || 0) + num(l.qte))));
  const w = semaine(t), sw = stats(ventesEntre(w.a, w.b)), sp = stats(ventesEntre(addDays(w.a, -7), addDays(w.a, -1)));
  const du = S.commandes.filter((x) => x.statut === 'livree' && !x.paye);
  const al = alertesStock();
  const heure = nowHM() >= c.rappel;
  const vedette = [...sw.parParfum].sort((x, y) => y[1].q - x[1].q)[0];
  const pv = vedette ? S.parfums.find((x) => pNom(x) === vedette[0]) : actifs()[0];
  const heroCap = vedette ? `Parfum vedette de la semaine : <b>${esc(vedette[0])}</b> · ${fmt(vedette[1].q)} bouteilles` : pv ? esc(pNom(pv)) : "N'TCHAN";
  return `
  ${heure && ceSoir.length ? `<div class="alarm">Il est ${nowHM()} : c’est l’heure de préparer ${ceSoir.length} commande${ceSoir.length > 1 ? 's' : ''} et de confirmer les livraisons.</div>` : ''}
  <section class="hero" id="ce-soir">
    <div class="hero-txt">
      <div class="big">${ceSoir.length}</div>
      <h2>${ceSoir.length ? `commande${ceSoir.length > 1 ? 's' : ''} à préparer ce soir 🌙` : '🌙 Rien à préparer ce soir'}</h2>
      <p>${ceSoir.length ? `${fmt(bt)} bouteilles à sortir du stock. Rappel prévu à ${esc(c.rappel)}.` : `Les commandes programmées apparaîtront ici le soir de leur préparation (rappel à ${esc(c.rappel)}).`}</p>
      <p>${[...parParfum].map(([k, v]) => `${v}× ${esc(k)}`).join(' · ')}</p>
      <div class="row" style="margin-top:14px"><button class="btn gold" data-act="newCmd">➕ Nouvelle commande</button><button class="btn" data-act="newVente">⚡ Vente directe</button></div>
      <div class="list">${ceSoir.length ? ceSoir.map((x) => `<div class="it"><div class="sp"><b>${esc(x.num)}</b> · ${esc(x.client)}<div class="small">${esc(resume(x))}</div><div class="small">Livraison ${dLong(x.dateLivraison)} à ${esc(x.heureLivraison || '')}</div></div><button class="btn sm" data-act="prep" data-id="${x.id}">Préparée</button></div>`).join('') : `<div class="it">✨ Tout est prêt. Profite de ta soirée !</div>`}</div>
    </div>
    <figure class="affiche"><img src="gamme.jpg" alt="La gamme N'TCHAN : Ananas, Pastèque, Gingembre, Bissap, Tamarin et Secret du chef"><figcaption>${heroCap}</figcaption></figure>
  </section>
  <div class="grid">
    ${kpi('💰 Ventes cette semaine', F(sw.ca), evol(sw.ca, sp.ca, 'vs semaine dernière'))}
    ${kpi('🍾 Bouteilles vendues cette semaine', fmt(sw.bouteilles), evol(sw.bouteilles, sp.bouteilles, 'vs semaine dernière'))}
    ${kpi('⏳ À encaisser', F(du.reduce((s, x) => s + totalCmd(x), 0)), `${du.length} commande${du.length > 1 ? 's' : ''} livrée${du.length > 1 ? 's' : ''} non payée${du.length > 1 ? 's' : ''}`)}
    ${kpi('⚠️ Alertes de stock', String(al.length), al.length ? esc(al.map(pNom).join(', ')) : 'Tous les parfums sont au-dessus du seuil')}
  </div>
  <div class="grid">
    ${(() => { const rl = S.commandes.filter((x) => ntfyEtat(x) === 'go'); return rl.length ? `<section class="card" id="rappels"><h2>🔔 Rappels en attente (${rl.length})</h2><p class="small muted" style="margin-top:0">Ils partent automatiquement vers ntfy ; si l’un reste ici, touche son bouton.</p>${rl.map((x) => `<div class="row" style="padding:8px 0;border-top:1px solid var(--line)"><span class="sp"><b>${esc(x.num)}</b> · ${esc(x.client)}<span class="small muted"> · préparation ${dLong(x.datePrep)}</span></span>${ntfyBtn(x)}</div>`).join('')}</section>` : !topic() && S.commandes.some((x) => x.dateLivraison && x.statut !== 'livree' && x.statut !== 'annulee') ? `<section class="card" id="rappels"><h2>🔔 Rappels sur téléphone</h2><p>Active les notifications ntfy dans <a href="#reglages">⚙️ Réglages</a> pour être prévenus le soir de chaque préparation.</p></section>` : ''; })()}
    <section class="card" id="a-programmer"><h2>📌 À programmer (${aProg.length})</h2>${aProg.length ? aProg.map(cmdRow).join('') : `<p class="muted">Toutes les commandes reçues ont une date de livraison.</p>`}</section>
    <section class="card" id="livraisons"><h2>🛵 Livraisons</h2>
      <h3 class="small muted" style="margin:6px 0">Aujourd’hui (${livAuj.length})</h3>${livAuj.map((x) => `<p>${esc(x.heureLivraison || '')} · <b>${esc(x.client)}</b> · ${esc(resume(x))}${x.adresse ? ' · ' + esc(x.adresse) : ''}</p>`).join('') || '<p class="muted">Aucune.</p>'}
      <h3 class="small muted" style="margin:6px 0">Demain (${livDem.length})</h3>${livDem.map((x) => `<p>${esc(x.heureLivraison || '')} · <b>${esc(x.client)}</b> · ${esc(resume(x))}${x.adresse ? ' · ' + esc(x.adresse) : ''}</p>`).join('') || '<p class="muted">Aucune.</p>'}
    </section>
  </div>
  ${!S.parfums.length ? `<div class="card empty"><b>Commence par ta gamme</b>Les 9 parfums N'TCHAN sont prêts : saisis leurs prix et ton stock, puis enregistre ta première commande.<div style="margin-top:12px"><button class="btn gold" data-act="gamme">Créer ma gamme N’TCHAN</button></div></div>` : ''}`;
};

// Étagère 3D : items [{name, color, level 0..1, value, sub, cls}]
function shelf(key, items, aria) {
  S.cfg3d[key] = {mode: 'shelf', items: items.slice(0, 12).map((x) => ({name: x.name, color: x.color, level: x.level, label: x.label ?? etiqOf(x.name)}))};
  return `<div class="shelf" data-3d="${key}" role="img" aria-label="${esc(aria)}"><div class="labs">${items.slice(0, 12).map((x) => `<div class="lab" data-lab><b>${esc(x.name)}</b><span class="${x.cls || ''}">${x.value}</span>${x.sub ? `<small>${x.sub}</small>` : ''}</div>`).join('')}</div></div>${items.length > 12 ? `<p class="small muted">Les 12 premiers sont affichés en 3D ; la liste complète est juste en dessous.</p>` : ''}`;
}

// ================= Tableau de bord =================
const short = (v) => { const a = Math.abs(v); return a >= 1e6 ? (v / 1e6).toFixed(1).replace('.', ',') + ' M' : a >= 1e3 ? Math.round(v / 1e3) + ' k' : String(Math.round(v)); };
const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
function tbBuckets() {
  const t = today(), r = S.tb.range, B = [];
  if (r === '30j') { for (let i = 29; i >= 0; i--) { const d = addDays(t, -i); B.push({a: d, b: d, l: dMini(d)}); } }
  else if (r === '3m') { const {a} = semaine(t); for (let i = 12; i >= 0; i--) { const s = addDays(a, -7 * i); B.push({a: s, b: addDays(s, 6), l: 'sem. ' + dMini(s)}); } }
  else {
    const now = parseD(t); let n = 12;
    if (r === 'tout') { const first = S.commandes.filter((c) => c.statut === 'livree').map(dateVente).sort()[0]; if (first) { const f = parseD(first); n = Math.max(1, (now.getFullYear() - f.getFullYear()) * 12 + now.getMonth() - f.getMonth() + 1); } }
    for (let i = n - 1; i >= 0; i--) { const d = new Date(now.getFullYear(), now.getMonth() - i, 1); B.push({a: ymd(d), b: ymd(new Date(d.getFullYear(), d.getMonth() + 1, 0)), l: MOIS[d.getMonth()] + (n > 12 || d.getMonth() === 0 ? ' ' + String(d.getFullYear()).slice(2) : '')}); }
  }
  return B;
}
function tbData() {
  const B = tbBuckets(), a = B[0].a, b = B[B.length - 1].b, len = Math.round((parseD(b) - parseD(a)) / 864e5) + 1;
  const pf = S.tb.parfum;
  const keep = (c) => !pf || (c.lignes || []).some((l) => l.nom === pf);
  const only = (c) => (pf ? {...c, lignes: (c.lignes || []).filter((l) => l.nom === pf), remise: 0, livraison: 0} : c);
  const cur = ventesEntre(a, b).filter(keep).map(only), prev = ventesEntre(addDays(a, -len), addDays(a, -1)).filter(keep).map(only);
  const serie = B.map((k) => { const s = stats(cur.filter((c) => dateVente(c) >= k.a && dateVente(c) <= k.b)); return {...k, ca: s.ca, marge: s.marge, bt: s.bouteilles, nb: s.nb}; });
  return {B, a, b, cur, prev, s: stats(cur), sp: stats(prev), serie, all: stats(ventesEntre(a, b))};
}
V.tableau = () => {
  const D = tbData(), s = D.s, sp = D.sp, t = today();
  const recues = S.commandes.filter((c) => c.dateCommande >= D.a && c.dateCommande <= D.b);
  const ann = recues.filter((c) => c.statut === 'annulee').length;
  const delais = D.cur.filter((c) => c.dateCommande && dateVente(c)).map((c) => (parseD(dateVente(c)) - parseD(c.dateCommande)) / 864e5);
  const delai = delais.length ? delais.reduce((x, y) => x + y, 0) / delais.length : null;
  const st = (k) => S.commandes.filter((c) => c.statut === k);
  const du = S.commandes.filter((c) => c.statut === 'livree' && !c.paye);
  const chip = (k, l) => `<button class="chip" data-act="tbRange" data-f="${k}" aria-pressed="${S.tb.range === k}">${l}</button>`;
  const ev = (x, y) => evol(x, y, 'vs période précédente');
  // couverture de stock : ventes moyennes des 30 derniers jours
  const v30 = stats(ventesEntre(addDays(t, -29), t));
  const couv = actifs().map((p) => { const q = (v30.parParfum.get(pNom(p)) || {q: 0}).q; const vj = q / 30; return {p, vj, j: num(p.stock) <= 0 ? 0 : vj ? num(p.stock) / vj : null}; })
    .sort((x, y) => (x.j ?? 1e9) - (y.j ?? 1e9));
  // jour de la semaine × parfum
  const JS = ['lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.', 'dim.'];
  const hm = new Map(); let hmMax = 1;
  D.cur.forEach((c) => { const j = (parseD(dateVente(c)).getDay() + 6) % 7; (c.lignes || []).forEach((l) => { const k = l.nom; if (!hm.has(k)) hm.set(k, [0, 0, 0, 0, 0, 0, 0]); hm.get(k)[j] += num(l.qte); hmMax = Math.max(hmMax, hm.get(k)[j]); }); });
  const totJ = [0, 0, 0, 0, 0, 0, 0]; hm.forEach((r) => r.forEach((v, i) => { totJ[i] += v; }));
  const best = totJ.some((v) => v) ? JS[totJ.indexOf(Math.max(...totJ))] : null;
  const parf = [...D.all.parParfum].sort((x, y) => y[1].ca - x[1].ca);
  const clients = new Map(); D.cur.forEach((c) => { const k = (c.client || '—').trim(); const o = clients.get(k) || {n: 0, ca: 0, last: ''}; o.n++; o.ca += totalCmd(c); if (dateVente(c) > o.last) o.last = dateVente(c); clients.set(k, o); });
  const top = [...clients].sort((x, y) => y[1].ca - x[1].ca).slice(0, 8);
  const JL = {'lun.': 'lundi', 'mar.': 'mardi', 'mer.': 'mercredi', 'jeu.': 'jeudi', 'ven.': 'vendredi', 'sam.': 'samedi', 'dim.': 'dimanche'};
  const tend = sp.ca ? (s.ca >= sp.ca ? 'En hausse par rapport à la période précédente : ' : 'En baisse par rapport à la période précédente : ') : '';
  const lead = s.nb ? `${tend}${F(s.ca)} de ventes sur la période${parf[0] ? `, portées par <b>${esc(parf[0][0])}</b>` : ''}${best ? `. Le jour le plus fort est le <b>${JL[best]}</b>` : ''}.` :'Aucune vente livrée sur cette période : les graphiques se rempliront avec tes premières ventes.';
  return `<div class="row"><h2 style="font-size:28px">📊 Tableau de bord</h2><span class="sp"></span><div class="chips">${chip('30j', '30 jours')}${chip('3m', '3 mois')}${chip('12m', '12 mois')}${chip('tout', 'Tout')}</div></div>
  <p style="margin:0;max-width:75ch">${lead}</p>
  ${S.tb.parfum ? `<div class="alarm row">Filtre : ${esc(S.tb.parfum)}<span class="sp"></span><button class="btn sm" data-act="tbParfum" data-f="">Retirer le filtre</button></div>` : ''}
  <div class="grid">
    ${kpi('💰 Chiffre d’affaires', F(s.ca), ev(s.ca, sp.ca))}
    ${kpi('📈 Marge estimée', F(s.marge), s.ca ? (s.marge / s.ca * 100).toFixed(1).replace('.', ',') + ' % du CA' : '')}
    ${kpi('🍾 Bouteilles vendues', fmt(s.bouteilles), ev(s.bouteilles, sp.bouteilles))}
    ${kpi('🛍️ Panier moyen', F(s.panier), `${s.nb} vente${s.nb > 1 ? 's' : ''}`)}
    ${kpi('⏱️ Délai commande → livraison', delai === null ? '—' : delai.toFixed(1).replace('.', ',') + ' j', `${recues.length} commandes reçues · ${ann} annulée${ann > 1 ? 's' : ''}`)}
  </div>
  <section class="card" id="tb-evolution"><h2>📈 Évolution des ventes</h2><div class="legend"><span><i style="background:var(--gold)"></i>Chiffre d’affaires</span><span><i style="background:var(--ink)"></i>Marge estimée</span></div><div class="fig" id="ch-ca"></div></section>
  <section class="card" id="tb-pipeline"><h2>🚚 Commandes en cours</h2><div class="pipe">
    <a href="#commandes" data-act="filtre" data-f="nouvelle"><b>${st('nouvelle').length}</b>Nouvelles à programmer</a>
    <a href="#commandes" data-act="filtre" data-f="programmee"><b>${st('programmee').length}</b>Programmées</a>
    <a href="#commandes" data-act="filtre" data-f="preparee"><b>${st('preparee').length}</b>Préparées, à livrer</a>
    <a href="#ventes"><b>${du.length}</b>À encaisser · ${F(du.reduce((x, c) => x + totalCmd(c), 0))}</a></div></section>
  <div class="grid">
    <section class="card" id="tb-parfums"><h2>🍹 Ventes par parfum</h2><p class="small muted" style="margin-top:0">Touche un parfum pour filtrer le tableau de bord.</p>
      ${parf.length ? parf.map(([k, v]) => { const mx = parf[0][1].ca || 1; return `<div class="hbar click ${S.tb.parfum && S.tb.parfum !== k ? 'dim' : ''}" data-act="tbParfum" data-f="${esc(k)}" role="button" tabindex="0"><span>${esc(k)}</span><div class="tr"><div class="fi" style="width:${Math.max(1, v.ca / mx * 100)}%"></div></div><b class="num">${F(v.ca)}<span class="small muted"> · ${fmt(v.q)} bt.</span></b></div>`; }).join('') : '<p class="muted">—</p>'}</section>
    <section class="card" id="tb-canaux"><h2>📣 D’où viennent les ventes</h2>${s.parCanal.size ? hbars([...s.parCanal].sort((x, y) => y[1] - x[1]), (v) => F(v) + (s.ca ? ` · ${Math.round(v / s.ca * 100)} %` : '')) : '<p class="muted">—</p>'}</section>
  </div>
  <section class="card" id="tb-stock"><h2>⏳ Couverture du stock</h2><p class="small muted" style="margin-top:0">Nombre de jours que le stock tiendra au rythme des ventes des 30 derniers jours.</p>
    ${couv.length ? couv.map(({p, vj, j}) => { const cls = j === null ? '' : j < 3 ? 'down' : j < 7 ? 'b-nouvelle' : 'up'; const lab = j === null ? 'pas de vente récente' : num(p.stock) <= 0 ? 'rupture' : j < 3 ? 'rupture imminente' : j < 7 ? 'à commander' : 'OK'; return `<div class="hbar"><span><span class="dot" style="background:${color(p.couleur)}"></span> ${esc(pNom(p))}</span><div class="tr"><div class="fi" style="width:${j === null ? 100 : Math.max(2, Math.min(j, 30) / 30 * 100)}%;${j !== null && j < 7 ? 'background:var(--bad)' : ''}"></div></div><b class="num ${cls}">${j === null ? fmt(p.stock) + ' bt.' : Math.floor(j) + ' j'}<span class="small muted"> · ${lab}</span></b></div>`; }).join('') : '<p class="muted">Ajoute tes parfums dans « Stock &amp; parfums ».</p>'}</section>
  <div class="grid">
    <section class="card" id="tb-jours"><h2>📅 Bouteilles par jour de la semaine</h2>${hm.size ? `<div class="hm" style="grid-template-columns:minmax(90px,1.4fr) repeat(7,minmax(0,1fr))"><span></span>${JS.map((j) => `<span class="h">${j}</span>`).join('')}
      ${[...hm].map(([k, r]) => `<span>${esc(k)}</span>${r.map((v, i) => { const o = v / hmMax; return `<span class="cell" title="${esc(k)} · ${JS[i]} : ${v} bouteilles" style="background:color-mix(in srgb,var(--gold) ${Math.round(8 + o * 92)}%,transparent);color:${o > .55 ? 'var(--goldink)' : 'var(--ink)'}">${v || ''}</span>`; }).join('')}`).join('')}</div>` : '<p class="muted">—</p>'}</section>
    <section class="card" id="tb-clients"><h2>⭐ Meilleurs clients</h2>${top.length ? `<div class="scroll"><table><thead><tr><th>Client</th><th class="num">Achats</th><th class="num">Montant</th><th>Dernier achat</th></tr></thead><tbody>${top.map(([k, o]) => `<tr><td><b>${esc(k)}</b></td><td class="num">${o.n}</td><td class="num">${F(o.ca)}</td><td>${dShort(o.last)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">—</p>'}</section>
  </div>
  <p class="small muted">Les ventes sont les commandes livrées, comptées à leur date de vente. La période précédente a la même durée, juste avant.</p>`;
};
function drawCA() {
  const el = $('#ch-ca'); if (!el) return;
  const D = tbData(), P = D.serie, W = Math.max(280, el.clientWidth), H = 270, mt = 16, mb = 28;
  const max = Math.max(1, ...P.map((p) => p.ca)); const e10 = Math.pow(10, Math.floor(Math.log10(max / 4)));
  const st = [1, 2, 2.5, 5, 10].map((k) => k * e10).find((k) => max / k <= 5) || 10 * e10; const top = Math.ceil(max / st) * st;
  const ticks = []; for (let v = 0; v <= top + 1e-9; v += st) ticks.push(v);
  const ml = Math.max(...ticks.map((v) => short(v).length)) * 7 + 14, mr = 10;
  const x = (i) => ml + (P.length === 1 ? (W - ml - mr) / 2 : i * (W - ml - mr) / (P.length - 1));
  const y = (v) => mt + (1 - v / top) * (H - mt - mb);
  const every = Math.ceil(P.length / Math.max(2, Math.floor((W - ml) / 70)));
  const line = (k) => P.map((p, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ',' + y(p[k]).toFixed(1)).join('');
  el.innerHTML = `<svg height="${H}" role="img" aria-label="Chiffre d'affaires et marge par période">
    ${ticks.map((v) => `<line x1="${ml}" x2="${W - mr}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${ml - 8}" y="${y(v) + 4}" text-anchor="end">${short(v)}</text>`).join('')}
    ${P.map((p, i) => ((i % every === 0 && P.length - 1 - i >= every / 2) || i === P.length - 1) ? `<text x="${x(i)}" y="${H - 8}" text-anchor="${i === 0 ? 'start' : i === P.length - 1 ? 'end' : 'middle'}">${esc(p.l)}</text>` : '').join('')}
    <path d="${line('ca')}L${x(P.length - 1)},${y(0)}L${x(0)},${y(0)}Z" fill="var(--gold)" opacity=".18"/>
    <path d="${line('ca')}" fill="none" stroke="var(--gold)" stroke-width="3" stroke-linejoin="round" pathLength="1" class="${$('#main').classList.contains('anim') ? 'draw' : ''}"/>
    <path d="${line('marge')}" fill="none" stroke="var(--ink)" stroke-width="2" stroke-dasharray="5 4"/>
    ${P.length <= 31 ? P.map((p, i) => `<circle cx="${x(i)}" cy="${y(p.ca)}" r="3.5" fill="var(--gold)"/>`).join('') : ''}
    <line id="ch-guide" y1="${mt}" y2="${H - mb}" stroke="var(--muted)" stroke-dasharray="2 3" visibility="hidden"/>
    <rect x="${ml}" y="0" width="${W - ml - mr}" height="${H}" fill="transparent" id="ch-hit"/></svg><div class="tip" hidden></div>`;
  const tip = $('.tip', el), g = $('#ch-guide', el);
  const show = (px) => {
    let i = 0; P.forEach((_, k) => { if (Math.abs(x(k) - px) < Math.abs(x(i) - px)) i = k; });
    const p = P[i]; g.setAttribute('x1', x(i)); g.setAttribute('x2', x(i)); g.setAttribute('visibility', 'visible');
    tip.innerHTML = `<b>${esc(p.a === p.b ? dLong(p.a) : dMini(p.a) + ' – ' + dMini(p.b))}</b>CA : ${F(p.ca)}<br>Marge : ${F(p.marge)}<br>${fmt(p.bt)} bouteilles · ${p.nb} vente${p.nb > 1 ? 's' : ''}`;
    tip.hidden = false; const w = tip.offsetWidth; let l = x(i) + 12; if (l + w > W) l = x(i) - w - 12; tip.style.left = Math.max(0, l) + 'px'; tip.style.top = Math.max(0, y(p.ca) - 70) + 'px';
  };
  const hit = $('#ch-hit', el);
  hit.addEventListener('pointermove', (e) => show(e.clientX - el.getBoundingClientRect().left));
  hit.addEventListener('pointerleave', () => { tip.hidden = true; g.setAttribute('visibility', 'hidden'); });
}
const AFTER = {tableau: drawCA};
let lastW = 0;
const ro = new ResizeObserver((en) => { const w = Math.round(en[0].contentRect.width); if (w === lastW) return; lastW = w; if (AFTER[S.view]) requestAnimationFrame(() => AFTER[S.view] && AFTER[S.view]()); });

V.commandes = () => {
  const q = S.q.trim().toLowerCase();
  const f = S.filtre;
  let list = S.commandes.filter((c) => f === 'toutes' || (f === 'atraiter' ? ['nouvelle', 'programmee', 'preparee'].includes(c.statut) : c.statut === f));
  if (q) list = list.filter((c) => [c.num, c.client, c.tel, c.adresse, c.canal, resume(c)].join(' ').toLowerCase().includes(q));
  list.sort((a, b) => String(b.creeLe || b.dateCommande).localeCompare(String(a.creeLe || a.dateCommande)));
  const chip = (k, l) => `<button class="chip" data-act="filtre" data-f="${k}" aria-pressed="${f === k}">${l}</button>`;
  return `<div class="row"><h2 style="font-size:28px">🛒 Commandes</h2><span class="sp"></span><button class="btn gold" data-act="newCmd">➕ Nouvelle commande</button></div>
  <div class="row"><div class="chips">${chip('atraiter', 'À traiter')}${chip('nouvelle', 'Nouvelles')}${chip('programmee', 'Programmées')}${chip('preparee', 'Préparées')}${chip('livree', 'Livrées')}${chip('annulee', 'Annulées')}${chip('toutes', 'Toutes')}</div>
  <span class="sp"></span><input type="search" id="q" placeholder="Chercher un client, un numéro…" value="${esc(S.q)}" style="max-width:320px" aria-label="Rechercher"></div>
  <section class="card">${list.length ? list.map(cmdRow).join('') : `<div class="empty"><b>Aucune commande ici</b>Enregistre chaque commande reçue sur WhatsApp, Facebook, TikTok ou par appel avec « Nouvelle commande ».</div>`}</section>`;
};

V.stock = () => {
  const ps = [...S.parfums].sort((a, b) => String(a.nom).localeCompare(String(b.nom), 'fr'));
  const val = ps.filter((p) => p.actif !== false).reduce((s, p) => s + Math.max(0, num(p.stock)) * num(p.cout), 0);
  const tot = ps.filter((p) => p.actif !== false).reduce((s, p) => s + num(p.stock), 0);
  return `<div class="row"><h2 style="font-size:28px">🍾 Stock &amp; parfums</h2><span class="sp"></span>${manquants().length ? `<button class="btn gold" data-act="gamme">✨ ${S.parfums.length ? 'Ajouter les parfums manquants' : 'Créer ma gamme N’TCHAN'}</button>` : ''}<button class="btn" data-act="newParfum">Ajouter un parfum</button></div>
  <div class="grid">${kpi('📦 Bouteilles en stock', fmt(tot))}${kpi('💎 Valeur du stock (coût)', F(val))}${kpi('⚠️ Parfums sous le seuil', String(alertesStock().length))}</div>
  ${galerie()}
  <section class="card">${ps.length ? `<div class="scroll"><table><thead><tr><th>Parfum</th><th class="num">Prix</th><th class="num">Coût</th><th class="num">Stock</th><th class="num">Seuil</th><th>État</th><th></th></tr></thead><tbody>
  ${ps.map((p) => { const low = num(p.stock) <= num(p.seuil ?? cfg().seuil); return `<tr><td class="pn">${thumb(p)} <b>${esc(p.nom)}</b> <span class="muted">${esc(p.format || '')}</span>${p.actif === false ? ' <span class="badge b-annulee">Archivé</span>' : ''}</td>
    <td class="num">${F(p.prix)}</td><td class="num">${F(p.cout)}</td><td class="num"><b>${fmt(p.stock)}</b></td><td class="num">${fmt(p.seuil ?? cfg().seuil)}</td>
    <td>${num(p.stock) <= 0 ? '<span class="badge b-du">Rupture</span>' : low ? '<span class="badge b-nouvelle">À réapprovisionner</span>' : '<span class="badge b-paye">OK</span>'}</td>
    <td class="num"><button class="btn sm gold" data-act="reappro" data-id="${p.id}">📦 Réappro</button> <button class="btn sm" data-act="ajust" data-id="${p.id}">Inventaire</button> <button class="btn sm" data-act="editParfum" data-id="${p.id}">Modifier</button></td></tr>`; }).join('')}
  </tbody></table></div>` : `<div class="empty"><b>Aucun parfum</b>Crée ta gamme en une fois : les 9 parfums N'TCHAN sont déjà listés, il te reste à saisir les prix et le stock.<div style="margin-top:12px"><button class="btn gold" data-act="gamme">Créer ma gamme N’TCHAN</button></div></div>`}</section>
  <section class="card"><h2>🔄 Derniers mouvements de stock</h2>${S.mouvements.length ? `<div class="scroll"><table><thead><tr><th>Date</th><th>Parfum</th><th class="num">Quantité</th><th>Motif</th></tr></thead><tbody>
  ${S.mouvements.slice(0, 40).map((m) => `<tr><td>${esc(new Date(m.date).toLocaleString('fr-FR', {dateStyle: 'short', timeStyle: 'short'}))}</td><td>${esc(m.parfumNom)}</td><td class="num ${m.qte > 0 ? 'up' : 'down'}"><b>${m.qte > 0 ? '+' : '−'}${fmt(Math.abs(m.qte))}</b></td><td>${esc(m.motif)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">Les entrées et sorties de stock s’afficheront ici.</p>'}</section>`;
};

V.ventes = () => {
  const list = S.commandes.filter((c) => c.statut === 'livree').sort((a, b) => String(dateVente(b)).localeCompare(String(dateVente(a))));
  const t = today(), sj = stats(list.filter((c) => dateVente(c) === t));
  const mm = (() => { const d = parseD(t); return {a: ymd(new Date(d.getFullYear(), d.getMonth(), 1)), b: t}; })();
  const sm = stats(list.filter((c) => dateVente(c) >= mm.a && dateVente(c) <= mm.b));
  const du = list.filter((c) => !c.paye);
  return `<div class="row"><h2 style="font-size:28px">💰 Ventes</h2><span class="sp"></span><button class="btn gold" data-act="newVente">⚡ Vente directe</button></div>
  <div class="grid">${kpi('☀️ Aujourd’hui', F(sj.ca), `${sj.nb} vente${sj.nb > 1 ? 's' : ''} · ${fmt(sj.bouteilles)} bouteilles`)}${kpi('🗓️ Depuis le début du mois', F(sm.ca), `marge estimée ${F(sm.marge)}`)}${kpi('⏳ À encaisser', F(du.reduce((s, c) => s + totalCmd(c), 0)), `${du.length} vente${du.length > 1 ? 's' : ''}`)}</div>
  <section class="card"><p class="small muted" style="margin-top:0">Une commande devient une vente quand tu la marques « Livrée ». La vente directe sert aux ventes au comptoir.</p>
  ${list.length ? list.slice(0, 150).map(cmdRow).join('') : `<div class="empty"><b>Pas encore de vente</b>Marque une commande « Livrée » ou enregistre une vente directe.</div>`}</section>`;
};

V.factures = () => {
  const fs = [...S.factures].sort((a, b) => String(b.num).localeCompare(String(a.num)));
  const sans = S.commandes.filter((c) => c.statut !== 'annulee' && !c.factureNum).sort((a, b) => String(b.num).localeCompare(String(a.num)));
  return `<div class="row"><h2 style="font-size:28px">🧾 Factures</h2></div>
  <p class="muted" style="margin:-6px 0 0">Chaque nouvelle commande reçoit sa facture tout de suite, avant même la livraison. Touche « 📲 Envoyer au client » pour la partager sur WhatsApp. Si la commande change, la facture se met à jour toute seule.</p>
  ${sans.length ? `<section class="card"><h2>🧾 Commandes sans facture (${sans.length})</h2>${sans.map((c) => `<div class="row" style="padding:8px 0;border-top:1px solid var(--line)"><span class="sp"><b>${esc(c.num)}</b> · ${esc(c.client)} · ${dShort(c.statut === 'livree' ? dateVente(c) : c.dateCommande)} ${badge(c)}</span><b>${F(totalCmd(c))}</b><button class="btn sm gold" data-act="facture" data-id="${c.id}">Créer la facture</button></div>`).join('')}</section>` : ''}
  <section class="card">${fs.length ? `<div class="scroll"><table><thead><tr><th>N°</th><th>Date</th><th>Client</th><th class="num">Montant</th><th>Paiement</th><th></th></tr></thead><tbody>
  ${fs.map((f) => { const c = S.commandes.find((x) => x.id === f.commandeId); const paye = c ? c.paye : f.paye; return `<tr><td><b>${esc(f.num)}</b></td><td>${dShort(f.date)}</td><td>${esc(f.client)}</td><td class="num">${F(f.total)}</td><td>${paye ? '<span class="badge b-paye">Payée</span>' : '<span class="badge b-du">À régler</span>'}</td><td class="num"><button class="btn sm" data-act="voirFacture" data-id="${f.id}">Voir / PDF</button></td></tr>`; }).join('')}
  </tbody></table></div>` : `<div class="empty"><b>Aucune facture</b>Enregistre une commande : sa facture numérotée, avec ton logo, est créée aussitôt.</div>`}</section>`;
};

V.bilans = () => {
  const p = periode(), list = ventesEntre(p.a, p.b), s = stats(list), sp = stats(ventesEntre(p.pa, p.pb));
  const recues = S.commandes.filter((c) => c.dateCommande >= p.a && c.dateCommande <= p.b);
  const annulees = recues.filter((c) => c.statut === 'annulee').length;
  const jours = []; for (let d = p.a; d <= p.b; d = addDays(d, 1)) jours.push(d);
  const mx = Math.max(1, ...jours.map((d) => s.parJour.get(d) || 0));
  const isM = S.periode.type === 'mois';
  const cols = jours.map((d, i) => { const v = s.parJour.get(d) || 0; const h = (v / mx) * 100; const lab = isM ? (i % 5 === 0 || i === jours.length - 1 ? String(parseD(d).getDate()) : '') : parseD(d).toLocaleDateString('fr-FR', {weekday: 'short'}); return `<div class="c" title="${dLong(d)} : ${F(v)}">${!isM && v ? `<em style="bottom:calc(${h}% + 20px)">${esc(grp(v / 1000))}k</em>` : ''}<i class="${v ? '' : 'z'}" style="height:${Math.max(1, h)}%"></i><span>${esc(lab)}</span></div>`; }).join('');
  const parf = [...s.parParfum].sort((a, b) => b[1].ca - a[1].ca);
  const chip = (k, l) => `<button class="chip" data-act="ptype" data-f="${k}" aria-pressed="${S.periode.type === k}">${l}</button>`;
  return `<div class="row"><h2 style="font-size:28px">${p.titre}</h2><span class="sp"></span><div class="chips">${chip('semaine', 'Semaine')}${chip('mois', 'Mois')}</div></div>
  <div class="row"><button class="btn sm" data-act="pnav" data-f="-1" aria-label="Période précédente">‹</button><b style="font-size:18px">${esc(p.label)}</b><button class="btn sm" data-act="pnav" data-f="1" aria-label="Période suivante">›</button><button class="btn sm" data-act="pnav" data-f="0">Aujourd’hui</button><span class="sp"></span>
  <button class="btn sm gold" data-act="bilanPdf">Télécharger le bilan (PDF)</button><button class="btn sm" data-act="bilanCsv">Exporter les ventes (CSV)</button></div>
  <div class="grid">
    ${kpi('💰 Chiffre d’affaires', F(s.ca), evol(s.ca, sp.ca, p.comp))}
    ${kpi('📈 Marge estimée', F(s.marge), s.ca ? `${(s.marge / s.ca * 100).toFixed(1).replace('.', ',')} % du CA` : '')}
    ${kpi('🍾 Bouteilles vendues', fmt(s.bouteilles), evol(s.bouteilles, sp.bouteilles, p.comp))}
    ${kpi('🧮 Ventes', String(s.nb), `panier moyen ${F(s.panier)}`)}
    ${kpi('📥 Commandes reçues', String(recues.length), `${annulees} annulée${annulees > 1 ? 's' : ''}`)}
    ${kpi('✅ Encaissé', F(s.encaisse), `reste à encaisser ${F(s.du)}`)}
  </div>
  <section class="card"><h2>💹 Chiffre d’affaires par jour</h2>${s.nb ? `<div class="cols" role="img" aria-label="Chiffre d'affaires par jour de la période">${cols}</div>` : '<p class="muted">Aucune vente livrée sur cette période.</p>'}</section>
  <div class="grid">
    <section class="card"><h2>🍹 Par parfum</h2>${parf.length ? hbars(parf.map(([k, v]) => [k, v.ca]), F) + `<p class="small muted">${parf.map(([k, v]) => `${esc(k)} : ${fmt(v.q)} bt.`).join(' · ')}</p>` : '<p class="muted">—</p>'}</section>
    <section class="card"><h2>📣 Par canal de commande</h2>${s.parCanal.size ? hbars([...s.parCanal].sort((a, b) => b[1] - a[1]), F) : '<p class="muted">—</p>'}</section>
    <section class="card"><h2>⭐ Meilleurs clients</h2>${s.parClient.size ? hbars([...s.parClient].sort((a, b) => b[1] - a[1]).slice(0, 6), F) : '<p class="muted">—</p>'}</section>
  </div>
  <p class="small muted">Les ventes comptent les commandes livrées, à leur date de vente. La marge est estimée avec le coût de chaque parfum au moment de la commande.</p>`;
};

V.reglages = () => {
  const c = cfg();
  return `<div class="row"><h2 style="font-size:28px">⚙️ Réglages</h2><span class="sp"></span><button class="btn gold" data-act="editCfg">Modifier</button></div>
  <div class="grid">
    <section class="card"><h2>🏢 Entreprise (en-tête des factures)</h2><img src="logo-blanc.jpg" alt="Logo des factures" style="width:150px;background:#fff;border-radius:10px;padding:6px">
      <p><b>${esc(c.entreprise)}</b><br>${esc(c.tel)}<br>${esc(c.adresse) || '<span class="muted">Adresse non renseignée</span>'}<br>${esc(c.email)}</p><p><i>${esc(c.slogan)}</i></p></section>
    <section class="card"><h2>⏰ Rappels</h2><p>Rappel du soir à <b>${esc(c.rappel)}</b>. La veille de chaque livraison, la commande apparaît dans « Ce soir » sur l’accueil.</p>
      <p>Seuil d’alerte de stock par défaut : <b>${fmt(c.seuil)}</b> bouteilles. Heure de livraison par défaut : <b>${esc(c.heureLivraison)}</b>.</p></section>
  </div>
  <section class="card" id="ntfy"><h2>🔔 Notifications sur téléphone (ntfy)</h2>
  ${topic() ? `<p>Canal N’TCHAN : <b class="mono">${esc(topic())}</b></p>
    <ol class="steps">
      <li>📲 Installe l’application gratuite <b>ntfy</b> (App Store ou Google Play) sur le téléphone de chaque producteur. Aucun compte n’est nécessaire.</li>
      <li>➕ Dans ntfy, touche <b>+</b>, puis saisis le nom du canal <b class="mono">${esc(topic())}</b> (serveur ntfy.sh, celui par défaut).</li>
      <li>🧪 Vérifie : <button class="btn sm gold" data-act="ntfyTest">🔔 Envoyer une notification d’essai</button></li>
      <li>✨ C’est tout : pour chaque commande programmée, l’application envoie elle-même le rappel, qui arrive à ${esc(c.rappel)} le soir de la préparation sur tous les téléphones abonnés.</li>
    </ol>
    <p class="small muted">ntfy garde un rappel 3 jours au plus : pour une livraison plus lointaine, le rappel part tout seul dès que l’application est ouverte dans les 3 jours qui précèdent. Garde le nom du canal pour vous : toute personne qui le connaît peut lire les rappels.</p>
    <button class="btn sm" data-act="ntfyNew">Changer de canal</button>`
  : `<p>Recevez une notification sur vos téléphones le soir de chaque préparation, avec l’application gratuite <b>ntfy</b> (sans compte).</p><button class="btn gold" data-act="ntfyNew">🔔 Activer les notifications</button>`}</section>
  <section class="card"><h2>👤 Compte</h2><p>Connecté : <b>${esc(S.email || '')}</b></p><button class="btn" data-act="deconnexion">Se déconnecter</button></section>`;
};

// ================= Formulaires =================
function parfumForm(p) {
  const c = cfg();
  const f = modal(p ? 'Modifier le parfum' : 'Nouveau parfum', `<div class="f2">
    <label>Parfum<input type="text" name="nom" required value="${esc(p?.nom || '')}" list="dl-gamme" autocomplete="off" placeholder="ex. Gingembre, Bissap, Ananas…"></label><datalist id="dl-gamme">${CATALOGUE.map((k) => `<option value="${esc(k.nom)}">`).join('')}</datalist>
    <label>Format<input type="text" name="format" value="${esc(p?.format || '')}" placeholder="ex. 50 cl"></label>
    <label>Prix de vente (FCFA)<input type="number" name="prix" min="0" inputmode="numeric" required value="${esc(p?.prix ?? PRIX_BOUTEILLE)}"></label>
    <label>Coût de revient (FCFA)<input type="number" name="cout" min="0" inputmode="numeric" value="${esc(p?.cout ?? '')}"></label>
    ${p ? '' : `<label>Stock de départ (bouteilles)<input type="number" name="stock" min="0" inputmode="numeric" value="0"></label>`}
    <label>Seuil d’alerte<input type="number" name="seuil" min="0" inputmode="numeric" value="${esc(p?.seuil ?? c.seuil)}"></label>
    <label>Couleur<input type="color" name="couleur" value="${color(p?.couleur)}" style="width:100%;height:44px"></label></div>
    ${p ? `<label class="check"><input type="checkbox" name="archive" ${p.actif === false ? 'checked' : ''}> Archiver ce parfum (n’est plus vendu)</label>` : ''}`,
  {onSubmit: async (fd) => {
    const d = {nom: String(fd.get('nom')).trim(), format: String(fd.get('format') || '').trim(), prix: num(fd.get('prix')), cout: num(fd.get('cout')), seuil: num(fd.get('seuil')), couleur: color(fd.get('couleur')), actif: !fd.get('archive')};
    if (p) { await db().doc('parfums/' + p.id).update(d); toast('Parfum mis à jour.'); }
    else {
      d.stock = num(fd.get('stock')); d.creeLe = new Date().toISOString();
      const ref = await db().collection('parfums').add(d);
      await addMvt({id: ref.id, ...d}, d.stock, 'Stock de départ');
      toast('Parfum ajouté.');
    }
  }});
  // Un parfum de la gamme prend sa couleur de liquide
  const nom = $('[name=nom]', f), col = $('[name=couleur]', f);
  if (!p) nom.addEventListener('change', () => { const k = catOf(nom.value); if (k) col.value = k.couleur; });
}
// Parfums de la gamme pas encore créés
const manquants = () => CATALOGUE.filter((k) => !S.parfums.some((p) => catOf(p.nom) === k));
function galerie() {
  const sd = cfg().seuil;
  const mx = Math.max(1, ...actifs().map((p) => Math.max(num(p.stock), num(p.seuil ?? sd) * 2)));
  return `<section class="card" id="galerie"><h2>🍾 Ta gamme en stock</h2><p class="small muted" style="margin-top:0">${CATALOGUE.length} parfums. La jauge suit le stock de chaque parfum ; touche une bouteille pour l’agrandir.</p><div class="gal">
  ${CATALOGUE.map((k) => { const ps = S.parfums.filter((p) => catOf(p.nom) === k && p.actif !== false); const st = ps.reduce((s, p) => s + num(p.stock), 0);
    const se = ps.length ? Math.max(...ps.map((p) => num(p.seuil ?? sd))) : sd, etat = st <= 0 ? 'down' : st <= se ? 'warn' : 'up';
    return `<figure class="gi">${k.photo ? `<button type="button" class="gph" data-act="voirPhoto" data-f="${k.cle}" aria-label="Agrandir la photo ${esc(k.nom)}"><img src="produits/${k.cle}.jpg" alt="Bouteille N'TCHAN ${esc(k.nom)}" loading="lazy"></button>` : `<div class="gph none">${silhouette(k.couleur, k.nom)}<span>Photo à venir</span></div>`}
    <figcaption><b>${esc(k.nom)}</b>${ps.length ? `<span class="jauge ${etat}" role="img" aria-label="${fmt(st)} bouteilles"><i style="width:${Math.max(0, Math.min(100, st / mx * 100))}%"></i></span><small class="${etat}">${fmt(Math.max(0, st))} bt.${st <= 0 ? ' · rupture' : st <= se ? ' · à réapprovisionner' : ''}</small>` : '<small class="muted">pas encore créé</small>'}</figcaption></figure>`; }).join('')}</div></section>`;
}
function gammeForm() {
  const c = cfg(), ks = manquants();
  if (!ks.length) { toast('Toute la gamme est déjà créée.'); return; }
  const f = modal('Créer ma gamme N’TCHAN', `<p class="muted" style="margin:0">Coche les parfums que tu vends et saisis ton stock. Seuls les parfums cochés <b>avec un prix</b> sont créés ; tu pourras tout modifier ensuite.</p>
    <div class="f2"><label>Format des bouteilles<input type="text" name="format" placeholder="ex. 75 cl"></label><label>Seuil d’alerte (bouteilles)<input type="number" name="seuil" min="0" inputmode="numeric" value="${esc(c.seuil)}"></label></div>
    <div class="gm"><div class="gmh"><span></span><span>Parfum</span><span>Prix (FCFA)</span><span>Coût (FCFA)</span><span>Stock</span></div>
    ${ks.map((k) => `<div class="gmr">${k.photo ? `<img class="thumb" src="produits/${k.cle}.jpg" alt="">` : `<span class="thumb ph">${silhouette(k.couleur, k.nom)}</span>`}
      <label class="check"><input type="checkbox" name="on_${k.cle}" checked> <b>${esc(k.nom)}</b></label>
      <input type="number" min="0" inputmode="numeric" name="prix_${k.cle}" aria-label="Prix ${esc(k.nom)}" value="${PRIX_BOUTEILLE}">
      <input type="number" min="0" inputmode="numeric" name="cout_${k.cle}" aria-label="Coût ${esc(k.nom)}" placeholder="Coût">
      <input type="number" min="0" inputmode="numeric" name="stock_${k.cle}" aria-label="Stock ${esc(k.nom)}" placeholder="0"></div>`).join('')}</div>
    <p class="small muted" style="margin:0">Prix de vente : ${F(PRIX_BOUTEILLE)} la bouteille (modifiable). Le coût saisi pour le premier parfum est recopié sur les cases vides des autres.</p>`,
  {wide: true, submit: 'Créer les parfums', onSubmit: async (fd) => {
    const fmtB = String(fd.get('format') || '').trim(), seuil = num(fd.get('seuil'));
    const todo = ks.filter((k) => fd.get('on_' + k.cle) && num(fd.get('prix_' + k.cle)) > 0);
    if (!todo.length) { toast('Saisis le prix d’au moins un parfum coché.', 'bad'); return false; }
    for (const k of todo) {
      const d = {nom: k.nom, format: fmtB, prix: num(fd.get('prix_' + k.cle)), cout: num(fd.get('cout_' + k.cle)), stock: num(fd.get('stock_' + k.cle)), seuil, couleur: k.couleur, actif: true, creeLe: new Date().toISOString()};
      const ref = await db().collection('parfums').add(d);
      if (d.stock) await addMvt({id: ref.id, ...d}, d.stock, 'Stock de départ');
    }
    toast(todo.length + ' parfum' + (todo.length > 1 ? 's créés' : ' créé') + '.');
  }});
  // Le premier prix / coût saisi se recopie dans les cases vides
  for (const t of ['cout']) {
    const first = $(`[name=${t}_${ks[0].cle}]`, f);
    first.addEventListener('change', () => ks.slice(1).forEach((k) => { const i = $(`[name=${t}_${k.cle}]`, f); if (!i.value) i.value = first.value; }));
  }
}
function mvtForm(p, type) {
  const re = type === 'reappro';
  modal(re ? 'Réapprovisionner ' + pNom(p) : 'Inventaire de ' + pNom(p), `<p class="muted" style="margin:0">Stock actuel : <b>${fmt(p.stock)}</b> bouteilles.</p>
    <label>${re ? 'Bouteilles ajoutées (production ou achat)' : 'Stock compté réellement'}<input type="number" name="q" min="0" inputmode="numeric" required></label>
    <label>Note<input type="text" name="note" placeholder="${re ? 'ex. Production du jour' : 'ex. Casse, perte…'}"></label>`,
  {onSubmit: async (fd) => {
    const q = num(fd.get('q')); const note = String(fd.get('note') || '').trim();
    const ns = re ? num(p.stock) + q : q; const delta = ns - num(p.stock);
    if (!delta) return;
    await db().doc('parfums/' + p.id).update({stock: ns});
    await addMvt(p, delta, (re ? 'Réapprovisionnement' : 'Inventaire') + (note ? ' · ' + note : ''));
    toast('Stock de ' + pNom(p) + ' : ' + fmt(ns) + ' bouteilles.');
  }});
}
const progFields = (c) => {
  const cf = cfg(); const liv = c?.dateLivraison || addDays(today(), 1);
  return `<div class="f2"><label>Date de livraison<input type="date" name="dateLivraison" id="f-liv" value="${esc(liv)}"></label>
    <label>Heure de livraison<input type="time" name="heureLivraison" value="${esc(c?.heureLivraison || cf.heureLivraison)}"></label>
    <label>Préparer le (soir)<input type="date" name="datePrep" id="f-prep" value="${esc(c?.datePrep || (liv > today() ? addDays(liv, -1) : today()))}"></label></div>
    ${S.mcp ? `<label class="check"><input type="checkbox" name="agenda" checked> Ajouter les rappels dans Google Agenda (préparation à ${esc(cf.rappel)} et livraison)</label>` : ''}`;
};
async function agenda(c) {
  const cf = cfg(); const mcp = S.mcp; if (!mcp) throw {code: 'unavailable'};
  const desc = `${c.num} · ${c.client}${c.tel ? ' (' + c.tel + ')' : ''}\n${resume(c)}\nTotal : ${grp(totalCmd(c))} FCFA${c.paye ? ' (payée)' : ' (à encaisser)'}\n${c.adresse || ''}\n${c.notes || ''}`;
  await mcp.callTool('Google Calendar', 'create_event', {summary: `N'TCHAN · Préparer ${c.num} (${c.client})`, startTime: plusMin(c.datePrep, cf.rappel, 0), endTime: plusMin(c.datePrep, cf.rappel, 30), description: desc, overrideReminders: [{method: 'popup', minutes: 0}]});
  await mcp.callTool('Google Calendar', 'create_event', {summary: `N'TCHAN · Livrer ${c.num} (${c.client})`, startTime: plusMin(c.dateLivraison, c.heureLivraison, 0), endTime: plusMin(c.dateLivraison, c.heureLivraison, 60), location: c.adresse || '', description: desc, overrideReminders: [{method: 'popup', minutes: 60}]});
}
async function avecAgenda(fd, c) {
  if (!fd.get('agenda') || !c.dateLivraison) return;
  try { await agenda(c); toast('Commande enregistrée et rappels ajoutés à Google Agenda.'); }
  catch (e) { toast('Commande enregistrée. ' + calErr(e), 'bad'); }
}
function linkPrep(f) {
  const liv = $('#f-liv', f), prep = $('#f-prep', f);
  if (liv && prep) liv.addEventListener('change', () => { if (liv.value) prep.value = liv.value > today() ? addDays(liv.value, -1) : today(); });
}

function cmdForm(c, direct) {
  const ps = actifs();
  if (!ps.length) { toast('Ajoute d’abord au moins un parfum dans « Stock & parfums ».', 'bad'); location.hash = '#stock'; return; }
  const oldQ = new Map((c?.lignes || []).map((l) => [l.parfumId, num(l.qte)]));
  const lines = ps.map((p) => { const q = oldQ.get(p.id) || 0; const dispo = num(p.stock) + (c?.statut !== 'annulee' ? q : 0); return `<div class="ln">${thumb(p)}
    <div><b>${esc(p.nom)}</b> ${esc(p.format || '')}<small>${F(p.prix)} · ${fmt(dispo)} en stock</small></div>
    <div class="step"><button type="button" data-step="-1" aria-label="Moins ${esc(p.nom)}">−</button><input type="number" min="0" inputmode="numeric" name="q_${esc(p.id)}" data-prix="${num(p.prix)}" data-dispo="${dispo}" value="${q}" aria-label="Quantité ${esc(p.nom)}"><button type="button" data-step="1" aria-label="Plus ${esc(p.nom)}">+</button></div></div>`; }).join('');
  const t = direct ? 'Vente directe' : c ? 'Modifier ' + c.num : 'Nouvelle commande';
  const f = modal(t, `
    <div class="f2"><label>Client<input type="text" name="client" required value="${esc(c?.client || (direct ? 'Client comptoir' : ''))}" list="dl-clients" autocomplete="off"></label>
    <label>Téléphone<input type="tel" name="tel" value="${esc(c?.tel || '')}"></label>
    ${direct ? '' : `<label>Reçue via<select name="canal">${CANAUX.map((k) => `<option ${(c?.canal || 'WhatsApp') === k ? 'selected' : ''}>${k}</option>`).join('')}</select></label>
    <label>Lieu de livraison<input type="text" name="adresse" value="${esc(c?.adresse || '')}" placeholder="Commune, quartier, repère"></label>`}</div>
    <datalist id="dl-clients">${[...new Set(S.commandes.map((x) => x.client).filter(Boolean))].slice(0, 200).map((n) => `<option value="${esc(n)}">`).join('')}</datalist>
    <div><b>Parfums commandés</b>${lines}</div>
    <div class="f2"><label>Remise (FCFA)<input type="number" min="0" name="remise" inputmode="numeric" value="${esc(c?.remise || 0)}"></label>
    ${direct ? '' : `<label>Frais de livraison (FCFA)<input type="number" min="0" name="livraison" inputmode="numeric" value="${esc(c?.livraison || 0)}"></label>`}
    <label>Mode de paiement<select name="mode">${PAIEMENTS.map((k) => `<option ${(c?.modePaiement || 'Espèces') === k ? 'selected' : ''}>${k}</option>`).join('')}</select></label></div>
    <label class="check"><input type="checkbox" name="paye" ${(c ? c.paye : direct) ? 'checked' : ''}> Déjà payée</label>
    ${direct || (c && c.statut === 'livree') ? '' : `<details ${c?.dateLivraison ? 'open' : ''}><summary><b>Programmer la livraison maintenant</b> (facultatif)</summary><input type="hidden" name="prog" value="">${progFields(c)}</details>`}
    <label>Notes<textarea name="notes" placeholder="Instructions, mode de livraison…">${esc(c?.notes || '')}</textarea></label>
    <div class="total"><span>Total</span><span id="tot">0 FCFA</span></div><p class="small" id="warn" style="margin:0"></p>`,
  {wide: true, submit: direct ? 'Enregistrer la vente' : 'Enregistrer la commande', onSubmit: async (fd, form) => {
    const lignes = ps.map((p) => ({parfumId: p.id, nom: pNom(p), qte: num(fd.get('q_' + p.id)), prix: num(p.prix), cout: num(p.cout)})).filter((l) => l.qte > 0);
    // garder le prix d'origine pour une commande modifiée
    lignes.forEach((l) => { const o = (c?.lignes || []).find((x) => x.parfumId === l.parfumId); if (o) { l.prix = num(o.prix); l.cout = num(o.cout); } });
    if (!lignes.length) { toast('Ajoute au moins une bouteille.', 'bad'); return false; }
    const det = $('details', form);
    const prog = det && det.open && fd.get('dateLivraison');
    const d = {client: String(fd.get('client')).trim(), tel: String(fd.get('tel') || '').trim(), lignes, remise: num(fd.get('remise')), livraison: num(fd.get('livraison')),
      paye: !!fd.get('paye'), modePaiement: String(fd.get('mode') || ''), notes: String(fd.get('notes') || '').trim()};
    if (!direct) { d.canal = String(fd.get('canal') || c?.canal || 'Autre'); d.adresse = String(fd.get('adresse') || '').trim(); }
    if (prog) { d.dateLivraison = String(fd.get('dateLivraison')); d.heureLivraison = String(fd.get('heureLivraison') || cfg().heureLivraison); d.datePrep = String(fd.get('datePrep') || d.dateLivraison); }
    d.total = totalCmd(d);
    if (c) {
      if (prog && c.statut === 'nouvelle') d.statut = 'programmee';
      const actif = c.statut !== 'annulee';
      await db().doc('commandes/' + c.id).update(d);
      if (actif) await stockDiff(c.lignes, lignes, 'Modification ' + c.num, c.id);
      toast('Commande ' + c.num + ' mise à jour.');
      if (prog) await avecAgenda(fd, {...c, ...d});
    } else {
      const y = today().slice(0, 4);
      d.num = `CMD-${y}-${pad(nextSeq(S.commandes, new RegExp('^CMD-' + y + '-(\\d+)$')), 4)}`;
      d.dateCommande = today(); d.creeLe = new Date().toISOString();
      if (direct) { d.statut = 'livree'; d.dateVente = today(); d.canal = 'Boutique'; }
      else d.statut = prog ? 'programmee' : 'nouvelle';
      const ref = await db().collection('commandes').add(d);
      await stockDiff([], lignes, (direct ? 'Vente ' : 'Commande ') + d.num, ref.id);
      if (prog) await avecAgenda(fd, {id: ref.id, ...d});
      // La facture est prête tout de suite, à envoyer au client avant même la livraison
      const nc = {id: ref.id, ...d};
      setTimeout(() => facturer(nc, `✅ ${direct ? 'Vente' : 'Commande'} ${d.num} enregistrée, stock mis à jour. Sa facture est prête : envoie-la au client.`).catch((e) => toast(errMsg(e), 'bad')), 30);
    }
  }});
  const upd = () => {
    let st = 0; const w = [];
    $$('input[data-prix]', f).forEach((i) => { const q = num(i.value); st += q * num(i.dataset.prix); if (q > num(i.dataset.dispo)) w.push(i.getAttribute('aria-label').replace('Quantité ', '')); });
    const tot = Math.max(0, st - num(f.elements.remise?.value) + num(f.elements.livraison?.value));
    $('#tot', f).textContent = F(tot);
    $('#warn', f).textContent = w.length ? 'Attention, stock insuffisant pour : ' + w.join(', ') + '. Tu peux quand même enregistrer et réapprovisionner ensuite.' : '';
    $('#warn', f).className = 'small ' + (w.length ? 'down' : '');
  };
  f.addEventListener('input', upd);
  f.addEventListener('click', (e) => { const b = e.target.closest('[data-step]'); if (!b) return; const i = $('input', b.parentElement); i.value = Math.max(0, num(i.value) + num(b.dataset.step)); upd(); });
  linkPrep(f); upd();
}
function progForm(c) {
  const f = modal('Programmer ' + c.num, `<p class="muted" style="margin:0">${esc(c.client)} · ${esc(resume(c))}</p>
    <label>Lieu de livraison<input type="text" name="adresse" value="${esc(c.adresse || '')}"></label>${progFields(c)}`,
  {submit: 'Programmer', onSubmit: async (fd) => {
    const d = {adresse: String(fd.get('adresse') || '').trim(), dateLivraison: String(fd.get('dateLivraison')), heureLivraison: String(fd.get('heureLivraison')), datePrep: String(fd.get('datePrep'))};
    if (!d.dateLivraison) { toast('Choisis une date de livraison.', 'bad'); return false; }
    if (c.statut === 'nouvelle') d.statut = 'programmee';
    await db().doc('commandes/' + c.id).update(d);
    toast(c.num + ' programmée : préparation ' + dLong(d.datePrep) + ', livraison ' + dLong(d.dateLivraison) + '.');
    await avecAgenda(fd, {...c, ...d});
  }});
  linkPrep(f);
}
function livrerForm(c) {
  modal('Livrer ' + c.num, `<p style="margin:0">${esc(c.client)} · <b>${F(totalCmd(c))}</b></p>
    <label>Date de la vente<input type="date" name="dateVente" value="${today()}"></label>
    <label class="check"><input type="checkbox" name="paye" checked> Payée</label>
    <label>Mode de paiement<select name="mode">${PAIEMENTS.map((k) => `<option ${(c.modePaiement || 'Espèces') === k ? 'selected' : ''}>${k}</option>`).join('')}</select></label>`,
  {submit: 'Confirmer la livraison', onSubmit: async (fd) => {
    await db().doc('commandes/' + c.id).update({statut: 'livree', dateVente: String(fd.get('dateVente') || today()), paye: !!fd.get('paye'), modePaiement: String(fd.get('mode'))});
    toast(c.num + ' livrée et comptée dans les ventes.');
  }});
}
function payerForm(c) {
  modal('Encaisser ' + c.num, `<p style="margin:0">${esc(c.client)} · <b>${F(totalCmd(c))}</b></p>
    <label>Mode de paiement<select name="mode">${PAIEMENTS.map((k) => `<option>${k}</option>`).join('')}</select></label>`,
  {submit: 'Marquer payée', onSubmit: async (fd) => { await db().doc('commandes/' + c.id).update({paye: true, modePaiement: String(fd.get('mode'))}); toast(c.num + ' encaissée.'); }});
}
function cfgForm() {
  const c = cfg();
  modal('Réglages', `<div class="f2">
    <label>Nom de l’entreprise<input type="text" name="entreprise" value="${esc(c.entreprise)}"></label>
    <label>Téléphone<input type="tel" name="tel" value="${esc(c.tel)}"></label>
    <label>Adresse<input type="text" name="adresse" value="${esc(c.adresse)}"></label>
    <label>E-mail<input type="email" name="email" value="${esc(c.email)}"></label>
    <label>Slogan<input type="text" name="slogan" value="${esc(c.slogan)}"></label>
    <label>Heure du rappel du soir<input type="time" name="rappel" value="${esc(c.rappel)}"></label>
    <label>Heure de livraison par défaut<input type="time" name="heureLivraison" value="${esc(c.heureLivraison)}"></label>
    <label>Seuil d’alerte par défaut<input type="number" min="0" name="seuil" value="${esc(c.seuil)}"></label></div>`,
  {wide: true, onSubmit: async (fd) => {
    const d = {}; ['entreprise', 'tel', 'adresse', 'email', 'slogan', 'rappel', 'heureLivraison'].forEach((k) => { d[k] = String(fd.get(k) || '').trim(); }); d.seuil = num(fd.get('seuil'));
    if (!d.rappel) d.rappel = DEF.rappel;
    await db().doc('config/general').set({...S.config, ...d}); toast('Réglages enregistrés.');
  }});
}

// ================= Factures et PDF =================
let logoCache = null;
async function logo() {
  if (logoCache) return logoCache;
  const b = await (await fetch('logo-blanc.jpg')).blob();
  logoCache = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(b); });
  return logoCache;
}
async function save(filename, data) {
  const type = /\.pdf$/i.test(filename) ? 'application/pdf' : /\.csv$/i.test(filename) ? 'text/csv;charset=utf-8' : 'application/octet-stream';
  const url = URL.createObjectURL(new Blob([data], {type}));
  const a = document.createElement('a'); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
async function facturer(c, intro) {
  let f = S.factures.find((x) => x.commandeId === c.id);
  if (!f) {
    const y = today().slice(0, 4);
    f = {num: `FAC-${y}-${pad(nextSeq(S.factures, new RegExp('^FAC-' + y + '-(\\d+)$')), 4)}`, commandeId: c.id, commandeNum: c.num, date: c.statut === 'livree' ? dateVente(c) : today(),
      client: c.client, tel: c.tel || '', adresse: c.adresse || '', lignes: c.lignes, remise: num(c.remise), livraison: num(c.livraison), total: totalCmd(c), paye: !!c.paye, creeLe: new Date().toISOString()};
    const ref = await db().collection('factures').add(f); f = {id: ref.id, ...f};
    await db().doc('commandes/' + c.id).update({factureNum: f.num});
    if (!intro) toast('Facture ' + f.num + ' créée.');
  }
  voirFacture(f, intro, c);
}
function factureData(f) {
  const c = S.commandes.find((x) => x.id === f.commandeId);
  return c ? {...f, client: c.client, tel: c.tel, adresse: c.adresse, lignes: c.lignes, remise: num(c.remise), livraison: num(c.livraison), total: totalCmd(c), paye: c.paye, modePaiement: c.modePaiement} : f;
}
// Numéro WhatsApp : 0X XX XX XX XX (Côte d'Ivoire) -> 225XXXXXXXXXX
const waNum = (t) => { let d = String(t || '').replace(/\D/g, ''); if (d.startsWith('00')) d = d.slice(2); if (d.length === 10) d = '225' + d; return d.length >= 11 ? d : ''; };
function messageFacture(f) {
  const cf = cfg();
  return `Bonjour ${f.client} 👋\nMerci pour votre commande ${cf.entreprise} ! 🍾\n\n🧾 Facture ${f.num}\n${(f.lignes || []).filter((l) => l.qte > 0).map((l) => `• ${l.qte} × ${l.nom}`).join('\n')}\n💰 Total : ${grp(f.total)} FCFA${f.paye ? ' (payée ✅)' : ' (à régler à la livraison)'}\n\nVous trouverez la facture en pièce jointe.\n${cf.slogan}\n📞 ${cf.tel}`;
}
async function envoyerFacture(f) {
  const nom = `Facture-${f.num}.pdf`, buf = await pdfFacture(f), txt = messageFacture(f);
  // Sur téléphone : partage direct du PDF (WhatsApp, Messenger, e-mail…)
  try {
    const file = new File([buf], nom, {type: 'application/pdf'});
    if (navigator.canShare && navigator.canShare({files: [file]})) { await navigator.share({files: [file], text: txt, title: nom}); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  // Sinon : on enregistre le PDF puis on ouvre WhatsApp avec le message prêt
  await save(nom, buf);
  const n = waNum(f.tel);
  window.open(`https://wa.me/${n}?text=${encodeURIComponent(txt)}`, '_blank', 'noopener');
  toast('📎 PDF enregistré : joins-le à la conversation WhatsApp qui vient de s’ouvrir.');
}
function voirFacture(f0, intro, cmd) {
  const f = factureData(f0), cf = cfg();
  const st = (f.lignes || []).reduce((s, l) => s + num(l.qte) * num(l.prix), 0);
  const rc = cmd || S.commandes.find((x) => x.id === f.commandeId); if (rc) S.lastCmd = rc;
  const re = intro && rc ? ntfyEtat(rc) : '', rb = re === 'go' || re === 'ok' ? `<span class="btn sm ok">🔔 Rappel ntfy envoyé automatiquement pour le ${quandPrep(rc).toLocaleString('fr-FR', {weekday: 'long', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'})}</span>` : re ? ntfyBtn(rc) : '';
  modal('🧾 Facture ' + f.num, `${intro ? `<div class="okmsg">${esc(intro)}${rb ? `<div style="margin-top:10px">${rb}</div>` : ''}</div>` : ''}<div class="inv"><div class="hd"><div><img src="logo-blanc.jpg" alt="Logo N'TCHAN"><div class="small"><b>${esc(cf.entreprise)}</b><br>${esc(cf.tel)}${cf.adresse ? '<br>' + esc(cf.adresse) : ''}${cf.email ? '<br>' + esc(cf.email) : ''}</div></div>
    <div style="text-align:right"><h3>FACTURE</h3><div>N° <b>${esc(f.num)}</b></div><div>Date : ${dShort(f.date)}</div><div>Commande : ${esc(f.commandeNum || '')}</div>${(() => { const c = S.commandes.find((x) => x.id === f.commandeId) || cmd; return c && c.dateLivraison && c.statut !== 'livree' ? `<div>Livraison prévue : ${dShort(c.dateLivraison)}${c.heureLivraison ? ' à ' + esc(c.heureLivraison) : ''}</div>` : ''; })()}<div style="margin-top:10px"><b>Client</b><br>${esc(f.client)}${f.tel ? '<br>' + esc(f.tel) : ''}${f.adresse ? '<br>' + esc(f.adresse) : ''}</div></div></div>
    <div class="scroll" style="margin-top:14px"><table><thead><tr><th>Désignation</th><th class="num">Qté</th><th class="num">Prix unitaire</th><th class="num">Montant</th></tr></thead><tbody>
    ${(f.lignes || []).map((l) => `<tr><td>${esc(l.nom)}</td><td class="num">${fmt(l.qte)}</td><td class="num">${F(l.prix)}</td><td class="num">${F(l.qte * l.prix)}</td></tr>`).join('')}
    <tr><td colspan="3" class="num">Sous-total</td><td class="num">${F(st)}</td></tr>
    ${f.remise ? `<tr><td colspan="3" class="num">Remise</td><td class="num">−${F(f.remise)}</td></tr>` : ''}${f.livraison ? `<tr><td colspan="3" class="num">Frais de livraison</td><td class="num">${F(f.livraison)}</td></tr>` : ''}
    <tr class="tt"><td colspan="3" class="num">TOTAL</td><td class="num">${F(f.total)}</td></tr></tbody></table></div>
    <p><b>${f.paye ? 'Payée' + (f.modePaiement ? ' par ' + esc(f.modePaiement) : '') : 'À régler à la livraison'}</b></p><p style="text-align:center"><i>${esc(cf.slogan)}</i><br>Merci pour votre confiance !</p></div>`,
  {wide: true, extra: `<button type="button" class="btn" id="dl-fac">⬇️ Télécharger le PDF</button><button type="button" class="btn gold" id="send-fac">📲 Envoyer au client</button>`});
  $('#dl-fac').addEventListener('click', async () => { try { await save(`Facture-${f.num}.pdf`, await pdfFacture(f)); } catch (e) { toast(errMsg(e), 'bad'); } });
  $('#send-fac').addEventListener('click', async (e) => { const b = e.currentTarget; b.disabled = true; try { await envoyerFacture(f); } catch (err) { toast(errMsg(err), 'bad'); } finally { b.disabled = false; } });
}
function pdfBase(titre) {
  if (!window.jspdf) throw {message: 'Le module PDF n’a pas pu se charger. Vérifie ta connexion et recharge la page.'};
  const doc = new window.jspdf.jsPDF({unit: 'mm', format: 'a4'});
  doc.setFillColor(242, 183, 53); doc.rect(0, 0, 210, 7, 'F'); doc.rect(0, 290, 210, 7, 'F');
  return doc;
}
function pdfFooter(doc) {
  const cf = cfg(); doc.setFont('helvetica', 'italic'); doc.setFontSize(10); doc.setTextColor(90, 80, 60);
  doc.text(cf.slogan + '   ·   ' + cf.entreprise + '   ·   ' + cf.tel, 105, 284, {align: 'center'});
}
function pdfTable(doc, y, heads, rows, widths, aligns) {
  const x0 = 14; doc.setFontSize(10);
  doc.setFillColor(22, 19, 12); doc.rect(x0, y, 182, 8, 'F'); doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold');
  let x = x0; heads.forEach((h, i) => { doc.text(h, aligns[i] === 'r' ? x + widths[i] - 2 : x + 2, y + 5.5, {align: aligns[i] === 'r' ? 'right' : 'left'}); x += widths[i]; });
  y += 8; doc.setFont('helvetica', 'normal'); doc.setTextColor(22, 19, 12);
  rows.forEach((r, k) => {
    if (y > 268) { doc.addPage(); y = 16; }
    if (k % 2) { doc.setFillColor(253, 243, 216); doc.rect(x0, y, 182, 7, 'F'); }
    let xx = x0; r.forEach((v, i) => { const s = doc.splitTextToSize(String(v), widths[i] - 4)[0]; doc.text(s, aligns[i] === 'r' ? xx + widths[i] - 2 : xx + 2, y + 5, {align: aligns[i] === 'r' ? 'right' : 'left'}); xx += widths[i]; });
    y += 7;
  });
  return y;
}
async function pdfFacture(f0) {
  const f = factureData(f0), cf = cfg(), doc = pdfBase();
  try { doc.addImage(await logo(), 'JPEG', 14, 12, 52, 44); } catch (_) {}
  doc.setTextColor(22, 19, 12); doc.setFont('helvetica', 'bold'); doc.setFontSize(26); doc.text('FACTURE', 196, 22, {align: 'right'});
  doc.setFontSize(11); doc.setFont('helvetica', 'normal');
  doc.text('N° ' + f.num, 196, 30, {align: 'right'}); doc.text('Date : ' + dShort(f.date), 196, 36, {align: 'right'}); if (f.commandeNum) doc.text('Commande : ' + f.commandeNum, 196, 42, {align: 'right'});
  doc.setFont('helvetica', 'bold'); doc.text(cf.entreprise, 14, 64); doc.setFont('helvetica', 'normal');
  let y = 69; [cf.tel, cf.adresse, cf.email].filter(Boolean).forEach((l) => { doc.text(l, 14, y); y += 5; });
  doc.setFillColor(253, 243, 216); doc.roundedRect(120, 56, 76, 30, 2, 2, 'F');
  doc.setFont('helvetica', 'bold'); doc.text('Facturé à', 124, 62); doc.setFont('helvetica', 'normal');
  let yc = 68; [f.client, f.tel, f.adresse].filter(Boolean).forEach((l) => { doc.text(doc.splitTextToSize(l, 68)[0], 124, yc); yc += 5.5; });
  const st = (f.lignes || []).reduce((s, l) => s + num(l.qte) * num(l.prix), 0);
  y = pdfTable(doc, 96, ['Désignation', 'Qté', 'Prix unitaire', 'Montant'], (f.lignes || []).map((l) => [l.nom, grp(l.qte), grp(l.prix) + ' FCFA', grp(l.qte * l.prix) + ' FCFA']), [92, 20, 35, 35], ['l', 'r', 'r', 'r']);
  y += 4; const tl = (lab, v, bold) => { doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.text(lab, 150, y, {align: 'right'}); doc.text(v, 194, y, {align: 'right'}); y += 6; };
  doc.setFontSize(11); tl('Sous-total', grp(st) + ' FCFA'); if (f.remise) tl('Remise', '-' + grp(f.remise) + ' FCFA'); if (f.livraison) tl('Frais de livraison', grp(f.livraison) + ' FCFA');
  doc.setFillColor(242, 183, 53); doc.rect(110, y - 4.5, 86, 10, 'F'); doc.setFontSize(13); y += 1.5; tl('TOTAL', grp(f.total) + ' FCFA', true);
  y += 6; doc.setFontSize(11); doc.setFont('helvetica', 'bold');
  doc.text(f.paye ? 'Facture payée' + (f.modePaiement ? ' par ' + f.modePaiement : '') + '.' : 'Montant à régler à la livraison.', 14, y);
  doc.setFont('helvetica', 'normal'); doc.text('Merci pour votre confiance !', 14, y + 7);
  pdfFooter(doc);
  return doc.output('arraybuffer');
}
async function pdfBilan() {
  const p = periode(), list = ventesEntre(p.a, p.b), s = stats(list), sp = stats(ventesEntre(p.pa, p.pb)), cf = cfg(), doc = pdfBase();
  try { doc.addImage(await logo(), 'JPEG', 14, 11, 34, 29); } catch (_) {}
  doc.setTextColor(22, 19, 12); doc.setFont('helvetica', 'bold'); doc.setFontSize(22); doc.text(p.titre, 196, 22, {align: 'right'});
  doc.setFontSize(12); doc.setFont('helvetica', 'normal'); doc.text(p.label + ' (du ' + dShort(p.a) + ' au ' + dShort(p.b) + ')', 196, 30, {align: 'right'});
  doc.text('Édité le ' + dShort(today()), 196, 36, {align: 'right'});
  const ev = (a, b) => { const v = pct(a, b); return v === null ? '' : ' (' + (v >= 0 ? '+' : '') + v.toFixed(1).replace('.', ',') + ' % ' + p.comp + ')'; };
  let y = 52; doc.setFontSize(11);
  [['Chiffre d’affaires', grp(s.ca) + ' FCFA' + ev(s.ca, sp.ca)], ['Marge estimée', grp(s.marge) + ' FCFA'], ['Bouteilles vendues', grp(s.bouteilles) + ev(s.bouteilles, sp.bouteilles)],
   ['Nombre de ventes', grp(s.nb) + ' · panier moyen ' + grp(s.panier) + ' FCFA'], ['Encaissé', grp(s.encaisse) + ' FCFA · reste à encaisser ' + grp(s.du) + ' FCFA']]
    .forEach(([k, v], i) => { if (i % 2 === 0) { doc.setFillColor(253, 243, 216); doc.rect(14, y - 5, 182, 8, 'F'); } doc.setFont('helvetica', 'bold'); doc.text(k.replace('’', "'"), 16, y); doc.setFont('helvetica', 'normal'); doc.text(v, 70, y); y += 8; });
  y += 6; doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.text('Ventes par parfum', 14, y); y += 3;
  y = pdfTable(doc, y, ['Parfum', 'Bouteilles', 'CA', 'Part'], [...s.parParfum].sort((a, b) => b[1].ca - a[1].ca).map(([k, v]) => [k, grp(v.q), grp(v.ca) + ' FCFA', s.ca ? (v.ca / s.ca * 100).toFixed(1).replace('.', ',') + ' %' : '-']), [92, 30, 40, 20], ['l', 'r', 'r', 'r']);
  y += 8; doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.text('Ventes par canal', 14, y); y += 3;
  y = pdfTable(doc, y, ['Canal', 'CA'], [...s.parCanal].sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, grp(v) + ' FCFA']), [142, 40], ['l', 'r']);
  y += 8; if (y > 230) { doc.addPage(); y = 20; } doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.text('État du stock au ' + dShort(today()), 14, y); y += 3;
  y = pdfTable(doc, y, ['Parfum', 'Stock', 'Seuil', 'État'], actifs().map((x) => [pNom(x), grp(x.stock), grp(x.seuil ?? cf.seuil), num(x.stock) <= 0 ? 'Rupture' : num(x.stock) <= num(x.seuil ?? cf.seuil) ? 'À réapprovisionner' : 'OK']), [92, 25, 25, 40], ['l', 'r', 'r', 'l']);
  pdfFooter(doc);
  return doc.output('arraybuffer');
}
function csvBilan() {
  const p = periode(); const q = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  const rows = [['Date de vente', 'N° commande', 'Client', 'Canal', 'Parfum', 'Quantité', 'Prix unitaire', 'Montant ligne', 'Remise', 'Livraison', 'Total commande', 'Payée', 'Mode de paiement']];
  ventesEntre(p.a, p.b).forEach((c) => (c.lignes || []).forEach((l, i) => rows.push([dateVente(c), c.num, c.client, c.canal, l.nom, l.qte, l.prix, l.qte * l.prix, i ? '' : c.remise || 0, i ? '' : c.livraison || 0, i ? '' : totalCmd(c), c.paye ? 'oui' : 'non', c.modePaiement || ''])));
  return '﻿' + rows.map((r) => r.map(q).join(';')).join('\r\n');
}

// ================= Actions =================
const byId = (id) => S.commandes.find((c) => c.id === id);
document.addEventListener('click', async (e) => {
  if (e.target.closest('[data-close]')) { closeModal(); return; }
  const b = e.target.closest('[data-act]'); if (!b) return;
  const a = b.dataset.act, id = b.dataset.id, c = id ? byId(id) : null, p = id ? S.parfums.find((x) => x.id === id) : null;
  try {
    switch (a) {
      case 'newCmd': cmdForm(null, false); break;
      case 'newVente': cmdForm(null, true); break;
      case 'editCmd': cmdForm(c, false); break;
      case 'prog': progForm(c); break;
      case 'livrer': livrerForm(c); break;
      case 'payer': payerForm(c); break;
      case 'prep': await db().doc('commandes/' + id).update({statut: 'preparee', datePreparee: today()}); toast(c.num + ' préparée.'); break;
      case 'annuler': confirmer('Annuler ' + c.num + ' ?', 'Les bouteilles réservées retournent dans le stock.', 'Annuler la commande', async () => {
        await db().doc('commandes/' + id).update({statut: 'annulee'}); await stockDiff(c.lignes, [], 'Annulation ' + c.num, id); toast(c.num + ' annulée, stock remis à jour.'); }); break;
      case 'supprCmd': confirmer('Supprimer ' + c.num + ' ?', 'Elle disparaîtra des ventes et des bilans.' + (c.statut !== 'annulee' && c.statut !== 'livree' ? ' Les bouteilles retournent dans le stock.' : ''), 'Supprimer', async () => {
        if (c.statut !== 'annulee' && c.statut !== 'livree') await stockDiff(c.lignes, [], 'Suppression ' + c.num, id);
        await db().doc('commandes/' + id).delete(); toast(c.num + ' supprimée.'); }); break;
      case 'facture': await facturer(c); break;
      case 'voirFacture': voirFacture(S.factures.find((x) => x.id === id)); break;
      case 'newParfum': parfumForm(null); break;
      case 'plus': plusSheet($('#sheet').hidden); break;
      case 'sheetClose': plusSheet(false); break;
      case 'gamme': gammeForm(); break;
      case 'voirPhoto': { const k = CATALOGUE.find((x) => x.cle === b.dataset.f); modal(k.nom, `<img src="produits/${k.cle}.jpg" alt="Bouteille N'TCHAN ${esc(k.nom)}" style="display:block;max-height:70vh;margin:0 auto;border-radius:12px">`); break; }
      case 'editParfum': parfumForm(p); break;
      case 'reappro': mvtForm(p, 'reappro'); break;
      case 'ajust': mvtForm(p, 'ajust'); break;
      case 'filtre': S.filtre = b.dataset.f; render(); break;
      case 'tbRange': S.tb.range = b.dataset.f; render(); break;
      case 'tbParfum': S.tb.parfum = S.tb.parfum === b.dataset.f ? '' : b.dataset.f; render(); break;
      case 'ptype': S.periode.type = b.dataset.f; render(); break;
      case 'pnav': { const k = num(b.dataset.f); if (!k) S.periode.ref = today(); else if (S.periode.type === 'semaine') S.periode.ref = addDays(S.periode.ref, 7 * k); else { const d = parseD(S.periode.ref); S.periode.ref = ymd(new Date(d.getFullYear(), d.getMonth() + k, 1)); } render(); break; }
      case 'bilanPdf': { const pp = periode(); await save(`${pp.titre.replace(/ /g, '-')}-${pp.a}.pdf`, await pdfBilan()); break; }
      case 'bilanCsv': { const pp = periode(); await save(`Ventes-${pp.a}-au-${pp.b}.csv`, csvBilan()); break; }
      case 'editCfg': cfgForm(); break;
      case 'partager': e.preventDefault(); plusSheet(false); partager(); break;
      case 'ntfyGo': b.disabled = true; try { await ntfyCommande(c); toast('🔔 Rappel programmé pour ' + quandPrep(c).toLocaleString('fr-FR', {weekday: 'long', hour: '2-digit', minute: '2-digit'}) + '.'); } finally { b.disabled = false; } break;
      case 'ntfyTest': b.disabled = true; try { await ntfyPublier({title: "🍾 N'TCHAN · Essai", message: 'Les rappels N’TCHAN arrivent bien sur ce téléphone ✅', tags: ['tada'], priority: 3}); toast('🔔 Notification d’essai envoyée.'); } finally { b.disabled = false; } break;
      case 'deconnexion': await NStore.auth.signOut(); break;
      case 'ntfyNew': {
        const r = new Uint8Array(8); crypto.getRandomValues(r);
        const t = 'ntchan-' + [...r].map((x) => x.toString(36).padStart(2, '0')).join('').slice(0, 12);
        const go = async () => { await db().doc('config/general').set({...S.config, ntfy: t}); toast('🔔 Canal ' + t + ' créé. Abonnez-vous-y dans ntfy.'); };
        if (topic()) confirmer('Changer de canal ntfy ?', 'Les téléphones devront s’abonner au nouveau canal, et les rappels déjà programmés arriveront sur l’ancien.', 'Changer', go); else await go();
        break; }
    }
  } catch (err) { toast(errMsg(err), 'bad'); }
});
document.addEventListener('input', (e) => { if (e.target.id === 'q') { S.q = e.target.value; render(); } });
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('#modal').hidden) closeModal();
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[role=button][data-act]')) { e.preventDefault(); e.target.click(); }
});
ro.observe($('#main'));
setInterval(() => { if (S.view === 'accueil' && $('#modal').hidden) render(); }, 60000);

// ================= Démarrage =================
route();
function ecranConnexion(msg) {
  const m = $('#main');
  if (!NStore.ok) {
    m.innerHTML = `<section class="card login"><h2>⚙️ Configuration à terminer</h2><p>L’application n’est pas encore reliée à sa base de données. Renseigne l’adresse et la clé du projet Supabase dans le fichier <b>config.js</b> du dépôt GitHub (voir le guide README).</p></section>`;
    return;
  }
  m.innerHTML = `<form class="card login" id="login" novalidate>
    <img src="logo-blanc.jpg" alt="Logo N'TCHAN">
    <h2>🔐 Connexion producteurs</h2>
    <p class="muted" style="margin:0">Accès réservé à l’équipe N’TCHAN.</p>
    ${msg ? `<div class="errmsg">${esc(msg)}</div>` : ''}
    <label>E-mail<input type="email" name="email" autocomplete="username" required inputmode="email"></label>
    <label>Mot de passe<input type="password" name="pw" autocomplete="current-password" required></label>
    <button class="btn gold" type="submit">Se connecter</button>
  </form>`;
  const f = $('#login');
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); const b = $('[type=submit]', f); b.disabled = true; b.textContent = 'Connexion…';
    try { await NStore.auth.signIn(String(f.email.value).trim(), f.pw.value); demarrer(); }
    catch (err) { ecranConnexion(/invalid/i.test(err.message) ? 'E-mail ou mot de passe incorrect.' : 'Connexion impossible : ' + err.message); }
  });
  $('input', f).focus();
}
function demarrer() {
  if (demarre) return; demarre = true; document.body.classList.add('in');
  const d = NStore.db; S.db = d;
  render();
  const timer = setTimeout(() => { S.slow = true; render(); }, 10000);
  const sub = (q, key, many = true) => q.onSnapshot((snap) => {
    S[key] = many ? snap.docs.map((x) => ({id: x.id, ...x.data()})) : (snap.exists ? {...snap.data()} : {});
    S.loaded[key] = true;
    clearTimeout(timer); S.slow = false;
    render();
    if (key === 'commandes' || key === 'config') autoRappels();
  }, (err) => { clearTimeout(timer); S.loaded[key] = true; toast('Lecture impossible : ' + (err && err.message), 'bad'); render(); });
  sub(d.collection('parfums'), 'parfums');
  sub(d.collection('commandes'), 'commandes');
  sub(d.collection('factures'), 'factures');
  sub(d.collection('mouvements').orderBy('date', 'desc').limit(100), 'mouvements');
  sub(d.doc('config/general'), 'config', false);
}
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js', {scope: './'}).catch(() => {});
(async () => {
  S.dl = true; S.mcp = null;
  const s0 = await NStore.auth.session().catch(() => null);
  if (s0) { S.email = s0.user && s0.user.email; demarrer(); } else ecranConnexion();
  NStore.auth.onChange((ev, ss) => { if (ss && ss.user) S.email = ss.user.email; if (ev === 'SIGNED_OUT') location.reload(); });
})();
}
