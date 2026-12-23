/* Arc Admin: a race, an exam run or the client's own running target (distance, time, date) in the training plan. No page code here.
   raceOf = the target seen from the first day of a plan; fit = what he can run today, and whether the target is near enough; raceWeek = the days around the race;
   raceRun = the fast session of a normal week; askRace / whyRace = the words for the coach. Rules and sources: HANDOFF.md, section 0c. */
import { tr } from './lang.js?v=29967609';
import * as K from './coach.js?v=29967609';
const { DAY, k1 } = K, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ms = d => new Date(d + 'T00:00:00').getTime();
export const RACE_DAY = { race: 'Race Day', exam: 'Exam Day', self: 'Target Day' }, isRaceDay = n => /^(Race|Exam|Target) Day$/.test(n || '');
const SHORT = { race: 'Race', exam: 'Exam', self: 'Target' };
export const raceName = r => `${K.kmT(r.km)} ${SHORT[r.kind]}`;

/* the coach's own target wins over the client's; 'no' = none. left = days from the first day of the plan to the race, week = 0 in the week of the race */
export function raceOf(a, dir, start) {
  const own = dir.race && typeof dir.race === 'object' ? K.knownRace(dir.race) : null, r = dir.race === 'no' ? null : own || a.race; if (!r) return null;
  const left = Math.round((ms(r.date) - ms(start)) / DAY); return { ...r, left, week: Math.floor(left / 7), past: left < 0 };
}
/* the longest run worth doing for this distance, by running level */
const PEAK = [[3.5, [5, 8, 12]], [7, [8, 11, 15]], [15, [12, 15, 18]], [25, [18, 20, 22]], [Infinity, [30, 32, 32]]];
/* race pace as a part of the easy pace: the longer the race, the closer */
const PART = [[1, .77], [1.6, .79], [5, .85], [10, .88], [21.1, .92], [42.2, .97]];
const part = km => { if (km <= 1) return PART[0][1]; for (let i = 1; i < PART.length; i++) if (km <= PART[i][0]) { const [x, y] = PART[i - 1], [X, Y] = PART[i]; return y + (Y - y) * Math.log(km / x) / Math.log(X / x); } return 1; };
/* less running before the race, so the legs are fresh: the longer the race, the earlier it starts. The fast parts stay, only shorter */
const EASE = [[7, [.6]], [15, [.6, .85]], [30, [.5, .7]], [Infinity, [.4, .6, .8]]];
/* what he can do today over this distance (from his runs of six weeks, his easy pace, and the time he wrote himself), and the pace for the fast sessions: towards the target, never far from what he can do */
export function fit(r, a, run, runs) {
  const lv = { beginner: 0, intermediate: 1, advanced: 2 }[a.runLevel || a.level] || 0, D = r.km, from = K.now() - 42 * DAY;
  const rec = runs.filter(x => x.sec > 0 && x.km >= Math.max(.4, D * .25) && x.sec / x.km > 150 && x.sec / x.km < 900 && !/interval|sprint|hill|stride|fartlek/i.test(x.name || '') && new Date(x.date + 'T12:00:00').getTime() >= from).map(x => x.sec * (D / x.km) ** 1.06);
  const seen = Math.min(...rec, run.pace ? run.pace * Math.min(1, part(D) + (lv ? 0 : .05)) * D : Infinity), est = r.now ? seen < Infinity ? Math.min(seen, Math.max(r.now, seen * .85)) : r.now : seen < Infinity ? seen : 0;
  const need = est && r.sec ? est / r.sec - 1 : 0, can = Math.min([.15, .1, .05][lv], [.012, .007, .004][lv] * Math.max(0, r.week)), goal = r.sec ? r.sec / D : 0, now = est / D;
  const far = D <= 12 ? D : D <= 25 ? 15 : 26, grow = Math.max(0, r.week - (D >= 30 ? 3 : D >= 15 ? 2 : 1)), ease = EASE.find(x => D < x[0])[1][r.week] || 1;
  return { ...r, est, state: !est || !r.sec ? '' : need <= 0 ? 'there' : need <= can + .01 ? 'ok' : 'hard', pace: !now ? goal : !goal ? now : clamp(goal, now * .94, now), goal, far, short: run.longest * 1.1 ** grow < far * .95, longest: run.longest, peak: Math.max(PEAK.find(x => D <= x[0])[1][lv], run.longest * .85), ease };
}
/* the days around the race. X = the race, S = a short easy run two days before. The day before is free, no long run in the week before, no gym in the last two days, and rest after it: the gym comes back before the running */
export function raceWeek(map, r, off = []) {
  const D = r.km, rest = D <= 5 ? 1 : D <= 12 ? 2 : D <= 25 ? 6 : 8, gym = D <= 12 ? rest : D <= 25 ? 3 : 5, out = [...map]; if (r.left > 16 || r.left < -rest - 1) return map;
  for (let d = 0; d < 7; d++) { const n = r.left - d, k = out[d]; if (n === 0) out[d] = 'X'; else if (n === 1) out[d] = '-'; else if (n === 2) out[d] = 'EQL'.includes(k) && !(d && 'EQL'.includes(out[d - 1])) ? 'S' : '-'; else if (n === 3) out[d] = k === 'G' && D < 15 ? 'G' : 'QL'.includes(k) ? 'E' : k === 'G' ? '-' : k;
    else if (n > 3) { if (k === 'L' && n <= (D >= 15 ? 9 : 6)) out[d] = 'E'; } else if (n < 0) { if (-n <= (k === 'G' ? gym : rest)) out[d] = '-'; else if (k === 'Q' || k === 'L') out[d] = 'E'; } }
  /* the race is early next week and took the only running day of this one: the run moves to a free day before that, or takes a gym day */
  if (r.left > 6 && /[EQLS]/.test(map) && !/[EQLS]/.test(out.join(''))) { const D7 = [0, 1, 2, 3, 4, 5, 6].filter(d => r.left - d >= 3), free = D7.filter(d => map[d] === '-' && !off.includes(d)), g = D7.filter(d => out[d] === 'G'), at = free.find(d => out[d - 1] !== 'G') ?? free[0] ?? (g.length > 1 ? g[g.length - 1] : undefined); if (at !== undefined) out[at] = 'E'; }
  if (out.every(k => k === '-') && r.past) out[6] = 'S'; return out.join('');   /* a week after a long race with nothing left: one easy walk */
}
/* no more days than he has: the short run goes first, then a gym day, then an easy run. The race itself always stays */
export function fewer(map, n) { const M = [...map]; while (M.filter(k => k !== '-').length > Math.max(1, n)) { const k = ['S', 'G', 'E', 'Q', 'L'].find(x => M.includes(x)); if (!k) break; M[M.lastIndexOf(k)] = '-'; } return M.join(''); }
/* no legs in the gym close to the race, before and after */
export const noLegs = (r, d) => { const n = r.left - d; return n > 0 ? n <= (r.km >= 15 ? 6 : 4) : -n <= (r.km >= 15 ? 8 : 2); };

const lap = p => `400 m ${Math.round(p * .4)} sec me`;
/* the fast session of the week for this race: { name, items: [exercise, km, fast end, slow end (sec a km), sets, note] }. room = km that fit after the warm-up */
export function raceRun(f, room) {
  const r = f.race, D = r.km, p = r.pace, soon = r.week <= 6, can = n => f.names.has(n), asthma = f.lim.cond.includes('asthma'), one = (name, ex, km, q, sets, note) => ({ name, item: [ex, km, q * .985, q * 1.025, sets, note] });
  if (!r.week && !asthma) return one('Intervals', 'Intervals', D <= 1.2 ? .2 : .4, p, 3, `Chhota aur tez, thakna nahi hai. Har round ke baad 2 min walk. ${D > 1.2 ? lap(p) + '.' : ''}`);
  const tD = D <= 5.5 ? D : 5; if (r.sec && D <= 12 && r.week >= 2 && r.week % 4 === 2 && f.run.longest >= tD * .8 && f.run.longMax >= tD * .95 && can('Time Trial') && tD * r.est / D / 60 < f.min - 8) { const q = r.est / D * (tD / D) ** .06; return { name: 'Test Run', item: ['Time Trial', tD, Math.min(q * .97, Math.max(p, q * .94)), q * 1.02, 1, `Test: ${K.kmT(tD)} poori mehnat se, shuru thoda dheere. Time app me zaroor likho, aage ka plan isi se banega.`] }; }
  if (D >= 15 && soon) return one('Race Pace Run', 'Tempo Run', Math.min(room, D * .5), p, 1, 'Race wali speed. Isi speed ki aadat dalni hai, usse tez nahi.');
  if (asthma || (D <= 7 ? f.weekNo % 3 === 0 : f.weekNo % 2)) return null;
  let k = D <= 1.2 ? (soon ? .4 : .2) : D <= 3.5 ? (soon ? .8 : .4) : D <= 7 ? (soon ? 1 : .4) : D <= 15 ? (soon ? 1 : .8) : 1; if (k * 2 > room) k = Math.min(k, .4); const sets = clamp(Math.floor(Math.min(room, D <= 3.5 ? 3.2 : D <= 7 ? 4.5 : 6) / k), k > .4 ? 2 : 3, 10), q = p * (D >= 15 ? .94 : D > 3.5 && k <= .4 ? .96 : 1);
  return one('Intervals', 'Intervals', k, q, sets, `Har round ke baad ${k <= .2 ? '60 sec' : k <= .4 ? '90 sec' : '2-3 min'} walk. Sab rounds ek jaisi speed: ${lap(q)}.`);
}
/* what stands on the race day itself */
export const raceItem = r => ({ km: r.km, ...(r.sec ? { pace: K.pace(Math.floor(r.sec / r.km)) } : r.pace ? { pace: K.pace(r.pace), paceMax: K.pace(r.pace * 1.06) } : {}), note: `${r.sec ? `Target ${K.clock(r.sec)}${r.km <= 12 ? ', yaani ' + lap(r.sec / r.km) : ''}. ` : ''}Shuru thoda dheere, beech me apni speed, aakhri hissa jitna tez ho sake.` });

/* ---------- words for the coach ---------- */
export const raceWhen = r => r.week === 1 ? tr('1 hafta bacha') : r.week > 0 ? tr('{0} hafte bache', r.week) : r.past ? tr('ho chuka') : tr('isi hafte');
export function whyRace(f) {
  const r = f.race, L = []; if (f.rest) L.push(tr('{0} ke baad ka hafta: pehle aaram, phir halki running.', K.raceT(f.target))); if (!r) return L; const kinds = f.days.filter(d => d.k === 'run').length;
  L.push(tr('Running plan is target ke liye hai: {0}. Plan ke pehle din se {1}.', K.raceT(r), raceWhen(r)));
  L.push(!r.week ? tr('Us din pair taaze rahein, isliye running kam hai aur ek din pehle poora aaram.') : r.ease < 1 ? tr('Race paas hai, isliye km {0}% kam kiye. Speed wahi hai.', Math.round((1 - r.ease) * 100)) : f.days.some(d => d.run === 'Q') && r.week <= 6 ? tr('Ab target wali speed par kaam hai.') : r.week > 6 ? tr('Abhi stamina ban raha hai, target wali speed aakhri 6 hafton me badhegi.') : tr('Is hafte sirf stamina par kaam hai, tez running nahi.'));
  if (r.est) L.push(r.sec ? tr('Abhi ka andaza {0}, target {1}.', K.clock(r.est), K.clock(r.sec)) : tr('Abhi ka andaza {0}.', K.clock(r.est))); if (!f.run.known && r.week && kinds) L.push(tr('App me abhi koi run nahi hai, isliye pehle hafte sirf maximum likha hai. Speed wala kaam run likhne ke baad aayega.'));
  return L;
}
export function askRace(f) {
  const r = f.target, L = []; if (!r) return L; const t = K.raceT(r);
  if (r.past) { if (r.left > -30) L.push(ms(r.date) + DAY > K.now() ? tr('{0}: ye plan uske baad ka hai.', t) : tr('{0}: date nikal gayi. Result poochho aur naya target bharwao.', t)); return L; }
  if (f.train === 'gym') { L.push(tr('Client ka target hai: {0}. Par training sirf gym hai, isliye plan me running nahi hai.', t)); return L; }
  if (!f.race) { L.push(tr('Client ka target hai: {0}. Health ki wajah se uski taiyari plan me nahi hai, pehle doctor se poochho.', t)); return L; }
  const x = f.race; if (x.state === 'hard') L.push(tr('Target mushkil hai: abhi ka andaza {0}, target {1}, {2}. Km aur speed safe raftaar se hi badhenge. Client ko pehle bata do.', K.clock(x.est), K.clock(x.sec), raceWhen(x)));
  if (x.short && !f.run.known) L.push(tr('Distance ke liye time kam lag raha hai: taiyari ke liye {0} km tak pahunchna chahiye. Client se poochho abhi kitna daud leta hai.', k1(x.far))); else if (x.short) L.push(tr('Distance ke liye time kam hai: abhi {0} km tak dauda hai, taiyari ke liye {1} km tak pahunchna chahiye.', k1(x.longest), k1(x.far)));
  if (f.mode !== 'run' && x.sec && x.week < 8) L.push(tr('Abhi {0} hi chal raha hai, isliye time wala target mushkil hai.', f.mode === 'walk' ? 'walk' : 'run-walk')); else if (f.easyRun && f.run.known && x.sec && f.slow) L.push(tr('Dard, BP, umar ya weight ki wajah se tez running nahi rakhi. Time wale target par asar padega.'));
  const n = f.days.filter(d => d.k === 'run').length, want = x.km >= 10 ? 3 : 2; if (x.week > 1 && n < want) L.push(tr('Is target ke liye hafte me kam se kam {0} running din chahiye, abhi {1} hai. Client se zyada din maango.', want, n));
  return L;
}
