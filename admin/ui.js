/* Arc Admin: the frame around the pages. Icons, routes and the back button, sheets, toasts, motion. No client data here.

   Routes: one object per page, e.g. { p: 'client', id, s: 'week', w }. It lives in history.state as { r: route, n: depth, m: open sheets },
   so the phone's back button always goes exactly one step back: sheet → page → tab → "Aaj" → out. Nothing else touches the history. */
import { tr } from './lang.js?v=29968369';
export const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- icons (one line weight) ---------- */
const P = {
  today: '<path d="M4 6.5l1.8 1.8L9 5M4 13.5l1.8 1.8L9 12M4 20l1.8 0"/><path d="M12.5 7H20M12.5 14H20M12.5 20H20"/>', people: '<circle cx="9" cy="8" r="3.6"/><path d="M2.6 20c.8-3.7 3.4-5.6 6.4-5.6s5.6 1.9 6.4 5.6"/><path d="M16 4.6a3.6 3.6 0 0 1 0 6.9M18 14.8c1.8.7 3 2.4 3.4 5.2"/>',
  money: '<path d="M7 4h11M7 9h11M7 4c6 0 6 9 0 9h-1l8 7"/>', gear: '<circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.9 2.9l-.1-.1a1.7 1.7 0 0 0-2.9 1.2V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.9-2.9l.1-.1a1.7 1.7 0 0 0-1.2-2.9H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.9-2.9l.1.1a1.7 1.7 0 0 0 2.9-1.2V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.9 2.9l-.1.1a1.7 1.7 0 0 0 1.2 2.9h.1a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.6 1z"/>',
  back: '<path d="M15 5l-7 7 7 7"/>', next: '<path d="M9 5l7 7-7 7"/>', search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.6-3.6"/>', plus: '<path d="M12 5v14M5 12h14"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', ok: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', dots: '<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>',
  edit: '<path d="M4 20h4L18.5 9.5a2.1 2.1 0 0 0-4-4L4 16v4z"/>', call: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>', cal: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>', lift: '<path d="M6 8v8M18 8v8M3 10v4M21 10v4M6 12h12"/>',
  food: '<path d="M7 3v7a3 3 0 0 0 6 0V3M10 13v8M10 3v5"/><path d="M18 21v-7h-2V8c0-3 1-5 2.5-5v18"/>', body: '<path d="M4 17l5-6 4 4 7-9"/><path d="M15 6h5v5"/>', form: '<rect x="5" y="4" width="14" height="17" rx="3"/><path d="M9 3h6v3H9zM9 11h6M9 15h4"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4.2 4.5-6.2 8-6.2s6.5 2 8 6.2"/>', chat: '<path d="M4 5h16v11H9l-5 4z"/>', star: '<path d="M12 4l2.4 5 5.6.8-4 3.9.9 5.5L12 16.6 7.1 19.2l.9-5.5-4-3.9 5.6-.8z"/>',
  ai: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 16l.7 1.8 1.8.7-1.8.7L19 21l-.7-1.8-1.8-.7 1.8-.7z"/>', copy: '<rect x="8" y="8" width="12" height="12" rx="3"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>', clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>', lock: '<rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', bin: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>', undo: '<path d="M4 9h10a5 5 0 0 1 0 10H9"/><path d="M8 5L4 9l4 4"/>',
  out: '<path d="M10 5H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h4M15 8l4 4-4 4M19 12H9"/>', down: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>', pic: '<rect x="3.5" y="5" width="17" height="14" rx="3"/><circle cx="9" cy="10" r="1.7"/><path d="M5 18l5-5 3 3 3-3 4 4"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4"/>', moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>', auto: '<rect x="3.5" y="5" width="17" height="11" rx="2"/><path d="M9 20h6"/>', list: '<path d="M4 6h16M4 12h10M4 18h7"/>', up: '<path d="M12 19V5M6 11l6-6 6 6"/>', dn: '<path d="M12 5v14M6 13l6 6 6-6"/>', send: '<path d="M4 12l16-8-6 16-3-7z"/>', re: '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>', warn: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17v.1"/>', link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>', book: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11"/>'
};
export const ic = (k, w = 2) => k === 'wa' ? '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2c-1.5 0-3-.4-4.2-1.2l-.3-.2-3 .8.800-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.100l-.8 1c-.1.200-.3.200-.5.100a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.200-.4.700-1.2.100-.1 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.300c-.2.300-.9.900-.9 2.2s1 2.5 1.1 2.7c.1.2 1.9 2.9 4.6 4 1.7.700 2.4.800 3.2.600.5-.1 1.5-.6 1.7-1.2.200-.6.200-1.1.100-1.2l-.5-.3z"/></svg>'
  : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[k] || ''}</svg>`;

/* ---------- routes and the back button ---------- */
export let R = { p: 'today' };
let depth = 0, waitPop = null, drawPage = () => { }, scrolls = {};
const sheets = [];
const put = (how, r, m) => { try { history[how === 'push' ? 'pushState' : 'replaceState']({ r, n: depth, m: m || 0 }, ''); } catch (e) { } };
export function start(draw) {
  drawPage = draw; const st = history.state; depth = st && st.n || 0; R = st && st.r && st.r.p ? st.r : { p: 'today' };
  if (st && st.m) { depth = Math.max(0, depth); }   /* a reload with a sheet open: the page behind it is shown */
  put('replace', R, 0); drawPage(0);
}
/* go back until n steps are left; resolves when the browser is there */
const popTo = n => depth <= n ? Promise.resolve() : new Promise(res => { const t = setTimeout(done, 700); function done() { clearTimeout(t); waitPop = null; res(); } waitPop = done; history.go(n - depth); });
/* when a page was opened last: a quick second tap must not press something on the new page */
export const moved = { t: 0 };
export async function go(r) { await closeAll(); if (JSON.stringify(r) === JSON.stringify(R)) return; moved.t = performance.now(); scrolls[depth] = scrollY; depth++; R = r; put('push', r); drawPage(1); scrollTo(0, 0); }
/* same page, other content (next week, other day): no new step for the back button */
export function swap(r, dir = 0) { R = r; put('replace', r); drawPage(dir); }
/* only remember it (a day opened on its page): the page draws itself */
export const mark = r => { R = r; put('replace', r); };
/* n steps back and then this page there: a guided flow goes to an earlier step, or its steps become one page */
export async function rewind(n, r, dir = 0) { await closeAll(); moved.t = performance.now(); await popTo(Math.max(0, depth - n)); swap(r, dir); scrollTo(0, 0); }
export async function tab(p) { await closeAll(); moved.t = performance.now(); if (p === 'today') { await popTo(0); R = { p }; put('replace', R); } else if (depth === 0) { depth = 1; R = { p }; put('push', R); } else { await popTo(1); R = { p }; put('replace', R); } scrolls = {}; drawPage(0); scrollTo(0, 0); }
let backT = 0;   /* two quick taps on the arrow = one step */
export const back = () => { if (performance.now() - backT < 400) return; backT = performance.now(); if (depth > 0) history.back(); else if (R.p !== 'today') tab('today'); };
/* after deleting the thing a page is about: leave it */
export async function leave(n = 1) { await closeAll(); await popTo(Math.max(0, depth - n)); R = (history.state && history.state.r) || { p: 'today' }; drawPage(-1); }
addEventListener('popstate', e => {
  moved.t = performance.now();
  const st = e.state || {}, n = st.n || 0;
  if (waitPop) { depth = n; const f = waitPop; f(); return; }
  if (sheets.length && (st.m || 0) < sheets.length) {
    const s = sheets[sheets.length - 1];
    if (s.dirty && s.dirty() && !s.sure) { depth = n + 1; put('push', R, sheets.length); s.ask(); return; }   /* something typed and not saved: ask first */
    depth = n; s.gone(); return;
  }
  /* "forward" to a sheet that was closed: it is not there any more, stay on its page */
  if ((st.m || 0) > sheets.length) { depth = n; popTo(n - (st.m - sheets.length)).then(() => { if (st.r && JSON.stringify(st.r) !== JSON.stringify(R)) { R = st.r; drawPage(1); } }); return; }
  depth = n; R = st.r && st.r.p ? st.r : { p: 'today' }; drawPage(-1); const y = scrolls[depth] || 0; scrollTo(0, y); requestAnimationFrame(() => scrollTo(0, y));
});

/* ---------- sheets ---------- */
/* sheet(html, { dirty }) → { m, close }. close() is a promise: the history step is gone when it resolves. dirty() = "has unsaved input" */
export function sheet(html, o = {}) {
  const m = document.createElement('div'), before = document.activeElement; m.className = 'modal' + (o.cls ? ' ' + o.cls : '');
  m.innerHTML = `<div class="sheet" role="dialog" aria-modal="true"><button class="sh-x" type="button" data-x aria-label="${tr('Band karo')}">${ic('x')}</button>${html}<div class="sh-ask" hidden role="alertdialog" aria-label="${tr('Save nahi hua')}"><b>${tr('Save nahi hua')}</b><span>${tr('Jo likha hai wo chala jayega.')}</span><div class="two"><button class="btn alt" type="button" data-stay>${tr('Wapas jao')}</button><button class="btn red" type="button" data-leave>${tr('Chhod do')}</button></div></div></div>`;
  const h = m.querySelector('h2'); if (h) { h.id = 'shT' + Date.now(); m.firstChild.setAttribute('aria-labelledby', h.id); }
  const s = { m, dirty: o.dirty, sure: false, ask() { const a = m.querySelector('.sh-ask'); a.hidden = false; a.querySelector('[data-stay]').focus(); },
    gone() { const i = sheets.indexOf(s); if (i >= 0) sheets.splice(i, 1); m.classList.add('out'); m.inert = true; setTimeout(() => m.remove(), still() ? 0 : 240); lock(); if (o.onClose) o.onClose(); if (before && before.isConnected) before.focus({ preventScroll: true }); },
    /* a second tap while it is closing must not go back twice (that would leave the page, or the app) */
    close() { return s.going || (s.going = s.shut()); },
    async shut() { if (!sheets.includes(s)) return; s.sure = true; while (sheets[sheets.length - 1] !== s) { const t = sheets[sheets.length - 1]; t.sure = true; await popTo(depth - 1); t.gone(); } await popTo(depth - 1); s.gone(); } };
  sheets.push(s); depth++; put('push', R, sheets.length); document.body.append(m); lock();
  m.addEventListener('click', e => { if (e.target.closest('[data-stay]')) { m.querySelector('.sh-ask').hidden = true; return; } if (e.target.closest('[data-leave]')) { s.close(); return; }
    if (e.target === m || e.target.closest('[data-x]')) { if (s.dirty && s.dirty()) s.ask(); else s.close(); } });
  return s;
}
/* computer: Esc = the ✕ of the top sheet, Tab stays inside it */
addEventListener('keydown', e => { const s = sheets[sheets.length - 1]; if (!s) return; if (e.key === 'Escape') { e.preventDefault(); if (s.dirty && s.dirty() && !s.sure) s.ask(); else s.close(); }
  if (e.key === 'Tab') { const L = [...s.m.querySelectorAll('button,a[href],input,select,textarea')].filter(x => !x.disabled && x.offsetParent); if (!L.length) return; const a = L[0], z = L[L.length - 1], f = document.activeElement; if (!s.m.contains(f)) { e.preventDefault(); a.focus(); } else if (e.shiftKey && f === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && f === z) { e.preventDefault(); a.focus(); } } });
const lock = () => document.documentElement.classList.toggle('locked', sheets.length > 0);
async function closeAll() { while (sheets.length) await sheets[sheets.length - 1].close(); }
export const sheetOpen = () => sheets.length > 0;
/* yes / no question → true or false */
export function sure(title, text, yes, danger = true) {
  return new Promise(res => { let ans = false; const s = sheet(`<h2>${esc(title)}</h2><p class="mute">${esc(text)}</p><div class="two" style="margin-top:18px"><button class="btn alt" type="button" data-x>${tr('Nahi')}</button><button class="btn ${danger ? 'red' : ''}" type="button" data-yes>${esc(yes)}</button></div>`, { onClose: () => setTimeout(() => res(ans), 0) });
    s.m.querySelector('[data-yes]').onclick = () => { ans = true; s.close(); }; });
}
/* a short list of actions (the ⋮ button): [[icon, text, fn, danger]] */
export function menu(title, L) {
  const s = sheet(`<h2>${esc(title)}</h2><div class="mn">${L.map(([i, t, , d], k) => `<button type="button" data-k="${k}" class="${d ? 'red-t' : ''}"><i>${ic(i)}</i><span>${esc(t)}</span></button>`).join('')}</div>`);
  s.m.addEventListener('click', async e => { const b = e.target.closest('[data-k]'); if (!b) return; await s.close(); L[+b.dataset.k][2](); });
}
export function toast(t, bad) {
  document.querySelectorAll('.toast').forEach(x => x.remove()); const d = document.createElement('div'); d.className = 'toast' + (bad ? ' bad' : ''); d.setAttribute('role', bad ? 'alert' : 'status'); d.innerHTML = `<i>${ic(bad ? 'warn' : 'ok', 2.6)}</i><span>${esc(t)}</span>`;
  document.body.append(d); setTimeout(() => { d.classList.add('out'); setTimeout(() => d.remove(), 260); }, bad ? 4600 : 2800);
}
/* a button that works on something: cannot be tapped twice, shows that it is busy */
export async function busy(b, fn) {
  if (!b || b.disabled) return; b.disabled = true; b.classList.add('busy');
  try { return await fn(); } finally { if (b.isConnected) { b.disabled = false; b.classList.remove('busy'); } }
}

/* ---------- motion ---------- */
const rm = matchMedia('(prefers-reduced-motion: reduce)');
export const still = () => rm.matches || document.visibilityState !== 'visible' || !Element.prototype.animate;
const EASE = 'cubic-bezier(.22,1,.36,1)', POP = 'cubic-bezier(.3,1.6,.5,1)';
/* a new page: its blocks come in one after the other, from the side one is going to */
export function enter(root, dir) {
  if (still()) return; let n = 0; const h = root.querySelector('.hero'); if (h) try { h.animate([{ transform: 'scale(1.08)', transformOrigin: '76% 100%' }, { transform: 'none', transformOrigin: '76% 100%' }], { duration: 1500, easing: EASE, pseudoElement: '::before' }); } catch (e) { }   /* the picture settles */
  const x = dir > 0 ? 28 : dir < 0 ? -28 : 0;
  for (const el of root.children) { if (n > 24) break; const cs = getComputedStyle(el); if (cs.display === 'none' || cs.position === 'fixed' || cs.position === 'sticky') continue;
    el.animate([{ opacity: 0, transform: x ? `translateX(${x}px)` : 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: Math.min(n, 9) * 34, easing: EASE, fill: 'backwards' }); n++; }
  root.querySelectorAll('[data-n]').forEach(count); root.querySelectorAll('.arc').forEach(ring); root.querySelectorAll('.grow').forEach((el, i) => el.animate([{ transform: 'scaleY(0)' }, { transform: 'none' }], { duration: 700, delay: 120 + i * 60, easing: EASE, fill: 'backwards' }));
  root.querySelectorAll('i.wide,u.wide').forEach((el, i) => el.animate([{ transform: 'scaleX(0)' }, { transform: 'none' }], { duration: 800, delay: 160 + i * 50, easing: EASE, fill: 'backwards' })); root.querySelectorAll('.wdots i.on').forEach((el, i) => el.animate([{ transform: 'scale(0)' }, { transform: 'none' }], { duration: 420, delay: 160 + i * 28, easing: POP, fill: 'backwards' }));
  root.querySelectorAll('.draw').forEach(p => { try { const l = p.getTotalLength(); p.animate([{ strokeDasharray: l, strokeDashoffset: l }, { strokeDasharray: l, strokeDashoffset: 0 }], { duration: 1100, delay: 160, easing: EASE, fill: 'backwards' }); } catch (e) { } });
}
/* numbers run up to their value: <b data-n="1299" data-f="rs"> */
export const fmtN = { rs: v => '₹' + Math.round(v).toLocaleString('en-IN'), n: v => Math.round(v).toLocaleString('en-IN') };
function count(el) { const to = +el.dataset.n, f = fmtN[el.dataset.f] || fmtN.n; if (!(to > 0)) return; const t0 = performance.now(), T = 750; const step = t => { if (!el.isConnected) return; const k = Math.min(1, (t - t0) / T), e = 1 - Math.pow(1 - k, 4); el.textContent = f(k < 1 ? to * e : to); if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); setTimeout(() => { if (el.isConnected) el.textContent = f(to); }, T + 400); }
function ring(c) { const v = (c.getAttribute('stroke-dasharray') || '').split(' '); if (v.length < 2) return; c.animate([{ strokeDasharray: `0 ${v[1]}` }, { strokeDasharray: `${v[0]} ${v[1]}` }], { duration: 1000, delay: 140, easing: EASE, fill: 'backwards' }); }
/* ring around something: part 0..1 */
export const arc = (part, r, w, cls = '') => { const s = (r + w) * 2, L = 2 * Math.PI * r; return `<svg class="rg ${cls}" viewBox="0 0 ${s} ${s}" aria-hidden="true"><circle class="rg-b" cx="${s / 2}" cy="${s / 2}" r="${r}" stroke-width="${w}"/>${part > 0 ? `<circle class="arc" cx="${s / 2}" cy="${s / 2}" r="${r}" stroke-width="${w}" stroke-dasharray="${(L * Math.min(1, part)).toFixed(1)} ${(L + 1).toFixed(1)}"/>` : ''}</svg>`; };
/* paper for the good moments: a client approved, a plan sent, all work done */
export function party() {
  if (still()) return; const cv = document.createElement('canvas'), W = innerWidth, H = innerHeight, q = Math.min(2, devicePixelRatio || 1); cv.className = 'fx-cv'; cv.setAttribute('aria-hidden', 'true'); cv.width = W * q; cv.height = H * q; document.body.append(cv);
  const g = cv.getContext('2d'); g.scale(q, q); const C = ['#8ef14a', '#f5c451', '#38d6ff', '#ffffff', '#16a34a'], L = Array.from({ length: 80 }, (_, i) => { const s = i % 2 ? 1 : -1; return { x: W / 2 - s * W * .55, y: H * .6, vx: s * (3 + Math.random() * 8), vy: -(8 + Math.random() * 10), w: 5 + Math.random() * 5, h: 8 + Math.random() * 8, r: Math.random() * 6, vr: (Math.random() - .5) * .3, c: C[i % 5] }; });
  const t0 = performance.now(), end = 2000; let pt = t0;
  const step = t => { const k = Math.min(2.5, (t - pt) / 16.7), age = t - t0; pt = t; if (age > end || !cv.isConnected) return cv.remove(); g.clearRect(0, 0, W, H); g.globalAlpha = Math.min(1, (end - age) / 500);
    for (const p of L) { p.vy += .32 * k; p.vx *= Math.pow(.985, k); p.x += p.vx * k; p.y += p.vy * k; p.r += p.vr * k; g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.scale(1, Math.abs(Math.cos(p.r * 1.7)) * .8 + .2); g.fillStyle = p.c; g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); g.restore(); } requestAnimationFrame(step); };
  requestAnimationFrame(step); setTimeout(() => cv.remove(), end + 800);
}
