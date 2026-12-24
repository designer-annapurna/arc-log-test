/* Arc Admin (v200, written from scratch 22 Dec 2026). Three tabs: Aaj (what has to be done), Clients, Paise. Everything else is in Settings.
   A client has one page: on top what to do now, below it one row per job, and each job is its own page.
   data.js = Firebase, coach.js = coaching logic, ui.js = routes, sheets, motion. The pages are here and in coachpages.js. */
import * as K from './coach.js?v=29968275';
import * as S from './data.js?v=29968275';
import { $, ic, R, start, go, tab, back, leave, sheet, sure, menu, toast, busy, enter, arc, party, sheetOpen, swap, moved } from './ui.js?v=29968275';
import { coachPages, welSheet, forget } from './coachpages.js?v=29968275';
import { stepOf } from './dirpage.js?v=29968275';
import { tr, lazy, LANG, setLang } from './lang.js?v=29968275';
const { D, nameOf, ownName, group, left, isPT, hasReq, fmtPh, why, ls } = S, { esc, dt, dts, dtt, DAY, now, ymdA } = K;
const view = $('view');
export const APP = S.APP;
/* prices the owner told (Dec 2026); only a suggestion in the payment box, the amount can always be changed */
const PRICE = { 30: 1299, 90: 3299 };

/* ---------- small parts used on many pages ---------- */
export const ini = n => String(n || '').split(/[^\p{L}\p{N}]+/u).filter(Boolean).slice(0, 2).map(w => [...w][0]).join('').toUpperCase() || '?';
export const rs = n => { const v = Math.round((+n || 0) * 100) / 100; return '₹' + v.toLocaleString('en-IN', v % 1 ? { minimumFractionDigits: 2 } : {}); };
/* what can stand in an amount box: digits and at most two after one point ("1,500.50" pasted works too). The point must stay: without it 1500.50 became 150050 */
const amtClean = v => { v = v.replace(/[^\d.]/g, '').replace(/^\./, '0.'); const i = v.indexOf('.'); return i < 0 ? v : v.slice(0, i + 1) + v.slice(i + 1).replace(/\./g, '').slice(0, 2); };
/* saved texts like "90 din", "90 din plan" stay as they are in the database (the client app reads them); only the display follows the language */
export const planTxt = p => { const m = /^(\d+) din( plan)?$/.exec(p || ''); return m ? m[2] ? (LANG === 'en' ? tr('{0} din plan', m[1]) : p) : tr('{0} din', m[1]) : p || ''; };
const first = n => String(n || '').trim().split(/\s+/)[0] || '';
export const waLink = (c, text) => `https://wa.me/${esc(String(c.phone || '').replace(/\D/g, ''))}${text ? '?text=' + encodeURIComponent(text) : ''}`;
/* the ring around the letters = how much of the plan is left */
export function face(c, big) {
  const g = group(c), l = left(c), all = c.exp && c.from ? Math.max(1, (c.exp - c.from) / DAY) : 30, part = g !== 'active' ? 0 : c.unlimited ? 1 : Math.max(.03, Math.min(1, l / all));
  return `<span class="face g-${g}${g === 'active' && l <= 7 ? ' soon' : ''}${isPT(c) ? ' pt' : ''}${big ? ' big' : ''}">${arc(part, big ? 37 : 22, big ? 4 : 3)}<b>${esc(ini(nameOf(c)))}</b></span>`;
}
/* pages inside a client carry the client's name above the title */
/* the client's own name, a line under the name the coach gave */
const ownLine = c => { const n = ownName(c); return n ? `<small class="onm">${tr('Naam: {0}', esc(n))}</small>` : ''; };
export const head = (t, right = '') => { const c = R.p === 'client' && R.s ? S.byId(R.id) : null; return `<div class="hd"><button class="rb" type="button" data-a="back" aria-label="${tr('Wapas')}">${ic('back', 2.4)}</button><h1>${c ? `<small>${esc(nameOf(c))}${ownName(c) ? ` · ${esc(ownName(c))}` : ''}</small>` : ''}${t}</h1>${right}</div>`; };
export const moreBtn = lazy(() => `<button class="rb" type="button" data-a="more" aria-label="${tr('Aur options')}">${ic('dots', 2.6)}</button>`);
export const row = (i, t, s, a, o = {}) => `<button class="row${o.cls ? ' ' + o.cls : ''}" type="button" data-a="${a}"${o.i != null ? ` data-i="${esc(o.i)}"` : ''}><i class="ri">${o.img || ic(i)}</i><span class="sp"><b>${t}</b>${s ? `<small>${s}</small>` : ''}</span>${o.end || ''}${o.plain ? '' : `<i class="go">${ic('next', 2.4)}</i>`}</button>`;
export const empty = (i, t, s, btn = '') => `<div class="none"><i>${ic(i, 1.8)}</i><b>${t}</b><p>${s}</p>${btn}</div>`;
export const loading = lazy(() => `<div class="ske" aria-label="${tr('Load ho raha hai')}"><i></i><i></i><i></i></div>`);
export const failed = x => `<div class="none"><i>${ic('warn', 1.8)}</i><b>${tr('Load nahi hua')}</b><p>${esc(why(x))}</p><button class="btn alt" type="button" data-a="again">${tr('Dobara try karo')}</button></div>`;

/* one listener for the whole app: a page puts its functions into ACT, a button names one with data-a */
export let ACT = {};
const COMMON = { back: () => back(), again: () => draw(0), open: i => go({ p: 'client', id: i }), settings: () => go({ p: 'settings' }) };
view.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled || performance.now() - moved.t < 200) return; const f = ACT[b.dataset.a] || COMMON[b.dataset.a]; if (f) f(b.dataset.i, b, e); });
let IN = null; view.addEventListener('input', e => IN && IN(e)); view.addEventListener('change', e => { if (IN && e.target.type === 'checkbox') IN(e, true); });   /* text fields: only "input". Their "change" comes while the finger is on the next button */
addEventListener('scroll', () => document.body.classList.toggle('scr', scrollY > 40), { passive: true });
let turn = 0;
/* page = fills the view and returns its functions. here() = this page is still the open one (after waiting for data) */
export function page(html, act = {}, input = null) { view.innerHTML = html; ACT = act; IN = input; }
export const bar = html => { const b = $('bar'); b.hidden = !html; b.innerHTML = html || ''; document.body.classList.toggle('hasbar', !!html); };
$('bar').addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled && performance.now() - moved.t > 350) {   /* a double tap on "next" is one step */ const f = ACT[b.dataset.a]; if (f) f(b.dataset.i, b, e); } });

export function draw(dir = 0) {
  if (!D.user || !ready) return; const t = ++turn, here = () => t === turn, root = ['today', 'clients', 'money'].includes(R.p);
  document.body.classList.toggle('sub', !root); $('tabs').hidden = !root; $('top').hidden = !root; bar('');
  for (const b of $('tabs').children) b.setAttribute('aria-current', b.dataset.t === R.p ? 'page' : 'false');
  const n = D.cl.filter(c => c.status === 'pending' || hasReq(c)).length; $('tN').hidden = !n; $('tN').textContent = n;
  try { ({ today: vToday, clients: vClients, money: vMoney, client: vClient, settings: vSettings, ex: vEx, rec: vRec })[R.p](here, dir); }
  catch (x) { console.warn(R, x); page(`${root ? '' : head(tr('Ye page'))}<div class="none"><i>${ic('warn', 1.8)}</i><b>${tr('Ye page khul nahi paya')}</b><p>${tr('Data safe hai. App ko dobara khol kar dekho.')}</p><button class="btn" type="button" data-a="re">${tr('Dobara kholo')}</button></div>`, { re: () => location.reload() }); }
  if (dir != null) enter(view, dir);
}
/* the client of the open page; gone (deleted elsewhere) → back to the list */
export const cur = () => S.byId(R.id);

/* ================= Aaj ================= */
const DAYK = 'arcadm_day';
/* the ring of the day: every job seen today counts, a job that is gone is done */
function dayRing(J) {
  const day = ymdA(new Date()), st = ls.json(DAYK), seen = new Set(st && st.d === day ? st.seen : []), open = J.filter(j => j.sec !== 'wait').map(j => j.id); open.forEach(x => seen.add(x));
  ls.set(DAYK, JSON.stringify({ d: day, seen: [...seen] })); return { open: open.length, all: seen.size, done: seen.size - open.length };
}
const allJobs = () => D.cl.filter(c => c.status !== 'deleted').flatMap(c => S.jobs(c)).sort((a, b) => a.rank - b.rank || nameOf(a.c).localeCompare(nameOf(b.c)));
const VERB = { approve: 'Approve', ptreq: 'Dekho', week: 'Kholo', dir: 'Kholo', train: 'Kholo', diet: 'Kholo', renew: 'Badhao' };
const REMIND = { form: c => `Namaste ${first(c.name)}! Arc Log app me PT tab kholke apna assessment form bhar do. Usi se aapka plan banega.`, ci: c => `Namaste ${first(c.name)}! Is Sunday ka check-in abhi baaki hai. Arc Log app me PT tab kholo, 2 minute lagenge. Usi se agle hafte ka plan banega.`, renew: c => `Namaste ${first(c.name)}! Aapka Arc Log plan ${c.exp && c.exp < now() ? 'khatam ho gaya hai' : dts(c.exp) + ' ko khatam ho raha hai'}. Aage continue karna hai to bata do.` };
export function doJob(j) { const c = j.c; ({ approve: () => planSheet(c), renew: () => planSheet(c), ptreq: () => ptAsk(c), week: () => go({ p: 'client', id: c.id, s: 'week', w: j.w }), dir: () => go({ p: 'client', id: c.id, s: 'dir' }), train: () => go({ p: 'client', id: c.id, s: 'dir', done: 1 }), diet: () => go(c.note.dir && c.note.dir.at ? { p: 'client', id: c.id, s: 'dir', done: 1 } : { p: 'client', id: c.id, s: 'diet' }) })[j.k](); }
const jobCard = (j, i, who = true) => { const wa = REMIND[j.k] && j.c.phone, body = `${who ? face(j.c) : ''}<span class="sp">${who ? `<b>${esc(nameOf(j.c))}</b>${ownLine(j.c)}` : ''}<span class="jt">${esc(j.t)}</span><small>${esc(j.s)}</small></span>`;
  const wb = wa ? `<a class="rb wa" href="${waLink(j.c, REMIND[j.k](j.c))}" target="_blank" rel="noopener" aria-label="${tr('{0} ko WhatsApp par yaad dilao', esc(nameOf(j.c)))}">${ic('wa')}</a>` : '';
  return j.sec === 'wait' ? `<div class="job wait"><button class="jb" type="button" data-a="open" data-i="${esc(j.c.id)}">${body}</button>${wb}</div>`
    : `<div class="job${j.pain ? ' pain' : ''}"><button class="jb" type="button" data-a="job" data-i="${i}">${body}<span class="pill">${tr(VERB[j.k])}</span></button>${j.k === 'renew' ? wb : ''}</div>`; };
/* one client, one card: several jobs of a client stand under the name */
const jobCards = (L, J) => { const M = new Map(); L.forEach(j => M.set(j.c.id, [...(M.get(j.c.id) || []), j]));
  return [...M.values()].map(X => X.length === 1 ? jobCard(X[0], J.indexOf(X[0])) : `<div class="job many"><button class="jb" type="button" data-a="open" data-i="${esc(X[0].c.id)}">${face(X[0].c)}<span class="sp"><b>${esc(nameOf(X[0].c))}</b>${ownLine(X[0].c)}<small>${tr('{0} kaam', X.length)}</small></span></button>${X.map(j => `<button class="jb in" type="button" data-a="job" data-i="${J.indexOf(j)}"><span class="sp"><span class="jt${j.pain ? ' bad' : ''}">${esc(j.t)}</span><small>${esc(j.s)}</small></span><span class="pill">${tr(VERB[j.k])}</span></button>`).join('')}</div>`).join(''); };
const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const dots = q => { const t = (new Date().getDay() + 6) % 7; return `<span class="wdots" aria-label="${tr('Is hafte {0} din workout', q.days.length)}">${DAYS.map((x, i) => `<i class="${q.days.includes(i) ? 'on' : ''}${i === t ? ' now' : ''}">${x}</i>`).join('')}</span>`; };
let coachErr = '';
/* the coaching data of all running PT clients, a few at a time */
async function loadCoach(force) { const L = D.cl.filter(c => isPT(c) && group(c) === 'active' && c.pt && c.pt.a); coachErr = ''; for (let i = 0; i < L.length; i += 5) await Promise.all(L.slice(i, i + 5).map(c => S.quick(c, force).catch(x => { coachErr = why(x); }))); }
let coaching = null;
function vToday(here, dir) {
  const J = allJobs(), r = dayRing(J), pt = D.cl.filter(c => isPT(c) && group(c) === 'active' && c.pt && c.pt.a), wait = pt.some(c => !S.quickNow(c)), act = D.cl.filter(c => group(c) === 'active').length;
  const key = ymdA(new Date()).slice(0, 7), paid = D.pay.filter(p => p.date.startsWith(key)).reduce((a, p) => a + (+p.amount || 0), 0), sec = k => J.filter(j => j.sec === k), G = [['me', tr('Aapko karna hai')], ['end', tr('Plan khatam ho rahe hain')], ['wait', tr('Client ka intezaar')]].filter(([k]) => sec(k).length);
  const nm = first((D.user && D.user.displayName) || '') || 'Coach', allDone = !r.open && !wait;
  page(`<section class="hero"><p class="hi">${tr('Namaste,')} <b>${esc(nm)}</b></p><p class="hdt">${new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
      <div class="hr" role="img" aria-label="${tr('{0} kaam baaki, {1} ho gaye aaj', r.open, r.done)}">${arc(r.all ? r.done / r.all : 1, 52, 9)}<span>${allDone ? `<i>${ic('ok', 3)}</i><small>${tr('sab ho gaya')}</small>` : `<b data-n="${r.open}">${r.open}</b><small>${tr('kaam baaki')}</small>`}</span></div></section>
    <div class="kp"><button type="button" data-a="tab" data-i="clients"><b data-n="${act}">${act}</b><small>Active clients</small></button><button type="button" class="gold" data-a="tab" data-i="clients"><b data-n="${D.cl.filter(c => isPT(c) && group(c) === 'active').length}">${D.cl.filter(c => isPT(c) && group(c) === 'active').length}</b><small>PT clients</small></button><button type="button" data-a="tab" data-i="money"><b data-n="${paid}" data-f="rs">${rs(paid)}</b><small>${new Date().toLocaleDateString('en-IN', { month: 'long' })}</small></button></div>
    ${coachErr ? `<div class="cerr" role="alert"><span>${tr('PT clients ka data nahi aaya. {0}', esc(coachErr))}</span><button class="pill" type="button" data-a="cre">${tr('Dobara')}</button></div>` : ''}
    ${G.map(([k, t]) => `<h2 class="sh">${t}<span>${sec(k).length}</span></h2><div class="jobs">${jobCards(sec(k), J)}</div>`).join('')}
    ${wait && !coachErr ? loading : ''}
    ${!J.length && !wait ? (D.cl.some(c => c.status !== 'deleted') ? `<div class="none good"><i>${ic('ok', 2.4)}</i><b>${tr('Aaj ka kaam poora')}</b><p>${tr('Naya check-in, request ya khatam hota plan yahin dikhega.')}</p></div>` : empty('people', tr('Abhi koi client nahi'), tr('Client app ka link bhejo. Wo account banayega, phir yahin approve karne ko dikhega.'), `<button class="btn" type="button" data-a="invite">${ic('send')}${tr('App ka link bhejo')}</button>`)) : ''}
    ${pt.some(c => S.quickNow(c)) ? `<h2 class="sh">${tr('PT clients, is hafte')}</h2><div class="box">${pt.filter(c => S.quickNow(c)).map(c => `<button class="row wk" type="button" data-a="open" data-i="${esc(c.id)}"><span class="sp"><b>${esc(nameOf(c))}</b>${ownLine(c)}</span>${dots(S.quickNow(c))}</button>`).join('')}</div>` : ''}`,
    { job: i => J[+i] && doJob(J[+i]), tab: i => tab(i), invite, cre: () => { coachErr = ''; draw(null); } });
  if (wait && !coaching && !coachErr) { coaching = loadCoach().finally(() => { coaching = null; if (R.p === 'today' && !sheetOpen()) draw(null); }); }
}
function invite() {
  const url = APP, text = `Namaste! Ye raha Arc Log app: ${url}\nIsme account banao, main approve kar dunga. Phir aapka training plan, diet aur progress sab yahin dikhega.`;
  if (navigator.share) return navigator.share({ text }).catch(() => { });
  K.copyText(text).then(ok => toast(ok ? tr('Link copy ho gaya, WhatsApp par paste karo') : tr('Copy nahi hua'), !ok));
}
async function ptAsk(c) {
  const s = sheet(`<h2>${tr('{0} ko PT chahiye', esc(nameOf(c)))}</h2><p class="mute">${c.pt.requestNote ? `"${esc(c.pt.requestNote)}"` : tr('Request ke saath koi note nahi likha.')}<br>${tr('{0} ko aayi.', dtt(c.pt.requestAt))}</p>
    <button class="btn wide gold" type="button" data-on style="margin-top:18px">${tr('PT chalu karo')}</button>${c.phone ? `<a class="btn alt wide" style="margin-top:8px" href="${waLink(c, `Namaste ${first(c.name)}! Aapki Personal Training ki request mil gayi. `)}" target="_blank" rel="noopener">${ic('wa')}${tr('Pehle baat karo')}</a>` : ''}`);
  s.m.querySelector('[data-on]').onclick = e => busy(e.currentTarget, async () => { try { await S.setPT(c, true); await s.close(); party(); toast(`${tr('{0}: PT chalu. Ab uske app me form khul gaya.', nameOf(c))}`); draw(null); } catch (x) { toast(why(x), true); } });
}

/* ================= Clients ================= */
let cq = '', openG = new Set();
const cRow = c => { const g = group(c), q = isPT(c) && S.quickNow(c), side = g === 'active' ? (c.unlimited ? '∞' : `${Math.max(0, Math.ceil(left(c)))}<small>${tr('din')}</small>`) : '';
  return `<button class="row cl" type="button" data-a="open" data-i="${esc(c.id)}">${face(c)}<span class="sp"><b>${esc(nameOf(c))}</b>${isPT(c) ? '<em class="tag">PT</em>' : hasReq(c) ? '<em class="tag">PT request</em>' : ''}${ownLine(c)}<small>${q ? dots(q) : g === 'pending' ? `${c.req ? dtt(c.req) : ''}` : g === 'over' ? `${tr('{0} ko khatam', dts(c.exp))}` : g === 'deleted' ? (c.deletedBy === 'admin' ? tr('Aapne delete kiya') : tr('Khud delete kiya')) + (c.del ? ', ' + dts(c.del) : '') : c.phone ? esc(fmtPh(c.phone)) : esc(c.email || '')}</small></span><span class="side">${side}</span></button>`; };
function vClients() {
  const words = () => cq.toLowerCase().split(/\s+/).filter(Boolean);
  const by = { pending: (a, b) => (b.req || 0) - (a.req || 0), active: (a, b) => isPT(b) - isPT(a) || nameOf(a).localeCompare(nameOf(b)), over: (a, b) => (b.exp || 0) - (a.exp || 0), band: (a, b) => (b.upd || 0) - (a.upd || 0), deleted: (a, b) => (b.del || 0) - (a.del || 0) };
  const list = () => { const ws = words(), G = [['pending', tr('Approve karna hai')], ['active', tr('Chal rahe hain')], ['over', tr('Plan khatam')], ['band', tr('Band kiye hue')], ['deleted', tr('Delete ho gaye')]].map(([k, t]) => [k, t, D.cl.filter(c => group(c) === k && S.finds(c, cq)).sort(by[k])]).filter(x => x[2].length);
    return G.map(([k, t, L]) => { const fold = (k === 'band' || k === 'deleted') && !ws.length && !openG.has(k); return `<h2 class="sh">${fold || openG.has(k) ? `<button type="button" data-a="fold" data-i="${k}" aria-expanded="${!fold}">${t}<span>${L.length}</span><i class="${fold ? '' : 'up'}">${ic('next', 2.4)}</i></button>` : `${t}<span>${L.length}</span>`}</h2>${fold ? '' : `<div class="box">${L.map(cRow).join('')}</div>`}`; }).join('') || (cq ? empty('search', tr('Koi nahi mila'), `${tr('"{0}" naam, email ya number se koi client nahi hai.', esc(cq))}`) : empty('people', tr('Abhi koi client nahi'), tr('Client app ka link bhejo. Wo account banayega, phir yahin dikhega.'), `<button class="btn" type="button" data-a="invite">${ic('send')}${tr('App ka link bhejo')}</button>`)); };
  page(`<h1 class="big">${tr('Clients')}</h1><label class="find">${ic('search')}<input id="cq" type="search" placeholder="${tr('Naam ya number')}" value="${esc(cq)}" autocomplete="off" aria-label="${tr('Client dhoondo')}"></label><div id="cL">${list()}</div>`,
    { fold: k => { openG.has(k) ? openG.delete(k) : openG.add(k); draw(null); }, invite }, e => { if (e.target.id === 'cq') { cq = e.target.value; $('cL').innerHTML = list(); } });   /* only the list: the keyboard and what is being typed stay as they are */
  if (!coaching && !coachErr && D.cl.some(c => isPT(c) && group(c) === 'active' && c.pt && c.pt.a && !S.quickNow(c))) coaching = loadCoach().finally(() => { coaching = null; if (R.p === 'clients' && !sheetOpen() && document.activeElement !== $('cq')) draw(null); });
}

/* ================= one client ================= */
function vClient(here, dir) {
  const c = cur(); if (!c) { page(head('Client') + empty('people', tr('Ye client ab list me nahi hai'), tr('Record hata diya gaya hai.'))); return; }
  if (R.s) return (coachPages[R.s] || pages[R.s])(c, here, dir);
  const g = group(c); if (g === 'deleted') return vGone(c);
  const q = S.quickNow(c), J = S.jobs(c).filter(j => j.k !== 'approve'), pt = isPT(c), a = c.pt && c.pt.a, paid = D.pay.filter(p => p.uid === c.id), tot = paid.reduce((x, p) => x + (+p.amount || 0), 0), last = q && q.ci[q.ci.length - 1], end = q && S.planLast(q.tp);
  const line = g === 'pending' ? tr('Approve hone ka intezaar') : g === 'band' ? (c.status === 'rejected' ? tr('Request reject ki hai') : tr('Access band hai')) : g === 'over' ? `${tr('Plan {0} ko khatam hua', dt(c.exp))}` : c.unlimited ? 'Unlimited plan' : `<b>${left(c) < 1 ? tr('Aaj aakhri din') : tr('{0} din baaki', Math.ceil(left(c)))}</b> ${tr('· {0} tak', dt(c.exp))}`;
  const sub = s => go({ p: 'client', id: c.id, s });
  page(`${head('', moreBtn)}
    <section class="who">${face(c, true)}<h1>${esc(nameOf(c))}${pt ? '<em class="tag">PT</em>' : ''}</h1>${ownLine(c)}<p>${line}</p>
      <div class="acts">${c.phone ? `<a class="ab wa" href="${waLink(c)}" target="_blank" rel="noopener">${ic('wa')}<span>WhatsApp</span></a><a class="ab" href="tel:${esc(c.phone)}">${ic('call')}<span>Call</span></a>` : `<button class="ab" type="button" data-a="who">${ic('call')}<span>${tr('Number daalo')}</span></button>`}
        <button class="ab main" type="button" data-a="plan">${ic(g === 'pending' ? 'ok' : 'cal')}<span>${g === 'pending' ? tr('Approve') : g === 'active' ? (c.unlimited ? tr('Plan badlo') : tr('Plan badhao')) : tr('Plan do')}</span></button></div></section>
    <div class="box" style="margin-top:4px">${row('user', 'Details', [c.phone ? fmtPh(c.phone) : '', c.age ? tr('{0} saal', c.age) : '', c.gender].filter(Boolean).map(esc).join(' · ') || esc(c.email || ''), 'info')}</div>
    ${J.length ? `<h2 class="sh">${tr('Abhi karna hai')}</h2><div class="jobs">${J.map((j, i) => jobCard(j, i, false)).join('')}</div>` : ''}
    ${pt ? `<h2 class="sh">Coaching</h2><div class="box">
      ${row('cal', tr('Hafte ka check-in'), !a ? tr('Form ke baad shuru hoga') : !q ? '…' : last ? `Last: Sunday ${K.dayId(last.id)}${q.rp.has(last.id) ? tr(' · report bheji') : ''}` : tr('Abhi koi check-in nahi'), 'week', { cls: 'gold' })}
      ${a ? row('form', tr('Meri direction'), stepOf(c) > 1 ? tr('Step {0} par ruke the, wahin se khulega', stepOf(c)) : c.note.dir && c.note.dir.at ? tr('{0} ko di', dts(c.note.dir.at)) : tr('Client ka form dekho, batao kaise train karna hai'), 'dir', { cls: 'gold' }) : ''}
      ${row('lift', 'Training plan', !q ? (a ? '…' : tr('Form ke baad banao')) : q.tp ? `${tr('{0} · {1} tak', esc(q.tp.name || 'Plan'), dts(end))}` : tr('Abhi nahi bheja'), 'train', { cls: 'gold' })}
      ${row('food', 'Diet plan', !q ? (a ? '…' : tr('Form ke baad banao')) : q.dp ? `${q.dp.tg.kcal} kcal · ${q.dp.meals.length} meals` : c.note.skipDiet ? tr('Zaroorat nahi') : tr('Abhi nahi bheji'), 'diet', { cls: 'gold' })}</div>` : ''}
    ${g !== 'pending' || a ? `<h2 class="sh">${tr('Dekho')}</h2><div class="box">${g !== 'pending' ? row('clock', 'Workouts', q ? (q.days.length ? `${tr('Is hafte {0} din', q.days.length)}` : tr('Is hafte abhi koi nahi')) : tr('Kab, kya, kitna kiya'), 'wk') : ''}${a ? row('body', tr('Weight aur body'), `${tr('{0} kg se shuru · target {1} kg', K.k1(a.weightKg), K.k1(a.targetKg))}`, 'body') + row('form', tr('Uske form'), c.pt.submittedAt ? tr('Assessment aur diet form') : '', 'form') : ''}</div>` : ''}
    <h2 class="sh">Account</h2><div class="box">${row('money', tr('Paise'), paid.length ? `${tr('{0} ab tak · last {1}', rs(tot), dts(new Date(paid[0].date + 'T00:00:00').getTime()))}` : tr('Abhi koi payment nahi likha'), 'pay')}
      ${g !== 'pending' && g !== 'band' && !pt ? row('star', tr('Personal Training chalu karo'), tr('Form, plan, diet aur check-in khulenge'), 'pton', { cls: 'gold', plain: true }) : ''}</div>`,
    { job: i => doJob(J[+i]), plan: () => planSheet(c), who: () => whoSheet(c), week: () => a ? go({ p: 'client', id: c.id, s: 'week' }) : needForm(c), dir: () => sub('dir'), train: () => sub('train'), diet: () => sub('diet'), wk: () => sub('wk'), body: () => sub('body'), form: () => sub('form'), pay: () => sub('pay'), info: () => sub('info'), pton: (i, b) => busy(b, () => ptOn(c)), more: () => clientMenu(c) });
  if (pt && a && g === 'active' && !q) S.quick(c).then(() => { if (here() && !sheetOpen()) draw(null); }).catch(x => { if (here()) toast(why(x), true); });
}
const needForm = c => toast(tr('Pehle client assessment form bharega'));
async function ptOn(c) { if (!await sure(`${tr('{0} ka PT chalu karna hai?', nameOf(c))}`, tr('Uske app me assessment form khulega aur aapka welcome message dikhega.'), tr('Haan, chalu karo'), false)) return; try { await S.setPT(c, true); party(); toast(tr('PT chalu ho gaya')); draw(null); } catch (x) { toast(why(x), true); } }
function clientMenu(c) {
  const g = group(c), L = [['edit', tr('Naam ya number badlo'), () => whoSheet(c)]];
  if (isPT(c)) L.push(['chat', tr('Welcome message badlo'), () => welSheet(c)], ['star', tr('PT band karo'), async () => { if (!await sure(`${tr('{0} ka PT band karna hai?', nameOf(c))}`, tr('Uske app me form, plan aur check-in band ho jayenge. Kuch mitega nahi, baad me phir chalu kar sakte ho.'), tr('Haan, band karo'))) return; try { await S.setPT(c, false); toast(tr('PT band ho gaya')); draw(null); } catch (x) { toast(why(x), true); } }]);
  if (g === 'active' && !c.unlimited) L.push(['cal', tr('Unlimited kar do'), async () => { if (!await sure(`${tr('{0} ko unlimited karna hai?', nameOf(c))}`, tr('Plan ki koi aakhri tareekh nahi rahegi.'), tr('Haan, unlimited'), false)) return; try { await S.givePlan(c, { days: 'unl' }); toast(tr('Unlimited ho gaya')); draw(null); } catch (x) { toast(why(x), true); } }]);
  if (g === 'pending') L.push(['x', tr('Request reject karo'), () => stop(c, 'rejected'), 1]); else if (g !== 'band') L.push(['lock', tr('App band karo'), () => stop(c, 'revoked'), 1]);
  if (g === 'over' || g === 'band') L.push(['bin', tr('Client delete karo'), () => wipe(c), 1]);
  menu(nameOf(c), L);
}
async function stop(c, st) { const rej = st === 'rejected'; if (!await sure(rej ? `${tr('{0} ki request reject karni hai?', nameOf(c))}` : `${tr('{0} ki app band karni hai?', nameOf(c))}`, rej ? tr('App nahi khulegi. Baad me chaho to plan de sakte ho.') : tr('App turant band ho jayegi. Data mitega nahi, baad me wapas chalu kar sakte ho.'), rej ? tr('Haan, reject') : tr('Haan, band karo|app'))) return;
  try { await S.setStatus(c, st, rej ? 'reject' : 'revoke'); toast(rej ? tr('Request reject kar di') : tr('App band kar di')); draw(null); } catch (x) { toast(why(x), true); } }
async function wipe(c) { if (!await sure(`${tr('{0} ko delete karna hai?', nameOf(c))}`, tr('Iska saara workout, plan aur form ka data hamesha ke liye mit jayega. Sirf naam, number aur plan ka record "Delete ho gaye" me rahega.'), tr('Haan, delete karo'))) return;
  toast(tr('Delete ho raha hai…')); try { await S.delClient(c); forget(c); toast(`${tr('{0} delete ho gaya', nameOf(c))}`); draw(null); } catch (x) { toast(why(x), true); } }
function vGone(c) {
  page(`${head('')}<section class="who">${face(c, true)}<h1>${esc(nameOf(c))}</h1>${ownLine(c)}<p>${c.deletedBy === 'admin' ? tr('Aapne delete kiya') : tr('Client ne khud account delete kiya')}${c.del ? ', ' + dt(c.del) : ''}</p></section>
    <p class="note">${tr('Workout aur plan ka data mit chuka hai. Sirf ye record bacha hai.')}</p>${infoList(c)}<div class="box">${row('money', tr('Paise'), tr('Is client ke payments'), 'pay')}</div>
    <button class="btn red wide" type="button" data-a="purge">${ic('bin')}${tr('Ye record bhi hatao')}</button>`,
    { pay: () => go({ p: 'client', id: c.id, s: 'pay' }), purge: async (i, b) => { if (!await sure(`${tr('{0} ka record hamesha ke liye hatana hai?', nameOf(c))}`, tr('Naam, number aur plan ka record bhi mit jayega. Ye wapas nahi aayega.'), tr('Haan, hatao'))) return; busy(b, async () => { try { await S.purge(c); toast(tr('Record hata diya')); leave(); } catch (x) { toast(why(x), true); } }); } });
}
const li = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
export const dl = L => `<dl class="dl">${L.filter(Boolean).map(([k, v]) => li(k, v)).join('')}</dl>`;
const infoList = c => dl([[tr('Client ka naam'), esc(c.name || '—')], c.an && c.an !== c.name && [tr('Aapka rakha naam'), esc(c.an)], ['Mobile', c.phone ? esc(fmtPh(c.phone)) : '—'], ['Email', `<span class="brk">${esc(c.email || '—')}</span>`], ['Age, gender', [c.age ? tr('{0} saal', c.age) : '', esc(c.gender || '')].filter(Boolean).join(', ') || '—'],
  ['Plan', c.unlimited ? 'Unlimited' : c.exp ? `${esc(planTxt(c.plan))}${c.plan ? ', ' : ''}${tr('{0} tak', dt(c.exp))}` : tr('Abhi nahi')], c.ok && [tr('Approve kiya'), dt(c.ok)], c.req && [tr('Account banaya'), dtt(c.req)], c.session && c.session.dev && ['Phone', esc(c.session.dev)]]);

/* ---------- approve / extend / new plan: days, PT, payment in one sheet ---------- */
const PLANS = [[30, '30 din'], [90, '90 din'], [180, '180 din'], [365, '1 saal'], ['unl', 'Unlimited']];
export function planSheet(c) {
  const g = group(c), pend = g === 'pending', more = g === 'active' && !c.unlimited, resume = g === 'band' && c.status === 'revoked' && (c.unlimited || (c.exp && c.exp > now())), L = D.pay.find(p => p.uid === c.id);
  const pid = S.payId(), st = { days: null, pt: isPT(c) || hasReq(c), mode: L ? L.mode : 'upi' }, pt0 = isPT(c);
  const s = sheet(`<h2>${pend ? tr('Approve karo') : more ? tr('Plan badhao') : tr('Naya plan do')}</h2><p class="mute">${esc(nameOf(c))}${ownName(c) ? ` (${esc(ownName(c))})` : ''}${more ? `${tr(', abhi {0} tak', dt(c.exp))}` : c.phone && pend ? ' · ' + esc(fmtPh(c.phone)) : ''}</p>
    ${resume ? `<button class="btn alt wide" type="button" data-resume style="margin-top:14px">${ic('undo')}${tr('Pehle wala plan wapas chalu karo ({0})', c.unlimited ? 'Unlimited' : tr('{0} din', Math.ceil(left(c))))}</button><p class="or">${tr('ya naya plan')}</p>` : ''}
    <p class="l">${more ? tr('Kitne din aur') : tr('Kitne din')}</p><div class="chips" id="pD">${PLANS.filter(p => !(more && p[0] === 'unl')).map(([v, t]) => `<button type="button" data-d="${v}" aria-pressed="false">${more ? '+' : ''}${tr(t)}</button>`).join('')}<label class="own"><input id="pO" type="number" inputmode="numeric" min="1" max="3650" placeholder="${tr('Apne')}" aria-label="${tr('Apne din likho')}"><span>${tr('din')}</span></label></div>
    <p class="until" id="pU" aria-live="polite">&nbsp;</p>
    <label class="tg gold"><span class="sp"><b>Personal Training</b><small>${tr('Form, plan, diet aur Sunday check-in')}</small></span><input type="checkbox" role="switch" id="pP"${st.pt ? ' checked' : ''}${pt0 ? ' disabled' : ''}><i></i></label>
    <p class="l">${tr('Paise mile?')} <small>${tr('baad me bhi likh sakte ho')}</small></p><div class="amt"><span>₹</span><input id="pA" type="text" inputmode="decimal" maxlength="10" placeholder="0" autocomplete="off" aria-label="Amount"><div class="seg" role="radiogroup" aria-label="${tr('Kaise mile')}"><button type="button" role="radio" data-m="upi" aria-checked="${st.mode === 'upi'}">UPI</button><button type="button" role="radio" data-m="cash" aria-checked="${st.mode === 'cash'}">Cash</button></div></div><div class="chips sm" id="pQ"></div>
    ${pend ? `<label class="l" for="pN">${tr('Aapke liye naam')} <small>${tr('client ko nahi dikhega')}</small></label><input class="in" id="pN" maxlength="40" autocomplete="off" value="${esc(c.an || c.name || '')}">` : ''}
    <p class="err" role="alert" id="pE"></p><button class="btn wide" type="button" id="pG">${pend ? tr('Approve karo') : more ? tr('Plan badhao') : tr('Plan do')}</button>${pend ? '<button class="lk red-t" type="button" data-rej>' + tr('Request reject karo') + '</button>' : ''}`, { dirty: () => !!st.days || !!$('pA').value });
  const m = s.m, days = () => st.days || (/^\d{1,4}$/.test($('pO').value.trim()) && +$('pO').value > 0 && +$('pO').value <= 3650 ? +$('pO').value : null), e = t => { $('pE').textContent = t; };
  const paint = () => { const v = days(), p = v && S.planEnd(c, v); m.querySelectorAll('[data-d]').forEach(b => b.setAttribute('aria-pressed', String(st.days) === b.dataset.d)); $('pU').innerHTML = !v ? '&nbsp;' : v === 'unl' ? tr('Koi aakhri tareekh nahi') : tr('{0} tak chalega', `<b>${dt(p.until)}</b>`);
    const Q = [...new Set([L && +L.amount, $('pP').checked && PRICE[v]].filter(Boolean))]; $('pQ').innerHTML = Q.map(x => `<button type="button" data-q="${x}">${rs(x)}${L && x === +L.amount ? ' <small>' + tr('pichhli baar') + '</small>' : ''}</button>`).join(''); e(''); };
  paint();
  m.addEventListener('input', ev => { if (ev.target.id === 'pO') { st.days = null; paint(); } if (ev.target.id === 'pA') { const v = amtClean(ev.target.value); if (v !== ev.target.value) ev.target.value = v; e(''); } if (ev.target.id === 'pP') paint(); });
  m.addEventListener('click', async ev => {
    const b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.d) { st.days = b.dataset.d === 'unl' ? 'unl' : +b.dataset.d; $('pO').value = ''; return paint(); } if (b.dataset.m) { st.mode = b.dataset.m; m.querySelectorAll('[data-m]').forEach(x => x.setAttribute('aria-checked', x === b)); return; }
    if (b.dataset.q) { $('pA').value = b.dataset.q; return e(''); } if (b.hasAttribute('data-rej')) { s.sure = true; await s.close(); return stop(c, 'rejected'); }
    if (b.hasAttribute('data-resume')) return busy(b, async () => { try { await S.setStatus(c, 'active', 'resume'); await s.close(); toast(tr('App wapas chalu ho gayi')); draw(null); } catch (x) { e(why(x)); } });
    if (b.id !== 'pG') return; const v = days(), amt = +$('pA').value || 0; if (!v) return e(tr('Pehle din chuno.')); if (amt > 1000000) return e(tr('Amount check karo, bahut bada hai.'));
    busy(b, async () => { try { const pt = $('pP').checked; await S.givePlan(c, { days: v, pt: pt0 ? null : pt, name: pend ? $('pN').value : null, pay: amt ? { id: pid, amount: amt, mode: st.mode, date: ymdA(new Date()), note: v === 'unl' ? 'Unlimited plan' : v + ' din plan' } : null }); await s.close(); party(); toast(`${nameOf(c)}: ${v === 'unl' ? 'unlimited' : tr('{0} tak', dt(c.exp))}${amt ? ', ' + tr('{0} likh liye', rs(amt)) : ''}`); draw(null); } catch (x) { e(why(x)); } });
  });
}
/* the owner's own name for a client, and the mobile number */
export function whoSheet(c) {
  const s = sheet(`<h2>${tr('Naam aur number')}</h2><label class="l" for="wN">${tr('Aapke liye naam')} <small>${tr('client ko nahi dikhega')}</small></label><input class="in" id="wN" maxlength="40" autocomplete="off" value="${esc(c.an || c.name || '')}" placeholder="${tr('Jaise: Rahul (subah 7 baje)')}">
    <label class="l" for="wP">Mobile number</label><input class="in" id="wP" type="tel" inputmode="tel" autocomplete="off" maxlength="16" placeholder="98765 43210" value="${esc(fmtPh(c.phone || ''))}"><p class="hint">${tr('+91 apne aap lagega. Doosre desh ka number + ke saath likho.')}</p><p class="err" role="alert"></p><button class="btn wide" type="button" data-ok>${tr('Save karo')}</button>`,
    { dirty: () => $('wN').value !== (c.an || c.name || '') || $('wP').value !== fmtPh(c.phone || '') });
  const e = s.m.querySelector('.err'); s.m.oninput = () => { e.textContent = ''; };
  s.m.querySelector('[data-ok]').onclick = ev => { const v = $('wP').value.trim(), ph = v ? S.normPhone(v) : (c.phone ? null : ''); if (ph === null) { e.textContent = tr('Number sahi likho (10 digit, jaise 98765 43210).'); $('wP').focus(); return; }
    busy(ev.currentTarget, async () => { try { const ch = await S.saveWho(c, { name: $('wN').value, phone: ph }); s.sure = true; await s.close(); if (ch) toast(tr('Save ho gaya')); draw(null); } catch (x) { e.textContent = why(x); } }); };
}

/* ---------- details, payments of one client ---------- */
const WORD = { pay: 'Payment likha', payEdit: 'Payment badla', payDel: 'Payment hataya', approve: 'Approve kiya', extend: 'Plan badhaya', unlimited: 'Unlimited kiya', revoke: 'App band ki', reject: 'Request reject ki', renew: 'Naya plan diya', resume: 'App wapas chalu ki', phone: 'Number badla', delete: 'Client delete kiya', purge: 'Record hataya', name: 'Naam rakha', pt_on: 'PT chalu kiya', pt_off: 'PT band kiya' };
const logRow = (l, who) => `<div class="lg"><b>${tr(WORD[l.action] || '') || esc(l.action)}${who ? ` <span>${esc(who)}</span>` : ''}</b><small>${[l.days ? (l.days === 'unl' ? '' : tr('{0} din', l.days)) : '', l.until ? tr('{0} tak', dt(l.until)) : '', l.pt ? tr('PT ke saath') : '', l.amount ? rs(l.amount) : '', l.action === 'phone' && l.phone ? esc(fmtPh(l.phone)) : '', l.action === 'name' && l.to ? esc(l.to) : ''].filter(Boolean).join(' · ')}</small><time>${dtt(l.at)}</time></div>`;
const pages = {
  info(c, here) {
    page(`${head('Details')}<div class="cardx">${infoList(c)}<button class="btn alt wide" type="button" data-a="who">${ic('edit')}${tr('Naam ya number badlo')}</button></div><h2 class="sh">${tr('Kab kya hua')}</h2><div id="iL">${loading}</div>`, { who: () => whoSheet(c), again: () => draw(0) });
    S.loadLog().then(L => { if (!here()) return; const m = L.filter(l => l.uid === c.id); $('iL').innerHTML = m.length ? `<div class="box lgs">${m.map(l => logRow(l)).join('')}</div>` : '<p class="note">' + tr('Abhi kuch nahi.') + '</p>'; }).catch(x => { if (here()) $('iL').innerHTML = failed(x); });
  },
  pay(c) {
    const L = D.pay.filter(p => p.uid === c.id), tot = L.reduce((a, p) => a + (+p.amount || 0), 0);
    page(`${head(tr('Paise'))}<section class="mny"><p>${tr('{0} se ab tak', esc(nameOf(c)))}</p><b class="amtb" data-n="${tot}" data-f="rs">${rs(tot)}</b><p>${L.length ? `${L.length} ${L.length === 1 ? 'payment' : 'payments'}` : tr('Abhi koi payment nahi likha')}</p></section>
      ${group(c) !== 'deleted' ? `<button class="btn wide" type="button" data-a="add">${ic('plus', 2.4)}${tr('Payment likho')}</button>` : ''}${L.length ? `<div class="box" style="margin-top:14px">${L.map(p => payRow(p, false)).join('')}</div>` : ''}`, { add: () => paySheet(null, c), pay: i => paySheet(D.pay.find(p => p.id === i), c) });
  }
};

/* ================= Paise ================= */
let mon = null;
const pd = x => new Date(x + 'T00:00:00'), MODE = { upi: 'UPI', cash: 'Cash' }, mk = d => ymdA(d).slice(0, 7), payWho = p => { const c = S.byId(p.uid); return c ? nameOf(c) : p.name || 'Client'; };
const payRow = (p, who) => `<button class="row py" type="button" data-a="pay" data-i="${esc(p.id)}"><span class="day"><b>${pd(p.date).getDate()}</b><small>${pd(p.date).toLocaleDateString('en-IN', { month: 'short' })}</small></span><span class="sp"><b>${esc(who ? payWho(p) : planTxt(p.note) || 'Payment')}</b>${who && S.byId(p.uid) ? ownLine(S.byId(p.uid)) : ''}<small>${[MODE[p.mode] || 'UPI', who ? esc(planTxt(p.note)) : pd(p.date).getFullYear()].filter(Boolean).join(' · ')}</small></span><span class="side">${rs(p.amount)}</span></button>`;
function vMoney() {
  const t = new Date(), nowM = new Date(t.getFullYear(), t.getMonth(), 1); if (!mon || mon > nowM) mon = nowM;
  const sum = k => D.pay.filter(p => p.date.startsWith(k)).reduce((a, p) => a + (+p.amount || 0), 0), key = mk(mon), L = D.pay.filter(p => p.date.startsWith(key)), tot = sum(key), upi = L.filter(p => p.mode !== 'cash').reduce((a, p) => a + (+p.amount || 0), 0);
  /* six months that end with the present one, or with the chosen one if that is older */
  const last = (nowM.getFullYear() - mon.getFullYear()) * 12 + nowM.getMonth() - mon.getMonth() < 6 ? nowM : mon, M = Array.from({ length: 6 }, (_, i) => new Date(last.getFullYear(), last.getMonth() - 5 + i, 1)), mx = Math.max(1, ...M.map(m => sum(mk(m))));
  const all = D.pay.reduce((a, p) => a + (+p.amount || 0), 0);
  page(`<h1 class="big">${tr('Paise')}</h1>${D.payErr ? `<p class="note bad">${esc(D.payErr)}</p>` : ''}
    <section class="mny"><p>${mon.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</p><b class="amtb" data-n="${tot}" data-f="rs">${rs(tot)}</b><p>${L.length ? `UPI ${rs(upi)} · Cash ${rs(tot - upi)}` : key === mk(nowM) ? tr('Is mahine abhi koi payment nahi') : tr('Is mahine koi payment nahi tha')}</p>
      <div class="bars">${M.map(m => { const k = mk(m), v = sum(k); return `<button type="button" data-a="mon" data-i="${k}" aria-pressed="${k === key}" aria-label="${m.toLocaleDateString('en-IN', { month: 'long' })}: ${rs(v)}"><span><i class="grow" style="height:${v ? Math.max(6, v / mx * 100) : 0}%"></i></span><small>${m.toLocaleDateString('en-IN', { month: 'short' })}</small></button>`; }).join('')}</div>
      ${D.pay.length && pd(D.pay[D.pay.length - 1].date) < M[0] ? `<button class="lk" type="button" data-a="old">${tr('Aur purane mahine')}</button>` : ''}</section>
    <button class="btn wide" type="button" data-a="add">${ic('plus', 2.4)}${tr('Payment likho')}</button>
    ${L.length ? `<div class="box" style="margin-top:14px">${L.map(p => payRow(p, true)).join('')}</div>` : ''}${all ? `<p class="note c">${tr('Ab tak kul {0}, {1} payments.', rs(all), D.pay.length)}</p>` : ''}`,
    { mon: i => { mon = new Date(+i.slice(0, 4), +i.slice(5) - 1, 1); draw(null); }, old: () => { mon = new Date(M[0].getFullYear(), M[0].getMonth() - 1, 1); draw(null); }, add: () => paySheet(null, null), pay: i => paySheet(D.pay.find(p => p.id === i), null) });
}
export function paySheet(p, c0) {
  const edit = !!p, id = edit ? p.id : S.payId(), v0 = p || { amount: '', mode: 'upi', date: ymdA(new Date()), note: '' }; let who = c0 || (p && S.byId(p.uid)) || null, mode = v0.mode === 'cash' ? 'cash' : 'upi';
  if (edit && !who) who = { id: p.uid, name: p.name, email: '', note: {}, status: 'deleted' };
  const s = sheet(`<h2>${edit ? 'Payment' : tr('Payment likho')}</h2><div id="yW"></div><label class="amt big"><span>₹</span><input id="yA" type="text" inputmode="decimal" maxlength="10" placeholder="0" autocomplete="off" aria-label="Amount" value="${esc(v0.amount)}"></label><div class="chips sm" id="yQ"></div>
    <div class="seg full" role="radiogroup" aria-label="${tr('Kaise mile')}"><button type="button" role="radio" data-m="upi" aria-checked="${mode === 'upi'}">UPI</button><button type="button" role="radio" data-m="cash" aria-checked="${mode === 'cash'}">Cash</button></div>
    <div class="two g"><label><span class="l">${tr('Tareekh')}</span><input class="in" id="yD" type="date" max="${ymdA(new Date())}" value="${esc(v0.date)}"></label><label><span class="l">${tr('Note')}</span><input class="in" id="yN" maxlength="80" autocomplete="off" placeholder="${tr('90 din plan')}" value="${esc(v0.note || '')}"></label></div>
    <p class="err" role="alert"></p><button class="btn wide" type="button" data-ok>${tr('Save karo')}</button>${edit ? '<button class="lk red-t" type="button" data-del>' + tr('Ye payment hatao') + '</button>' : ''}`, { dirty: () => $('yA').value !== String(v0.amount) || $('yN').value !== (v0.note || '') || $('yD').value !== v0.date || mode !== (v0.mode === 'cash' ? 'cash' : 'upi') });
  const m = s.m, e = t => { m.querySelector('.err').textContent = t; };
  const paint = () => { const L = who && D.pay.find(x => x.uid === who.id && x.id !== id);
    $('yW').innerHTML = who ? `<div class="pick on">${face(who)}<span class="sp"><b>${esc(nameOf(who))}</b>${ownLine(who)}</span>${c0 || edit ? '' : '<button class="pill" type="button" data-chg>' + tr('Badlo') + '</button>'}</div>` : `<label class="find">${ic('search')}<input id="yS" type="search" placeholder="${tr('Kis client ne diye?')}" autocomplete="off" aria-label="${tr('Client dhoondo')}"></label><div id="yP"></div>`;
    $('yQ').innerHTML = !edit && who ? [...new Set([L && +L.amount, ...(isPT(who) ? Object.values(PRICE) : [])].filter(Boolean))].map(x => `<button type="button" data-q="${x}">${rs(x)}</button>`).join('') : ''; if (!who) list(''); };
  const list = q => { const L = D.cl.filter(x => x.status !== 'deleted' && x.status !== 'pending' && S.finds(x, q)).sort((a, b) => (group(a) === 'active' ? 0 : 1) - (group(b) === 'active' ? 0 : 1) || nameOf(a).localeCompare(nameOf(b))).slice(0, 6);
    $('yP').innerHTML = L.map(x => `<button type="button" class="pick" data-p="${esc(x.id)}">${face(x)}<span class="sp"><b>${esc(nameOf(x))}</b>${ownLine(x)}</span></button>`).join('') || '<p class="note">' + tr('Koi client nahi mila.') + '</p>'; };
  paint(); m.addEventListener('input', ev => { if (ev.target.id === 'yS') return list(ev.target.value); if (ev.target.id === 'yA') { const v = amtClean(ev.target.value); if (v !== ev.target.value) ev.target.value = v; } e(''); });
  m.addEventListener('click', async ev => { const b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.p) { who = S.byId(b.dataset.p); paint(); $('yA').focus(); return; } if (b.hasAttribute('data-chg')) { who = null; paint(); return $('yS').focus(); } if (b.dataset.q) { $('yA').value = b.dataset.q; return e(''); }
    if (b.dataset.m) { mode = b.dataset.m; m.querySelectorAll('[data-m]').forEach(x => x.setAttribute('aria-checked', x === b)); return; }
    if (b.hasAttribute('data-del')) { if (await sure(`${tr('{0} ka payment hatana hai?', rs(p.amount))}`, `${tr('{0}, {1}. Ye wapas nahi aayega.', payWho(p), pd(p.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'long' }))}`, tr('Haan, hatao'))) busy(b, async () => { try { await S.delPay(p); s.sure = true; await s.close(); toast(tr('Payment hata diya')); draw(null); } catch (x) { e(why(x)); } }); return; }
    if (!b.hasAttribute('data-ok')) return; const amount = +$('yA').value, date = $('yD').value;
    if (!who) return e(tr('Pehle client chuno.')); if (!(amount >= 1)) return e(tr('Amount likho.')); if (amount > 1000000) return e(tr('Amount check karo, bahut bada hai.')); if (!/^\d{4}-\d\d-\d\d$/.test(date)) return e(tr('Tareekh chuno.')); if (date > ymdA(new Date())) return e(tr('Aage ki tareekh nahi chalegi.'));
    busy(b, async () => { try { await S.savePay(id, who, { amount, mode, date, note: $('yN').value.replace(/\s+/g, ' ').trim() }, edit); s.sure = true; await s.close(); toast(`${tr('{0}: {1} likh liye', nameOf(who), rs(amount))}`); draw(null); } catch (x) { e(why(x)); } }); });
}

/* ================= Settings ================= */
function vSettings() {
  const stand = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  page(`${head(tr('Settings'))}<p class="l">Language</p>${langSw('seg full')}<p class="l">Theme</p>${themeSw('seg full')}
    <h2 class="sh">${tr('Clients ko dikhta hai')}</h2><div class="box">${row('wa', 'WhatsApp number', '+' + esc(D.wa), 'wa')}${row('pic', tr('Aapki photo'), D.pic ? tr('Coach card par dikh rahi hai') : tr('Abhi nahi lagayi'), 'pic', { img: D.pic ? `<img src="${esc(D.pic)}" alt="">` : '' })}${row('link', tr('Client app ka link bhejo'), esc(APP.replace(/^https:\/\/|\/$/g, '')), 'invite')}</div>
    <h2 class="sh">App</h2><div class="box">${row('lift', tr('Exercise list'), tr('Nayi jodo, naam badlo, hatao'), 'ex')}${row('list', tr('Kab kya kiya'), tr('Saare badlav ka record'), 'rec')}${row('re', tr('Naya data lao'), D.at ? 'Last: ' + dtt(D.at) : '', 're', { plain: true })}${stand ? '' : row('down', tr('Phone par install karo'), tr('Apne icon ke saath khulegi'), 'inst', { plain: true })}${row('out', 'Logout', `<span class="brk">${esc((D.user && D.user.email) || '')}</span>`, 'out', { plain: true, cls: 'red' })}</div>`,
    { wa: waSheet, pic: picSheet, invite, ex: () => go({ p: 'ex' }), rec: () => go({ p: 'rec' }), re: (i, b) => busy(b, () => refresh(true)), inst: install, out: async () => { if (await sure(tr('Logout karna hai?'), tr('Client app par iska koi asar nahi padega.'), tr('Haan, logout'))) { await tab('today'); S.logout(); } } });
}
function waSheet() {
  const s = sheet(`<h2>WhatsApp number</h2><p class="mute">${tr('Client app ke WhatsApp button isi number par message bhejte hain.')}</p><label class="l" for="aN">Number</label><input class="in" id="aN" type="tel" inputmode="tel" maxlength="20" value="+${esc(D.wa)}"><p class="err" role="alert"></p><button class="btn wide" type="button" data-ok>${tr('Save karo')}</button>`, { dirty: () => $('aN').value !== '+' + D.wa });
  const e = s.m.querySelector('.err'); s.m.oninput = () => { e.textContent = ''; };
  s.m.querySelector('[data-ok]').onclick = ev => { const n = S.normPhone($('aN').value); if (!n) { e.textContent = tr('Number sahi likho (10 digit, jaise 98765 43210).'); return; } busy(ev.currentTarget, async () => { try { await S.saveConfig({ wa: n.replace('+', '') }); await s.close(); toast(tr('Number save ho gaya')); draw(null); } catch (x) { e.textContent = why(x); } }); };
}
function picSheet() {
  let pic = D.pic; const s = sheet(`<h2>${tr('Aapki photo')}</h2><p class="mute">${tr('Clients ko coach card aur welcome message me dikhegi. Chehra beech me rakho.')}</p><div class="pv">${pic ? `<img src="${esc(pic)}" alt="${tr('Aapki photo')}">` : ic('user', 1.6)}</div><label class="btn alt wide">${ic('pic')}${tr('Photo chuno')}<input type="file" accept="image/*" hidden></label><p class="err" role="alert"></p><button class="btn wide" type="button" data-ok disabled>${tr('Save karo')}</button>${D.pic ? '<button class="lk red-t" type="button" data-del>' + tr('Photo hatao') + '</button>' : ''}`, { dirty: () => pic !== D.pic });
  const m = s.m, ok = m.querySelector('[data-ok]'), e = t => { m.querySelector('.err').textContent = t; };
  m.querySelector('input').onchange = async ev => { const f = ev.target.files[0]; e(''); if (!f) return; if (!/^image\//.test(f.type)) return e(tr('Sirf photo chuno (JPG ya PNG).')); try { pic = await K.picFrom(f); m.querySelector('.pv').innerHTML = `<img src="${esc(pic)}" alt="${tr('Aapki photo')}">`; ok.disabled = pic === D.pic; } catch (x) { e(tr('Ye photo khul nahi payi. Doosri chuno.')); } };
  const put = (b, v) => busy(b, async () => { try { await S.saveConfig({ coachPic: v, coachPicAt: now() }); await s.close(); toast(v ? tr('Photo lag gayi') : tr('Photo hata di')); draw(null); } catch (x) { e(why(x)); } });
  ok.onclick = () => put(ok, pic); const d = m.querySelector('[data-del]'); if (d) d.onclick = () => { pic = D.pic; put(d, ''); };
}
function vRec(here) {
  page(`${head(tr('Kab kya kiya'))}<div id="rL">${loading}</div>`, {});
  Promise.all([S.loadLog(), S.loadCatLog()]).then(([a, b]) => { if (!here()) return; const EX = { add: tr('Exercise jodi'), edit: tr('Exercise badli'), delete: tr('Exercise hatayi'), restore: tr('Exercise wapas layi') };
    const L = [...a.map(l => ({ at: l.at, h: logRow(l, S.byId(l.uid) ? nameOf(S.byId(l.uid)) : l.name || l.email || '') })), ...b.map(l => ({ at: l.at, h: `<div class="lg"><b>${EX[l.action] || esc(l.action)} <span>${esc(l.name)}</span></b><small>${l.before && l.before.name && l.before.name !== l.name ? tr('pehle: {0}', esc(l.before.name)) : esc(l.muscle || '')}</small><time>${dtt(l.at)}</time></div>` }))].sort((x, y) => (y.at || 0) - (x.at || 0)).slice(0, 300);
    let day = ''; $('rL').innerHTML = L.length ? L.map(x => { const d = dt(x.at), h = d !== day ? `${day ? '</div>' : ''}<h2 class="sh">${d}</h2><div class="box lgs">` : ''; day = d; return h + x.h; }).join('') + '</div>' : empty('list', tr('Abhi kuch nahi'), tr('Approve, plan, payment, sab yahan likha jayega.')); }).catch(x => { if (here()) $('rL').innerHTML = failed(x); });
}

/* ---------- exercise list ---------- */
let eq = '', em = 'All';
const hasPhoto = r => window.exPhoto && window.exPhoto({ name: r.imgName || r.name, muscle: r.muscle, id: r.id });
export const thumb = r => { const p = r && hasPhoto(r); return `<span class="th">${p ? `<img src="${APP + p}" alt="" loading="lazy">` : r && window.exImg ? window.exImg({ id: r.id, name: r.name, muscle: r.muscle }) : ic('lift')}</span>`; };
export const muscles = () => ['All', 'Running', ...K.LIBS.MUSCLES.filter(x => x !== 'Running')];
export const mChips = (cur, a) => `<div class="chips scroll">${muscles().map(x => `<button type="button" ${a === 'data-m' ? 'data-m' : `data-a="${a}" data-i`}="${esc(x)}" aria-pressed="${x === cur}">${x === 'All' ? tr('Sab') : esc(x)}</button>`).join('')}</div>`;
export const exFind = (q, m, gone) => { const ws = q.toLowerCase().split(/\s+/).filter(Boolean); return K.rows().filter(r => (gone || r.status !== 'deleted') && (m === 'All' || K.partsOf(r).includes(m)) && ws.every(w => (r.name + ' ' + r.equip).toLowerCase().includes(w))).sort((x, y) => (y.status === 'added') - (x.status === 'added') || x.name.localeCompare(y.name)); };
function vEx(here) {
  if (!K.LIBS.raw.length) { page(head('Exercises') + loading, {}); S.library().then(() => here() && draw(0)).catch(x => here() && page(head('Exercises') + failed(x), {})); return; }
  const list = () => { const L = exFind(eq, em, true), on = L.filter(r => r.status !== 'deleted'), off = L.filter(r => r.status === 'deleted'); const it = r => `<button class="row ex${r.status === 'deleted' ? ' off' : ''}" type="button" data-a="ed" data-i="${esc(r.id)}">${thumb(r)}<span class="sp"><b>${esc(r.name)}</b><small>${esc(K.partsOf(r).join(', '))} · ${esc(r.equip)}${r.status === 'added' ? tr(' · aapne jodi') : r.status === 'edited' ? tr(' · badli hui') : ''}</small></span></button>`;
    return (on.length ? `<div class="box">${on.slice(0, 150).map(it).join('')}</div>${on.length > 150 ? `<p class="note c">${tr('{0} aur hain. Naam likh kar dhoondo.', on.length - 150)}</p>` : ''}` : empty('search', tr('Koi exercise nahi mili'), tr('Neeche se nayi jodo.'))) + (off.length ? `<h2 class="sh">${tr('Hatayi hui')}<span>${off.length}</span></h2><div class="box">${off.map(it).join('')}</div>` : ''); };
  page(`${head('Exercises', `<button class="rb" type="button" data-a="new" aria-label="${tr('Nayi exercise')}">${ic('plus', 2.4)}</button>`)}<label class="find">${ic('search')}<input id="eq" type="search" placeholder="${tr('Exercise dhoondo')}" value="${esc(eq)}" autocomplete="off"></label>${mChips(em, 'mus')}<div id="eL">${list()}</div>`,
    { mus: x => { em = x; draw(null); }, new: () => exSheet(null), ed: i => { const r = K.rows().find(x => x.id === i); if (r) r.status === 'deleted' ? exBack(r) : exSheet(r); } }, e => { if (e.target.id === 'eq') { eq = e.target.value; $('eL').innerHTML = list(); } });
}
async function exBack(r) { if (await sure(`${tr('{0} wapas laani hai?', r.name)}`, tr('Ye phir se client app ki list me dikhegi.'), tr('Haan, wapas lao'), false)) { try { await S.showEx(r); toast(`${tr('{0} wapas aa gayi', r.name)}`); draw(null); } catch (x) { toast(why(x), true); } } }
function exSheet(r) {
  const v = r || { name: '', muscle: em === 'All' ? 'Chest' : em, equip: 'Barbell', k: 'wr', steps: [] }, st = (v.steps || []).join('\n'), opt = (L, x) => L.map(o => `<option${o === x ? ' selected' : ''}>${esc(o)}</option>`).join('');
  const s = sheet(`<h2>${r ? tr('Exercise badlo') : tr('Nayi exercise')}</h2>${r && r.orig && r.orig.name !== r.name ? `<p class="mute">${tr('Asli naam: {0}', esc(r.orig.name))}</p>` : ''}<label class="l" for="fN">${tr('Naam')}</label><input class="in" id="fN" maxlength="60" value="${esc(v.name)}" autocomplete="off" placeholder="${tr('Jaise: Incline Cable Fly')}">
    <div class="two g"><label><span class="l">Body part</span><select class="in" id="fM">${opt(K.LIBS.MUSCLES, v.muscle)}</select></label><label><span class="l">Equipment</span><select class="in" id="fE">${opt([...new Set([...K.LIBS.EQUIP, v.equip])], v.equip)}</select></label></div>
    <label class="l" for="fK">${tr('Set me kya likhte hain')}</label><select class="in" id="fK">${K.TYPES.map(([k, t]) => `<option value="${k}"${k === v.k ? ' selected' : ''}>${tr(t)}</option>`).join('')}</select>
    <label class="l" for="fS">${tr('Kaise karein')} <small>${tr('har line me ek step')}</small></label><textarea class="in" id="fS" rows="4" placeholder="${tr('Khaali chhodo to app ke apne steps dikhenge')}">${esc(st)}</textarea><p class="err" role="alert"></p><button class="btn wide" type="button" data-ok>${tr('Save karo')}</button>${r ? '<button class="lk red-t" type="button" data-del>' + tr('List se hatao') + '</button>' : ''}`,
    { dirty: () => $('fN').value !== v.name || $('fS').value !== st });
  const m = s.m, e = t => { m.querySelector('.err').textContent = t; }; m.oninput = () => e(''); if (!r) $('fN').focus();
  m.addEventListener('click', async ev => { const b = ev.target.closest('button'); if (!b) return;
    if (b.hasAttribute('data-del')) { if (await sure(`${tr('{0} hatani hai?', r.name)}`, tr('Nayi list me nahi dikhegi. Purane workouts me naam ke saath rahegi.'), tr('Haan, hatao'))) busy(b, async () => { try { await S.hideEx(r); s.sure = true; await s.close(); toast(`${tr('{0} hata di', r.name)}`); draw(null); } catch (x) { e(why(x)); } }); return; }
    if (!b.hasAttribute('data-ok')) return; const o = { name: $('fN').value.trim().replace(/\s+/g, ' '), muscle: $('fM').value, equip: $('fE').value, k: $('fK').value, steps: $('fS').value.split('\n').map(x => x.trim()).filter(Boolean).slice(0, 10).map(x => x.slice(0, 200)) };
    if (o.name.length < 2) return e(tr('Naam likho (kam se kam 2 akshar).')); if (K.rows().some(x => x.status !== 'deleted' && x.name.toLowerCase() === o.name.toLowerCase() && (!r || x.id !== r.id))) return e(tr('Is naam ki exercise pehle se hai.'));
    busy(b, async () => { try { await S.saveEx(r, o); s.sure = true; await s.close(); toast(r ? tr('Save ho gaya') : `${tr('{0} jud gayi', o.name)}`); draw(null); } catch (x) { e(why(x)); } }); });
}

/* ================= start, refresh, install ================= */
let ready = false, loadingAll = null;
export function refresh(loud) {
  if (loadingAll) return loadingAll; $('rf').classList.add('turn');
  loadingAll = (async () => { try { if (loud) { S.drop(); D.log = D.catLog = null; } await S.loadAll(); coachErr = ''; if (!sheetOpen() && !typing()) draw(null); if (loud) toast(tr('Naya data aa gaya')); $('off').hidden = true; }
    catch (x) { $('off').hidden = false; if (loud) toast(why(x), true); } finally { loadingAll = null; $('rf').classList.remove('turn'); } })();
  return loadingAll;
}
const typing = () => /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '') || ['train', 'diet', 'ai', 'week', 'dir'].includes(R.s);
$('rf').onclick = () => refresh(true); $('gr').onclick = () => go({ p: 'settings' });
$('tabs').onclick = e => { const b = e.target.closest('[data-t]'); if (b) tab(b.dataset.t); };
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && ready && now() - D.at > 60000) refresh(false); });
addEventListener('online', () => ready && refresh(false)); addEventListener('offline', () => { $('off').hidden = false; });
let inst = null; addEventListener('beforeinstallprompt', e => { e.preventDefault(); inst = e; }); addEventListener('appinstalled', () => { inst = null; toast(tr('Admin app install ho gayi')); });
async function install() { if (inst) { const p = inst; inst = null; p.prompt(); try { await p.userChoice; } catch (x) { } return; } const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  sheet(`<h2>${tr('Phone par install karo')}</h2><ol class="steps">${(ios ? [tr('Ye page {0} me kholo.', '<b>Safari</b>'), tr('Neeche {0} dabao.', '<b>Share</b>'), tr('{0} chuno.', '<b>Add to Home Screen</b>')] : [tr('Ye page {0} me kholo.', '<b>Chrome</b>'), tr('Upar {0} dabao.', '<b>⋮</b>'), tr('{0} ya {1} chuno.', '<b>Install app</b>', '<b>Add to Home screen</b>')]).map(x => `<li>${x}</li>`).join('')}</ol><button class="btn wide" type="button" data-x>${tr('Theek hai')}</button>`); }

/* ---------- language and theme: on the login page (top left / right, like the client app) and in Settings ---------- */
const langSw = cls => `<div class="${cls}" role="radiogroup" aria-label="Language">${[['en', 'English'], ['hi', 'Hinglish']].map(([k, n]) => `<button type="button" role="radio" data-a="lg" data-i="${k}" aria-checked="${LANG === k}">${n}</button>`).join('')}</div>`;
const themeSw = cls => `<div class="${cls}" role="radiogroup" aria-label="Theme">${[['system', 'auto', 'Auto'], ['dark', 'moon', 'Dark'], ['light', 'sun', 'Light']].map(([k, i, n]) => `<button type="button" role="radio" data-a="th" data-i="${k}" aria-checked="${(window.THEMEP || 'system') === k}">${ic(i)}<span>${n}</span></button>`).join('')}</div>`;
let gateNow = null;
const redraw = () => ready ? draw(null) : gateNow && gateNow();
COMMON.th = k => window.setTheme(k, redraw);
COMMON.lg = k => { if (k === LANG) return; const f = () => { setLang(k); shell(); redraw(); }; if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(f).ready.catch(() => { }); else f(); };
/* the words that stand in index.html */
function shell() {
  const put = (s, v) => { const e = document.querySelector(s); if (e) e.textContent = v; }, name = (s, v) => { const e = document.querySelector(s); if (e) e.setAttribute('aria-label', v); };
  put('#ver b', tr('Naya version aaya hai')); put('#ver button', tr('Update karo'));
  put('#tabs [data-t=today] span', tr('Aaj')); put('#tabs [data-t=clients] span', tr('Clients')); put('#tabs [data-t=money] span', tr('Paise')); put('#off', tr('Internet nahi hai. Purana data dikh raha hai.')); name('#rf', tr('Naya data lao')); name('#gr', tr('Settings'));
}
shell();
const GOOGLE = '<svg class="g" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';
/* the login page; other = an account that is not the admin */
function gate(other) {
  ready = false; gateNow = () => gate(other); document.body.classList.add('out'); $('tabs').hidden = true; $('top').hidden = true; bar('');
  page(`<div class="login"><div class="lart" aria-hidden="true"></div>${langSw('lsw at-l')}${themeSw('lsw at-r')}<div class="lin"><div class="lbr"><i class="mark">${ic('lift', 2.4)}</i><span class="brand">ARC <b>LOG</b><em>Admin</em></span></div>
      ${other != null ? `<p class="lmsg"><b class="brk">${esc(other)}</b><span>${tr('Ye admin account nahi hai.')}</span></p><button class="btn alt wide" type="button" data-a="other">${tr('Doosre account se login karo')}</button>` : `<button class="btn gbtn wide" type="button" data-a="in">${GOOGLE}<span>${tr('Google se continue karo')}</span></button><p class="lfine">${tr('Sirf admin account se khulega')}</p>`}</div></div>`,
    { in: (i, b) => busy(b, () => S.login().catch(x => { if (!/popup-closed|cancelled/.test(x && x.code || '')) toast(x && /network/.test(x.code || '') ? tr('Internet nahi mila') : tr('Login nahi hua. Dobara try karo.'), true); })), other: () => S.logout() });
}
const wait = () => { document.body.classList.remove('out'); page(loading, {}); };
S.onUser(async u => {
  const bt = $('boot'); if (bt) { bt.classList.add('gone'); setTimeout(() => bt.remove(), 400); }
  if (!u) return gate(); document.body.classList.remove('out');
  const had = S.fromPhone(); if (had) { ready = true; start(draw); } else wait();
  try { if (!await S.isAdmin()) { S.forget(); return gate(u.email || ''); } await S.loadAll(); }
  catch (x) { $('off').hidden = false; if (!had) page(failed(x), { again: () => location.reload() }); return; }
  $('off').hidden = true; if (!ready) { ready = true; start(draw); } else if (!sheetOpen() && !typing()) draw(null);
  S.library().catch(() => { });
});
/* a newer version online: offer it when the app comes back to the screen */
const V = +(new URL(import.meta.url).searchParams.get('v') || 0); let vT = 0;
async function verCheck() { if (now() - vT < 60000 || $('ver')) return; vT = now(); try { const t = await (await fetch(location.origin + location.pathname + '?x=' + now(), { cache: 'no-store' })).text(), v = +((/admin\.js\?v=(\d+)/.exec(t) || [])[1] || 0);
  if (v > V) {
    /* login page: nothing to lose, so take the new version at once (one time only; not while the Google window is open) */
    if (gateNow && !ready) { if (document.querySelector('.gbtn.busy')) { vT = 0; return; } let was = null; try { was = sessionStorage.getItem('arcadm_up'); sessionStorage.setItem('arcadm_up', v); } catch (e) { was = String(v); } if (was !== String(v)) return location.reload(); }
    const b = document.createElement('div'); b.id = 'ver'; b.className = 'ver'; b.setAttribute('role', 'status'); b.innerHTML = '<span><b>' + tr('Naya version aaya hai') + '</b></span><button class="btn" type="button">' + tr('Update karo') + '</button>'; b.querySelector('button').onclick = () => location.reload(); document.body.append(b); } } catch (e) { } }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') verCheck(); }); setTimeout(verCheck, 15000);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('/arc-log-test/admin/sw.js').catch(() => { });
