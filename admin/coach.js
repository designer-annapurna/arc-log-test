/* Arc Admin: coaching logic without any page code. Labels of the client forms, training numbers, plan and diet checks,
   the AI prompts and reading the AI's answer, the food list, PDF export. Everything here was proven in the old admin app (v62–v150);
   data shapes are the ones the client app reads, so do not change them on one side only. */
import { tr } from './lang.js?v=29968275';
export const DAY = 864e5, now = () => Date.now();
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const dt = ms => ms ? new Date(ms).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
export const dts = ms => ms ? new Date(ms).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '';
export const dtt = ms => ms ? new Date(ms).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : tr('abhi');
export const t12 = s => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(s || '').trim()); if (!m) return String(s || ''); const h = +m[1] % 24; return `${h % 12 || 12}:${m[2]} ${h < 12 ? 'am' : 'pm'}`; };

/* ---------- exercise library: read out of the client app's own code, so both always match ---------- */
export const LIBS = { all: [], raw: [], MUSCLES: [], EQUIP: [], cat: [] };
export function setLib(src) {
  const a = src.indexOf('const MUSCLES'), b = src.indexOf('/* end of library */'); if (a < 0 || b < 0) throw new Error('lib');
  const { MUSCLES, LIB } = new Function(src.slice(a, b) + '\nreturn { MUSCLES, LIB };')();
  LIBS.raw = LIB; LIBS.all = LIB.filter(e => !e.hidden); LIBS.MUSCLES = MUSCLES; LIBS.EQUIP = [...new Set(LIBS.all.map(e => e.equip))].sort();
}
export const TYPES = [['wr', 'Weight × Reps (kg aur reps)'], ['r', 'Sirf Reps (bodyweight)'], ['sec', 'Time (seconds)'], ['min', 'Time (minutes)'], ['d', 'Distance (meter)'], ['wd', 'Weight × Distance (kg aur meter)'], ['kt', 'Run (km aur time)']];
/* What the planner works with. A form is checked by the app that sends it and only partly by the rules, so any text or number can stand in it: an unknown choice becomes the usual one,
   an unknown injury or illness becomes "other" (the coach is told to look), an impossible number is left out. Pages show the form as it is (escaped), only the planner uses these. */
const pickK = (map, v, d) => typeof v === 'string' && Object.prototype.hasOwnProperty.call(map, v) ? v : d, listK = (map, L, d) => [...new Set((Array.isArray(L) ? L : []).map(x => pickK(map, x, d)).filter(Boolean))], numK = (v, lo, hi, d) => +v >= lo && +v <= hi ? +v : d, orNone = L => L.length ? L : ['none'];
export function known(a0) {
  const a = fixA(a0), weightKg = numK(a.weightKg, 20, 300, 0), goals = listK(PTL.goal, a.goals && a.goals.length ? a.goals : [a.goal], '');
  return { ...a, train: pickK(PTL.train, a.train, ''), level: pickK(PTL.level, a.level, 'beginner'), runLevel: pickK(PTL.runLevel, a.runLevel, undefined), setup: pickK(PTL.setup, a.setup, 'gym'), job: pickK(PTL.job, a.job, 'desk'), diet: pickK(PTL.diet, a.diet, 'veg'), goals: goals.length ? goals : ['general'], goal: '',
    injuries: orNone(listK(PTL.inj, a.injuries, 'other')), conditions: orNone(listK(PTL.cond, a.conditions, 'other')), age: numK(a.age, 8, 100, 0), weightKg, targetKg: numK(a.targetKg, 20, 300, weightKg), heightCm: numK(a.heightCm, 90, 250, 0), daysPerWeek: numK(a.daysPerWeek, 1, 7, 3), sessionMin: numK(a.sessionMin, 10, 240, 45), sleepHrs: numK(a.sleepHrs, 1, 24, 0), offDays: [...new Set((Array.isArray(a.offDays) ? a.offDays : []).filter(k => Number.isInteger(k) && k >= 0 && k < 7))].slice(0, 6).sort(), race: knownRace(a.race) };
}
/* a race, an exam run or his own running target: { kind, name, km, sec (target time, 0 = just finish), now (his time today, 0 = not given), date }. Anything without a distance or a real date is no target */
export function knownRace(r) {
  if (!r || typeof r !== 'object') return null; const km = numK(r.km, .1, 100, 0), d = /^20\d\d-\d\d-\d\d$/.test(r.date) ? new Date(r.date + 'T00:00:00') : null; if (!km || !d || ymdA(d) !== r.date) return null;
  const sec = v => +v / km >= 120 && +v / km <= 1500 ? Math.round(+v) : 0; return { kind: ['race', 'exam', 'self'].includes(r.kind) ? r.kind : 'self', name: String(typeof r.name === 'string' ? r.name : '').trim().slice(0, 40), km: Math.round(km * 100) / 100, sec: sec(r.sec), now: sec(r.now), date: r.date };
}
/* seconds → 24:00 or 1:52:30 */
export const clock = s => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`; };
export const kmT = km => km < 1 ? `${Math.round(km * 1000)} m` : `${+(+km).toFixed(2)} km`;
export const raceT = r => `${r.name || { race: 'Race', exam: 'Exam', self: tr('Apna target') }[r.kind]}, ${kmT(r.km)}${r.sec ? ` · ${clock(r.sec)}` : ''} · ${dt(new Date(r.date + 'T00:00:00').getTime())}`;
/* what only a woman's plan has to know, from her own words in the form and the check-ins and from the coach's note (dir.note). The form has no question about it (owner, 23 Dec), so askPlan reminds him to ask. Never for a man: "delivery boy" is a job, and a man may write about his wife.
   baby: 'preg', 'born' (delivery less than a year ago or no year given, breastfeeding) or ''. period: missed or irregular before 45. pelvic: urine leaks or the pelvic floor is weak.
   cycle: her weight goes up about half a kilo with the period (water), and she needs more iron. bone: from 45 on */
export function womanOf(a, dir) {
  const no = { baby: '', period: false, pelvic: false, cycle: false, bone: false }; if (a.gender === 'Male') return no;
  const age = +a.age || 30, S = [a.conditionNote, a.injuryNote, a.habitNote, dir && dir.note, ...(a.notes || [])].flatMap(t => String(t || '').split(/[.,;\n।]/)), yr = new Date().getFullYear();
  /* the word is there and not denied right before or after it ("not pregnant", "pregnant nahi hu") */
  const said = (s, re) => { const m = re.exec(s); return !!m && !/\b(not|no|nahi|nhi) $/i.test(s.slice(0, m.index)) && !/^\S*\s+(\S+\s+)?(nahi|nhi|nahin|नहीं)/i.test(s.slice(m.index + m[0].length)); };
  const old = s => { const n = /(\d+(?:\.\d+)?) ?(saal|sal|years?|yrs?|साल)/i.exec(s), y = /\b(19|20)\d\d\b/.exec(s); return !!(n && +n[1] >= 1 || y && +y[0] < yr - 1); };
  const preg = S.some(s => said(s, /pregnan(t|cy)|garbh ?(vati|se)|गर्भ/i) && !old(s) && !/ke baad|after|\bplan|\btry|chaht/i.test(s)), born = S.some(s => !old(s) && (said(s, /breast.?feed(ing)?|doodh pila/i) || said(s, /d[ei]liver(y|ed)|c.?section|postpartum|pregnancy ke baad|after pregnancy|डिलीवरी/i) && !/deliver(y|ed) ?(boy|girl|ka kaam|job|partner|karta|karti)/i.test(s)));
  const fertile = age >= 12 && age < 50, baby = age >= 55 ? '' : preg ? 'preg' : born ? 'born' : '', period = !baby && age < 45 && S.some(s => /(periods?|mahwari|mahavari|menses|ma+sik)\b.{0,25}(band|miss|(nahi|nhi) (aa|ho)|irregular|ruk|\blate|skip|stop)|(irregular|missed|no) (periods?|menses)|(पीरियड|माहवारी).{0,20}(बंद|नहीं|अनियमित)/i.test(s) && !/irregular (nahi|nhi|not)/i.test(s));
  return { baby, period, pelvic: S.some(s => /(peshab|pesha+b|urine|bladder).{0,25}(leak|nikal|control)|incontinence|pelvic|uter\w+ prolapse|bachh?e?dani/i.test(s) && !/leak (nahi|nhi)/i.test(s)), cycle: a.gender === 'Female' && fertile && !baby, bone: a.gender === 'Female' && age >= 45 };
}
/* the client today: the newest check-in weight counts, not the one in the form. startKg = the form's weight, hit = he has reached his target and has not gone far away from it again: -1 from above, 1 from below, 0 = not reached */
export function nowOf(a0, checks) {
  const a = { ...known(a0), notes: (checks || []).slice(-30).flatMap(x => [x.painNote, x.feedbackNote, x.nextNote]).filter(Boolean) }, L = (checks || []).filter(x => +x.weightKg >= 20 && +x.weightKg <= 300), t = a.targetKg, s = a.weightKg, w = L.length ? +L[L.length - 1].weightKg : s; if (!L.length) return a;
  const down = s && t < s - 1.5, up = s && t > s + 1.5; return { ...a, weightKg: w, startKg: s, hit: down && w <= t + 2.5 && L.some(x => +x.weightKg <= t + .7) ? -1 : up && w >= t - 2 && L.some(x => +x.weightKg >= t - .7) ? 1 : 0 };
}
export const knownDiet = f => f ? { ...f, diet: pickK(DFL.diet, f.diet, ''), trainTime: pickK(DFL.trainTime, f.trainTime, 'varies'), cook: pickK(DFL.cook, f.cook, 'home'), outside: pickK(DFL.outside, f.outside, 'never'), budget: pickK(DFL.budget, f.budget, 'mid'), avoid: orNone(listK(DFL.avoid, f.avoid, 'other')), supps: orNone(listK(DFL.supps, f.supps, 'other')) } : f;
/* the diet form with what the coach decided himself in his direction (total meals, budget, whey). No form stays no form */
export const ownKcal = d => d && +d.kcal >= 1000 && +d.kcal <= 5000 ? Math.round(+d.kcal) : 0;
export function dietFormOf(f, dir) {
  f = knownDiet(f); if (!f || !dir) return f; const set = k => dir[k] && dir[k] !== 'auto', s = (f.supps || []).filter(x => x !== 'whey' && x !== 'none');
  return { ...f, ...(set('meals') ? { meals: +dir.meals } : {}), ...(set('budget') ? { budget: dir.budget } : {}), ...(set('whey') ? { supps: dir.whey === 'yes' ? ['whey', ...s] : s.length ? s : ['none'] } : {}) };
}
/* the questions with an answer the app does not know */
export const oddOf = a => [['Goal', PTL.goal, a.goals], ['Training', PTL.train, a.train], ['Level', PTL.level, a.level], ['Running level', PTL.runLevel, a.runLevel], [tr('Jagah'), PTL.setup, a.setup], ['Injury', PTL.inj, a.injuries], ['Health', PTL.cond, a.conditions], [tr('Khana'), PTL.diet, a.diet], [tr('Kaam'), PTL.job, a.job]].filter(([, map, v]) => (Array.isArray(v) ? v : v ? [v] : []).some(x => !pickK(map, x, ''))).map(x => x[0]);
export const TLAB = Object.fromEntries(TYPES.map(([k, t]) => [k, t.split(' (')[0]]));
export function autoType(e) { if (e.k) return e.k; if (e.muscle === 'Running') return 'kt'; const n = e.name.toLowerCase();
  if (n.includes('(seconds)')) return 'sec'; if (n.includes('(minutes)')) return 'min';
  if (n.includes('(meters)')) return e.equip === 'Bodyweight' || e.equip === 'Other' && !/walk|sled/.test(n) ? 'd' : 'wd';
  if (e.equip === 'Bodyweight' && !n.startsWith('weighted')) return 'r'; return 'wr'; }

/* every part of an exercise, the main one first (`also` comes from the library in app.js) */
export const partsOf = r => [...new Set([r.muscle, ...(r.also || [])])].filter(Boolean);
/* every built-in exercise with the admin's changes, plus the ones the admin added */
export function rows() {
  const byBase = new Map(LIBS.cat.filter(d => d.base).map(d => [d.base, d]));
  const out = LIBS.all.map(e => { const d = byBase.get(e.id), cur = d ? { ...e, name: d.name, muscle: d.muscle, equip: d.equip, k: d.k || autoType(e), steps: d.steps } : { ...e, k: autoType(e) };
    return { ...cur, orig: e, doc: d, status: d ? d.status : null, imgName: e.imgName || e.name }; });
  for (const d of LIBS.cat.filter(d => !d.base)) out.push({ id: 'a_' + d.id, name: d.name, muscle: d.muscle, equip: d.equip, k: d.k || 'wr', steps: d.steps, doc: d, status: d.status === 'deleted' ? 'deleted' : 'added', imgName: d.name });
  return out;
}

export const ymdA = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const dayId = id => new Date(id + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
export const k1 = v => Math.round((+v || 0) * 10) / 10;
export const pace = s => { s = Math.round(s); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export const PTL = {
  train: { gym: 'Gym (strength training)', run: 'Running only', both: 'Hybrid (gym + running)' },
  goal: { fatloss: 'Fat loss', muscle: 'Muscle gain', gain: 'Weight gain', stamina: 'Running stamina', marathon: 'Marathon prep', general: 'General fitness' },
  level: { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' },
  runLevel: { beginner: 'Beginner (new / under 5 km non-stop)', intermediate: 'Intermediate (5–10 km regularly)', advanced: 'Advanced (half marathon or more)' },
  setup: { gym: 'Commercial gym', home_none: 'Home, no equipment', home_db: 'Home, dumbbells / bands', run_only: 'Running only (track / road)' },
  inj: { none: 'None', accident: 'Recent accident / injury', knee: 'Knee', back: 'Lower back', shoulder: 'Shoulder', neck: 'Neck', ankle: 'Ankle', wrist: 'Wrist', hip: 'Hip', other: 'Other' },
  cond: { none: 'None', bp: 'Blood pressure', diabetes: 'Diabetes', thyroid: 'Thyroid', asthma: 'Asthma', heart: 'Heart condition', pcos: 'PCOS / PCOD', other: 'Other' },
  diet: { veg: 'Vegetarian', egg: 'Eggetarian', nonveg: 'Non-vegetarian' },
  job: { desk: 'Desk job (mostly sitting)', active: 'Active job (on feet)' },
  smoke: { none: 'No', some: 'Occasionally', daily: 'Daily' },
  alcohol: { none: 'No', some: 'Occasionally (1-2 times a month)', weekly: 'Weekly (1-2 times a week)', often: 'Often (3+ times a week)' },
  tobacco: { none: 'No', some: 'Occasionally', daily: 'Daily' },
  fb: { easy: 'Too easy', right: 'Just right', hard: 'Too hard', confusing: 'Confusing exercise' }
};
/* training level: gym, running, or both for hybrid (forms before v91 had one level for everything) */
export const lvlOf = a => { const g = PTL.level[a.level] || a.level, r = PTL.runLevel[a.runLevel] || a.runLevel;
  if (!a.runLevel) return g || '—'; return a.train === 'run' ? `Running: ${r}` : `Gym: ${g || '—'} | Running: ${r}`; };
export const lst = (map, arr) => (Array.isArray(arr) ? arr : []).map(x => map[x] || x).join(', ');
/* the diet form's number of meals as text; '' when it was left out */
export const mealsT = f => +f.meals > 0 ? `${+f.meals} meals` : '';
export const goalsOf = a => (Array.isArray(a.goals) && a.goals.length ? a.goals : a.goal ? [a.goal] : []).map(g => PTL.goal[g] || g);
export const HB_HI = a => a.smoke === 'daily' || a.tobacco === 'daily' || a.alcohol === 'often' || a.alcohol === 'weekly';  /* tobacco: only on forms sent before v80 */
export const habitsLine = a => a.smoke ? `Smoking/vape: ${PTL.smoke[a.smoke] || a.smoke} | Alcohol: ${PTL.alcohol[a.alcohol] || a.alcohol || '—'}${a.tobacco ? ` | Tobacco: ${PTL.tobacco[a.tobacco] || a.tobacco}` : ''}` : 'Not filled';
export const hFmt = cm => { const t = Math.round(cm / 2.54); return `${Math.round(cm)} cm (${Math.floor(t / 12)}'${t % 12}")`; };
export const MSL = [['weightKg', 'Weight', 'kg'], ['waistCm', 'Waist', 'cm'], ['chestCm', 'Chest', 'cm'], ['hipsCm', 'Hips', 'cm'], ['armCm', 'Arm', 'cm'], ['thighCm', 'Thigh', 'cm'], ['fatPct', 'Body fat', '%']];
export const monA = id => new Date(id + '-01T00:00:00').toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
export const WEL_DEF = c => `Namaste ${(c.name || '').trim().split(' ')[0] || ''}! 🙏
Personal Training mein aapka swagat hai. Main Abhinav, aapka coach. Ab se aapki fitness hum saath milkar sambhalenge.

PT mein aapko ye sab milega:
📝 Assessment aur diet form: inse main aapki body, routine aur khana samajhta hoon
🏋️ Aapka apna training plan: kis din kaunsi exercise, kitne sets aur reps
🥗 Diet plan: roz ke meals, jinhe aap app mein tick karte jaoge
📅 Har Sunday check-in: 2 minute mein hafte ka haal batao
📏 Har mahine body measurements, graph ke saath
💬 Aapke workouts par mere notes, aur har check-in ke baad aapki report
📊 Mahine ka report card aur milestones, taaki progress saaf dikhe

Workouts app mein log karte rehna, main sab dekhta rahunga. Koi bhi sawaal ho to WhatsApp karo. Chalo shuru karte hain! 💪`;
/* every run of the client: the ones from the Running page and the ones done inside a workout (that is where the runs of his plan are saved). Walks are not runs.
   sec = 0 when no time was given; fast = tempo, intervals and the like, so not his easy pace */
export function runsOf(W) {
  const own = (W.runs || []).filter(r => +r.km > 0).map(r => ({ date: r.date, km: +r.km, sec: +r.sec || 0 })), out = [];
  (W.ws || []).forEach(w => w.items.forEach(it => { const ex = exInfo(it.ex, W.custom); if (ex.k !== 'kt' || /walk/i.test(ex.name) && !/run-walk/i.test(ex.name)) return; const S = it.sets.filter(s => s.done && +s.km > 0); if (!S.length) return; const date = ymdA(new Date(w.start)), km = S.reduce((a, s) => a + +s.km, 0);
    out.push({ date, km, sec: S.every(s => +s.r > 0) ? S.reduce((a, s) => a + +s.r, 0) : 0, name: ex.name, w: w.id, fast: /tempo|interval|sprint|hill|trial|stride|fartlek|progression/i.test(ex.name) }); }));
  /* written down in both places: once is enough */
  return [...own.filter(r => !out.some(x => x.date === r.date && Math.abs(x.km - r.km) < .1)), ...out];
}
/* training numbers between two times */
export function stats(W, from, to) {
  const ws = W.ws.filter(w => w.start >= from && w.start < to).sort((a, b) => a.start - b.start);
  const runs = runsOf(W).filter(r => { const t = new Date(r.date + 'T12:00:00').getTime(); return t >= from && t < to; });
  const sets = ws.reduce((a, w) => a + w.items.reduce((b, it) => b + it.sets.filter(s => s.done).length, 0), 0);
  const vol = ws.reduce((a, w) => a + w.items.reduce((b, it) => b + it.sets.reduce((x, s) => x + (s.done ? (s.w || 0) * (s.r || 0) : 0), 0), 0), 0);
  const km = runs.reduce((a, r) => a + (+r.km || 0), 0), paces = runs.filter(r => +r.km >= 1 && +r.sec > 0).map(r => r.sec / r.km);
  return { ws, runs, days: new Set([...ws.map(w => ymdA(new Date(w.start))), ...runs.map(r => r.date)]).size, sets, vol, prs: ws.flatMap(w => w.prs || []), km, longest: runs.reduce((a, r) => Math.max(a, +r.km || 0), 0), best: paces.length ? Math.min(...paces) : 0 };
}
export const pct = (a, b) => b ? (a >= b ? '+' : '') + Math.round((a - b) / b * 100) + '%' : '';
/* ---------- what the AI chat gets ---------- */
export function profileText(c, a, P) {
  const inj = a.injuries.includes('none') ? 'None' : lst(PTL.inj, a.injuries), cond = a.conditions.includes('none') ? 'None' : lst(PTL.cond, a.conditions);
  return `CLIENT PROFILE
- Name: ${a.name}
- Age / Gender: ${a.age} / ${a.gender}
- Height: ${hFmt(a.heightCm)}
- Current weight: ${k1(a.weightKg)} kg | Target weight: ${k1(a.targetKg)} kg (${a.targetKg < a.weightKg ? 'lose ' + k1(a.weightKg - a.targetKg) : a.targetKg > a.weightKg ? 'gain ' + k1(a.targetKg - a.weightKg) : 'maintain'}${a.targetKg !== a.weightKg ? ' kg' : ''})
- Wants to do: ${a.train ? PTL.train[a.train] : 'not given'}
- Goals (client's priority order): ${goalsOf(a).join(', ')}
- Training level: ${lvlOf(a)}
- Availability: ${a.daysPerWeek} days per week, ${a.sessionMin} minutes per session${known(a).offDays.length ? `, never on ${known(a).offDays.map(k => TDOW[k]).join(', ')}` : ''}
${known(a).race ? `- Running target: ${raceT(known(a).race)}\n` : ''}- Equipment / setup: ${PTL.setup[a.setup] || a.setup}
- Injuries / pain: ${inj}${a.injuryNote ? `\n  Client's note: "${a.injuryNote}"` : ''}
- Medical conditions: ${cond}${a.conditionNote ? `\n  Client's note: "${a.conditionNote}"` : ''}
- Diet: ${PTL.diet[a.diet] || a.diet} | Sleep: ${a.sleepHrs} hours/night | Job: ${PTL.job[a.job] || a.job}
- Habits: ${habitsLine(a)}${a.habitNote ? `\n  Client's note: "${a.habitNote}"` : ''}
- Assessment filled on: ${dt(P.submittedAt)}${P.updatedAt > P.submittedAt + 6e4 ? ` (last updated ${dt(P.updatedAt)})` : ''}`;
}
export const TDOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], TDOWH = ['Somvar', 'Mangalvar', 'Budhvar', 'Guruvar', 'Shukravar', 'Shanivar', 'Ravivar'];
export const dayH = k => tr(TDOWH[k]);
export const ymdT = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const nextMon = () => { const d = new Date(); d.setHours(0, 0, 0, 0); const k = (d.getDay() + 6) % 7; if (k) d.setDate(d.getDate() + 7 - k); return ymdT(d); };
export const tpBlank = () => ({ name: '', start: nextMon(), weeks: 1, note: '', days: TDOW.map(() => ({ rest: true, name: '', note: '', items: [] })) });
export const tpClone = p => JSON.parse(JSON.stringify({ name: p.name || '', start: p.start || nextMon(), weeks: +p.weeks || 1, note: p.note || '', days: TDOW.map((_, k) => { const d = (p.days || [])[k] || {}; return { rest: !!d.rest || !(d.items || []).length && d.rest !== false, name: d.name || '', note: d.note || '', items: (d.items || []).map(x => ({ ...x })) }; }) }));
/* a hidden repeat (client app v155: Barbell Row) → the exercise that stays */
const stay = id => (LIBS.raw.find(e => e.id === id) || {}).to || id, stayN = n => { const k = x => String(x || '').toLowerCase().replace(/[^a-z0-9]+/g, ''), e = LIBS.raw.find(r => r.to && r.hidden && k(r.name) === k(n)); return e ? rows().find(r => r.id === e.to && r.status !== 'deleted') || null : null; };
/* the name an exercise had before it was renamed (imgName) → the exercise; asked only when no shown name fits */
const oldN = n => { const k = x => String(x || '').toLowerCase().replace(/[^a-z0-9]+/g, ''), w = k(n); return w && rows().find(r => r.status !== 'deleted' && k(r.imgName) === w) || null; };
export const tpEx = x => { const L = rows(), nm = String(x.name || '').toLowerCase(); return (x.ex && L.find(r => r.id === stay(x.ex) && r.status !== 'deleted')) || (nm && L.find(r => r.status !== 'deleted' && r.name.toLowerCase() === nm)) || stayN(x.name) || oldN(x.name); };
export const tpRun = x => (x.k || (tpEx(x) || {}).k) === 'kt';
/* a run's distance and pace. km and pace alone = exactly that. kmMin / paceMax = the other end of a range (pace: the slower end). lim = what has no other end is a maximum: not further, not faster */
const kmLine = x => !x.km ? '' : x.kmMin && +x.kmMin < +x.km ? `${x.kmMin}–${x.km} km` : x.lim && !x.kmMin ? tr('{0} km tak', x.km) : `${x.km} km`;
const paceLine = x => !x.pace ? '' : x.paceMax && x.paceMax !== x.pace ? `pace ${x.pace}–${x.paceMax}/km` : x.lim && !x.paceMax ? tr('{0}/km se tez nahi', x.pace) : `pace ${x.pace}/km`;
export const paceSec = p => { const m = /^(\d{1,2}):([0-5]\d)$/.exec(p || ''); return m ? +m[1] * 60 + +m[2] : 0; };
export const tpLine = x => tpRun(x) ? [(+x.sets > 1 ? x.sets + ' × ' : '') + kmLine(x), paceLine(x), x.tgt || ''].filter(Boolean).join(' · ') : `${x.sets || 3} sets${x.tgt ? ' × ' + x.tgt : ''}`;
/* name → library row: exact (case / spaces / brackets ignored), then without the bracket, then a clear "contains" match */
export function tpMatch(n) {
  const k = x => String(x || '').toLowerCase().replace(/[^a-z0-9]+/g, ''), w = k(n); if (!w) return null;
  const pool = rows().filter(r => r.status !== 'deleted'), nb = x => k(String(x).replace(/\(.*?\)/g, ''));
  return pool.find(r => k(r.name) === w) || stayN(n) || oldN(n) || pool.find(r => nb(r.name) === nb(n) && !/\(/.test(r.name)) || pool.find(r => nb(r.name) === nb(n))
    || (c => c.length === 1 ? c[0] : null)(pool.filter(r => k(r.name).includes(w) || w.includes(k(r.name)) && k(r.name).length > 5));
}
export function tpCheck(v) {
  const e = [];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v.start)) e.push(tr('Start date chuno.'));
  if (!(v.weeks >= 1 && v.weeks <= 52)) e.push(tr('Hafte 1 se 52 ke beech rakho.'));
  if (!v.days.some(d => !d.rest && d.items.length)) e.push(tr('Kam se kam ek din me exercise jodo.'));
  v.days.forEach((d, k) => { if (d.rest) return; if (!d.items.length) e.push(`${tr('{0}: exercise jodo ya rest day banao.', dayH(k))}`);
    d.items.forEach(x => { const s = +x.sets; if (!(s >= 1 && s <= 20)) e.push(`${tr('{0} · {1}: sets 1 se 20 ke beech.', dayH(k), x.name)}`);
      if (x.km != null && x.km !== '' && !(+x.km >= 0.05 && +x.km <= 100)) e.push(`${tr('{0} · {1}: km 0.05 se 100 ke beech.', dayH(k), x.name)}`);
      if (x.pace && !/^\d{1,2}:[0-5]\d$/.test(x.pace)) e.push(`${tr('{0} · {1}: pace aise likho 6:30.', dayH(k), x.name)}`);
      if (x.kmMin && !(+x.kmMin >= .05 && +x.kmMin <= +x.km) || x.paceMax && !(paceSec(x.pace) && paceSec(x.paceMax) >= paceSec(x.pace))) e.push(`${tr('{0} · {1}: range ulti hai.', dayH(k), x.name)}`); }); });
  return [...new Set(e)];
}
/* the JSON inside an AI answer: the code block, or everything from the first { to the last }. Curly quotes and a comma too many (common after copying on a phone) are repaired */
export function aiJson(txt) {
  const t = String(txt), blocks = [...t.matchAll(/```(?:json)?([\s\S]*?)```/gi)].map(m => m[1]).sort((a, b) => b.length - a.length), cut = x => x.slice(x.indexOf('{'), x.lastIndexOf('}') + 1); let last;
  for (const x of [...blocks, t.replace(/```(json)?/gi, '')]) for (const f of [y => y, y => y.replace(/,\s*([}\]])/g, '$1'), y => y.replace(/[\u201c\u201d\u201e]/g, '"').replace(/[\u2018\u2019]/g, "'").replace(/\u00a0/g, ' ').replace(/,\s*([}\]])/g, '$1')])
    try { const j = JSON.parse(f(cut(x))); if (j && typeof j === 'object') return j; } catch (e) { last = e; }
  throw last || new Error('no json');
}
/* the AI's plan (JSON) → draft */
export function tpParse(txt) {
  const j = aiJson(txt);
  const v = tpBlank(); v.name = String(j.name || '').slice(0, 60); v.note = String(j.note || '').slice(0, 500); if (+j.weeks >= 1 && +j.weeks <= 52) v.weeks = Math.round(+j.weeks); if (/^\d{4}-\d{2}-\d{2}$/.test(j.start || '')) v.start = j.start;
  const miss = [], key = s => String(s || '').slice(0, 3).toLowerCase();
  (Array.isArray(j.days) ? j.days : []).forEach((d, n) => { const k = d.day ? TDOW.findIndex(x => x.toLowerCase() === key(d.day)) : n; if (k < 0 || k > 6) return;
    const items = (Array.isArray(d.items) ? d.items : []).slice(0, 30).map(x => { const r = tpMatch(x.name); if (!r) miss.push(String(x.name || '?'));
      const run = r ? r.k === 'kt' : !!(x.km || x.pace);
      return { ex: r ? r.id : null, name: r ? r.name : String(x.name || 'Exercise').slice(0, 60), muscle: r ? r.muscle : '', k: r ? r.k : run ? 'kt' : 'wr', sets: Math.max(1, Math.min(20, Math.round(+x.sets || (run ? 1 : 3)))),
        ...(run ? { km: +x.km > 0 ? +x.km : null, pace: /^\d{1,2}:[0-5]\d$/.test(x.pace || '') ? x.pace : '' } : { tgt: String(x.target || x.tgt || x.reps || '').slice(0, 30) }), note: String(x.note || '').slice(0, 200) }; });
    v.days[k] = { rest: !!d.rest || !items.length, name: String(d.name || '').slice(0, 40), note: String(d.note || '').slice(0, 200), items }; });
  return { v, miss, report: String(j.report || '').trim().slice(0, 2000) };
}
/* the JSON format + rules + exercise list, shared by the first-plan prompt and the weekly one */
export function tpFmt(start, report, x = {}) {
  const L = x.pool || rows(), names = LIBS.MUSCLES.map(mu => { const r = L.filter(x => x.muscle === mu && x.status !== 'deleted'); return r.length ? `${mu}: ${r.map(x => x.name).join(' | ')}` : ''; }).filter(Boolean).join('\n');
  return `${x.frame ? x.frame + '\n\n' : ''}REPLY FORMAT
First write 3–5 short lines in simple Hinglish explaining the plan for me. Then give ONLY this JSON in one code block:
{
  "name": "short plan name, e.g. Fat loss · Week 1",
  "start": "${start}",
  "weeks": 1,
  "note": "one or two lines for the client, simple Hinglish",${report ? `
  "report": "my message to the client about the week that just ended: simple Hinglish, warm but honest, 4-8 short lines, second person (aap), what went well, what to change, what to focus on next week. No markdown.",` : ''}
  "days": [
    { "day": "Mon", "name": "Chest + Triceps", "note": "optional", "items": [
      { "name": "<exact exercise name from the list>", "sets": 4, "target": "8-10 reps", "note": "optional, e.g. 40 kg" } ] },
    { "day": "Tue", "name": "Easy Run", "items": [ { "name": "Easy Run", "sets": 1, "km": 5, "pace": "6:45", "note": "conversational pace" } ] },
    { "day": "Wed", "rest": true, "note": "20 min easy walk" }
  ]
}
RULES
- One week only: "weeks": 1 and "start": "${start}" (a Monday). Give all 7 days, Mon to Sun. A rest day is { "day": "...", "rest": true }.
- Use ONLY exercise names exactly as written in the list below.
- Runs (Running list): give "km" and, if useful, "pace" as m:ss per km; "sets" = rounds (e.g. Intervals: sets 6, km 0.4).
- Other exercises: "target" like "8-10 reps", "12 reps", "30 sec", "10 min", max 30 characters. Put a suggested weight in "note" when you know the client's numbers.
- sets 1–20. Keep notes short.

EXERCISE LIST
${names}`;
}
/* the next week of a sent plan: the day after it ends, or the coming Monday if that is already past */
export function tpNextStart(cur) {
  const e = new Date((cur.start || nextMon()) + 'T00:00:00'); e.setDate(e.getDate() + (+cur.weeks || 1) * 7);
  const t = new Date(); t.setHours(0, 0, 0, 0); return e.getTime() >= t.getTime() ? ymdT(e) : nextMon();
}
/* More common Indian food (owner, 24 Dec 2026), after FOODS: the same fields and at the end what is in it, for allergies and dislikes ("pyaz" only where it cannot be left out).
   The numbers are home recipes added up from the Indian Food Composition Tables 2017: change them in arc-log-dev dev/foods_src.mjs, never here by hand */
const FOODS2 = [
  ['Paneer tikka', 'Gym', 'g', 261, 16.5, 2, 20.5, 100, 'paneer dahi shimla'], ['Chicken tikka', 'Gym', 'g', 188, 29, 0.7, 7, 150, 'dahi'], ['Chicken salad', 'Gym', 'katori', 191, 32, 3.5, 4.5, 1, 'tamatar dahi'], ['Sprouts salad', 'Gym', 'katori', 72, 6, 11.5, 0.6, 1, 'moong tamatar'],
  ['Paneer sandwich (brown bread)', 'Gym', 'piece', 277, 14.5, 28, 11.5, 1, 'gehun paneer tamatar'], ['Chicken sandwich (brown bread)', 'Gym', 'piece', 279, 28.5, 27.5, 5, 1, 'gehun dahi'], ['Egg sandwich (2 eggs, brown bread)', 'Gym', 'piece', 316, 19, 27.5, 13.5, 1, 'gehun anda tamatar'],
  ['Paneer roll (atta)', 'Gym', 'piece', 326, 15.5, 27, 17, 1, 'gehun paneer shimla'], ['Chicken roll (atta)', 'Gym', 'piece', 299, 29.5, 26, 7.5, 1, 'gehun shimla'], ['Egg roll (2 eggs, atta)', 'Gym', 'piece', 308, 17, 26.5, 14, 1, 'gehun anda'],
  ['Moong chilla (paneer stuffed)', 'Gym', 'piece', 176, 11, 15, 7.5, 2, 'moong dal paneer'], ['Oats besan chilla', 'Gym', 'piece', 140, 6.5, 19, 4.5, 2, 'oats besan chana dahi'], ['Overnight oats (dahi, kela)', 'Gym', 'katori', 270, 11, 41, 6.5, 1, 'oats dahi kela'],
  ['Soya pulao', 'Gym', 'plate', 343, 19, 53.5, 5.5, 1, 'chawal soya matar'], ['Chicken pulao', 'Gym', 'plate', 414, 33, 48.5, 8.5, 1, 'chawal'], ['Banana shake (no sugar)', 'Gym', 'glass', 250, 9, 35.5, 8, 1, 'doodh kela'], ['Peanut butter banana shake', 'Gym', 'glass', 345, 13, 38.5, 16, 1, 'doodh kela peanut'],
  ['Oats banana shake', 'Gym', 'glass', 346, 14, 50.5, 10, 1, 'doodh oats kela'], ['Sattu shake (doodh)', 'Gym', 'glass', 249, 14.5, 26.5, 9, 1, 'doodh sattu chana'],
  ['Tandoori roti', 'Anaaj', 'piece', 144, 5, 29, 0.7, 1, 'gehun'], ['Missi roti', 'Anaaj', 'piece', 135, 6, 21.5, 2.5, 2, 'gehun besan chana'], ['Makki roti', 'Anaaj', 'piece', 143, 3.5, 26, 2.5, 2, 'corn'], ['Ragi roti', 'Anaaj', 'piece', 121, 2.5, 23.5, 1.5, 2, 'ragi'],
  ['Rajgira roti (vrat)', 'Anaaj', 'piece', 123, 4, 20, 2.5, 2, 'aloo'], ['Kuttu roti (vrat)', 'Anaaj', 'piece', 125, 2.5, 27, 1.5, 2, 'aloo'], ['Methi thepla', 'Anaaj', 'piece', 127, 4, 18, 4, 2, 'gehun besan chana methi dahi'], ['Gobi paratha', 'Anaaj', 'piece', 191, 5, 26.5, 7, 1, 'gehun gobhi'],
  ['Mooli paratha', 'Anaaj', 'piece', 195, 4.5, 28.5, 6.5, 1, 'gehun mooli'], ['Methi paratha', 'Anaaj', 'piece', 182, 5, 26, 6, 1, 'gehun methi'], ['Sattu paratha', 'Anaaj', 'piece', 264, 10, 39, 7, 1, 'gehun sattu chana'], ['Dal paratha', 'Anaaj', 'piece', 232, 8, 34, 6.5, 1, 'gehun chana dal'],
  ['Litti (sattu)', 'Anaaj', 'piece', 192, 7.5, 29.5, 4.5, 2, 'gehun sattu chana ghee'], ['Matar pulao', 'Anaaj', 'plate', 315, 8.5, 54.5, 6.5, 1, 'chawal matar'], ['Veg pulao', 'Anaaj', 'plate', 306, 7, 53, 6.5, 1, 'chawal matar gajar beans'], ['Lemon rice', 'Anaaj', 'plate', 324, 8, 50.5, 9.5, 1, 'chawal peanut chana dal'], ['Curd rice / dahi chawal', 'Anaaj', 'plate', 295, 8.5, 46, 8, 1, 'chawal dahi'],
  ['Bisi bele bath', 'Anaaj', 'plate', 314, 11.5, 52, 6, 1, 'chawal toor dal beans gajar matar ghee'], ['Millet kutki / kodo (cooked)', 'Anaaj', 'g', 114, 3.5, 21.5, 1.5, 150, ''], ['Masala khichdi (veg)', 'Anaaj', 'katori', 200, 8, 33, 3.5, 2, 'chawal moong dal gajar matar gobhi tamatar'],
  ['Bajra khichdi', 'Anaaj', 'katori', 183, 7.5, 27, 5, 2, 'bajra moong dal ghee'], ['Sabudana khichdi (vrat)', 'Anaaj', 'plate', 329, 4, 55.5, 11, 1, 'sabudana peanut aloo'], ['Murmura (dry)', 'Anaaj', 'g', 362, 7.5, 77.5, 1.5, 30, 'chawal'],
  ['Uttapam (pyaz, tamatar)', 'Nashta', 'piece', 189, 5.5, 33, 3.5, 2, 'chawal urad dal tamatar pyaz'], ['Ragi dosa', 'Nashta', 'piece', 152, 4, 25, 3.5, 2, 'ragi chawal urad dal'], ['Moong dosa / pesarattu', 'Nashta', 'piece', 139, 7.5, 18.5, 3.5, 2, 'moong chawal'],
  ['Rava idli', 'Nashta', 'piece', 85, 2.5, 14.5, 1.5, 3, 'suji gehun dahi'], ['Ragi idli', 'Nashta', 'piece', 56, 2, 11, 0.3, 3, 'ragi chawal urad dal'], ['Appam', 'Nashta', 'piece', 133, 2.5, 22.5, 3.5, 2, 'chawal nariyal'], ['Puttu', 'Nashta', 'piece', 257, 5, 44, 6.5, 1, 'chawal nariyal'],
  ['Ven pongal', 'Nashta', 'plate', 295, 9.5, 45, 8, 1, 'chawal moong dal kaju ghee'], ['Veg daliya', 'Nashta', 'plate', 282, 11, 44, 6, 1, 'daliya gehun moong dal gajar matar beans'],
  ['Seviyan upma', 'Nashta', 'plate', 255, 7, 41, 6.5, 1, 'gehun gajar matar'], ['Masala oats (veg)', 'Nashta', 'plate', 243, 10, 34.5, 7.5, 1, 'oats gajar matar tamatar'], ['Ragi porridge (doodh)', 'Nashta', 'katori', 167, 6.5, 24, 5, 1, 'ragi doodh'],
  ['Thalipeeth', 'Nashta', 'piece', 230, 7, 34, 7, 1, 'jowar bajra besan chana gehun pyaz'], ['Handvo', 'Nashta', 'piece', 182, 6.5, 24.5, 6, 2, 'chawal toor dal chana lauki dahi til'], ['Aloo poha', 'Nashta', 'plate', 301, 6.5, 47.5, 9, 1, 'poha aloo peanut'],
  ['Moong dal (cooked)', 'Dal', 'katori', 145, 8.5, 19, 3.5, 1, 'moong dal tamatar'], ['Masoor dal (cooked)', 'Dal', 'katori', 151, 9, 20.5, 3.5, 1, 'masoor dal tamatar'], ['Toor / arhar dal (cooked)', 'Dal', 'katori', 147, 8, 20, 3.5, 1, 'toor dal tamatar'],
  ['Chana dal (cooked)', 'Dal', 'katori', 156, 8.5, 18.5, 5, 1, 'chana dal tamatar'], ['Urad dal (cooked)', 'Dal', 'katori', 144, 8, 18.5, 3.5, 1, 'urad dal tamatar'], ['Dal palak', 'Dal', 'katori', 144, 8, 18, 4, 1, 'toor dal palak tamatar'], ['Lauki chana dal', 'Dal', 'katori', 137, 7, 16, 4.5, 1, 'chana dal lauki tamatar'],
  ['Kulthi dal (cooked)', 'Dal', 'katori', 145, 7.5, 20.5, 3, 1, 'kulthi dal tamatar'], ['Lobia curry', 'Dal', 'katori', 178, 9, 24, 4.5, 1, 'tamatar lobia'], ['Matki usal', 'Dal', 'katori', 174, 8.5, 23.5, 5, 1, 'tamatar matki'],
  ['Kala chana curry', 'Dal', 'katori', 171, 8.5, 19.5, 6, 1, 'tamatar chana'], ['Ghugni / safed matar', 'Dal', 'katori', 178, 9, 23.5, 5, 1, 'tamatar matar pyaz'], ['Kadhi (besan, dahi)', 'Dal', 'katori', 136, 5.5, 10.5, 7.5, 1, 'besan chana dahi'], ['Rasam', 'Dal', 'katori', 54, 1.5, 6.5, 2, 1, 'toor dal tamatar'],
  ['Sattu (powder)', 'Dal', 'g', 348, 23, 49.5, 5.5, 40, 'sattu chana'],
  ['Soya doodh / soy milk', 'Doodh', 'ml', 38, 3.5, 1.5, 2, 250, 'soya'], ['Haldi doodh (no sugar)', 'Doodh', 'glass', 116, 6, 9.5, 6, 1, 'doodh'], ['Lassi (salted)', 'Doodh', 'glass', 90, 4.5, 7, 4.5, 1, 'dahi'], ['Hung curd / chakka dahi', 'Doodh', 'g', 110, 6.5, 6, 6.5, 100, 'dahi'],
  ['Egg bhurji (2 eggs)', 'Non-veg', 'piece', 206, 13, 4, 14.5, 1, 'anda tamatar'], ['Egg curry (2 eggs)', 'Non-veg', 'katori', 225, 13.5, 6, 16, 1, 'anda tamatar'], ['Chicken keema', 'Non-veg', 'katori', 241, 24.5, 4, 14, 1, 'tamatar'], ['Chicken stew (nariyal)', 'Non-veg', 'katori', 259, 21, 7, 16.5, 1, 'aloo gajar nariyal'],
  ['Mutton keema', 'Non-veg', 'katori', 225, 23, 4, 13, 1, 'tamatar'], ['Fish tawa fry (rohu)', 'Non-veg', 'g', 167, 23.5, 0, 8, 150, ''], ['Bangda / mackerel fish curry', 'Non-veg', 'katori', 194, 24.5, 2, 9.5, 1, 'nariyal'], ['Prawn curry (jhinga)', 'Non-veg', 'katori', 199, 22, 3.5, 9.5, 1, 'nariyal tamatar'],
  ['Aloo gobhi', 'Sabzi', 'katori', 116, 3, 12.5, 5.5, 1, 'tamatar aloo gobhi'], ['Aloo matar', 'Sabzi', 'katori', 134, 4.5, 16.5, 5, 1, 'tamatar aloo matar'], ['Aloo methi', 'Sabzi', 'katori', 114, 3.5, 12, 5.5, 1, 'aloo methi'], ['Aloo palak', 'Sabzi', 'katori', 118, 3, 12.5, 6, 1, 'aloo palak'],
  ['Gobhi sabzi', 'Sabzi', 'katori', 88, 3.5, 5, 5.5, 1, 'tamatar gobhi'], ['Patta gobhi matar', 'Sabzi', 'katori', 89, 3.5, 6.5, 5, 1, 'gobhi matar'], ['Gajar matar', 'Sabzi', 'katori', 112, 4, 11, 5.5, 1, 'gajar matar'], ['Baingan bharta', 'Sabzi', 'katori', 109, 3, 8.5, 6.5, 1, 'baingan tamatar pyaz'],
  ['Karela sabzi', 'Sabzi', 'katori', 92, 2, 6, 6.5, 1, 'karela'], ['Kaddu sabzi', 'Sabzi', 'katori', 80, 1, 6, 5.5, 1, 'kaddu'], ['Tinda sabzi', 'Sabzi', 'katori', 76, 2, 4.5, 5.5, 1, 'tamatar tinda'], ['Parwal sabzi', 'Sabzi', 'katori', 101, 2, 8.5, 6.5, 1, 'parwal aloo'],
  ['Beans poriyal (nariyal)', 'Sabzi', 'katori', 94, 3, 4, 7.5, 1, 'beans nariyal'], ['Cabbage thoran (nariyal)', 'Sabzi', 'katori', 102, 2, 4.5, 8, 1, 'gobhi nariyal'], ['Avial', 'Sabzi', 'katori', 139, 3, 10.5, 9, 1, 'kela gajar beans kaddu nariyal dahi'],
  ['Shimla mirch aloo', 'Sabzi', 'katori', 102, 2, 10.5, 5.5, 1, 'shimla aloo'], ['Gwar phali sabzi', 'Sabzi', 'katori', 92, 4, 6, 5.5, 1, 'gwar tamatar'], ['Kathal sabzi', 'Sabzi', 'katori', 108, 3, 6.5, 7.5, 1, 'tamatar kathal'], ['Arbi sabzi', 'Sabzi', 'katori', 152, 3.5, 19.5, 6, 1, 'arbi'],
  ['Sarson saag', 'Sabzi', 'katori', 131, 6.5, 8.5, 7, 1, 'sarson palak corn ghee'], ['Mushroom matar', 'Sabzi', 'katori', 115, 7, 9, 5.5, 1, 'tamatar mushroom matar'], ['Soya bhurji', 'Sabzi', 'katori', 165, 16, 13, 5.5, 1, 'soya tamatar'], ['Tofu bhurji', 'Sabzi', 'katori', 149, 11, 5, 10.5, 1, 'soya tamatar'],
  ['Matar paneer', 'Sabzi', 'katori', 221, 12.5, 7.5, 15.5, 1, 'tamatar paneer matar'], ['Kadhai paneer', 'Sabzi', 'katori', 241, 12, 5.5, 18.5, 1, 'paneer shimla tamatar pyaz'], ['Nashpati / pear', 'Fal', 'piece', 57, 0.6, 12, 0.5, 1, ''], ['Chikoo / sapota', 'Fal', 'piece', 58, 0.7, 11, 1, 1, ''], ['Ananas / pineapple', 'Fal', 'g', 43, 0.5, 9.5, 0.2, 150, ''], ['Mausambi / sweet lime', 'Fal', 'piece', 41, 1, 8, 0.3, 1, ''], ['Litchi', 'Fal', 'piece', 5, 0.1, 1.1, 0, 8, ''],
  ['Jamun', 'Fal', 'g', 56, 0.8, 12.5, 0.2, 100, ''], ['Amla', 'Fal', 'piece', 10, 0.1, 1.8, 0.1, 1, ''], ['Aloo bukhara / plum', 'Fal', 'piece', 34, 0.4, 7.5, 0.2, 2, ''], ['Kharbuja / musk melon', 'Fal', 'g', 23, 0.4, 4, 0.3, 200, ''], ['Sitaphal / custard apple', 'Fal', 'piece', 99, 1.5, 20.5, 0.7, 1, ''],
  ['Strawberry', 'Fal', 'g', 25, 1, 3.5, 0.6, 150, ''], ['Ber', 'Fal', 'g', 49, 1.5, 9.5, 0.3, 100, ''], ['Kiwi', 'Fal', 'piece', 33, 0.6, 6.5, 0.7, 1, ''], ['Kathal pakka / jackfruit', 'Fal', 'g', 72, 2.5, 14, 0.1, 100, 'kathal'], ['Kishmish / raisins', 'Fal', 'g', 297, 3, 69, 0.3, 15, ''],
  ['Pista', 'Nuts', 'g', 539, 23.5, 16, 42.5, 15, 'pista'], ['Til / sesame seeds', 'Nuts', 'tbsp', 47, 2, 1, 3.9, 1, 'til'], ['Kaddu beej / pumpkin seeds', 'Nuts', 'tbsp', 57, 2.4, 1.5, 4.6, 1, ''], ['Surajmukhi beej / sunflower seeds', 'Nuts', 'tbsp', 53, 2.1, 0.6, 4.7, 1, ''],
  ['Nariyal / coconut (fresh)', 'Nuts', 'g', 409, 4, 6.5, 41.5, 20, 'nariyal'],
  ['Bhutta / corn (boiled)', 'Snacks', 'g', 97, 4, 16.5, 1.5, 100, 'corn'], ['Chana chaat', 'Snacks', 'katori', 133, 8, 19.5, 2, 1, 'chana tamatar pyaz'], ['Bhel (murmura, no sev)', 'Snacks', 'plate', 195, 5.5, 32, 4.5, 1, 'chawal peanut aloo tamatar pyaz'], ['Khakhra', 'Snacks', 'piece', 78, 2, 13, 2, 2, 'gehun'],
  ['Hari chutney (dhaniya, pudina)', 'Snacks', 'tbsp', 4, 0.4, 0.2, 0.1, 1, ''], ['Nariyal chutney', 'Snacks', 'tbsp', 48, 0.8, 1.5, 4.3, 2, 'nariyal chana dal'],
  ['Peanut chutney', 'Snacks', 'tbsp', 46, 1.9, 1.4, 3.7, 2, 'peanut'], ['Sattu drink (no sugar)', 'Drinks', 'glass', 124, 8, 18, 2, 1, 'sattu chana'], ['Nimbu paani (no sugar)', 'Drinks', 'glass', 5, 0.1, 1, 0, 1, '']
];
/* Only healthy food (owner, 24 Dec: he makes diets from this list): nothing fried, no sweets, sugar, maida, biscuits, namkeen or pickles. A diet with a food that is no longer here keeps it with its own numbers.
   Indian food list: [name, group, unit, kcal, protein, carbs, fat, usual qty]; values per 100 for g / ml, else per 1 unit. Approximate. */
export const FOODS = [
  ['Roti (atta, plain)', 'Anaaj', 'piece', 85, 3, 18, 0.5, 2], ['Roti (ghee laga)', 'Anaaj', 'piece', 120, 3, 18, 4.5, 2], ['Bajra / jowar roti', 'Anaaj', 'piece', 110, 3, 21, 1.5, 2],
  ['Paratha (plain)', 'Anaaj', 'piece', 180, 4, 25, 7, 1], ['Aloo paratha', 'Anaaj', 'piece', 260, 6, 36, 10, 1], ['Paneer paratha', 'Anaaj', 'piece', 290, 11, 30, 13, 1],
  ['Chawal (white, cooked)', 'Anaaj', 'g', 130, 2.7, 28, 0.3, 150], ['Brown rice (cooked)', 'Anaaj', 'g', 112, 2.6, 23.5, 0.9, 150], ['Jeera rice', 'Anaaj', 'g', 160, 3, 28, 4, 150],
  ['Khichdi', 'Anaaj', 'katori', 200, 7, 32, 5, 1], ['Poha', 'Nashta', 'plate', 250, 5, 42, 7, 1, 'poha peanut'], ['Upma', 'Nashta', 'plate', 250, 6, 36, 9, 1],
  ['Idli', 'Nashta', 'piece', 58, 2, 12, 0.2, 3], ['Dosa (plain)', 'Nashta', 'piece', 170, 4, 28, 4.5, 1], ['Masala dosa', 'Nashta', 'piece', 300, 6, 42, 12, 1],
  ['Besan chilla', 'Nashta', 'piece', 120, 6, 14, 4, 2], ['Moong dal chilla', 'Nashta', 'piece', 110, 7, 14, 3, 2], ['Dhokla', 'Nashta', 'piece', 40, 1.6, 6.5, 1, 4],
  ['Oats (dry)', 'Anaaj', 'g', 389, 16.9, 66, 6.9, 40], ['Daliya (dry)', 'Anaaj', 'g', 342, 12, 76, 1.3, 40], ['Muesli (dry)', 'Anaaj', 'g', 380, 10, 66, 8, 40, 'gehun oats badam kaju kishmish'], ['Bread (brown)', 'Anaaj', 'slice', 75, 3, 13, 1, 2], ['Quinoa (cooked)', 'Anaaj', 'g', 120, 4.4, 21, 1.9, 150],
  ['Aloo (boiled)', 'Anaaj', 'g', 87, 1.9, 20, 0.1, 100], ['Shakarkandi (boiled)', 'Anaaj', 'g', 90, 2, 21, 0.1, 150],
  ['Dal (cooked, tadka)', 'Dal', 'katori', 150, 9, 22, 3, 1], ['Rajma (cooked)', 'Dal', 'katori', 210, 11, 30, 5, 1], ['Chole (cooked)', 'Dal', 'katori', 240, 11, 32, 7, 1],
  ['Sambar', 'Dal', 'katori', 130, 6, 18, 4, 1], ['Kala chana (boiled)', 'Dal', 'g', 160, 9, 27, 2.6, 100], ['Moong sprouts', 'Dal', 'g', 50, 4.5, 8, 0.4, 100],
  ['Soya chunks (dry)', 'Dal', 'g', 345, 52, 33, 0.5, 30], ['Tofu', 'Dal', 'g', 76, 8, 1.9, 4.8, 100], ['Roasted chana', 'Dal', 'g', 370, 20, 58, 5, 30],
  ['Doodh (toned)', 'Doodh', 'ml', 58, 3.1, 4.7, 3, 250], ['Doodh (full cream)', 'Doodh', 'ml', 88, 3.2, 4.8, 6.5, 250], ['Doodh (skimmed)', 'Doodh', 'ml', 35, 3.4, 5, 0.1, 250],
  ['Dahi / curd', 'Doodh', 'g', 60, 3, 4.5, 3, 100], ['Greek yogurt (low fat)', 'Doodh', 'g', 70, 10, 4, 1.5, 100], ['Paneer', 'Doodh', 'g', 265, 18, 1.2, 20.8, 100],
  ['Paneer (low fat)', 'Doodh', 'g', 200, 24, 4, 9, 100], ['Chaas / buttermilk', 'Doodh', 'glass', 40, 2, 3, 1.5, 1], ['Raita', 'Doodh', 'katori', 90, 4, 7, 5, 1],
  ['Anda (whole, boiled)', 'Non-veg', 'piece', 72, 6.3, 0.4, 4.8, 2], ['Egg white', 'Non-veg', 'piece', 17, 3.6, 0.2, 0.1, 4], ['Omelette (2 eggs)', 'Non-veg', 'piece', 190, 13, 1, 15, 1],
  ['Chicken breast (cooked)', 'Non-veg', 'g', 165, 31, 0, 3.6, 150], ['Chicken curry', 'Non-veg', 'katori', 240, 22, 6, 14, 1], ['Fish (cooked)', 'Non-veg', 'g', 140, 20, 0, 6, 150],
  ['Fish curry', 'Non-veg', 'katori', 200, 20, 5, 11, 1], ['Mutton curry', 'Non-veg', 'katori', 300, 22, 6, 21, 1], ['Tuna (canned, in water)', 'Non-veg', 'g', 116, 26, 0, 1, 100],
  ['Prawns (cooked)', 'Non-veg', 'g', 99, 24, 0.2, 0.3, 100], ['Chicken biryani', 'Non-veg', 'plate', 500, 25, 60, 18, 1],
  ['Mixed veg sabzi', 'Sabzi', 'katori', 120, 3, 12, 7, 1], ['Aloo sabzi', 'Sabzi', 'katori', 170, 3, 22, 8, 1], ['Bhindi sabzi', 'Sabzi', 'katori', 130, 3, 12, 8, 1],
  ['Lauki / tori sabzi', 'Sabzi', 'katori', 90, 2, 9, 5, 1], ['Palak paneer', 'Sabzi', 'katori', 260, 13, 8, 20, 1], ['Paneer bhurji', 'Sabzi', 'katori', 280, 17, 6, 21, 1],
  ['Soya chunks sabzi', 'Sabzi', 'katori', 200, 18, 14, 8, 1], ['Salad (kheera, tamatar, pyaz)', 'Sabzi', 'katori', 30, 1.2, 6, 0.2, 1], ['Veg biryani', 'Sabzi', 'plate', 400, 9, 60, 13, 1],
  ['Kela / banana', 'Fal', 'piece', 105, 1.3, 27, 0.4, 1], ['Seb / apple', 'Fal', 'piece', 95, 0.5, 25, 0.3, 1], ['Santra / orange', 'Fal', 'piece', 62, 1.2, 15, 0.2, 1],
  ['Amrood / guava', 'Fal', 'piece', 68, 2.6, 14, 1, 1], ['Papita / papaya', 'Fal', 'g', 43, 0.5, 11, 0.3, 150], ['Tarbooz / watermelon', 'Fal', 'g', 30, 0.6, 7.6, 0.2, 200],
  ['Anaar / pomegranate', 'Fal', 'g', 83, 1.7, 19, 1.2, 100], ['Aam / mango', 'Fal', 'g', 60, 0.8, 15, 0.4, 150], ['Angoor / grapes', 'Fal', 'g', 69, 0.7, 18, 0.2, 100], ['Khajoor / dates', 'Fal', 'piece', 28, 0.2, 7.5, 0, 2],
  ['Badam / almond', 'Nuts', 'piece', 7, 0.25, 0.25, 0.6, 10], ['Akhrot / walnut (half)', 'Nuts', 'piece', 13, 0.3, 0.3, 1.3, 4], ['Kaju / cashew', 'Nuts', 'piece', 9, 0.3, 0.5, 0.7, 6],
  ['Peanuts (roasted)', 'Nuts', 'g', 585, 24, 21, 50, 30], ['Peanut butter', 'Nuts', 'tbsp', 95, 4, 3.2, 8, 1], ['Chia seeds', 'Nuts', 'tbsp', 58, 2, 5, 3.7, 1],
  ['Alsi / flax seeds', 'Nuts', 'tbsp', 53, 1.8, 2.9, 4.2, 1], ['Makhana', 'Nuts', 'g', 350, 9.7, 77, 0.1, 25],
  ['Veg sandwich', 'Snacks', 'piece', 250, 7, 35, 9, 1], ['Chai (doodh, no sugar)', 'Drinks', 'cup', 42, 2, 3, 2.4, 1], ['Coffee (doodh, no sugar)', 'Drinks', 'cup', 52, 3, 3.5, 3, 1], ['Black coffee / green tea', 'Drinks', 'cup', 2, 0.3, 0, 0, 1],
  ['Nariyal paani', 'Drinks', 'glass', 45, 0.5, 9, 0.5, 1], ['Shahad / honey', 'Drinks', 'tsp', 21, 0, 5.7, 0, 1], ['Gud / jaggery', 'Drinks', 'g', 383, 0.4, 98, 0.1, 10],
  ['Ghee', 'Ghee / oil', 'tsp', 45, 0, 0, 5, 1], ['Oil (any)', 'Ghee / oil', 'tsp', 45, 0, 0, 5, 1], ['Whey protein', 'Supplement', 'scoop', 120, 24, 3, 1.5, 1]
].concat(FOODS2).map(([n, g, u, kcal, p, c, f, q, has]) => ({ n, g, u, m: [kcal, p, c, f], q, ...(has == null ? {} : { c: has }) })).map((x, i, L) => [x.g === 'Gym' ? -1 : L.findIndex(y => y.g === x.g), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
export const FGROUPS = [...new Set(FOODS.map(x => x.g))], DUNITS = ['piece', 'g', 'ml', 'katori', 'plate', 'glass', 'cup', 'slice', 'tbsp', 'tsp', 'scoop'];
export const perOf = u => u === 'g' || u === 'ml' ? 100 : 1;
export const fkey = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
export const foodBy = n => { const k = fkey(n); return k ? FOODS.find(x => fkey(x.n) === k) || FOODS.find(x => x.n.split(' / ').concat(x.n.replace(/\(.*?\)/g, '')).some(y => fkey(y) === k)) || null : null; };
export const r1 = v => Math.round((+v || 0) * 10) / 10;
/* an item's macros from its per-unit base m = [kcal, p, c, f] */
export const itCalc = x => { const k = (+x.q || 0) / perOf(x.u), m = x.m || [0, 0, 0, 0]; return { kcal: Math.round(m[0] * k), p: r1(m[1] * k), c: r1(m[2] * k), f: r1(m[3] * k) }; };
export const itFood = (fd, q) => ({ n: fd.n, u: fd.u, q: q ?? fd.q, m: fd.m.slice() });
export const DMEALS = [['Breakfast', '08:00'], ['Mid-morning', '11:00'], ['Lunch', '13:30'], ['Evening snack', '17:00'], ['Pre-workout', '18:00'], ['Post-workout', '20:00'], ['Dinner', '21:00'], ['Bedtime', '22:30']];
export const dpBlank = () => ({ name: '', note: '', tg: { kcal: '', p: '', c: '', f: '' }, meals: [] });
/* a sent plan → editable draft (per-unit base macros rebuilt from each item) */
export const dpClone = p => JSON.parse(JSON.stringify({ name: p.name || '', note: p.note || '', tg: { kcal: (p.tg || {}).kcal ?? '', p: (p.tg || {}).p ?? '', c: (p.tg || {}).c ?? '', f: (p.tg || {}).f ?? '' },
  meals: (p.meals || []).map(m => ({ name: m.name || '', time: m.time || '', note: m.note || '', opts: (m.opts || []).map(o => ({ note: o.note || '', items: (o.items || []).map(x => {
    if (x.m) return { n: x.n, q: x.q, u: x.u, m: x.m }; const k = (+x.q || 0) / perOf(x.u) || 1; return { n: x.n, q: +x.q || 0, u: x.u || 'piece', m: [+x.kcal / k || 0, +x.p / k || 0, +x.c / k || 0, +x.f / k || 0] }; }) })) })) }));
export const dpSum = items => items.reduce((t, x) => { const s = itCalc(x); return { kcal: t.kcal + s.kcal, p: t.p + s.p, c: t.c + s.c, f: t.f + s.f }; }, { kcal: 0, p: 0, c: 0, f: 0 });
export const dayTot = v => v.meals.reduce((t, m) => { const s = dpSum((m.opts[0] || { items: [] }).items); return { kcal: t.kcal + s.kcal, p: t.p + s.p, c: t.c + s.c, f: t.f + s.f }; }, { kcal: 0, p: 0, c: 0, f: 0 });
/* goal and target weight say the opposite of each other: the weight stays and the coach asks the client. A goal the coach chose himself wins over the target */
export const goalClash = (g, d) => g === 'fatloss' && d > 1.5 || g === 'gain' && d < -1.5;
/* which way the weight should go: -1 down, 0 stay, 1 up. A reached target changes nothing by itself (owner, 23 Dec: he is told and decides). The coach's direction first, then health (nobody underweight, growing, pregnant or without periods is put on less food), then target weight and goal */
export function dpWay(a, dir) {
  a = known(a);
  const w = +a.weightKg, t = +a.targetKg || w, m = a.heightCm / 100, bmi = m ? w / (m * m) : 22, g = dir && dir.goal && dir.goal !== 'auto' ? dir.goal : (a.goals && a.goals[0]) || a.goal || 'general', wm = womanOf(a, dir);
  if (dir && dir.way && dir.way !== 'auto') return { down: -1, same: 0, up: 1 }[dir.way] || 0;
  if (bmi && bmi < 18.5) return 1; if (wm.baby || wm.period && bmi < 25 && !(a.conditions || []).includes('pcos') || +a.age < 18 && bmi < 25) return t > w + 1 || g === 'muscle' || g === 'gain' ? 1 : 0; if (goalClash(g, t - (+a.startKg || w))) return !(dir && dir.goal === g) ? 0 : g === 'gain' ? (bmi < 30 ? 1 : 0) : bmi >= 20 ? -1 : 0; if (a.hit) return a.hit;
  if (t < w - 1.5) return -1; if (t > w + 1.5) return bmi >= (g === 'gain' ? 30 : 27) ? 0 : 1; if (g === 'gain') return bmi < 27 ? 1 : 0; return g === 'fatloss' && bmi >= 23 ? -1 : g === 'muscle' && bmi < 25 ? 1 : 0;
}
/* daily targets from the assessment: Mifflin-St Jeor BMR × activity, then less or more by the way the weight should go. Never below BMR or 1200 / 1500 kcal.
   Protein by a sensible body weight (a very heavy body does not need 2 g for each kg) and by what the diet can really give. f = the diet form, dir = the coach's direction */
export function dpTargets(a, f, dir) {
  a = known(a); f = dietFormOf(f, dir); const own = ownKcal(dir), prot = dir && { low: .8, high: 1.2 }[dir.prot] || 1;
  const w = +a.weightKg, h = +a.heightCm, age = +a.age; if (!(w && h && age)) return null;
  const bmr = 10 * w + 6.25 * h - 5 * age + (a.gender === 'Male' ? 5 : a.gender === 'Female' ? -161 : -78), bmi = w / (h / 100) ** 2, lv = { beginner: 0, intermediate: 1, advanced: 2 }[a.level] ?? 0;
  const days = Math.min(6, dir && +dir.days > 0 ? +dir.days : +a.daysPerWeek || 0), act = Math.min(1.75, (a.job === 'active' ? 1.35 : 1.2) + Math.min(0.4, days * 0.05 * Math.min(1.4, Math.max(.5, (+a.sessionMin || 45) / 50)))), tdee = bmr * act;
  const g = dir && dir.goal && dir.goal !== 'auto' ? dir.goal : (a.goals && a.goals[0]) || a.goal || 'general', way = dpWay(a, dir), runs = g === 'stamina' || g === 'marathon';
  const by = way < 0 ? (runs || g === 'muscle' ? -.12 : bmi >= 30 ? -.22 : bmi >= 25 ? -.2 : -.15) : way > 0 ? (g === 'gain' ? (bmi >= 25 ? .08 : bmi < 20 ? .2 : .15) : bmi >= 25 ? .05 : [.15, .1, .07][lv]) : runs ? .05 : 0;
  const floor = Math.ceil(Math.max(bmr, a.gender === 'Male' ? 1500 : 1200) / 10) * 10, kcal = own || Math.max(floor, Math.round(tdee * (1 + by) / 10) * 10);
  const type = (f && f.diet) || a.diet || 'veg', whey = !!(f && (f.supps || []).includes('whey')), plant = type === 'veg' || type === 'vegan', kidney = /kidney|gurd|creatinine|dialysis/i.test(`${a.conditionNote || ''} ${a.injuryNote || ''}`);
  const ref = Math.min(w, Math.max(+a.targetKg || w, w * .75) + 10, 27 * (h / 100) ** 2), pk = kidney ? .8 : way || g === 'muscle' || g === 'fatloss' ? (plant && !whey ? 1.6 : plant ? 1.7 : 1.8) : plant && !whey ? 1.4 : 1.6;
  const share = plant && !whey ? (type === 'vegan' ? .2 : .22) : type === 'egg' && !whey || f && f.budget === 'low' ? .26 : .32, p = Math.round(Math.min(pk * ref * (kidney ? Math.min(1, prot) : prot), kidney ? Infinity : 2.2 * ref, kcal * share * Math.max(1, prot) / 4)), fp = plant || type === 'egg' ? .28 : .25, ff = Math.round(kcal * fp / 9), c = Math.max(0, Math.round((kcal - p * 4 - ff * 9) / 4));
  const real = Math.round((kcal / tdee - 1) * 100);
  return { kcal, p, c, f: ff, floor, fp, way, why: own ? tr('Body ko roz lagbhag {0} kcal chahiye. Aapne {1} kcal chuna hai. Protein {2} g.', Math.round(tdee), own, p) : tr('Body ko roz lagbhag {0} kcal chahiye (BMR {1} × {2}). Weight {3} hai, isliye {4}. Protein {5} g.', Math.round(tdee), Math.round(bmr), act.toFixed(2), way < 0 ? tr('kam karna') : way > 0 ? tr('badhana') : tr('barabar rakhna'), real ? `${real > 0 ? '+' : '−'}${Math.abs(real)}%` : tr('utni hi'), p) };
}
/* v101: a sabzi / curry / dal is eaten with roti, rice or something like it, so an option with one needs one of those too */
export const DP_SIDE = /sabzi|sabji|bhaji|bhurji|curry|kadhi|usal|ghugni|rasam|\bsaag\b|bharta|poriyal|thoran|\bdal\b|rajma|chole|sambar|palak paneer|korma|masala$/i;
export const DP_BASE = /roti|chapati|phulka|paratha|parantha|chawal|rice|khichdi|idli|dosa|uttapam|appam|chilla|bread|toast|quinoa|\bpav\b|naan|kulcha|puri|poori|thepla|bhakri|biryani|pulao|daliya|millet|bajra|jowar|ragi|litti|pongal|bisi bele|puttu|handvo|khakhra|thalipeeth|seviyan|oats|roll \(/i;
export const dpSide = x => { const fd = foodBy(x.n); if (fd) return (fd.g === 'Sabzi' && !/salad|biryani/i.test(fd.n)) || /curry|^dal |rajma|chole|sambar/i.test(fd.n) || fd.g === 'Dal' && /\bdal\b|kadhi|usal|ghugni|rasam/i.test(fd.n); return DP_SIDE.test(x.n) && !DP_BASE.test(x.n); };
export const dpBase = x => DP_BASE.test(x.n) || /pav bhaji|sandwich|pizza|maggi/i.test(x.n);
export function dpCheck(v) {
  const e = [], tg = v.tg, n = x => x === '' || x == null ? NaN : +x;
  if (!(n(tg.kcal) >= 800 && n(tg.kcal) <= 6000)) e.push(tr('Calories 800 se 6000 ke beech rakho.'));
  if (!(n(tg.p) >= 20 && n(tg.p) <= 400)) e.push(tr('Protein 20 se 400 g ke beech rakho.'));
  if (!(n(tg.c) >= 0 && n(tg.c) <= 900)) e.push(tr('Carbs 0 se 900 g ke beech rakho.'));
  if (!(n(tg.f) >= 10 && n(tg.f) <= 300)) e.push(tr('Fat 10 se 300 g ke beech rakho.'));
  if (!v.meals.length) e.push(tr('Kam se kam ek meal jodo.'));
  v.meals.forEach((m, i) => { const nm = m.name.trim() || `Meal ${i + 1}`; if (!m.name.trim()) e.push(`${tr('Meal {0}: naam likho.', i + 1)}`);
    if (m.time && !/^\d{2}:\d{2}$/.test(m.time)) e.push(`${tr('{0}: time theek se chuno.', nm)}`);
    m.opts.forEach((o, k) => { if (!o.items.length) e.push(`${tr('{0} · option {1}: khana jodo ya option hatao.', nm, k + 1)}`);
      o.items.forEach(x => { if (!(+x.q > 0 && +x.q <= 5000)) e.push(`${tr('{0} · {1}: quantity 0 se zyada likho.', nm, x.n)}`); });
      const side = o.items.filter(dpSide); if (side.length && !o.items.some(dpBase)) e.push(`${tr('{0} · option {1}: {2} ke saath roti, chawal ya aisa kuch jodo (sabzi akeli nahi khaate).', nm, k + 1, side.map(x => x.n).join(', '))}`); }); });
  return [...new Set(e)];
}
export const DFL = { diet: { veg: 'Veg', egg: 'Eggetarian', nonveg: 'Non-veg', vegan: 'Vegan' }, trainTime: { morning: 'Subah', afternoon: 'Dopahar', evening: 'Shaam', night: 'Raat', varies: 'Fix nahi' },
  avoid: { none: 'Kuch nahi', lactose: 'Doodh / lactose', gluten: 'Gluten (gehun)', nuts: 'Nuts / peanut', egg: 'Anda', onion_garlic: 'Pyaz-lehsun (Jain)', other: 'Kuch aur' },
  cook: { home: 'Ghar ka khana (family)', self: 'Khud banata hai', pg: 'PG / hostel / tiffin', out: 'Zyada bahar ka' }, outside: { never: 'Kabhi nahi', w12: '1-2 baar / hafta', w35: '3-5 baar / hafta', daily: 'Roz' },
  budget: { low: 'Kam', mid: 'Normal', high: 'Koi limit nahi' }, supps: { none: 'Kuch nahi', whey: 'Whey protein', creatine: 'Creatine', multi: 'Multivitamin', omega: 'Fish oil / omega-3', other: 'Kuch aur' } };
/* a word a client writes into a form ("constructor") must not find what every JS object carries */
[...Object.values(PTL), ...Object.values(DFL)].forEach(o => Object.setPrototypeOf(o, null));
const dfl1 = (k, v) => DFL[k][v] ? tr(DFL[k][v]) : String(v || '—');
export const dfl = (k, v) => Array.isArray(v) ? v.map(x => dfl1(k, x)).join(', ') : dfl1(k, v);
export const dpMac = s => `${Math.round(s.kcal)} kcal · P ${r1(s.p)} · C ${r1(s.c)} · F ${r1(s.f)}`;
/* AI: prompt with the profile + diet form, and the AI's JSON back into the editor */
export function dpPrompt(c, P, X, tgNow, allowed = FOODS) {
  const f = X && X.form && X.form.f, s = dpTargets(P.a), tg = tgNow && +tgNow.kcal ? tgNow : s;
  const foods = FGROUPS.map(g => `${g}: ${allowed.filter(x => x.g === g).map(x => `${x.n} [${x.u}] ${x.m[0]} kcal, ${x.m[1]} g protein`).join(' | ')}`).filter(x => !x.endsWith(': ')).join('\n');
  return `${profileText(c, P.a, P)}
${f ? `
DIET FORM
- Eats: ${dfl('diet', f.diet)} | Meals a day: ${f.meals} | Wakes ${f.wake}, sleeps ${f.sleep} | Works out: ${dfl('trainTime', f.trainTime)}
- A normal day now: "${f.dayFood}"${f.likes ? `\n- Likes: "${f.likes}"` : ''}
- Avoids / allergies: ${dfl('avoid', f.avoid)}${f.avoidNote ? ` — "${f.avoidNote}"` : ''}
- Who cooks: ${dfl('cook', f.cook)} | Eats out: ${dfl('outside', f.outside)} | Budget: ${dfl('budget', f.budget)}
- Water ${f.water} L/day, tea/coffee ${f.tea} cups/day | Supplements: ${dfl('supps', f.supps)}${f.suppNote ? ` — "${f.suppNote}"` : ''}${f.note ? `\n- Note: "${f.note}"` : ''}` : '\nDIET FORM\n- Not filled yet. Use the diet type from the profile.'}

DAILY TARGETS: ${tg ? `${tg.kcal} kcal, protein ${tg.p} g, carbs ${tg.c} g, fat ${tg.f} g` : 'decide sensible targets and say why'}

TASK
Make a one-day Indian diet plan (the same every day) that hits the targets within about 5%. Simple home food the client can really make, within the budget, respecting the diet type, avoid list, allergies and medical conditions. Main meals get 2–3 options with similar calories and protein so the client can swap.

REPLY FORMAT
First 3–5 short lines in simple Hinglish for me. Then ONLY this JSON in one code block:
{
  "name": "short plan name",
  "note": "1-2 lines for the client, simple Hinglish",
  "targets": { "kcal": 1800, "protein": 130, "carbs": 180, "fat": 55 },
  "meals": [
    { "name": "Breakfast", "time": "08:00", "note": "optional", "options": [
      { "note": "optional", "items": [ { "food": "Besan chilla", "qty": 2, "unit": "piece" }, { "food": "Dahi / curd", "qty": 150, "unit": "g" } ] },
      { "items": [ { "food": "Poha", "qty": 1, "unit": "plate" }, { "food": "Sattu drink", "qty": 1, "unit": "glass", "kcal": 160, "protein": 9, "carbs": 26, "fat": 2 } ] } ] }
  ]
}
RULES
- Prefer foods from the list below, written exactly as there, with the unit in [brackets]. For g and ml give grams / ml.
- A food that is not in the list must have kcal, protein, carbs and fat for that qty.
- A sabzi, curry or dal is never served alone: the same option must also have roti, chawal / rice, paratha, idli / dosa, chilla or bread with it.
- Only healthy food: nothing fried, no sweets, sugar, maida, biscuits, namkeen or cold drinks.
- 1 to 8 meals, max 3 options per meal, max 15 foods per option. Times as HH:MM (24 h).

FOOD LIST (unit in brackets; numbers are for 100 g or 100 ml, else for 1 unit)
${foods}`;
}
export function dpParse(txt) {
  const j = aiJson(txt);
  const v = dpBlank(), miss = [], tg = j.targets || {};
  v.name = String(j.name || '').slice(0, 60); v.note = String(j.note || '').slice(0, 500);
  for (const [k, a] of [['kcal', 'kcal'], ['p', 'protein'], ['c', 'carbs'], ['f', 'fat']]) if (+tg[a] > 0) v.tg[k] = Math.round(+tg[a]);
  v.meals = (Array.isArray(j.meals) ? j.meals : []).slice(0, 8).map((m, i) => ({ name: String(m.name || `Meal ${i + 1}`).slice(0, 40), time: /^\d{1,2}:\d{2}$/.test(m.time || '') ? String(m.time).padStart(5, '0') : '', note: String(m.note || '').slice(0, 200),
    opts: (Array.isArray(m.options) ? m.options : []).slice(0, 3).map(o => ({ note: String(o.note || '').slice(0, 200), items: (Array.isArray(o.items) ? o.items : []).slice(0, 15).map(x => {
      const fd = foodBy(x.food || x.name), q = +x.qty > 0 ? +x.qty : fd ? fd.q : 1, u = DUNITS.includes(x.unit) ? x.unit : fd ? fd.u : 'piece';
      if (fd && (!x.unit || x.unit === fd.u)) return itFood(fd, q);
      if (!(+x.kcal >= 0) || x.kcal == null) miss.push(String(x.food || x.name || '?'));
      const per = q / perOf(u) || 1; return { n: String(x.food || x.name || 'Food').slice(0, 60), q, u, m: [(+x.kcal || 0) / per, (+x.protein || 0) / per, (+x.carbs || 0) / per, (+x.fat || 0) / per] }; }) })).filter(o => o.items.length) })).filter(m => m.opts.length);
  return { v, miss };
}
/* exercise name and set format, same rules as the app (built-in, admin-added, or the client's own) */
export function exInfo(id, custom) {
  const r = rows().find(x => x.id === stay(id)); if (r) return r;
  const b = LIBS.raw.find(e => e.id === id); if (b) return { ...b, k: autoType(b) };
  const u = (custom || []).find(e => e.id === id); if (u) return { ...u, k: u.k || autoType(u) };
  return { id, name: 'Exercise', k: 'wr' };
}
export const kgf = v => (Math.round((+v || 0) * 10) / 10).toLocaleString('en-IN');
export function exportAdminPdf(kind, c, v) {
  if (!window.ArcPdf) throw new Error('pdf');
  const cname = c.name || c.an || 'Client';
  const dateStr = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  if (kind === 'train') {
    const rows = [];
    (v.days || []).forEach((d, k) => {
      if (d.rest) { rows.push({ _rest: true, cells: [dayH(k), 'Rest Day', '-', d.note || 'Light walk & recovery'] }); return; }
      (d.items || []).forEach((x, idx) => {
        const run = tpRun(x), tgt = run ? tpLine(x).replace(/–/g, '-').replace(/×/g, 'x').replace(/ · /g, ' | ') : `${x.sets || 3} sets${x.tgt ? ' | ' + x.tgt : ''}`;
        rows.push([idx === 0 ? `${dayH(k)}${d.name ? ' | ' + d.name : ''}` : '', x.name || '', tgt, x.note || '-']);
      });
    });
    window.ArcPdf.downloadTrain({ clientName: cname, planName: v.name || 'Training Plan', subtitle: `Start: ${v.start || '-'} | ${v.weeks || 1} week(s)`, note: v.note || '', date: dateStr, rows });
    return;
  }
  const tg = v.tg || {}, rows = [];
  (v.meals || []).forEach((m, i) => {
    (m.opts || []).forEach((o, k) => {
      const sm = dpSum(o.items || []);
      const itemsTxt = (o.items || []).map(x => `${x.n} (${x.q}${x.u})`).join(', ') || '-';
      const macTxt = `${Math.round(sm.kcal)} kcal | P:${Math.round(sm.p)}g C:${Math.round(sm.c)}g F:${Math.round(sm.f)}g${o.note ? ' | ' + o.note : ''}`;
      rows.push([k === 0 ? `${i + 1}. ${m.name || 'Meal'}${m.time ? ' (' + t12(m.time) + ')' : ''}` : '', `Opt ${k + 1}`, itemsTxt, macTxt]);
    });
  });
  window.ArcPdf.downloadDiet({ clientName: cname, planName: v.name || 'Diet Plan', targets: { kcal: Math.round(tg.kcal || 0), p: Math.round(tg.p || 0), c: Math.round(tg.c || 0), f: Math.round(tg.f || 0) }, note: v.note || '', date: dateStr, rows });
}
export function setText(ex, s) { const r = +s.r || 0, k = ex.k || (ex.muscle === 'Running' ? 'kt' : 'wr'), tg = s.tag && ['w', 'd', 'f'].includes(s.tag) ? ` (${s.tag.toUpperCase()})` : '';
  if (k === 'kt') { const t = Math.round(r), p = s.km > 0 && r > 0 ? r / s.km : 0, mm = x => `${Math.floor(x / 60)}:${String(Math.round(x % 60)).padStart(2, '0')}`; return `${kgf(s.km)} km · ${mm(t)}${p ? ` (${mm(p)}/km)` : ''}${tg}`; }
  return (k === 'r' ? `${r} reps` : k === 'sec' ? `${r} sec` : k === 'min' ? `${r} min` : k === 'd' ? `${r} m` : k === 'wd' ? `${kgf(s.w)} kg × ${r} m` : `${kgf(s.w)} × ${r}`) + tg; }
/* v107: coach photo. Cut to a square, 360 px, JPEG (about 20-40 KB) and kept in config/app.coachPic, so it needs no file storage. */
export function picFrom(file) {
  return new Promise((res, rej) => { const r = new FileReader(); r.onerror = () => rej(new Error('read'));
    r.onload = () => { const img = new Image(); img.onerror = () => rej(new Error('img'));
      img.onload = () => { const S = 360, k = Math.min(img.width, img.height), c = document.createElement('canvas'); c.width = c.height = S;
        const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, S, S);
        g.drawImage(img, (img.width - k) / 2, (img.height - k) / 2, k, k, 0, 0, S, S); res(c.toDataURL('image/jpeg', 0.85)); };
      img.src = r.result; };
    r.readAsDataURL(file); });
}
export function copyText(t) {
  if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(t).then(() => true, () => fallbackCopy(t));
  return Promise.resolve(fallbackCopy(t));
}
export function fallbackCopy(t) { const x = document.createElement('textarea'); x.value = t; x.setAttribute('readonly', ''); x.style.cssText = 'position:fixed;top:0;left:0;opacity:0'; document.body.appendChild(x); x.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e) { } x.remove(); return ok; }

/* ---------- the two training prompts (v200) ----------
   first = profile + rules + the first week. week = what the client did + the Sunday check-in; the answer brings the report for the client AND next week's plan. */
const WHO = `You are my expert strength and running coach assistant. I am Abhinav Vyas, a personal trainer. This chat is about ONE client of mine; I review everything before it goes to the client.`;
export function firstPrompt(c, P, x) {
  return `${WHO}

RULES FOR THIS WHOLE CHAT
1. Remember the client profile, and above all every injury and medical condition. Never suggest anything that conflicts with them; pick a safer alternative and say why.
2. Every plan fits the client's equipment, days per week and minutes per session (warm-up included).
3. Write to the client in simple Hinglish (Roman script, the way people in India text). Exercise names stay in English.
4. Every week I will send a WEEKLY UPDATE with what the client really did. Use it to make the next week.
5. If something looks unsafe (pain, a medical condition, very fast weight change), say it clearly and tell me what to ask the client or when to suggest a doctor.

${profileText(c, P.a, P)}

TASK
Make the training plan for this client's FIRST WEEK. Plans are made one week at a time.

${tpFmt(nextMon(), false, x)}`;
}
/* the Mon–Sun week a Sunday check-in talks about; without a fresh check-in: the last 7 days */
export function weekSpan(ci) {
  if (ci) { const s = new Date(ci.id + 'T00:00:00').getTime(); if (now() - s < 9 * DAY) return [s - 6 * DAY, s + DAY]; }
  return [now() - 7 * DAY, now()];
}
export function weekPrompt(c, P, W, L, cur, M, x) {
  const a = P.a, last = L[L.length - 1], before = L.length > 1 ? L[L.length - 2] : null, [from, to] = weekSpan(last), st = stats(W, from, to), prev = stats(W, from - 7 * DAY, from);
  const start = cur ? tpNextStart(cur) : nextMon(), avail = last && last.nextDays != null ? last.nextDays : a.daysPerWeek, planned = cur ? cur.days.filter(d => !d.rest).length : a.daysPerWeek;
  const planTxt = cur ? cur.days.map((d, k) => `  - ${TDOW[k]}: ${d.rest ? 'Rest' + (d.note ? ` (${d.note})` : '') : `${d.name || 'Workout'}: ${d.items.map(x => `${x.name} ${tpLine(x)}${x.note ? ` [${x.note}]` : ''}`).join('; ')}`}`).join('\n') : '  (no plan was sent yet)';
  const exLine = w => w.items.map(it => { const ex = exInfo(it.ex, W.custom), done = it.sets.filter(s => s.done); return done.length ? `${ex.name} ${done.map(s => setText(ex, s)).join(', ')}${it.note ? ` (client note: "${it.note}")` : ''}` : ''; }).filter(Boolean).join('; ');
  const sess = st.ws.map(w => `  - ${new Date(w.start).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}: ${w.name || 'Workout'} (${Math.round(((w.end || w.start) - w.start) / 60000)} min): ${exLine(w) || 'no sets marked done'}`).join('\n');
  const runs = st.runs.filter(r => !r.w).map(r => `  - ${dayId(r.date)}: ${k1(r.km)} km in ${pace(r.sec || 0)}${+r.km >= 1 && r.sec ? ` (${pace(r.sec / r.km)} /km)` : ''}`).join('\n');
  const ci = last ? `SUNDAY CHECK-IN (${dayId(last.id)})${now() - new Date(last.id + 'T00:00:00').getTime() >= 9 * DAY ? ' — older check-in, this week\'s is not filled yet' : ''}
- How the plan felt: ${PTL.fb[last.feedback] || last.feedback || 'not said'}${last.feedbackNote ? ` — "${last.feedbackNote}"` : ''}
- Energy: ${last.energy}/5 | Weight: ${k1(last.weightKg)} kg${before ? ` (previous ${k1(before.weightKg)} kg)` : ''}, start ${k1(a.weightKg)} kg, target ${k1(a.targetKg)} kg
- New pain / injury: ${last.pain ? 'YES: "' + (last.painNote || '') + '"' : 'No'}
${last.dietPct != null ? `- Diet plan followed: ${last.dietPct}% of planned meals (${last.dietDone}/${last.dietTot})\n` : ''}- Days available next week: ${avail}${last.nextNote ? ` — "${last.nextNote}"` : ''}` : `SUNDAY CHECK-IN\n- Not filled yet. Plan for ${avail} days.`;
  const m1 = (M || [])[(M || []).length - 1], m0 = (M || []).length > 1 ? M[M.length - 2] : null;
  const ms = m1 ? `\nBODY MEASUREMENTS (${monA(m1.id)}${m0 ? `, change vs ${monA(m0.id)}` : ''})\n- ${MSL.filter(([k]) => m1[k] != null).map(([k, t, u]) => `${t} ${k1(m1[k])} ${u}${m0 && m0[k] != null ? ` (${m1[k] - m0[k] >= 0 ? '+' : ''}${k1(m1[k] - m0[k])})` : ''}`).join(' | ')}\n` : '';
  return `WEEKLY UPDATE — ${a.name}
${WHO}

${profileText(c, a, P)}

THE PLAN FOR THIS WEEK${cur ? ` (${cur.name || 'Training plan'}, from ${cur.start})` : ''}
${planTxt}

WHAT THE CLIENT DID (${dts(from)} – ${dts(to - 1)})
- Workout days: ${st.days} of ${planned} planned${st.days < planned ? ` (${planned - st.days} missed)` : ''} | Sets done: ${st.sets}${st.vol ? ` | Volume: ${Math.round(st.vol).toLocaleString('en-IN')} kg` : ''}
${sess ? sess + '\n' : '  (no workouts logged)\n'}- New personal records: ${st.prs.length ? st.prs.join('; ') : 'none'}
${runs ? '- Runs:\n' + runs + '\n' : ''}- The week before: ${prev.days} workout days, ${prev.sets} sets${prev.vol ? `, volume ${pct(st.vol, prev.vol)} since then` : ''}

${ci}
${ms}
TASK
1. Write "report": my message to the client about this week.
2. Make NEXT WEEK's plan (start ${start}, one week): compare the plan with what was really done.
- Done fully with good feel: progress a little (one more rep, or +2.5 kg / +5% on the main lifts).
- Missed, too hard or painful: repeat lighter, swap for a safer exercise, or drop it. Never load a painful area.
- "Confusing" feedback: simpler exercises. "Too easy": more sets or load.
- Fit exactly ${avail} training day${avail === 1 ? '' : 's'}; the rest are rest days.

${tpFmt(start, true, x)}`;
}
/* an assessment from an older form may miss fields: fill them so no page or prompt breaks */
export const fixA = a => a ? { ...a, name: a.name || 'Client', injuries: Array.isArray(a.injuries) ? a.injuries : ['none'], conditions: Array.isArray(a.conditions) ? a.conditions : ['none'], daysPerWeek: +a.daysPerWeek || 3, sessionMin: +a.sessionMin || 45, weightKg: +a.weightKg || 0, targetKg: +a.targetKg || +a.weightKg || 0, heightCm: +a.heightCm || 0 } : null;
