/* Arc Log cloud: email + password login (Firebase Auth) and online save (Cloud Firestore).
   Layout: users/{uid} = settings, routines, custom exercises, active workout
           users/{uid}/workouts/{id}, users/{uid}/runs/{id} = one document each
   The security rules only let a signed-in user read and write their own users/{uid} tree. */
const V = '13.5.1';
const FB = `https://www.gstatic.com/firebasejs/${V}/`;
const { initializeApp } = await import(FB + 'firebase-app.js');
const { getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, sendPasswordResetEmail,
  signOut, deleteUser, reauthenticateWithCredential, reauthenticateWithPopup, EmailAuthProvider, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult, setPersistence, browserLocalPersistence, indexedDBLocalPersistence } = await import(FB + 'firebase-auth.js');
const { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, doc, collection, getDoc, getDocs, getDocFromServer, runTransaction, writeBatch, setDoc, updateDoc, increment, onSnapshot, serverTimestamp, query, where, documentId, terminate, clearIndexedDbPersistence } = await import(FB + 'firebase-firestore.js');
const ADMIN = 'adv12rocks@gmail.com';

const app = initializeApp({
  apiKey: 'AIzaSyDX0n631ZFkFA9c82WEMUA8Vd9uHC9g7XU',
  authDomain: 'arc-log-test.firebaseapp.com',
  projectId: 'arc-log-test',
  storageBucket: 'arc-log-test.firebasestorage.app',
  messagingSenderId: '33350628265',
  appId: '1:33350628265:web:40c0861f20a176c2960ab8'
});
const auth = getAuth(app);
auth.languageCode = 'hi';
setPersistence(auth, indexedDBLocalPersistence).catch(() => setPersistence(auth, browserLocalPersistence).catch(() => { }));
let db;
const openDb = () => { try { db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) }); }
  catch (e) { db = initializeFirestore(app, {}); } };
openDb();
let wiping = null;   /* logout is clearing Firestore's offline copy: a new login waits for it */

const $ = id => document.getElementById(id);
const App = window.App;

/* ---------- sync ---------- */
let uidNow = null, loaded = false, timer = null, pending = 0, lastErr = '', retryT = null, retryN = 0, loading = false;
let synced = { meta: null, ver: null, w: new Map(), r: new Map() };   /* what the account holds; ver = `updated` of users/{uid}, null = no document yet */
const metaOf = S => JSON.stringify({ v: S.v || 1, settings: S.settings, routines: S.routines, custom: S.custom, active: S.active || null, trash: S.trash || [], profile: S.profile || null, ...(S.mig96 ? { mig96: 1 } : {}) });   /* v154: mig96 = walks are km + time already (runMig); without it here every read from the account did it again */
const clean = o => JSON.parse(JSON.stringify(o));

window.cloudStatus = () => !navigator.onLine ? 'Offline ho: data phone me save hai, net aate hi account me chala jayega.'
  : lastErr ? 'Online save me dikkat: ' + lastErr : pending ? 'Account me save ho raha hai…' : 'Sab kuch account me save hai ✓';
const showStatus = () => { const el = $('syncState'); if (el) el.textContent = window.cloudStatus(); };
addEventListener('online', showStatus); addEventListener('offline', showStatus);

/* ---------- fewer reads (v98) ----------
   Every workout / run doc carries _u = server time of its last write, and users/{uid} carries ck = { w: [count, hash], r: [count, hash] }
   (hash = XOR of the ids' FNV hashes). When this phone has a clean copy (nothing waiting to go up: no arclog_dirty_<uid>) and knows the
   newest _u it has seen (arclog_sync_<uid>), load() reads only docs written since then; if the counts / hashes then differ from the
   server's ck (something was deleted, or added without _u) it reads everything as before. Docs from before v98 have no _u: they are
   already on the phone, and the hash check proves the set of ids is the same. */
const SYNCK = u => 'arclog_sync_' + u, DIRTYK = u => 'arclog_dirty_' + u;
const hid = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const ckOf = list => { let x = 0; for (const it of list || []) x = (x ^ hid(String(it.id))) >>> 0; return [(list || []).length, x]; };
const ckAll = S => ({ w: ckOf(S.workouts), r: ckOf(S.runs) });
const metaKey = S => metaOf(S) + '|' + JSON.stringify(ckAll(S));
const docData = d => { const v = d.data() || {}; delete v._u; return v; };
const uOf = d => { const v = d.data() || {}; return msOf(v._u); };
const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) { } };

window.cloudSave = () => {
  if (!uidNow || App.accMode() !== 'full') return;
  lsSet(DIRTYK(uidNow), String(Date.now()));   /* v151: when the phone copy last changed (older versions wrote '1') */
  if (baseNow && lsGet(BASEK(uidNow)) !== baseNow) lsSet(BASEK(uidNow), baseNow);   /* v159: the base that belongs to this copy (another tab may have written its own) */
  if (!loaded) return;                         /* load() brings both copies together and sends the difference */
  clearTimeout(timer); timer = setTimeout(push, 800);
};
const isDirty = () => !!(uidNow && lsGet(DIRTYK(uidNow)));
addEventListener('pagehide', () => { if (timer) { clearTimeout(timer); push(); } });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' ? timer : isDirty()) sendNow(); });
addEventListener('online', () => { sendN = 0; if (isDirty()) sendNow(); });

/* ---------- sending (v159) ----------
   Every save is a Firestore transaction: it only happens while the server answers, and it first checks that users/{uid} is still the copy this
   phone last saw (its `updated`). Before v159 a save made offline waited in Firestore's own queue and later replaced the whole document, so an old
   phone coming back online wiped the plans and the running workout made on the new one.
   - no answer: nothing is queued. The change is safe on the phone (arclog_dirty_<uid>) and is sent again by itself.
   - somebody else changed the account: read it again, bring both copies together (mergeCopies), send the difference. */
let sendN = 0, sendT = null, again = false, dying = false;   /* dying: this account is being deleted, nothing may go up any more */
const sendNow = () => { clearTimeout(timer); clearTimeout(sendT); timer = sendT = null; push(); };
const sendSoon = () => { clearTimeout(sendT); sendT = setTimeout(push, [4000, 8000, 15000, 30000, 60000][Math.min(sendN++, 4)]); };
const inTime = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(Object.assign(new Error('slow'), { code: 'unavailable' })), ms))]);

async function push() {
  timer = null;
  const S = App.getS(); if (dying || !S || !uidNow || !loaded || App.accMode() !== 'full') return;   /* v151: nothing goes up before the account's copy was read */
  if (pending) { again = true; return; }                                                    /* one save at a time, the next one takes everything that changed since */
  const uid = uidNow, mine = synced, ops = [], at = lsGet(DIRTYK(uid)), m = metaKey(S), ver = Math.max(Date.now(), (mine.ver || 0) + 1);
  if (m !== mine.meta) ops.push(['set', doc(db, 'users', uid), { ...JSON.parse(metaOf(S)), ck: ckAll(S), updated: ver }, () => { mine.meta = m; mine.ver = ver; }]);
  const sync = (list, map, col) => {
    const seen = new Set();
    for (const it of list) { const id = String(it.id); seen.add(id); const j = JSON.stringify(it); if (map.get(id) !== j) ops.push(['set', doc(db, 'users', uid, col, id), { ...clean(it), _u: serverTimestamp() }, () => map.set(id, j)]); }
    for (const id of map.keys()) if (!seen.has(id)) ops.push(['del', doc(db, 'users', uid, col, id), null, () => map.delete(id)]);
  };
  sync(S.workouts, mine.w, 'workouts'); sync(S.runs, mine.r, 'runs');
  const base = baseOf(S), done = () => { if (uidNow !== uid || synced !== mine) return; keepBase(uid, base); if (lsGet(DIRTYK(uid)) === at) lsSet(DIRTYK(uid), null); };
  if (!ops.length) { done(); return; }
  if (!navigator.onLine) { showStatus(); return; }                                          /* the online event sends it */
  pending++; again = false; showStatus(); let bad = null;
  try {
    for (let i = 0; i < ops.length; i += 20) {
      if (dying) throw Object.assign(new Error('deleting'), { code: 'unavailable' });
      const part = ops.slice(i, i + 20), first = i === 0 && part[0][1].path === doc(db, 'users', uid).path;
      await inTime(runTransaction(db, async t => {
        if (first) { const d = await t.get(part[0][1]), now = d.exists() ? +d.data().updated || 0 : null; if (now !== mine.ver) throw Object.assign(new Error('changed elsewhere'), { code: 'arc-changed' }); }
        for (const [k, ref, data] of part) k === 'set' ? t.set(ref, data) : t.delete(ref);
      }), 25000);
      part.forEach(o => o[3]());
    }
    lastErr = ''; sendN = 0; done();
  } catch (e) { bad = e.code || 'x'; }
  pending--; showStatus();
  if (uidNow !== uid || synced !== mine) { if (again && uidNow) sendNow(); return; }   /* the account was read again meanwhile */
  if (!bad) { if (again) sendNow(); return; }
  if (bad === 'arc-changed') { loaded = false; retryN = 0; const u = auth.currentUser; if (u) load(u); return; }
  if (bad === 'permission-denied') {
    lastErr = 'permission nahi mili (plan check karo)'; showStatus(); if (auth.currentUser) accessCheck(auth.currentUser);
    loaded = false; loadSoon();   /* v151: read the account again, then send only what is missing there */
    App.toast('Online save nahi hua. Data phone me safe hai.'); return;
  }
  lastErr = 'server se jud nahi paaye'; showStatus();
  if (bad !== 'unavailable' && !sendN) App.toast('Online save nahi hua. Data phone me safe hai.');
  sendSoon();
}

/* ---------- bringing the phone's copy and the account's copy together (v151) ----------
   The phone copy is what the user sees and changes at once; the account copy is what the server has. Rules:
   - Only an answer that really came from the server counts. An empty or half answer from Firestore's own cache (net just gone) is never used,
     and with no answer nothing is written to the account. A phone that has no copy yet stays on the loading screen and tries again by itself.
   - Phone has nothing unsent: the account's copy is shown.
   - Phone has unsent changes: base = what both agreed on last (arclog_base_<uid>, v159: a short fingerprint of every item). Each item goes by itself:
     changed on the phone → phone's, else the account's; new on either side → kept; gone on one side and untouched on the other → gone.
     If base is not known (first start after an older version), the side that changed last wins, items that are only on one side are kept,
     and an item missing on the phone is only removed from the account if it is in the phone's trash. */
const BASEK = u => 'arclog_base_' + u;
const js = o => JSON.stringify(o === undefined ? null : o);
/* the server gives the fields back in another order: sort them before comparing */
const sorted = v => Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().filter(k => v[k] !== undefined).map(k => [k, sorted(v[k])])) : v;
const fpMade = new WeakMap(), fpOf = v => { const j = js(v), o = v && typeof v === 'object' && fpMade.get(v); if (o && o[0] === j) return o[1]; const c = js(sorted(v)), f = hid(c).toString(36) + '.' + c.length; if (v && typeof v === 'object') fpMade.set(v, [j, f]); return f; };
const LISTS = ['workouts', 'runs', 'routines', 'custom', 'trash'];
let baseNow = null;
const idMap = l => new Map((Array.isArray(l) ? l : []).filter(x => x && x.id != null).map(x => [String(x.id), x]));
function baseOf(S) { const o = { active: fpOf(S.active || null), aid: S.active ? String(S.active.id) : null, profile: fpOf(S.profile || null), settings: {} };
  for (const k in S.settings || {}) o.settings[k] = fpOf(S.settings[k]); for (const k of LISTS) o[k] = Object.fromEntries([...idMap(S[k])].map(([id, x]) => [id, fpOf(x)])); return js(o); }
const keepBase = (uid, b) => { baseNow = b; lsSet(BASEK(uid), b); };
function mergeList(phone, cloud, B, newer, gone) {
  const P = idMap(phone), C = idMap(cloud), first = newer ? P : C, out = [];
  for (const id of new Set([...first.keys(), ...P.keys(), ...C.keys()])) {
    const p = P.get(id), c = C.get(id), b = B && B[id];
    if (p && c) out.push(B ? (fpOf(p) === b ? c : p) : newer ? p : c);
    else if (p) { if (!(B ? fpOf(p) === b : gone.cloud.has(id) && !newer)) out.push(p); }
    else if (!(B ? fpOf(c) === b : gone.phone.has(id))) out.push(c);
  }
  return out;
}
const trashIds = (o, kind) => new Set((o.trash || []).filter(t => t && t.item && t.kind === kind).map(t => String(t.item.id)));
/* a workout that was running on the other phone while a newer one runs here: what was ticked in it goes to History */
function closeRun(a, at) { const items = (a.items || []).map(it => ({ ...it, sets: (it.sets || []).filter(x => x && x.done) })).filter(it => it.sets.length);
  return items.length ? { ...a, items, end: Math.min(a.start + 12 * 36e5, Math.max(a.start + 6e4, at || 0)) } : null; }
function mergeCopies(P, C, B, newer, at) {
  const list = (k, kind) => mergeList(P[k], C[k], B && B[k], newer, { phone: trashIds(P, kind), cloud: trashIds(C, kind) });
  const same = k => fpOf(P[k] || null) === B[k], one = k => B ? (same(k) ? C[k] : P[k]) : newer ? P[k] : (C[k] ?? P[k]);
  const ps = P.settings || {}, cs = C.settings || {}, settings = {};
  for (const k of new Set([...Object.keys(ps), ...Object.keys(cs)])) { const v = B ? ((ps[k] === undefined ? B.settings[k] === undefined : fpOf(ps[k]) === B.settings[k]) ? cs[k] : ps[k]) : newer ? ps[k] ?? cs[k] : cs[k] ?? ps[k]; if (v !== undefined) settings[k] = v; }
  const workouts = list('workouts', 'workout'), has = a => workouts.some(w => String(w.id) === String(a.id)); let active = one('active');
  if (!B && !newer && !active && P.active) active = P.active;                                              /* a running workout is never dropped by an older copy … */
  if (B && !active && C.active && String(C.active.id) !== B.aid) active = C.active;                         /* … nor one started on the other phone after this one finished its own */
  if (active && has(active)) active = null;                                                                /* … unless it was already finished */
  const p = P.active, c = C.active;
  if (p && c && String(p.id) !== String(c.id) && !(B && (same('active') || String(c.id) === B.aid)) && !has(p) && !has(c)) {
    active = p.start >= c.start ? p : c; const o = active === p ? closeRun(c, at.cloud) : closeRun(p, at.phone); if (o) workouts.push(o); }
  workouts.sort((a, b) => (a.start || 0) - (b.start || 0));
  return { ...C, v: C.v || P.v || 1, settings, routines: list('routines', 'routine'), custom: list('custom', ''), active: active || null, profile: one('profile') || C.profile || P.profile || null,
    trash: App.trashFit(mergeList(P.trash, C.trash, B && B.trash, newer, { phone: new Set(), cloud: new Set() }).sort((a, b) => (b.at || 0) - (a.at || 0))),
    workouts, runs: list('runs', '').sort((a, b) => String(a.id).localeCompare(String(b.id))) };
}
/* no answer from the server: try again soon (at once when the net is back) */
function loadSoon() {
  clearTimeout(retryT); const u = auth.currentUser; if (!u) return;
  retryT = setTimeout(() => { if (loaded || loading || !readOk || !sameUser(u)) return; if (App.getS() && App.busy && App.busy()) return loadSoon(); load(u); }, [4000, 8000, 15000, 30000, 60000, 180000][Math.min(retryN++, 5)]);
}
addEventListener('online', () => { retryN = 0; if (!loaded && !loading && readOk && auth.currentUser) { clearTimeout(retryT); retryT = setTimeout(() => { if (!loaded && !loading && readOk && auth.currentUser) load(auth.currentUser); }, 600); } });

async function load(user) {
  if (loading) return; const mine = loading = {}; clearTimeout(retryT);   /* logout sets it free: the next login must not wait for the old one's answer */
  try { await loadNow(user); } finally { if (loading !== mine) return; loading = false; if (!loaded && readOk && uidNow) loadSoon(); }
}
async function loadNow(user) {
  loaded = false; uidNow = user.uid;
  const uid = user.uid, local = App.local(uid), T = +lsGet(SYNCK(uid)) || 0, wasDirty = !!lsGet(DIRTYK(uid));
  const agreed = App.getS() || local, base = wasDirty ? baseNow || lsGet(BASEK(uid)) : agreed ? baseOf(agreed) : null;   /* nothing unsent: this is the copy both sides agreed on */
  if (!wasDirty) baseNow = base;
  /* v155: this phone's copy may already have Barbell Row moved (moveRow in app.js) while the account still has the old id. Reading only the new docs
     would take the phone's copy for the account's and never send it, so read everything until the account is seen without old entries */
  lsSet('arclog_row_' + (App.rowDir === 'to' ? 'back' : 'to') + '_' + uid, null);   /* merged ↔ undone: the other one starts fresh */
  const rowKey = 'arclog_row_' + App.rowDir + '_' + uid, rowFull = App.accMode() === 'full' && !lsGet(rowKey) && App.rowSeen(local);
  let inc = !!(T && local && Array.isArray(local.workouts) && Array.isArray(local.runs) && !wasDirty && !rowFull);
  const col = c => collection(db, 'users', uid, c), since = () => where('_u', '>=', new Date(T + 1));   /* docs of the newest batch seen share T: skip them */
  const fetchAll = async part => { const a = await Promise.all([getDoc(doc(db, 'users', uid)), getDocs(part ? query(col('workouts'), since()) : col('workouts')), getDocs(part ? query(col('runs'), since()) : col('runs'))]);
    if (a.some(x => x.metadata && x.metadata.fromCache)) throw new Error('not from the server'); return a; };
  let meta, ws, rs;
  try {
    [meta, ws, rs] = await fetchAll(inc);
    if (inc && meta.exists()) {
      /* merge the changed docs into the phone's copy, then prove the id sets match the server's */
      const mw = new Map(local.workouts.map(w => [String(w.id), w])), mr = new Map(local.runs.map(r => [String(r.id), r]));
      ws.docs.forEach(d => mw.set(d.id, docData(d))); rs.docs.forEach(d => mr.set(d.id, docData(d)));
      const sv = meta.data().ck, mine = ckAll({ workouts: [...mw.values()], runs: [...mr.values()] });
      if (sv && JSON.stringify(sv) === JSON.stringify(mine)) { ws = { docs: [...ws.docs], merged: [...mw.values()] }; rs = { docs: [...rs.docs], merged: [...mr.values()] }; }
      else { inc = false; [meta, ws, rs] = await fetchAll(false); }
    } else if (inc) { inc = false; [meta, ws, rs] = await fetchAll(false); }
  } catch (e) {
    /* no internet: show this phone's copy. Changes wait on the phone and go up when the server answers (loadSoon) */
    if (uidNow !== uid) return;
    const l = App.local(uid); if (l && !App.getS()) App.setS(l);
    lastErr = 'server se jud nahi paaye'; showStatus(); return;
  }
  if (uidNow !== uid) return;
  retryN = 0; lastErr = ''; synced = { meta: null, ver: meta.exists() ? +meta.data().updated || 0 : null, w: new Map(), r: new Map() };
  if (!meta.exists() && !ws.docs.length) {
    /* new account: bring in the phone's old data (from before login) if there is any */
    let start = App.getS() || App.local(uid), moved = false;
    if (!start) { try { const old = JSON.parse(localStorage.getItem('arclog_v1')); if (old && ((old.workouts || []).length || (old.runs || []).length || (old.custom || []).length)) { start = old; moved = true; } } catch (e) { } }
    App.setS(start || App.fresh(), !!App.getS());
    if (moved) { try { localStorage.setItem('arclog_v1_moved', localStorage.getItem('arclog_v1')); localStorage.removeItem('arclog_v1'); } catch (e) { } App.toast('Phone ka purana data aapke account me daal diya ✓'); }
    baseNow = null; lsSet(BASEK(uid), null);   /* the account holds nothing yet: nothing was agreed on */
    loaded = true; push(); return;
  }
  const m = meta.exists() ? meta.data() : {}, workouts = (ws.merged || ws.docs.map(docData)).sort((a, b) => (a.start || 0) - (b.start || 0)), runs = (rs.merged || rs.docs.map(docData)).sort((a, b) => String(a.id).localeCompare(String(b.id)));
  /* newest server write time seen (docs from before v98 have none: 1 still lets the next load ask only for newer docs) */
  lsSet(SYNCK(uid), String(Math.max(inc ? T : 0, ...ws.docs.map(uOf), ...rs.docs.map(uOf), 1)));
  const ckFix = !m.ck || JSON.stringify(m.ck) !== JSON.stringify(ckAll({ workouts, runs }));
  const cloud = { v: m.v || 1, settings: m.settings, routines: m.routines, custom: m.custom || [], active: m.active || null, trash: m.trash || [], profile: m.profile || null, ...(m.mig96 ? { mig96: 1 } : {}), workouts, runs };
  const rowMoved = App.rowOld(cloud) > 0; if (rowFull && !rowMoved) lsSet(rowKey, '1');
  synced.meta = ckFix ? null : metaKey({ ...App.fresh(), ...cloud, settings: { ...App.fresh().settings, ...(m.settings || {}) } });
  for (const w of workouts) synced.w.set(String(w.id), JSON.stringify(w));
  for (const r of runs) synced.r.set(String(r.id), JSON.stringify(r));
  const full = { ...App.fresh(), ...cloud, routines: cloud.routines || [], settings: { ...App.fresh().settings, ...(m.settings || {}) } };
  let baseIn = null; try { baseIn = base ? JSON.parse(base) : null; } catch (e) { }
  const decide = () => {
    const cur = App.getS(), dirtyAt = +lsGet(DIRTYK(uid)) || 0, phone = cur || App.local(uid);
    const next = dirtyAt && phone && Array.isArray(phone.workouts) ? mergeCopies(JSON.parse(js(phone)), JSON.parse(js(full)), baseIn, dirtyAt >= (+m.updated || 0), { phone: dirtyAt, cloud: +m.updated || 0 }) : null, to = next || cloud;
    return { to, dirty: !!next, show: !cur || js([to.workouts, to.runs]) !== js([cur.workouts, cur.runs]) || metaOf(next || full) !== metaOf(cur) };
  };
  /* a sheet is open or something is being typed: wait a little (20 s at most) before the page changes under the finger */
  let d = decide();
  for (let i = 0; i < 40 && d.show && !kicking && App.getS() && App.busy && App.busy(); i++) { await new Promise(r => setTimeout(r, 500)); if (uidNow !== uid) return; d = decide(); }
  if (d.show) App.setS(d.to, !!App.getS());
  loaded = true;
  /* v159: also when the plan is over (view only) unsent changes stay on the phone; they go up when the plan is renewed (afterAccess) */
  if (d.dirty || lsGet(DIRTYK(uid))) { keepBase(uid, baseOf(full)); push(); }   /* only the difference to the account goes up (also when setS itself changed something) */
  else { keepBase(uid, baseOf(App.getS())); if (!timer && !pending) lsSet(DIRTYK(uid), null); }   /* v107: the phone now holds exactly the account's copy */
  if ((ckFix || rowMoved) && App.accMode() === 'full' && !timer) timer = setTimeout(push, 1500);   /* write the counts / hashes the next load checks */
  showStatus();
}

/* ---------- client access ----------
   access/{uid} = { status: pending | active | revoked | rejected, unlimited, expiresAt, name, email }.
   Only the admin can change it; a new user can only create their own "pending" request.
   The Firestore rules check it on every read/write of users/{uid} with the server's clock,
   so this code only decides what the screen shows. */
const WA_DEFAULT = '916375996245';   /* Abhinav's WhatsApp; the admin page can change it (config/app) */
let accUnsub = null, readOk = false, WA = WA_DEFAULT;
const isAdminUser = u => (u.email || '').toLowerCase() === ADMIN && u.emailVerified !== false;
/* the admin's email is a normal client in this app (approval, plan, PT, one phone at a time);
   it only gets a link to the admin app on the More page. The admin work itself happens in the admin app. */
const adminLink = () => !!auth.currentUser && isAdminUser(auth.currentUser);
const accFrom = d => ({ adminLink: adminLink(), status: d.status || 'pending', pt: !!d.isPTClient, ptAt: d.ptAt && d.ptAt.toMillis ? d.ptAt.toMillis() : +d.ptAt || 0, unlimited: !!d.unlimited, exp: d.expiresAt || null, name: d.name || '', phone: d.phone || '', phoneAt: +d.phoneAt || 0, age: d.age || null, gender: d.gender || '', wa: WA });
async function getWa() { try { const c = await getDoc(doc(db, 'config', 'app')); WA = (c.exists() && String(c.data().wa || '').replace(/\D/g, '')) || WA_DEFAULT;
  App.setCoachPic(c.exists() ? c.data().coachPic || '' : ''); } catch (e) { } }   /* v107: coach photo from the admin app */
function afterAccess(user) {
  const m = App.accMode(), canRead = m === 'full' || m === 'ro';
  if (canRead && !readOk) { readOk = true; load(user); }
  else if (m === 'full' && loaded && !pending && isDirty()) sendNow();   /* plan renewed while the app is open */
  else if (!canRead) { readOk = false; uidNow = null; loaded = false; clearTimeout(timer); timer = null; clearTimeout(retryT); clearTimeout(sendT); }
}
function pendingProfile(user) {
  let p = null; try { p = JSON.parse(localStorage.getItem('arclog_pending_profile') || 'null'); } catch (e) { }
  if (p && String(p.email || '').trim().toLowerCase() === String(user.email || '').toLowerCase() && p.at && Date.now() - p.at < 864e5) return { name: String(p.name || '').trim().slice(0, 40), age: Math.round(+p.age) || null, gender: String(p.gender || '').slice(0, 20), phone: App.normPhone(p.phone) || '' };
  return { name: String(user.displayName || '').trim().slice(0, 40), age: null, gender: '', phone: '' };
}
/* forget this login's data kept on the phone (old workouts, profile, plan) */
function freshStart(uid) {
  try { localStorage.removeItem('arclog_v1_' + uid); localStorage.removeItem('arclog_pt_' + uid); localStorage.removeItem(SYNCK(uid)); localStorage.removeItem(DIRTYK(uid)); localStorage.removeItem(BASEK(uid)); } catch (e) { }
  baseNow = null;
  App.dropData && App.dropData(uid);
}
async function accessCheck(user) {
  const before = App.accMode(), ref = doc(db, 'access', user.uid);
  let snap;
  try { snap = await getDocFromServer(ref); }
  catch (e) {
    /* offline: keep the last known access from this phone (works till the last known expiry) */
    const a = App.access(); if (!a || a.status === 'wait') App.setAccess({ status: 'offline' }); else afterAccess(user);
    return 'offline';
  }
  if (!sameUser(user)) return 'same';
  await getWa(); if (!sameUser(user)) return 'same';
  if (!snap.exists()) {
    /* no record on the server = a brand-new start (new sign-up, or the admin removed the old record):
       nothing from an older life of this login may come back from the phone */
    freshStart(user.uid);
    const p = pendingProfile(user);
    try { await setDoc(ref, { status: 'pending', email: user.email || '', name: p.name, age: p.age, gender: p.gender, phone: p.phone, requestedAt: serverTimestamp() });
      try { localStorage.removeItem('arclog_pending_profile'); } catch (e) { } } catch (e) { }
    App.setAccess({ adminLink: adminLink(), status: 'pending', name: p.name, phone: p.phone, age: p.age, gender: p.gender, wa: WA });
  } else { const d = snap.data(); if (d.status === 'deleted') freshStart(user.uid); App.setAccess(accFrom(d)); }
  if (await claimSession(user, snap.exists() ? snap.data() : null) === 'kicked') return 'kicked';
  afterAccess(user);
  return App.accMode() === before ? 'same' : 'changed';
}
/* ---------- one phone at a time ----------
   Each login on a phone writes a new random id to access/{uid}.session. A phone whose own id is no longer
   the one on the server was replaced by a newer login: it saves what it still has, then logs out. */
const SID = u => 'arclog_sid_' + u;
const newSid = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('');
function devName() { const u = navigator.userAgent;
  const os = /Android/.test(u) ? 'Android' : /iPhone|iPad|iPod/.test(u) ? 'iPhone' : /Windows/.test(u) ? 'Windows' : /Mac OS/.test(u) ? 'Mac' : /Linux/.test(u) ? 'Linux' : 'Phone';
  const br = /Edg\//.test(u) ? 'Edge' : /SamsungBrowser/.test(u) ? 'Samsung' : /Firefox|FxiOS/.test(u) ? 'Firefox' : /Chrome|CriOS/.test(u) ? 'Chrome' : /Safari/.test(u) ? 'Safari' : '';
  const app = matchMedia('(display-mode: standalone)').matches || navigator.standalone ? ' · app' : '';
  return (os + (br ? ' · ' + br : '') + app).slice(0, 40); }
let kicking = false;
const sameUser = u => !!u && (auth.currentUser || {}).uid === u.uid;
async function claimSession(user, d) {
  let mine = null; try { mine = localStorage.getItem(SID(user.uid)); } catch (e) { }
  const server = d && d.session && d.session.id;
  if (mine && server && server !== mine) { kickOut(user); return 'kicked'; }
  if (mine && server === mine) return 'ok';
  /* this phone has just logged in (or the server has no session yet): it becomes the one phone */
  mine = mine || newSid(); try { localStorage.setItem(SID(user.uid), mine); } catch (e) { }
  try { await updateDoc(doc(db, 'access', user.uid), { session: { id: mine, at: serverTimestamp(), dev: devName() } }); } catch (e) { }   /* if this fails, the next check writes it again */
  return 'ok';
}
/* the live listener is the fast path; this asks the server directly as a safety net:
   every 3 min while the app is open, whenever it comes back to the screen, and when access changes */
async function sessionCheck(user) {
  if (!user || kicking || !sameUser(user)) return;
  let snap; try { snap = await getDocFromServer(doc(db, 'access', user.uid)); } catch (e) { return; }
  if (!sameUser(user) || !snap.exists()) return;
  await claimSession(user, snap.data());
}
setInterval(() => sessionCheck(auth.currentUser), 180000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') sessionCheck(auth.currentUser); });
addEventListener('online', () => sessionCheck(auth.currentUser));
async function kickOut(user) {
  if (kicking || !sameUser(user)) return; kicking = true;
  /* changes still waiting go up first, brought together with what the new phone did (20 s at most, a slow net needs about 12; later they stay on this phone for its next login) */
  for (let i = 0; i < 200 && sameUser(user) && uidNow && App.accMode() === 'full' && (isDirty() || pending); i++) {
    if (i % 20 === 0 && !pending && !loading) { if (loaded) sendNow(); else load(user); }
    await new Promise(r => setTimeout(r, 100)); }
  try { localStorage.removeItem(SID(user.uid)); sessionStorage.setItem('arc_kicked', '1'); } catch (e) { }
  if (accUnsub) { accUnsub(); accUnsub = null; }
  timer = null; await signOut(auth); kicking = false;
}
/* copy profile fields (or just the phone, from the waiting screen) into access/{uid} so the admin page can show them */
window.cloudProfile = async (p, phoneOnly) => {
  const u = auth.currentUser; if (!u || !p) return false;
  const data = phoneOnly ? { phone: p.phone || '', phoneAt: +p.phoneAt || Date.now() } : { name: String(p.name || '').slice(0, 40), age: p.age || null, gender: String(p.gender || '').slice(0, 20), phone: p.phone || '', phoneAt: +p.phoneAt || 0 };
  try { await updateDoc(doc(db, 'access', u.uid), data); return true; } catch (e) { return false; }
};
/* ---------- PT (personal training) ----------
   pt/{uid} = { a: assessment form, submittedAt, updatedAt, requestAt, requestNote, source }
   pt/{uid}/checkins/{Sunday YYYY-MM-DD} = weekly check-in. Only this client and the admin can read them.
   Writes wait at most a few seconds: offline, Firestore keeps them on the phone and sends them later. */
const msOf = x => !x ? 0 : typeof x === 'number' ? x : x.toMillis ? x.toMillis() : x.seconds != null ? x.seconds * 1000 : 0;
const soon = (p, ms = 7000) => Promise.race([p, new Promise(r => setTimeout(() => r('queued'), ms))]);
const ptUser = () => { const u = auth.currentUser; if (!u) throw Object.assign(new Error('no user'), { code: 'no-user' }); return u; };
window.cloudPT = {
  async get() {
    /* everything is asked for at once: one after the other a weak net took four times as long to show a new plan */
    /* diet (v96): the coach's plan, the client's diet form, and meal ticks of the last 21 days (null: rules not published yet) */
    const from = (t => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`)(new Date(Date.now() - 21 * 864e5));
    const u = ptUser(), of = (...p) => collection(db, 'pt', u.uid, ...p), one = (...p) => doc(db, 'pt', u.uid, ...p), no = () => null;
    const [d, cs, rp, pl, dc, df, dl, cn, ms] = await Promise.all([getDoc(one()), getDocs(of('checkins')), getDocs(of('reports')).catch(no),   // reports: written by the admin (null if the rules don't allow it yet)
      getDoc(one('plan', 'current')).catch(no),   // training plan from the coach (null: none, or rules not published yet)
      getDoc(one('diet', 'current')).catch(no), getDoc(one('diet', 'form')).catch(no), getDocs(query(of('dlog'), where(documentId(), '>=', from))).catch(no),
      getDocs(of('cnotes')).catch(no), getDocs(of('meas')).catch(no)]);   // v98: coach notes on workouts, monthly body measurements
    const x = d.exists() ? d.data() : null;
    return { doc: x ? { a: x.a || null, submittedAt: msOf(x.submittedAt), updatedAt: msOf(x.updatedAt), requestAt: msOf(x.requestAt), requestNote: x.requestNote || '',
        welcome: x.welcome && x.welcome.text ? { text: String(x.welcome.text).slice(0, 1500), textEn: x.welcome.textEn ? String(x.welcome.textEn).slice(0, 1500) : '', at: msOf(x.welcome.at) } : null } : null,
      cnotes: cn ? Object.fromEntries(cn.docs.map(r => { const v = r.data(); return [r.id, { text: String(v.text || '').slice(0, 1000), at: msOf(v.at) }]; }).filter(([, v]) => v.text)) : undefined,
      meas: ms ? ms.docs.map(r => { const v = r.data(); return { ...v, id: r.id, at: msOf(v.at), updatedAt: msOf(v.updatedAt) }; }).sort((a, b) => a.id < b.id ? -1 : 1) : undefined,
      checks: cs.docs.map(c => { const v = c.data(); return { ...v, id: c.id, at: msOf(v.at), updatedAt: msOf(v.updatedAt) }; }).sort((a, b) => a.id < b.id ? -1 : 1),
      reports: rp ? Object.fromEntries(rp.docs.map(r => { const v = r.data(); return [r.id, { text: String(v.text || '').slice(0, 2000), at: msOf(v.at) }]; })) : null,
      plan: pl === null ? undefined : pl.exists() ? (v => ({ name: String(v.name || ''), start: String(v.start || ''), weeks: +v.weeks || 1, note: String(v.note || ''), ver: +v.ver || 1, sentAt: msOf(v.sentAt), days: Array.isArray(v.days) ? v.days : [] }))(pl.data()) : null,
      diet: dc === null ? undefined : dc.exists() ? (v => ({ name: String(v.name || ''), note: String(v.note || ''), start: String(v.start || ''), ver: +v.ver || 1, sentAt: msOf(v.sentAt), tg: v.tg || {}, meals: Array.isArray(v.meals) ? v.meals : [] }))(dc.data()) : null,
      dietForm: df === null ? undefined : df.exists() ? (v => ({ f: v.f || null, at: msOf(v.at), updatedAt: msOf(v.updatedAt) }))(df.data()) : null,
      dlog: dl ? Object.fromEntries(dl.docs.map(x => { const v = x.data(); return [x.id, { ver: +v.ver || 0, pick: v.pick || {}, done: Array.isArray(v.done) ? v.done : [], n: +v.n || 0, at: msOf(v.updatedAt) }]; })) : null };
  },
  /* mergeFields, not merge: the whole answer sheet is replaced, so an answer he takes back (free days, a race) is really gone */
  saveA(a, first) { const u = ptUser();
    return soon(setDoc(doc(db, 'pt', u.uid), first ? { a, submittedAt: serverTimestamp(), updatedAt: serverTimestamp() } : { a, updatedAt: serverTimestamp() }, { mergeFields: ['a', 'updatedAt', ...(first ? ['submittedAt'] : [])] })); },
  request(note, source) { const u = ptUser();
    return soon(setDoc(doc(db, 'pt', u.uid), { requestAt: serverTimestamp(), requestNote: String(note || '').slice(0, 300), source: source === 'link' ? 'link' : 'app' }, { merge: true })); },
  saveDF(f, first) { const u = ptUser();
    return soon(setDoc(doc(db, 'pt', u.uid, 'diet', 'form'), { f, ...(first ? { at: serverTimestamp() } : {}), updatedAt: serverTimestamp() }, { merge: true })); },
  /* one day's meal ticks: { ver, pick: { meal: option }, done: [meal…], n: meals that day } */
  dayLog(id, data) { const u = ptUser(); return soon(setDoc(doc(db, 'pt', u.uid, 'dlog', id), { ver: data.ver, pick: data.pick, done: data.done, n: data.n, updatedAt: serverTimestamp() }), 5000); },
  checkin(id, data, first) { const u = ptUser();
    return soon(setDoc(doc(db, 'pt', u.uid, 'checkins', id), { ...data, ...(first ? { at: serverTimestamp() } : {}), updatedAt: serverTimestamp() }, { merge: true })); },
  /* monthly body measurements: pt/{uid}/meas/{YYYY-MM} (v98) */
  meas(id, data, first) { const u = ptUser();
    return soon(setDoc(doc(db, 'pt', u.uid, 'meas', id), { ...data, ...(first ? { at: serverTimestamp() } : {}), updatedAt: serverTimestamp() }, { merge: true })); }
};
window.cloudAccessCheck = () => auth.currentUser ? accessCheck(auth.currentUser) : null;
/* approve / extend / revoke on the admin page shows up here at once */
function watchAccess(user) {
  if (accUnsub) accUnsub(); accUnsub = null;
  let lastStatus = null;
  try { accUnsub = onSnapshot(doc(db, 'access', user.uid), snap => {
    if (!sameUser(user) || (snap.metadata && snap.metadata.fromCache) || !snap.exists()) return;
    const d = snap.data(); let mine = null; try { mine = localStorage.getItem(SID(user.uid)); } catch (e) { }
    if (mine && d.session && d.session.id && d.session.id !== mine) return kickOut(user);
    if (!mine || !(d.session && d.session.id)) sessionCheck(user);              /* this phone's id is missing on one side: claim it again */
    App.setAccess(accFrom(d)); afterAccess(user);
    if (lastStatus && lastStatus !== d.status) sessionCheck(user);             /* approved / changed: ask the server once more */
    lastStatus = d.status;
  }, () => { if (accUnsub) { accUnsub(); accUnsub = null; } setTimeout(() => { if (sameUser(user)) watchAccess(user); }, 5000); }); } catch (e) { }
}
onAuthStateChanged(auth, user => {
  if (accUnsub) { accUnsub(); accUnsub = null; }
  readOk = false;
  if (user) { hadUser = true; const pv = user.providerData || []; if (pv.length === 1 && !lastM()) markM(pv[0].providerId === 'google.com' ? 'google' : 'email');
    App.setUser({ uid: user.uid, email: user.email }); Promise.resolve(wiping).then(() => sameUser(user) && accessCheck(user).then(() => watchAccess(user))); }
  else { uidNow = null; loaded = loading = false; synced = { meta: null, ver: null, w: new Map(), r: new Map() }; baseNow = null; lastErr = ''; clearTimeout(timer); timer = null; clearTimeout(retryT); clearTimeout(sendT); App.setUser(null); App.loggedOut(); if (hadUser) { hadUser = false; formFresh(); setMode('login'); setStage('home'); }
    let k = false; try { k = !!sessionStorage.getItem('arc_kicked'); sessionStorage.removeItem('arc_kicked'); } catch (e) { }
    if (k) { setMode('login'); $('aErr').style.color = 'var(--yel)'; $('aErr').textContent = 'Aapka account doosre phone par login hua, isliye yahan se logout ho gaya. Ek account ek samay par ek hi phone par chalta hai.'; } }
});
/* when coming back to the app, pick up changes made on another phone (if nothing is waiting to be saved here) */
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && auth.currentUser && readOk && loaded && !timer && !pending && navigator.onLine && !(App.busy && App.busy())) load(auth.currentUser);
});

/* v107: Logout also removes this account's copy from the phone (a shared phone must not show the last person's workouts or health forms).
   Only when everything already reached the account: if changes are still waiting (no internet) nothing is removed, and the logout question warns about it. */
window.cloudUnsaved = () => !!(timer || pending || (uidNow && lsGet(DIRTYK(uidNow))));
const wipeLocal = uid => {
  try { const ls = [], ss = [];   /* list the keys first: removing while walking key(i) can skip keys */
    for (let i = 0; i < localStorage.length; i++) ls.push(localStorage.key(i));
    for (let i = 0; i < sessionStorage.length; i++) ss.push(sessionStorage.key(i));
    ls.filter(k => k && (k.includes(uid) || k === 'arclog_pending_profile' || k === 'arclog_last')).forEach(k => localStorage.removeItem(k));
    ss.filter(k => k && k.startsWith('arc_') && k !== 'arc_kicked').forEach(k => sessionStorage.removeItem(k)); } catch (e) { }
};
window.cloudLogout = async () => { if (isDirty()) sendNow();
  for (let i = 0; i < 60 && pending; i++) await new Promise(r => setTimeout(r, 100));     /* up to 6 s for the last save to finish */
  if (accUnsub) { accUnsub(); accUnsub = null; }
  const u = auth.currentUser, uid = u && u.uid, clean = !!uid && !pending && !lsGet(DIRTYK(uid));
  if (uid) try { localStorage.removeItem(SID(uid)); } catch (e) { }
  let done; if (clean) wiping = new Promise(r => done = r);
  try { await signOut(auth); } catch (e) { if (done) { wiping = null; done(); } throw e; }
  if (!clean) return;
  wipeLocal(uid);
  /* Firestore's own offline copy. The page is not loaded again (that showed the loading screen for a second between two login screens): the login screen stays and Firestore is opened new behind it */
  const old = db, most = p => Promise.race([p, new Promise(r => setTimeout(r, 4000))]);
  try { await most(terminate(old)); await most(clearIndexedDbPersistence(old)); } catch (e) { }
  try { openDb(); } catch (e) { return location.reload(); }
  wiping = null; done(); };

/* ---------- account delete ---------- */
window.cloudDelete = () => {
  const u = auth.currentUser; if (!u) return;
  const viaPw = u.providerData.some(p => p.providerId === 'password');
  const { close } = App.modal(`<p class="h">Account delete karna hai?</p>
    <p class="small mute">Aapki saari history aur saved workouts server se hamesha ke liye mit jayenge. ${viaPw ? 'Pakka karne ke liye password daalo.' : 'Pakka karne ke liye Google account dobara chunna hoga.'}</p>
    ${viaPw ? '<label class="l" for="delPw">Password</label><input class="in" id="delPw" type="password" autocomplete="current-password">' : ''}
    <p class="small" id="delErr" style="color:var(--bad);min-height:1.4em;margin:6px 0"></p>
    <div class="row"><button class="btn alt sp" data-a="no" type="button">Nahi</button><button class="btn red sp" data-a="yes" type="button">Delete karo</button></div>`,
    async (e, close) => {
      const a = e.target.closest('[data-a]'); if (!a) return; if (a.dataset.a === 'no') return close();
      const pw = viaPw ? $('delPw').value : '', err = $('delErr'); if (viaPw && !pw) { err.textContent = 'Password daalo'; return; }
      a.disabled = true; err.textContent = 'Delete ho raha hai…';
      try {
        if (viaPw) await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, pw));
        else await reauthenticateWithPopup(u, google);
        /* a save that is on its way must land first: it would write its workout back after the delete, and that would stay on the server for ever */
        dying = true; clearTimeout(timer); clearTimeout(sendT); timer = sendT = null; for (let i = 0; i < 130 && pending; i++) await new Promise(r => setTimeout(r, 200));
        const uid = u.uid, refs = [doc(db, 'users', uid)];
        /* all lists at once: on a weak net one after the other took half a minute. The first three must be read, the others may be closed by the rules */
        const all = await Promise.all([['users', uid, 'workouts'], ['users', uid, 'runs'], ['pt', uid, 'checkins'], ...['reports', 'plan', 'diet', 'dlog', 'cnotes', 'meas'].map(c => ['pt', uid, c])].map((q, n) => getDocs(collection(db, ...q)).catch(x => { if (n < 3) throw x; return []; })));
        all.forEach(q => q.forEach(d => refs.push(d.ref))); refs.push(doc(db, 'pt', uid));   /* PT form and check-ins go too */
        for (let i = 0; i < refs.length; i += 400) { const b = writeBatch(db); refs.slice(i, i + 400).forEach(r => b.delete(r)); await b.commit(); }
        uidNow = null; clearTimeout(timer); timer = null; if (accUnsub) { accUnsub(); accUnsub = null; }
        /* leave a note for the admin: details and plan stay in access/{uid}, shown under Deleted */
        try { await updateDoc(doc(db, 'access', uid), { status: 'deleted', deletedAt: serverTimestamp(), deletedBy: 'self' }); } catch (x) { }
        try { localStorage.removeItem('arclog_v1_' + uid); localStorage.removeItem(SID(uid)); localStorage.removeItem('arclog_acc_' + uid); localStorage.removeItem('arclog_pending_profile'); localStorage.removeItem('arclog_pt_' + uid); localStorage.removeItem('arclog_dl_' + uid); localStorage.removeItem('arclog_sync_' + uid); localStorage.removeItem('arclog_dirty_' + uid); } catch (x) { }
        await deleteUser(u); close(); App.toast('Account aur data delete ho gaya');
        dying = false;
      } catch (x) { a.disabled = false; err.textContent = msg(x); if (dying) { dying = false; if (isDirty()) sendNow(); } }   /* not deleted: go on saving */
    });
  setTimeout(() => $('delPw') && $('delPw').focus(), 50);
};

/* ---------- login screen ---------- */
function msg(e) {
  const c = (e && e.code) || '';
  return ({
    'auth/invalid-email': 'Email sahi nahi lag raha.',
    'auth/missing-password': 'Password daalo.',
    'auth/weak-password': 'Password kam se kam 6 akshar ka rakho.',
    'auth/email-already-in-use': 'Is email se account pehle se bana hai. Login karo.',
    'auth/invalid-credential': 'Email ya password galat hai.',
    'auth/wrong-password': 'Password galat hai.',
    'auth/user-not-found': 'Is email se koi account nahi hai. Naya account banao.',
    'auth/too-many-requests': 'Bahut baar koshish ho gayi. Thodi der baad try karo.',
    'auth/network-request-failed': 'Internet nahi mila. Net on karke dobara try karo.',
    'auth/requires-recent-login': 'Dobara login karke try karo.',
    'auth/account-exists-with-different-credential': 'Is email se pehle password wala account bana hai. Email aur password se login karo.',
    'auth/unauthorized-domain': 'Google login is website par abhi chalu nahi hai.',
    'auth/popup-blocked': 'Google ki window nahi khuli. Browser me popup allow karo, ya email se login karo.',
    'auth/internal-error': 'Google login abhi nahi chala. Email aur password se try karo.',
    'auth/user-mismatch': 'Wahi Google account chuno jisse login kiya tha.'
  })[c] || ('Kuch gadbad hui. Dobara try karo.' + (c ? ' (' + c.replace('auth/', '') + ')' : ''));
}
let mode = 'login';
const google = new GoogleAuthProvider();
google.setCustomParameters({ prompt: 'select_account' });
const TXT = {
  login: ['Login', '', 'Login'],
  signup: ['Account banao', 'Abhinav approve karenge, phir app khul jayega.', 'Account banao'],
  reset: ['Password reset', 'Email daalo, naya password banane ka link bhej denge.', 'Link bhejo']
};
function setMode(m) {
  mode = m;
  const [t, sub, go] = TXT[m];
  $('aTitle').textContent = t; $('aSub').textContent = sub; $('aGo').textContent = go;
  $('aSwUp').hidden = m !== 'login'; $('aSwIn').hidden = m !== 'signup'; $('aFine').hidden = m !== 'signup';
  $('aPwWrap').hidden = m === 'reset';
  $('aProfile').hidden = m !== 'signup';
  $('aPw').autocomplete = m === 'signup' ? 'new-password' : 'current-password';
  $('aPw').placeholder = m === 'signup' ? 'Password (6+ akshar)' : 'Password';
  $('aForgot').hidden = m !== 'login';
  $('aErr').textContent = ''; $('aErr').style.color = '';
}
/* v143: the login page has two steps: 'home' (Google / Email buttons) and 'form' (login, sign up, password reset).
   One error line, moved to the step that is on the screen. The last way used to log in gets a small badge. */
let hadUser = false, stage = 'home';
const lastM = () => { try { return localStorage.getItem('arclog_lastm'); } catch (e) { return null; } };
const markM = m => { try { localStorage.setItem('arclog_lastm', m); } catch (e) { } };
function setStage(s) {
  stage = s; $('auth').dataset.stage = s;
  $('aHome').hidden = s !== 'home'; $('authForm').hidden = s === 'home';
  $(s === 'home' ? 'aErrHome' : 'aErrForm').append($('aErr'));
  const l = lastM(); $('aGoogle').querySelector('.a-last').hidden = l !== 'google'; $('aMail').querySelector('.a-last').hidden = l !== 'email';
  if (s !== 'home') window.scrollTo(0, 0);
}
/* after a logout the page stays open: what was typed for the last login goes away */
const formFresh = () => { for (const i of ['aEmail', 'aPw', 'aName', 'aAge', 'aPhone', 'aGender']) $(i).value = '';
  document.querySelectorAll('[data-gfor=aGender] [data-gv]').forEach(b => b.setAttribute('aria-checked', 'false'));
  $('aPw').type = 'password'; $('aShow').setAttribute('aria-pressed', false); $('aShow').setAttribute('aria-label', 'Password dikhao'); };
/* the arrow on the form and the phone's back button: reset → login → the two buttons. false = nothing to close */
window.authBack = () => {
  if (stage === 'home') return false;
  if (mode === 'reset') setMode('login'); else { setMode('login'); setStage('home'); }
  return true;
};
$('aMail').onclick = () => { setMode('login'); setStage('form'); $('aEmail').focus({ preventScroll: true }); };
$('tLogin').onclick = () => setMode('login');
$('tSignup').onclick = () => setMode('signup');
$('aForgot').onclick = () => setMode('reset');
$('aBack').onclick = () => window.authBack();
$('aShow').onclick = () => {
  const p = $('aPw'), show = p.type === 'password';
  p.type = show ? 'text' : 'password';
  $('aShow').setAttribute('aria-pressed', show); $('aShow').setAttribute('aria-label', show ? 'Password chhupao' : 'Password dikhao');
  p.focus({ preventScroll: true });
};
$('aGoogle').onclick = async () => {
  const b = $('aGoogle'), err = $('aErr'); err.textContent = ''; b.disabled = true;
  try { await signInWithPopup(auth, google); markM('google'); }
  catch (x) {
    if (x.code === 'auth/popup-blocked' || x.code === 'auth/operation-not-supported-in-this-environment') { try { await signInWithRedirect(auth, google); return; } catch (y) { x = y; } }
    if (x.code !== 'auth/popup-closed-by-user' && x.code !== 'auth/cancelled-popup-request') err.textContent = msg(x);
  }
  b.disabled = false;
};
getRedirectResult(auth).then(r => { if (r && r.user) markM('google'); }).catch(x => { $('aErr').textContent = msg(x); });
$('authForm').onsubmit = async e => {
  e.preventDefault();
  const email = $('aEmail').value.trim(), pw = $('aPw').value, err = $('aErr'), btn = $('aGo');
  err.style.color = ''; err.textContent = '';
  if (!email) { err.textContent = 'Email daalo.'; $('aEmail').focus(); return; }
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { err.textContent = 'Email sahi nahi lag raha (jaise naam@gmail.com).'; $('aEmail').focus(); return; }
  if (mode !== 'reset' && !pw) { err.textContent = 'Password daalo.'; $('aPw').focus(); return; }
  if (mode === 'signup' && pw.length < 6) { err.textContent = 'Password kam se kam 6 akshar ka rakho.'; $('aPw').focus(); return; }
  if (mode === 'signup' && pw.length > 128) { err.textContent = 'Password 128 akshar se chhota rakho.'; $('aPw').focus(); return; }
  if (mode === 'signup') { const pe = App.profileErr($('aName').value, $('aAge').value, $('aGender').value, $('aPhone').value);
    if (pe) { err.textContent = pe; window.focusField(/naam/i.test(pe) ? $('aName') : /age/i.test(pe) ? $('aAge') : /gender/i.test(pe) ? $('aGender') : $('aPhone')); return; }
    try { localStorage.setItem('arclog_pending_profile', JSON.stringify({ email, name: $('aName').value, age: $('aAge').value, gender: $('aGender').value, phone: App.normPhone($('aPhone').value), at: Date.now() })); } catch (x) { } }
  btn.disabled = true; const label = btn.textContent; btn.textContent = 'Ruko…';
  try {
    if (mode === 'login') await signInWithEmailAndPassword(auth, email, pw);
    else if (mode === 'signup') await createUserWithEmailAndPassword(auth, email, pw);
    else { await sendPasswordResetEmail(auth, email); err.style.color = 'var(--ok)'; err.textContent = 'Link bhej diya. Email (spam folder bhi) check karo.'; }
    if (mode !== 'reset') { markM('email'); $('aPw').value = ''; }
  } catch (x) { err.textContent = msg(x); }
  btn.disabled = false; btn.textContent = label;
};
setMode('login'); setStage('home');
$('aLoading').hidden = true; $('aBtns').hidden = false;

/* ---------- sharing routines ----------
   shares/{id} = a frozen copy of one routine (exercise names travel with it, so custom exercises work too).
   Anyone can read a share; only its owner can create it; anyone signed in can add 1 to its "adds" count. */
const SHARE_ABC = 'abcdefghijkmnpqrstuvwxyz23456789';
const newShareId = () => Array.from(crypto.getRandomValues(new Uint8Array(7)), b => SHARE_ABC[b % SHARE_ABC.length]).join('');
window.cloudShare = async payload => {
  const u = auth.currentUser; if (!u) throw new Error('login');
  const id = newShareId();
  await setDoc(doc(db, 'shares', id), { ...clean(payload), by: u.uid, created: Date.now(), adds: 0 });
  return id;
};
window.cloudGetShare = async id => {
  let snap;
  try { snap = await getDocFromServer(doc(db, 'shares', id)); } catch (e) { snap = await getDoc(doc(db, 'shares', id)); }
  return snap.exists() ? snap.data() : null;
};
window.cloudShareAdded = id => updateDoc(doc(db, 'shares', id), { adds: increment(1) }).catch(() => { });
window.cloudUser = () => auth.currentUser;
/* exercise catalog changes made on the admin page: readable by everyone */
const loadCatalog = () => getDocs(collection(db, 'catalog')).then(q => { const list = q.docs.map(d => ({ id: d.id, ...d.data() }));
  dispatchEvent(new CustomEvent('catalog', { detail: list })); }).catch(() => { });
loadCatalog(); addEventListener('online', loadCatalog);
window.dispatchEvent(new Event('cloud-ready'));
