/* Arc Admin: the training planner. No page code here.
   Input: the client's assessment, the coach's direction (admin_notes/{uid}.dir), the workouts and the Sunday check-ins. Output: a finished draft week,
   the reasons in words, what the coach has to look at himself, and the report for the client. Same input, same plan: nothing here is random.
   frame() decides (days, body parts, sets, cardio, runs), makePlan() fills it with exercises, checkPlan() looks at any plan (also one changed by hand) against the frame.
   The rules and where their numbers come from are in HANDOFF.md, section 0c ("The planner"). The diet is in diet.js. */
import { tr } from './lang.js?v=29967597';
import * as K from './coach.js?v=29967597';
import * as RC from './race.js?v=29967597';
const { DAY, PTL, k1 } = K;
export const has = (L, x) => (L || []).includes(x), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const r5 = v => Math.round(v * 2) / 2;

/* goes up when the rules change: a draft the app made with older rules, not touched by the coach, is then made again */
export const RULES = 3;

/* ================= the client's limits ================= */
/* body parts named in the client's own words (injury note, pain in a check-in), English and Hinglish */
const SAID = { knee: /knee|ghutn|घुटन/i, back: /lower back|back ?pain|\bback\b|kamar|slip.?dis[ck]|sciatica|कमर/i, shoulder: /shoulder|kandh|rotator|कंध/i, neck: /\bneck|gardan|cervical|गर्दन/i, ankle: /ankle|takhn|टखन|\bshins?\b|pindli|\bcalf|\bcalves|achilles|\bheel|\bedi\b|plantar|\bfoot\b|पिंडली|एड़ी/i, thigh: /hamstring|\bthigh|jaa?ngh|\bquads?\b|groin|जांघ/i, wrist: /wrist|kalai|कलाई/i, hip: /\bhips?\b|kul+h|कूल्ह/i, elbow: /elbow|kohni|कोहनी/i };
export const partsSaid = t => Object.keys(SAID).filter(k => SAID[k].test(String(t || '')));
export const partName = p => PTL.inj[p] || { elbow: 'Elbow', thigh: 'Thigh' }[p] || p;
/* pain in one of these: running stays short and easy */
const LEGS = ['knee', 'ankle', 'hip', 'back', 'thigh'], legPain = lim => lim.parts.some(p => LEGS.includes(p));
/* words that need a doctor, not a plan. "nahi" right after them means he does not have it */
const ALARM = /(seene|chhati|chhaati|chest) ?(me|mein|m)? ?(dard|pain|bhari|tight|jalan)|chakk?ar\b|dizz|\bfaint|behosh|(saans|sans) (nahi|lene|phoolti|phulti|phool rahi|ruk)|breathless|short(ness)? of breath|palpitat|dhadkan|सीने|चक्कर|बेहोश/i, NOT = /^[^.,;\n]{0,14}\b(nahi|nhi|no|not|nahin)\b/i;
export const alarmSaid = t => { const s = String(t || ''), m = ALARM.exec(s); return !!m && !NOT.test(s.slice(m.index + m[0].length)); };
/* weekdays in the client's words, 0 = Monday */
const WD = [/\bmon(day)?s?\b|\bsom(v|w)a+r\b|सोमवार/i, /\btue(s|sday)?s?\b|\bmangal((v|w)a+r)?\b|मंगल/i, /\bwed(nesday)?s?\b|\bbudh((v|w)a+r)?\b|बुध/i, /\bthu(r|rs|rsday)?s?\b|\b(guru|veer|vir|brihaspati)(v|w)a+r\b|गुरुवार/i, /\bfri(day)?s?\b|\bshukra?((v|w)a+r)?\b|शुक्र/i, /\bsat(urday)?s?\b|\bshani((v|w)a+r)?\b|शनि/i, /\bsun(day)?s?\b|\b(ravi(v|w)a+r|it(v|w)a+r)\b|रविवार|इतवार/i];
export const daysSaid = t => WD.map((r, k) => r.test(String(t || '')) ? k : -1).filter(k => k >= 0);
/* "Wednesday busy hoon" → that day stays free. "Sirf Monday aur Friday" → all the others do */
export function busyDays(t) {
  const out = new Set(); String(t || '').split(/[.;\n]|\b(?:but|lekin|baaki)\b/i).flatMap(s => /\b(free|available|kar sakt|aa sakt)/i.test(s) ? s.split(',') : [s]).forEach(s => { const D = daysSaid(s); if (!D.length) return;
    if (/busy|nahi|nhi|not|can.?t|cannot|off\b|chhutti|chutti|travel|shaadi|shadi|wedding|function|exam|bahar|leave|skip|trip|kaam|meeting|duty/i.test(s)) D.forEach(k => out.add(k)); else if (/sirf|only|\bhi\b/i.test(s)) [0, 1, 2, 3, 4, 5, 6].forEach(k => { if (!D.includes(k)) out.add(k); }); }); return [...out].sort();
}
/* exercises left out for a painful part. The coach can still add one by hand. */
const HURT = {
  knee: /back squat|step-up|split squat|wall sit|jump|sissy|pistol|burpee|high knees|hack squat|lunge|bulgarian|pause squat|overhead squat|zercher|pendulum|v-squat|front squat|stair climber|nordic|wall ball|thruster|snatch|clean|man maker|sprint|hill|interval|mountain climber/i,
  back: /(^|[^-])\bdeadlift|rack pull|good morning|bent-over (row|dumbbell row)|pendlay|yates|^t-bar row|meadows|back squat|front squat|zercher|overhead squat|safety bar|pause squat|box squat|barbell lunge|snatch|clean|thruster|swing|russian twist|sit-up|v-up|toes to bar|weighted back extension|reverse hyper|^overhead press|push press|z press|landmine rotation|woodchopper|dragon flag|jump|burpee|sled|man maker|renegade|get-up|hanging leg raise|flutter|lying leg raise|side bend|upright row|smith machine row/i,
  shoulder: /upright row|behind-the-neck|\bdip\b|overhead press|push press|arnold|snatch|clean|handstand|pike push|lu raise|overhead squat|wide-grip|thruster|kettlebell press|battle ropes|wall ball|get-up|dead hang|pullover|burpee|cuban|z press|decline push|plyo|y-raise|man maker|barbell front raise|plate front raise/i,
  neck: /shrug|behind-the-neck|upright row|overhead press|push press|back squat|sit-up|v-up|handstand|weighted crunch|snatch|clean|good morning|dragon flag|overhead squat|bicycle crunch/i,
  wrist: /push-up|barbell curl|front squat|clean|snatch|wrist curl|burpee|mountain climber|bear crawl|handstand|plate pinch|renegade|get-up|overhead squat|bench dip|crow|l-sit/i,
  ankle: /jump|burpee|high knees|lunge|single-leg calf|sprint|hill|interval|fartlek|strides|tempo|bear crawl|skip|box|bulgarian|pistol|single-leg romanian/i,
  thigh: /romanian|deadlift|leg curl|good morning|lunge|split squat|jump|sprint|hill|interval|tempo|nordic|sumo|adduction|hack squat|back squat|front squat|burpee|high knees|swing/i,
  hip: /sumo|lateral lunge|curtsy|adduction|sprint|hill|deep|pistol|jump|bulgarian|overhead squat|zercher|swing|kickback|walking lunge/i,
  elbow: /skull|jm press|french press|\bdip\b|close-grip bench|preacher|barbell curl|spider|drag curl|chin-up|21s/i };
/* pain in the last two weeks: these rest too, and so does every exercise the client names with the pain ("squat ke baad") */
const SORE = { knee: /squat|step-up|leg extension/i, back: /deadlift|barbell row|back extension/i, shoulder: /shoulder press|incline.*press|dumbbell fly/i };
const NAMED = ['squat', 'deadlift', 'lunge', 'bench press', 'shoulder press', 'leg press', 'leg extension', 'leg curl', 'push-up', 'pull-up', 'pulldown', 'plank', 'crunch', 'step-up', 'lateral raise', 'dip'];
const JUMPY = /jump|burpee|high knees|plyo|sprint|jumping jacks|box|hill|interval/i;
/* needs practice or a coach next to the client */
const HARD_B = /snatch|clean|jerk|thruster|get-up|overhead squat|zercher|pistol|sissy|nordic|glute ham|dragon flag|handstand|\bring\b|plyo|behind-the-neck|z press|jm press|good morning|deficit|toes to bar|l-sit|man maker|weighted (pull|chin|push)|dip \(weighted\)|meadows|pendlay|seal row|sumo|21s|box jump|jump squat|lu raise|cuban|safety bar|renegade|rack pull|^deadlift|^front squat|pause squat|barbell lunge|^pull-up|^chin-up|wide-grip pull|neutral-grip pull|close-grip pull|parallel bar dip|^tricep dip|hollow|v-up|svend|lean-away|floor press \(barbell|squeeze press|stiff-leg|kettlebell swing|drag curl|hack squat$|reverse hack|push press|ab wheel rollout$|yates|pike push|dead hang/i;
const HARD_I = /snatch|jerk|power clean|hang clean|overhead squat|dragon flag|behind-the-neck|\bring\b|handstand|man maker|pistol|zercher|l-sit/i;
/* what a home without equipment cannot do, though the list calls it "Bodyweight" */
const NEEDS_BAR = /pull-up|chin-up|\bdips?\b|hanging|\bring\b|inverted|back extension|toes to bar|decline|box jump|nordic|ab wheel|dragon|dead hang|weighted|incline push|sit-to-stand \(bench|l-sit/i;
const NEEDS_BENCH = /\bbench\b|incline|decline|chest-supported|spider|preacher|dumbbell fly|flat dumbbell|pullover|bulgarian|\bseated\b|\bseal\b/i;
const EASY_RUNS = ['Easy Run', 'Long Run', 'Recovery Run', 'Run-Walk', 'Outdoor Walk', 'Slow Walk'];
export const outdoor = r => r.muscle === 'Running' && !/treadmill/i.test(r.name);

/* everything about the client that limits a plan. checks = the Sunday check-ins, newest last */
export function limits(a, checks) {
  const inj = a.injuries.filter(x => x !== 'none' && x !== 'other' && x !== 'accident'), fresh = (checks || []).slice(-2).filter(x => x.pain && K.now() - new Date(x.id + 'T00:00:00').getTime() < 16 * DAY);
  const m = a.heightCm / 100, bmi = m ? a.weightKg / (m * m) : 22, txt = [a.conditionNote, a.injuryNote, a.habitNote].join(' ');
  const parts = [...new Set([...inj, ...partsSaid(a.injuryNote), ...fresh.flatMap(x => partsSaid(x.painNote))])], cond = a.conditions, said = fresh.map(x => String(x.painNote || '').toLowerCase().replace(/push ?up/g, 'push-up').replace(/pull ?up/g, 'pull-up').replace(/step ?up/g, 'step-up')).join(' ');
  const warn = fresh.map(x => x.painNote).find(alarmSaid) || '', heart = has(cond, 'heart'), bp = has(cond, 'bp'), older = +a.age >= 55, teen = +a.age > 0 && +a.age < 18;
  return { parts, warn, tell: [a.conditionNote, a.injuryNote, a.habitNote].find(t => alarmSaid(t) || /anorexi|bulimi|eating disorder/i.test(String(t || ''))) || '', sore: [...fresh.flatMap(x => partsSaid(x.painNote)).map(p => SORE[p]).filter(Boolean), ...NAMED.filter(w => said.includes(w)).map(w => new RegExp(w === 'dip' ? '\\bdip' : w, 'i'))], bmi, heavy: bmi >= 30, older, teen, heart, bp, accident: has(a.injuries, 'accident'), kidney: /kidney|gurd|creatinine|dialysis/i.test(txt), baby: /pregnan|garbh|breast.?feed|dilivery|delivery/i.test(txt),
    calm: heart || !!warn || bp || older || teen || bmi >= 35, noJump: heart || !!warn || older || bmi >= 30, cond };
}
/* why an exercise is not for this client: '' = it is fine */
export function blocked(r, a, lim) {
  const n = r.name, run = r.muscle === 'Running', gym = a.setup === 'gym', lvl = (run ? a.runLevel : a.level) || a.level || 'beginner';
  if (/stretch/i.test(n)) return '';
  if (!gym && !outdoor(r)) {
    if (/treadmill/i.test(n)) return 'equip'; const body = r.equip === 'Bodyweight', db = a.setup === 'home_db' && (r.equip === 'Dumbbell' || r.equip === 'Band');
    if (!(body || db) || body && NEEDS_BAR.test(n) || db && NEEDS_BENCH.test(n)) return 'equip';
  }
  if (lim.parts.some(p => HURT[p] && HURT[p].test(n)) || lim.sore.some(x => x.test(n))) return 'pain';
  if (lim.noJump && JUMPY.test(n) || (lim.heart || lim.bp) && /decline|handstand|l-sit/i.test(n)) return 'health';
  if (run) { if (!outdoor(r)) return ''; const soft = lim.noJump || lim.calm || legPain(lim);
    return EASY_RUNS.includes(n) || lvl !== 'beginner' && !soft && !(lvl !== 'advanced' && /sprint|time trial/i.test(n)) ? '' : 'level'; }
  return lvl === 'beginner' && HARD_B.test(n) || lvl === 'intermediate' && HARD_I.test(n) ? 'level' : '';
}

/* ================= the coach's direction =================
   Every field may be missing or 'auto': then the planner decides. Kept in admin_notes/{uid}.dir, which only the admin can read. */
export const DIR0 = { train: 'auto', place: 'auto', goal: 'auto', way: 'auto', split: 'auto', mixrun: 'auto', cardio: 'auto', hard: 'auto', days: 'auto', off: 'auto', race: 'auto', focus: [], must: [], no: [], fyes: [], fno: [], note: '' };
export const dirOf = c => ({ ...DIR0, ...((c.note && c.note.dir) || {}) });
export const FOCUS = ['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Legs', 'Glutes', 'Core'];
/* the client's goals with the coach's goal in front */
export const goalsFor = (a, dir) => { const g = a.goals && a.goals.length ? a.goals : [a.goal || 'general']; return dir && dir.goal && dir.goal !== 'auto' ? [dir.goal, ...g.filter(x => x !== dir.goal)] : g; };

/* ================= the frame of the week ================= */
/* gym days a week → the body parts of each day, in training order. Dedicated = one or two parts a day (gym only, 3 days or more).
   Mix = the whole body in small portions every gym day (hybrid clients, 1–2 gym days, home without equipment). Never push / pull / upper / lower (owner's rule). */
const DED = [[['Legs', 'Chest', 'Back', 'Core']], [['Chest', 'Back', 'Core'], ['Legs', 'Shoulders', 'Biceps', 'Triceps']], [['Chest', 'Triceps'], ['Back', 'Biceps'], ['Legs', 'Shoulders']],
  [['Chest', 'Triceps'], ['Back', 'Biceps'], ['Legs'], ['Shoulders', 'Core']], [['Chest', 'Triceps'], ['Back', 'Biceps'], ['Legs'], ['Shoulders', 'Core'], ['Biceps', 'Triceps', 'Core']],
  [['Chest', 'Triceps'], ['Back', 'Biceps'], ['Legs'], ['Shoulders', 'Core'], ['Chest', 'Back'], ['Legs', 'Biceps', 'Triceps']]];
const MA = ['Legs', 'Chest', 'Back', 'Core'], MB = ['Back', 'Legs', 'Shoulders', 'Biceps', 'Triceps'], MC = ['Chest', 'Back', 'Legs', 'Core'], MD = ['Shoulders', 'Legs', 'Biceps', 'Triceps'];
const MIX = [[MA], [MA, MB], [MC, MD, ['Back', 'Chest', 'Legs', 'Core']], [MC, MD, ['Back', 'Chest', 'Core'], ['Legs', 'Shoulders', 'Biceps', 'Triceps']], [MC, MD, ['Back', 'Chest', 'Core'], ['Legs', 'Shoulders', 'Core'], ['Back', 'Chest', 'Biceps', 'Triceps']], [MC, MD, ['Back', 'Chest', 'Core'], ['Legs', 'Shoulders'], ['Chest', 'Back', 'Core'], ['Legs', 'Biceps', 'Triceps']]];
const BA = ['Legs', 'Chest', 'Back', 'Core'], BB = ['Chest', 'Shoulders', 'Legs', 'Core'], BARE = [1, 2, 3, 4, 5, 6].map(n => Array.from({ length: n }, (_, i) => i % 2 ? BB : BA)), BAREH = BARE.map(L => L.map(p => p === BA ? BB : BA));
/* Mon … Sun: G gym, E easy run, Q faster run, L long run, - rest. No gym on the day before the fast or the long run: tired legs need more than a day, a run about 24 hours.
   Hybrid (more / same / less gym): from two days on always both, and gym and running take turns wherever the days allow it. */
const WEEK = { gym: ['G------', 'G--G---', 'G-G-G--', 'GG-GG--', 'GGG-GG-', 'GGGGGG-'], run: ['--E----', '--E---L', '-E-Q--L', 'E-Q-E-L', '-EQE-EL', 'EQEQ-EL'],
  more: ['G------', 'G--E---', 'G-E-G--', 'G-G-G-E', 'GG-GG-E', 'GGEGG-L'], same: ['G------', 'G--E---', 'G-E-G--', 'G-QG--L', 'GEG-G-L', 'GEGEG-L'], less: ['G------', 'G--E---', 'E-G--L-', 'G-Q-E-L', 'GEG-Q-L', 'GEGEQ-L'] };
/* Hybrid: the gym days in the order of the week. The long run is on Sunday, so Monday leaves the legs alone (three gym days or more); the leg day comes in the middle, far from it.
   Two days next to each other never have the same parts. */
const HYB = [[MA], [['Back', 'Shoulders', 'Legs', 'Biceps', 'Triceps'], MA], [['Back', 'Shoulders', 'Biceps', 'Triceps'], ['Legs', 'Chest', 'Core'], ['Chest', 'Back', 'Legs', 'Core']],
  [['Chest', 'Shoulders', 'Triceps'], ['Legs', 'Back', 'Core'], ['Back', 'Shoulders', 'Biceps'], ['Legs', 'Chest', 'Core']]];
export const dayName = p => { const L = p.includes('Biceps') && p.includes('Triceps') ? [...p.filter(x => x !== 'Biceps' && x !== 'Triceps'), 'Arms'] : p.slice(), i = L.indexOf('Core'); if (i >= 0 && i < L.length - 1) L.push(L.splice(i, 1)[0]); return L.join(' + '); };
const LV = { beginner: 0, intermediate: 1, advanced: 2 };
/* hard sets a week for one body part, by level (indirect work not counted), and the most that is useful in one session */
const WEEKLY = { Chest: [9, 13, 18], Back: [10, 14, 20], Legs: [12, 16, 22], Shoulders: [8, 12, 16], Biceps: [6, 9, 13], Triceps: [6, 9, 13], Core: [6, 8, 10] };
const SESSION = { Chest: 10, Back: 12, Legs: 16, Shoulders: 11, Biceps: 7, Triceps: 7, Core: 6 }, SHARE = { Chest: 1.1, Back: 1.2, Legs: 1.4, Shoulders: 1, Biceps: .6, Triceps: .6, Core: .5 };
const warmMin = min => min <= 20 ? 3 : min <= 30 ? 4 : min <= 45 ? 6 : 8;
const COMPOUND = /press|squat|deadlift|\brow\b|pull-up|chin-up|pulldown|lunge|thrust|\bdip\b|step-up|clean|snatch|thruster|good morning/i, SMALL = /calf|leg press\)|straight-arm/i;
const setMin = n => COMPOUND.test(n) && !SMALL.test(n) ? 2.75 : 2;
/* minutes one planned day takes: warm-up, then every set with its rest */
export function dayMin(d, min, per = 7.5) {
  let t = warmMin(min); for (const x of d.items) { const r = x._r || K.tpEx(x), s = +x.sets || 1, k = (r && r.k) || x.k, n = parseFloat(x.tgt) || 0;
    if (k === 'kt') t += (x.km || 0) * s * (x.pace && !(x.lim && !x.paceMax) ? (K.paceSec(x.pace) + K.paceSec(x.paceMax || x.pace)) / 120 : /treadmill walk/i.test(x.name) ? 12.5 : /walk/i.test(x.name) ? 11 : per) + (s > 1 ? s * 1.5 : 0); else if (k === 'min') t += n * s; else if (k === 'sec') t += s * 1.6; else t += s * setMin(x.name); }
  return Math.round(t - (d.items.every(x => K.tpRun(x)) ? warmMin(min) : 0));
}
/* the last four weeks of running, also the runs inside his workouts: longest day, km a week, usual easy pace.
   known = there is at least one run. Without one the plan only gives maximums: longMax km and top, the fastest pace (sec / km), both from the level in the form */
const TOP = { beginner: 450, intermediate: 375, advanced: 315 };
function runBase(W, a, lim, grow = 1.1) {
  const at = r => new Date(r.date + 'T12:00:00').getTime(), from = K.now() - 28 * DAY, R = W ? K.runsOf(W).filter(r => at(r) >= from) : [], day = {}; R.forEach(r => { day[r.date] = (day[r.date] || 0) + r.km; });
  const km = R.reduce((s, r) => s + r.km, 0), longest = Math.max(0, ...Object.values(day)), p = R.filter(r => !r.fast && r.km >= 1 && r.sec > 0).map(r => r.sec / r.km).filter(x => x > 180 && x < 900).sort((x, y) => x - y), lv = a.runLevel || a.level;
  const d = { beginner: [2.5, 6], intermediate: [7, 18], advanced: [14, 35] }[lv] || [2.5, 6], soft = legPain(lim) || lim.bmi >= 30, base = longest || d[0] * (soft ? .8 : 1), weeks = clamp((K.now() - Math.min(...R.map(at), K.now())) / (7 * DAY), 1, 4);
  return { known: R.length > 0, soft, longest: base, week: km ? km / weeks : d[1] * (soft ? .8 : 1), pace: p.length ? p[Math.floor(p.length / 2)] : 0, top: (TOP[lv] || TOP.beginner) + (soft || lim.bmi >= 27.5 ? 30 : 0) + (+a.age >= 45 ? 30 : 0), grow, longMax: !longest ? base : grow > 1 ? Math.max(longest + .5, r5(longest * grow)) : longest * grow };
}
/* cardio next to the weights: whether, what and how long. Fat loss: about 100 min a week at the start, then up to 150–180 (runs count), steady and easy on the joints.
   Muscle gain: only walks. Running clients: their runs are the cardio. */
function cardioOf(f) {
  const { a, lim, goals, dir, min, days, weekNo, train } = f, gymDays = days.filter(d => d.k === 'gym'), g = goals[0], lose = f.way < 0, grow = g === 'muscle' || g === 'gain', want = dir.cardio, legs = lim.parts.some(p => ['knee', 'ankle', 'hip', 'thigh'].includes(p));
  const o = { name: '', alt: '', min: 0, walk: 0, walks: 0, week: 0, goal: 0, why: '' }, rest = 7 - f.n;
  if (want === 'no') return { ...o, why: tr('Cardio aapne band rakha hai.') };
  if (lim.warn) return { ...o, why: tr('Cardio band: client ne aisi takleef likhi hai jo pehle doctor ko dikhani hai.') };
  if (lim.heart) return { ...o, walk: 15, walks: Math.min(3, rest), why: tr('Heart ki problem likhi hai: sirf halki walk. Baaki cardio doctor ki haan ke baad.') };
  const runs = days.filter(d => d.k === 'run').length, runMin = runs * Math.min(min, 40), health = lim.cond.some(x => ['diabetes', 'bp', 'pcos'].includes(x));
  let goal = lose ? clamp(100 + (weekNo - 1) * 10, 100, f.lv > 1 ? 180 : 150) : grow ? 40 : health ? 90 : 60; if (g === 'stamina' && train === 'gym') goal = 120; if (health) goal = Math.max(goal, 90); if (want === 'less') goal *= .5; if (want === 'more') goal *= 1.4;
  /* after the weights only in a gym, only when enough minutes stay for the weights */
  const room = min >= 90 ? 25 : min >= 75 ? 20 : min >= 60 ? 15 : min >= 45 ? 10 : 0; let after = a.setup === 'gym' && gymDays.length && runs < 2 && (goal >= 60 && !grow || want === 'more' || lose) ? Math.min(room, Math.max(8, Math.round((goal - runMin) / gymDays.length / 5) * 5)) : 0;
  if (after > 0) { o.min = after; [o.name, o.alt] = legs || lim.bmi >= 32 ? has(lim.parts, 'knee') || has(lim.parts, 'ankle') ? ['Stationary Bike (minutes)', 'Elliptical (minutes)'] : ['Elliptical (minutes)', 'Stationary Bike (minutes)'] : has(lim.parts, 'back') ? ['Treadmill Walk', 'Elliptical (minutes)'] : ['Incline Treadmill Walk', 'Stationary Bike (minutes)']; }
  /* hybrid with one day only: the running comes after the weights, on the treadmill */
  if (train === 'both' && !runs && gymDays.length && a.setup === 'gym' && !legs && f.mode !== 'walk') { o.name = 'Treadmill Run'; o.alt = 'Incline Treadmill Walk'; o.min = after = Math.max(after, min >= 45 ? 15 : 10); }
  const left = goal - runMin - after * gymDays.length; o.walks = clamp(Math.ceil(left / 30), left > 10 ? 1 : 0, Math.max(1, rest - (f.n < 6 ? 1 : 0))); if (rest < 1) o.walks = 0; o.walk = o.walks ? clamp(Math.round(left / o.walks / 5) * 5, 20, 45) : 0;
  o.week = after * gymDays.length + o.walk * o.walks; o.goal = goal;
  const kind = o.name.replace(/ \(.*\)/, ''), w = o.walk ? tr('{0} rest din {1} min walk', o.walks, o.walk) : '';
  o.why = runs >= 2 ? tr(f.mode === 'walk' ? 'Cardio alag se nahi: walk ke din hi cardio hain.{0}' : 'Cardio alag se nahi: running hi cardio hai.{0}', w ? ' ' + w + '.' : '') : after ? tr('{0}: weights ke baad {1} min {2}{3}.', lose ? tr('Weight kam karna hai') : tr('Dil aur stamina ke liye'), after, kind, w ? ', ' + w : '') : lose ? tr(a.setup === 'gym' ? 'Weight kam karna hai: workout me cardio ka time nahi hai, isliye {0}.' : 'Weight kam karna hai: workout ghar par hai, isliye cardio alag: {0}.', w || tr('roz ke steps badhao')) : grow ? tr(g === 'gain' ? 'Weight badhana hai: cardio kam rakha hai{0}.' : 'Muscle banana hai: cardio kam rakha hai{0}.', w ? ', ' + w : '') : w ? tr('Halka cardio: {0}.', w) : tr('Alag cardio ki zaroorat nahi.');
  return o;
}
const REP = { main: [['10-12', '8-10', '6-8'], ['10-12', '8-12', '8-10'], ['10-12', '6-8', '5-7']], big: [['10-12', '8-12', '8-10'], ['12-15', '10-12', '10-12'], ['10-12', '8-10', '8-10']], iso: [['12-15', '10-15', '10-15'], ['12-15', '12-15', '12-15'], ['12-15', '12-15', '10-15']] };
/* gym, running or both: the coach's word first, then the client's answer. No answer (an old form): running goals or a running level mean hybrid */
export const trainOf = (a, dir = DIR0) => dir.train && dir.train !== 'auto' ? dir.train : a.train || (a.setup === 'run_only' ? 'run' : a.runLevel || (a.goals || []).some(g => g === 'stamina' || g === 'marathon') ? 'both' : 'gym');
/* days since the last workout or run. Somebody who never writes anything down is not "away" */
function awayOf(W) { if (!W) return 0; const now = K.now(), T = [...(W.ws || []).map(w => w.start), ...K.runsOf(W).map(r => new Date(r.date + 'T12:00:00').getTime())].filter(t => t > 0 && t <= now); return T.length ? Math.floor((now - Math.max(...T)) / DAY) : 0; }
/* the last seven days against the plan he had: { want, days, left = gym exercises he never did }. null = the plan is younger than that */
function doneOf(cur, W) {
  if (!cur || !W || !/^\d{4}/.test(cur.start)) return null; const now = K.now(), s = new Date(cur.start + 'T00:00:00').getTime(), n = Math.floor((now - s) / DAY); if (n < 5) return null;
  const from = Math.max(s, now - 7.5 * DAY), ws = (W.ws || []).filter(w => w.start >= from && w.start <= now), D = new Set([...ws.map(w => K.ymdT(new Date(w.start))), ...K.runsOf(W).filter(r => { const t = new Date(r.date + 'T12:00:00').getTime(); return t >= from && t <= now; }).map(r => r.date)]), on = cur.days.filter(d => !d.rest && d.items.length), ids = new Set(ws.flatMap(w => w.items.filter(it => it.sets.some(q => q.done)).map(it => K.exInfo(it.ex, W.custom).id)));
  return { want: on.length, days: D.size, left: [...new Set(on.flatMap(d => d.items).filter(x => !K.tpRun(x)).map(x => K.tpEx(x)).filter(r => r && !/Cardio/.test(r.muscle) && !ids.has(r.id)).map(r => r.name))] };
}
/* exercises of the plan the client names in his own words */
function namedIn(t, cur) {
  const nm = s => ` ${String(s || '').toLowerCase().replace(/\(.*?\)/g, ' ').replace(/[^a-z0-9]+/g, ' ').replace(/s\b/g, '').trim()} `, s = nm(t); if (!s.trim()) return []; const L = [...new Map(cur.days.flatMap(d => d.rest ? [] : d.items).map(x => K.tpEx(x)).filter(r => r && r.k !== 'kt').map(r => [r.id, r])).values()], full = L.filter(r => s.includes(nm(r.name)));
  return full.length ? full : L.filter(r => NAMED.some(w => s.includes(nm(w)) && nm(r.name).includes(nm(w)))).slice(0, 3);
}
/* the form says beginner, the records say otherwise: 12 weeks with us and 40 workouts in the last half year; or 8 runs in four weeks with one of 6 km */
function grown(a, W, o) {
  if (!W) return {}; const now = K.now(), out = {}, was = o.cur && /week (\d+)/i.exec(o.cur.name || ''), n = (W.ws || []).filter(w => w.start > now - 182 * DAY && w.start <= now && w.items.some(it => K.exInfo(it.ex, W.custom).k !== 'kt')).length, R = K.runsOf(W).filter(r => new Date(r.date + 'T12:00:00').getTime() > now - 28 * DAY);
  if (a.level === 'beginner' && was && +was[1] >= 12 && n >= 40) out.level = 'intermediate'; if ((a.runLevel || a.level) === 'beginner' && R.length >= 8 && R.some(r => r.km >= 6)) out.runLevel = 'intermediate'; return out;
}
/* the days of the week when some of them must stay free: the same workouts on the best of the other days */
function placeWeek(map, off, soft, both) {
  if (![...map].some((k, d) => k !== '-' && off.includes(d))) return map; const S = [...map].map((k, d) => [k, d]).filter(x => x[0] !== '-'), free = [0, 1, 2, 3, 4, 5, 6].filter(d => !off.includes(d)); let best = null;
  const cost = m => { let c = 0; for (let d = 0; d < 7; d++) { const k = m[d], x = m[(d + 1) % 7]; if (k === '-' || x === '-') continue; c += .6; if (k === 'G' && (x === 'Q' || x === 'L')) c += 9; else if (k === 'L') c += 1.5; else if (k !== 'G' && x !== 'G') c += soft ? 4 : 2; else if (k === 'G' && x === 'G') c += both ? 1.5 : .5; } if (m.includes('L') && m.indexOf('L') < 5) c += .8; return c; };
  /* every order of the workouts, the fewer changed places the better */
  const seqs = []; (function mix(L, left, moved) { if (!left.length) { seqs.push({ q: L, moved }); return; } left.forEach((x, i) => { if (left.findIndex(y => y[0] === x[0]) === i) mix([...L, x], left.filter((_, j) => j !== i), moved + i); }); })([], S, 0);
  (function go(i, at, D) { if (D.length === S.length) { seqs.forEach(({ q, moved }) => { const m = Array(7).fill('-'); D.forEach((d, j) => { m[d] = q[j][0]; }); const c = cost(m) + moved * .3 + D.reduce((t, d, j) => t + Math.abs(d - q[j][1]), 0) * .05; if (!best || c < best.c - 1e-9) best = { c, m: m.join('') }; }); return; } for (let k = at; k < free.length; k++) go(i + 1, k + 1, [...D, free[k]]); })(0, 0, []);
  return best ? best.m : map;
}
/* the whole frame. o: { checks, W, cur, start, dir, from (ms of the assessment), redo (make the running week again: its number stays, and a plan that was not made by the app counts as none) } */
export function frame(a0, o = {}) {
  const checks = o.checks || [], W = o.W; a0 = K.nowOf(a0, checks); const upLv = grown(a0, W, o); a0 = { ...a0, ...upLv };
  const dir = { ...DIR0, ...(o.dir || {}) }, last = checks[checks.length - 1], fresh = last && K.now() - new Date(last.id + 'T00:00:00').getTime() < 9 * DAY ? last : null, start = o.start || K.nextMon(), train = trainOf(a0, dir), setup = dir.place !== 'auto' ? dir.place : a0.setup === 'run_only' ? 'home_none' : a0.setup, a = { ...a0, setup }, lim = limits(a, checks);
  const avail = fresh && fresh.nextDays != null ? fresh.nextDays : dir.days !== 'auto' ? +dir.days : a.daysPerWeek, off = [...new Set([...(Array.isArray(dir.off) ? dir.off : a.offDays || []), ...busyDays(fresh && fresh.nextNote)])].filter(k => k >= 0 && k < 7), n = Math.max(0, Math.min(6, avail, 7 - off.length)), i = n - 1, goals = goalsFor(a, dir), way = K.dpWay(a, dir);
  /* a race or an exam run: target = as it was given, race = the plan really works towards it */
  const R0 = W ? K.runsOf(W) : [], target = RC.raceOf(a, dir, start), to = target && !target.past && train !== 'gym' && !lim.heart && !lim.warn && !lim.baby ? target : null, near = to && to.week <= 16;
  const bal = dir.mixrun !== 'auto' ? dir.mixrun : near ? ['muscle', 'gain'].includes(goals[0]) && n !== 5 ? 'same' : 'less' : ['stamina', 'marathon'].includes(goals[0]) ? 'less' : ['muscle', 'gain'].includes(goals[0]) && n !== 5 ? 'more' : 'same';
  let map = n < 1 ? '-------' : WEEK[train === 'both' ? bal : train][i];
  if (near && map === 'E-G--L-') map = 'Q-G--L-'; if (near && train === 'both' && n === 3 && map === 'G-E-G--') map = 'G-Q-G--'; if (near && train === 'run' && n === 2) map = '--Q---L';
  const drop = fresh && fresh.feedback === 'confusing' && o.cur ? namedIn(fresh.feedbackNote, o.cur) : [];
  const rl = a.runLevel || a.level || 'beginner', slow = lim.noJump || legPain(lim) || lim.bp || lim.older, R4 = R0.filter(r => new Date(r.date + 'T12:00:00').getTime() >= K.now() - 28 * DAY), base = Math.max(0, ...R4.map(r => r.km));
  /* fast running for a target: from the intermediate level on, a beginner after six runs in four weeks. Never with pain in the legs, high BP, a heavy body or from 55 years on */
  const quick = to && !slow && (rl !== 'beginner' || R4.length >= 6 && base >= Math.min(3, to.km) * .8), extra = new Set(quick ? ['Tempo Run', 'Intervals', 'Time Trial'] : to && to.week < 1 ? ['Time Trial'] : []);
  const all = K.rows().filter(r => r.status !== 'deleted'), no = new Set([...dir.no, ...drop.map(r => r.id).filter(id => !dir.must.includes(id))]), must = new Set(dir.must), pool = all.filter(r => !no.has(r.id) && (must.has(r.id) || extra.has(r.name) || !blocked(r, a, lim))), names = new Set(pool.map(r => r.name)), kinds = p => new Set(MOVES[p].flatMap(x => x.slice(1).flatMap(t => t.split('|'))).filter(n => names.has(n))).size, can = p => kinds(p) > 0;
  const from = o.from || K.now(), first = (!o.cur || !!o.redo && !/week \d/i.test(o.cur.name || '')) && !checks.length, ms = d => new Date(d + 'T00:00:00').getTime(), was = o.cur && /week (\d+)/i.exec(o.cur.name || ''), /* the number goes on from the plan the client has now */ weekNo = first || o.redo && !was ? 1 : was && /^\d{4}/.test(o.cur.start) ? +was[1] + Math.max(o.redo ? 0 : 1, Math.round((ms(start) - ms(o.cur.start)) / (7 * DAY))) : Math.max(2, Math.round((ms(start) - from) / (7 * DAY)) + 1), lv0 = LV[a.level] ?? 0, simple = fresh && fresh.feedback === 'confusing' && !drop.length, lv = simple ? 0 : lv0, min = +a.sessionMin || 45;
  /* one day a week and no treadmill: gym one week, running the next */
  if (train === 'both' && n === 1 && a.setup !== 'gym' && weekNo % 2 === 0) map = WEEK.run[0];
  /* a lighter week: after two weeks of "too hard" or no energy, and every 6th week once the client is past the beginning */
  const two = checks.slice(-2), tired = two.length === 2 && two.every(x => x.energy <= 2 || x.feedback === 'hard'), light = !!lim.warn || !first && (tired || !(to && to.week <= 3) && (lv0 > 0 || weekNo > 6) && weekNo % 6 === 0), hard = dir.hard !== 'auto' ? { light: .75, normal: 1, hard: 1.2 }[dir.hard] : 1;
  /* back after two weeks or more without a workout; fewer than half of the planned days done; little sleep; one week with low energy: nothing grows, some of it gets less */
  const away = first ? 0 : awayOf(W), back = away >= 14, did = first || back ? null : doneOf(o.cur, W), miss = !!did && did.want > 1 && did.days <= did.want / 2, noSleep = a.sleepHrs > 0 && a.sleepHrs < 6, low = !!fresh && fresh.energy > 0 && fresh.energy <= 2, easy = !!fresh && fresh.feedback === 'easy' && !low && !noSleep && !miss;
  const mul = hard * (light ? .6 : back ? .7 : first ? .8 : fresh && fresh.feedback === 'hard' ? .85 : low ? .9 : easy ? 1.1 : 1) * (lim.older || lim.heart ? .85 : 1) * (to && !to.week ? .65 : 1) * (noSleep && !light ? .9 : 1);
  const gymN = [...map].filter(x => x === 'G').length, bare = a.setup === 'home_none', split = dir.split !== 'auto' ? dir.split : train === 'both' || gymN <= 2 || bare ? 'mix' : 'ded', T = (split === 'ded' ? DED : bare ? (train === 'both' && gymN > 1 ? BAREH : BARE) : train === 'both' && HYB[gymN - 1] ? HYB : MIX)[gymN - 1] || [];
  const parts = T.map(p => p.filter(can));
  /* a day with nothing left but Core (home, injuries) gets a big part the day before does not have */
  parts.forEach((L, k) => { if (L.some(p => p !== 'Core')) return; const was = parts[k - 1] || [], x = ['Legs', 'Chest', 'Back', 'Shoulders'].find(p => can(p) && !was.includes(p)); parts[k] = x ? [x, 'Core'] : ['Core']; });
  const focus = [...new Set(dir.focus.map(p => p === 'Glutes' ? 'Legs' : p))].filter(can);
  /* the coach's focus: first on its day, and once more in the week where it fits */
  focus.forEach(p => { const at = parts.map((x, k) => x.includes(p) ? k : -1).filter(k => k >= 0); if (!['Core', 'Biceps', 'Triceps'].includes(p)) at.forEach(k => { parts[k] = [p, ...parts[k].filter(x => x !== p)]; }); if (gymN > 1 && at.length < 2) { const L = parts.map((x, k) => [k, at.length ? Math.min(...at.map(y => Math.abs(y - k))) : 9, x.length]).filter(x => !at.includes(x[0]) && x[2] < 5).sort((x, y) => (y[1] > 1) - (x[1] > 1) || x[2] - y[2])[0]; if (L) parts[L[0]] = [...parts[L[0]], p]; } });
  const times = {}; parts.flat().forEach(p => { times[p] = (times[p] || 0) + 1; });
  const f = { a, dir, lim, avail, n, train, bal, goals, way, lv, min, pool, names, weekNo, block: Math.floor((weekNo - 1) / 6), light, tired, first, simple, split, focus, glute: has(dir.focus, 'Glutes'), start, fresh, bare, easyRun: pool.every(r => !/^(Tempo|Intervals)/.test(r.name)), marathon: to ? to.km >= 15 : goals.includes('marathon'), target, slow, off, busy: busyDays(fresh && fresh.nextNote), back, away, miss, did, noSleep, low, easy, drop, upLv, hit: a.hit, run: train === 'gym' ? null : runBase(W, a, lim, back ? .8 : miss || low || tired || fresh && fresh.feedback === 'hard' ? 1 : 1.1) };
  f.per = !f.run ? 7.5 : f.run.pace ? f.run.pace / 60 * 1.05 : { beginner: 8, intermediate: 6.75, advanced: 5.75 }[a.runLevel || a.level] || 8;
  /* running: 'walk' = only walks (heart, or very heavy unless the coach himself asks for running), 'rw' = run and walk in turns, 'run' */
  const askRun = ['both', 'run'].includes(dir.train); f.mode = !f.run ? '' : lim.heart || lim.warn || lim.bmi >= 35 && rl !== 'advanced' && !askRun ? 'walk' : rl === 'beginner' && f.run.longest < (quick ? Math.min(4, Math.max(2, to.km * 1.25)) : 4) || lim.bmi >= 35 && rl !== 'advanced' ? 'rw' : 'run'; f.asked = a0; f.said = a0.train;
  f.race = to ? RC.fit(to, a, f.run, R0) : null;
  if (off.length) map = placeWeek(map, off, f.mode !== 'run' || f.run && f.run.soft, train === 'both');
  /* the days around the race, also the rest after one that was before this plan */
  if (target && n && train !== 'gym' && (to || target.past)) { const m = RC.raceWeek(map, target, off); if (m !== map) map = to && m.includes('X') ? RC.fewer(m, n) : m; f.n = [...map].filter(k => k !== '-').length; parts.length = Math.min(parts.length, [...map].filter(k => k === 'G').length); if (!to) f.rest = true; [...map].map((k, d) => k === 'G' ? d : -1).filter(d => d >= 0).forEach((d, k) => { if (!RC.noLegs(target, d) || !parts[k]) return; const L = parts[k].filter(p => p !== 'Legs'); parts[k] = L.some(p => p !== 'Core') ? L : ['Chest', 'Back', 'Core'].filter(can); }); }
  let g = 0, q = 0, leg = 0; f.days = [...map].map((k, d) => { if (k === '-') return { k: 'rest', d }; if (k === 'G') return { k: 'gym', d, parts: parts[g++] }; if (k === 'Q') { q++; if (f.easyRun || light || first || back || min < 35 || !f.run.known || f.mode !== 'run' || q > 1 && a.runLevel !== 'advanced') k = 'E'; } return { k: 'run', d, run: k }; });
  /* two running days in a row are never the same: the second one is a short recovery run, and for new runners or sore joints a walk (they need a day between two runs) */
  const rest1 = f.mode !== 'run' || f.run && f.run.soft, runs = f.days.filter(d => d.k === 'run'); f.days.forEach((d, k) => { if (d.run !== 'E') return; const p = f.days[(k + 6) % 7], x = f.days[(k + 1) % 7], after = p.k === 'run' && (k || p.run === 'L') && !['R', 'W'].includes(p.run); if (rest1 ? k && after || runs.length > 2 && x.run === 'L' && k < 6 : after) d.run = !rest1 ? 'R' : p.run === 'W' && k ? 'B' : 'W'; });
  /* one run a week: every second week it is a faster one */
  if (runs.length === 1 && runs[0].run === 'E' && !f.easyRun && !light && !first && !back && min >= 35 && f.run.known && f.mode === 'run' && (near ? weekNo % 3 : weekNo % 2 === 0) && !(to && to.left - runs[0].d < 4) && !f.rest && f.days[(runs[0].d + 6) % 7].k !== 'gym') runs[0].run = 'Q';
  f.cardio = cardioOf(f); if (to && to.week < 1) f.cardio = { ...f.cardio, name: '', alt: '', min: 0, walk: 0, walks: 0, week: 0, why: tr('Race ka hafta hai, isliye alag cardio nahi.') }; const room = (min - warmMin(min) - f.cardio.min) / 2.4, caps = d => train !== 'both' ? 16 : d.parts[0] === 'Legs' ? 8 : 6;
  let prev = null; f.days.forEach(d => { if (d.k !== 'gym') return; const P = d.parts, legCap = caps(d), boost = p => focus.includes(p) ? 1.3 : 1, sum = P.reduce((s, p) => s + SHARE[p] * boost(p), 0), sets = {};
    P.forEach(p => { sets[p] = clamp(Math.round(Math.min(kinds(p) * 4, room * SHARE[p] * boost(p) / sum, p === 'Legs' ? legCap : SESSION[p], WEEKLY[p][lv] * boost(p) / times[p]) * Math.min(mul, 1.25)), 2, 20); if (bare) sets[p] = Math.min(sets[p], p === 'Back' || p === 'Shoulders' ? 4 : 9); });
    /* plenty of minutes: a little more of everything, inside what one session can use */
    const all = P.reduce((s, p) => s + sets[p], 0), more = clamp(room * .7 * Math.min(1, mul) / all, 1, f.light ? 1 : 1.3); if (more > 1) P.forEach(p => { sets[p] = Math.min(kinds(p) * 4, Math.round(sets[p] * more), bare && (p === 'Back' || p === 'Shoulders') ? 4 : p === 'Legs' ? legCap : SESSION[p] + 1); });
    /* too many parts for the minutes: the last ones go (never below two sets of anything that stays) */
    let L = P.slice(), tot = () => L.reduce((s, p) => s + sets[p], 0); while (L.length > 1 && tot() > room * 1.12) { const x = L[L.length - 1]; if (sets[x] > 2 && L.length <= 3) { const b = L.reduce((m, p) => sets[p] > sets[m] ? p : m, L[0]); sets[b]--; } else {
      /* next to another gym day: the part both days have goes first, so the two days stay different */
      const near = prev && prev.d === d.d - 1 ? prev.parts : [], y = L.slice(1).reverse().find(p => near.includes(p) && !focus.includes(p)) || x; L = L.filter(p => p !== y); delete sets[y]; } }
    d.parts = L; d.sets = sets; d.name = dayName(L); d.focus = L.includes('Legs') && times.Legs > 1 ? (leg++ % 2 ? 'hip' : 'knee') : ''; prev = d; });
  f.goalNo = ['muscle', 'gain'].includes(goals[0]) ? 0 : train === 'both' ? 2 : f.way < 0 || goals[0] === 'general' ? 1 : 0; return f;
}

/* ================= exercises =================
   body part → slots in training order, each [slot, for beginners, for the rest, for advanced]. The first two or three that are allowed take turns, a new one every 6 weeks. */
const MOVES = {
  Chest: [['flat', 'Machine Chest Press|Bench Press (Dumbbell)|Hammer Strength Chest Press|Bench Press (Smith Machine)|Floor Press (Dumbbell)|Knee Push-up|Band Chest Press|Push-up', 'Bench Press (Barbell)|Bench Press (Dumbbell)|Hammer Strength Chest Press|Machine Chest Press|Floor Press (Dumbbell)|Push-up|Band Chest Press'],
    ['incline', 'Incline Machine Press|Incline Bench Press (Dumbbell)|Incline Bench Press (Smith Machine)|Push-up|Wide Push-up', 'Incline Bench Press (Dumbbell)|Incline Bench Press (Barbell)|Incline Machine Press|Wide Push-up|Push-up'],
    ['fly', 'Pec Deck|Machine Fly|Cable Crossover (Mid Fly)|Wide Push-up', 'Cable Crossover (Mid Fly)|Pec Deck|Incline Cable Fly|Dumbbell Fly|Squeeze Press (Dumbbell)|Diamond Push-up'], ['more', 'Hammer Strength Chest Press|Cable Crossover (Mid Fly)|Push-up', 'Decline Machine Press|Hammer Strength Chest Press|Push-up|Diamond Push-up']],
  Back: [['vert', 'Lat Pulldown|Machine Lat Pulldown|Close-grip Lat Pulldown|Assisted Pull-up (Machine)|Band Pulldown', 'Lat Pulldown|Wide-grip Lat Pulldown|Assisted Pull-up (Machine)|Pull-up|Band Pulldown', 'Pull-up|Lat Pulldown|Weighted Pull-up|Band Pulldown'],
    ['row', 'Seated Cable Row|Machine Row|Chest-supported T-Bar Row|One-arm Dumbbell Row|Bent-over Dumbbell Row (Both arms)|Band Row|Superman', 'Bent-over Row (Barbell)|Seated Cable Row|T-Bar Row|Chest-supported T-Bar Row|One-arm Dumbbell Row|Band Row|Superman'],
    ['row2', 'One-arm Dumbbell Row|Chest-supported Dumbbell Row|Hammer Strength Low Row|Machine Row|Bent-over Dumbbell Row (Both arms)|Shoulder Blade Squeeze', 'One-arm Dumbbell Row|Hammer Strength High Row|Chest-supported Dumbbell Row|Machine Row|Bent-over Dumbbell Row (Both arms)|Shoulder Blade Squeeze'],
    ['iso', 'Straight-arm Pulldown|Face Pull|Superman', 'Straight-arm Pulldown|Cable Pullover (Rope)|Face Pull|Superman'], ['low', 'Back Extension (Hyperextension)|Superman', 'Back Extension (Hyperextension)|Face Pull|Superman']],
  Legs: [['knee', 'Leg Press|Goblet Squat|Squat (Smith Machine)|Horizontal Leg Press|Dumbbell Squat|Bodyweight Squat|Sit-to-Stand (Bench)|Wall Sit (seconds)', 'Back Squat (Barbell)|Leg Press|Hack Squat|Goblet Squat|Dumbbell Squat|Bodyweight Squat|Wall Sit (seconds)'],
    ['hip', 'Romanian Deadlift (Dumbbell)|Cable Pull-through|Hip Thrust (Machine)|Glute Bridge', 'Romanian Deadlift|Romanian Deadlift (Dumbbell)|Hip Thrust|Hip Thrust (Machine)|Single-leg Romanian Deadlift|Single-leg Glute Bridge|Glute Bridge'],
    ['curl', 'Seated Leg Curl|Lying Leg Curl|Standing Leg Curl|Glute Bridge|Frog Pump', 'Lying Leg Curl|Seated Leg Curl|Standing Leg Curl|Single-leg Glute Bridge|Glute Bridge|Frog Pump'],
    ['single', 'Step-up|Split Squat|Goblet Squat|Bodyweight Lunge|Wall Sit (seconds)', 'Walking Lunge|Bulgarian Split Squat|Split Squat|Step-up|Reverse Lunge|Bodyweight Lunge|Wall Sit (seconds)'],
    ['ext', 'Leg Extension|Single-leg Leg Extension|Wall Sit (seconds)', 'Leg Extension|Single-leg Leg Press|Reverse Lunge|Wall Sit (seconds)'],
    ['glute', 'Hip Thrust (Machine)|Hip Thrust (Smith Machine)|Hip Abduction (Machine)|Cable Glute Kickback|Single-leg Glute Bridge|Frog Pump', 'Hip Thrust|Hip Thrust (Machine)|Hip Thrust (Smith Machine)|Cable Glute Kickback|Hip Abduction (Machine)|Single-leg Glute Bridge|Single-leg Hip Thrust|Frog Pump'],
    ['calf', 'Standing Calf Raise|Seated Calf Raise|Calf Press (Leg Press)|Single-leg Calf Raise|Bodyweight Calf Raise', 'Standing Calf Raise|Seated Calf Raise|Smith Machine Calf Raise|Single-leg Calf Raise|Bodyweight Calf Raise']],
  Shoulders: [['press', 'Machine Shoulder Press|Seated Dumbbell Shoulder Press|Dumbbell Shoulder Press|Landmine Shoulder Press', 'Seated Dumbbell Shoulder Press|Overhead Press (Barbell)|Machine Shoulder Press|Dumbbell Shoulder Press|Landmine Shoulder Press|Pike Push-up'],
    ['side', 'Lateral Raise|Machine Lateral Raise|Cable Lateral Raise', 'Lateral Raise|Cable Lateral Raise|Machine Lateral Raise'], ['rear', 'Reverse Pec Deck|Rear Delt Fly|Cable Rear Delt Fly|Band Pull-apart', 'Reverse Pec Deck|Cable Rear Delt Fly|Rear Delt Fly|Band Pull-apart'], ['more', 'Shrug|Front Raise|Shrug (Machine)', 'Shrug|Cable Front Raise|Front Raise|Arnold Press']],
  Biceps: [['curl', 'Dumbbell Curl|Cable Curl|Machine Bicep Curl|Band Curl', 'EZ Bar Curl|Barbell Curl|Cable Curl|Dumbbell Curl|Band Curl'], ['hammer', 'Hammer Curl|Rope Hammer Curl (Cable)', 'Hammer Curl|Cross-body Hammer Curl|Rope Hammer Curl (Cable)'], ['long', 'Preacher Curl|Concentration Curl', 'Incline Dumbbell Curl|Preacher Curl|Bayesian Cable Curl|Concentration Curl']],
  Triceps: [['push', 'Tricep Pushdown (Rope)|Tricep Pushdown|Machine Tricep Extension|Overhead Tricep Extension|Band Tricep Pushdown', 'Tricep Pushdown (Rope)|Tricep Pushdown (V-bar)|Tricep Pushdown|Overhead Tricep Extension|Band Tricep Pushdown'], ['over', 'Overhead Cable Tricep Extension (Rope)|One-arm Overhead Tricep Extension|Tricep Kickback (Dumbbell)', 'Overhead Cable Tricep Extension (Rope)|Overhead Tricep Extension|One-arm Overhead Tricep Extension|Tricep Kickback (Dumbbell)'],
    ['more', 'Tricep Kickback (Dumbbell)|Tricep Kickback (Cable)', 'EZ Bar Skull Crusher|Close-grip Bench Press|Dumbbell Skull Crusher|Single-arm Tricep Pushdown|Tricep Kickback (Dumbbell)']],
  Core: [['hold', 'Plank (seconds)|Dead Bug|Bird Dog', 'Plank (seconds)|Kneeling Ab Wheel Rollout|Dead Bug'], ['crunch', 'Reverse Crunch|Ab Crunch Machine|Crunch|Dead Bug', 'Cable Crunch|Hanging Knee Raise|Reverse Crunch|Bicycle Crunch|Dead Bug'], ['side', 'Side Plank (seconds)|Pallof Press|Bird Dog', 'Pallof Press|Side Plank (seconds)|Bird Dog']] };
/* the slots of a body part for one day: the least used of the week first, a big exercise in front, legs always front and back of the thigh in turns */
const BIG = { Chest: ['flat', 'incline', 'more'], Back: ['vert', 'row', 'row2'], Shoulders: ['press'] };
function slotsOf(p, f, d, count) {
  const L = MOVES[p], S = k => L.find(s => s[0] === k), ok = k => S(k).slice(1).some(t => t.split('|').some(n => f.names.has(n))), least = A => A.filter(ok).map((k, i) => [k, count(p + k), i]).sort((x, y) => x[1] - y[1] || x[2] - y[2]).map(x => x[0]);
  if (p === 'Legs') { const hipDay = f.glute || d.focus === 'hip', H = f.glute || hipDay ? [...least(['hip', 'glute']), 'curl'] : d.focus === 'knee' ? ['curl', ...least(['hip', 'glute'])] : ['hip', 'curl', 'glute'], Q = [...least(hipDay && !f.glute ? ['single', 'knee'] : ['knee', 'single']), 'ext'];
    return [...new Set((f.glute ? [H[0], Q[0], H[1], H[2], 'calf', Q[1], Q[2]] : hipDay ? [H[0], Q[0], 'curl', 'calf', H[1], Q[1], Q[2]] : [Q[0], H[0], Q[1], H[1], 'calf', Q[2], H[2]]).filter(Boolean))].map(S); }
  const all = L.map(s => s[0]), lead = BIG[p] ? least(BIG[p])[0] : null, two = p !== 'Back' ? [] : lead === 'vert' ? least(['row', 'row2']) : ['vert']; return (lead ? [...new Set([lead, ...two.slice(0, 1), ...least(all)])] : least(all)).map(S);
}
const CUE = [[/deadlift/i, 'kamar seedhi, kulhe peeche'], [/squat|leg press|lunge|step-up/i, 'ghutna panje ki line me'], [/bench press|chest press|floor press|push-up/i, 'kohni 45 degree, control se neeche'], [/pulldown|pull-up|\brow\b/i, 'kohni se kheecho, jhatka nahi'], [/shoulder press|overhead press/i, 'pet tight, kamar mat modo'], [/lateral raise/i, 'halka weight, kandhe tak hi'], [/plank/i, 'kulhe girne mat do'], [/thrust|bridge/i, 'upar 1 sec roko'], [/calf/i, 'poora neeche, upar 1 sec roko']];
const cue = n => (CUE.find(([r]) => r.test(n)) || [])[1] || '';
/* minutes → "m:ss" */
const mmss = s => { s = Math.round(s / 5) * 5; return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

/* how each exercise of the running plan went, and the weight for next time: id → { kg, up, down, line } */
const span = t => { const m = String(t || '').match(/\d+/g); return m ? [+m[0], +(m[1] || m[0])] : null; };
export function progress(cur, W, from, to, hold) {
  const out = new Map(); if (!W) return out; const log = new Map(), first = w => w.start >= to - 42 * DAY && w.start < to;
  /* the newest workout with the exercise counts; within the last 6 weeks, so a week off does not lose the weight */
  W.ws.filter(first).slice().sort((a, b) => b.start - a.start).forEach(w => w.items.forEach(it => { const ex = K.exInfo(it.ex, W.custom), S = it.sets.filter(x => x.done && x.tag !== 'w' && +x.r > 0); if (S.length) { const was = log.get(ex.id); if (!was) log.set(ex.id, { r: ex, S, at: w.start, past: [] }); else if (was.past.length < 3) was.past.push(S); } }));
  const plan = new Map(); if (cur) cur.days.forEach(d => !d.rest && d.items.forEach(x => { const r = K.tpEx(x); if (r && !plan.has(r.id)) plan.set(r.id, x); }));
  log.forEach(({ r, S, at, past }, id) => { if (!['wr', 'r'].includes(r.k)) return; const x = plan.get(id), t = x && span(x.tgt), top = Math.max(...S.map(q => +q.w || 0)), T = S.filter(q => (+q.w || 0) >= top * .95), low = t && T.every(q => q.r < t[0]), full = t && T.length >= Math.min(2, +x.sets || 1) && T.every(q => q.r >= t[1]), big = /squat|deadlift|leg press|hip thrust/i.test(r.name) && top >= 40;
    /* two weeks or more since the last time: start lighter. The same weight with no more reps in four workouts: step back once, then up again */
    const gap = Math.floor((to - at) / DAY), rest = gap >= 28 ? .8 : gap >= 14 ? .9 : 1, bestR = L => Math.max(...L.filter(q => (+q.w || 0) >= top * .98).map(q => +q.r), 0), stuck = rest === 1 && top > 0 && !hold && past.length === 3 && !full && past.every(L => Math.abs(Math.max(...L.map(q => +q.w || 0)) - top) < top * .02) && bestR(T) <= bestR(past[2]) && bestR(T) <= bestR(past[1]);
    const step = r.equip === 'Dumbbell' ? (top >= 15 ? 2.5 : 1) : big ? 5 : 2.5, up = full && !hold && rest === 1 && at >= from, kg = r.k !== 'wr' || !top ? 0 : rest < 1 ? Math.max(1, r5(top * rest)) : stuck ? Math.max(1, r5(top * .9)) : low ? Math.max(1, r5(top * .92)) : up ? top + step : top; out.set(id, { kg, top, reps: Math.max(...T.map(q => +q.r)), up, down: low, gap: rest < 1 ? gap : 0, stuck, done: at >= from }); });
  return out;
}
/* both ends of a run. Runs known: km from 80% up to the most that is safe now, pace around his usual easy pace (by = [fast end, slow end] as parts of it).
   No run yet: only the maximum of both (lim), more = seconds a km slower than the top for this kind of run */
function ends(f, km, by, more, fix) {
  const R = f.run, nice = v => v >= 3 ? Math.floor(v * 2 + .01) / 2 : k1(v), hi = fix ? k1(km) : Math.max(.2, nice(km)), lo = fix ? hi : Math.max(.2, nice(km * .8)), o = { km: hi };
  if (R.known) o.kmMin = hi - lo >= .2 ? lo : hi; else if (fix) o.kmMin = hi; else o.lim = 1;
  if (R.pace) { o.pace = mmss(R.pace * by[0]); o.paceMax = mmss(R.pace * by[1]); } else { o.pace = mmss(R.top + more); o.lim = 1; } return o;
}
/* ---------- the finished week ---------- */
export function makePlan(f, o = {}) {
  const { a, lim, lv, dir } = f, by = new Map(f.pool.map(r => [r.name, r])), week = new Map(), lastOn = new Map(), v = K.tpBlank(), P = o.log || new Map(), G = f.goalNo, soft = lim.calm, keep = {};
  /* what the client already does stays for 6 weeks, also when the coach put it there by hand */
  const cur = o.cur && !(f.weekNo > 1 && (f.weekNo - 1) % 6 === 0) && !f.simple ? o.cur : null; if (cur) cur.days.forEach(d => !d.rest && d.items.forEach(x => { const r = K.tpEx(x); if (r && by.has(r.name) && MOVES[r.muscle]) (keep[r.muscle] = keep[r.muscle] || new Set()).add(r.name); }));
  const inSlot = (s, n) => s.slice(1).some(t => t.split('|').includes(n)), must = dir.must.map(id => f.pool.find(r => r.id === id)).filter(Boolean);
  const item = (r, sets, slot, main) => { const n = r.name, big = COMPOUND.test(n) && !SMALL.test(n), L = P.get(r.id), rir = soft || f.first ? 3 : lv ? 2 : 3; let tgt = REP[main && big ? 'main' : big ? 'big' : 'iso'][G][lv] + ' reps';
    if (soft && big) tgt = '10-15 reps'; if (r.k === 'r') { const mx = L && L.reps ? L.reps : 0; tgt = /superman|bird dog|dead bug|bridge|frog|squeeze/i.test(n) ? '12-15 reps' : /pull-up|dip|pike/i.test(n) ? (mx > 10 ? '8-12 reps' : '5-8 reps') : mx >= 20 ? '20-25 reps' : mx >= 15 ? '15-20 reps' : r.muscle === 'Core' ? '12-15 reps' : lv ? '10-15 reps' : '8-12 reps'; } if (r.k === 'sec') tgt = `${clamp((lv ? 40 : 25) + Math.min(f.weekNo - 1, 5) * 5, 20, 60)} sec`; if (r.k === 'wd' || r.k === 'd') tgt = '20 m';
    const N = []; if (L && L.kg) N.push(L.gap ? `${k1(L.kg)} kg se wapas shuru karo, ${L.gap} din baad kar rahe ho` : L.stuck ? `${k1(L.kg)} kg karo: 4 baar se ${k1(L.top)} kg par ruke ho, thoda kam karke reps badhao` : L.up ? `${k1(L.kg)} kg karo, pichhli baar ${k1(L.top)} kg poora hua` : L.down ? `${k1(L.kg)} kg rakho, pehle reps poore karo` : `${k1(L.kg)} kg, ek rep zyada karne ki koshish`); else if (r.k === 'wr' && !f.first) N.push(`Nayi exercise: aisa weight jisme ${rir} reps aur ho sakein`); else if (L && L.up) N.push('Is baar har set me 2 reps zyada');
    if (r.k === 'wr' || r.k === 'r') N.push(`${big && main ? '2 min' : big ? '90 sec' : '60 sec'} rest`); const c = has(lim.parts, 'knee') && /squat|leg press|step-up|extension/i.test(n) && r.muscle === 'Legs' ? 'utna hi neeche jitna bina dard ke ho' : has(lim.parts, 'shoulder') && /press|raise|pulldown/i.test(n) && ['Chest', 'Shoulders', 'Back'].includes(r.muscle) ? 'dard wali jagah se pehle ruko' : cue(n); if (c && (f.weekNo < 5 || !L)) N.push(c); return { ex: r.id, name: n, muscle: r.muscle, k: r.k, sets, tgt, note: N.join('. ').slice(0, 200), _r: r }; };
  f.days.forEach(d => { const D = v.days[d.d]; if (d.k === 'rest') return; D.rest = false;
    if (d.k === 'run') return runDay(D, d); D.name = d.name.slice(0, 40); const today = new Set(), Q = [];
    d.parts.forEach(p => { const S = d.sets[p], two = p === 'Biceps' || p === 'Triceps' || p === 'Core', nEx = clamp(Math.round(S / 3), 1, f.split === 'mix' ? d.parts.length < 4 ? 3 : 2 : p === 'Legs' ? 6 : 4), got = [];
      let L = slotsOf(p, f, d, k => week.get(k) || 0);
      const add = (r, s) => { got.push([r, s]); today.add(r.name); lastOn.set(r.name, d.d); week.set(p + (s ? s[0] : '*'), (week.get(p + (s ? s[0] : '*')) || 0) + 1); week.set(r.name, 1); };
      must.filter(r => r.muscle === p && !week.has(r.name)).slice(0, nEx).forEach(r => { const s = L.find(x => inSlot(x, r.name)); if (s) L = L.filter(x => x !== s); add(r, s); });
      for (const s of L) { if (got.length >= nEx) break; const C = [...new Set([s[lv + 1] || s[2], s[2], s[1]].join('|').split('|'))].filter(n => by.has(n) && !today.has(n)); if (!C.length) continue;
        const old = keep[p] && [...keep[p]].find(n => inSlot(s, n) && !today.has(n) && !week.has(n)), free = n => /Bodyweight|Band/.test(by.get(n).equip), fresh = C.filter(n => !week.has(n) && (free(C[0]) || !free(n))), T = fresh.length ? fresh : [...C].sort((x, y) => (lastOn.get(x) === d.d - 1) - (lastOn.get(y) === d.d - 1)), kind = by.get(T[0]).equip, same = T.slice(0, 3).filter((n, i) => !i || !free(n) || kind === 'Bodyweight'), n = old || T[0] && same[f.block % Math.min(same.length, s === MOVES[p][0] ? 2 : 3)]; if (n) add(by.get(n), s); }
      /* the coach's own additions that fit no slot take the last place */
      const own = keep[p] && [...keep[p]].find(n => !MOVES[p].some(s => inSlot(s, n)) && !today.has(n) && !week.has(n)); if (own && got.length > 1) { const x = got.pop(); today.delete(x[0].name); add(by.get(own), null); }
        if (p === 'Legs' && got.length > 1 && /frog/i.test(got[0][0].name)) got.push(got.shift());
    if (p !== 'Legs') got.sort((x, y) => (COMPOUND.test(y[0].name) && !SMALL.test(y[0].name)) - (COMPOUND.test(x[0].name) && !SMALL.test(x[0].name)));
      if (!got.length) return; const base = Math.floor(S / got.length), over = S - base * got.length, cap = two ? 4 : 5; got.forEach(([r, s], i) => Q.push({ p, i, x: item(r, clamp(base + (i < over ? 1 : 0), 2, cap), s, !i && d.parts.indexOf(p) < 2 && !two) })); });
    D.items = f.split === 'mix' ? [0, 1].flatMap(k => Q.filter(q => (q.i > 0 ? 1 : 0) === k && !['Biceps', 'Triceps', 'Core'].includes(q.p))).concat(Q.filter(q => ['Biceps', 'Triceps'].includes(q.p)), Q.filter(q => q.p === 'Core')).map(q => q.x) : Q.map(q => q.x);
    const lim0 = f.min - f.cardio.min; while (dayMin(D, f.min) > lim0 * 1.05 && D.items.some(x => x.sets > 2)) { const x = D.items.slice().reverse().sort((x, y) => y.sets - x.sets)[0]; x.sets--; } while (dayMin(D, f.min) > lim0 * 1.05 && D.items.length > 2) { /* a body part never loses its only exercise while another has two */ let i = D.items.length - 1; for (let k = i; k >= 0; k--) if (D.items.filter(x => x.muscle === D.items[k].muscle).length > 1) { i = k; break; } D.items.splice(i, 1); }
    if (f.cardio.min) { const leg = d.parts[0] === 'Legs' && f.split === 'ded', n = leg && by.has(f.cardio.alt) ? f.cardio.alt : by.has(f.cardio.name) ? f.cardio.name : f.cardio.alt, r = by.get(n); if (r) D.items.push(r.k === 'kt' ? { ex: r.id, name: n, muscle: r.muscle, k: r.k, sets: 1, km: k1(/run/i.test(n) ? f.cardio.min / (f.mode === 'rw' ? 11 : f.per) : f.cardio.min / 60 * 4.8), pace: '', tgt: '', ...(/run/i.test(n) ? { ...ends(f, f.cardio.min / (f.mode === 'rw' ? 11 : f.per), [1, 1.08], 0) } : {}), note: /run/i.test(n) ? `${f.cardio.min} min halki running${f.mode === 'rw' ? ': 1 min run, 2 min walk, isi tarah' : ', itni speed ki baat kar sako'}.` : `${f.cardio.min} min${/incline/i.test(n) ? `, incline ${f.weekNo < 4 ? '4-6' : '6-10'}%, speed 4.5-5.5` : ', speed 5-6'}. Handle mat pakdo, saans tez par baat ho sake.`, _r: r } : { ex: r.id, name: n, muscle: r.muscle, k: r.k, sets: 1, tgt: `${f.cardio.min} min`, note: 'Ek jaisi speed, saans tez par baat ho sake.', _r: r }); }
    D.note = `Warm-up ${warmMin(f.min)} min: halki walk ya cycle, phir pehli exercise ke ${lv ? 2 : 1} halke set.`; });
  function runDay(D, d) {
    const R = f.run, rc = f.race, lt = (f.light ? .75 : 1) * (rc ? rc.ease : 1), n = f.days.filter(x => x.k === 'run'), e = n.reduce((t, x) => t + ({ E: 1, R: .7 }[x.run] || 0), 0), walk = f.mode === 'walk', rw = f.mode === 'rw', perKm = walk || rw ? 11 : f.per, cap = f.min / perKm, long = Math.min(R.longMax, rc ? rc.peak : f.marathon ? 32 : Infinity) * lt, hasL = n.some(x => x.run === 'L');
    const Lk = f.marathon ? long : Math.min(long, cap * 1.05), qk = n.some(x => x.run === 'Q') ? Math.min(8, Math.max(3, R.longest * .55)) : 0, wk = R.week * Math.min(1.08, R.grow) * lt, ek = (d.run === 'R' ? .7 : 1) * clamp((wk - (hasL ? Lk : 0) - qk) / Math.max(1, e), Math.min(Math.max(1.5, R.longest * .35), Lk, cap), Math.max(1.5, Math.min(cap, (hasL ? Lk * .8 : R.longMax) * (R.soft ? .9 : 1))));
    const ez = f.rest || rc && rc.week < 2 ? Math.min(ek, Math.max(1.5, R.longest * (f.rest ? .4 : .6))) : ek;   /* around the race an easy run stays short, however few runs are left in the week */
    const mk = (name, km, x = {}) => { const r = by.get(name) || f.pool.find(q => outdoor(q)); return { ex: r.id, name: r.name, muscle: r.muscle, k: 'kt', sets: 1, km: Math.max(.2, k1(km)), pace: '', tgt: '', ...x, note: (x.note || '').slice(0, 200), _r: r }; };
    /* one run: distance and pace as a range from what he ran, or as maximums when there is no run yet. o.fix = the distance is exact (warm-up, rounds) */
    const run = (name, km, by, more, x) => mk(name, km, { ...ends(f, km, by, more, x.fix), ...x, fix: undefined, note: x.note + (R.known ? '' : ' Kitna dauda aur kitne time me, app me likho.') });
    const jog = clamp(1 + Math.floor((f.weekNo - 1) / 2), 1, 5);
    if (d.run === 'X') { D.name = RC.RACE_DAY[rc.kind]; D.items = [{ ...mk('Time Trial', 1), ...RC.raceItem(rc) }]; D.note = 'All the best! Pehle 10 min halka jog aur 3-4 chhoti tez daud. Khana 2-3 ghante pehle, kuch naya mat khao.'; return; }
    if (d.run === 'S') { const go = walk || f.rest; D.name = go ? 'Easy Walk' : 'Short Easy Run'; D.items = [go ? mk('Outdoor Walk', 2, { note: 'Aaram ki walk.' }) : run(rw ? 'Run-Walk' : 'Easy Run', Math.min(cap, clamp(R.longest * .4, 1, 3)), rw ? [1, 1.12] : [1, 1.08], rw ? 60 : 0, { note: 'Bilkul halka, pair kholne ke liye. Aakhir me 3 baar 15 sec thoda tez.' })]; D.note = 'Pehle 5 min tez walk.'; return; }
    if (walk || d.run === 'W') { const slow = d.run === 'W'; D.name = slow ? 'Easy Walk' : d.run === 'L' ? 'Long Walk' : 'Brisk Walk'; D.items = [mk(slow && by.has('Slow Walk') ? 'Slow Walk' : 'Outdoor Walk', Math.min(slow ? 2.5 : d.run === 'L' ? 4 : 3, f.min / 11), { note: slow ? walk ? 'Aaram ki walk, pairon ko halka rakhne ke liye.' : 'Aaj running nahi, aaram ki walk: pairon ko do run ke beech ek din chahiye.' : 'Tez walk, saans thodi tez par baat ho sake. Seene me dard ya chakkar aaye to turant ruko.' })]; }
    else if (d.run === 'B') { D.name = 'Brisk Walk'; D.items = [mk('Outdoor Walk', Math.min(3, f.min / 11), { note: 'Tez walk, saans thodi tez par baat ho sake.' })]; }
    else if (rw) { D.name = d.run === 'L' ? 'Long Run' : 'Easy Run'; D.items = [run('Run-Walk', d.run === 'L' ? Lk : ez, [1, 1.12], 60, { note: `${jog} min halki run, ${jog > 3 ? 1 : 2} min walk, isi tarah poora karo. Itni speed ki baat kar sako.` })]; }
    else if (d.run === 'L') { D.name = 'Long Run'; D.items = [run('Long Run', Lk, [1.03, 1.12], 15, { note: `Aaram ki speed, poore time baat ho sake.${Lk >= 12 ? ' Paani aur 45 min baad kuch meetha saath rakho.' : ''}` })]; }
    else if (d.run === 'Q') { const T = f.weekNo % 2 || has(lim.cond, 'asthma'), reps = clamp(4 + Math.floor((f.weekNo - 1) / 2), 4, a.runLevel === 'advanced' ? 10 : 7); D.name = T ? 'Tempo Run' : 'Intervals';
      const warm = r5(clamp(qk * .3, 1, 2)), room = Math.max(1.5, Math.min(qk, cap) - warm), S = rc && R.pace && rc.pace ? RC.raceRun(f, room) : null; if (S) { const [n, km, p1, p2, sets, note] = S.item; D.name = S.name; D.items = [run('Easy Run', warm, [1.04, 1.15], 30, { fix: 1, note: 'Warm-up, bilkul halka.' }), { ...run(n, km, [1, 1.05], 0, { fix: n === 'Tempo Run' ? 0 : 1, note }), ...(n === 'Tempo Run' ? {} : { km, kmMin: km }), sets, pace: mmss(p1), paceMax: mmss(Math.max(p2, p1 + 5)) }]; } else D.items = [run('Easy Run', warm, [1.04, 1.15], 30, { fix: 1, note: 'Warm-up, bilkul halka.' }), T ? run('Tempo Run', room, [.91, .96], 0, { note: 'Mushkil par control me: 3-4 shabd hi bol pao.' }) : run('Intervals', .4, [.85, .9], 0, { fix: 1, sets: Math.max(3, Math.min(reps, Math.floor(room / .5))), note: 'Har round ke baad 90 sec walk. Sab rounds ek jaisi speed.' })]; }
    else if (d.run === 'R') { D.name = 'Recovery Run'; D.items = [run('Recovery Run', ez, [1.1, 1.2], 45, { note: 'Kal ki running ke baad bilkul dheere, chhota run. Pair bhaari lagein to walk karo.' })]; }
    else { D.name = 'Easy Run'; D.items = [run('Easy Run', ez, [1, 1.08], 0, { note: 'Halki speed, poore time baat ho sake.' })]; }
    D.note = 'Pehle 5 min tez walk, baad me calf aur thigh stretch.'; }
  /* walks on rest days, best on the days without a workout next to them; at least one day stays completely free */
  if (f.cardio.walks) f.days.filter(d => d.k === 'rest').slice().sort((x, y) => (x.d === 6) - (y.d === 6)).slice(0, f.cardio.walks).forEach(d => { v.days[d.d].note = lim.heart ? `${f.cardio.walk} min bilkul halki walk` : `${f.cardio.walk} min tez walk (ek baar me ya 2 hisson me)`; });
  if (f.race) f.days.forEach(d => { if (d.k === 'rest' && f.race.left - d.d === 1) v.days[d.d].note = 'Kal ka din bada hai: aaj poora aaram, paani aur khana theek se, neend 8 ghante. Joote aur kapde aaj hi nikaal lo.'; });
  f.days.filter(d => d.k === 'rest' && !v.days[d.d].note).forEach(d => { v.days[d.d].note = 'Poora aaram. Neend 7-8 ghante.'; });
  const gname = { fatloss: 'Fat loss', muscle: 'Muscle gain', gain: 'Weight gain', stamina: 'Stamina', marathon: 'Marathon', general: 'Fitness' }[f.goals[0]] || 'Fitness'; v.name = `${f.race ? RC.raceName(f.race) : gname} · Week ${f.weekNo}${f.light ? ' · Light' : ''}`; v.start = f.start; v.weeks = 1; v.note = clientNote(f); v.days.forEach(d => d.items.forEach(x => { delete x._r; })); return v;
}
/* a few lines above the plan for the client: how hard, and what his health needs */
function clientNote(f) {
  const { lim } = f, N = [], c = lim.cond, gym = f.days.some(d => d.k === 'gym'); if (lim.warn) N.push('Jo takleef aapne likhi hai, pehle doctor ko dikhao. Tab tak sirf bahut halka karo, aur takleef ho to turant ruko.'); else if (f.back) N.push(gym ? 'Wapas aane ka hafta: sets aur weight kam hain. Aaram se shuru karo, purana weight 1-2 hafte me wapas aa jayega.' : 'Wapas aane ka hafta: km kam hain, halki speed rakho.'); else if (f.light) N.push('Is hafte weight aur sets kam hain, taaki body recover kare. Ye plan ka hissa hai.'); else if (f.first) N.push(gym && f.bare ? 'Pehla hafta: aaram se karo, form seekho. Har set ke baad 3 reps aur ho sakein, itna hi. Reps app me likho, agla plan usi se banega.' : gym ? 'Pehla hafta: aisa weight lo jisme har set ke baad 3 reps aur ho sakein. Form seekho, aur har set ka weight app me likho, agla plan usi se banega.' : 'Pehla hafta: halki speed, roz ki aadat banao.'); else if (gym) N.push(`Har set me ${lim.calm || !f.lv ? 3 : 2} reps bacha kar ruko. Saare reps ho jayein to agli baar weight badhao.`);
  if (f.race) N.push(f.race.week ? `Aapka target: ${K.kmT(f.race.km)}${f.race.sec ? ` ${K.clock(f.race.sec)} me` : ''}, ${f.race.week > 1 ? `${f.race.week} hafte bache` : '1 hafta bacha'}. Running usi ke hisaab se hai.` : 'Target wala hafta: running kam aur halki hai, taaki us din pair taaze hon.');
  if (f.rest) N.push('Race ke baad ka hafta: pair ko aaram do, dard ho to run chhod do.');
  if (f.run && f.mode !== 'walk') N.push(f.run.known ? 'Running me km aur pace ki range ke andar raho.' : 'Running me jo km aur pace likha hai wo maximum hai: usse zyada nahi, usse tez nahi. Kitna dauda aur kitna time laga, app me likho, agle hafte ki range usi se banegi.');
  if (lim.bp || lim.heart) N.push('Saans mat roko: weight uthate waqt saans chhodo. Chakkar ya seene me dard ho to turant ruko.'); if (has(c, 'diabetes')) N.push('Workout se pehle kuch khaya ho, aur glucose ya toffee saath rakho.'); if (has(c, 'asthma')) N.push('Inhaler saath rakho, warm-up dheere-dheere karo.');
  if (lim.parts.length) N.push(`${lim.parts.map(partName).join(', ')} me dard badhe to wo exercise chhod do aur mujhe batao.`); return N.join(' ').slice(0, 500);
}

/* ---------- the reasons, and what only the coach can judge ---------- */
export function whyPlan(f) {
  const L = [], g = f.days.filter(d => d.k === 'gym').length, r = f.days.filter(d => d.k === 'run').length, D = f.dir;
  if (g) L.push(f.split === 'ded' ? tr('Dedicated body parts: {0}', D.split === 'ded' ? tr('aapne chuna hai.') : tr('sirf gym hai aur hafte me {0} din milte hain.', g)) : tr('Mix body parts: {0}', D.split === 'mix' ? tr('aapne chuna hai.') : f.train === 'both' ? tr('hybrid client hai, gym ke {0} din milte hain, isliye har part mix hokar aata hai.', g) : f.bare ? tr('ghar par bina saaman ke training hai.') : tr('gym ke sirf {0} din hain, isliye har part do baar aaye.', g)));
  if (f.train === 'both') L.push(D.train === 'both' ? tr('Hybrid aapne chuna hai.') : f.said === 'both' ? tr('Hybrid client ne form me chuna hai.') : tr('Form me training type nahi hai. Running ka goal ya level likha hai, isliye hybrid maana.'));
  if (r && g) { const w = f.mode === 'walk'; L.push(tr(w ? 'Gym {0} din, walk {1} din, kabhi ek hi din nahi.' : 'Gym {0} din, running {1} din, kabhi ek hi din nahi.', g, r)); if (g > 2 && !w && f.days[6].run === 'L' && !f.days[0].parts?.includes('Legs')) L.push(tr('Sunday ko long run hai, isliye Monday ko legs nahi rakhe.')); } else if (f.train === 'both' && /Run/.test(f.cardio.name)) L.push(tr('Sirf 1 din hai, isliye running usi din weights ke baad treadmill par.'));
  if (r && f.run.known && f.mode !== 'walk') L.push(f.run.pace ? tr('Running ki range pichhle 4 hafte se: ek din me sabse zyada {0} km, aam pace {1}/km.', k1(f.run.longest), mmss(f.run.pace)) : tr('Running ki range pichhle 4 hafte se: ek din me sabse zyada {0} km.', k1(f.run.longest)));
  L.push(...RC.whyRace(f)); if (f.days.some(d => d.run === 'W') && f.mode !== 'walk') L.push(tr('Lagatar do din running nahi: beech me aaram ki walk.')); L.push(f.cardio.why);
  if (f.lim.parts.length) L.push(tr('Dard ki wajah se in par zor daalne wali exercises hata di: {0}.', f.lim.parts.map(partName).join(', '))); if (f.focus.length) L.push(tr('Focus: {0}, zyada sets aur hafte me do baar.', D.focus.join(', ')));
  if (f.upLv.level) L.push(tr('Form me gym level Beginner hai, par record se ab Intermediate lagta hai. Plan usi hisaab se bana.')); if (f.upLv.runLevel) L.push(tr('Form me running level Beginner hai, par record se ab Intermediate lagta hai. Plan usi hisaab se bana.'));
  if (f.off.length) L.push(tr('Ye din khali rakhe: {0}.', f.off.map(K.dayH).join(', '))); if (f.drop.length) L.push(tr('Client ko ye samajh nahi aayi, isliye badal di: {0}.', f.drop.map(r => r.name).join(', '))); if (f.noSleep && !f.light) L.push(tr('Neend 6 ghante se kam hai, isliye sets 10% kam rakhe.')); if (f.miss) L.push(tr('Pichhle hafte aadhe ya usse kam din hue, isliye is baar kuch nahi badhaya.'));
  L.push(f.lim.warn ? tr('Bahut halka hafta: client ki takleef pehle doctor ko dikhani hai.') : f.back && !f.light ? tr('{0} din baad wapas aa raha hai: sets 30% kam, weight 10-20% kam.', f.away) : f.light ? f.tired ? tr('Halka hafta: do hafte se thakaan ya "too hard" likha hai.') : tr('Halka hafta: har 6th hafta recovery ka hota hai.') : f.first ? g ? tr('Pehla hafta 20% halka hai, taaki sahi weight pata chale.') : tr('Pehla hafta halki speed ka hai.') : f.simple ? tr('Client confuse hua tha, isliye machine wali aasaan exercises.') : f.fresh && f.fresh.feedback === 'hard' ? tr('Client ne "too hard" likha, sets 15% kam kiye.') : f.low ? tr('Energy kam thi, sets 10% kam kiye.') : f.easy ? tr('Client ne "too easy" likha, sets thode badhaye.') : g ? tr('Weight pichhle workouts ke hisaab se likhe hain.') : tr('Km pichhle 4 hafte ki running se 10% ke andar badhe hain.')); return L.filter(Boolean);
}
export function askPlan(f, a, checks) {
  a = K.known(a);
  const L = [], q = f.fresh, lim = f.lim; if (lim.warn) L.push(tr('Client ne likha: "{0}". Ye doctor ko dikhane wali baat ho sakti hai. Pehle client se baat karo, tab tak plan mat bhejo.', lim.warn)); if (lim.tell) L.push(tr('Form me likha hai: "{0}". Plan bhejne se pehle poochho ki doctor ne kya kaha.', lim.tell)); if (lim.heart) L.push(tr('Heart ki problem: shuru karne se pehle doctor ki likhi hui permission maango.')); if (lim.baby) L.push(tr('Form me pregnancy ya delivery likhi hai. Doctor se poochhe bina plan mat bhejo.')); if (lim.accident) L.push(tr('Recent accident likha hai{0}. Pehle poochho kya band hai.', a.injuryNote ? `: "${a.injuryNote}"` : '')); if (!lim.accident && !partsSaid(a.injuryNote).length && (has(a.injuries, 'other') || a.injuryNote && !a.injuries.some(x => PTL.inj[x] && x !== 'none'))) L.push(tr('Injury me likha hai: "{0}". App ise samajh nahi paya, exercises khud dekho.', a.injuryNote || '—'));
  if (has(a.conditions, 'other')) L.push(tr('Health me likha hai: "{0}". Exercises khud dekho.', a.conditionNote || '—')); if (lim.older && !lim.heart) L.push(tr('Umar {0} saal: pehle BP check karwa lo.', a.age)); if (lim.teen) L.push(tr('Umar {0} saal: maa-baap ki permission lo.', a.age));
  if (q && q.pain && !partsSaid(q.painNote).length) L.push(tr('Check-in me dard likha hai: "{0}". Kahan hai, ye app nahi samjha. Client se poochho.', q.painNote || '—')); if (q && q.feedbackNote) L.push(tr('Client ne plan par likha: "{0}"', q.feedbackNote)); if (q && q.nextNote) L.push(tr('Agle hafte ke liye client ne likha: "{0}"', q.nextNote)); if (f.train === 'both' && f.avail === 1) L.push(tr('Hybrid client ke paas hafte me sirf 1 din hai. Kam se kam 2 din maango: ek gym, ek running.')); if (f.mode === 'walk' && f.days.some(d => d.k === 'run')) L.push(lim.heart ? tr('Running ki jagah walk rakhi hai: heart ki problem likhi hai.') : tr('Running ki jagah walk rakhi hai: BMI {0} hai, ghutno par zor padega. Phir bhi running chahiye to direction me training type khud chuno.', k1(lim.bmi)));
  if (f.asked.setup === 'run_only' && f.train !== 'run' && f.dir.place === 'auto') L.push(tr('Client ne jagah "Running only" likhi hai, isliye gym ke din ghar wali exercises hain. Gym jaata hai to direction me jagah badlo.'));
  L.push(...RC.askRace(f)); if (f.hit) L.push(tr('Target weight {0} kg aa gaya (abhi {1} kg). Diet waisi hi hai, aap tay karo.', k1(f.a.targetKg), k1(f.a.weightKg))); if (f.back) L.push(tr('Client ne {0} din se koi workout app me nahi likha. Poochho sab theek hai ya nahi.', f.away)); if (f.miss) L.push(tr('Pichhle hafte {0} me se {1} din kiye. Itne hi din ho pate hain to direction me din kam karo.', f.did.want, f.did.days)); else if (f.did && f.did.left.length && f.did.days >= f.did.want * .7) L.push(tr('Ye exercises client ne nahi ki: {0}. Wajah poochho.', f.did.left.slice(0, 4).join(', ')));
  if (!(f.race && f.race.week < 1) && f.n < f.avail && f.off.length > 7 - Math.min(6, f.avail)) L.push(tr('Client ne {0} din likhe hain, par sirf {1} din khali hain.', f.avail, 7 - f.off.length));
  if (f.dir.note) L.push(tr('Aapka note: "{0}"', f.dir.note));
  if (f.avail > 6) L.push(tr('Client 7 din free hai, par ek din aaram rakha hai.')); if (f.n < 1) L.push(tr('Client agle hafte ek bhi din free nahi hai.')); if (f.run && !f.run.known) L.push(f.first || f.weekNo < 2 ? tr('Running ka koi record nahi hai, isliye is hafte sirf maximum km aur pace diya hai. Agle hafte range client ki asli running se banegi.') : tr('Client ne pichhle 4 hafte me koi run app me nahi likha, isliye sirf maximum km aur pace diya hai. Use bolo ki km aur time likhe.'));
  else if (f.run && f.mode !== 'walk' && !f.run.pace) L.push(tr('Client ne run ka time nahi likha, isliye pace ka sirf maximum diya hai. Use bolo ki time bhi likhe.')); return L;
}

/* ---------- the weekly report for the client, in his words' language (simple Hinglish), from real numbers only ---------- */
export function makeReport(c, a, W, L, i, f, plan) {
  const ci = L[i], prev = L[i - 1], sun = new Date(ci.id + 'T00:00:00').getTime(), st = K.stats(W, sun - 6 * DAY, sun + DAY), nowA = K.nowOf(a, L.slice(0, i + 1)), wasHit = prev && K.nowOf(a, L.slice(0, i)).hit, want = prev && prev.nextDays != null ? prev.nextDays : a.daysPerWeek, w0 = prev ? prev.weightKg : a.weightKg, dw = k1(ci.weightKg - w0), way = K.dpWay(nowA, f.dir), nm = String(a.name || c.name || '').trim().split(' ')[0], v = i % 3, R = [], days = st.days;
  R.push(`${nm} ji, ${days >= want && want ? ['bahut badhiya hafta raha!', 'is hafte kamaal kar diya!', 'poora hafta follow kiya, shabash!'][v] : days ? ['is hafte ki report ye rahi.', 'chalo is hafte ka hisaab dekhte hain.', 'hafte ka haal ye raha.'][v] : 'is hafte workout nahi ho paya, koi baat nahi.'}`);
  R.push(days ? `Workout: ${want} me se ${Math.min(days, 7)} din kiye${st.sets ? `, kul ${st.sets} sets` : ''}${st.km ? `, running ${k1(st.km)} km` : ''}.` : 'Agle hafte sirf 2 din se bhi shuru karo, aadat wapas aa jayegi.'); if (st.prs.length) R.push(`Naya record: ${st.prs.slice(0, 2).join(', ')}. Mehnat dikh rahi hai!`);
  const wt = `Weight ${k1(ci.weightKg)} kg${dw ? ` (${dw > 0 ? '+' : ''}${dw} kg)` : ', pichhle hafte jitna'}`; R.push(way < 0 ? dw < 0 ? Math.abs(dw) > w0 * .012 ? `${wt}. Ye thoda tez hai, khana mat chhodna.` : `${wt}. Sahi raftaar hai.` : `${wt}. Ek hafte se kuch tay nahi hota, diet par dhyan rakho.` : way > 0 ? dw > 0 ? `${wt}. Sahi disha me hai.` : `${wt}. Khana poora khaana zaroori hai, meal mat chhodo.` : `${wt}.`);
  if (nowA.hit && !wasHit) R.push(`Aapka target weight ${k1(nowA.targetKg)} kg aa gaya, badhai ho! Ab agla target milkar tay karte hain.`);
  if (ci.dietPct != null) R.push(ci.dietPct >= 80 ? `Diet ${ci.dietPct}% follow hui, bahut badhiya.` : ci.dietPct >= 60 ? `Diet ${ci.dietPct}% follow hui. Agle hafte 80% ka target rakhte hain.` : `Diet ${ci.dietPct}% hi follow hui. Kaunsa meal mushkil lagta hai, mujhe batao, badal denge.`);
  if (ci.pain) R.push(`Aapne ${ci.painNote ? `"${String(ci.painNote).slice(0, 80)}"` : 'dard'} bataya hai. Agle plan me us jagah par zor nahi daala hai. Dard badhe to turant batao.`); if (ci.energy <= 2) R.push('Energy kam thi, isliye neend aur paani par dhyan do.');
  if (ci.feedback === 'hard' && !f.light) R.push('Plan mushkil laga, to is baar sets thode kam kiye hain.'); if (ci.feedback === 'easy' && f.easy !== false) R.push('Plan aasaan laga, to is baar thoda badhaya hai.'); if (ci.feedback === 'confusing') R.push('Jo exercise samajh nahi aayi, uski jagah aasaan exercise di hai.');
  if (f.race && f.race.week > 0) R.push(`${K.kmT(f.race.km)} ke target me ab ${f.race.week > 1 ? `${f.race.week} hafte bache hain` : '1 hafta bacha hai'}.`); if (plan) { const n = plan.days.filter(d => !d.rest).length; if (n) R.push(`Agle hafte: ${n} din${f.light ? ', halka hafta taaki body recover kare' : ''}. ${f.light ? '' : f.days.some(d => d.k === 'gym') ? 'Focus: form sahi, aur jahan likha hai wahan weight badhao.' : 'Focus: halki speed se km poore karo.'}`.trim()); } return R.join('\n').slice(0, 2000);
}

/* ================= does a plan keep to the frame? (also one changed by hand or made by an AI chat) ================= */
const PPL = /\b(push|pull|ppl|upper|lower|full[ -]?body)\b/i, GROUP = { knee: /squat|leg press|lunge|step-up|leg extension|sit-to-stand|wall sit/i, hip: /deadlift|leg curl|thrust|bridge|pull-through|kickback|good morning|hamstring curl|ham raise|frog/i, vert: /pulldown|pull-up|chin-up|pullover/i, row: /\brow\b/i };
const PARTS = ['Chest', 'Back', 'Legs', 'Shoulders', 'Biceps', 'Triceps', 'Core'];
/* only = just what breaks the owner's own rules or hurts the client. For the plan the client has now, which may be older than these rules */
export function checkPlan(v, s, only) {
  const E = [], must = (k, ...x) => { const t = tr(k, ...x); if (!E.includes(t)) E.push(t); }, add = only ? () => 0 : must, wrongNames = new Set(), hurts = new Set(), D = k => K.dayH(k), on = v.days.map((d, k) => ({ ...d, d: k })).filter(d => !d.rest && d.items.length);
  if (on.length !== s.n) add('Hafte me {0} din ka plan chahiye, isme {1} din hain.', s.n, on.length);
  const okIds = new Set(s.pool.map(r => r.id)), left = s.days.filter(d => d.k === 'gym'), byPart = {}; let runs = 0;
  on.forEach(d => { const R = d.items.map(x => ({ x, r: K.tpEx(x) })), out = R.filter(q => q.r ? outdoor(q.r) : K.tpRun(q.x)), gym = R.filter(q => !(q.r ? q.r.muscle === 'Running' : K.tpRun(q.x)) && !(q.r && /Cardio/.test(q.r.muscle))), used = new Set();
    if (out.length && gym.length) must('{0}: bahar ki running aur gym ek hi din me hai. Alag din karo.', D(d.d));
    if (PPL.test(d.name)) only ? wrongNames.add(d.name) : add('{0}: din ka naam "{1}" hai. Body parts ka naam chahiye, jaise Chest + Triceps.', D(d.d), d.name);
    R.forEach(({ x, r }) => { if (!r) return add('{0}: "{1}" exercise list me nahi hai.', D(d.d), x.name); if (used.has(r.id)) add('{0}: {1} do baar hai.', D(d.d), r.name); used.add(r.id);
      if (!okIds.has(r.id)) { const w = blocked(r, s.a, s.lim); if (only && (w === 'pain' || w === 'health')) hurts.add(r.name); add(w === 'pain' ? '{0}: {1} dard wali jagah par zor daalti hai.' : w === 'equip' ? '{0}: {1} ka saaman client ke paas nahi hai.' : w === 'health' ? '{0}: {1} client ki health ke hisaab se theek nahi.' : '{0}: {1} client ke level se zyada mushkil hai.', D(d.d), r.name); }
      if (!K.tpRun(x) && !/\d/.test(x.tgt || '')) add('{0}: {1} me reps ya time nahi likha.', D(d.d), r.name); if (K.tpRun(x) && !(x.km > 0)) add('{0}: {1} me km nahi likha.', D(d.d), r.name); });
    const day0 = RC.isRaceDay(d.name), mins = dayMin(d, s.min, s.per), long = s.marathon && /long run/i.test(d.name);
    if (mins > s.min * 1.15 && !long && !day0) add('{0}: lagbhag {1} min lagenge, client ke paas {2} min hain.', D(d.d), mins, s.min);
    if (out.length) { runs++; out.forEach(q => { if (day0) return; if (s.run && !/walk$/i.test(q.x.name) && +q.x.km > s.run.longMax * 1.05 + .2) add('{0}: {1} km bahut zyada hai, abhi {2} km tak theek hai.', D(d.d), k1(q.x.km), k1(s.run.longMax));
      if (s.run && !s.run.known && !/walk$/i.test(q.x.name) && K.paceSec(q.x.pace) && K.paceSec(q.x.pace) < s.run.top - 2) add('{0}: running ka record nahi hai, {1}/km se tez pace mat do.', D(d.d), mmss(s.run.top)); }); if (!gym.length) return; }
    if (!gym.length) return;
    /* the body parts of the day: the frame's day with the same parts, wherever the AI put it */
    const got = {}; gym.forEach(q => { const m = q.r ? q.r.muscle : q.x.muscle; if (m) got[m] = (got[m] || 0) + (+q.x.sets || 0); }); Object.entries(got).forEach(([m, n]) => { byPart[m] = (byPart[m] || 0) + n; });
    const score = f => f.parts.filter(p => got[p]).length * 2 - f.parts.filter(p => !got[p]).length - Object.keys(got).filter(m => !f.parts.includes(m)).length + (f.d === d.d ? .5 : 0), f = left.slice().sort((a, b) => score(b) - score(a))[0];
    if (!f || score(f) <= 0) return add('{0}: is din ke body parts hamare plan se alag hain ({1}).', D(d.d), Object.keys(got).join(', ')); left.splice(left.indexOf(f), 1);
    const odd = gym.filter(q => q.r && PARTS.concat('Full body', 'Forearms').includes(q.r.muscle) && !f.parts.includes(q.r.muscle)); if (odd.length) add('{0} ({1}): {2} is din ke body part ki nahi hai.', D(d.d), f.name, odd.map(q => q.r.name).join(', '));
    f.parts.forEach(p => { const n = got[p] || 0, w = f.sets[p]; if (!n) add('{0} ({1}): {2} ki koi exercise nahi hai.', D(d.d), f.name, p); else if (n < w * .6 - .5) add('{0}: {1} ke sirf {2} sets hain, {3} chahiye.', D(d.d), p, n, w); else if (n > w * 1.35 + 1) add('{0}: {1} ke {2} sets bahut zyada hain, {3} kaafi hain.', D(d.d), p, n, w); });
    const first = gym[0].r; if (first && f.parts.length > 1 && first.muscle !== f.parts[0] && f.parts.includes(first.muscle)) add('{0}: pehle {1} aana chahiye, phir {2}.', D(d.d), f.parts[0], f.parts.slice(1).join(', '));
    const big = gym.find(q => q.r && q.r.muscle === f.parts[0] && COMPOUND.test(q.r.name)), lead = gym.find(q => q.r && q.r.muscle === f.parts[0]); if (big && lead && lead !== big && !s.bare && !/thrust|bridge|pull-through/i.test(lead.r.name)) add('{0}: {1} jaisi badi exercise pehle honi chahiye, {2} baad me.', D(d.d), big.r.name, lead.r.name);
    const names = p => gym.filter(q => q.r && q.r.muscle === p).map(q => q.r.name), canDo = (p, g) => s.pool.some(r => r.muscle === p && GROUP[g].test(r.name));
    [['Legs', 'knee', 'squat / leg press'], ['Legs', 'hip', 'hamstring / glute'], ['Back', 'vert', 'pulldown / pull-up'], ['Back', 'row', 'row']].forEach(([p, g, t]) => { const L = names(p); if (L.length > 1 && canDo(p, g) && !L.some(n => GROUP[g].test(n))) add('{0}: {1} me {2} wali koi exercise nahi hai.', D(d.d), p, t); }); });
  /* a hybrid week has both, and two days next to each other are never the same workout */
  if (s.train === 'both' && s.n > 1 && !s.rest && !on.some(d => RC.isRaceDay(d.name))) { if (!runs) must('Hybrid client hai, par plan me running ka ek bhi din nahi hai.'); if (runs >= on.length) must('Hybrid client hai, par plan me gym ka ek bhi din nahi hai.'); }
  on.forEach((d, i) => { const x = on[i + 1]; if (!x || x.d !== d.d + 1) return; const A = new Set(d.items.map(q => q.ex || q.name)), B = new Set(x.items.map(q => q.ex || q.name)), both = [...A].filter(q => B.has(q)).length, tag = q => String(q.name || '').toLowerCase().split('+').map(t => t.trim()).filter(Boolean).sort().join('+');
    if (tag(d) && tag(d) === tag(x) || both >= Math.max(A.size, B.size) * (s.bare ? 1 : .7) && !(A.size === 1 && B.size === 1 && d.name !== x.name)) must('{0} aur {1} ka workout ek jaisa hai. Lagatar do din alag rakho.', D(d.d), D(x.d)); });
  const wantRuns = s.days.filter(d => d.k === 'run').length; if (runs !== wantRuns) add('Running ke {0} din chahiye, isme {1} hain.', wantRuns, runs);
  if (wrongNames.size) must('Din ke naam {0} hain. Body parts ka naam chahiye.', [...wrongNames].join(', '));
  if (hurts.size) E.unshift(tr('Client ke dard ya health ke hisaab se ye exercises theek nahi: {0}.', [...hurts].join(', ')));
  return E;
}

/* ---------- what the client's form says, before the coach gives his direction: k = bad (stop and ask), am (look here), ok (good to know) ---------- */
export function readForm(a, f, form, checks) {
  const odd = K.oddOf(a); a = K.known(a); form = K.knownDiet(form);
  const L = [], add = (k, t, s) => L.push({ k, t, s }), lim = f.lim, w = a.weightKg, d = k1(a.targetKg - w), g0 = goalsFor(a)[0], bmi = k1(lim.bmi), way = f.way, bad = l => l && l.length && !l.includes('none');
  if (odd.length) add('am', tr('Form me ye theek nahi bhara: {0}', odd.join(', ')), tr('App ne aam jawab maan liya hai. Client se poochho.'));
  if (lim.warn || lim.tell) add('bad', tr('Doctor se poochhna zaroori'), `"${lim.warn || lim.tell}"`); if (lim.heart) add('bad', tr('Heart ki problem'), tr('Doctor ki permission ke bina start mat karo. Plan me sirf halka kaam aur halki walk rahegi.')); if (lim.baby) add('bad', tr('Pregnancy ya delivery likhi hai'), tr('Doctor se poochh kar hi plan do. Calories kam nahi hongi.')); if (lim.kidney) add('bad', tr('Kidney ki problem'), tr('Protein kam rakha jayega. Diet doctor ko dikhana zaroori hai.')); if (lim.accident) add('bad', tr('Recent accident'), a.injuryNote ? `"${a.injuryNote}"` : tr('Kya hua tha aur kya mana hai, client se poochho.'));
  if (lim.parts.length) add('am', tr('Dard: {0}', lim.parts.map(partName).join(', ')), tr('In par zor daalne wali exercises plan me nahi aayengi.{0}', a.injuryNote ? ` "${a.injuryNote}"` : ''));
  if (bad(a.injuries) && a.injuries.includes('other') || a.injuryNote && !lim.accident && !partsSaid(a.injuryNote).length) add('am', tr('Injury ka note khud padho'), `"${a.injuryNote || '—'}"`); const C = (a.conditions || []).filter(x => !['none', 'heart', 'other'].includes(x)); if (C.length) add('am', K.lst(PTL.cond, C), tr('Plan aur diet me iska dhyan rakha jayega.{0}', a.conditionNote ? ` "${a.conditionNote}"` : '')); if (has(a.conditions, 'other')) add('am', tr('Health ka note khud padho'), `"${a.conditionNote || '—'}"`);
  add('ok', tr('Body: {0} kg, BMI {1}', k1(w), bmi), bmi < 18.5 ? tr('Weight kam hai, badhana chahiye.') : bmi < 23 ? tr('Weight sahi range me hai.') : bmi < 27.5 ? tr('Weight thoda zyada hai.') : tr('Weight zyada hai, joints par dhyan rakhna hai.'));
  if (Math.abs(d) >= 1.5) { const wk = Math.max(1, Math.round(Math.abs(d) / (w * (d < 0 ? .006 : .003)))); add(Math.abs(d) > w * .25 ? 'am' : 'ok', tr('Target {0} kg ({1}{2} kg)', k1(a.targetKg), d > 0 ? '+' : '', d), tr('Sahi raftaar se lagbhag {0} mahine lagenge.', Math.max(1, Math.round(wk / 4.3)))); }
  if (K.goalClash(g0, d)) add('am', tr('Goal aur target alag hain'), tr(g0 === 'gain' ? 'Goal weight gain hai par target weight kam likha hai. Tab tak weight barabar rakha hai, client se poochho.' : 'Goal fat loss hai par target weight zyada likha hai. Tab tak weight barabar rakha hai, client se poochho.')); if (g0 === 'muscle' && d < -1.5) add('am', tr('Muscle bhi, weight kam bhi'), tr('Dono saath dheere hota hai. Calories thodi hi kam hongi, protein zyada.')); if (way > 0 && d < 0 || bmi < 18.5 && d < 0) add('am', tr('Weight aur kam karna theek nahi'), tr('Client ka weight pehle hi kam hai. App badhane ka plan banayega.'));
  const mins = a.daysPerWeek * a.sessionMin; add(mins < 90 ? 'am' : 'ok', tr('Time: {0} din, {1} min', a.daysPerWeek, a.sessionMin), mins < 90 ? tr('Hafte me sirf {0} min: result dheere aayega, bata dena.', mins) : a.daysPerWeek > 6 ? tr('Ek din aaram ka rakha jayega.') : tr('Itne me achha plan ban jayega.')); if (!a.train) add('am', tr('Form me training type nahi likha'), tr('App ne {0} maana hai. Alag hai to neeche chuno.', PTL.train[f.train])); if (a.train === 'both' && a.setup === 'run_only') add('am', tr('Hybrid hai, par jagah "Running only" likhi hai'), tr('Client se poochho gym jaata hai ya nahi, phir neeche jagah chuno.'));
  if (a.offDays.length) add('ok', tr('In dino train nahi kar sakta: {0}', a.offDays.map(K.dayH).join(', ')), tr('Plan me ye din khali rahenge.'));
  if (a.race) { const x = f.target ? RC.askRace(f) : []; add(x.length ? 'am' : 'ok', tr('Running target: {0}', K.raceT(a.race)), x.length ? x.join(' ') : f.race && f.race.est ? tr('Abhi ka andaza {0}. {1}.', K.clock(f.race.est), RC.raceWhen(f.race)) : f.target ? `${RC.raceWhen(f.target)}.` : ''); }
  add('ok', tr('Level: {0}', K.lvlOf(a)), f.train === 'both' ? tr('Gym aur running dono, alag din.') : PTL.setup[a.setup] || '');
  if (+a.sleepHrs && +a.sleepHrs < 6) add('am', tr('Neend sirf {0} ghante', a.sleepHrs), tr('Recovery kam hogi, isliye sets 10% kam rahenge. Neend theek karwao.')); if (K.HB_HI(a)) add('am', tr('Aadatein'), K.habitsLine(a) + (a.habitNote ? `. "${a.habitNote}"` : ''));
  if (form) { const P = /paneer|dal|chicken|egg|anda|ande|soya|fish|dahi|doodh|milk|whey|chana|rajma/i.test(form.dayFood); if (!P) add('am', tr('Khane me protein kam lag raha hai'), `"${String(form.dayFood).slice(0, 140)}"`); if (+form.tea >= 4) add('am', tr('Chai {0} cup roz', form.tea), tr('Diet me 2 cup tak rakhi hai.')); if (+form.water < 2) add('am', tr('Paani sirf {0} litre', form.water), tr('Diet ke note me target likha jayega.')); if (['w35', 'daily'].includes(form.outside)) add('am', tr('Bahar ka khana zyada'), K.dfl('outside', form.outside)); } else add('am', tr('Diet form nahi bhara'), tr('Diet sirf assessment se banegi. Behtar hai client pehle form bhare.'));
  const o = { bad: 0, am: 1, ok: 2 }; return L.sort((x, y) => o[x.k] - o[y.k]);
}
/* the frame in plain English, for the coach who still wants to ask an AI chat */
export const frameText = f => `THE FRAME (fixed, keep to it)
${f.days.map(d => `- ${K.TDOW[d.d]}: ${d.k === 'rest' ? 'rest' : d.k === 'run' ? `outdoor run only (${{ E: 'easy', Q: 'tempo or intervals', L: 'long run', R: 'short recovery run', W: 'an easy walk instead of a run', B: 'a brisk walk instead of a run' }[d.run]}), no gym exercise` : `${d.name}. Hard sets: ${d.parts.map(p => `${p} ${d.sets[p]}`).join(', ')}${f.cardio.min ? `, then ${f.cardio.min} min ${f.cardio.name}` : ''}`}`).join('\n')}
- Name each gym day by its body parts. Never push / pull / upper / lower. An outdoor run is never on a gym day (treadmill is fine).
- Every workout fits ${f.min} minutes with the warm-up. Big exercises first. Stop 2-3 reps before failure.${f.run ? ` No run longer than ${k1(f.run.longMax)} km.` : ''}${f.lim.parts.length ? `\n- Painful: ${f.lim.parts.join(', ')}. The exercise list already leaves out what would load it.` : ''}${f.dir.note ? `\n- Coach's note: "${f.dir.note}"` : ''}`;
