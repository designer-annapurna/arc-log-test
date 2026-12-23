/* Arc Admin: the coach's direction and the plans the app makes by itself.
   dirPage: the client's form, read by the app and next to every question, then the coach's own short form (everything starts on Auto), then "make the plan".
   buildTrain / buildDiet: drafts from the forms, the direction and the check-ins. madeBox: why the plan is like this and what to look at. */
import * as K from './coach.js?v=29967457';
import * as S from './data.js?v=29967457';
import * as T from './plan.js?v=29967457';
import * as F from './diet.js?v=29967457';
import { $, ic, R, go, sheet, toast, busy } from './ui.js?v=29967457';
import { tr } from './lang.js?v=29967457';
import { page, bar, head, row, dl, thumb, exFind } from './admin.js?v=29967457';
import { withData, noForm, putDrafts, redoWeek, dietForm, asmtForm } from './coachpages.js?v=29967457';
const { ls, why } = S, { esc, k1, PTL, DAY } = K, JP = o => JSON.parse(JSON.stringify(o)), ymdMs = s => new Date(s + 'T00:00:00').getTime();

/* ---------- drafts ---------- */
/* is it time for a new week? no plan, a plan that ends tomorrow or earlier, or a check-in after the running plan has started */
export const planDue = (cur, L) => { const last = L && L[L.length - 1]; return !cur || S.planLast(cur) - new Date().setHours(0, 0, 0, 0) <= DAY || !!last && ymdMs(cur.start) <= ymdMs(last.id) && K.now() - ymdMs(last.id) < 7 * DAY; };
/* the first day of the week of the plan that is running now (a plan can be for many weeks) */
const thisWeek = cur => { const n = Math.min((+cur.weeks || 1) - 1, Math.max(0, Math.floor((new Date().setHours(12, 0, 0, 0) - ymdMs(cur.start)) / (7 * DAY)))), d = new Date(cur.start + 'T00:00:00'); d.setDate(d.getDate() + n * 7); return K.ymdT(d); };
/* what is wrong with the plan the client has now, by the owner's rules. Plans sent before the app made them itself stay until their end */
export const curFaults = (c, cur, L) => T.checkPlan(cur, T.frame(c.pt.a, { checks: L, cur, dir: T.dirOf(c), from: c.pt.submittedAt }), true);
/* redo = the week the client has now is made again: from that week's first day, for one week */
export function buildTrain(c, { W, L, cur, redo }) {
  const P = c.pt, a = P.a, dir = T.dirOf(c), start = redo && cur ? thisWeek(cur) : cur ? K.tpNextStart(cur) : K.nextMon(), last = L[L.length - 1], [from, to] = K.weekSpan(last), f = T.frame(a, { checks: L, W, cur, dir, start, redo, from: P.submittedAt });
  const v = T.makePlan(f, { cur: redo ? null : cur, log: T.progress(cur, W, from, to, f.light || !!(f.fresh && f.fresh.feedback === 'hard')) }); return { f, v, key: JSON.stringify([T.RULES, cur ? cur.ver : 0, start, last ? last.id : '', last ? last.updatedAt || last.at || 0 : 0, dir.at || 0, P.updatedAt || 0]) };
}
export function buildDiet(c, X, L, o = {}) {
  const dir = T.dirOf(c), s = F.dietSpec(c, c.pt, X, { checks: L, dir, tg: o.tg }), v = s.tg ? F.makeDiet(s, { id: c.id, turn: o.turn }) : null, last = L[L.length - 1]; return { S: s, v, key: JSON.stringify([X.cur ? X.cur.ver : 0, dir.at || 0, c.pt.updatedAt || 0, X.form ? X.form.updatedAt || X.form.at || 0 : 0, X.cur && last ? last.id : '']) };
}
/* under the plan: what the app wants the coach to look at, and the reasons */
export const madeBox = ({ bad = [], ask = [], why: Y = [], stale }) => `${stale ? `<div class="aib"><span class="sp"><b>${tr('Nayi jaankari aayi hai')}</b><small>${tr('Ye draft usse pehle ka hai')}</small></span><button class="btn gold" type="button" data-a="remake">${tr('Dobara banao')}</button></div>` : ''}
  ${bad.length ? `<div class="alarm am"><i>${ic('warn')}</i><span><b>${tr('Jaanch me ye mila')}</b>${bad.slice(0, 6).map(esc).join('<br>')}</span></div>` : ''}${ask.length ? `<div class="alarm am"><i>${ic('warn')}</i><span><b>${tr('Ye aap dekho')}</b>${ask.map(esc).join('<br>')}</span></div>` : ''}
  ${Y.length ? `<details class="why"><summary>${ic('ai')}<span>${tr('Ye plan aisa kyun hai')}</span></summary><ul>${Y.map(x => `<li>${esc(x)}</li>`).join('')}</ul></details>` : ''}`;

/* ---------- the direction form ---------- */
/* "24:00", "24.00" or "1:52:30" → seconds; a plain number = minutes; 0 = not a time */
const secOf = t => { const m = /^(?:(\d{1,2})[:.])?(\d{1,3})[:.]([0-5]\d)$/.exec(t || ''); return m ? (+m[1] || 0) * 3600 + +m[2] * 60 + +m[3] : /^\d{1,3}$/.test(t || '') ? +t * 60 : 0; };
let DF = null; const fKey = c => 'arcadm_dir_' + c.id;
const same = (a, b) => JSON.stringify({ ...T.DIR0, ...a, at: 0 }) === JSON.stringify({ ...T.DIR0, ...b, at: 0 });
export function forgetDir(c) { ls.set(fKey(c), null); if (DF && DF.id === c.id) DF = null; }
export function dirPage(c, here) {
  const P = c.pt; if (!(P && P.a)) return noForm(c, tr('Meri direction'));
  withData(c, tr('Meri direction'), here, () => Promise.all([S.workouts(c), S.checkins(c), S.plan(c), S.diet(c), S.library()]), ([W, L, cur, X]) => show(c, { W, L, cur, X }));
}
function show(c, ctx) {
  const a = c.pt.a, saved = T.dirOf(c), form = ctx.X.form && ctx.X.form.f, k = ls.json(fKey(c)); if (!DF || DF.id !== c.id) DF = { id: c.id, d: { ...T.DIR0, ...(k || saved) } }; const d = DF.d;
  const fr = o => T.frame(a, { checks: ctx.L, W: ctx.W, cur: ctx.cur, from: c.pt.submittedAt, dir: { ...d, ...o } }), f = fr({}), both = f.train === 'both', gym = f.train !== 'run', nameOfEx = id => (K.rows().find(r => r.id === id) || {}).name || '';
  const own = d.race && typeof d.race === 'object' ? d.race : null, nOf = k => f.days.filter(x => x.k === k).length, auto = key => fr({ [key]: 'auto' }), kcal = K.dpTargets(K.nowOf(a, ctx.L), form, d), wayT = { '-1': tr('Weight kam karna'), 0: tr('Weight barabar'), 1: tr('Weight badhana') }, g0 = T.goalsFor(K.known(a))[0];
  const said = t => t ? `<p class="said"><b>${tr('Client:')}</b> ${t}</p>` : '', hint = t => `<p class="hint">${t}</p>`, chips = (key, O) => `<div class="chips" role="group">${[['auto', 'Auto'], ...O].map(([v, t]) => `<button type="button" data-a="set" data-i="${key}:${v}" aria-pressed="${String(d[key]) === String(v)}">${esc(t)}</button>`).join('')}</div>`;
  const pickd = (key, L, t, icn = 'plus') => `<div class="chips sm">${L.map(([v, n]) => `<button type="button" data-a="drop" data-i="${key}:${esc(v)}" aria-label="${tr('{0} hatao', esc(n))}">${esc(n)} ×</button>`).join('')}<button type="button" data-a="${key}">${ic(icn, 2.4)}${t}</button></div>`;
  const q = (t, s, body, h) => `<div class="cardx dq"><h3>${t}</h3>${said(s)}${body}${h ? hint(h) : ''}</div>`;
  const aD = f.dir.split === 'auto' ? f : auto('split'), foods = F.dietSpec(c, c.pt, ctx.X, { checks: ctx.L, dir: d });
  page(`${head(tr('Meri direction'))}
    <h2 class="stp"><i>1</i>${tr('Client ke form me kya hai')}</h2><div class="cardx rd">${T.readForm(a, T.frame(a, { checks: ctx.L, W: ctx.W, cur: ctx.cur, from: c.pt.submittedAt }), form, ctx.L).map(x => `<div class="rl ${x.k}"><i></i><span><b>${esc(x.t)}</b>${x.s ? `<small>${esc(x.s)}</small>` : ''}</span></div>`).join('')}<button class="btn alt wide" type="button" data-a="full">${ic('form')}${tr('Poora form dekho')}</button></div>
    <h2 class="stp"><i>2</i>${tr('Aap kis direction me train karoge')}</h2><p class="lead">${tr('Sab kuch Auto par hai. Sirf wahi badlo jo aap alag chahte ho.')}</p>
    ${q(tr('Training type'), esc(PTL.train[a.train] || '—'), chips('train', [['gym', 'Gym'], ['both', 'Hybrid'], ['run', 'Running']]), `${d.train === 'auto' ? 'Auto: ' : ''}${esc(PTL.train[f.train])}. ${tr('Gym {0} din, running {1} din.', nOf('gym'), nOf('run'))}`)}
    ${d.place !== 'auto' || a.setup === 'run_only' && f.train !== 'run' ? q(tr('Gym ke din kahan'), esc(PTL.setup[a.setup] || '—'), chips('place', ['gym', 'home_db', 'home_none'].map(x => [x, PTL.setup[x]])), '') : ''}
    ${q(tr('Goal'), esc(K.goalsOf(a).join(', ')), chips('goal', Object.entries(PTL.goal)), d.goal === 'auto' ? tr('Auto: client ka pehla goal, {0}.', esc(PTL.goal[g0])) : '')}
    ${f.train !== 'gym' ? q(tr('Race ya exam ka target'), a.race && K.known(a).race ? esc(K.raceT(K.known(a).race)) + (K.known(a).race.now ? `. ${tr('Abhi: {0}', K.clock(K.known(a).race.now))}` : '') : tr('Form me kuch nahi likha'), `<div class="chips" role="group">${[['auto', 'Auto'], ['no', tr('Nahi')], ['own', tr('Khud likho')]].map(([v, t]) => `<button type="button" data-a="race" data-i="${v}" aria-pressed="${(own ? 'own' : d.race) === v}">${t}</button>`).join('')}</div>${own ? `<div class="rcf"><label class="l">${tr('Distance (km)')}<input class="in" id="rK" type="number" inputmode="decimal" min="0.1" max="100" step="0.1" value="${esc(own.km || '')}"></label><label class="l">${tr('Kitne time me')}<input class="in" id="rT" type="text" inputmode="numeric" maxlength="8" placeholder="24:00" autocomplete="off" value="${esc(own.t ?? (own.sec ? K.clock(own.sec) : ''))}"></label><label class="l">${tr('Kis date ko')}<input class="in" id="rD" type="date" value="${esc(own.date || '')}"></label></div>` : ''}`, own && !K.knownRace(own) ? tr('Distance aur date dono likho, tab plan me aayega.') : own && own.t && !K.knownRace(own).sec ? tr('Time aise likho: 24:00 (min:sec) ya 1:52:30.') : f.race ? `${tr('Plan me: {0}.', esc(K.raceT(f.race)))} ${f.race.est && f.race.sec ? tr('Abhi ka andaza {0}.', K.clock(f.race.est)) : ''}` : tr('Auto: client ke form ke hisaab se.')) : ''}
    ${q(tr('Weight kis taraf'), `${k1(a.weightKg)} kg → ${k1(a.targetKg)} kg`, chips('way', [['down', tr('Kam')], ['same', tr('Barabar')], ['up', tr('Badhana')]]), kcal ? `${wayT[kcal.way]}: ${tr('roz {0} kcal, {1} g protein.', kcal.kcal, kcal.p)}` : '')}
    ${q(tr('Hafte me kitne din'), tr('{0} din, {1} min', a.daysPerWeek, a.sessionMin), chips('days', [1, 2, 3, 4, 5, 6].map(n => [n, String(n)])), f.fresh && f.fresh.nextDays != null ? tr('Is hafte check-in ke {0} din chalenge.', f.fresh.nextDays) : '')}
    ${q(tr('Kaunse din khali rakhne hain'), a.offDays && K.known(a).offDays.length ? tr('In dino nahi: {0}', K.known(a).offDays.map(K.dayH).join(', ')) : '', `<div class="chips" role="group"><button type="button" data-a="off" data-i="auto" aria-pressed="${!Array.isArray(d.off)}">Auto</button>${K.TDOWH.map((_, i) => `<button type="button" data-a="off" data-i="${i}" aria-pressed="${Array.isArray(d.off) && d.off.includes(i)}">${K.dayH(i)}</button>`).join('')}</div>`, f.busy.length ? tr('Check-in me likha hai, isliye is hafte khali: {0}.', f.busy.map(K.dayH).join(', ')) : f.off.length ? tr('Khali: {0}.', f.off.map(K.dayH).join(', ')) : tr('Auto: client ke form ke hisaab se.'))}
    ${both ? q(tr('Gym aur running ka hisaab'), esc(PTL.train.both), chips('mixrun', [['more', tr('Gym zyada')], ['same', tr('Barabar')], ['less', tr('Running zyada')]]), tr('Abhi: gym {0} din, running {1} din.', nOf('gym'), nOf('run'))) : ''}
    ${gym ? q(tr('Body parts'), esc([PTL.train[a.train], PTL.setup[a.setup]].filter(Boolean).join(', ')), chips('split', [['ded', 'Dedicated'], ['mix', 'Mix']]), `${d.split === 'auto' ? 'Auto: ' : ''}${esc(f.days.filter(x => x.k === 'gym').map(x => x.name).join(' | '))}${d.split !== 'auto' && aD.split !== d.split ? `. ${tr('Auto hota to {0}.', aD.split === 'ded' ? 'Dedicated' : 'Mix')}` : ''}`)
      + q(tr('Kis par zyada focus'), '', `<div class="chips" role="group">${T.FOCUS.map(p => `<button type="button" data-a="foc" data-i="${p}" aria-pressed="${d.focus.includes(p)}">${p}</button>`).join('')}</div>`, tr('Do tak chuno. Zaroori nahi hai.')) : ''}
    ${q('Cardio', '', chips('cardio', [['no', tr('Nahi')], ['less', tr('Kam')], ['more', tr('Zyada')]]), esc(f.cardio.why))}
    ${q(tr('Kitna mushkil'), esc(K.lvlOf(a)), chips('hard', [['light', tr('Halka')], ['normal', 'Normal'], ['hard', tr('Mushkil')]]), d.hard === 'auto' ? tr('Auto: level aur check-in ke hisaab se.') : '')}
    ${gym ? q('Exercises', T.has(a.injuries, 'none') && !a.injuryNote ? '' : esc(K.lst(PTL.inj, a.injuries) + (a.injuryNote ? `. "${a.injuryNote}"` : '')), `<p class="l">${tr('Ye zaroor ho')}</p>${pickd('must', d.must.map(x => [x, nameOfEx(x)]), tr('Jodo'))}<p class="l">${tr('Ye bilkul nahi')}</p>${pickd('no', d.no.map(x => [x, nameOfEx(x)]), tr('Jodo'))}`) : ''}
    ${q(tr('Khana'), form ? esc([K.dfl('diet', form.diet), form.meals + ' meals', form.likes && tr('pasand: {0}', form.likes), form.avoid && !form.avoid.includes('none') && tr('nahi khata: {0}', K.dfl('avoid', form.avoid)), form.avoidNote && `"${form.avoidNote}"`].filter(Boolean).join(' · ')) : tr('Diet form abhi nahi bhara'), `<p class="l">${tr('Ye zaroor ho')}</p>${pickd('fyes', d.fyes.map(x => [x, x]), tr('Jodo'))}<p class="l">${tr('Ye bilkul nahi')}</p>${pickd('fno', d.fno.map(x => [x, x]), tr('Jodo'))}`)}
    ${q(tr('Aapka note'), '', `<textarea class="in" id="dNo" rows="3" maxlength="500" aria-label="${tr('Aapka note')}" placeholder="${tr('Sirf aapke liye. Plan check karte waqt yahan se dikhega.')}">${esc(d.note)}</textarea>`, tr('Note padh kar app plan nahi badalta. Jo badalna ho wo upar chuno.'))}`,
    { full: () => fullForm(c, ctx.X), set: i => { const [key, v] = i.split(':'); d[key] = key === 'days' && v !== 'auto' ? +v : v; keep(); }, off: v => { if (v === 'auto') d.off = 'auto'; else { const L = Array.isArray(d.off) ? d.off : [], n = L.includes(+v) ? L.filter(x => x !== +v) : [...L, +v].slice(-6).sort(); d.off = n.length ? n : 'auto'; } keep(); }, race: v => { d.race = v === 'own' ? own || { ...(K.known(a).race || { kind: 'self', km: 5, sec: 0, date: '' }) } : v; keep(); }, foc: p => { const n = d.focus.includes(p) ? d.focus.filter(x => x !== p) : [...d.focus, p].slice(-2); d.focus = n; keep(); }, drop: i => { const n = i.indexOf(':'), key = i.slice(0, n), v = i.slice(n + 1); d[key] = d[key].filter(x => x !== v); keep(); },
      must: () => exPick(r => { if (!d.must.includes(r.id)) d.must = [...d.must, r.id].slice(-8); d.no = d.no.filter(x => x !== r.id); keep(); }), no: () => exPick(r => { if (!d.no.includes(r.id)) d.no = [...d.no, r.id].slice(-30); d.must = d.must.filter(x => x !== r.id); keep(); }), fyes: () => foodPick(foods.foods, n => { if (!d.fyes.includes(n)) d.fyes = [...d.fyes, n].slice(-8); d.fno = d.fno.filter(x => x !== n); keep(); }), fno: () => foodPick(K.FOODS, n => { if (!d.fno.includes(n)) d.fno = [...d.fno, n].slice(-30); d.fyes = d.fyes.filter(x => x !== n); keep(); }),
      make: (i, b) => busy(b, () => make(c, ctx, d)) }, e => { if (e.target.id === 'dNo') { d.note = e.target.value; ls.set(fKey(c), JSON.stringify(d)); }
      const k = { rK: 'km', rT: 't', rD: 'date' }[e.target.id]; if (k && own) { own[k] = k === 'km' ? +e.target.value : e.target.value.trim(); if (k === 'km') own.now = 0;   /* his time of today was for the other distance */
        if (k === 't') own.sec = secOf(own.t); ls.set(fKey(c), JSON.stringify(d)); } });
  /* the lines on this page that depend on the target are made again when he leaves a box, not while he types. The new page comes after the tap that took him out of the box */
  if (own) for (const i of ['rK', 'rT', 'rD']) $(i).onchange = () => setTimeout(() => { if (R.id === c.id && R.s === 'dir' && $(i) && !(document.activeElement || {}).matches?.('#rK,#rT,#rD')) keep(); }, 250);
  bar(`<div class="sb"><button class="btn alt" type="button" data-a="full">${ic('form')}${tr('Client ka form')}</button><button class="btn wide gold" type="button" data-a="make">${ic('ai')}${tr('Plan banao')}</button></div>`);
  function keep() { const y = scrollY; ls.set(fKey(c), same(d, saved) ? null : JSON.stringify(d)); show(c, ctx); scrollTo(0, y); }
}
/* the client's two forms over the page: what the coach has filled stays as it is */
const fullForm = (c, X) => sheet(`<h2>${tr('Client ka form')}</h2><h2 class="sh">Assessment</h2>${asmtForm(c)}<h2 class="sh">Diet form</h2>${X.form ? dietForm(X.form) : `<p class="note">${tr('Abhi nahi bhara.')}</p>`}`, { cls: 'tall' });
async function make(c, ctx, d) {
  const dir = { ...JP(d), race: d.race && typeof d.race === 'object' ? K.knownRace(d.race) || 'auto' : d.race, note: d.note.trim().slice(0, 500), at: K.now() }; try { await S.saveNote(c, { dir }); } catch (x) { toast(why(x), true); return; } forgetDir(c);
  if (R.id !== c.id || R.s !== 'dir') return;   /* he went to another page while it was saving (slow net): nothing may open over that one. The plan pages make the drafts themselves */
  const due = planDue(ctx.cur, ctx.L), tp = due ? buildTrain(c, ctx) : null, X = ctx.X, dp = !c.note.skipDiet && (!X.cur || dirDiet(ctx, dir)) ? buildDiet(c, X, ctx.L) : null, put = tp && tp.f.n > 0 ? tp : null; await putDrafts(c, { tp: put, cur: ctx.cur, dp: dp && dp.v ? dp : null, X }); ready(c, put, dp && dp.v ? dp : null, ctx, tp);
}
/* a new direction changes the diet that runs only when it has to do with food */
const dirDiet = (ctx, dir) => dir.way !== 'auto' || dir.goal !== 'auto' || dir.fyes.length || dir.fno.length;
function ready(c, tp, dp, ctx, tried) {
  const to = s => ({ p: 'client', id: c.id, s }), redo = !tp && !tried && ctx.cur; page(`${head(tr('Plan taiyaar hai'))}<div class="gotit"><i>${ic('ok', 3)}</i><span><b>${tr('Ab sirf check karke bhejo')}</b></span></div><div class="box">${tp ? row('lift', esc(tp.v.name), tr('{0} din · check karo', tp.f.n), 'tp', { cls: 'gold' }) : row('lift', 'Training plan', tried ? tr('Client agle hafte free nahi hai') : tr('Client ke paas {0} tak ka plan hai. Ye direction uske baad lagegi.', K.dts(S.planLast(ctx.cur))), 'tp')}${dp ? row('food', esc(dp.v.name), tr('{0} meals · check karo', dp.v.meals.length), 'dp', { cls: 'gold' }) : row('food', 'Diet plan', c.note.skipDiet ? tr('Zaroorat nahi') : tr('Jo chal rahi hai wahi rahegi'), 'dp')}</div>${redo ? `<button class="btn wide gold" type="button" data-a="redo">${ic('ai')}${tr('Is hafte ka plan bhi abhi badlo')}</button>` : ''}<button class="lk" type="button" data-a="ed">${tr('Direction badlo')}</button>`, { redo: (i, b) => busy(b, async () => { if (await redoWeek(c, ctx)) go(to('train')); }), tp: () => go(to('train')), dp: () => go(to('diet')), ed: () => show(c, ctx) }); bar(''); scrollTo(0, 0);
}
function exPick(cb) {
  const list = q => exFind(q, 'All').slice(0, 60).map(r => `<button type="button" class="row ex" data-p="${esc(r.id)}">${thumb(r)}<span class="sp"><b>${esc(r.name)}</b><small>${esc(K.partsOf(r).join(', '))} · ${esc(r.equip)}</small></span></button>`).join('') || `<p class="note">${tr('Kuch nahi mila.')}</p>`, s = sheet(`<h2>${tr('Exercise chuno')}</h2><label class="find">${ic('search')}<input id="eQ" type="search" placeholder="${tr('Naam se dhoondo')}" autocomplete="off"></label><div class="plist" id="eL">${list('')}</div>`, { cls: 'tall' });
  s.m.addEventListener('input', e => { if (e.target.id === 'eQ') $('eL').innerHTML = list(e.target.value); }); s.m.addEventListener('click', async e => { const b = e.target.closest('[data-p]'); if (!b) return; const r = K.rows().find(x => x.id === b.dataset.p); await s.close(); cb(r); });
}
function foodPick(L, cb) {
  const list = q => L.filter(x => !q || K.fkey(x.n).includes(K.fkey(q))).map(x => `<button type="button" class="row fd" data-f="${esc(x.n)}"><span class="sp"><b>${esc(x.n)}</b><small>${tr(x.g)}</small></span></button>`).join('') || `<p class="note">${tr('Kuch nahi mila.')}</p>`, s = sheet(`<h2>${tr('Khana chuno')}</h2><label class="find">${ic('search')}<input id="oF" type="search" placeholder="Roti, paneer, dal…" autocomplete="off"></label><div class="plist" id="oL">${list('')}</div>`, { cls: 'tall' });
  s.m.addEventListener('input', e => { if (e.target.id === 'oF') $('oL').innerHTML = list(e.target.value.trim()); }); s.m.addEventListener('click', async e => { const b = e.target.closest('[data-f]'); if (!b) return; await s.close(); cb(b.dataset.f); });
}
