/* Arc Admin: everything that talks to Firebase. No page code here.
   Reads: access, admin_notes, pt, payments, config on every start (kept on the phone for a fast start), the rest when a page needs it.
   Writes: same documents and fields as before, the client app reads them. Only the admin account may write: the Firestore rules decide that,
   not this file (so no email address stands in this public code). Every write is one batch (all of it or nothing) and gives up after 15 s with a clear message. */
import * as K from './coach.js?v=29967785';
import { tr } from './lang.js?v=29967785';
const { DAY, now, ymdA, ymdT, itCalc, tpEx, tpRun, tpClone, dpClone, fixA } = K;
const V = '13.5.1', FB = `https://www.gstatic.com/firebasejs/${V}/`;
const { initializeApp } = await import(FB + 'firebase-app.js');
const { getAuth, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signInWithRedirect, signOut } = await import(FB + 'firebase-auth.js');
const { getFirestore, collection, getDocs, getDoc, doc, query, orderBy, limit, serverTimestamp, Timestamp, writeBatch, where, documentId } = await import(FB + 'firebase-firestore.js');
/* the name 'arc-admin' gives this app its own saved login, so logging in or out here never changes the user app on the same phone */
const app = initializeApp({ apiKey: 'AIzaSyDX0n631ZFkFA9c82WEMUA8Vd9uHC9g7XU', authDomain: 'arc-log-test.firebaseapp.com', projectId: 'arc-log-test',
  storageBucket: 'arc-log-test.firebasestorage.app', messagingSenderId: '33350628265', appId: '1:33350628265:web:40c0861f20a176c2960ab8' }, 'arc-admin');
const auth = getAuth(app), db = getFirestore(app);
export const APP = 'https://designer-annapurna.github.io/arc-log-test/app/';
const WA_DEFAULT = '916375996245';

/* ---------- small helpers ---------- */
export const tsMs = x => !x ? null : typeof x === 'number' ? x : x.toMillis ? x.toMillis() : x.seconds != null ? x.seconds * 1000 : null;
const ls = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) { } }, json: k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } } };
export { ls };
const d = (...p) => doc(db, ...p), col = (...p) => collection(db, ...p), me = () => (D.user && D.user.email) || '', stamp = () => ({ by: me(), at: serverTimestamp() });
const list = s => s ? s.docs.map(x => ({ ...x.data(), id: x.id })) : [];
/* what to tell the owner when something did not work */
export const why = x => { const c = (x && x.code) || ''; return c === 'permission-denied' ? tr('Permission nahi mili. Admin account se login ho?') : c === 'offline' || c === 'unavailable' ? tr('Internet nahi hai. Net on karke dobara try karo.') : c === 'slow' ? tr('Net bahut dheema hai, save pakka nahi hua. Thodi der me dobara dabao.') : tr('Kaam nahi hua. Dobara try karo.'); };
const err = code => Object.assign(new Error(code), { code });
async function commit(fill) {
  if (navigator.onLine === false) throw err('offline');
  const b = writeBatch(db); fill(b); let t;
  try { await Promise.race([b.commit(), new Promise((_, no) => { t = setTimeout(() => no(err('slow')), 15000); })]); } finally { clearTimeout(t); }
}
const newId = (...p) => doc(col(...p));
/* Firestore answers a query without internet with an empty list: that is no answer, so it must never look like "there is nothing" */
async function docsOf(q) { const s = await getDocs(q); if (s.metadata && s.metadata.fromCache && !s.docs.length) throw err('offline'); return s; }

/* ---------- login ---------- */
export const D = { user: null, cl: [], pay: [], wa: WA_DEFAULT, pic: '', err: '', at: 0, log: null, catLog: null, fromPhone: false };
export function onUser(f) { onAuthStateChanged(auth, async u => { D.user = u || null; f(u || null); }); }
export function login() { const p = new GoogleAuthProvider(); return signInWithPopup(auth, p).catch(x => { if (x && /popup-blocked|operation-not-supported/.test(x.code || '')) return signInWithRedirect(auth, p); throw x; }); }
export async function logout() { forget(); await signOut(auth); }
/* the rules answer the question "is this the admin?" */
export async function isAdmin() { try { await docsOf(query(col('access_log'), limit(1))); return true; } catch (x) { if (x && x.code === 'permission-denied') return false; throw x; } }

/* ---------- clients, payments, settings ---------- */
export const left = c => c.unlimited ? Infinity : c.exp ? (c.exp - now()) / DAY : -Infinity;
export const group = c => c.status === 'deleted' ? 'deleted' : c.status === 'pending' ? 'pending' : c.status === 'active' ? (left(c) > 0 ? 'active' : 'over') : 'band';
export const nameOf = c => c.an || c.name || (c.email || '').split('@')[0] || tr('Naam nahi');
/* the name the client filled in, when the coach calls them something else; '' when both are the same */
const plain = n => String(n || '').replace(/\s+/g, ' ').trim();
export const ownName = c => { const n = plain(c.name); return n && n.toLowerCase() !== plain(nameOf(c)).toLowerCase() ? n : ''; };
/* search over both names, email and number: every word has to be found, in any order */
export const finds = (c, q) => { const hay = [nameOf(c), plain(c.name), c.email, c.phone, fmtPh(c.phone)].join(' ').toLowerCase(); return String(q || '').toLowerCase().split(/\s+/).filter(Boolean).every(w => hay.includes(w.replace(/^0(?=\d{10}$)/, ''))); };
export const hasReq = c => !c.isPTClient && !!(c.pt && c.pt.requestAt) && c.pt.requestAt > (tsMs(c.ptAt) || 0);   /* a request older than the last PT on / off is done */
export const isPT = c => !!c.isPTClient && c.status !== 'deleted';
const client = (x, note, pt) => ({ ...x, exp: tsMs(x.expiresAt), req: tsMs(x.requestedAt), upd: tsMs(x.updatedAt), del: tsMs(x.deletedAt), ok: tsMs(x.approvedAt), from: tsMs(x.planFrom) || tsMs(x.approvedAt),
  an: (note && note.name) || '', note: note || {}, pt: pt ? { ...pt, a: fixA(pt.a), submittedAt: tsMs(pt.submittedAt), updatedAt: tsMs(pt.updatedAt), requestAt: tsMs(pt.requestAt) } : null });
const okPay = p => p.uid && /^\d{4}-\d\d-\d\d$/.test(p.date || '');
const sortPay = l => l.filter(okPay).sort((a, b) => b.date.localeCompare(a.date) || (tsMs(b.at) || 0) - (tsMs(a.at) || 0));
const CK = 'arcadm_cache2';
/* the last copy from this phone, so the app is on the screen before the network answers */
export function fromPhone() { const c = ls.json(CK); if (!c || !Array.isArray(c.cl) || !D.user || c.uid !== D.user.uid) return false; D.cl = c.cl; D.pay = sortPay(c.pay || []); D.wa = c.wa || WA_DEFAULT; D.pic = c.pic || ''; D.at = c.at || 0; D.fromPhone = true; return true; }
function toPhone() { ls.set(CK, JSON.stringify({ uid: D.user && D.user.uid, at: D.at, cl: D.cl, pay: D.pay.slice(0, 400), wa: D.wa, pic: D.pic })); }
export function forget() { ls.set(CK, null); D.cl = []; D.pay = []; D.log = null; D.catLog = null; BOX.clear(); }
export async function loadAll() {
  if (navigator.onLine === false) throw err('offline');
  const [a, n, p, pay, cf] = await Promise.all([docsOf(col('access')), docsOf(col('admin_notes')), docsOf(col('pt')), docsOf(col('payments')).catch(x => { D.payErr = why(x); return null; }), getDoc(d('config', 'app')).catch(() => null)]);
  const N = new Map(list(n).map(x => [x.id, x])), P = new Map(list(p).map(x => [x.id, x]));
  D.cl = list(a).map(x => client(x, N.get(x.id), P.get(x.id))); if (pay) { D.pay = sortPay(list(pay)); D.payErr = ''; }
  const c = cf && cf.exists() ? cf.data() : {}; if (cf) { D.wa = String(c.wa || '') || WA_DEFAULT; D.pic = c.coachPic || ''; }
  D.at = now(); D.fromPhone = false; toPhone(); freezeNames(); return D;
}
export const byId = id => D.cl.find(c => c.id === id) || null;
/* a change made here is shown at once; the next loadAll brings the server's copy */
const patch = (c, o) => { const x = byId(c.id); Object.assign(c, o); if (x && x !== c) Object.assign(x, o); toPhone(); };   /* the list may have been reloaded while a sheet was open */
/* clients approved long ago had no name of the admin's own, so their name followed their profile: keep the name they have now */
async function freezeNames() { const L = D.cl.filter(c => c.status !== 'pending' && c.status !== 'deleted' && c.ok && c.name && !c.an).slice(0, 20); if (!L.length) return;
  try { await commit(b => L.forEach(c => b.set(d('admin_notes', c.id), { name: String(c.name).slice(0, 40), ...stamp() }, { merge: true }))); L.forEach(c => { c.an = String(c.name).slice(0, 40); }); toPhone(); } catch (e) { } }

/* a line in the change record */
const logRow = (b, c, action, extra = {}) => b.set(newId('access_log'), { uid: c.id, email: c.email || '', name: c.name || '', action, ...extra, ...stamp() });
const acc = (b, c, o, action, extra) => { b.set(d('access', c.id), { ...o, updatedAt: serverTimestamp(), by: me() }, { merge: true }); logRow(b, c, action, extra); };

/* what the plan would be: from today, or added after the current end */
export function planEnd(c, days) { const add = group(c) === 'active' && !c.unlimited; const from = add ? Math.max(c.exp || 0, now()) : now(); return { add, from, until: days === 'unl' ? null : from + days * DAY }; }
/* approve / extend / new plan, with the PT switch, the admin's name and the payment: one tap, all of it or nothing */
export async function givePlan(c, { days, pt, name, pay }) {
  const g = group(c), { add, from, until } = planEnd(c, days), start = add ? (c.from || now()) : now(), unl = days === 'unl';
  const o = unl ? { status: 'active', unlimited: true, expiresAt: null, plan: 'Unlimited', planFrom: Timestamp.fromMillis(c.from && add ? c.from : now()) }
    : { status: 'active', unlimited: false, expiresAt: Timestamp.fromMillis(until), plan: Math.round((until - start) / DAY) + ' din', planFrom: Timestamp.fromMillis(start) };
  const first = g === 'pending' || !c.ok; if (first) o.approvedAt = serverTimestamp();
  const ptNew = pt != null && !!pt !== !!c.isPTClient; if (ptNew) Object.assign(o, { isPTClient: !!pt, ptAt: serverTimestamp(), ptBy: me() });
  const act = g === 'pending' ? 'approve' : unl ? 'unlimited' : add ? 'extend' : 'renew', nm = name != null ? cleanName(name) : null, pid = pay && (pay.id || newId('payments').id);
  await commit(b => { acc(b, c, o, act, { days, until, ...(ptNew && pt ? { pt: true } : {}) });
    if (nm && nm !== c.an) { b.set(d('admin_notes', c.id), { name: nm, ...stamp() }, { merge: true }); }
    if (pay) { b.set(d('payments', pid), { uid: c.id, name: nm || nameOf(c), amount: pay.amount, mode: pay.mode, date: pay.date, note: pay.note || '', ...stamp() }); logRow(b, c, 'pay', { amount: pay.amount, mode: pay.mode }); } });
  if (pay) { D.pay = sortPay([{ uid: c.id, name: nm || nameOf(c), ...pay, id: pid, note: pay.note || '', at: now() }, ...D.pay.filter(p => p.id !== pid)]); }
  patch(c, { status: 'active', unlimited: unl, exp: until, plan: o.plan, from: unl ? now() : start, upd: now(), ...(first ? { ok: now() } : {}), ...(ptNew ? { isPTClient: !!pt, ptAt: now() } : {}), ...(nm ? { an: nm } : {}) });
  D.log = null; return until;
}
export async function setStatus(c, status, action) { await commit(b => acc(b, c, { status }, action, action === 'resume' ? { until: c.unlimited ? null : c.exp } : {})); patch(c, { status, upd: now() }); D.log = null; }
export async function setPT(c, on) { await commit(b => acc(b, c, { isPTClient: !!on, ptAt: serverTimestamp(), ptBy: me() }, on ? 'pt_on' : 'pt_off')); patch(c, { isPTClient: !!on, ptAt: now() }); BOX.delete(c.id); D.log = null; }
export const cleanName = n => String(n || '').replace(/\s+/g, ' ').trim().slice(0, 40);
/* same rule as the client app: 10-digit Indian numbers get +91, others need + and 8–15 digits */
export function normPhone(x) {
  let v = String(x || '').replace(/[\s().-]/g, ''); if (!v) return null;
  const plus = v.startsWith('+'); v = v.replace(/^\+/, ''); if (!/^\d+$/.test(v)) return null;
  if (!plus) { if (v.length === 11 && v[0] === '0') v = v.slice(1); if (v.length === 10) return /^[6-9]/.test(v) ? '+91' + v : null; return v.length === 12 && v.startsWith('91') && /^[6-9]/.test(v[2]) ? '+' + v : null; }
  if (v.startsWith('91')) return v.length === 12 && /^[6-9]/.test(v[2]) ? '+' + v : null;
  return v.length >= 8 && v.length <= 15 ? '+' + v : null;
}
export const fmtPh = p => /^\+91\d{10}$/.test(p || '') ? '+91 ' + p.slice(3, 8) + ' ' + p.slice(8) : (p || '');
/* the admin's own name and / or the number (phoneAt makes the client's app take the new number) */
export async function saveWho(c, { name, phone }) {
  const nm = name == null ? c.an : cleanName(name), ph = phone === undefined ? c.phone || '' : phone, n2 = nm !== c.an, p2 = ph !== (c.phone || ''); if (!n2 && !p2) return false;
  await commit(b => { if (n2) { b.set(d('admin_notes', c.id), { name: nm, ...stamp() }, { merge: true }); logRow(b, c, 'name', { to: nm || null }); }
    if (p2) acc(b, c, { phone: ph, phoneAt: Date.now(), phoneBy: me() }, 'phone', { phone: ph, before: c.phone || null }); });
  patch(c, { an: nm, note: { ...c.note, name: nm }, phone: ph }); D.log = null; return true;
}
/* small private notes about a client: AI chat link, "no diet plan needed" */
export async function saveNote(c, o) { await commit(b => b.set(d('admin_notes', c.id), { ...o, ...stamp() }, { merge: true })); patch(c, { note: { ...c.note, ...o } }); }
/* deletes the training data; the record moves to Deleted */
const PTSUB = ['checkins', 'reports', 'plan', 'diet', 'dlog', 'cnotes', 'meas'];
export async function delClient(c) {
  if (navigator.onLine === false) throw err('offline');
  const refs = [d('users', c.id)]; for (const x of ['workouts', 'runs']) (await docsOf(col('users', c.id, x))).docs.forEach(y => refs.push(y.ref));
  for (const x of PTSUB) try { (await docsOf(col('pt', c.id, x))).docs.forEach(y => refs.push(y.ref)); } catch (e) { if (e.code !== 'permission-denied') throw e; } refs.push(d('pt', c.id));
  for (let i = 0; i < refs.length; i += 400) { const b = writeBatch(db); refs.slice(i, i + 400).forEach(r => b.delete(r)); await b.commit(); }
  await commit(b => acc(b, c, { status: 'deleted', deletedAt: serverTimestamp(), deletedBy: 'admin' }, 'delete', { items: refs.length - 1 }));
  BOX.delete(c.id); patch(c, { status: 'deleted', deletedBy: 'admin', del: now(), pt: null }); D.log = null;
}
export async function purge(c) { await commit(b => { b.delete(d('access', c.id)); b.delete(d('admin_notes', c.id)); b.delete(d('pt', c.id)); logRow(b, c, 'purge'); }); D.cl = D.cl.filter(x => x.id !== c.id); toPhone(); D.log = null; }

/* ---------- payments: { uid, name, amount (whole ₹), mode: 'upi' | 'cash', date: 'YYYY-MM-DD', note, at, by } ---------- */
export const payId = () => newId('payments').id;
export async function savePay(id, c, o, edit) {
  const v = { uid: c.id, name: nameOf(c), amount: o.amount, mode: o.mode, date: o.date, note: o.note || '' };
  await commit(b => { b.set(d('payments', id), edit ? { ...v, updatedAt: serverTimestamp(), by: me() } : { ...v, ...stamp() }, { merge: !!edit }); logRow(b, c, edit ? 'payEdit' : 'pay', { amount: o.amount, mode: o.mode }); });
  const old = D.pay.find(p => p.id === id); D.pay = sortPay([{ ...(old || { at: now() }), ...v, id }, ...D.pay.filter(p => p.id !== id)]); toPhone(); D.log = null;
}
export async function delPay(p) { await commit(b => { b.delete(d('payments', p.id)); b.set(newId('access_log'), { uid: p.uid, name: p.name || '', action: 'payDel', amount: +p.amount, ...stamp() }); }); D.pay = D.pay.filter(x => x.id !== p.id); toPhone(); D.log = null; }
export async function loadLog() { if (!D.log) D.log = list(await docsOf(query(col('access_log'), orderBy('at', 'desc'), limit(300)))).map(x => ({ ...x, at: tsMs(x.at) })); return D.log; }

/* ---------- one client's coaching data ----------
   BOX: client id → what was read. quick() = the few documents the "Aaj" page needs (about 10 reads), the others load a page's full data once. */
const BOX = new Map(), box = c => BOX.get(c.id) || BOX.set(c.id, {}).get(c.id);
export const drop = c => c ? BOX.delete(c.id) : BOX.clear();
const once = async (c, k, f) => { const b = box(c); if (b[k]) return b[k]; const v = await f(); b[k] = v; return v; };
const okW = w => w && isFinite(w.start) && Array.isArray(w.items) ? { ...w, items: w.items.filter(i => i && i.ex != null).map(i => ({ ...i, sets: (Array.isArray(i.sets) ? i.sets : []).filter(s => s && typeof s === 'object') })) } : null;
const ciOf = s => list(s).map(v => ({ ...v, at: tsMs(v.at), updatedAt: tsMs(v.updatedAt) })).filter(v => /^\d{4}-\d\d-\d\d$/.test(v.id) && !isNaN(new Date(v.id + 'T00:00:00'))).sort((a, b) => a.id < b.id ? -1 : 1);
const rpOf = s => new Map(list(s).map(v => [v.id, { text: String(v.text || ''), at: tsMs(v.at) }]));
const tpOf = s => { if (!s.exists()) return null; const v = s.data(); return { ...tpClone(v), ver: +v.ver || 1, sentAt: tsMs(v.sentAt) }; };
const dpOf = s => { if (!s.exists()) return null; const v = s.data(); return { ...dpClone(v), start: v.start || '', ver: +v.ver || 1, sentAt: tsMs(v.sentAt) }; };
export const monday = (t = now()) => { const x = new Date(t); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return x.getTime(); };
export const sunday = (t = now()) => { const x = new Date(t); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - x.getDay()); return x.getTime(); };
export async function quick(c, force) {
  const b = box(c); if (b.q && !force && now() - b.q.at < 10 * 6e4) return b.q;
  const since = ymdA(new Date(now() - 22 * DAY)), P = (...p) => col('pt', c.id, ...p);
  const [ci, rp, tp, dp, ws] = await Promise.all([docsOf(query(P('checkins'), where(documentId(), '>=', since))), docsOf(query(P('reports'), where(documentId(), '>=', since))),
    getDoc(d('pt', c.id, 'plan', 'current')), getDoc(d('pt', c.id, 'diet', 'current')), docsOf(query(col('users', c.id, 'workouts'), where('start', '>=', monday())))]);
  b.tp = { v: tpOf(tp) }; const cur = dpOf(dp);
  b.q = { at: now(), ci: ciOf(ci), rp: rpOf(rp), tp: b.tp.v, dp: cur, days: [...new Set(list(ws).filter(w => isFinite(w.start)).map(w => (new Date(w.start).getDay() + 6) % 7))] };
  return b.q;
}
export const quickNow = c => (BOX.get(c.id) || {}).q || null;
export const workouts = c => once(c, 'w', async () => { const [m, w, r] = await Promise.all([getDoc(d('users', c.id)), docsOf(col('users', c.id, 'workouts')), docsOf(col('users', c.id, 'runs'))]);
  return { custom: (m.exists() && m.data().custom) || [], ws: list(w).map(okW).filter(Boolean).sort((a, b) => b.start - a.start), runs: list(r).filter(x => x.date && +x.km > 0) }; });
export const checkins = c => once(c, 'ci', async () => ciOf(await docsOf(col('pt', c.id, 'checkins'))));
export const reports = c => once(c, 'rp', async () => rpOf(await docsOf(col('pt', c.id, 'reports'))));
export const cnotes = c => once(c, 'cn', async () => rpOf(await docsOf(col('pt', c.id, 'cnotes'))));
export const measures = c => once(c, 'ms', async () => list(await docsOf(col('pt', c.id, 'meas'))).sort((a, b) => a.id < b.id ? -1 : 1));
export const plan = async c => (await once(c, 'tp', async () => ({ v: tpOf(await getDoc(d('pt', c.id, 'plan', 'current'))) }))).v;
export const diet = c => once(c, 'dp', async () => { const from = ymdT(new Date(now() - 13 * DAY)), [cu, fm, lg] = await Promise.all([getDoc(d('pt', c.id, 'diet', 'current')), getDoc(d('pt', c.id, 'diet', 'form')), docsOf(query(col('pt', c.id, 'dlog'), where(documentId(), '>=', from))).catch(() => null)]);
  return { cur: dpOf(cu), form: fm.exists() && fm.data().f ? { f: fm.data().f, at: tsMs(fm.data().at), updatedAt: tsMs(fm.data().updatedAt) } : null, log: Object.fromEntries(list(lg).map(x => [x.id, x])) }; });

export async function saveReport(c, id, text) { const r = d('pt', c.id, 'reports', id); await commit(b => text ? b.set(r, { text, ...stamp() }) : b.delete(r)); const b = box(c); for (const m of [b.rp, b.q && b.q.rp]) if (m) text ? m.set(id, { text, at: now() }) : m.delete(id); }
export async function saveCnote(c, wid, text) { const r = d('pt', c.id, 'cnotes', String(wid)); await commit(b => text ? b.set(r, { text, ...stamp() }) : b.delete(r)); const m = box(c).cn; if (m) text ? m.set(String(wid), { text, at: now() }) : m.delete(String(wid)); }
/* textEn: null clears an old English copy (merge keeps map keys) */
export async function saveWelcome(c, text, textEn) { await commit(b => b.set(d('pt', c.id), { welcome: text ? { text, textEn: textEn || null, ...stamp() } : null }, { merge: true })); patch(c, { pt: { ...(c.pt || {}), welcome: text ? { text, textEn: textEn || '', at: now() } : null } }); }

/* ---------- training plan: pt/{uid}/plan/current, and a copy plan/v<n> per send ---------- */
export async function sendPlan(c, v) {
  const cur = await plan(c), ver = (cur ? cur.ver : 0) + 1, s = (x, n) => String(x || '').trim().slice(0, n);
  const days = v.days.map(x => x.rest || !x.items.length ? { rest: true, name: '', note: s(x.note, 200), items: [] } : { rest: false, name: s(x.name, 40), note: s(x.note, 200),
    items: x.items.map(i => { const r = tpEx(i), run = tpRun(i), o = { ex: r ? r.id : null, name: (r ? r.name : i.name).slice(0, 60), muscle: r ? r.muscle : i.muscle || '', k: r ? r.k : i.k || '', sets: Math.round(+i.sets) };
      if (run) { if (i.km != null && i.km !== '') o.km = Math.round(+i.km * 100) / 100; if (i.pace) o.pace = i.pace; if (o.km && +i.kmMin > 0) o.kmMin = Math.round(+i.kmMin * 100) / 100; if (o.pace && i.paceMax) o.paceMax = i.paceMax; if (i.lim) o.lim = 1; } else if (i.tgt) o.tgt = s(i.tgt, 30); if (s(i.note, 200)) o.note = s(i.note, 200); return o; }) });
  const data = { name: s(v.name, 60) || 'Training plan', start: v.start, weeks: v.weeks, note: s(v.note, 500), days, ver };
  await commit(b => { const x = { ...data, sentAt: serverTimestamp(), by: me() }; b.set(d('pt', c.id, 'plan', 'current'), x); b.set(d('pt', c.id, 'plan', 'v' + ver), x); });
  const b = box(c), nv = { ...tpClone(data), ver, sentAt: now() }; b.tp = { v: nv }; if (b.q) b.q.tp = nv; return nv;
}
export async function endPlan(c) { await commit(b => b.delete(d('pt', c.id, 'plan', 'current'))); const b = box(c); b.tp = { v: null }; if (b.q) b.q.tp = null; }

/* ---------- diet plan: pt/{uid}/diet/current, and a copy diet/v<n> per send ---------- */
export async function sendDiet(c, v, base) {
  const X = await diet(c), cur = X.cur, ver = Math.max(cur ? cur.ver : 0, base || 0) + 1, s = (x, n) => String(x || '').trim().slice(0, n);
  const meals = v.meals.map(m => ({ name: s(m.name, 40), time: m.time || '', note: s(m.note, 200), opts: m.opts.map(o => ({ note: s(o.note, 200), items: o.items.slice(0, 15).map(x => ({ n: String(x.n).slice(0, 60), q: Math.round(+x.q * 100) / 100, u: x.u, ...itCalc(x) })) })) }));
  const data = { name: s(v.name, 60) || 'Diet plan', note: s(v.note, 500), start: cur && cur.start ? cur.start : ymdT(new Date()), tg: { kcal: +v.tg.kcal, p: +v.tg.p, c: +v.tg.c, f: +v.tg.f }, meals, ver };
  await commit(b => { const x = { ...data, sentAt: serverTimestamp(), by: me() }; b.set(d('pt', c.id, 'diet', 'current'), x); b.set(d('pt', c.id, 'diet', 'v' + ver), x); });
  X.cur = { ...dpClone(data), start: data.start, ver, sentAt: now() }; const b = box(c); if (b.q) b.q.dp = X.cur; return X.cur;
}
export async function endDiet(c) { await commit(b => b.delete(d('pt', c.id, 'diet', 'current'))); const b = box(c); if (b.dp) b.dp.cur = null; if (b.q) b.q.dp = null; }
export async function dietPast(c) { return list(await docsOf(col('pt', c.id, 'diet'))).filter(x => /^v\d+$/.test(x.id)).map(x => ({ ...x, sentAt: tsMs(x.sentAt) })).sort((a, b) => (b.ver || 0) - (a.ver || 0)); }
export async function templates() { return list(await docsOf(col('dtpl'))).map(t => ({ ...t, at: tsMs(t.at) })).filter(t => t.v && Array.isArray(t.v.meals)).sort((a, b) => (b.at || 0) - (a.at || 0)); }
export async function addTemplate(name, v) { await commit(b => b.set(newId('dtpl'), { name: name.slice(0, 60), v: JSON.parse(JSON.stringify(v)), ...stamp() })); }
export async function delTemplate(id) { await commit(b => b.delete(d('dtpl', id))); }

/* ---------- settings ---------- */
export async function saveConfig(o) { await commit(b => b.set(d('config', 'app'), o, { merge: true })); if ('wa' in o) D.wa = o.wa || WA_DEFAULT; if ('coachPic' in o) D.pic = o.coachPic; toPhone(); }

/* ---------- exercise library: catalog/{id} (changes), catalog_log (record). Read when a page needs it ---------- */
let libP = null;
export function library(force) { if (force) libP = null; return libP || (libP = (async () => {
  const [src, c] = await Promise.all([K.LIBS.raw.length ? null : fetch(APP + 'app.js', { cache: 'no-cache' }).then(r => { if (!r.ok) throw err('unavailable'); return r.text(); }), docsOf(col('catalog'))]);
  if (src) K.setLib(src); K.LIBS.cat = list(c); return true; })().catch(x => { libP = null; throw x; })); }
const exLog = (b, action, r, before) => b.set(newId('catalog_log'), { action, name: r.name, muscle: r.muscle, equip: r.equip, k: r.k || null, before: before || null, ref: r.ref || null, ...stamp() });
export async function saveEx(r, v) {   /* r = the row being changed, null = a new exercise; v = { name, muscle, equip, k, steps } */
  const old = r && { name: r.name, muscle: r.muscle, equip: r.equip };
  await commit(b => { if (!r) { const n = newId('catalog'); b.set(n, { ...v, status: 'added', ...stamp() }); exLog(b, 'add', { ...v, ref: n.id }); }
    else if (r.orig) { const o = r.orig, ref = d('catalog', 'b_' + o.id), same = v.name === o.name && v.muscle === o.muscle && v.equip === o.equip && v.k === K.autoType(o) && !v.steps.length;
      if (same) b.delete(ref); else b.set(ref, { base: o.id, ...v, status: 'edited', ...stamp() }); exLog(b, 'edit', { ...v, ref: o.id }, old); }
    else { b.set(d('catalog', r.doc.id), { ...v, at: serverTimestamp() }, { merge: true }); exLog(b, 'edit', { ...v, ref: r.doc.id }, old); } });
  D.catLog = null; await library(true);
}
export async function hideEx(r) { const id = r.orig ? 'b_' + r.orig.id : r.doc.id;
  await commit(b => { b.set(d('catalog', id), r.orig ? { base: r.orig.id, name: r.name, muscle: r.muscle, equip: r.equip, k: r.k, steps: r.steps || [], status: 'deleted', prev: r.status || null, ...stamp() } : { status: 'deleted', at: serverTimestamp() }, { merge: true }); exLog(b, 'delete', r); }); D.catLog = null; await library(true); }
export async function showEx(r) { const id = r.orig ? 'b_' + r.orig.id : r.doc.id;
  await commit(b => { if (r.orig && !r.doc.prev) b.delete(d('catalog', id)); else b.set(d('catalog', id), { status: r.orig ? 'edited' : 'added', at: serverTimestamp() }, { merge: true }); exLog(b, 'restore', r); }); D.catLog = null; await library(true); }
export async function loadCatLog() { if (!D.catLog) D.catLog = list(await docsOf(query(col('catalog_log'), orderBy('at', 'desc'), limit(300)))).map(x => ({ ...x, at: tsMs(x.at) })); return D.catLog; }

/* ---------- what has to be done (page "Aaj" and the top of a client's page) ----------
   me = the owner has to do it, wait = the client has to do something (WhatsApp reminder), end = a plan runs out */
export const planLast = tp => tp && /^\d{4}-\d\d-\d\d$/.test(tp.start) ? new Date(tp.start + 'T00:00:00').getTime() + (tp.weeks * 7 - 1) * DAY : 0;
export function jobs(c, q = quickNow(c)) {
  const out = [], g = group(c), add = (k, sec, rank, t, s, o = {}) => out.push({ k, sec, rank, t, s, c, id: k + ':' + c.id, ...o });
  if (g === 'pending') { add('approve', 'me', 0, tr('Approve karna hai'), hasReq(c) ? tr('Naya account · PT chahiye') : tr('Naya account')); return out; }
  if (hasReq(c) && (g === 'active' || g === 'over')) add('ptreq', 'me', 1, tr('PT chahta hai'), c.pt.requestNote ? `"${c.pt.requestNote}"` : tr('Personal Training ki request'));
  if (g === 'over' && now() - c.exp < 14 * DAY) add('renew', 'end', 0, tr('Plan khatam'), tr('{0} ko', K.dts(c.exp)));
  if (g !== 'active') return out;
  if (!c.unlimited && left(c) <= 7) add('renew', 'end', left(c), left(c) < 1 ? tr('Aaj khatam') : `${tr('{0} din baaki', Math.ceil(left(c)))}`, tr('{0} tak', K.dts(c.exp)));
  if (!isPT(c)) return out;
  const P = c.pt, a = P && P.a; if (!a || !P.submittedAt) { add('form', 'wait', 1, tr('Assessment form nahi bhara'), tr('Isi se plan banega')); return out; }
  if (!q) return out;
  const last = q.ci[q.ci.length - 1], sun = sunday(), today = new Date().setHours(0, 0, 0, 0), end = planLast(q.tp);
  const due = !q.tp || (end && end - today <= DAY), wk = last && !q.rp.has(last.id);
  /* the week page has the report and the next plan on it, so both are one job */
  if (wk) add('week', 'me', last.pain ? 1.5 : 2, last.pain ? tr('Dard bataya hai') : tr('Check-in aaya hai'), due ? tr('Report aur agla plan taiyaar, check karo') : tr('Report taiyaar, check karo'), { pain: !!last.pain, w: last.id });
  else if (!q.tp && !(c.note.dir && c.note.dir.at)) { add('dir', 'me', 2.5, tr('Form aaya hai'), tr('Form dekho, direction do, plan ban jayega')); return waitCi(); }
  else if (!q.tp) add('train', 'me', 3, tr('Plan taiyaar hai'), tr('Check karke bhejo'));
  else if (due) add('train', 'me', 3, tr('Agle hafte ka plan taiyaar'), end < today ? tr('Pichhla plan {0} ko khatam hua', K.dts(end)) : end === today ? tr('Ye plan aaj khatam hoga') : tr('Ye plan kal khatam hoga'));
  if (!q.dp && !c.note.skipDiet) add('diet', 'me', 4, c.note.dir && c.note.dir.at ? tr('Diet taiyaar hai') : tr('Diet plan banana hai'), c.note.dir && c.note.dir.at ? tr('Check karke bhejo') : tr('Abhi koi diet nahi bheji'));
  return waitCi();
  function waitCi() { if (P.submittedAt < sun && !q.ci.some(x => x.id === ymdA(new Date(sun))) && new Date().getDay() !== 0) add('ci', 'wait', 2, tr('Sunday check-in nahi bhara'), 'Sunday ' + K.dts(sun)); return out; }
}

/* TEST copy only: login of the made-up trainer */
export const testLogin = async (e, p) => (await import(FB + 'firebase-auth.js')).signInWithEmailAndPassword(auth, e, p);
