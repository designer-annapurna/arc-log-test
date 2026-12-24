/* Arc Log: workout tracker. Data is kept on the phone and synced to the user's account (cloud.js). */
{
/* v126: hard-block pinch-zoom and gesture zoom across iOS Safari, Android WebView & Samsung Internet */
document.addEventListener('gesturestart', e => e.preventDefault(), { passive: false });
document.addEventListener('gesturechange', e => e.preventDefault(), { passive: false });
document.addEventListener('gestureend', e => e.preventDefault(), { passive: false });
document.addEventListener('touchmove', e => { if (e.touches && e.touches.length > 1) e.preventDefault(); }, { passive: false });
const KEY = 'arclog_v1';
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/* v104: clock times always show as 12-hour am/pm. Data keeps "HH:MM" (24 h); t12 turns it into "7:30 am".
   tp12 draws an hour / minute / am-pm picker that writes "HH:MM" into a hidden input carrying the given attributes,
   and fires input + change on it, so the form code that listens on the hidden input keeps working.
   night = a bedtime: an empty picker starts on pm, and hours 12 to 4 turn it to am (12 pm would be noon) until am / pm is picked by hand. */
const t12 = s => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(s || '').trim()); if (!m) return String(s || ''); const h = +m[1] % 24; return `${h % 12 || 12}:${m[2]} ${h < 12 ? 'am' : 'pm'}`; };
const tp12 = (attrs, val, label, step = 5, night = false) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(val || '')), H = m ? +m[1] % 24 : null, M = m ? +m[2] : null, ap = H == null ? (night ? 'pm' : '') : H < 12 ? 'am' : 'pm', h12 = H == null ? '' : (H % 12 || 12);
  const mins = []; for (let i = 0; i < 60; i += step) mins.push(i); if (M != null && !mins.includes(M)) mins.push(M); mins.sort((a, b) => a - b);
  const id = (/\bid="([^"]+)"/.exec(attrs) || [])[1], hid = id ? ` id="${id}_h"` : '';
  return `<span class="tp12"${night && !m ? ' data-night' : ''} role="group" aria-label="${esc(label)}"><select class="in tp-h"${hid} aria-label="${esc(label)}: hour"><option value="">--</option>${Array.from({ length: 12 }, (_, i) => i + 1).map(n => `<option value="${n}"${n === h12 ? ' selected' : ''}>${n}</option>`).join('')}</select><b aria-hidden="true">:</b><select class="in tp-m" aria-label="${esc(label)}: minute">${mins.map(n => `<option value="${n}"${n === M ? ' selected' : ''}>${String(n).padStart(2, '0')}</option>`).join('')}</select><select class="in tp-ap" aria-label="${esc(label)}: am or pm"><option value="am"${ap !== 'pm' ? ' selected' : ''}>am</option><option value="pm"${ap === 'pm' ? ' selected' : ''}>pm</option></select><input type="hidden" ${attrs} value="${m ? String(H).padStart(2, '0') + ':' + m[2] : ''}"></span>`;
};
document.addEventListener('change', e => {
  const g = e.target.closest && e.target.closest('.tp12'); if (!g || e.target.type === 'hidden') return;
  if (e.target.matches('.tp-ap')) g.removeAttribute('data-night');
  else if (g.hasAttribute('data-night') && e.target.matches('.tp-h')) { const n = +e.target.value; g.querySelector('.tp-ap').value = n === 12 || (n >= 1 && n <= 4) ? 'am' : 'pm'; }
  const h = g.querySelector('.tp-h').value, mm = g.querySelector('.tp-m').value, ap = g.querySelector('.tp-ap').value, out = g.querySelector('input[type=hidden]');
  out.value = h === '' ? '' : `${String((+h % 12) + (ap === 'pm' ? 12 : 0)).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  out.dispatchEvent(new Event('input', { bubbles: true })); out.dispatchEvent(new Event('change', { bubbles: true }));
}, true);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const madeOn = r => { let t = r.created || parseInt(String(r.id).slice(0, 8), 36); if (!(t > 1.5e12 && t < 4e12)) return ''; return new Date(t).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }); };
const fmtDate = ts => new Date(ts).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
const fmtDur = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`; };
const num = v => { const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : null; };
const e1rm = (w, r) => r > 0 ? w * (1 + r / 30) : 0;
const kg = v => (Math.round(v * 10) / 10).toLocaleString('en-IN');

/* ---------- exercise library (own list) ---------- */
const MUSCLES = ['Chest', 'Back', 'Legs', 'Shoulders', 'Biceps', 'Triceps', 'Forearms', 'Core', 'Full body', 'Cardio', 'Running'];
const MH = { Chest: 'Chest', Back: 'Back', Legs: 'Legs', Shoulders: 'Shoulders', Arms: 'Arms', Biceps: 'Biceps', Triceps: 'Triceps', Forearms: 'Forearms', Core: 'Core', 'Full body': 'Full body', Cardio: 'Cardio', Running: 'Running' };
const LIB = [
  ['Bench Press (Barbell)', 'Chest', 'Barbell'], ['Incline Bench Press (Dumbbell)', 'Chest', 'Dumbbell'], ['Flat Dumbbell Press', 'Chest', 'Dumbbell'], ['Dumbbell Fly', 'Chest', 'Dumbbell'],
  ['Cable Crossover', 'Chest', 'Cable'], ['Machine Chest Press', 'Chest', 'Machine'], ['Push-up', 'Chest', 'Bodyweight'], ['Chest Dip', 'Chest', 'Bodyweight'], ['Pec Deck', 'Chest', 'Machine'],
  ['Deadlift', 'Back', 'Barbell'], ['Pull-up', 'Back', 'Bodyweight'], ['Chin-up', 'Back', 'Bodyweight'], ['Lat Pulldown', 'Back', 'Cable'], ['Barbell Row', 'Back', 'Barbell'],
  ['Seated Cable Row', 'Back', 'Cable'], ['One-arm Dumbbell Row', 'Back', 'Dumbbell'], ['T-Bar Row', 'Back', 'Barbell'], ['Face Pull', 'Back', 'Cable'], ['Straight-arm Pulldown', 'Back', 'Cable'],
  ['Back Squat (Barbell)', 'Legs', 'Barbell'], ['Front Squat', 'Legs', 'Barbell'], ['Hack Squat', 'Legs', 'Machine'], ['Leg Press', 'Legs', 'Machine'], ['Romanian Deadlift', 'Legs', 'Barbell'],
  ['Walking Lunge', 'Legs', 'Dumbbell'], ['Bulgarian Split Squat', 'Legs', 'Dumbbell'], ['Goblet Squat', 'Legs', 'Dumbbell'], ['Leg Extension', 'Legs', 'Machine'], ['Lying Leg Curl', 'Legs', 'Machine'],
  ['Seated Leg Curl', 'Legs', 'Machine'], ['Hip Thrust', 'Legs', 'Barbell'], ['Standing Calf Raise', 'Legs', 'Machine'], ['Seated Calf Raise', 'Legs', 'Machine'],
  ['Overhead Press (Barbell)', 'Shoulders', 'Barbell'], ['Dumbbell Shoulder Press', 'Shoulders', 'Dumbbell'], ['Arnold Press', 'Shoulders', 'Dumbbell'], ['Lateral Raise', 'Shoulders', 'Dumbbell'],
  ['Cable Lateral Raise', 'Shoulders', 'Cable'], ['Front Raise', 'Shoulders', 'Dumbbell'], ['Rear Delt Fly', 'Shoulders', 'Dumbbell'], ['Upright Row', 'Shoulders', 'Barbell'], ['Shrug', 'Shoulders', 'Dumbbell'],
  ['Barbell Curl', 'Arms', 'Barbell'], ['Dumbbell Curl', 'Arms', 'Dumbbell'], ['Hammer Curl', 'Arms', 'Dumbbell'], ['Preacher Curl', 'Arms', 'Machine'], ['Cable Curl', 'Arms', 'Cable'],
  ['Tricep Pushdown', 'Arms', 'Cable'], ['Skull Crusher', 'Arms', 'Barbell'], ['Overhead Tricep Extension', 'Arms', 'Dumbbell'], ['Close-grip Bench Press', 'Arms', 'Barbell'], ['Bench Dip', 'Arms', 'Bodyweight'],
  ['Plank (seconds)', 'Core', 'Bodyweight'], ['Crunch', 'Core', 'Bodyweight'], ['Hanging Leg Raise', 'Core', 'Bodyweight'], ['Cable Crunch', 'Core', 'Cable'], ['Cable Crunch (Facing Away)', 'Core', 'Cable'], ['Russian Twist', 'Core', 'Bodyweight'], ['Ab Wheel Rollout', 'Core', 'Bodyweight']
].map(([name, muscle, equip], i) => ({ id: 'x' + i, name, muscle, equip }));
// more exercises, added later: new ids ('y' + index) so saved workouts keep pointing to the right exercise
const EXTRA = `Chest|Bench Press (Dumbbell)|Dumbbell
Chest|Bench Press (Smith Machine)|Smith Machine
Chest|Incline Bench Press (Barbell)|Barbell
Chest|Incline Bench Press (Smith Machine)|Smith Machine
Chest|Decline Bench Press (Barbell)|Barbell
Chest|Decline Bench Press (Dumbbell)|Dumbbell
Chest|Floor Press (Barbell)|Barbell
Chest|Floor Press (Dumbbell)|Dumbbell
Chest|Incline Dumbbell Fly|Dumbbell
Chest|Decline Dumbbell Fly|Dumbbell
Chest|Cable Fly (Low to High)|Cable
Chest|Cable Fly (High to Low)|Cable
Chest|Incline Cable Fly|Cable
Chest|Single-arm Cable Fly|Cable
Chest|Machine Fly|Machine
Chest|Incline Machine Press|Machine
Chest|Decline Machine Press|Machine
Chest|Hammer Strength Chest Press|Machine
Chest|Svend Press|Other
Chest|Dumbbell Pullover|Dumbbell
Chest|Squeeze Press (Dumbbell)|Dumbbell
Chest|Landmine Press|Barbell
Chest|Incline Push-up|Bodyweight
Chest|Decline Push-up|Bodyweight
Chest|Diamond Push-up|Bodyweight
Chest|Wide Push-up|Bodyweight
Chest|Weighted Push-up|Bodyweight
Chest|Knee Push-up|Bodyweight
Chest|Plyo Push-up|Bodyweight
Chest|Weighted Dip|Bodyweight
Chest|Ring Dip|Bodyweight
Chest|Band Chest Press|Band
Back|Sumo Deadlift|Barbell
Back|Trap Bar Deadlift|Barbell
Back|Rack Pull|Barbell
Back|Deficit Deadlift|Barbell
Back|Dumbbell Deadlift|Dumbbell
Back|Weighted Pull-up|Bodyweight
Back|Assisted Pull-up (Machine)|Machine
Back|Neutral-grip Pull-up|Bodyweight
Back|Wide-grip Pull-up|Bodyweight
Back|Weighted Chin-up|Bodyweight
Back|Wide-grip Lat Pulldown|Cable
Back|Close-grip Lat Pulldown|Cable
Back|Reverse-grip Lat Pulldown|Cable
Back|Single-arm Lat Pulldown|Cable
Back|Machine Lat Pulldown|Machine
Back|Pendlay Row|Barbell
Back|Yates Row (Underhand)|Barbell
Back|Bent-over Dumbbell Row (Both arms)|Dumbbell
Back|Chest-supported Dumbbell Row|Dumbbell
Back|Chest-supported T-Bar Row|Machine
Back|Seal Row|Barbell
Back|Machine Row|Machine
Back|Hammer Strength High Row|Machine
Back|Hammer Strength Low Row|Machine
Back|Single-arm Cable Row|Cable
Back|Meadows Row|Barbell
Back|Smith Machine Row|Smith Machine
Back|Inverted Row|Bodyweight
Back|Renegade Row|Dumbbell
Back|Cable Pullover (Rope)|Cable
Back|Good Morning|Barbell
Back|Back Extension (Hyperextension)|Bodyweight
Back|Weighted Back Extension|Other
Back|Reverse Hyperextension|Machine
Back|Superman|Bodyweight
Back|Band Pulldown|Band
Back|Band Row|Band
Legs|Squat (Smith Machine)|Smith Machine
Legs|Box Squat|Barbell
Legs|Pause Squat|Barbell
Legs|Zercher Squat|Barbell
Legs|Overhead Squat|Barbell
Legs|Safety Bar Squat|Barbell
Legs|Belt Squat|Machine
Legs|Pendulum Squat|Machine
Legs|V-Squat|Machine
Legs|Reverse Hack Squat|Machine
Legs|Dumbbell Squat|Dumbbell
Legs|Kettlebell Goblet Squat|Kettlebell
Legs|Sissy Squat|Bodyweight
Legs|Pistol Squat|Bodyweight
Legs|Bodyweight Squat|Bodyweight
Legs|Jump Squat|Bodyweight
Legs|Split Squat|Dumbbell
Legs|Smith Machine Split Squat|Smith Machine
Legs|Forward Lunge|Dumbbell
Legs|Reverse Lunge|Dumbbell
Legs|Lateral Lunge|Dumbbell
Legs|Curtsy Lunge|Dumbbell
Legs|Barbell Lunge|Barbell
Legs|Bodyweight Lunge|Bodyweight
Legs|Step-up|Dumbbell
Legs|Box Jump|Bodyweight
Legs|Single-leg Leg Press|Machine
Legs|Horizontal Leg Press|Machine
Legs|Single-leg Leg Extension|Machine
Legs|Romanian Deadlift (Dumbbell)|Dumbbell
Legs|Single-leg Romanian Deadlift|Dumbbell
Legs|Stiff-leg Deadlift|Barbell
Legs|Standing Leg Curl|Machine
Legs|Nordic Hamstring Curl|Bodyweight
Legs|Glute Ham Raise|Machine
Legs|Glute Bridge|Bodyweight
Legs|Single-leg Glute Bridge|Bodyweight
Legs|Barbell Glute Bridge|Barbell
Legs|Hip Thrust (Machine)|Machine
Legs|Hip Thrust (Smith Machine)|Smith Machine
Legs|Single-leg Hip Thrust|Bodyweight
Legs|Cable Pull-through|Cable
Legs|Cable Glute Kickback|Cable
Legs|Glute Kickback (Machine)|Machine
Legs|Hip Abduction (Machine)|Machine
Legs|Hip Adduction (Machine)|Machine
Legs|Cable Hip Abduction|Cable
Legs|Band Lateral Walk|Band
Legs|Frog Pump|Bodyweight
Legs|Donkey Calf Raise|Machine
Legs|Calf Press (Leg Press)|Machine
Legs|Single-leg Calf Raise|Dumbbell
Legs|Smith Machine Calf Raise|Smith Machine
Legs|Bodyweight Calf Raise|Bodyweight
Legs|Tibialis Raise|Other
Legs|Wall Sit (seconds)|Bodyweight
Shoulders|Seated Overhead Press (Barbell)|Barbell
Shoulders|Seated Dumbbell Shoulder Press|Dumbbell
Shoulders|Push Press|Barbell
Shoulders|Machine Shoulder Press|Machine
Shoulders|Smith Machine Shoulder Press|Smith Machine
Shoulders|Landmine Shoulder Press|Barbell
Shoulders|Single-arm Dumbbell Shoulder Press|Dumbbell
Shoulders|Z Press|Barbell
Shoulders|Behind-the-neck Press|Barbell
Shoulders|Kettlebell Press|Kettlebell
Shoulders|Machine Lateral Raise|Machine
Shoulders|Seated Lateral Raise|Dumbbell
Shoulders|Lean-away Lateral Raise|Dumbbell
Shoulders|Single-arm Cable Lateral Raise|Cable
Shoulders|Cable Front Raise|Cable
Shoulders|Plate Front Raise|Other
Shoulders|Barbell Front Raise|Barbell
Shoulders|Reverse Pec Deck|Machine
Shoulders|Cable Rear Delt Fly|Cable
Shoulders|Bent-over Rear Delt Raise|Dumbbell
Shoulders|Cable Upright Row|Cable
Shoulders|Dumbbell Upright Row|Dumbbell
Shoulders|Y-Raise|Dumbbell
Shoulders|Lu Raise|Dumbbell
Shoulders|Handstand Push-up|Bodyweight
Shoulders|Pike Push-up|Bodyweight
Shoulders|Band Pull-apart|Band
Shoulders|Cable External Rotation|Cable
Shoulders|Cable Internal Rotation|Cable
Shoulders|Cuban Press|Dumbbell
Shoulders|Shrug (Barbell)|Barbell
Shoulders|Shrug (Machine)|Machine
Shoulders|Shrug (Smith Machine)|Smith Machine
Shoulders|Shrug (Cable)|Cable
Arms|EZ Bar Curl|EZ Bar
Arms|Incline Dumbbell Curl|Dumbbell
Arms|Seated Dumbbell Curl|Dumbbell
Arms|Concentration Curl|Dumbbell
Arms|Spider Curl|Dumbbell
Arms|Preacher Curl (EZ Bar)|EZ Bar
Arms|Preacher Curl (Dumbbell)|Dumbbell
Arms|Machine Bicep Curl|Machine
Arms|Rope Hammer Curl (Cable)|Cable
Arms|Bayesian Cable Curl|Cable
Arms|Single-arm Cable Curl|Cable
Arms|Reverse Curl|EZ Bar
Arms|Zottman Curl|Dumbbell
Arms|Drag Curl|Barbell
Arms|21s Bicep Curl|Barbell
Arms|Cross-body Hammer Curl|Dumbbell
Arms|Band Curl|Band
Arms|Tricep Pushdown (Rope)|Cable
Arms|Tricep Pushdown (V-bar)|Cable
Arms|Reverse-grip Tricep Pushdown|Cable
Arms|Single-arm Tricep Pushdown|Cable
Arms|Overhead Cable Tricep Extension|Cable
Arms|EZ Bar Skull Crusher|EZ Bar
Arms|Dumbbell Skull Crusher|Dumbbell
Arms|JM Press|Barbell
Arms|Tricep Kickback (Dumbbell)|Dumbbell
Arms|Tricep Kickback (Cable)|Cable
Arms|Seated Dip Machine|Machine
Arms|Machine Tricep Extension|Machine
Arms|French Press|EZ Bar
Arms|Tricep Dip|Bodyweight
Arms|Band Tricep Pushdown|Band
Arms|Wrist Curl|Dumbbell
Arms|Reverse Wrist Curl|Dumbbell
Arms|Barbell Wrist Curl|Barbell
Arms|Plate Pinch (seconds)|Other
Arms|Dead Hang (seconds)|Bodyweight
Core|Side Plank (seconds)|Bodyweight
Core|Hollow Hold (seconds)|Bodyweight
Core|L-sit (seconds)|Bodyweight
Core|Dead Bug|Bodyweight
Core|Bird Dog|Bodyweight
Core|Bicycle Crunch|Bodyweight
Core|Reverse Crunch|Bodyweight
Core|Oblique Crunch|Bodyweight
Core|Sit-up|Bodyweight
Core|Decline Sit-up|Bodyweight
Core|Lying Leg Raise|Bodyweight
Core|Hanging Knee Raise|Bodyweight
Core|Captain's Chair Leg Raise|Machine
Core|Toes to Bar|Bodyweight
Core|V-up|Bodyweight
Core|Mountain Climber|Bodyweight
Core|Flutter Kicks|Bodyweight
Core|Heel Touches|Bodyweight
Core|Pallof Press|Cable
Core|Cable Woodchopper|Cable
Core|Landmine Rotation|Barbell
Core|Ab Crunch Machine|Machine
Core|Weighted Crunch|Other
Core|Dragon Flag|Bodyweight
Core|Kneeling Ab Wheel Rollout|Bodyweight
Core|Side Bend (Dumbbell)|Dumbbell
Full body|Power Clean|Barbell
Full body|Hang Clean|Barbell
Full body|Clean and Jerk|Barbell
Full body|Snatch|Barbell
Full body|Power Snatch|Barbell
Full body|Thruster|Barbell
Full body|Dumbbell Thruster|Dumbbell
Full body|Burpee|Bodyweight
Full body|Kettlebell Swing|Kettlebell
Full body|Kettlebell Snatch|Kettlebell
Full body|Kettlebell Clean and Press|Kettlebell
Full body|Turkish Get-up|Kettlebell
Full body|Farmer's Walk (meters)|Dumbbell
Full body|Sled Push (meters)|Other
Full body|Sled Pull (meters)|Other
Full body|Battle Ropes (seconds)|Other
Full body|Wall Ball|Other
Full body|Man Maker|Dumbbell
Full body|Bear Crawl (meters)|Bodyweight
Cardio|Treadmill Run (minutes)|Machine
Cardio|Incline Treadmill Walk (minutes)|Machine
Cardio|Stationary Bike (minutes)|Machine
Cardio|Spin Bike (minutes)|Machine
Cardio|Rowing Machine (minutes)|Machine
Cardio|Elliptical (minutes)|Machine
Cardio|Stair Climber (minutes)|Machine
Cardio|Assault Bike (minutes)|Machine
Cardio|Ski Erg (minutes)|Machine
Cardio|Jump Rope (minutes)|Other
Cardio|Swimming (minutes)|Other
Cardio|Sprint (meters)|Bodyweight
Cardio|Jumping Jacks|Bodyweight
Cardio|High Knees (seconds)|Bodyweight
Back|Cable Pullover (V-bar)|Cable
Back|Seated Cable Row (Zig-zag)|Cable
Back|Seated Cable Row (Mid Grip)|Cable
Back|Seated Cable Row (Close Grip)|Cable
Back|Seated Cable Row (Wide Grip)|Cable
Biceps|Wide-grip Barbell Curl|Barbell
Biceps|Reverse Cable Curl (Zig-zag)|Cable
Triceps|One-arm Overhead Tricep Extension|Dumbbell
Triceps|Bench Dip (Weighted)|Plate
Forearms|Machine Wrist Curl|Machine
Forearms|Machine Reverse Wrist Curl|Machine
Shoulders|Shoulder Parallel Bar Dip|Bodyweight
Shoulders|Shoulder Parallel Bar Dip (Weighted)|Bodyweight
Chest|Decline Bench Press (Smith Machine)|Smith Machine
Legs|Sit-to-Stand (Bench)|Bodyweight
Cardio|Treadmill Walk (minutes)|Machine
Back|Shoulder Blade Squeeze|Bodyweight
Cardio|Slow Walk (minutes)|Bodyweight
Legs|Quad Stretch (seconds)|Bodyweight
Legs|Hamstring Stretch (seconds)|Bodyweight
Legs|Calf Stretch (seconds)|Bodyweight
Arms|Spider Curl (Barbell)|Barbell
Arms|Overhead Cable Tricep Extension (Hammer Grip)|Cable
Biceps|Close-Grip Pull-up|Bodyweight
Running|Easy Run|Outdoor
Running|Long Run|Outdoor
Running|Recovery Run|Outdoor
Running|Tempo Run|Outdoor
Running|Progression Run|Outdoor
Running|Time Trial|Outdoor
Running|Intervals|Outdoor
Running|Fartlek|Outdoor
Running|Hill Repeats|Outdoor
Running|Strides|Outdoor
Running|Run-Walk|Outdoor
Running|Treadmill Run|Machine
Running|Outdoor Walk|Outdoor
Back|Bent-over Row (Barbell)|Barbell
Back|Lat Pulldown (Mid Grip)|Cable
Shoulders|Arnold Press (Seated)|Dumbbell`.split('\n').map((l, i) => { const [muscle, name, equip] = l.split('|'); return { id: 'y' + i, name, muscle, equip }; });
LIB.push(...EXTRA);
const ROW_BACK = false;   /* v155: true = undo the Barbell Row merge */
/* library changes asked by Abhinav: ids stay the same so old workouts keep working */
{ const by = n => LIB.find(e => e.name === n);
  const lh = by('Cable Fly (Low to High)'); if (lh) lh.hidden = true;
  const hl = by('Cable Fly (High to Low)'); if (hl) { hl.imgName = hl.name; hl.name = 'Decline Cable Fly'; }
  /* the mid one of the three cable flies; the photo, video and steps still come from the old name */
  const cc = by('Cable Crossover'); if (cc) { cc.imgName = cc.name; cc.name = 'Cable Crossover (Mid Fly)'; }
  /* v77: dips named by the bars they use; the photo and steps still come from the old name */
  const cd = by('Chest Dip'); if (cd) { cd.imgName = cd.name; cd.name = 'Chest Parallel Bar Dip'; }
  /* v90: variants side by side, so the old ones say what they use */
  const sc = by('Spider Curl'); if (sc) { sc.imgName = sc.name; sc.name = 'Spider Curl (Dumbbell)'; }
  const oc = by('Overhead Cable Tricep Extension'); if (oc) { oc.imgName = oc.name; oc.name = 'Overhead Cable Tricep Extension (Rope)'; }
  const wd = by('Weighted Dip'); if (wd) { wd.imgName = wd.name; wd.name = 'Chest Parallel Bar Dip (Weighted)'; wd.k = 'wr'; }
  const sw = by('Shoulder Parallel Bar Dip (Weighted)'); if (sw) sw.k = 'wr';
  const ST = {"Cable Pullover (V-bar)": ["Cable ko sabse upar set karo aur V-bar lagao.", "Do kadam peeche lo, kamar se thoda aage jhuko, haath lagbhag seedhe.", "Haath seedhe rakhte hue V-bar ko jaangh tak arc me neeche khincho.", "Neeche lats ko squeeze karo.", "Dheere wapas upar le jao."]};
  for (const k in ST) { const e = by(k); if (e) e.steps = ST[k]; }
  /* v96: runs and walks moved from Cardio to Running (logged as km + time). "Treadmill Run (minutes)" was the same as
     Running → Treadmill Run, so it is hidden and its old sets are moved there (runMig below). Photo and steps keep the old name. */
  for (const [n, was] of [['Incline Treadmill Walk (minutes)', 'min'], ['Treadmill Walk (minutes)', 'min'], ['Slow Walk (minutes)', 'min'], ['Sprint (meters)', 'm'], ['Treadmill Run (minutes)', 'min']]) {
    const e = by(n); if (!e) continue; e.imgName = n; e.name = n.replace(/ \((minutes|meters)\)$/, ''); e.muscle = 'Running'; e.was = was; }
  { const d = LIB.find(e => e.imgName === 'Treadmill Run (minutes)'), t = LIB.find(e => e.name === 'Treadmill Run' && !e.was); if (d && t) { d.hidden = true; d.to = t.id; } }
  /* v155: "Barbell Row" is the same movement as "Bent-over Row (Barbell)": hidden, `to` = the one that stays, its history moves there
     (moveRow below). To undo it, set ROW_BACK to true and publish: both are in the list again and every moved entry goes back. */
  { const d = by('Barbell Row'), t = by('Bent-over Row (Barbell)'); if (d && t && !ROW_BACK) { d.hidden = true; d.to = t.id; } }
  /* in the list: Sprint next to Strides, the walks after Outdoor Walk */
  { const mv = LIB.filter(e => e.was), at = n => LIB.findIndex(e => e.name === n && !e.was);
    for (const e of mv) LIB.splice(LIB.indexOf(e), 1);
    const sp = mv.find(e => e.name === 'Sprint'); if (sp) LIB.splice(at('Strides') + 1, 0, sp);
    LIB.splice(at('Outdoor Walk') + 1, 0, ...['Treadmill Walk', 'Incline Treadmill Walk', 'Slow Walk', 'Treadmill Run'].map(n => mv.find(e => e.name === n && e !== sp)).filter(Boolean)); }
  /* Arms split into Biceps / Triceps / Forearms */
  for (const e of LIB) if (e.muscle === 'Arms') { const n = e.name.toLowerCase();
    e.muscle = /wrist|pinch|dead hang/.test(n) ? 'Forearms' : /curl/.test(n) ? 'Biceps' : 'Triceps'; }
  /* v165: exercises that belong to more than one part. `muscle` stays the main part (photo, steps, set type, planner, share);
     `also` = the other parts whose list shows the exercise too. To add one: write its name (as shown in the app) under the extra part. */
  const ALSO = {
    Chest: ['Close-grip Bench Press', 'Tricep Dip', 'Shoulder Parallel Bar Dip', 'Shoulder Parallel Bar Dip (Weighted)'],
    Back: ['Dumbbell Pullover', 'Romanian Deadlift', 'Romanian Deadlift (Dumbbell)', 'Stiff-leg Deadlift', 'Rear Delt Fly', 'Reverse Pec Deck', 'Cable Rear Delt Fly', 'Bent-over Rear Delt Raise', 'Band Pull-apart', 'Y-Raise',
      'Shrug', 'Shrug (Barbell)', 'Shrug (Machine)', 'Shrug (Smith Machine)', 'Shrug (Cable)', 'Close-Grip Pull-up', 'Dead Hang (seconds)', 'Bird Dog', 'Rowing Machine (minutes)'],
    Legs: ['Deadlift', 'Sumo Deadlift', 'Trap Bar Deadlift', 'Deficit Deadlift', 'Dumbbell Deadlift', 'Good Morning', 'Back Extension (Hyperextension)', 'Weighted Back Extension', 'Reverse Hyperextension',
      'Thruster', 'Dumbbell Thruster', 'Kettlebell Swing', 'Sled Push (meters)', 'Sled Pull (meters)', 'Wall Ball', 'Stair Climber (minutes)'],
    Shoulders: ['Face Pull', 'Landmine Press', 'Thruster', 'Dumbbell Thruster', 'Kettlebell Clean and Press', 'Turkish Get-up', 'Battle Ropes (seconds)'],
    Biceps: ['Chin-up', 'Weighted Chin-up', 'Reverse-grip Lat Pulldown'],
    Triceps: ['Diamond Push-up', 'Chest Parallel Bar Dip', 'Chest Parallel Bar Dip (Weighted)', 'Ring Dip', 'Shoulder Parallel Bar Dip', 'Shoulder Parallel Bar Dip (Weighted)'],
    Forearms: ['Hammer Curl', 'Rope Hammer Curl (Cable)', 'Cross-body Hammer Curl', 'Reverse Curl', 'Reverse Cable Curl (Zig-zag)', 'Zottman Curl', "Farmer's Walk (meters)"],
    Core: ['Renegade Row', 'Superman', 'Turkish Get-up', 'Bear Crawl (meters)'],
    'Full body': ['Push Press', 'Mountain Climber', 'Rowing Machine (minutes)', 'Ski Erg (minutes)', 'Assault Bike (minutes)', 'Swimming (minutes)', 'Jumping Jacks'],
    Cardio: ['Mountain Climber', 'Jump Squat', 'Box Jump', 'Burpee', 'Kettlebell Swing', 'Battle Ropes (seconds)', 'Sled Push (meters)', 'Sled Pull (meters)', 'Wall Ball', 'Man Maker', 'Bear Crawl (meters)',
      'Treadmill Run', 'Treadmill Walk', 'Incline Treadmill Walk', 'Sprint', 'Easy Run', 'Outdoor Walk', 'Slow Walk'] };
  for (const p in ALSO) for (const n of ALSO[p]) for (const e of LIB) if (e.name === n && e.muscle !== p) (e.also = e.also || []).push(p); }
/* end of library */
/* every part of an exercise, the main one first */
const partsOf = e => [...new Set([e.muscle, ...(e.also || [])])].filter(Boolean);
const inPart = (e, p) => p === 'All' || partsOf(e).includes(p);
const partsTxt = e => partsOf(e).map(p => MH[p] || p).join(', ');

/* ---------- data ---------- */
function fresh() {
  const id = n => (LIB.find(e => (e.imgName || e.name) === n) || LIB.find(e => e.name === n) || LIB[0]).id, rt = (name, list) => ({ id: uid(), name, items: list.map(n => ({ ex: id(n), sets: 3 })) });
  return { v: 1, custom: [], workouts: [], runs: [], active: null, settings: { rest: 90, barKg: 20, plates: [25, 20, 15, 10, 7.5, 5, 2.5], exBar: {} },
    /* one example plan to show how a saved workout looks; the user makes their own with "Plan banao" */
    routines: [rt('Full body (example)', ['Leg Press', 'Bench Press (Barbell)', 'Lat Pulldown', 'Dumbbell Shoulder Press', 'Dumbbell Curl', 'Tricep Pushdown'])] };
}
/* Each account keeps a copy on this phone (fast start, works offline) and the cloud copy (cloud.js). */
let S = null, USER = null;
const userKey = u => KEY + '_' + u;
function save() {
  if (!USER || !S) return;
  if (accMode() !== 'full') { if (RO() && S.active) keepHere(); roToast(); return; }   /* the plan ended during a workout: what is ticked stays on the phone */
  keepHere(); if (editSnap) keepSnap();
  if (window.cloudSave) window.cloudSave();
}
/* the phone's copy, marked as not sent yet (cloud.js sends it when the account takes it: net back, plan renewed) */
function keepHere() {
  try { localStorage.setItem(userKey(USER.uid), JSON.stringify(S)); } catch (e) { toast('Phone me save nahi hua: storage bhari ho sakti hai.'); }
  try { localStorage.setItem('arclog_dirty_' + USER.uid, String(Date.now())); } catch (e) { }   /* v151: marked here too, for when cloud.js is not there (yet): slow or no internet */
}
/* logout: the page stays open (no reload), so nothing of this login may stay in it for the next one: drafts, search, open pages, rest timer, the drawn page */
let LOGN = 0;   /* counts logouts: an answer that comes after one belongs to the old login and is dropped */
function pageFresh() {
  LOGN++; ptBusy = 0; document.body.classList.remove('ptg'); delete document.body.dataset.tab;
  try { for (const k of ['arc_sel', 'arc_snap', 'arc_pick', 'arc_hm', 'arc_pf_later']) sessionStorage.removeItem(k); } catch (e) { }
  stopRest(); if (TOUR) tourEnd(); cwSync();
  editing = editSnap = viewing = hDraft = CUR = histMonth = progEx = PLDAY = DL = null; DLU = hDraft0 = rQuery = ''; rSearchOn = prShowAll = false; CURMODE = 'active'; progTab = 'week'; mwOff = 0; mwAll = false; MSEL = 'weightKg'; RMON = 0;
  expanded.clear(); for (const o of [SCROLL, TABSUB]) for (const k in o) delete o[k];
  const v = $('view'); v.innerHTML = ''; v.onclick = v.onkeydown = v.oninput = v.onchange = null;
}
/* Called by cloud.js */
const App = {
  fresh, render: () => render(), lib: () => LIB, ptReload: () => ptLoad(true),
  getS: () => S,
  setUser(u) { USER = u; try { u ? localStorage.setItem('arclog_last', JSON.stringify(u)) : localStorage.removeItem('arclog_last'); } catch (e) { }
    if (u && !S && !LOCKED_SHOWN()) showLoading('Login ho raha hai…'); },
  rowOld: d => rowItems(d).filter(rowOld).length, rowSeen: d => rowItems(d).some(it => it.ex === ROW_FROM || it.wasEx === ROW_FROM), rowDir: ROW_BACK ? 'back' : 'to',
  local(uid) { try { return JSON.parse(localStorage.getItem(userKey(uid))); } catch (e) { return null; } },
  setS(s, keepView) { S = normalize(s); dropHalfEdit(true); try { localStorage.setItem(userKey(USER.uid), JSON.stringify(S)); } catch (e) { } showApp(true); if (!keepView) { tab = 'workout'; sub = null; try { history.replaceState(ROOT, ''); } catch (e) { } } render(); setTimeout(openShared, 300); setTimeout(pickResume, 350); setTimeout(profileCheck, 900); setTimeout(ptLinkCheck, 400); setTimeout(tourAuto, 1400); },
  trashFit: l => trashFit(l),
  busy: () => !!document.querySelector('.modal') || (tab === 'workout' && sub === 'routine') || ptDirty() || /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || ''),
  dropData(uid) { if (USER && USER.uid === uid) { S = null; PT = null; PTD = null; tab = 'workout'; sub = null; try { history.replaceState(ROOT, ''); } catch (e) { } } },
  loggedOut() { S = null; USER = null; ACC = null; PT = null; PTD = null; document.querySelectorAll('.modal, .modal-ghost').forEach(m => m.remove()); tab = 'workout'; sub = null; try { history.replaceState(ROOT, ''); } catch (e) { } pageFresh(); showApp(false); profBtn(); },
  setAccess(a) { setAccess(a); }, accMode: () => accMode(), access: () => ACC,
  profileErr: (n, a, g, ph) => profileErr(n, a, g, ph), normPhone: x => normPhone(x),
  setCoachPic: p => setCoachPic(p),
  toast: m => toast(m), modal: (h, c) => modal(h, c), ask: (t, y, d) => ask(t, y, d), esc: x => esc(x)
};
window.App = App;
/* ---------- profile: name, age, gender, mobile number ---------- */
const GENDERS = ['Male', 'Female', 'Other', 'Batana nahi'];
/* mobile number → "+91XXXXXXXXXX" (10-digit Indian numbers get +91), or null if it doesn't look right */
function normPhone(x) {
  let d = String(x || '').replace(/[\s().-]/g, ''); if (!d) return null;
  const plus = d.startsWith('+'); d = d.replace(/^\+/, ''); if (!/^\d+$/.test(d)) return null;
  if (!plus) { if (d.length === 11 && d[0] === '0') d = d.slice(1); if (d.length === 10) return /^[6-9]/.test(d) ? '+91' + d : null;
    return d.length === 12 && d.startsWith('91') && /^[6-9]/.test(d[2]) ? '+' + d : null; }
  if (d.startsWith('91')) return d.length === 12 && /^[6-9]/.test(d[2]) ? '+' + d : null;
  return d.length >= 8 && d.length <= 15 ? '+' + d : null;
}
const fmtPhone = p => /^\+91\d{10}$/.test(p || '') ? '+91 ' + p.slice(3, 8) + ' ' + p.slice(8) : (p || '');
const PHONE_ERR = 'Mobile number sahi likho (10 digit, jaise 98765 43210).';
function cleanProfile(p) {
  if (!p || typeof p !== 'object') return null;
  const name = String(p.name || '').normalize('NFC').replace(/[^\p{L}\p{M} .'-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 40);
  const age = Math.round(+p.age), gender = GENDERS.includes(p.gender) ? p.gender : '';
  return name.length >= 2 ? { name, age: age >= 10 && age <= 100 ? age : null, gender, phone: normPhone(p.phone) || '', phoneAt: +p.phoneAt || 0 } : null;
}
function profileErr(name, age, gender, phone) {
  const n = String(name || '').trim();
  if (n.length < 2) return 'Naam kam se kam 2 akshar ka likho.';
  if (n.length > 40) return 'Naam 40 akshar se chhota rakho.';
  if (/[^\p{L}\p{M} .'-]/u.test(n)) return 'Naam me sirf akshar likho (number ya symbol nahi).';
  const a = String(age).trim(); if (!/^\d{1,3}$/.test(a) || +a < 10 || +a > 100) return 'Age 10 se 100 years ke beech likho.';
  if (!GENDERS.includes(gender)) return 'Gender chuno.';
  if (!normPhone(phone)) return PHONE_ERR;
  return '';
}
/* gender as four buttons instead of a dropdown; the value sits in a hidden input with the same id, so reading .value works as before */
/* the PT form does not offer "Prefer not to say"; a form already sent with it keeps it and can still be saved */
const PTGENDERS = GENDERS.filter(g => g !== 'Batana nahi');
const gLab = g => g === 'Batana nahi' ? 'Prefer not to say' : g;
const genderPick = (id, val, attr = '', list = GENDERS) => `<div class="gpick" role="radiogroup" aria-label="Gender" data-gfor="${id}"${list.length === 3 ? ' data-n3' : ''}>${list.map(g => `<button type="button" role="radio" aria-checked="${g === val}" data-gv="${g}">${gLab(g)}</button>`).join('')}</div><input type="hidden" id="${id}" value="${esc(GENDERS.includes(val) ? val : '')}" ${attr}>`;
document.addEventListener('click', e => { const b = e.target.closest('.gpick [data-gv]'); if (!b) return; const g = b.parentElement, inp = document.getElementById(g.dataset.gfor); if (!inp) return;
  inp.value = b.dataset.gv; g.querySelectorAll('[data-gv]').forEach(x => x.setAttribute('aria-checked', x === b)); inp.dispatchEvent(new Event('input', { bubbles: true })); });
const focusField = el => { if (!el) return; if (el.type === 'hidden') { const b = document.querySelector(`[data-gfor="${el.id}"] [data-gv]`); if (b) b.focus(); } else el.focus(); };
window.focusField = focusField;
const initials = n => String(n || '').trim().split(/\s+/).slice(0, 2).map(w => w[0] || '').join('').toUpperCase() || '🙂';
function profBtn() { const b = $('profBtn'); if (!b) return; if (!S || !USER) { b.hidden = true; b.textContent = ''; return; }
  const p = S.profile; b.hidden = false; b.innerHTML = `<span class="pb-av">${esc(p ? initials(p.name) : '🙂')}</span><span class="pb-nm">${esc(p ? p.name.split(' ')[0] : 'Profile')}</span>`;
  b.setAttribute('aria-label', 'Profile kholo'); }
function profileSheet(first) {
  const p = S.profile || {}, gName = (window.cloudUser && window.cloudUser() && window.cloudUser().displayName) || '';
  const { m, close } = modal(`<p class="h" style="margin:0">${first ? 'Apni profile banao' : 'Profile edit karo'}</p>
    <p class="small mute" style="margin:4px 0 6px">${first ? (S.profile ? 'Apna mobile number daal do, taaki Abhinav aapse baat kar sakein.' : 'Bas 4 cheezein, phir shuru karte hain.') : ''}</p>
    <label class="l" for="pfN">Naam</label><input class="in" id="pfN" maxlength="40" autocomplete="name" value="${esc(p.name || gName)}">
    <label class="l" for="pfA">Age (years)</label><input class="in" id="pfA" type="number" inputmode="numeric" min="10" max="100" step="1" value="${p.age || ''}"><p class="l">Gender</p>${genderPick('pfG', p.gender)}
    <label class="l" for="pfP">Mobile number</label><input class="in" id="pfP" type="tel" inputmode="tel" autocomplete="tel" maxlength="16" placeholder="98765 43210" value="${esc(fmtPhone(p.phone || (ACC && ACC.phone) || ''))}">
    <p class="small" id="pfErr" role="alert" style="color:var(--bad);min-height:1.2em;margin:8px 2px 0"></p>
    <button class="btn wide" data-a="pfSave" type="button" style="margin-top:6px">Save karo</button>${first ? '<button class="btn alt wide" data-a="pfLater" type="button" style="margin-top:8px">Baad me</button>' : ''}`,
    (e, close) => { const a = e.target.closest('[data-a]'); if (!a) return;
      if (a.dataset.a === 'pfLater') { try { sessionStorage.setItem('arc_pf_later', '1'); } catch (x) { } return close(); }
      const n = m.querySelector('#pfN').value, ag = m.querySelector('#pfA').value, g = m.querySelector('#pfG').value, ph = m.querySelector('#pfP').value, er = profileErr(n, ag, g, ph);
      if (er) { m.querySelector('#pfErr').textContent = er; focusField(m.querySelector(er === PHONE_ERR ? '#pfP' : /age/i.test(er) ? '#pfA' : /gender/i.test(er) ? '#pfG' : '#pfN')); return; }
      const old = S.profile || {}, np = normPhone(ph);
      S.profile = cleanProfile({ name: n, age: ag, gender: g, phone: ph, phoneAt: np !== old.phone ? Date.now() : old.phoneAt }); save(); profSync(); close(); render(); toast('Profile save ho gayi ✓'); });
  m.oninput = () => { m.querySelector('#pfErr').textContent = ''; };
}
/* new email accounts bring their profile from the sign-up form; others get asked once */
function profileCheck() {
  if (!S || !USER || accMode() !== 'full') return;
  if (!S.profile) { try { const pend = JSON.parse(localStorage.getItem('arclog_pending_profile') || 'null'); if (pend && String(pend.email || '').trim().toLowerCase() === String(USER.email || '').toLowerCase()) { S.profile = cleanProfile({ ...pend, phone: pend.phone || (ACC && ACC.phone) }); localStorage.removeItem('arclog_pending_profile'); if (S.profile) { save(); render(); } } } catch (e) { } }
  /* profile given at sign-up (or on the waiting screen) is kept in access/{uid}: use it on any phone instead of asking again */
  if (!S.profile && ACC && !ACC.admin) { const p = cleanProfile({ name: ACC.name, age: ACC.age, gender: ACC.gender, phone: ACC.phone, phoneAt: ACC.phoneAt }); if (p && p.age && p.gender) { S.profile = p; save(); render(); } }
  phoneAdopt();
  profSync();
  let later = false; try { later = !!sessionStorage.getItem('arc_pf_later'); } catch (e) { }
  if (profNeed()) accRefresh(true);
}
/* the admin sees name / age / gender / mobile from access/{uid}, so keep that copy in step with the profile */
/* a number the admin added or changed (or one given on the waiting screen) comes into the profile;
   phoneAt (ms) says which copy is newer, so neither side overwrites the other's change */
function phoneAdopt() {
  const p = S && S.profile, ph = ACC && normPhone(ACC.phone);
  if (!p || !ph || ph === p.phone || accMode() !== 'full') return false;
  if (p.phone && (ACC.phoneAt || 0) <= (p.phoneAt || 0)) return false;
  S.profile = { ...p, phone: ph, phoneAt: ACC.phoneAt || Date.now() }; save(); return true;
}
function profSync() { const p = S && S.profile; if (!p || !ACC || ACC.admin || !window.cloudProfile) return;
  if (ACC.phone && ACC.phone !== p.phone && (ACC.phoneAt || 0) > (p.phoneAt || 0)) return;   /* admin's newer number wins */
  if (ACC.name === p.name && (ACC.phone || '') === (p.phone || '') && (ACC.age || null) === (p.age || null) && (ACC.gender || '') === (p.gender || '')) return;
  const n0 = LOGN; window.cloudProfile(p).then(ok => { if (LOGN === n0 && ok && ACC) { Object.assign(ACC, { name: p.name, phone: p.phone || '', phoneAt: p.phoneAt || 0, age: p.age || null, gender: p.gender || '' }); try { localStorage.setItem(accKey(USER.uid), JSON.stringify(ACC)); } catch (e) { } } }); }
const TRASH_DAYS = 30;
/* deleted saved workouts and history workouts wait here for 30 days, then go for good */
function trashPut(kind, item) { if (!item) return; S.trash = trashFit([{ id: uid(), kind, at: Date.now(), item: JSON.parse(JSON.stringify(item)) }, ...(S.trash || [])]); }
/* v159: everything of the last 30 days stays. Only the size is limited (about 300 workouts): the trash is part of users/{uid}, and a Firestore document
   over 1 MB cannot be saved at all */
function trashFit(l) { let n = 0; const i = l.findIndex(t => (n += JSON.stringify(t).length) > 350000); return i < 0 ? l : l.slice(0, Math.max(1, i)); }
const trashLive = list => (Array.isArray(list) ? list : []).filter(t => t && t.item && (t.kind === 'routine' || t.kind === 'workout') && isFinite(t.at) && t.at > Date.now() - TRASH_DAYS * 864e5);
const trashToast = () => toast(`Delete ho gaya. More → Delete kiye hue me ${TRASH_DAYS} din tak rahega.`, 'ok');
/* v96, once per account: sets of the exercises moved to Running become km + time (minutes → seconds, meters → km),
   and the hidden duplicate points to the exercise that stays */
function runMig(d) {
  if (!d || d.mig96) return d;
  const M = new Map(LIB.filter(e => e.was).map(e => [e.id, e]));
  const fixItem = it => { const e = it && M.get(it.ex); if (!e) return; if (e.to) it.ex = e.to;
    if (Array.isArray(it.sets)) it.sets = it.sets.map(x => { if (!x || typeof x !== 'object' || 'km' in x) return x; const o = { ...x }; delete o.w;   /* v154: with a km field = already km + time, never twice (30 min became 30 h) */
      if (e.was === 'min') { o.r = o.r != null && isFinite(o.r) ? Math.round(o.r * 60) : o.r; o.km = o.km ?? null; }
      else { o.km = o.r != null && isFinite(o.r) ? Math.round(o.r / 10) / 100 : null; o.r = null; }
      return o; }); };
  const fixList = w => w && Array.isArray(w.items) && w.items.forEach(fixItem);
  (d.workouts || []).forEach(fixList); fixList(d.active);
  (d.routines || []).forEach(r => r && Array.isArray(r.items) && r.items.forEach(it => { const e = M.get(it.ex); if (e && e.to) it.ex = e.to; }));
  (d.trash || []).forEach(t => t && t.item && (t.kind === 'workout' ? fixList(t.item) : Array.isArray(t.item.items) && t.item.items.forEach(it => { const e = M.get(it.ex); if (e && e.to) it.ex = e.to; })));
  d.mig96 = 1; return d;
}
/* v155: Barbell Row (x13) → Bent-over Row (Barbell) (y292) in workouts, saved workouts, the running workout and the trash. Not once per account but
   every time a copy is read: running it again changes nothing, and a phone still on an older version can send x13 again.
   `wasEx` on a moved entry says where it came from, so it can be undone (ROW_BACK). Returns how many entries it changed. */
const ROW_FROM = 'x13', ROW_TO = 'y292';
function rowItems(d) {
  const out = [], add = x => { if (x && Array.isArray(x.items)) for (const it of x.items) if (it && typeof it === 'object') out.push(it); };
  if (!d) return out;
  for (const l of [d.workouts, d.routines]) if (Array.isArray(l)) l.forEach(add);
  add(d.active); if (Array.isArray(d.trash)) d.trash.forEach(t => t && add(t.item));
  return out;
}
const rowOld = it => ROW_BACK ? it.wasEx === ROW_FROM : it.ex === ROW_FROM;
function moveRow(d) {
  let n = 0;
  for (const it of rowItems(d)) if (rowOld(it)) { n++; if (ROW_BACK) { it.ex = ROW_FROM; delete it.wasEx; } else { it.ex = ROW_TO; it.wasEx = ROW_FROM; } }
  /* the bar chosen in the plate calculator comes along, if the new one has none of its own */
  const b = d && d.settings && d.settings.exBar; if (!ROW_BACK && b && typeof b === 'object' && b[ROW_FROM] != null && b[ROW_TO] == null) b[ROW_TO] = b[ROW_FROM];
  return n;
}
/* v151: one damaged record (a list missing, a number that is text, an empty entry) must never keep the app from opening.
   Healthy records are not touched at all, so nothing is sent to the account again because of this. */
const isObj = x => !!x && typeof x === 'object' && !Array.isArray(x), okNum = v => typeof v === 'number' && isFinite(v);
function mendWorkout(w, running) {
  if (!isObj(w) || w.id == null) return null;
  if (!okNum(w.start)) { const t = Date.parse(w.start), id = parseInt(String(w.id).slice(0, 8), 36);
    w.start = okNum(t) ? t : okNum(w.end) ? w.end : id > 1.5e12 && id < 4e12 ? id : running ? Date.now() : Array.isArray(w.items) && w.items.length ? new Date(2026, 0, 1).getTime() : NaN; if (!okNum(w.start)) return null; }
  if (!running && !(okNum(w.end) && w.end >= w.start)) w.end = w.start;
  if (w.name != null && typeof w.name !== 'string') w.name = String(w.name);
  if (!Array.isArray(w.items)) w.items = []; else if (w.items.some(it => !isObj(it) || it.ex == null)) w.items = w.items.filter(it => isObj(it) && it.ex != null);
  for (const it of w.items) { if (!Array.isArray(it.sets)) it.sets = []; else if (it.sets.some(s => !isObj(s))) it.sets = it.sets.filter(isObj);
    for (const s of it.sets) for (const k of ['w', 'r', 'km']) if (s[k] != null && !okNum(s[k])) { const n = parseFloat(s[k]); s[k] = isFinite(n) ? n : null; }
    if (it.note != null && typeof it.note !== 'string') delete it.note; }
  if (w.prs != null && !Array.isArray(w.prs)) delete w.prs;
  return w;
}
function mendPlan(r) {
  if (!isObj(r) || r.id == null) return null;
  if (r.name != null && typeof r.name !== 'string') r.name = String(r.name);
  if (!Array.isArray(r.items)) r.items = []; else if (r.items.some(it => !isObj(it) || it.ex == null)) r.items = r.items.filter(it => isObj(it) && it.ex != null);
  for (const it of r.items) { if (!(+it.sets >= 1 && +it.sets <= 20)) it.sets = 3; if (it.note != null && typeof it.note !== 'string') delete it.note; }
  return r;
}
function mend(d) {
  const list = (l, f) => { if (!Array.isArray(l)) return []; const out = l.map(f).filter(Boolean); return out.length === l.length ? l : out; };
  if (!isObj(d)) return null;
  d.workouts = list(d.workouts, w => mendWorkout(w)); if (d.routines != null) d.routines = list(d.routines, mendPlan);
  d.runs = list(d.runs, r => isObj(r) && r.id != null && okNum(+r.km) && /^\d{4}-\d\d-\d\d/.test(r.date || '') ? r : null);
  d.custom = list(d.custom, e => isObj(e) && e.id != null && String(e.name || '').trim() ? e : null);
  d.trash = list(d.trash, t => isObj(t) && (t.kind === 'workout' ? mendWorkout(t.item) : mendPlan(t.item)) ? t : null);
  if (d.active) d.active = isObj(d.active) && Array.isArray(d.active.items) ? mendWorkout(d.active, true) : null;   /* without its list there is nothing in it */
  if (d.settings != null && !isObj(d.settings)) d.settings = {};
  if (d.settings) { const s = d.settings; if (s.rest != null && !(+s.rest >= 5 && +s.rest <= 3600)) delete s.rest; if (s.goal != null && !(+s.goal >= 1 && +s.goal <= 7)) delete s.goal; if (s.barKg != null && !okNum(+s.barKg)) delete s.barKg; }
  return d;
}
/* a backup file can come from anyone, and ids go straight into the page: a backup with markup in any id / ex / g is refused */
function safeIds(o) { return !o || typeof o !== 'object' || Object.entries(o).every(([k, v]) => ['id', 'ex', 'g'].includes(k) ? v == null || typeof v !== 'object' && !/[<>"'&`]/.test(v) : safeIds(v)); }
function normalize(d) {
  try { d = mend(d); } catch (e) { console.warn('mend', e); }
  d = runMig(d); moveRow(d);
  const f = fresh();
  const cleanTag = w => { if (!w || !Array.isArray(w.items)) return; w.items.forEach(it => { if (it && Array.isArray(it.sets)) it.sets.forEach(s => { if (s && s.tag && !['w', 'd', 'f'].includes(s.tag)) delete s.tag; }); }); };
  if (d) { (d.workouts || []).forEach(cleanTag); cleanTag(d.active); }
  const set = { ...f.settings, ...((d && d.settings) || {}) };
  if (!isFinite(set.barKg) || set.barKg < 0 || set.barKg > 50) set.barKg = 20;
  set.plates = (Array.isArray(set.plates) ? set.plates : f.settings.plates).filter(p => [25, 20, 15, 10, 7.5, 5, 2.5].includes(+p)).map(Number);
  if (!set.plates.length) set.plates = [...f.settings.plates];
  if (!set.exBar || typeof set.exBar !== 'object') set.exBar = {};
  return { ...f, ...d, settings: set, workouts: (d && d.workouts) || [], runs: (d && d.runs) || [], custom: (d && d.custom) || [], routines: (d && d.routines) || f.routines, active: (d && d.active) || null, trash: trashLive(d && d.trash), profile: cleanProfile(d && d.profile) };
}
function showApp(on) {
  clearTimeout(loadT);
  const gate = on && LOCKED();
  $('auth').hidden = on; $('view').hidden = !on || gate; $('tabs').hidden = !on || gate; $('topRight').hidden = !on || gate; $('gate').hidden = !gate;
  document.body.classList.toggle('noauth', !on || gate);
  if (gate) { document.querySelectorAll('.modal').forEach(m => m.remove()); vGate(); }
}
/* ---------- client access (plan) ----------
   cloud.js reads access/{uid} and passes it here. The Firestore rules are the real lock (server time);
   this only decides what the screen shows. Modes: full = plan chal raha hai, ro = plan khatam (sirf dekh sakte ho),
   pending / revoked / rejected / wait / offline = app band, gate screen dikhti hai. */
let ACC = null, accLast = '';
const accKey = u => 'arclog_acc_' + u;
const tsMs = x => !x ? null : typeof x === 'number' ? x : x.toMillis ? x.toMillis() : x.seconds != null ? x.seconds * 1000 : null;
function accMode(a = ACC) {
  if (!a) return 'wait';
  if (a.admin) return 'full';
  if (a.status === 'active') return a.unlimited || (a.exp && a.exp > Date.now()) ? 'full' : 'ro';
  return ['revoked', 'rejected', 'deleted', 'offline', 'wait'].includes(a.status) ? a.status : 'pending';
}
/* after login the profile (naam, age, gender, mobile) must be complete before anything else opens */
const profOk = p => !!p && String(p.name || '').trim().length >= 2 && !!p.age && GENDERS.includes(p.gender) && !!normPhone(p.phone);
const profNeed = () => !!USER && ['full', 'ro'].includes(accMode()) && needDetails() && !(S && profOk(S.profile));
const LOCKED = () => !['full', 'ro'].includes(accMode()) || profNeed();
const RO = () => accMode() === 'ro';
function setAccess(a) {
  ACC = a ? { ...a, admin: false, exp: tsMs(a.exp) } : null;   /* the admin's own login is a normal client here (approval, plan, PT, one phone) */
  if (USER && ACC && !['wait', 'offline'].includes(ACC.status)) try { localStorage.setItem(accKey(USER.uid), JSON.stringify(ACC)); } catch (e) { }
  if (S && USER && phoneAdopt() && tab === 'more') render();
  accRefresh(true);
  if (ACC && !ACC.admin) setTimeout(ptLinkCheck, 0);
}
function accCached(uid) { try { const a = JSON.parse(localStorage.getItem(accKey(uid)) || 'null'); return a && a.status ? a : null; } catch (e) { return null; } }
/* called on access change, and every minute (so the screen changes the moment a plan ends) */
function accRefresh(force) {
  const m = accMode() + (profNeed() ? '+p' : ''); if (!force && m === accLast) return; accLast = m;
  if (!USER) return;
  if (LOCKED()) showApp(true); else if (S) { showApp(true); render(); } else showLoading('Aapka data aa raha hai…');
}
setInterval(() => accRefresh(false), 60000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') accRefresh(false); });
let roT = 0;
function roToast() { if (Date.now() - roT < 4000) return; roT = Date.now(); toast(LOCKED() ? 'Access nahi hai, isliye save nahi hua' : 'Plan khatam ho gaya hai, naya data save nahi hoga'); }
const daysLeft = () => ACC && !ACC.admin && !ACC.unlimited && ACC.exp ? (ACC.exp - Date.now()) / 864e5 : null;
const accDate = ms => new Date(ms).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const WA_SVG = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2c-1.5 0-3-.4-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.2.1-.1 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3c-.2.3-.9.9-.9 2.2s1 2.5 1.1 2.7c.1.2 1.9 2.9 4.6 4 1.7.7 2.4.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2l-.5-.3z"/></svg>';
/* v136: WhatsApp language confirmation (Hinglish / English) before opening wa.me */
function waLangPick(why) {
  const n = ACC && ACC.wa; if (!n) return;
  const nm = (S && S.profile && S.profile.name) || (ACC && ACC.name) || '';
  const suf = nm ? ' (' + nm + ')' : '';
  const hiMap = {
    pending: 'Namaste Abhinav, maine Arc Log me account banaya hai. Please access de do.',
    renew: 'Namaste Abhinav, mera Arc Log plan renew karna hai.',
    revoked: 'Namaste Abhinav, mera Arc Log access band dikh raha hai.',
    pt: 'Namaste Abhinav, mujhe Arc Log me Personal Training (PT) leni hai.',
    coach: 'Namaste Abhinav, PT ke baare me ek baat poochni hai.',
    privacy: 'Namaste Abhinav, Arc Log me mere data ke baare me ek sawaal hai.'
  };
  const enMap = {
    pending: 'Hi Abhinav, I created an account on Arc Log. Please grant me access.',
    renew: 'Hi Abhinav, I would like to renew my Arc Log plan.',
    revoked: 'Hi Abhinav, my Arc Log access appears to be inactive. Could you check?',
    pt: 'Hi Abhinav, I am interested in Personal Training (PT) on Arc Log.',
    coach: 'Hi Abhinav, I have a question regarding my PT plan.',
    privacy: 'Hi Abhinav, I have a question about my data on Arc Log.'
  };
  const hi = (hiMap[why] || hiMap.coach) + suf;
  const en = (enMap[why] || enMap.coach) + suf;
  modal(`<p class="h" style="margin-top:0">${L('WhatsApp message ki language chuno', 'Choose WhatsApp message language')}</p>
    <p class="small mute" style="margin:-4px 0 12px">${L('Abhinav ko kis language me message bhejna hai?', 'Which language would you like to send the message in?')}</p>
    <div class="wa-lang-grid">
      <a class="btn wa-btn" data-wa-go="1" href="https://wa.me/${esc(n)}?text=${encodeURIComponent(hi)}" target="_blank" rel="noopener">${WA_SVG}Hinglish</a>
      <a class="btn wa-btn" data-wa-go="1" href="https://wa.me/${esc(n)}?text=${encodeURIComponent(en)}" target="_blank" rel="noopener">${WA_SVG}English</a>
    </div>
    <button class="btn alt wide" data-a="cancel" type="button" style="margin-top:8px">${L('Cancel', 'Cancel')}</button>`, (e, close) => {
    if (e.target.closest('[data-wa-go]') || e.target.closest('[data-a=cancel]')) setTimeout(close, 40);
  });
}
document.addEventListener('click', e => {
  const w = e.target.closest('[data-wa-why]');
  if (!w) return;
  e.preventDefault();
  waLangPick(w.dataset.waWhy);
});
function waBtn(why, cls = '') {
  const n = ACC && ACC.wa;
  return n ? `<button class="btn wide wa-btn ${cls}" type="button" data-wa-why="${esc(why)}">${WA_SVG}${L('WhatsApp par baat karo', 'Chat on WhatsApp')}</button>` : '';
}
/* full-screen loading screen while logging in / bringing the data (uses the gate's place) */
let loadT = null;
const LD = '<div class="ld" aria-hidden="true"><svg class="ld-a" viewBox="0 0 92 92"><circle cx="46" cy="46" r="43"/><circle cx="46" cy="46" r="43"/></svg><div class="mark"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 8v8M18 8v8M3 10v4M21 10v4M6 12h12"/></svg></div></div>';
const LOCKED_SHOWN = () => !$('gate').hidden && !$('gate').querySelector('.g-load');
function showLoading(text) {
  $('auth').hidden = true; $('view').hidden = true; $('tabs').hidden = true; $('topRight').hidden = true; $('gate').hidden = false;
  document.body.classList.add('noauth');
  const g = $('gate'); g.onclick = null;
  g.dataset.m = 'load'; g.innerHTML = `<div class="gate-in g-load">${LD}<h2>${esc(text)}</h2><p class="mute small g-slow" hidden>Thoda zyada time lag raha hai. Internet check karo.</p><button class="linkb g-slow" data-g="out" type="button" hidden>Logout</button></div>`;
  g.onclick = e => { if (e.target.closest('[data-g=out]')) window.cloudLogout && window.cloudLogout(); };
  clearTimeout(loadT); loadT = setTimeout(() => g.querySelectorAll('.g-slow').forEach(x => x.hidden = false), 12000);
}
/* a request without full details (new start, Google sign-up): ask all of them while waiting, so the admin knows who it is */
const needDetails = () => !!ACC && !ACC.admin && (String(ACC.name || '').trim().length < 2 || !ACC.age || !GENDERS.includes(ACC.gender) || !normPhone(ACC.phone));
const FIC = { user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>', cal: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>', phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>', lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>' };
const fic = k => `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${FIC[k]}</svg>`;
/* profile details (gate): same ids as before, laid out like the login form */
function detailsForm() { const sp = (S && S.profile) || {}, c = ACC || {}, a = { name: c.name || sp.name, age: c.age || sp.age, gender: GENDERS.includes(c.gender) ? c.gender : sp.gender, phone: c.phone || sp.phone };
  return `<div class="g-det" id="gDet">
    <label class="l" for="gdN">Naam</label><div class="fld">${fic('user')}<input id="gdN" maxlength="40" autocomplete="name" placeholder="Aapka naam" value="${esc(a.name || '')}"></div>
    <div class="gd-two"><div><label class="l" for="gdA">Age</label><div class="fld">${fic('cal')}<input id="gdA" type="number" inputmode="numeric" min="10" max="100" step="1" placeholder="Years" value="${a.age || ''}"></div></div>
      <div><label class="l" for="gdP">Mobile number</label><div class="fld">${fic('phone')}<input id="gdP" type="tel" inputmode="tel" autocomplete="tel" maxlength="16" placeholder="98765 43210" value="${esc(fmtPhone(a.phone || ''))}"></div></div></div>
    <p class="l">Gender</p>${genderPick('gdG', a.gender)}
    <p class="small g-ph-err" id="gdErr" role="alert"></p><button class="btn wide go" data-g="det" type="button">Save karke aage badho</button>
    <p class="gd-priv small">${fic('lock')}Ye details sirf Abhinav ko dikhengi.</p></div>`; }
/* full-screen gate: waiting for approval / access band / checking */
const GIC = Object.fromEntries(Object.entries({ user: FIC.user, lock: FIC.lock, wait: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>', bin: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>', no: '<circle cx="12" cy="12" r="9"/><path d="M8 12h8"/>', wifi: '<path d="M2 9a15 15 0 0 1 20 0M5 13a10 10 0 0 1 14 0M8.5 16.5a5 5 0 0 1 7 0"/><circle cx="12" cy="20" r="1"/>' }).map(([k, v]) => [k, `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${v}</svg>`]));
/* v150: English / Hinglish switch on every page before the app opens (login, sign up, waiting, details). Changing it reloads the page
   (i18n.js), so what was typed is kept for that moment and put back. The password is never kept. */
const langTray = () => `<div class="auth-th auth-lg" data-noi18n role="radiogroup" aria-label="Language">${[['en', 'English'], ['hi', 'Hinglish']].map(([l, t]) => `<button type="button" role="radio" data-auth-lg="${l}" aria-checked="${LANG === l}">${t}</button>`).join('')}</div>`;
const LKEEP = 'arc_langkeep', LIDS = ['aEmail', 'aName', 'aAge', 'aPhone', 'aGender', 'gdN', 'gdA', 'gdP', 'gdG', 'gPh'];
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-auth-lg]'); if (!b || b.dataset.authLg === LANG) return;
  const v = {}; LIDS.forEach(i => { const el = $(i); if (el && el.value) v[i] = el.value; });
  try { sessionStorage.setItem(LKEEP, JSON.stringify({ v, form: !$('auth').hidden && !$('authForm').hidden ? (!$('aProfile').hidden ? 'signup' : $('aPwWrap').hidden ? 'reset' : 'login') : '' })); } catch (x) { }
  window.setLang(b.dataset.authLg); });
(() => { const t = $('authTh'); if (t) t.insertAdjacentHTML('afterend', langTray());
  let k = null; try { k = JSON.parse(sessionStorage.getItem(LKEEP) || 'null'); sessionStorage.removeItem(LKEEP); } catch (e) { } if (!k) return;
  const put = () => { for (const [i, v] of Object.entries(k.v || {})) { const el = $(i); if (!el) continue; const g = document.querySelector(`[data-gfor="${i}"] [data-gv="${CSS.escape(v)}"]`); if (g) g.click(); else el.value = v; } };
  let n = 0; const tick = () => { if (++n > 90) return;
    if (k.form ? window.authBack && !$('auth').hidden && !$('aBtns').hidden : !$('gate').hidden && ($('gdN') || $('gPh'))) {
      if (k.form) { $('aMail').click(); if (k.form === 'signup') $('tSignup').click(); if (k.form === 'reset') $('aForgot').click(); if (document.activeElement) document.activeElement.blur(); }
      return put(); }
    if (!k.form && !Object.keys(k.v || {}).length) return;
    setTimeout(tick, 100); }; setTimeout(tick, 60); })();
function vGate() {
  const m = profNeed() ? 'profile' : accMode(), g = $('gate'), mail = USER ? esc(USER.email || '') : '';
  const T = {
    pending: ['wait', 'Approval ka intezaar', 'Aapka account ban gaya hai. Abhinav approve karenge, uske baad app khul jayegi.', 'pending', 'Request bhej di'],
    revoked: ['lock', 'Access band hai', 'Abhi aapka access band hai. Aapka data safe hai, mita nahi hai.', 'revoked', 'Access band'],
    deleted: ['bin', 'Account hata diya gaya', 'Ye account ab chalu nahi hai. Dobara shuru karna ho to Abhinav se baat karo.', 'revoked', 'Account band'],
    rejected: ['no', 'Request approve nahi hui', 'Aapki request abhi approve nahi hui. Koi sawaal ho to Abhinav se baat karo.', 'pending', 'Approve nahi hui'],
    offline: ['wifi', 'Internet chahiye', 'Access check karne ke liye internet chahiye. Net on karke "Dobara check karo" dabao.', ''],
    profile: ['user', 'Apni profile poori karo', 'Ye bharte hi app khul jayegi.', ''],
    wait: ['', 'Login ho raha hai…', '', '']
  }[m] || ['', '', '', ''];
  const formOn = (m === 'pending' || m === 'profile') && needDetails(), ph = ACC && ACC.phone && m !== 'wait' && !formOn ? esc(fmtPhone(ACC.phone)) : '';
  g.dataset.m = m === 'wait' ? 'load' : formOn ? 'form' : 'msg';
  /* v144: same look as the login page: photo on top, what to do at the bottom */
  const thb = $('authTh');
  g.innerHTML = `${m === 'wait' ? '' : '<div class="gate-art" aria-hidden="true"></div>' + (thb ? `<div class="auth-th" role="radiogroup" aria-label="Theme">${thb.innerHTML}</div>` : '') + langTray()}<div class="gate-in">${m === 'wait' ? LD : ''}
    ${T[4] ? `<span class="g-badge${m === 'pending' ? '' : ' off'}"><i></i><span>${T[4]}</span></span>` : ''}
    <h2>${T[1]}</h2>${T[2] ? `<p class="mute">${T[2]}</p>` : ''}
    ${mail || ph ? `<div class="g-who">${mail ? `<span class="g-mail" data-noi18n>${UIC.mail}${mail}</span>` : ''}${ph ? `<span data-noi18n>${UIC.phone}${ph}</span>` : ''}</div>` : ''}
    ${(m === 'pending' || m === 'profile') && needDetails() ? detailsForm()
      : ['pending', 'revoked', 'rejected', 'deleted'].includes(m) && ACC && !ACC.phone ? `<div class="g-ph"><label class="l" for="gPh">Apna mobile number daalo, taaki Abhinav aapse baat kar sakein</label>
      <div class="g-ph-row"><input class="in" id="gPh" type="tel" inputmode="tel" autocomplete="tel" maxlength="16" placeholder="98765 43210"><button class="btn" data-g="ph" type="button">Save</button></div><p class="small g-ph-err" id="gPhErr" role="alert"></p></div>`
      : ''}
    ${m === 'pending' && ptFlag() ? '<p class="g-pt small">🏋️ PT ki request bhi Abhinav ko chali gayi. Approve hone ke baad PT tab me aapka assessment form khulega.</p>' : ''}
    ${T[3] ? waBtn(T[3]) || '<p class="small mute">Abhinav Vyas se contact karo.</p>' : ''}
    ${m !== 'wait' && m !== 'profile' ? '<button class="btn alt wide" data-g="check" type="button">↻ Dobara check karo</button>' : ''}
    <button class="linkb" data-g="out" type="button">Logout</button></div>`;
  const gp = $('gPh'); if (gp) gp.oninput = () => { $('gPhErr').textContent = ''; };
  const gd = $('gDet'); if (gd) gd.oninput = () => { $('gdErr').textContent = ''; };
  if (window.FX) FX.page('gate', m + (formOn ? 'f' : ''), g.querySelector('.gate-in'));
  g.onclick = async e => { const b = e.target.closest('[data-g]'); if (!b) return;
    if (b.dataset.g === 'out') return window.cloudLogout && window.cloudLogout();
    if (b.dataset.g === 'det') { const n = $('gdN').value, ag = $('gdA').value, gn = $('gdG').value, ph = $('gdP').value, er = profileErr(n, ag, gn, ph);
      if (er) { $('gdErr').textContent = er; focusField($(er === PHONE_ERR ? 'gdP' : /age/i.test(er) ? 'gdA' : /gender/i.test(er) ? 'gdG' : 'gdN')); return; }
      const p = cleanProfile({ name: n, age: ag, gender: gn, phone: ph, phoneAt: Date.now() });
      b.disabled = true; const ok = window.cloudProfile && await window.cloudProfile(p);
      if (!ok) { b.disabled = false; $('gdErr').textContent = 'Save nahi hua. Internet check karke dobara try karo.'; return; }
      Object.assign(ACC, { name: p.name, age: p.age, gender: p.gender, phone: p.phone, phoneAt: p.phoneAt }); try { localStorage.setItem(accKey(USER.uid), JSON.stringify(ACC)); } catch (x) { }
      if (S) { S.profile = p; save(); }
      if (m === 'profile') { toast('Profile save ho gayi ✓'); accRefresh(true); setTimeout(openShared, 300); return; }
      vGate(); toast('Details save ho gayi ✓'); return; }
    if (b.dataset.g === 'ph') { const ph = normPhone($('gPh').value); if (!ph) { $('gPhErr').textContent = PHONE_ERR; $('gPh').focus(); return; }
      b.disabled = true; const at = Date.now(), ok = window.cloudProfile && await window.cloudProfile({ phone: ph, phoneAt: at }, true);
      if (!ok) { b.disabled = false; $('gPhErr').textContent = 'Save nahi hua. Internet check karke dobara try karo.'; return; }
      ACC.phone = ph; ACC.phoneAt = at; try { localStorage.setItem(accKey(USER.uid), JSON.stringify(ACC)); } catch (x) { } vGate(); toast('Number save ho gaya ✓'); return; }
    b.disabled = true; b.textContent = 'Check ho raha hai…';
    const r = window.cloudAccessCheck ? await window.cloudAccessCheck() : null;
    if (LOCKED()) { vGate(); if (r === 'same') toast('Abhi approval nahi mila', 'info'); } };
}
/* Workout tab after the plan ends: history stays, new logging is off */
function vPlanOver() {
  view.innerHTML = `<section class="plan-over"><div class="g-ic" aria-hidden="true">⌛</div><h2>Aapka plan khatam ho gaya</h2>
    <p class="mute">${L(`${ACC && ACC.exp ? accDate(ACC.exp) + ' ko plan khatam hua. ' : ''}Purani history aur progress dekh sakte ho. Naya workout log karne ke liye plan renew karwao.`, `${ACC && ACC.exp ? 'Your plan ended on ' + accDate(ACC.exp) + '. ' : ''}You can still see your old history and progress. Renew your plan to log new workouts.`)}</p>
    ${waBtn('renew') || '<p class="small mute">Renew ke liye Abhinav Vyas se contact karo.</p>'}
    <button class="btn alt wide" data-a="toHist" type="button">📅 History dekho</button></section>`;
  view.onclick = e => { const b = e.target.closest('[data-a]'); if (b && b.dataset.a === 'toHist') go('history'); };
}
function planOverSheet() {
  modal(`<p class="h">Plan khatam ho gaya hai</p><p class="small mute" style="margin:0 0 12px">Abhi sirf purana data dekh sakte ho. Badlav ya naya workout ke liye plan renew karwao.</p>
    ${waBtn('renew')}<button class="btn alt wide" data-a="ok" type="button" style="margin-top:8px">Theek hai</button>`, (e, close) => { if (e.target.closest('[data-a=ok]')) close(); });
}
/* warning strip on the Workout page in the last 7 days of a plan */
function planBar() {
  const d = daysLeft(); if (d == null || d > 7 || d <= 0) return '';
  const when = d < 1 ? 'aaj' : Math.ceil(d) === 1 ? 'kal' : Math.ceil(d) + ' din me';
  return `<div class="plan-bar ${d <= 3 ? 'red' : ''}" role="status"><span class="sp">${L(`⏳ Aapka plan <b>${when}</b> khatam ho jayega (${accDate(ACC.exp)}).`, `⏳ Your plan ends <b>${d < 1 ? 'today' : Math.ceil(d) === 1 ? 'tomorrow' : 'in ' + Math.ceil(d) + ' days'}</b> (${accDate(ACC.exp)}).`)}</span>${ACC.wa ? `<a href="#" data-wa-why="renew">Renew</a>` : ''}</div>`;
}
/* "Mera plan" card on the profile page */
function planCard() {
  if (!ACC) return '';
  const d = daysLeft();
  const line = ACC.admin ? 'Admin · Unlimited' : ACC.unlimited ? 'Unlimited plan' : RO() ? `Khatam ho gaya (${accDate(ACC.exp)})` : `${Math.max(1, Math.ceil(d))} din baaki · ${accDate(ACC.exp)} tak`;
  return `<div class="card"><p class="h" style="margin-top:0">Mera plan</p><p class="plan-line ${RO() ? 'over' : d != null && d <= 7 ? 'soon' : ''}">${line}</p>
    ${!ACC.admin && !ACC.unlimited ? waBtn('renew', 'alt') : ''}</div>`;
}
/* while the plan is over, buttons that change data open the "plan khatam" sheet instead */
const RO_BLOCK = new Set(['again', 'hedit', 'del', 'delH', 'addRun', 'delRun', 'pfEdit', 'killAll', 'reset', 'shareList', 'trash', 'startR', 'start', 'newR', 'new', 'dup', 'newW', 'histMenu']);
$('view').addEventListener('click', e => { if (!RO()) return; const b = e.target.closest('[data-a],[data-res],[data-rest]'); if (!b) return;
  if (b.dataset.res || b.dataset.rest || RO_BLOCK.has(b.dataset.a)) { e.stopPropagation(); e.preventDefault(); planOverSheet(); } }, true);
/* how a set is logged: wr = kg × reps, r = reps only, t = time, wd = kg + meters, d = meters */
/* kt = a run: distance in km (s.km) + time in seconds (s.r); pace comes from both */
const KMAP = { kt: { k: 'kt', lab: 'Time' }, wr: { k: 'wr', lab: 'Reps' }, r: { k: 'r', lab: 'Reps' }, sec: { k: 't', u: 'sec', lab: 'Sec' }, min: { k: 't', u: 'min', lab: 'Min' }, d: { k: 'd', lab: 'Meter' }, wd: { k: 'wd', lab: 'Meter' } };
function exType(ex) {
  if (ex.k && KMAP[ex.k]) return KMAP[ex.k];
  if (ex.muscle === 'Running') return KMAP.kt;
  const n = (ex.name || '').toLowerCase();
  if (n.includes('(seconds)')) return { k: 't', u: 'sec', lab: 'Sec' };
  if (n.includes('(minutes)')) return { k: 't', u: 'min', lab: 'Min' };
  if (n.includes('(meters)')) return ex.equip === 'Bodyweight' || ex.equip === 'Other' && !/walk|sled/.test(n) ? { k: 'd', lab: 'Meter' } : { k: 'wd', lab: 'Meter' };
  if (ex.equip === 'Bodyweight' && !n.startsWith('weighted')) return { k: 'r', lab: 'Reps' };
  return { k: 'wr', lab: 'Reps' };
}
/* run time typed as 28:30, 28.30 (min.sec) or 1:05:10; a plain number is minutes */
function parseClock(v) { const t = String(v ?? '').trim(); if (!t) return null; if (!/^\d{1,3}([:.]\d{1,2}){0,2}$/.test(t)) return NaN;
  const p = t.split(/[:.]/).map(Number); if (p.slice(1).some(x => x > 59)) return NaN;
  return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p.length === 2 ? p[0] * 60 + p[1] : p[0] * 60; }
const runPace = s => s && s.km > 0 && s.r > 0 ? s.r / s.km : 0;   /* seconds per km */
const paceTxt = sec => sec ? `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')} /km` : '--';
const kmTxt = v => `${+(+v || 0).toFixed(2)} km`;
/* compare two sets of the same exercise: heavier, then more reps; for a run, the faster pace */
const setKey = (T, s) => T.k === 'kt' ? (runPace(s) ? 1e6 - runPace(s) : 0) : T.k === 'wr' || T.k === 'wd' ? (s.w || 0) * 1000 + (s.r || 0) : (s.r || 0);
function fmtSet(ex, s) {
  const t = exType(ex), r = s.r || 0;
  if (t.k === 'kt') return `${kmTxt(s.km)} · ${fmtDur(r)} (${paceTxt(runPace(s))})`;
  return t.k === 'r' ? `${r} reps` : t.k === 't' ? (t.u === 'sec' ? `${r} sec` : `${r} min`) : t.k === 'd' ? `${r} m` : t.k === 'wd' ? `${kg(s.w || 0)} kg × ${r} m` : `${kg(s.w || 0)} kg × ${r} reps`;
}
const thumb = (ex, cls = '') => { const ph = window.exPhoto && exPhoto(ex);
  return ph ? `<span class="thumb photo ${cls}" data-thumb="${ex.id}"><img src="${ph}" alt="" loading="lazy" decoding="async"></span>` : `<span class="thumb ${cls}" data-thumb="${ex.id}">${window.exImg ? exImg(ex) : ''}</span>`; };
/* ---------- input limits: one place for every number the app accepts ---------- */
const LIM = { kg: [0.5, 500], reps: [1, 1500], sec: [1, 3600], min: [1, 300], m: [1, 50000], sets: [1, 12], km: [0.05, 100], run: [10, 86400] };
function setLim(T, f) { return f === 'km' ? LIM.km : T.k === 'kt' ? LIM.run : f === 'w' ? LIM.kg : T.k === 't' ? LIM[T.u] : T.k === 'd' || T.k === 'wd' ? LIM.m : LIM.reps; }
function limMsg(T, f) { if (f === 'km') return L('Distance 0.05 se 100 km ke beech daalo', 'Enter a distance between 0.05 and 100 km');
  if (T.k === 'kt') return L('Time 10 second se 24 ghante ke beech hona chahiye. Time ke box par dabao aur min, sec bharo.', 'The time must be between 10 seconds and 24 hours. Tap the time box and fill in min and sec.');
  const [a, b] = setLim(T, f), u = f === 'w' ? 'kg' : T.k === 't' ? T.u : T.k === 'd' || T.k === 'wd' ? 'meter' : 'reps';
  if (f === 'w') return L(`Weight ${a} se ${b} kg ke beech daalo`, `Enter a weight between ${a} and ${b} kg`);
  if (u === 'reps') return L(`Reps ${a} se ${b} ke beech daalo`, `Enter reps between ${a} and ${b}`);
  return u === 'meter' ? L(`Distance ${a} se ${b} meter ke beech daalo`, `Enter a distance between ${a} and ${b} meters`) : L(`Time ${a} se ${b} ${u} ke beech daalo`, `Enter a time between ${a} and ${b} ${u}`); }
function okVal(T, f, v) { const [a, b] = setLim(T, f); return v != null && isFinite(v) && v >= a && v <= b && (f === 'w' || f === 'km' || Number.isInteger(v)); }
/* tidy a typed value: kg to 0.25 steps, everything else to whole numbers */
function tidy(f, v) { if (v == null || !isFinite(v)) return v; return f === 'km' ? Math.round(v * 100) / 100 : f === 'w' ? Math.round(v * 4) / 4 : Math.round(v); }
/* block characters a number field should never take (minus, plus, exponent) */
document.addEventListener('keydown', e => { if (e.target.matches && e.target.matches('input[type=number]') && ['-', '+', 'e', 'E'].includes(e.key)) e.preventDefault(); }, true);
document.addEventListener('paste', e => { const t = e.target; if (!t.matches || !t.matches('input[type=number]')) return;
  const v = (e.clipboardData || window.clipboardData).getData('text'); if (!/^\s*\d*[.,]?\d*\s*$/.test(v)) { e.preventDefault(); toast('Sirf number daalo'); } }, true);

/* ---------- supersets: exercises sharing the same g sit next to each other ---------- */
const SS_COL_D = ['#38d6ff', '#ffd24d', '#ff7ad9', '#a98bff', '#ff9f43', '#5ef2c8'];
const SS_COL_L = ['#0369a1', '#b45309', '#be185d', '#6d28d9', '#c2410c', '#0f766e'];
const ssCol = k => (document.documentElement.dataset.theme === 'light' ? SS_COL_L : SS_COL_D)[k % 6];
function normGroups(items) {
  const seen = new Set(); let i = 0;
  while (i < items.length) { const g = items[i].g; if (!g) { delete items[i].g; i++; continue; }
    let j = i; while (j + 1 < items.length && items[j + 1].g === g) j++;
    if (seen.has(g)) { const ng = 'g' + uid(); for (let k = i; k <= j; k++) items[k].g = ng; }
    seen.add(items[i].g); if (j === i) delete items[i].g; i = j + 1; }
  return items;
}
function ssInfo(items) {
  const out = [], map = {}; let n = 0;
  items.forEach((it, i) => { if (!it.g) return; if (!(it.g in map)) map[it.g] = n++; const k = map[it.g];
    out[i] = { k, label: 'Superset ' + String.fromCharCode(65 + k % 26), col: ssCol(k), first: !items[i - 1] || items[i - 1].g !== it.g, last: !items[i + 1] || items[i + 1].g !== it.g }; });
  return out;
}
const ssChip = (inf, i, act = true) => inf ? `<${act ? 'button type="button" data-a="ss"' : 'span'} class="ss-chip on" data-i="${i}" style="--ss:${inf.col}">⛓ ${inf.label}</${act ? 'button' : 'span'}>`
  : act ? `<button type="button" class="ss-chip" data-a="ss" data-i="${i}">⛓ Superset</button>` : '';
const ssBadge = n => n ? `<span class="ss-badge" title="Is workout me ${n} superset">${L('Superset', 'Superset')}</span>` : '';
const ssCls = inf => inf ? ` ss-card${inf.first ? '' : ' ss-nt'}${inf.last ? '' : ' ss-nb'}" style="--ss:${inf.col}` : '';
/* tap the chip: join another exercise as a superset, or leave the superset */
function ssMenu(items, i, done) {
  const it = items[i], inf = ssInfo(items), name = exById(it.ex).name;
  if (it.g) {
    const mates = items.filter((x, k) => k !== i && x.g === it.g).map(x => exById(x.ex).name);
    modal(`<p class="h">${inf[i].label}</p><p class="small mute">${esc(name)} ke saath: ${esc(mates.join(', '))}</p>
      <button class="btn alt wide" data-a="add" type="button" style="margin-top:10px">+ Is superset me aur exercise jodo</button>
      <button class="btn red wide" data-a="out" type="button" style="margin-top:8px">${esc(name)} ko superset se hatao</button>`, (e, close) => { const a = e.target.closest('[data-a]'); if (!a) return;
        if (a.dataset.a === 'out') { let end = i; while (items[end + 1] && items[end + 1].g === it.g) end++; delete it.g; items.splice(end, 0, items.splice(i, 1)[0]); normGroups(items); close(); done(); }
        if (a.dataset.a === 'add') { close(); pickMate(); } });
    return;
  }
  pickMate();
  function pickMate() {
    const others = items.map((x, k) => ({ x, k })).filter(o => o.k !== i && !(it.g && o.x.g === it.g));
    if (!others.length) return toast('Superset ke liye is workout me kam se kam 2 exercise chahiye');
    modal(`<p class="h">Kiske saath superset?</p><p class="small mute" style="margin-top:-4px">${esc(name)} ke baad bina rest ke ye exercise hogi.</p>
      <div class="ss-pick">${others.map(o => { const e = exById(o.x.ex); return `<button class="card ss-opt" data-k="${o.k}" type="button">${thumb(e, 'sm')}<span class="sp"><b>${esc(e.name)}</b>${inf[o.k] ? `<br><span class="small" style="color:${inf[o.k].col}">${inf[o.k].label}</span>` : ''}</span></button>`; }).join('')}</div>`,
      (e, close) => { const b = e.target.closest('[data-k]'); if (!b) return; const k = +b.dataset.k, mate = items[k];
        const g = it.g || mate.g || 'g' + uid(), old = mate.g;
        if (old && old !== g) items.forEach(x => { if (x.g === old) x.g = g; });
        it.g = g; mate.g = g;
        /* pull every member next to the first one, keeping their order */
        const first = items.findIndex(x => x.g === g), mem = items.filter(x => x.g === g), rest = items.filter(x => x.g !== g);
        rest.splice(Math.min(first, rest.length), 0, ...mem); items.splice(0, items.length, ...rest);
        /* same number of sets in every exercise of the superset */
        const grp = items.filter(x => x.g === g);
        if (grp.every(x => typeof x.sets === 'number')) { const n = Math.max(...grp.map(x => x.sets)); grp.forEach(x => { x.sets = n; }); }
        else if (grp.every(x => Array.isArray(x.sets))) { const n = Math.max(...grp.map(x => x.sets.length)); grp.forEach(x => { while (x.sets.length < n) x.sets.push({ w: null, r: null, done: false }); }); }
        normGroups(items); close(); done(); toast('Superset ban gaya ⛓'); });
  }
}

const exById = id => LIB.find(e => e.id === id) || S.custom.find(e => e.id === id) || { id, name: 'Unknown exercise', muscle: '', equip: '' };
const allEx = () => [...LIB, ...S.custom];
/* a hidden repeat → the exercise that stays */
const exStay = e => e && e.to && LIB.find(x => x.id === e.to) || e;
/* ---------- forgiving exercise search: "tbar" finds T-Bar, "pullup" finds Pull-up, "db" = dumbbell, small typos ok ---------- */
const SYN = { db: 'dumbbell', dumbell: 'dumbbell', dumbel: 'dumbbell', bb: 'barbell', ez: 'ez bar', kb: 'kettlebell', ohp: 'overhead press', rdl: 'romanian deadlift', sldl: 'stiff leg deadlift',
  bi: 'bicep', bis: 'bicep', biceps: 'bicep', tri: 'tricep', tris: 'tricep', triceps: 'tricep', lats: 'lat', delts: 'shoulder', delt: 'shoulder', abs: 'core', ab: 'core', quads: 'legs', quad: 'legs',
  hams: 'hamstring', hamstrings: 'hamstring', glutes: 'glute', calves: 'calf', traps: 'shrug', pecs: 'chest', pec: 'chest', bench: 'bench', smith: 'smith', hyper: 'hyperextension',
  pushup: 'push up', pullup: 'pull up', chinup: 'chin up', situp: 'sit up', stepup: 'step up', pulldown: 'pulldown', pushdown: 'pushdown', skullcrusher: 'skull crusher', dl: 'deadlift', ghr: 'glute ham raise' };
const squash = t => String(t).toLowerCase().replace(/[^a-z0-9]+/g, '');
function lev1(a, b) { /* true when a and b differ by at most one edit */
  if (Math.abs(a.length - b.length) > 1) return false; let i = 0, j = 0, d = 0;
  while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++d > 1) return false;
    if (a.length > b.length) i++; else if (a.length < b.length) j++; else { i++; j++; } }
  return d + (a.length - i) + (b.length - j) <= 1; }
const searchCache = new Map();
function exHay(e) { const k = e.id + '|' + e.name + '|' + partsOf(e).join(); let h = searchCache.get(k);
  if (!h) { const words = (e.name + ' ' + e.equip + ' ' + partsOf(e).join(' ') + ' ' + partsTxt(e)).toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
    const nw = e.name.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean), starts = []; let p = 0; for (const w of nw) { starts.push(p); p += w.length; }
    h = { name: squash(e.name), all: squash(e.name + ' ' + e.equip + ' ' + partsOf(e).join(' ')), words, starts: new Set(starts) }; searchCache.set(k, h); }
  return h; }
/* text found in the name, starting at the beginning of one of its words ("tbar" in "T-Bar Row", not in "squaT BARbell") */
function atWord(h, t) { if (!t) return false; for (let i = h.name.indexOf(t); i >= 0; i = h.name.indexOf(t, i + 1)) if (h.starts.has(i)) return true; return false; }
/* 0 = no match; higher = better (name start > whole query in name > every word found) */
function exScore(e, q) {
  const raw = String(q || '').toLowerCase().trim(); if (!raw) return 1;
  const h = exHay(e), full = squash(raw);
  if (h.name === full) return 120;
  if (h.name.startsWith(full)) return 100;
  if (atWord(h, full)) return 80;
  const short = full.length < 4 || SYN[raw];
  if (short && h.words.some(x => x.startsWith(full)) && !SYN[raw]) return 70;
  const ws = raw.split(/[^a-z0-9]+/).filter(Boolean).map(w => SYN[w] || w).join(' ').split(' ').filter(Boolean);
  let sc = 60;
  for (const w of ws) {
    const sw = squash(w), sing = sw.length > 3 && sw.endsWith('s') ? sw.slice(0, -1) : sw;
    const inName = atWord(h, sw) || atWord(h, sing);
    if (inName) continue;
    if (h.words.some(x => x.startsWith(sw) || x.startsWith(sing))) { sc -= 10; continue; }
    if (sw.length >= 4 && h.words.some(x => lev1(x, sw) || lev1(x, sing) || (sw.length >= 5 && x.length > sw.length && lev1(x.slice(0, sw.length), sw)))) { sc -= 20; continue; }
    return 0;
  }
  return Math.max(sc, 1);
}
/* ---------- admin catalog: name edits, new and removed exercises, set from the admin page (Firestore catalog/*) ---------- */
const CAT_KEY = 'arclog_cat';
const LIB_ORIG = new Map(LIB.map(e => [e.id, { ...e }]));
function applyCatalog(list) {
  if (!Array.isArray(list)) return;
  for (let i = LIB.length - 1; i >= 0; i--) if (LIB[i].admin) LIB.splice(i, 1);           /* drop admin-added ones, re-add below */
  for (const e of LIB) { const o = LIB_ORIG.get(e.id); if (o) { Object.keys(e).forEach(k => delete e[k]); Object.assign(e, o); } }
  for (const d of list) {
    if (!d || typeof d.name !== 'string') continue;
    if (d.base) { const e = LIB.find(x => x.id === d.base); if (!e) continue;
      if (d.status === 'deleted') { e.hidden = true; continue; }
      if (!e.imgName) e.imgName = e.name;
      Object.assign(e, { name: d.name.slice(0, 60), muscle: MUSCLES.includes(d.muscle) ? d.muscle : e.muscle, equip: d.equip || e.equip }); if (d.k) e.k = d.k; else delete e.k; if (Array.isArray(d.steps) && d.steps.length) e.steps = d.steps.slice(0, 10);
    } else if (d.status !== 'deleted') {
      LIB.push({ id: 'a_' + d.id, name: d.name.slice(0, 60), muscle: MUSCLES.includes(d.muscle) ? d.muscle : 'Full body', equip: d.equip || 'Other', ...(d.k ? { k: d.k } : {}), ...(d.img ? { imgName: d.img } : {}), ...(Array.isArray(d.steps) && d.steps.length ? { steps: d.steps.slice(0, 10) } : {}), admin: true });
    } else if (d.status === 'deleted') { /* an admin-added exercise that was removed again: keep it for old workouts only */
      LIB.push({ id: 'a_' + d.id, name: d.name.slice(0, 60), muscle: d.muscle || 'Full body', equip: d.equip || 'Other', ...(d.k ? { k: d.k } : {}), hidden: true, admin: true });
    }
  }
}
try { applyCatalog(JSON.parse(localStorage.getItem(CAT_KEY) || '[]')); } catch (e) { }
addEventListener('catalog', e => { try { localStorage.setItem(CAT_KEY, JSON.stringify(e.detail)); } catch (x) { } applyCatalog(e.detail); if (S) render(); });

/* last finished sets for an exercise */
function lastSets(exId, beforeTs = Infinity) {
  let best = null, bt = -Infinity;
  for (const w of S.workouts) { if (w.start >= beforeTs || w.start <= bt) continue;
    const it = w.items.find(x => x.ex === exId); if (it && it.sets.some(s => s.done)) { best = it.sets.filter(s => s.done); bt = w.start; } }
  return best;
}
function bests(exId, beforeTs = Infinity) {
  let w = 0, e = 0, v = 0;
  for (const wk of S.workouts) { if (wk.start >= beforeTs) continue; for (const it of wk.items) if (it.ex === exId) for (const s of it.sets) if (s.done) {
    w = Math.max(w, s.w || 0); e = Math.max(e, e1rm(s.w || 0, s.r || 0)); v = Math.max(v, (s.w || 0) * (s.r || 0)); } }
  return { w, e, v };
}
/* a run's records before a time: longest distance and fastest pace (a run of at least 1 km, or the planned distance for short repeats) */
function runBests(exId, beforeTs = Infinity) {
  let km = 0, pace = 0, long = null, fast = null;
  for (const wk of S.workouts) { if (wk.start >= beforeTs) continue; for (const it of wk.items) if (it.ex === exId) for (const s of it.sets) if (s.done) {
    if ((s.km || 0) > km || (long && s.km === km && runPace(s) < runPace(long))) { km = s.km || 0; long = { km: s.km, r: s.r, t: wk.start }; }
    const p = runPace(s); if (p && (!pace || p < pace)) { pace = p; fast = { km: s.km, r: s.r, t: wk.start }; } } }
  return { km, pace, long, fast };
}
/* a run set in full: distance · time · pace */
const runTxt = s => s ? `${kmTxt(s.km)} · ${fmtDur(s.r || 0)} · ${paceTxt(runPace(s))}` : '–';
const volOf = w => w.items.reduce((a, it) => a + it.sets.reduce((b, s) => b + (s.done ? (s.w || 0) * (s.r || 0) : 0), 0), 0);
const kmOf = w => w.items.reduce((a, it) => a + it.sets.reduce((b, s) => b + (s.done && s.km ? s.km : 0), 0), 0);
/* the third number on a finished workout: kg volume, or km for a run-only workout */
const bigStat = w => { const v = volOf(w), k = kmOf(w); return !v && k ? [+k.toFixed(2), L('Distance (km)', 'Distance (km)'), '🏃'] : [kg(v), 'Volume (kg)', '🏋️']; };
const setsOf = w => w.items.reduce((a, it) => a + it.sets.filter(s => s.done).length, 0);

/* v144: one set of line icons for the whole app (instead of emoji) */
const UIC = Object.fromEntries(Object.entries({
  lift: '<path d="M6.5 7v10M17.5 7v10M3 9.5v5M21 9.5v5M6.5 12h11"/>', diet: '<path d="M12 8c-2.2-2.2-7-1.6-7 3.6C5 16.5 8.3 21 10.2 21c.8 0 1-.5 1.8-.5s1 .5 1.8.5c1.9 0 5.2-4.5 5.2-9.4C19 6.4 14.2 5.8 12 8z"/><path d="M12 8c0-2.500 1-4 3-5"/>',
  prog: '<path d="M4 19h16M6 15l4-4 3 3 5.5-6.5M14.5 7.5h4v4"/>', rep: '<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4M10 12h5M10 16h5"/>', chat: '<path d="M4 5h16v11H10l-4.5 4v-4H4z"/>',
  list: '<rect x="5" y="4" width="14" height="17" rx="3"/><path d="M9 4V2.8h6V4M9 11l1.5 1.5L13.5 9.500M9 17h6"/>', head: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="13" width="4" height="7" rx="1.8"/><rect x="17" y="13" width="4" height="7" rx="1.8"/>',
  route: '<circle cx="6" cy="18" r="2.500"/><circle cx="18" cy="6" r="2.500"/><path d="M8.5 18H15a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h6"/>', bolt: '<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>', clock: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7.5V12l3 2"/>',
  cal: '<rect x="4" y="5" width="16" height="16" rx="3"/><path d="M8 3v4M16 3v4M4 10h16"/>', scale: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8 10a5.5 5.5 0 0 1 8 0M12 12l1.5-3"/>',
  auto: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>', moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  mobile: '<rect x="6.500" y="2.500" width="11" height="19" rx="2.600"/><path d="M10.500 18.500h3"/>', down: '<path d="M12 4v11M7 10.500l5 5 5-5M5 20h14"/>', up: '<path d="M12 16V5M7 9.500l5-5 5 5M5 20h14"/>',
  goal: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.500"/><circle cx="12" cy="12" r=".6"/>', cup: '<path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3M12 14v4M8.5 21h7M10 18h4v3h-4z"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M4 7l8 6 8-6"/>', phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>'
}).map(([k, v]) => [k, `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${v}</svg>`]));
const FLAME = '<svg viewBox="0 0 48 48" aria-hidden="true"><defs><linearGradient id="flA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffcf4d"/><stop offset=".55" stop-color="#ff8a2a"/><stop offset="1" stop-color="#f2492d"/></linearGradient></defs><path fill="url(#flA)" d="M25 3c2 7-1 10-5 14-4 4.2-9 8.5-9 15.5C11 40 17 45 24 45s13-5 13-12.5c0-5-2.5-9-5-12-.5 3-1.8 5-4 6 1-8-.5-17-3-23.5z"/><path fill="#ffe9a8" d="M24.5 26c.5 4-6 5.5-6 11 0 3.5 2.6 5.5 5.5 5.5s5.5-2 5.5-5.3c0-4.7-3.5-6.7-5-11.2z"/></svg>';

/* ---------- UI shell ---------- */
let tab = 'workout', sub = null;
const view = $('view');
/* message strip above the bottom bar: red = problem, green = done, blue = info */
function toastKind(m) {
  if (/✓|ho gaya|ho gayi|jud gaya|ban gaya|hata di|hata diye|bhej diya|copy|restore ho|save ho|mita diya|badhiya/i.test(m)) return 'ok';
  if (/daalo|likho|nahi|pehle|beech|kam se kam|zyada|galat|sahi nahi|chahiye|kaam nahi|error|fail|bhari|badi hai|^enter |between|at least|too (big|long|many)|not valid|can't|cannot|missing/i.test(m)) return 'bad';
  return 'info';
}
function toast(msg, kind) { document.querySelectorAll('.toast').forEach(t => t.remove());
  const d = document.createElement('div'), k = kind || toastKind(msg); d.className = 'toast t-' + k; d.setAttribute('role', k === 'bad' ? 'alert' : 'status');
  d.innerHTML = `<span class="t-ic" aria-hidden="true">${k === 'ok' ? '✓' : k === 'bad' ? '!' : 'i'}</span><span>${esc(k === 'ok' ? String(msg).replace(/\s*✓\s*$/, '') : msg)}</span>`;
  const sheet = [...document.querySelectorAll('.modal .sheet')].pop(), dock = [...document.querySelectorAll('.add-fab, #rest, .rv-dock, .start-row')].filter(x => x.getClientRects().length && getComputedStyle(x).display !== 'none').sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)[0];
  if (sheet) { d.style.bottom = 'auto'; d.style.top = 'calc(12px + env(safe-area-inset-top))'; }
  else if (dock) { const r = dock.getBoundingClientRect(); if (r.top < innerHeight && r.bottom > innerHeight * .55) d.style.bottom = Math.round(innerHeight - r.top + 18) + 'px'; }
  document.body.appendChild(d); requestAnimationFrame(() => d.classList.add('in'));
  setTimeout(() => { d.classList.remove('in'); setTimeout(() => d.remove(), 250); }, k === 'bad' ? 3200 : 2600); }
/* Phone back button: every inner page sits on top of the Workout page in browser history,
   so back returns to Workout (or closes an open sheet) instead of leaving the app. */
const ROOT = { t: 'workout', s: null, d: 0 };
let modalBackT = null, ignorePop = 0, ignoreT = null;
/* v147: HS = the history entry the app is on (popstate only tells the entry we land on, this tells the one we left) */
let HS = history.state, backAs = null;
for (const k of ['pushState', 'replaceState']) { const f = history[k].bind(history); history[k] = (s, ...r) => { f(s, ...r); HS = s; }; }
/* as = what the entry we land on should say (it can belong to another page) */
function histBack(n, as = null) { backAs = as; ignorePop++; clearTimeout(ignoreT); ignoreT = setTimeout(() => { ignorePop = 0; }, 2500); history.go(-n); }
/* Workout page → a History workout, with back landing on the History list.
   Browsers skip a history entry that was added without a fresh tap, so only ONE entry may be pushed per tap:
   the Workout page's guard entry becomes the History list, and the workout is pushed on top of it. */
function openFromHome(id) {
  const st = history.state || ROOT;
  if (!st.g || st.m || st.d > 0) { go('history'); go('history', id); return; }
  keepPos(); keepSel(); TABSUB.workout = null;
  try { history.replaceState({ t: 'history', s: null, d: 1 }, ''); history.pushState({ t: 'history', s: id, d: 2 }, ''); } catch (e) { }
  tab = 'history'; sub = id; render(); scrollTo(0, 0);
}
/* an extra history entry always sits on top of the Workout page, so the phone's back button never closes the app */
function guard() { try { const st = history.state || ROOT; if (!st.g && !st.m && !(st.d > 0)) history.pushState({ ...ROOT, g: 1 }, ''); } catch (e) { } }
/* browsers may skip history entries that were added without a tap (on load, or right after back),
   so every tap on the Workout page leaves one fresh guard entry in place.
   A sheet that opened by itself (shared-workout link, after login) got its entry without a tap too:
   the first tap inside it makes that entry again, so the phone's back button closes the sheet instead of the app. */
addEventListener('click', ev => { try { const st = history.state || ROOT; if (ev.target.closest && ev.target.closest('[data-a=lastW]')) return;   /* openFromHome makes its own entries */
  const um = histModals().filter(x => x.dataset.unsafe);
  if (um.length && st.m) { um.forEach(x => delete x.dataset.unsafe); history.replaceState({ ...st, m: st.m - 1 }, ''); history.pushState(st, ''); return; }
  if (st.g !== 'u' && !st.m && !(st.d > 0)) history.pushState({ ...ROOT, g: 'u' }, ''); } catch (e) { } }, { capture: true });   /* on click (not pointerdown): only then does the browser count it as a tap */
/* scroll place per page: back returns to where you were, a tab opens where you left it, a new inner page starts at the top */
const SCROLL = {};
try { history.scrollRestoration = 'manual'; } catch (e) { }
const pageKey = () => tab + '|' + (sub || '');
const keepPos = () => { SCROLL[pageKey()] = scrollY; };
const restorePos = () => { const y = SCROLL[pageKey()] || 0; scrollTo(0, y); requestAnimationFrame(() => scrollTo(0, y)); setTimeout(() => { if (Math.abs(scrollY - y) > 4) scrollTo(0, y); }, 120); };
function go(t, s = null, back = false) {
  const same = t === tab && s === sub; keepPos(); if (!same) document.querySelectorAll('.toast.t-bad').forEach(x => x.remove());
  keepSel(); tab = t; sub = s; render(); if ((s && !back) || same) { delete SCROLL[pageKey()]; scrollTo(0, 0); } else restorePos(); setTimeout(guard, 0);
  clearTimeout(modalBackT);
  const st = history.state || ROOT, m = st.m || 0, d = st.d || 0;
  const want = { t, s, d: 0 };
  if (t === 'workout' && !s) { if (d + m > 0) histBack(d + m); else history.replaceState(st.g ? { ...ROOT, g: 1 } : ROOT, ''); return; }
  if (!s && st.t === t && st.s && d > 0) { const main = { ...want, d: 1 }; if (d === 1 && !m) history.replaceState(main, ''); else histBack(d - 1 + m, main); return; }
  /* v147: a page of another tab (Profile, a PT form, a workout from the coach page) opens ON TOP of the page you are on: o = "over", back returns there.
     Only the bottom bar (back = true) puts the tab's own main page under it. An editor that was just left is not kept under it. */
  const over = t !== 'workout' && s && st.t !== t && !back ? { o: 1 } : {};
  if (m) { history.replaceState({ ...want, ...over, d: Math.max(d, 1) }, ''); return; }
  if (over.o) { if (st.s === 'routine' || String(st.s).startsWith('e:')) history.replaceState({ ...want, ...over, d: Math.max(d, 1) }, ''); else history.pushState({ ...want, ...over, d: d + 1 }, ''); return; }
  if (t !== 'workout' && s && st.t !== t) {
    if (st.g || d >= 1) { history.replaceState({ t, s: null, d: Math.max(1, d) }, ''); history.pushState({ ...want, d: Math.max(1, d) + 1 }, ''); }
    else history.pushState({ ...want, d: 1 }, '');
    return;
  }
  if (s && st.t === t && st.s !== s) { history.pushState({ ...want, d: d + 1 }, ''); return; }
  if (d === 0) history.pushState({ ...want, d: 1 }, ''); else history.replaceState({ ...want, d }, '');
}
addEventListener('popstate', e => {
  const left = HS; HS = e.state;
  if (ignorePop > 0) { ignorePop--; if (backAs && !ignorePop) { history.replaceState(backAs, ''); backAs = null; } return; }
  if (TOUR) tourEnd();
  document.querySelectorAll('.toast.t-bad').forEach(x => x.remove());
  const open = document.querySelectorAll('.modal');
  if (open.length) { const top = open[open.length - 1];
    /* a sheet that asks before closing (picker with picks not added yet): step forward to its entry again and ask */
    if (top._ask && top._ask() && !top.classList.contains('nohist')) { ignorePop++; clearTimeout(ignoreT); ignoreT = setTimeout(() => { ignorePop = 0; }, 2500); try { history.go(1); } catch (x) { } top._guard(() => top._close(true)); return; }
    if (top._beforeRemove) try { top._beforeRemove(); } catch (x) { console.error(x); }
    top.remove();
    /* the leave-warning has no history entry of its own: back only hides it and steps forward again to the editor */
    if (top.classList.contains('nohist')) { ignorePop++; clearTimeout(ignoreT); ignoreT = setTimeout(() => { ignorePop = 0; }, 2500); try { history.go(1); } catch (x) { } return; }
    /* every sheet has its own history entry (state.m = how many are open), so back closes them one by one */
    const want = (e.state && e.state.m) || 0; let rest = histModals(); while (rest.length > want) { rest.pop().remove(); rest = histModals(); }
    return; }
  if (!USER && window.authBack && window.authBack()) { guard(); return; }   /* v143: login page: email form → the two buttons */
  if (tab === 'history' && String(sub).startsWith('e:') && (e.state || ROOT).s !== sub && hDirty()) {
    ignorePop++; clearTimeout(ignoreT); ignoreT = setTimeout(() => { ignorePop = 0; }, 2500); try { history.go(1); } catch (x) { }
    askLeaveH(() => history.back(), true); return; }
  if (tab === 'history' && String(sub).startsWith('e:') && (e.state || ROOT).s !== sub) hDraft = null;
  /* PT form / check-in: back only keeps a draft on the phone, it never sends */
  if (tab === 'pt' && PTSUB(sub) && (e.state || ROOT).s !== sub && PTD && PTD.kind === sub) ptLeave();
  if (tab === 'workout' && sub === 'routine' && (e.state || ROOT).s !== 'routine' && editDirty() && !dropEmptyOk()) {
    /* step forward again to the editor's own entry (made by a tap, so the phone's back button respects it) and ask there */
    ignorePop++; clearTimeout(ignoreT); ignoreT = setTimeout(() => { ignorePop = 0; }, 2500); try { history.go(1); } catch (x) { }
    askLeave(() => history.back(), true); return; }
  const stayEd = (e.state || ROOT).s === 'routine';
  if (tab === 'workout' && sub === 'routine' && !stayEd && dropEmpty()) { editSnap = null; keepSnap(); history.replaceState(ROOT, ''); tab = 'workout'; sub = null; render(); window.scrollTo(0, 0); guard(); return; }
  if (tab === 'workout' && sub === 'routine' && !stayEd && !nameOk()) { history.pushState({ t: 'workout', s: 'routine', d: 1 }, ''); return; }
  if (sub === 'routine' && !stayEd) { editSnap = null; keepSnap(); }
  const fromRun = tab === 'workout' && !sub && S && S.active && !LOCKED();
  /* v143: go() can leave another tab's entry under this one (Profile → History tab). Back from a tab goes to the Workout home, never to that other tab */
  let st = e.state || ROOT; if (!(left && left.o) && st.t && st.t !== 'workout' && st.t !== tab && st.d > 0) { histBack(st.d + (st.m || 0)); st = ROOT; }
  keepPos(); tab = st.t || 'workout'; sub = st.s || null; if (!sub) TABSUB[tab] = null; render(); restorePos(); guard();
  /* back on a running workout never leaves it: a sheet says how to end it */
  if (fromRun && tab === 'workout' && !sub && S.active) setTimeout(exitAsk, 0);
});
/* ---------- running workout: the phone's back button ----------
   Android's back first goes to a CloseWatcher (Chrome 120+), so while a workout runs one sits on the page:
   back opens the "how to end the workout" sheet instead of closing the app. With a sheet open the watcher is off,
   so back closes the sheet as usual. Older browsers use the history guard above. */
let CW = null;
function cwSync() {
  const want = !!(S && S.active && tab === 'workout' && !sub && USER && !LOCKED() && !TOUR && !document.querySelector('.modal'));
  if (want && !CW && typeof CloseWatcher === 'function') { try { const w = new CloseWatcher(); w.onclose = () => { if (CW === w) CW = null; exitAsk(); }; CW = w; } catch (x) { CW = null; } }
  if (!want && CW) { const w = CW; CW = null; w.onclose = null; try { w.destroy(); } catch (x) { } }
}
new MutationObserver(() => cwSync()).observe(document.body, { childList: true });
function exitAsk() {
  if (!S || !S.active || tab !== 'workout' || sub || document.querySelector('.modal.exit-ask')) return;
  const { m } = modal(`<div class="xa"><span class="xa-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 8v8M18 8v8M3 10v4M21 10v4M6 12h12"/></svg></span>
    <p class="xa-t">${L('Workout abhi chal raha hai', 'Your workout is still running')}</p>
    <p class="xa-d">${L('Back dabane se workout band nahi hota. Workout ke sabse neeche ye 2 button hain:', 'Back does not end a workout. At the bottom of the workout there are 2 buttons:')}</p>
    <div class="xa-ways"><div class="xa-w bad"><b>✕ Cancel</b><span>${L('Workout hat jayega, kuch save nahi hoga', 'The workout is removed, nothing is saved')}</span></div>
      <div class="xa-w ok"><b>✓ Finish</b><span>${L('Jo sets ✓ kiye, woh History me save honge', 'Sets you ticked ✓ are saved to History')}</span></div></div>
    <p class="xa-note">${L('App band kar doge to bhi workout yahin ruka rahega. Wapas aakar wahin se continue karo.', 'If you close the app, the workout waits here. Come back and carry on.')}</p>
    <button class="btn wide" data-a="stay" type="button">${L('Workout jaari rakho', 'Keep going')}</button></div>`,
    (e, close) => { if (e.target.closest('[data-a=stay]')) close(); });
  m.classList.add('exit-ask');
  /* back while this sheet is up closes only the sheet: it has its own CloseWatcher (Android back goes there first) */
  if (typeof CloseWatcher === 'function') { try { const w = new CloseWatcher(); w.onclose = () => { if (m._close) m._close(true); };
    const mo = new MutationObserver(() => { if (!m.isConnected) { mo.disconnect(); w.onclose = null; try { w.destroy(); } catch (x) { } } }); mo.observe(document.body, { childList: true }); } catch (x) { } }
}

/* ---------- app tour ----------
   Shown once to a new user (no workouts yet) after the first login, and any time from More → "App ka tour".
   Each step lights up one thing on the real screen (or shows a small picture for the running workout),
   with Aage / Peeche and Skip. Back or Escape ends it. */
let TOUR = null;
const tourMock = () => `<div class="tm"><div class="tm-h"><span class="tm-th"></span><b>Bench Press</b><span class="tm-k" aria-hidden="true">⋮</span></div>
  <div class="is-row tm-row" style="grid-template-columns:.7fr 1fr 1fr 1fr .7fr">${[['Set', '1'], [L('Pichhla', 'Previous'), '60×8'], ['kg', '62.5'], ['Reps', '8'], ['✓', IS_TICK]].map(([h, v], i) => `<span class="is-c${i === 4 ? ' on' : ''}"><small>${h}</small><b class="${i === 4 ? 'is-ck' : ''}">${v}</b></span>`).join('')}</div></div>`;
const howMock = () => `<div class="tm tm-how"><span class="tm-th big"></span><span class="sp"><b class="tm-link">Lat Pulldown</b><small>Back · Cable</small></span><span class="tm-tap" aria-hidden="true">${TIP_IC.tap}</span></div>`;
function tourSteps() {
  const pts = a => `<ul class="is-pts">${a.map(x => `<li><i aria-hidden="true">${IS_TICK}</i><span>${x}</span></li>`).join('')}</ul>`;
  return [
    { ic: '👋', t: L('Arc Log me swagat hai!', 'Welcome to Arc Log!'), d: L('1 minute ka chhota tour: har screen aur uski kaam ki cheezein. Kabhi bhi <b>Skip</b> kar sakte ho.', 'A one-minute tour of every screen and what it does. You can <b>Skip</b> any time.') },
    { tab: 'workout', sel: '.h2-ring', t: L('Hafte ka goal', 'Weekly goal'), d: L('Is hafte kitne din workout hua. Ring dabakar apna goal badlo.', 'How many days you trained this week. Tap the ring to change your goal.') },
    { tab: 'workout', sel: '.start-empty', t: L('Abhi shuru karo', 'Start now'), d: L('Bina plan ke workout shuru karo aur exercises jodte jao.', 'Start a workout without a plan and add exercises as you go.') },
    { tab: 'workout', sel: '.start-new', t: L('Plan banao', 'Create a plan'), d: L('Apna workout plan banao aur save karo. Agli baar ek tap me shuru.', 'Make and save your own workout plan. Next time it starts in one tap.') },
    { tab: 'workout', sel: '#rcList .rcard', t: L('Mere workouts', 'My workouts'), d: pts([L('<b>Shuru karo</b>: workout start', '<b>Start</b>: begins the workout'), L('Share button: doston ko bhejo', 'Share button: send it to friends'), L('<b>Left swipe</b>: delete', '<b>Swipe left</b>: delete')]) },
    { demo: tourMock(), t: L('Workout ke dauraan', 'During a workout'), d: pts([L('Har set me <b>kg</b> aur <b>reps</b> bharo', 'Fill in <b>kg</b> and <b>reps</b> for each set'), L('Set poora hote hi <b>✓</b> dabao: rest timer chalu', 'Tap <b>✓</b> when the set is done: rest timer starts'), L('Column ka naam dabao: uska matlab', 'Tap a column name: what it means'), L('<b>⋮</b>: note, order aur superset', '<b>⋮</b>: note, order and superset'), L('Aakhir me <b>Finish</b>: History me save', '<b>Finish</b> at the end: saved to History')]) },
    { demo: howMock(), t: L('Exercise kaise karein', 'How to do an exercise'), d: L('Kisi bhi exercise ki <b>photo ya naam</b> dabao: badi photo, step-by-step tareeka aur aapka record.', 'Tap any exercise\'s <b>photo or name</b>: a big picture, the steps, and your own record.') },
    { tab: 'history', sel: '#tabs [data-tab=history]', t: 'History', d: L('Har kiya hua workout, date ke hisaab se. Kholo, edit karo, share karo ya usse plan banao.', 'Every workout you did, by date. Open, edit, share it, or save it as a plan.') },
    { tab: 'pt', sel: '#tabs [data-tab=pt]', t: L('PT (Personal Training)', 'PT (Personal Training)'), d: L('Abhinav ke saath training: assessment form, har Sunday check-in, aur unki reports.', 'Training with Abhinav: the assessment form, a check-in every Sunday, and his reports.') },
    { tab: 'progress', sel: '#tabs [data-tab=progress]', t: 'Progress', d: L('Hafte ka muscle map, har exercise ka graph, PR, Est. 1RM aur weekly streak. <b>i</b> dabakar matlab samjho.', 'The weekly muscle map, a graph for each exercise, PR, Est. 1RM and your weekly streak. Tap <b>i</b> to see what each means.') },
    { tab: 'more', sel: '#tabs [data-tab=more]', t: 'More', d: L('Bhasha, rest timer, workouts share, backup aur delete kiye hue workouts.', 'Language, rest timer, sharing, backup and deleted workouts.') },
    { tab: 'more', sel: '#profBtn', t: L('Aapki profile', 'Your profile'), d: L('Naam, age, mobile number aur account yahan.', 'Your name, age, mobile number and account are here.') },
    { tab: 'more', sel: '.more-tour', t: L('Tour dobara', 'Tour again'), d: L('Ye tour kabhi bhi yahan se dobara dekh sakte ho.', 'You can watch this tour again from here any time.') },
    { ic: '💪', t: L('Sab set hai!', 'All set!'), d: L('Ab apna pehla workout shuru karo. Har set ke baad ✓ lagana mat bhoolna.', 'Now start your first workout. Don\'t forget to tick ✓ after every set.'), last: 1 }
  ];
}
/* v102: the PT tour (once when a PT client first opens the PT tab, again from the PT page or More) */
function ptTourSteps() {
  const pts = a => `<ul class="is-pts">${a.map(x => `<li><i aria-hidden="true">${IS_TICK}</i><span>${x}</span></li>`).join('')}</ul>`;
  const ok = ptSubmitted();
  const intro = { ic: '🏋️', t: L('Aapka PT section', 'Your PT section'), d: L('Abhinav ke saath aapki personal training yahan chalti hai. 1 minute me dekh lo kya kahan hai. Kabhi bhi <b>Skip</b> kar sakte ho.', 'Your personal training with Abhinav lives here. See what is where in one minute. You can <b>Skip</b> any time.') };
  const done = { ic: '💪', t: L('Chalo shuru karein!', "Let's start!"), d: L('Ye tour dobara dekhna ho to PT page ke sabse neeche ya <b>More</b> me "PT tour" dabao.', 'To watch this tour again, tap "PT tour" at the bottom of the PT page or in <b>More</b>.'), last: 1 };
  if (!ok) return [intro,
    { tab: 'pt', sel: '.pt-cta', t: L('Pehla kaam: assessment form', 'First: the assessment form'), d: L('Goal, level, schedule, injury aur diet. 5 minute. Isi se Abhinav aapka pehla plan banayenge. Adhoora chhodoge to draft phone pe save rahega.', 'Goal, level, schedule, injuries and diet. 5 minutes. Abhinav makes your first plan from it. Leave it half-done and the draft stays on your phone.') },
    { tab: 'pt', sel: '.coach-card', t: L('Aapke coach', 'Your coach'), d: L('Abhinav ka message, workouts par unke notes, plan kab tak hai, aur WhatsApp button.', "Abhinav's message, his notes on your workouts, your plan end date and a WhatsApp button.") },
    { ic: '🗂', t: L('Form ke baad', 'After the form'), d: pts([L('<b>Workout</b> aur <b>Diet</b>: do bade button, seedha aaj ka plan', '<b>Workout</b> and <b>Diet</b>: two big buttons, straight to today\'s plan'), L('<b>Aapke kaam</b>: check-in, diet form, measurements', '<b>Your to-do</b>: check-in, diet form, measurements'), L('<b>Progress · Reports · Coach</b>: chhote button', '<b>Progress · Reports · Coach</b>: small buttons')]) },
    done];
  return [intro,
    { pts: 'today', sel: '.ptt-big', t: L('Workout aur Diet', 'Workout and Diet'), d: pts([L('<b>Workout</b>: aaj ka plan, <b>Shuru karo</b> dabao aur targets ke saath workout khulega', '<b>Workout</b>: today\'s plan; tap <b>Start</b> and the workout opens with its targets'), L('<b>Diet</b>: aaj ke meals, kha lo to <b>✓</b> lagao', '<b>Diet</b>: today\'s meals, tick <b>✓</b> when eaten'), L('Button par hi likha hota hai aaj kya baaki hai', 'Each button says what is left for today')]) },
    { pts: 'today', sel: '.pt-todo, .pt-ci', t: L('Aapke kaam', 'Your to-do'), d: pts([L('Sunday check-in, diet form, mahine ke measurements', 'Sunday check-in, diet form, monthly measurements'), L('Adhoora form <b>Draft</b> ke saath save rehta hai', 'A half-filled form stays saved as a <b>Draft</b>'), L('Sirf "Bhejo" dabane par Abhinav ko jata hai', 'It reaches Abhinav only when you tap Send')]) },
    { pts: 'today', sel: '.ptt-row', t: L('Progress · Reports · Coach', 'Progress · Reports · Coach'), d: pts([L('<b>Progress</b>: measurements, report card, milestones', '<b>Progress</b>: measurements, report card, milestones'), L('<b>Reports</b>: Abhinav ki reports, check-ins aur aapke forms', '<b>Reports</b>: Abhinav\'s reports, check-ins and your forms'), L('<b>Coach</b>: Abhinav ke notes aur WhatsApp. Peeli bindi = kuch naya', '<b>Coach</b>: Abhinav\'s notes and WhatsApp. A yellow dot = something new')]) },
    { ic: '📅', t: L('Har Sunday check-in', 'Every Sunday: check-in'), d: L('Weight, energy, hafta kaisa raha, dard. 2 minute. Isi se Abhinav agle hafte ka plan banate hain.', 'Weight, energy, how the week went, any pain. 2 minutes. Abhinav makes next week\'s plan from it.') },
    done];
}
function ptTourAuto(n = 0) {
  try { if (localStorage.getItem('arclog_notour')) return; } catch (e) { }
  if (!S || !USER || TOUR || LOCKED() || RO() || !isPT() || !PT || S.settings.ptTourSeen) return;
  if (document.querySelector('.modal') || tab !== 'pt' || sub) { if (n < 40 && tab === 'pt' && !sub) setTimeout(() => ptTourAuto(n + 1), 1200); return; }
  tourStart('pt');
}
function tourStart(kind) {
  if (TOUR || !S || LOCKED()) return;
  if (document.querySelector('.modal .wel') && USER) try { localStorage.removeItem('arclog_welseen_' + USER.uid); } catch (e) { } /* welcome closed by the tour: show it again after */
  document.querySelectorAll('.modal').forEach(x => x.remove());
  const pt = kind === 'pt'; TOUR = { i: 0, steps: pt ? ptTourSteps() : tourSteps(), kind: pt ? 'pt' : 'app' }; S.settings[pt ? 'ptTourSeen' : 'tourSeen'] = Date.now(); save();
  const o = document.createElement('div'); o.id = 'tour'; o.className = 'tour'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-labelledby', 'tourT');
  o.innerHTML = '<div class="tour-hole" aria-hidden="true"></div><div class="tour-card" data-noi18n></div>';
  document.body.appendChild(o); document.body.classList.add('touring'); cwSync();
  o.addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (!b) return; const a = b.dataset.t;
    if (a === 'skip' || a === 'done') return tourEnd(true);
    if (a === 'next') return tourGo(TOUR.i + 1);
    if (a === 'prev') return tourGo(TOUR.i - 1); });
  o.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); tourEnd(true); } });
  addEventListener('resize', tourPlace);
  tourGo(0);
}
function tourGo(i) {
  if (!TOUR) return; const st = TOUR.steps[i]; if (!st) return tourEnd(true); TOUR.i = i;
  if (st.pts) { if (tab !== 'pt' || sub) { keepPos(); tab = 'pt'; sub = null; } render(); scrollTo(0, 0); }
  else if (st.tab && (tab !== st.tab || sub)) { keepPos(); tab = st.tab; sub = null; render(); scrollTo(0, 0); }
  const home = TOUR.kind === 'pt' ? 'pt' : 'workout';
  if (!st.tab && !st.pts && i === 0 && (tab !== home || sub)) { tab = home; sub = null; render(); scrollTo(0, 0); }
  const o = $('tour'), n = TOUR.steps.length, el = st.sel && document.querySelector(st.sel);
  o.querySelector('.tour-card').innerHTML = `<div class="tour-top"><span class="tour-n">${i + 1} / ${n}</span>${st.last ? '' : `<button class="tour-skip" data-t="skip" type="button">Skip</button>`}</div>
    ${st.ic ? `<span class="tour-ic" aria-hidden="true">${st.ic}</span>` : ''}<p class="tour-t" id="tourT">${st.t}</p>${st.demo || ''}<div class="tour-d">${st.d}</div>
    <div class="tour-dots" aria-hidden="true">${TOUR.steps.map((_, k) => `<i class="${k === i ? 'on' : k < i ? 'was' : ''}"></i>`).join('')}</div>
    <div class="tour-acts">${i > 0 && !st.last ? `<button class="btn alt" data-t="prev" type="button">${L('Peeche', 'Back')}</button>` : ''}<button class="btn" data-t="${st.last ? 'done' : 'next'}" type="button">${st.last ? L('Shuru karte hain', "Let's go") : i === 0 ? L('Tour shuru karo', 'Start the tour') : L('Aage', 'Next')}</button></div>`;
  o.classList.toggle('center', !el); TOUR.el = el || null;
  if (el && !el.closest('#tabs') && el.id !== 'profBtn') el.scrollIntoView({ block: 'center' });
  tourPlace(); setTimeout(tourPlace, 60); setTimeout(tourPlace, 350);
  const nb = o.querySelector('[data-t=next],[data-t=done]'); if (nb) nb.focus({ preventScroll: true });
}
function tourPlace() {
  const o = $('tour'); if (!o || !TOUR) return; const el = TOUR.el, hole = o.querySelector('.tour-hole'), card = o.querySelector('.tour-card');
  if (!el || !el.isConnected) { o.classList.add('center'); card.style.top = card.style.bottom = ''; return; }
  const r = el.getBoundingClientRect(), pad = 6, H = innerHeight;
  Object.assign(hole.style, { left: r.left - pad + 'px', top: r.top - pad + 'px', width: r.width + pad * 2 + 'px', height: r.height + pad * 2 + 'px', borderRadius: getComputedStyle(el).borderRadius === '0px' ? '12px' : `calc(${getComputedStyle(el).borderRadius} + 4px)` });
  const below = H - r.bottom, above = r.top;
  if (below >= above) { card.style.top = Math.min(H - card.offsetHeight - 12, r.bottom + pad + 14) + 'px'; card.style.bottom = 'auto'; }
  else { card.style.top = 'auto'; card.style.bottom = Math.min(H - card.offsetHeight - 12, H - r.top + pad + 14) + 'px'; }
}
function tourEnd(home) {
  const o = $('tour'); if (o) o.remove(); document.body.classList.remove('touring'); removeEventListener('resize', tourPlace);
  const was = TOUR; TOUR = null;
  if (home && was && was.kind === 'pt') { if (tab !== 'pt' || sub) go('pt'); else { render(); scrollTo(0, 0); } }
  else if (home && was) { if (tab !== 'workout' || sub) go('workout'); else { render(); scrollTo(0, 0); } }
  cwSync();
  if (was && isPT()) { ptLoad(true); setTimeout(welcomeCheck, 900); } /* the coach may have sent the welcome during the tour */
}
/* first login of a new user: once, when nothing else is on screen */
function tourAuto(n = 0) {
  try { if (localStorage.getItem('arclog_notour')) return; } catch (e) { }
  if (!S || !USER || TOUR || LOCKED() || RO() || S.settings.tourSeen || S.workouts.length || (S.runs || []).length || S.active || ptFlag()) return;
  if (document.querySelector('.modal') || tab !== 'workout' || sub) { if (n < 40) setTimeout(() => tourAuto(n + 1), 1500); return; }
  tourStart();
}
try { const h = history.state; if (!h) history.replaceState(ROOT, ''); else { if (h.m) history.replaceState({ ...h, m: 0 }, ''); tab = h.t || 'workout'; sub = h.s || null; } } catch (e) { }
/* the exercise picture or its name opens the how-to page */
const onText = (el, e) => { if (!e.detail) return true;   /* keyboard */
  const r = document.createRange(); r.selectNodeContents(el); return [...r.getClientRects()].some(q => e.clientX >= q.left - 6 && e.clientX <= q.right + 6 && e.clientY >= q.top - 6 && e.clientY <= q.bottom + 6); };
$('view').addEventListener('click', e => { const t = e.target.closest('[data-thumb],[data-exn]'); if (t && t.dataset.exn && !onText(t, e)) return; if (t && !t.closest('.srow.ghost') && !t.closest('.swipe.open')) { e.stopPropagation(); e.preventDefault(); exInfo(exById(t.dataset.thumb || t.dataset.exn)); } }, true);
$('profBtn').addEventListener('click', () => { if (tab === 'workout' && sub === 'routine' && editDirty() && !dropEmptyOk()) return askLeave(() => go('more', 'profile'));
  if (tab === 'history' && String(sub).startsWith('e:') && hDirty()) return askLeaveH(() => go('more', 'profile'));
  if (ptDirty()) return askLeavePT(goProfile); goProfile(); });
/* v102: the profile opens on top of the page you were on, so back returns there (a PT form opens again with its draft) */
const goProfile = () => go('more', 'profile');
/* each tab keeps the page you were on: coming back by the bottom bar opens it again (tap the tab once more for its main page).
   Editors are not kept: leaving them already asks to save or drop. */
const TABSUB = {};
const keepableSub = (t, s) => !!s && !(t === 'more' && s === 'profile') && !(t === 'workout' && s === 'routine') && !(t === 'history' && String(s).startsWith('e:'));
function tabSubOk(t, s) {
  if (!S || !keepableSub(t, s)) return false;
  if (t === 'workout') return s === 'rview' && !S.active && S.routines.some(r => r.id === viewing);
  if (t === 'history') return S.workouts.some(w => w.id === s);
  /* v106: the PT tab comes back to the page or form you left (a form opens with its draft) */
  if (t === 'pt') return isPT() && !!PT && !RO() && (/^p-\w+$/.test(s) ? ptSubmitted() : PTSUB(s));
  return t === 'more';
}
$('tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return;
  if (tab === 'workout' && sub === 'routine' && editDirty() && !dropEmptyOk()) return askLeave(() => go(b.dataset.tab));
  if (tab === 'history' && String(sub).startsWith('e:') && hDirty()) return askLeaveH(() => go(b.dataset.tab));
  if (tab === 'pt' && PTSUB(sub) && PTD && b.dataset.tab !== tab) { TABSUB.pt = sub; return askLeavePT(() => { const t = b.dataset.tab, back = TABSUB[t]; if (back && tabSubOk(t, back)) go(t, back, true); else { TABSUB[t] = null; go(t); } }); }
  if (tab === 'history' && String(sub).startsWith('e:')) hDraft = null;
  if (tab === 'workout' && sub === 'routine') { dropEmpty(); editSnap = null; keepSnap(); }
  const t = b.dataset.tab, back = t !== tab && TABSUB[t];
  if (t !== tab) TABSUB[tab] = keepableSub(tab, sub) ? sub : null;
  if (back && tabSubOk(t, back)) return go(t, back, true);
  TABSUB[t] = null; go(t); });
setTimeout(guard, 0);

const histModals = () => [...document.querySelectorAll('.modal:not(.nohist)')];
const kbInset = () => { const vv = window.visualViewport; return vv ? Math.max(0, Math.round(innerHeight - vv.height - vv.offsetTop)) : 0; };
const kbField = () => { const a = document.activeElement; return a && a.matches && a.matches('input:not([type=checkbox]):not([type=radio]):not([type=file]), textarea, [contenteditable=true]') ? a : null; };
/* v145: the keyboard's Next key jumped over a question with buttons (energy 1-5, gender) to the next text box.
   If buttons come next the key is Done: the keyboard closes and that question comes into view. */
const KB_CTL = 'input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=file]), textarea, select, .pt-chips, .gpick, .chips';
const kbNext = a => { const root = a.closest('form, #ptF, .auth, .gate, .sheet, #view'); if (!root) return null; const l = [...root.querySelectorAll(KB_CTL)].filter(x => x === a || x.offsetParent); return l[l.indexOf(a) + 1] || null; };
document.addEventListener('focusin', e => { const a = e.target; if (!a.matches || !a.matches('input') || kbField() !== a) return; const n = kbNext(a);
  if (n && !n.matches('input, textarea, select')) a.enterKeyHint = 'done'; else if (a.enterKeyHint === 'done') a.enterKeyHint = ''; }, true);
document.addEventListener('keydown', e => { const a = e.target; if (e.key !== 'Enter' || e.isComposing || !a.matches || !a.matches('input') || a.enterKeyHint !== 'done') return; const n = kbNext(a); if (!n) return;
  e.preventDefault(); e.stopPropagation(); a.blur(); setTimeout(() => { try { n.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (x) { } }, 250); }, true);
function syncModalKb() {
  const ms = [...document.querySelectorAll('.modal:not(.full)')];
  if (!ms.length) return;
  const vv = window.visualViewport;
  const kb = kbInset();
  for (const m of ms) {
    m.style.paddingBottom = kb ? kb + 'px' : '';
    const sh = m.querySelector('.sheet');
    if (sh) sh.style.maxHeight = kb && vv ? Math.max(220, Math.floor(vv.height - 20)) + 'px' : '';
  }
  const ae = document.activeElement;
  if (kb > 0 && ae && ae.closest && ae.closest('.modal:not(.full)') && ae.scrollIntoView) {
    setTimeout(() => { try { ae.scrollIntoView({ block: 'nearest' }); } catch (e) { } }, 0);
  }
}
if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', syncModalKb);
  window.visualViewport.addEventListener('scroll', syncModalKb);
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) setTimeout(syncModalKb, 120);
});
document.addEventListener('focusin', e => {
  if (e.target && e.target.closest && e.target.closest('.modal:not(.full)')) setTimeout(syncModalKb, 80);
});
function modal(html, onClick, noHist) {
  const m = document.createElement('div'); m.className = 'modal'; m.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${html}</div>`;
  /* close the on-screen keyboard when opening confirmations or any modal without a text input */
  if (!m.querySelector('input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=file]),textarea,[contenteditable]') && document.activeElement && document.activeElement.blur) document.activeElement.blur();
  /* the tap that opened a sheet can send its click after the sheet is up (a finger-lift action like swipe Delete): that click must not close it */
  const born = Date.now();
  m.addEventListener('click', e => { if (e.target === m) { if (Date.now() - born > 450) close(); } else onClick && onClick(e, close, m); });
  if (noHist) m.classList.add('nohist');
  const close = force => { if (!m.isConnected) return; if (force !== true && m._guard && m._guard(() => close(true))) return; sheetOut(m); m.remove(); clearTimeout(modalBackT);
    modalBackT = setTimeout(() => { const cur = (history.state && history.state.m) || 0, n = histModals().length; if (cur > n) histBack(cur - n); }, 0); };
  clearTimeout(modalBackT);
  if (!noHist) { const cur = (history.state && history.state.m) || 0, n = histModals().length + 1; if (cur < n) { history.pushState({ ...(history.state || ROOT), m: n }, ''); if (navigator.userActivation && !navigator.userActivation.isActive) m.dataset.unsafe = '1'; } }
  m._close = close; document.body.appendChild(m); sheetIn(m, close); syncModalKb();
  /* a toast that was already showing moves to the top, so it never covers the sheet's fields or buttons */
  document.querySelectorAll('.toast').forEach(t => { t.style.bottom = 'auto'; t.style.top = 'calc(12px + env(safe-area-inset-top))'; });
  return { m, close };
}
/* Escape (keyboard) closes the top sheet, the same as back; a sheet with unsaved changes still asks first */
document.addEventListener('keydown', e => { if (e.key !== 'Escape' || e.defaultPrevented || TOUR) return; const ms = document.querySelectorAll('.modal'), top = ms[ms.length - 1]; if (top && top._close) { e.preventDefault(); top._close(); } });
/* bottom sheets slide up, can be dragged down to close, and slide away when closed */
function sheetIn(m, close) {
  requestAnimationFrame(() => { if (m.classList.contains('full')) return; const sh = m.querySelector('.sheet');
    if (!sh.querySelector('.grab')) sh.insertAdjacentHTML('afterbegin', '<span class="grab" aria-hidden="true"></span>');
    m.classList.add('rise');
    let y0 = null, x0 = 0, dy = 0, drag = false;
    const inScroll = t => { for (let el = t; el && el !== sh.parentNode; el = el.parentElement) { if (el.scrollTop > 0) return true; } return false; };
    let blockUntil = 0;
    sh.addEventListener('click', ev => { if (Date.now() < blockUntil) { ev.stopPropagation(); ev.preventDefault(); } }, true);
    const start = (x, y, t) => { if (t.closest('input, textarea, select, button, .pick, [role=button]') || sh.scrollTop > 0 || inScroll(t) || (m.querySelector('.pk-list, .pg-list') && t.closest('.pk-list, .pg-list, .filters'))) return; y0 = y; x0 = x; dy = 0; drag = false; };
    const move = (x, y, e) => { if (y0 == null) return; dy = y - y0;
      if (!drag) { if (dy > 10 && dy > Math.abs(x - x0)) { drag = true; sh.style.transition = 'none'; } else if (Math.abs(dy) > 10 || Math.abs(x - x0) > 10) { y0 = null; return; } else return; }
      if (e && e.cancelable) e.preventDefault(); sh.style.transform = `translateY(${Math.max(0, dy)}px)`; };
    const end = () => { if (y0 == null) return; y0 = null; if (!drag) return;
      /* a sheet that asked before closing (picker with picks) stays: slide it back up */
      if (dy > Math.min(140, sh.offsetHeight * .3)) close(); if (m.isConnected) { sh.style.transition = 'transform .2s ease'; sh.style.transform = ''; }
      blockUntil = Date.now() + 350; drag = false; };
    sh.addEventListener('touchstart', e => e.touches.length === 1 && start(e.touches[0].clientX, e.touches[0].clientY, e.target), { passive: true });
    sh.addEventListener('touchmove', e => move(e.touches[0].clientX, e.touches[0].clientY, e), { passive: false });
    sh.addEventListener('touchend', end); sh.addEventListener('touchcancel', end);
    sh.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') start(e.clientX, e.clientY, e.target); });
    addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && m.isConnected) move(e.clientX, e.clientY, null); });
    addEventListener('pointerup', e => { if (e.pointerType === 'mouse' && m.isConnected) end(); });
  });
}
function sheetOut(m) {
  if (m.classList.contains('full') || !m.classList.contains('rise')) return;
  const g = m.cloneNode(true); g.className = 'modal-ghost'; g.setAttribute('aria-hidden', 'true'); document.body.appendChild(g);
  const sh = g.querySelector('.sheet'); requestAnimationFrame(() => { g.classList.add('out'); if (sh) { sh.style.transition = 'transform .22s ease-in'; sh.style.transform = 'translateY(105%)'; } });
  setTimeout(() => g.remove(), 260);
}
function ask(text, yes, danger, no) {
  modal(`<p class="h">${esc(text)}</p><div class="row"><button class="btn alt sp" data-a="no" type="button">Nahi</button><button class="btn ${danger ? 'red' : ''} sp" data-a="yes" type="button">Haan</button></div>`,
    (e, close) => { const a = e.target.closest('[data-a]'); if (!a) return; close(); if (a.dataset.a === 'yes') yes(); else if (no) no(); });
}

function drawPage() {
  if (!S || LOCKED()) return;
  for (const b of $('tabs').children) { if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }
  $('topRight').innerHTML = '';
  /* the plan editor and a running workout set these; another page (PT form) must not get their stale handlers */
  view.oninput = view.onchange = null;
  if (RO() && (tab === 'workout' || tab === 'run')) { vPlanOver(); profBtn(); return; }
  if (RO() && tab === 'history' && String(sub).startsWith('e:')) { hDraft = null; sub = sub === 'e:new' ? null : sub.slice(2); }
  if (RO() && tab === 'more' && sub && sub !== 'profile' && sub !== 'privacy') sub = null;
  ({ workout: S.active ? vActive : (sub === 'routine' ? vRoutineEdit : sub === 'rview' ? vRoutineView : vStart), history: sub ? (String(sub).startsWith('e:') ? vHEdit : vDetail) : vHistory, progress: vProgress, pt: vPT, run: vRun, more: sub === 'share' ? vShareList : sub === 'trash' ? vTrash : sub === 'privacy' ? vPrivacy : String(sub).startsWith('t:') ? vTrashItem : vMore })[tab]();
  profBtn();
  document.body.classList.toggle('ptg', isPT() && !RO());
  document.body.dataset.tab = tab;
  if (tab === 'workout' && !sub && !S.active) { const bar = planBar() + (isPT() ? (ptLoad(), PT || RO() || !navigator.onLine ? planBarHtml() + dietBarHtml() + ptBar() : ptComing()) : ''); if (bar) view.insertAdjacentHTML('afterbegin', bar); if (isPT()) { setTimeout(planNewCheck, 700); setTimeout(msCheck, 900); } }
  if (tab === 'pt' && !sub && isPT()) { setTimeout(welcomeCheck, 300); setTimeout(ptTourAuto, 900); }
  if (tab === 'workout' && !sub) setTimeout(guard, 0);
  cwSync();
  if (window.FX) FX.page(tab, S.active && tab === 'workout' ? 'active' : sub, view);
}
/* v151: if a page cannot be drawn, say so and offer a way on instead of leaving an empty or frozen screen */
function render() {
  try { drawPage(); } catch (e) {
    console.warn('page', tab, sub, e); if (!S || LOCKED()) return;
    view.onclick = view.oninput = view.onchange = null; document.body.dataset.tab = tab;
    view.innerHTML = `<div class="pg-fail" role="alert"><span class="pf-ic" aria-hidden="true">!</span><h2>${L('Ye page khul nahi paya', 'This page did not open')}</h2><p>${L('Aapka data safe hai. App ko dobara khol kar dekho.', 'Your data is safe. Please reopen the app and try again.')}</p>
      <button class="btn wide" type="button" data-pf="re">${L('App dobara kholo', 'Reopen the app')}</button>${tab !== 'workout' || sub ? `<button class="btn alt wide" type="button" data-pf="home">${L('Home par jao', 'Go to Home')}</button>` : ''}</div>`;
    view.onclick = ev => { const b = ev.target.closest('[data-pf]'); if (!b) return; if (b.dataset.pf === 're') return location.reload(); go('workout'); };
  }
}

/* ---------- PT (personal training) ----------
   The admin turns PT on for a client (access/{uid}.isPTClient). Then the PT tab shows the assessment form,
   the Sunday check-in and the client's own PT page. Everyone else sees the "Opt for PT" page and can send a request.
   Data lives in pt/{uid} and pt/{uid}/checkins/{Sunday YYYY-MM-DD} (cloud.js); only the client and the admin can read it.
   A copy stays on the phone (arclog_pt_<uid>) so the tab opens fast and works offline. */
const isPT = () => !!(ACC && ACC.pt && !ACC.admin);
let PT = null, ptBusy = 0, PTD = null;   /* PT = { uid, at, doc, checks, err }, PTD = the open form's draft */
const ptKey = u => 'arclog_pt_' + u;
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const sundayOf = (t = new Date()) => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - d.getDay()); return d; };
const ptDay = id => new Date(id + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
const ptSubmitted = () => !!(PT && PT.doc && PT.doc.submittedAt && PT.doc.a);
const ptThisCi = () => PT && PT.checks.find(c => c.id === ymd(sundayOf()));
/* the Sunday check-in: due from Sunday until it is filled (for the week whose Sunday came after the form) */
function ciDue() { if (!isPT() || RO() || !ptSubmitted()) return false; const sun = sundayOf(); return PT.doc.submittedAt < sun.getTime() && !ptThisCi(); }
function ptLoad(force) {
  if (!USER || (ACC && ACC.admin)) return;
  /* v149: the copy on the phone is read first, also before cloud.js is ready: the coach's cards are there in the first picture after a refresh */
  if (!PT || PT.uid !== USER.uid) { try { const c = JSON.parse(localStorage.getItem(ptKey(USER.uid)) || 'null'); PT = c && c.uid === USER.uid ? { ...c, at: 0 } : null; } catch (e) { PT = null; } }
  if (!window.cloudPT || ptBusy) return;
  if (PT && PT.uid === USER.uid && !force && Date.now() - PT.at < 60000) return;
  const u0 = USER.uid, busy = ptBusy = Math.random(), n0 = LOGN, before = JSON.stringify(PT && [PT.doc, PT.checks, PT.reports, PT.plan, PT.diet, PT.dietForm, PT.cnotes, PT.meas]);
  window.cloudPT.get().then(r => { if (LOGN !== n0 || !USER || USER.uid !== u0) return; const wasDiet = PT && PT.diet; PT = { uid: u0, at: Date.now(), doc: r.doc, checks: r.checks, reports: r.reports || (PT && PT.reports) || {}, plan: r.plan === undefined ? (PT && PT.plan) || null : r.plan,
      diet: r.diet === undefined ? (PT && PT.diet) || null : r.diet, dietForm: r.dietForm === undefined ? (PT && PT.dietForm) || null : r.dietForm,
      cnotes: r.cnotes === undefined ? (PT && PT.cnotes) || {} : r.cnotes, meas: r.meas === undefined ? (PT && PT.meas) || [] : r.meas };
    if (dlMerge(r.dlog)) PT.dlch = Date.now(); if (dtCarry(wasDiet, PT.diet)) PT.dlch = Date.now();
    try { localStorage.setItem(ptKey(u0), JSON.stringify(PT)); } catch (e) { } })
    .catch(() => { if (LOGN !== n0 || !USER || USER.uid !== u0) return; PT = PT && PT.uid === u0 ? { ...PT, at: Date.now(), err: !PT.doc && !PT.checks.length } : { uid: u0, at: Date.now(), doc: null, checks: [], err: true }; })
    .finally(() => { if (ptBusy === busy) ptBusy = 0; if (LOGN !== n0 || !USER || USER.uid !== u0 || JSON.stringify(PT && [PT.doc, PT.checks, PT.reports, PT.plan, PT.diet, PT.dietForm, PT.cnotes, PT.meas]) === before && !(PT && PT.dlch > Date.now() - 5000) && !(PT && PT.err)) return;
      if (S && !LOCKED() && !document.querySelector('.modal') && ((tab === 'pt' && !ptDirty()) || (tab === 'workout' && !sub && !S.active) || (tab === 'history' && !String(sub || '').startsWith('e:')))) render(); });
}
const ptKeep = () => { if (PT && USER) try { localStorage.setItem(ptKey(USER.uid), JSON.stringify(PT)); } catch (e) { } };

/* the choices on the form; labels mix Hinglish and English, the stored values stay short English keys */
const PTO = { /* answers are always English (questions follow the app language) */
  train: [['gym', 'Gym', 'Weights and strength'], ['run', 'Running', 'Running only'], ['both', 'Hybrid', 'Gym + running']],
  goal: [['fatloss', 'Fat loss', 'Lose body fat'], ['muscle', 'Muscle gain', 'Build size and strength'], ['gain', 'Weight gain', 'Put on healthy weight'], ['stamina', 'Running stamina', 'Run longer and easier'], ['marathon', 'Marathon prep', 'Get ready for a race'], ['general', 'General fitness', 'Stay fit and active']],
  level: [['beginner', 'Beginner', 'Just started / under 6 months'], ['intermediate', 'Intermediate', '6 months – 2 years, regular'], ['advanced', 'Advanced', 'Over 2 years, solid form']],
  runLevel: [['beginner', 'Beginner', 'New, or can\'t run 5 km non-stop yet'], ['intermediate', 'Intermediate', 'Run 5–10 km regularly'], ['advanced', 'Advanced', 'Half marathon or more']],
  setup: [['gym', 'Commercial gym'], ['home_none', 'Home, no equipment'], ['home_db', 'Home, dumbbells / bands'], ['run_only', 'Running only (track or road)']],
  inj: [['none', 'None'], ['accident', 'Recent accident / injury'], ['knee', 'Knee'], ['back', 'Lower back'], ['shoulder', 'Shoulder'], ['neck', 'Neck'], ['ankle', 'Ankle'], ['wrist', 'Wrist'], ['hip', 'Hip'], ['other', 'Other']],
  cond: [['none', 'None'], ['bp', 'BP'], ['diabetes', 'Diabetes'], ['thyroid', 'Thyroid'], ['asthma', 'Asthma'], ['heart', 'Heart'], ['pcos', 'PCOS / PCOD'], ['other', 'Other']],
  diet: [['veg', 'Veg'], ['egg', 'Eggetarian'], ['nonveg', 'Non-veg']],
  smoke: [['none', 'No'], ['some', 'Sometimes'], ['daily', 'Daily']],
  alcohol: [['none', 'No'], ['some', 'Sometimes', '1-2 times a month'], ['weekly', 'Weekly', '1-2 times a week'], ['often', 'Often', '3+ times a week']],
  tobacco: [['none', 'No'], ['some', 'Sometimes'], ['daily', 'Daily']],
  job: [['desk', 'Desk job (mostly sitting)'], ['active', 'Active job (on your feet)']],
  race: [['none', 'No'], ['race', 'Race'], ['exam', 'Exam / recruitment'], ['self', 'My own target']],
  raceKm: [['k0.8', '800 m'], ['k1.6', '1.6 km'], ['k2.4', '2.4 km'], ['k5', '5 km'], ['k10', '10 km'], ['k21.1', '21.1 km'], ['k42.2', '42.2 km'], ['o', 'Other']],
  mins: [20, 30, 45, 60, 75, 90, 120],
  energy: [[1, 'Very low'], [2, 'Low'], [3, 'OK'], [4, 'Good'], [5, 'Full charge']],
  /* diet form (v96) */
  dDiet: [['veg', 'Veg'], ['egg', 'Eggetarian'], ['nonveg', 'Non-veg'], ['vegan', 'Vegan']],
  dTrain: [['morning', 'Morning'], ['afternoon', 'Afternoon'], ['evening', 'Evening'], ['night', 'Night'], ['varies', 'Not fixed']],
  avoid: [['none', 'None'], ['lactose', 'Milk / lactose'], ['gluten', 'Gluten (wheat)'], ['nuts', 'Nuts / peanuts'], ['egg', 'Egg'], ['onion_garlic', 'Onion-garlic (Jain)'], ['other', 'Other']],
  cook: [['home', 'Home food', 'Family cooks'], ['self', 'I cook myself'], ['pg', 'PG / hostel / tiffin'], ['out', 'Mostly outside food']],
  outside: [['never', 'Never'], ['w12', '1-2 times a week'], ['w35', '3-5 times a week'], ['daily', 'Daily']],
  budget: [['low', 'Tight'], ['mid', 'Normal'], ['high', 'No limit']],
  supps: [['none', 'None'], ['whey', 'Whey protein'], ['creatine', 'Creatine'], ['multi', 'Multivitamin'], ['omega', 'Fish oil / omega-3'], ['other', 'Other']],
  fb: [['easy', 'Too easy', 'Could do a lot more'], ['right', 'Just right', 'Hard but doable'], ['hard', 'Too hard', 'Could not finish'], ['confusing', 'Confusing exercise', 'Did not understand an exercise']]
};
const ptLab = (k, v) => { const o = (PTO[k] || []).find(x => x[0] === v); return o ? o[1] : ''; };
/* v166, a race, an exam run or an own target in the form: { kind, name, km, sec, now, date }. In the draft it is flat (rc…), so a half filled one is kept like every other field */
const rcKmOf = v => v.rcD === 'o' ? ptNum(v.rcKm) : v.rcD ? +String(v.rcD).slice(1) : NaN;
const rcHms = s => { s = +s || 0; return s ? [Math.floor(s / 3600) || '', Math.floor(s % 3600 / 60), s % 60] : ['', '', '']; };
const rcSec = (h, m, s) => { const n = x => String(x ?? '').trim() === '' ? 0 : ptNum(x), A = [n(h), n(m), n(s)]; return A.every(x => Number.isInteger(x) && x >= 0) && A[2] < 60 && A[1] < (A[0] ? 60 : 600) ? A[0] * 3600 + A[1] * 60 + A[2] : NaN; };
const rcFlat = r => { const k = r && r.km > 0 ? 'k' + r.km : '', on = PTO.raceKm.some(x => x[0] === k), t = rcHms(r && r.sec), n = rcHms(r && r.now); return { rc: r && ptLab('race', r.kind) ? r.kind : 'none', rcName: (r && r.name) || '', rcD: !k ? '' : on ? k : 'o', rcKm: k && !on ? r.km : '', rcH: t[0], rcM: t[1], rcS: t[2], rcNH: n[0], rcNM: n[1], rcNS: n[2], rcDate: (r && r.date) || '' }; };
const rcClock = s => { const [h, m, x] = rcHms(s); return h ? `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}` : `${m}:${String(x).padStart(2, '0')}`; };
const rcKmT = km => km < 1 ? Math.round(km * 1000) + ' m' : `${+(+km).toFixed(2)} km`;
const rcTag = r => `${r.name || ptLab('race', r.kind)} · ${rcKmT(r.km)}${r.sec ? L(` · ${rcClock(r.sec)} me`, ` in ${rcClock(r.sec)}`) : ''} · ${accDate(new Date(r.date + 'T00:00:00').getTime())}`;
const rcPace = v => { const km = rcKmOf(v), s = rcSec(v.rcH, v.rcM, v.rcS); return km > 0 && s / km >= 120 && s / km <= 1500 ? L(`Matlab ${rcClock(Math.round(s / km))} har km${km <= 12 ? `, 400 m ${Math.round(s / km * .4)} sec me` : ''}.`, `That is ${rcClock(Math.round(s / km))} per km${km <= 12 ? `, 400 m in ${Math.round(s / km * .4)} sec` : ''}.`) : ''; };
const ftIn = cm => { const t = Math.round(cm / 2.54); return [Math.floor(t / 12), t % 12]; };
const ptH = cm => cm ? `${Math.round(cm)} cm (${ftIn(cm)[0]}'${ftIn(cm)[1]}")` : '—';
const ptNum = v => { const s = String(v ?? '').trim().replace(',', '.'); return s === '' ? NaN : +s; };
const kg1 = v => Math.round(v * 10) / 10;

/* ---------- draft + leave warning ---------- */
const PTSUB = s => s === 'form' || s === 'ci' || s === 'diet' || s === 'meas';
const pdWeek = kind => kind === 'ci' ? ymd(sundayOf()) : kind === 'meas' ? ym() : null;
function ptDirty() { return !!(PTD && tab === 'pt' && PTSUB(sub) && PTD.kind === sub && !pdSame(PTD.v, PTD.base)); }
function ptDraft(kind) {
  if (PTD && PTD.kind === kind && PTD.week === pdWeek(kind)) return PTD;
  let v;
  if (kind === 'form') { const a = (PT && PT.doc && PT.doc.a) || {}, p = S.profile || {};
    v = { name: a.name || p.name || '', age: a.age || p.age || '', gender: a.gender || (PTGENDERS.includes(p.gender) ? p.gender : ''), hUnit: a.hUnit || 'cm', heightCm: a.heightCm || '', ft: a.heightCm ? ftIn(a.heightCm)[0] : '', inch: a.heightCm ? ftIn(a.heightCm)[1] : '',
      weightKg: a.weightKg || '', targetKg: a.targetKg || '', train: a.train || '', goals: a.goals || (a.goal ? [a.goal] : []), level: a.train === 'run' && !a.runLevel ? '' : a.level || '', runLevel: a.runLevel || (a.train === 'run' ? a.level || '' : ''), daysPerWeek: a.daysPerWeek || (+S.settings.goal || 0), offDays: Array.isArray(a.offDays) ? a.offDays : [], sessionMin: a.sessionMin || 0, setup: a.setup || '', ...rcFlat(a.race),
      injuries: a.injuries || [], injuryNote: a.injuryNote || '', conditions: a.conditions || [], conditionNote: a.conditionNote || '', diet: a.diet || '', sleepHrs: a.sleepHrs || '', job: a.job || '', smoke: a.smoke || '', alcohol: a.alcohol || '', tobacco: a.tobacco || '', habitNote: a.habitNote || '' }; }
  else if (kind === 'diet') { const f = (PT && PT.dietForm && PT.dietForm.f) || {}, a = (PT && PT.doc && PT.doc.a) || {};
    v = { diet: f.diet || a.diet || '', meals: f.meals || 0, dayFood: f.dayFood || '', likes: f.likes || '', avoid: f.avoid || [], avoidNote: f.avoidNote || '', wake: f.wake || '', sleep: f.sleep || '', trainTime: f.trainTime || '',
      cook: f.cook || '', outside: f.outside || '', budget: f.budget || '', water: f.water ?? '', tea: f.tea ?? '', supps: f.supps || [], suppNote: f.suppNote || '', note: f.note || '' }; }
  else if (kind === 'meas') { const c = measThis(), last = (PT.meas || []).filter(m => m.weightKg != null).slice(-1)[0], ci = PT.checks[PT.checks.length - 1];
    v = Object.fromEntries(MS.map(([k]) => [k, c && c[k] != null ? c[k] : '']));
    if (!c) v.weightKg = (ci && ci.weightKg) || (last && last.weightKg) || (PT.doc && PT.doc.a && PT.doc.a.weightKg) || '';
    v.note = c ? c.note || '' : ''; }
  else { const c = ptThisCi(), lastW = PT && PT.checks.length ? PT.checks[PT.checks.length - 1].weightKg : PT && PT.doc && PT.doc.a ? PT.doc.a.weightKg : '';
    v = c ? { weightKg: c.weightKg, energy: c.energy, pain: c.pain, painNote: c.painNote || '', feedback: c.feedback, feedbackNote: c.feedbackNote || '', nextDays: c.nextDays, nextNote: c.nextNote || '' }
      : { weightKg: lastW || '', energy: 0, pain: null, painNote: '', feedback: '', feedbackNote: '', nextDays: (+S.settings.goal || ptLatestGoal(PT)) || null, nextNote: '' }; }
  const snap = JSON.stringify(v), kept = ptDraftGet(kind);
  if (kept) v = { ...v, ...kept.v };
  if (kind === 'form' && !PTGENDERS.includes(v.gender)) v.gender = JSON.parse(snap).gender;
  PTD = { kind, week: pdWeek(kind), v, snap, base: JSON.parse(snap), open: JSON.stringify(v), err: {}, kept: !!kept };
  return PTD;
}
/* draft on the phone: back / leaving the form keeps what was filled (nothing is sent); only the submit button sends, and only when complete */
/* v106: a draft exists only when something was really filled in or changed: empty text, null and an empty list count as the same,
   and a number typed as text equals the number. Prefilled values (name, last weight…) are the form's base, not the client's input. */
const pdNorm = x => { if (x == null || x === '' || (Array.isArray(x) && !x.length)) return null; if (typeof x === 'string') { const t = x.trim(); return !t ? null : /^-?\d+(\.\d+)?$/.test(t) ? +t : t; } if (Array.isArray(x)) return JSON.stringify(x.map(pdNorm)); return x; };
const pdSame = (a, b) => { const A = a || {}, B = b || {}; return [...new Set([...Object.keys(A), ...Object.keys(B)])].every(k => JSON.stringify(pdNorm(A[k])) === JSON.stringify(pdNorm(B[k]))); };
/* sent already? then a draft means "changes not saved yet" */
const ptSent = kind => kind === 'form' ? ptSubmitted() : kind === 'diet' ? dfDone() : kind === 'meas' ? !!measThis() : !!ptThisCi();
const ptDraftKey = kind => USER ? `arclog_ptd_${USER.uid}_${kind}${pdWeek(kind) ? '_' + pdWeek(kind) : ''}` : null;
function ptDraftGet(kind) { try { const k = ptDraftKey(kind), d = k && JSON.parse(localStorage.getItem(k) || 'null'); return d && d.v ? d : null; } catch (e) { return null; } }
function ptDraftKeep() { if (!PTD) return false; try { const k = ptDraftKey(PTD.kind); if (!k) return false;
  if (pdSame(PTD.v, PTD.base)) { localStorage.removeItem(k); return false; } localStorage.setItem(k, JSON.stringify({ v: PTD.v, at: Date.now() })); return true; } catch (e) { return false; } }
/* leaving a PT form (back, another tab, profile…): keep a draft if something is filled in, drop it if the form is back to empty / unchanged */
function ptLeave() {
  if (!PTD) return; const moved = JSON.stringify(PTD.v) !== PTD.open, had = PTD.kept, kept = ptDraftKeep(), sent = ptSent(PTD.kind);
  if (kept && moved) toast(sent ? L('📝 Badlav draft me save hue. Abhi save nahi kiye.', '📝 Changes kept as a draft. Not saved yet.') : L('📝 Draft save hua. Form abhi bheja nahi gaya.', '📝 Draft saved. The form has not been sent.'), 'info');
  else if (!kept && had) toast(L('Draft hata diya: form khaali tha.', 'Draft removed: the form was empty.'), 'info');
  PTD = null;
}
function ptDraftDrop(kind) { try { const k = ptDraftKey(kind); if (k) localStorage.removeItem(k); } catch (e) { } }
/* a draft kept on the phone but not sent: a yellow sign on the cards that open that form */
const ptDraftHint = kind => { const d = ptDraftGet(kind); if (!d) return ''; const s = ptSent(kind);
  return `<span class="pdh" data-noi18n><i aria-hidden="true">📝</i><span><b>${s ? L('Badlav save nahi hue', 'Changes not saved') : L('Adhoora draft', 'Unfinished draft')}</b> · ${s ? L('abhi purana hi bheja hua hai', 'the sent version is still the old one') : L('bheja nahi gaya', 'not sent yet')}${d.at ? ` · ${accDate(d.at)}` : ''}</span></span>`; };
const ptDraftSign = kind => { const h = ptDraftHint(kind); return h ? `<p class="pt-dsign">${h}</p>` : ''; };
/* the button that opens a form says what it will do: fill, finish the draft, edit, or finish the changes */
const ptBtnTxt = (kind, fill, edit = 'Edit') => ptDraftGet(kind) ? (ptSent(kind) ? L('Badlav poore karo', 'Finish changes') : L('Poora karke bhejo', 'Finish and send')) : (ptSent(kind) ? edit : fill);
/* the submit button says how much is left; it stays tappable (a tap shows what is missing) */
function ptCta() { const b = view.querySelector('[data-a=ptSave]'); if (!b || !PTD || b.disabled) return; const n = Object.keys(ptCheck()).length;
  b.classList.toggle('pt-cta-wait', n > 0); const base = b.dataset.base || (b.dataset.base = b.textContent);
  b.textContent = n ? L(`${base} · ${n} baaki`, `${base} · ${n} left`) : base; }
function askLeavePT(then) { ptLeave(); then(); }
/* the app going to the background (home button, phone locked, app closed) keeps what is filled in, without a toast */
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && PTD && tab === 'pt' && PTSUB(sub)) ptDraftKeep(); });
addEventListener('pagehide', () => { if (PTD && tab === 'pt' && PTSUB(sub)) ptDraftKeep(); });

/* ---------- link ?mode=pt ---------- */
const ptFlag = () => { try { return !!sessionStorage.getItem('arc_go_pt'); } catch (e) { return false; } };
try { const u = new URL(location.href); if (u.searchParams.get('mode') === 'pt') { sessionStorage.setItem('arc_go_pt', '1'); u.searchParams.delete('mode'); history.replaceState(history.state, '', u.pathname + u.search + u.hash); } } catch (e) { }
(() => { if (!ptFlag()) return; const f = document.querySelector('#auth form'); if (f && !document.querySelector('.pt-hint')) f.insertAdjacentHTML('beforebegin', '<p class="pt-hint">🏋️ <b>Personal Training</b><br>Login karo ya naya account banao. Approve hone ke baad PT tab me aapka assessment form khulega.</p>'); })();
/* a client who came by the PT link: the request goes to Abhinav once, and the PT tab opens when the app is ready */
function ptLinkCheck() {
  if (!ptFlag() || !ACC || ACC.admin || !USER) return;
  let sent = false; try { sent = sessionStorage.getItem('arc_pt_sent') === USER.uid; } catch (e) { }
  if (!sent && !ACC.pt && ['pending', 'active'].includes(ACC.status) && window.cloudPT) { try { sessionStorage.setItem('arc_pt_sent', USER.uid); } catch (e) { } window.cloudPT.request('', 'link').catch(() => { try { sessionStorage.removeItem('arc_pt_sent'); } catch (x) { } }); }
  if (S && !LOCKED() && !(tab === 'workout' && S.active)) { try { sessionStorage.removeItem('arc_go_pt'); } catch (e) { } if (tab !== 'pt') go('pt'); }
}

/* ---------- Workout page strips ---------- */
function ptBar() {
  if (!isPT() || RO() || !PT) return '';
  if (!ptSubmitted() && !PT.err) return `<div class="pt-bar"><span class="sp"><b>${ptDraftGet('form') ? L('📝 Form ka draft save hai, bheja nahi', '📝 Form draft saved, not sent') : 'PT ke liye assessment form bharo'}</b><span>${ptDraftGet('form') ? L('Bacha hua bhar ke bhejo, tabhi Abhinav plan banayenge.', 'Fill the rest and send it so Abhinav can make your plan.') : '5 minute lagenge. Isi se Abhinav aapka plan banayenge.'}</span></span><button class="btn sm" data-a="ptForm" type="button">Form bharo</button></div>`;
  if (!ciDue()) { if (!measDue()) return ''; let ml = ''; try { ml = localStorage.getItem('arclog_ms_later_' + USER.uid) || ''; } catch (e) { } if (ml === ymd(new Date())) return '';
    return `<div class="pt-bar"><span class="sp"><b>${ptDraftGet('meas') ? L('📝 Measurements ka draft save hai, bheja nahi', '📝 Measurements draft saved, not sent') : L('Is mahine ke body measurements baaki', 'This month\'s body measurements are due')}</b><span>${L('Weight aur waist, 2 minute. Isse pata chalega body kitni badli.', 'Weight and waist, 2 minutes. It shows how much your body changed.')}</span></span>
      <span class="pt-bar-acts"><button class="btn sm" data-a="ptMs" type="button">${L('Bharo', 'Fill in')}</button><button class="linkb" data-a="ptMsLater" type="button">${L('Baad me', 'Later')}</button></span></div>`; }
  let later = ''; try { later = localStorage.getItem('arclog_ci_later_' + USER.uid) || ''; } catch (e) { }
  if (later === ymd(new Date())) return '';
  return `<div class="pt-bar"><span class="sp"><b>${ptDraftGet('ci') ? L('📝 Check-in ka draft save hai, bheja nahi', '📝 Check-in draft saved, not sent') : 'Sunday check-in baaki hai'}</b><span>Weight, energy aur feedback. 2 minute, isse agle hafte ka plan banega.</span></span>
    <span class="pt-bar-acts"><button class="btn sm" data-a="ptCi" type="button">Bharo</button><button class="linkb" data-a="ptLater" type="button">Baad me</button></span></div>`;
}
$('view').addEventListener('click', e => { const b = e.target.closest('[data-a=ptForm],[data-a=ptCi],[data-a=ptLater],[data-a=ptMs],[data-a=ptMsLater]'); if (!b || tab !== 'workout') return; e.stopPropagation();
  if (b.dataset.a === 'ptForm') return go('pt', 'form');
  if (b.dataset.a === 'ptMs') return go('pt', 'meas');
  if (b.dataset.a === 'ptMsLater') { try { localStorage.setItem('arclog_ms_later_' + USER.uid, ymd(new Date())); } catch (x) { } render(); return toast(L('Theek hai, PT tab me kabhi bhi bhar sakte ho', 'OK, you can fill them in from the PT tab any time')); }
  if (b.dataset.a === 'ptCi') return go('pt', 'ci');
  try { localStorage.setItem('arclog_ci_later_' + USER.uid, ymd(new Date())); } catch (x) { } render(); toast('Theek hai, PT tab me kabhi bhi bhar sakte ho'); }, true);

/* ---------- training plan from the coach ----------
   pt/{uid}/plan/current = { name, start 'YYYY-MM-DD', weeks, note, ver, sentAt, days: [7: Mon..Sun] }
   a day = { rest, name, note, items: [{ ex (library id), name, muscle, k, sets, tgt ('8-10 reps'), km, pace ('6:30'), note }] }
   The same week repeats for `weeks` weeks from `start`. A workout started from the plan carries plan: { d, di, ver }. */
const DOW = () => L(['Som', 'Mangal', 'Budh', 'Guru', 'Shukra', 'Shani', 'Ravi'], ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
const DOW1 = () => ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const dowOf = (d = new Date()) => (d.getDay() + 6) % 7;
let PLDAY = null;   /* the day open on the PT plan card (null = today) */
function planNow(t = new Date()) {
  const P = PT && PT.plan; if (!P || !Array.isArray(P.days) || !P.days.length || !/^\d{4}-\d{2}-\d{2}$/.test(P.start)) return null;
  const s = new Date(P.start + 'T00:00:00'), d0 = new Date(t); d0.setHours(0, 0, 0, 0);
  const n = Math.round((d0 - s) / 864e5), weeks = Math.max(1, Math.min(52, P.weeks || 1)), end = new Date(s); end.setDate(s.getDate() + weeks * 7 - 1);
  const di = dowOf(d0);
  return { P, n, before: n < 0, over: n >= weeks * 7, week: Math.min(weeks, Math.floor(Math.max(0, n) / 7) + 1), weeks, start: s, end, di, day: planDay(di) };
}
const planDay = di => { const d = PT && PT.plan && PT.plan.days[di]; return d && !d.rest && Array.isArray(d.items) && d.items.length ? d : { ...(d || {}), rest: true, items: [] }; };
/* v164, a run in the plan: km and pace alone = exactly that. kmMin / paceMax = the other end of a range (pace: the slower end). lim = what has no other end is a maximum: not further, not faster */
const planKm = x => !x.km ? '' : +x.kmMin > 0 && +x.kmMin < +x.km ? `${+(+x.kmMin).toFixed(2)}–${kmTxt(x.km)}` : x.lim && !x.kmMin ? L(`${kmTxt(x.km)} tak, isse zyada nahi`, `up to ${kmTxt(x.km)}, not more`) : kmTxt(x.km);
const planPace = x => !x.pace ? '' : x.paceMax && x.paceMax !== x.pace ? `pace ${x.pace}–${x.paceMax} /km` : x.lim && !x.paceMax ? L(`pace ${x.pace} /km se tez nahi`, `no faster than ${x.pace} /km`) : `pace ${x.pace} /km`;
/* what the coach asked for, as one short line */
function planTgt(x) {
  const n = Math.max(1, Math.min(20, +x.sets || 1));
  if (x.k === 'kt' || x.km || x.pace) return [n > 1 ? `${n} × ` + (x.km ? planKm(x) : L('rounds', 'rounds')) : planKm(x), planPace(x), x.tgt || ''].filter(Boolean).join(' · ');
  return `${n} sets${x.tgt ? ' × ' + x.tgt : ''}`;
}
/* this week's plan workouts done (by date) */
const planDone = d => S.workouts.some(w => w.plan && w.plan.d === d);
function planStart(di) {
  const n = planNow(); if (!n) return; const day = planDay(di); if (day.rest) return;
  if (S.active) { toast(L('Pehle chal raha workout khatam karo', 'Finish the running workout first')); return go('workout'); }
  const items = day.items.slice(0, 40).map(x => {
    let e = x.ex && exStay(allEx().find(z => z.id === x.ex)); if (!e || e.hidden) e = matchEx(x.name);
    if (!e) { e = { id: 'c' + uid(), name: String(x.name || 'Exercise').slice(0, 40), muscle: MUSCLES.includes(x.muscle) ? x.muscle : 'Full body', equip: 'Other', ...(x.k && KMAP[x.k] ? { k: x.k } : {}) }; S.custom.push(e); }
    const run = exType(e).k === 'kt', km = run && +x.km > 0 && !x.lim && !(+x.kmMin > 0 && +x.kmMin < +x.km) ? +x.km : null;   /* a range or a maximum is not filled in: he writes what he really ran, the next week is made from it */
    return { ex: e.id, tgt: planTgt({ ...x, k: run ? 'kt' : x.k }), ...(x.note ? { note: String(x.note).slice(0, 300) } : {}),
      sets: Array.from({ length: Math.max(1, Math.min(20, +x.sets || (run ? 1 : 3))) }, () => ({ w: null, r: null, done: false, ...(km ? { km } : {}) })) }; });
  S.active = { id: uid(), name: (day.name || L('Coach ka workout', 'Coach workout')).slice(0, 60), start: Date.now(), plan: { d: ymd(new Date()), di, ver: n.P.ver || 1 }, items: normGroups(items) };
  save(); go('workout'); toast(L('Coach ka workout shuru ✓', 'Coach workout started ✓'));
}
/* Workout page: today's plan in one card */
function planBarHtml() {
  if (!isPT() || RO()) return ''; const n = planNow(); if (!n || n.over) return '';
  const today = ymd(new Date());
  if (n.before) return `<div class="pl-bar"><span class="pl-ic" aria-hidden="true">📋</span><span class="sp"><b>${L('Coach ka plan aa gaya', 'Your coach plan is here')}</b><span>${L('Shuru', 'Starts')} ${fmtDate(n.start)}</span></span><button class="btn alt sm" data-a="plGo" type="button">${L('Dekho', 'View')}</button></div>`;
  const wk = `${L('Week', 'Week')} ${n.week}/${n.weeks}`;
  if (planDone(today)) return `<div class="pl-bar done"><span class="pl-ic" aria-hidden="true">✓</span><span class="sp"><b>${L('Aaj ka workout ho gaya', 'Today\'s workout is done')}</b><span>${wk} · ${esc(n.day.name || '')}</span></span><button class="btn alt sm" data-a="plGo" type="button">${L('Plan', 'Plan')}</button></div>`;
  if (n.day.rest) { const tm = planDay((n.di + 1) % 7);
    return `<div class="pl-bar off"><span class="pl-ic" aria-hidden="true">😴</span><span class="sp"><b>${L('Aaj rest day hai', 'Today is a rest day')}</b><span>${wk} · ${L('Kal', 'Tomorrow')}: ${tm.rest ? L('rest', 'rest') : esc(tm.name || L('workout', 'workout'))}</span></span><button class="btn alt sm" data-a="plGo" type="button">${L('Plan', 'Plan')}</button></div>`; }
  return `<div class="pl-bar"><span class="pl-ic" aria-hidden="true">${UIC.goal}</span><span class="sp"><b>${L('Aaj', 'Today')}: ${esc(n.day.name || L('Coach ka workout', 'Coach workout'))}</b><span>${wk} · <span class="nw">${n.day.items.length} ${n.day.items.length === 1 ? 'exercise' : 'exercises'}</span></span></span><button class="btn alt sm" data-a="plGo" type="button">${L('Dekho', 'View')}</button></div>`;
}
/* v150: no copy of the coach's data on this phone yet: say what is coming, with something that moves */
const ptComing = () => `<div class="pl-bar pt-coming" role="status"><span class="ld-r" aria-hidden="true"><svg viewBox="0 0 44 44"><circle cx="22" cy="22" r="18"/><circle cx="22" cy="22" r="18"/></svg>${UIC.lift}</span><span class="sp"><b>${L('Aapka plan aa raha hai', 'Your plan is on its way')}<span class="dots" aria-hidden="true"><i>.</i><i>.</i><i>.</i></span></b><span>${L('Workout aur diet load ho rahe hain', 'Loading your workout and diet')}</span></span></div>`;
/* the plan's page inside PT, moved to the start of the plan card (same as the diet button) */
function plView() { PLDAY = null; ptGo('wk'); toCard('plCard'); }
/* scroll a part of the page just under the top bar; offsetTop, because the page is still sliding in */
function toCard(id) { setTimeout(() => { let y = 0; for (let el = $(id); el; el = el.offsetParent) y += el.offsetTop; if (y) scrollTo({ top: Math.max(0, y - ((document.querySelector('.top') || {}).offsetHeight || 0) - 12), behavior: 'smooth' }); }, 120); }
$('view').addEventListener('click', e => { const b = e.target.closest('[data-a=plGo]'); if (!b || tab !== 'workout' || S.active) return; e.stopPropagation(); plView(); }, true);
/* a new plan from the coach: say so once (the PT tab's plan card also marks it seen) */
const planSeenKey = () => 'arclog_planseen_' + (USER && USER.uid);
function planSeen() { try { return +(localStorage.getItem(planSeenKey()) || 0); } catch (e) { return 0; } }
function planMarkSeen() { const P = PT && PT.plan; if (!P) return; try { localStorage.setItem(planSeenKey(), String(P.sentAt || P.ver || 1)); } catch (e) { } }
function planNewCheck() {
  const P = PT && PT.plan; if (!isPT() || RO() || !P || !planNow() || planNow().over || document.querySelector('.modal') || TOUR) return;
  if ((P.sentAt || P.ver || 1) <= planSeen()) return;
  planMarkSeen();
  modal(`<div class="pl-new"><span class="pl-new-ic" aria-hidden="true">📋</span><p class="h" style="margin:8px 0 4px">${L('Abhinav ne naya training plan bheja hai', 'Abhinav sent you a new training plan')}</p>
    <p class="small mute" style="margin:0 0 14px">${esc(P.name || '')}${P.name ? ' · ' : ''}${L(`${P.weeks} hafte`, `${P.weeks} weeks`)}</p>
    <button class="btn wide" data-a="see" type="button">${L('Plan dekho', 'View plan')}</button><button class="btn alt wide" data-a="later" type="button" style="margin-top:8px">${L('Baad me', 'Later')}</button></div>`,
    (e, close) => { const a = e.target.closest('[data-a]'); if (!a) return; close(); if (a.dataset.a === 'see') setTimeout(plView, 30); });
}
/* PT tab: the plan card (week strip, the open day, start) */
function planCardHtml() {
  const n = planNow(); if (!n) return '';
  planMarkSeen();
  const di = PLDAY == null ? n.di : PLDAY, day = planDay(di), today = ymd(new Date()), sun = new Date(); sun.setHours(0, 0, 0, 0); sun.setDate(sun.getDate() - dowOf(sun));
  const dateOf = k => { const d = new Date(sun); d.setDate(sun.getDate() + k); return d; };
  const strip = DOW().map((nm, k) => { const d = planDay(k), dd = ymd(dateOf(k)), done = planDone(dd);
    return `<button type="button" class="pl-d${k === di ? ' sel' : ''}${k === n.di && !n.before && !n.over ? ' today' : ''}${d.rest ? ' off' : ''}${done ? ' done' : ''}" data-pld="${k}" aria-pressed="${k === di}" aria-label="${nm}${d.rest ? ', rest' : ', ' + esc(d.name || '')}${done ? ', ' + L('ho gaya', 'done') : ''}"><small>${DOW1()[k]}</small><b>${dateOf(k).getDate()}</b><i aria-hidden="true">${done ? '✓' : d.rest ? '😴' : '●'}</i></button>`; }).join('');
  const isToday = di === n.di && !n.before && !n.over;
  const list = day.rest ? `<div class="pl-rest"><span aria-hidden="true">😴</span><span><b>${L('Rest day', 'Rest day')}</b><br><span class="small mute">${esc(day.note || L('Body ko recover hone do: halki walk, stretching aur achhi neend.', 'Let your body recover: an easy walk, some stretching and good sleep.'))}</span></span></div>`
    : `${day.note ? `<p class="pl-note">💬 ${esc(day.note)}</p>` : ''}<ol class="pl-list">${day.items.map((x, k) => { const e = (x.ex && exStay(allEx().find(z => z.id === x.ex))) || matchEx(x.name) || { id: 'x' + k, name: x.name, muscle: x.muscle || '', equip: '' };
      return `<li>${thumb(e)}<span class="sp"><b class="exn" data-exn="${e.id}">${esc(e.name || x.name)}</b><span class="small pl-tgt">${esc(planTgt({ ...x, k: e.id && exType(e).k === 'kt' ? 'kt' : x.k }))}</span>${x.note ? `<span class="small mute">${esc(x.note)}</span>` : ''}</span></li>`; }).join('')}</ol>
      ${n.over || RO() ? '' : planDone(ymd(dateOf(di))) && isToday ? `<p class="small" style="margin:10px 0 0;color:var(--ok)">✓ ${L('Aaj ka workout ho gaya', 'Today\'s workout is done')}</p>` : `<button class="btn wide" data-a="plStart" data-di="${di}" type="button" style="margin-top:12px">${isToday ? L('Aaj ka workout shuru karo', 'Start today\'s workout') : L(`${DOW()[di]} wala workout abhi karo`, `Do ${DOW()[di]}'s workout now`)}</button>`}`;
  const pct = Math.round(Math.max(0, Math.min(n.weeks * 7, n.n + 1)) / (n.weeks * 7) * 100);
  return `<div class="card pl-card" id="plCard"><div class="pl-h"><span class="sp"><span class="small mute">${L('Training plan', 'Training plan')}</span><b class="pl-name">${esc(n.P.name || L('Coach ka plan', 'Coach plan'))}</b></span>
      <span class="pl-wk">${n.before ? `<small>${L('Shuru', 'Starts')}</small><b>${fmtDate(n.start)}</b>` : n.over ? `<small>${L('Plan', 'Plan')}</small><b>${L('Khatam', 'Ended')}</b>` : `<small>${L('Week', 'Week')}</small><b>${n.week}<i>/${n.weeks}</i></b>`}</span></div>
    <div class="pl-prog" aria-hidden="true"><span style="width:${n.before ? 0 : pct}%"></span></div>
    <p class="small mute" style="margin:6px 0 0">${fmtDate(n.start)} – ${fmtDate(n.end)}${n.over ? ' · ' + L('Abhinav naya plan bhejenge', 'Abhinav will send a new plan') : ''}</p>
    ${n.P.note ? `<p class="pl-note">💬 ${esc(n.P.note)}</p>` : ''}
    <div class="pl-strip" role="group" aria-label="${L('Hafte ke din', 'Days of the week')}">${strip}</div>
    <p class="pl-day-h"><b>${DOW()[di]}${isToday ? ' · ' + L('Aaj', 'Today') : ''}</b>${day.rest ? '' : ` · ${esc(day.name || '')}`}</p>${list}</div>`;
}
/* ---------- diet (PT Phase 1: A form, C client diet) ----------
   pt/{uid}/diet/form = { f, at, updatedAt } (the client's diet form), pt/{uid}/diet/current = the coach's plan:
   { name, note, start 'YYYY-MM-DD' (first send), ver, sentAt, tg: { kcal, p, c, f }, meals: [{ name, time, note, opts: [{ note, items: [{ n, q, u, kcal, p, c, f }] }] }] }.
   Meal ticks per day: pt/{uid}/dlog/{YYYY-MM-DD} = { ver, pick: { meal: option }, done: [meal…], n } and a copy on the phone (arclog_dl_<uid>). */
const dfDone = () => !!(PT && PT.dietForm && PT.dietForm.f);
const dlKey = () => 'arclog_dl_' + (USER && USER.uid);
let DL = null, DLU = '';
function dlAll() { if (!USER) return {}; if (DL && DLU === USER.uid) return DL; DLU = USER.uid; try { DL = JSON.parse(localStorage.getItem(dlKey()) || '{}') || {}; } catch (e) { DL = {}; } return DL; }
function dlMerge(cloud) { if (!cloud || !USER) return false; const A = dlAll(); let ch = false;
  for (const [k, v] of Object.entries(cloud)) { const o = A[k]; if (!o || !o.mine && (v.at || 0) > (o.at || 0) && !o.pend) { A[k] = { ...v }; ch = true; } }
  const old = ymd(new Date(Date.now() - 40 * 864e5)); for (const k of Object.keys(A)) if (k < old) { delete A[k]; ch = true; }
  if (ch) try { localStorage.setItem(dlKey(), JSON.stringify(A)); } catch (e) { } return ch; }
const dlGet = id => dlAll()[id] || null;
function dlPut(id, rec) { const A = dlAll(), n0 = LOGN; A[id] = { ...rec, at: Date.now(), pend: 1, mine: 1 }; try { localStorage.setItem(dlKey(), JSON.stringify(A)); } catch (e) { }
  if (window.cloudPT && window.cloudPT.dayLog) window.cloudPT.dayLog(id, rec).then(r => { if (LOGN === n0 && r !== 'queued' && A[id]) { delete A[id].pend; try { localStorage.setItem(dlKey(), JSON.stringify(A)); } catch (e) { } } }).catch(() => { }); }
const dtNum = v => Math.round(+v || 0);
const optSum = o => (o && Array.isArray(o.items) ? o.items : []).reduce((t, x) => ({ kcal: t.kcal + (+x.kcal || 0), p: t.p + (+x.p || 0), c: t.c + (+x.c || 0), f: t.f + (+x.f || 0) }), { kcal: 0, p: 0, c: 0, f: 0 });
const dtQty = x => { const q = +x.q; return q ? `${+q.toFixed(2)} ${x.u || ''}`.trim() : ''; };
const dtItems = o => (o && o.items || []).map(x => `${esc(x.n)}${dtQty(x) ? ` <span class="mute">${esc(dtQty(x))}</span>` : ''}`).join(' · ');
/* today's record: which option of each meal, which meals are done */
function dtDay(id = ymd(new Date())) { const D = PT && PT.diet, l = dlGet(id), same = l && l.ver === (D && D.ver);
  return { pick: same ? { ...(l.pick || {}) } : {}, done: same ? (l.done || []).slice() : [], n: D ? D.meals.length : 0, ver: D ? D.ver : 0 }; }
/* v159: the coach sent a changed diet during the day: today's ticks (and picked options) of the meals that stayed the same come along */
function dtCarry(from, to) {
  const id = ymd(new Date()), l = dlGet(id); if (!from || !to || !l || RO() || from.ver === to.ver || l.ver !== from.ver) return false;
  const key = m => JSON.stringify([m.name, (m.opts || []).map(o => (o.items || []).map(x => [x.n, +x.q || 0, x.u || '']))]), used = new Set(), done = [], pick = {};
  from.meals.forEach((m, i) => { const k = to.meals.findIndex((x, j) => !used.has(j) && key(x) === key(m)); if (k < 0) return; used.add(k);
    if ((l.done || []).includes(i)) done.push(k); if (l.pick && l.pick[i] != null) pick[k] = l.pick[i]; });
  if (!done.length && !Object.keys(pick).length) return false;
  dlPut(id, { ver: to.ver, pick, done: done.sort((a, b) => a - b), n: to.meals.length }); return true;
}
const dtPick = (d, mi) => { const m = PT.diet.meals[mi], k = +d.pick[mi] || 0; return m && m.opts && m.opts[k] ? k : 0; };
function dtEaten(d) { const D = PT.diet; let t = { kcal: 0, p: 0, c: 0, f: 0 }, plan = { kcal: 0, p: 0, c: 0, f: 0 };
  D.meals.forEach((m, i) => { const s = optSum((m.opts || [])[dtPick(d, i)]); for (const k in plan) plan[k] += s[k]; if (d.done.includes(i)) for (const k in t) t[k] += s[k]; }); return { t, plan }; }
/* share of planned meals ticked, from day `from` to `to` (YYYY-MM-DD, never past today, never before the diet started) */
function dietRange(from, to) {
  const D = PT && PT.diet; if (!D || !D.meals.length) return null;
  const start = /^\d{4}-\d{2}-\d{2}$/.test(D.start) ? D.start : ymd(new Date(D.sentAt || Date.now())), today = ymd(new Date());
  let done = 0, tot = 0; const d = new Date(from + 'T00:00:00');
  for (let i = 0; i < 7; i++, d.setDate(d.getDate() + 1)) { const id = ymd(d); if (id > to || id > today) break; if (id < start) continue;
    const l = dlGet(id), n = (l && l.n) || D.meals.length; tot += n; done += Math.min(n, l ? (l.done || []).length : 0); }
  return tot ? { pct: Math.round(done / tot * 100), done, tot } : null;
}
const dietWeekNow = () => { const s = sundayOf(); return dietRange(ymd(s), ymd(new Date())); };
const dietForCi = sunId => { const s = new Date(sunId + 'T00:00:00'); s.setDate(s.getDate() - 6); return dietRange(ymd(s), sunId); };
const dtSeenKey = () => 'arclog_dtseen_' + (USER && USER.uid);
const dtBar = (v, max) => `<i class="dt-fill" style="width:${Math.max(0, Math.min(100, max ? v / max * 100 : 0)).toFixed(1)}%"></i>`;
/* PT tab: today's diet */
function dietCardHtml() {
  const D = PT && PT.diet; if (!D || !D.meals.length) return '';
  let seen = 0; try { seen = +(localStorage.getItem(dtSeenKey()) || 0); localStorage.setItem(dtSeenKey(), String(D.sentAt || D.ver)); } catch (e) { }
  const d = dtDay(), { t, plan } = dtEaten(d), tg = D.tg || {}, wk = dietWeekNow(), ro = RO(), K = tg.kcal || dtNum(plan.kcal), P = tg.p || dtNum(plan.p);
  return `<div class="card dt-card" id="dtCard"><div class="row" style="align-items:center"><p class="h sp" style="margin:0">${L('Aaj ka diet', 'Today\'s diet')}</p>${(D.sentAt || D.ver) > seen ? `<span class="rp-new">${L('Naya plan', 'New plan')}</span>` : ''}</div>
    <p class="small mute" style="margin:2px 0 12px">${esc(D.name || L('Diet plan', 'Diet plan'))} · ${d.done.length}/${D.meals.length} ${L('meals ho gaye', 'meals done')}</p>
    <div class="dt-tot"><div><small>${L('Calories', 'Calories')}</small><p><b>${dtNum(t.kcal)}</b><span>/ ${dtNum(K)} kcal</span></p><span class="dt-track">${dtBar(t.kcal, K)}</span></div>
      <div><small>Protein</small><p><b>${dtNum(t.p)}</b><span>/ ${dtNum(P)} g</span></p><span class="dt-track p">${dtBar(t.p, P)}</span></div></div>
    <p class="small mute dt-cf">Carbs ${dtNum(t.c)}${tg.c ? '/' + dtNum(tg.c) : ''} g · Fat ${dtNum(t.f)}${tg.f ? '/' + dtNum(tg.f) : ''} g</p>
    ${D.note ? `<p class="pl-note" data-noi18n>${esc(D.note)}</p>` : ''}
    <div class="dt-meals">${D.meals.map((m, i) => { const k = dtPick(d, i), o = (m.opts || [])[k], s = optSum(o), on = d.done.includes(i), n = (m.opts || []).length;
      return `<div class="dt-m ${on ? 'done' : ''}"><button class="dt-tick" type="button" data-dm="${i}" aria-pressed="${on}" aria-label="${esc(m.name)}: ${on ? L('khaya, hatane ke liye dabao', 'eaten, tap to undo') : L('khaya to dabao', 'tap when eaten')}"${ro ? ' disabled' : ''}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></button>
        <div class="sp"><div class="dt-mh"><b data-noi18n>${esc(m.name)}</b>${m.time ? `<span class="small mute">${esc(t12(m.time))}</span>` : ''}</div>
          <p class="dt-items" data-noi18n>${dtItems(o) || '—'}</p><p class="dt-mac">${dtNum(s.kcal)} kcal · ${dtNum(s.p)} g protein</p>
          ${o && o.note ? `<p class="dt-mn" data-noi18n>${esc(o.note)}</p>` : ''}${m.note ? `<p class="dt-mn" data-noi18n>${esc(m.note)}</p>` : ''}
          ${n > 1 ? `<button class="dt-sw" type="button" data-ds="${i}"${ro ? ' disabled' : ''}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 7h12l-3-3M17 17H5l3 3"/></svg>${L(`Option ${k + 1}/${n} · badlo`, `Option ${k + 1}/${n} · swap`)}</button>` : ''}</div></div>`; }).join('')}</div>
    ${wk ? `<p class="small dt-wk">${L('Is hafte (Sunday se)', 'This week (from Sunday)')}: <b>${wk.pct}%</b> ${L('meals', 'meals')} ✓ <span class="mute">(${wk.done}/${wk.tot})</span></p>` : ''}</div>`;
}
function dietTick(mi) {
  if (RO() || !PT || !PT.diet) return; const id = ymd(new Date()), d = dtDay(id);
  d.done = d.done.includes(mi) ? d.done.filter(x => x !== mi) : [...d.done, mi].sort((a, b) => a - b);
  dlPut(id, d); keepScroll();
  if (d.done.includes(mi) && d.done.length === d.n) toast(L('Aaj ke saare meals ho gaye ✓', 'All of today\'s meals done ✓'), 'ok');
}
function dietSwap(mi) {
  if (RO() || !PT || !PT.diet) return; const m = PT.diet.meals[mi]; if (!m) return; const id = ymd(new Date()), d = dtDay(id), cur = dtPick(d, mi);
  modal(`<p class="h">${esc(m.name)}: ${L('option chuno', 'pick an option')}</p><p class="small mute" style="margin:-4px 0 12px">${L('Abhinav ne jo options diye hain, unme se jo aaj khaoge wo chuno.', 'Pick the one you will eat today, from the options your coach gave.')}</p>
    <div class="dt-opts">${m.opts.map((o, k) => { const s = optSum(o); return `<button class="dt-opt ${k === cur ? 'on' : ''}" type="button" data-op="${k}" aria-pressed="${k === cur}"><span class="dt-on">Option ${k + 1}${k === cur ? ' ✓' : ''}</span>
      <span class="dt-items" data-noi18n>${dtItems(o) || '—'}</span><span class="dt-mac">${dtNum(s.kcal)} kcal · ${dtNum(s.p)} g protein · C ${dtNum(s.c)} g · F ${dtNum(s.f)} g</span>${o.note ? `<span class="dt-mn" data-noi18n>${esc(o.note)}</span>` : ''}</button>`; }).join('')}</div>
    <button class="btn alt wide" data-a="x" type="button" style="margin-top:10px">${L('Band karo', 'Close')}</button>`, (e, close) => {
      const b = e.target.closest('[data-op]'); if (b) { const k = +b.dataset.op; close(); if (k === cur) return; d.pick[mi] = k; dlPut(id, d); keepScroll(); toast(L(`${m.name}: option ${k + 1} chuna ✓`, `${m.name}: option ${k + 1} picked ✓`), 'ok'); return; }
      if (e.target.closest('[data-a=x]')) close(); });
}
/* Workout page: a short line for today's diet */
function dietBarHtml() {
  if (!isPT() || RO() || !PT || !PT.diet || !PT.diet.meals.length) return '';
  const D = PT.diet, d = dtDay(), { t } = dtEaten(d), all = d.done.length === D.meals.length;
  return `<div class="pl-bar dt-bar ${all ? 'done' : ''}"><span class="pl-ic" aria-hidden="true">${UIC.diet}</span><span class="sp"><b>${L('Aaj ka diet', 'Today\'s diet')} · ${d.done.length}/${D.meals.length} meals${all ? ' ✓' : ''}</b><span>${dtNum(t.kcal)}${D.tg && D.tg.kcal ? ' / ' + dtNum(D.tg.kcal) : ''} kcal · ${dtNum(t.p)}${D.tg && D.tg.p ? ' / ' + dtNum(D.tg.p) : ''} g protein</span></span><button class="btn alt sm" data-a="dtGo" type="button">${L('Kholo', 'Open')}</button></div>`;
}
$('view').addEventListener('click', e => { const b = e.target.closest('[data-a=dtGo]'); if (!b || tab !== 'workout' || S.active) return; e.stopPropagation();
  ptGo('diet'); toCard('dtCard'); }, true);
/* PT tab: the diet form card (fill / the filled form) */
function dietFormCardHtml(ro) {
  if (!ptSubmitted()) return '';
  if (!dfDone()) return ro ? '' : `<div class="card dt-fcard due"><p class="h" style="margin-top:0">${L('Diet form bharo', 'Fill the diet form')}</p>
    <p class="small mute" style="margin:0 0 10px">${L('Aap kya khate ho, kab khate ho, kya nahi khate. 3-4 minute. Isi se Abhinav aapka diet plan banayenge.', 'What you eat, when, and what you avoid. 3-4 minutes. Abhinav makes your diet plan from this.')}</p>
    ${ptDraftSign('diet')}<button class="btn wide" data-a="go-diet" type="button">${ptBtnTxt('diet', L('Diet form bharo', 'Fill the diet form'))}</button></div>`;
  const f = PT.dietForm.f, lab = (k, v) => esc(ptLab(k, v)), many = (k, arr) => !arr || !arr.length || arr.includes('none') ? L('Kuch nahi', 'None') : esc(arr.map(x => ptLab(k, x)).join(', '));
  return `<div class="card dt-fcard"><div class="row" style="align-items:center;margin-bottom:10px"><p class="h sp" style="margin:0">${L('Mera diet form', 'My diet form')}</p>${ro ? '' : `<button class="btn alt sm" data-a="go-diet" type="button">${ptBtnTxt('diet', 'Edit')}</button>`}</div>${ro ? '' : ptDraftSign('diet')}
    <div class="pf-tags"><span class="pf-tag on">${lab('dDiet', f.diet)}</span></div><div class="pf-tags pf-more"><span class="pf-tag">${f.meals} ${L('meals / din', 'meals / day')}</span><span class="pf-tag">${L('Workout', 'Workout')}: ${lab('dTrain', f.trainTime)}</span><span class="pf-tag">${lab('cook', f.cook)}</span><span class="pf-tag">${L('Budget', 'Budget')}: ${lab('budget', f.budget)}</span></div>
    <div class="pf-rows pf-wide"><div class="pf-row ${!f.avoid || f.avoid.includes('none') ? 'ok' : 'warn'}"><span class="pf-dot" aria-hidden="true"></span><span class="pf-k">${L('Nahi khate', 'Avoid')}</span><span class="pf-v">${many('avoid', f.avoid)}${f.avoidNote ? `<small>${esc(f.avoidNote)}</small>` : ''}</span></div>
      <div class="pf-row ok"><span class="pf-dot" aria-hidden="true"></span><span class="pf-k">${L('Supplements', 'Supplements')}</span><span class="pf-v">${many('supps', f.supps)}</span></div>
      <div class="pf-row ok"><span class="pf-dot" aria-hidden="true"></span><span class="pf-k">${L('Bahar ka khana', 'Eating out')}</span><span class="pf-v">${lab('outside', f.outside)}</span></div>
      <div class="pf-row ok"><span class="pf-dot" aria-hidden="true"></span><span class="pf-k">${L('Routine', 'Routine')}</span><span class="pf-v">${L('Uthna', 'Wake')} ${esc(t12(f.wake))} · ${L('sona', 'sleep')} ${esc(t12(f.sleep))}<small>${L('Paani', 'Water')} ${f.water} L · ${L('chai / coffee', 'tea / coffee')} ${f.tea} ${L('cup', 'cups')}</small></span></div></div></div>`;
}
/* the diet form (A): its own form, after the assessment */
function vPTDiet() {
  if (!PT) return ptLoading();
  const D = ptDraft('diet'), v = D.v, edit = dfDone();
  view.innerHTML = `${backBtn(edit ? L('Diet form edit karo', 'Edit diet form') : 'Diet form')}
    <p class="small mute" style="margin:-4px 0 14px">${L('Sab sawaal zaroori hain, "zaroori nahi" wale chhod sakte ho. Jaisa sach me khate ho waisa likho, isi se plan banega.', 'All questions are needed except the ones marked optional. Write what you really eat; the plan is made from this.')}</p>${ptDraftNote(D)}
    <form class="pt-form" id="ptF" novalidate>
    <fieldset class="card"><legend class="h">${L('Khana', 'Food')}</legend>
      <p class="l">${L('Aap kya khate ho?', 'What do you eat?')}</p>${chips('diet', PTO.dDiet, v.diet)}${fErr('diet')}
      <p class="l">${L('Din me kitni baar khate ho?', 'How many times a day do you eat?')}</p>${chips('meals', [2, 3, 4, 5, 6], v.meals, false, 'num')}${fErr('meals')}
      <label class="l" for="dfDay">${L('Ek normal din me kya kya khate ho? Subah se raat tak, time ke saath', 'What do you eat on a normal day? Morning to night, with times')}</label>
      <textarea class="in" id="dfDay" data-f="dayFood" rows="5" maxlength="800" placeholder="${L('Jaise: 8 baje chai + 2 biscuit, 10 baje 2 paratha + dahi, 2 baje dal chawal sabzi, 5 baje chai + namkeen, 9 baje 3 roti sabzi', 'E.g. 8 am tea + 2 biscuits, 10 am 2 parathas + curd, 2 pm dal rice sabzi, 5 pm tea + namkeen, 9 pm 3 rotis + sabzi')}">${esc(v.dayFood)}</textarea>${fErr('dayFood')}
      <label class="l" for="dfLk">${L('Pasand ka khana', 'Foods you like')} <span class="mute small">(${L('zaroori nahi', 'optional')})</span></label>
      <textarea class="in" id="dfLk" data-f="likes" rows="2" maxlength="300" placeholder="${L('Jaise: paneer, rajma, poha, dosa', 'E.g. paneer, rajma, poha, dosa')}">${esc(v.likes)}</textarea></fieldset>
    <fieldset class="card"><legend class="h">${L('Jo nahi khate', 'What you avoid')}</legend>
      <p class="l">${L('Allergy ya jo cheez nahi khate', 'Allergies or foods you don\'t eat')} <span class="mute small">(${L('ek se zyada chun sakte ho', 'pick all that apply')})</span></p>${chips('avoid', PTO.avoid, v.avoid, true)}
      <textarea class="in" id="dfAv" data-f="avoidNote" rows="2" maxlength="300" placeholder="${L('Detail likho: jaise doodh se pet kharab, mushroom pasand nahi', 'Details: e.g. milk upsets my stomach, I don\'t like mushrooms')}" aria-label="${L('Jo nahi khate uski detail', 'Details')}">${esc(v.avoidNote)}</textarea>${fErr('avoid')}</fieldset>
    <fieldset class="card"><legend class="h">${L('Routine', 'Routine')}</legend>
      <div class="he-two"><div><label class="l" for="dfWk_h">${L('Uthne ka time', 'Wake-up time')}</label>${tp12('id="dfWk" data-f="wake"', v.wake, L('Uthne ka time', 'Wake-up time'))}</div>
        <div><label class="l" for="dfSl_h">${L('Sone ka time', 'Bedtime')}</label>${tp12('id="dfSl" data-f="sleep"', v.sleep, L('Sone ka time', 'Bedtime'), 5, true)}</div></div>${fErr('wake')}
      <p class="l">${L('Workout kab karte ho?', 'When do you work out?')}</p>${chips('trainTime', PTO.dTrain, v.trainTime)}${fErr('trainTime')}
      <p class="l">${L('Khana kaun banata hai?', 'Who cooks your food?')}</p>${chips('cook', PTO.cook, v.cook, false, 'col')}${fErr('cook')}
      <p class="l">${L('Bahar ka khana kitni baar?', 'How often do you eat out?')}</p>${chips('outside', PTO.outside, v.outside, false, 'col')}${fErr('outside')}
      <p class="l">${L('Diet ka budget', 'Food budget')}</p>${chips('budget', PTO.budget, v.budget)}${fErr('budget')}</fieldset>
    <fieldset class="card"><legend class="h">${L('Paani, chai, supplements', 'Water, tea, supplements')}</legend>
      <div class="he-two"><div><label class="l" for="dfWt">${L('Paani (litre / din)', 'Water (litres / day)')}</label><input class="in" id="dfWt" data-f="water" type="number" inputmode="decimal" min="0.5" max="8" step="0.5" placeholder="${L('Jaise 2.5', 'E.g. 2.5')}" value="${esc(v.water)}"></div>
        <div><label class="l" for="dfTe">${L('Chai / coffee (cup / din)', 'Tea / coffee (cups / day)')}</label><input class="in" id="dfTe" data-f="tea" type="number" inputmode="numeric" min="0" max="15" placeholder="${L('Jaise 2', 'E.g. 2')}" value="${esc(v.tea)}"></div></div>${fErr('water')}${fErr('tea')}
      <p class="l">${L('Abhi koi supplement lete ho?', 'Any supplements now?')}</p>${chips('supps', PTO.supps, v.supps, true)}
      <textarea class="in" id="dfSu" data-f="suppNote" rows="2" maxlength="300" placeholder="${L('Brand ya kitna lete ho (zaroori nahi)', 'Brand or how much (optional)')}" aria-label="Supplement detail">${esc(v.suppNote)}</textarea>${fErr('supps')}
      <label class="l" for="dfNt">${L('Kuch aur batana hai?', 'Anything else?')} <span class="mute small">(${L('zaroori nahi', 'optional')})</span></label>
      <textarea class="in" id="dfNt" data-f="note" rows="2" maxlength="400" placeholder="${L('Jaise: Tuesday vrat, meetha bahut pasand, raat ko late khata hoon', 'E.g. fast on Tuesdays, sweet tooth, I eat late at night')}">${esc(v.note)}</textarea></fieldset>
    <button class="btn wide pt-cta" data-a="ptSave" type="button">${edit ? L('Changes save karo', 'Save changes') : L('Diet form bhejo', 'Send diet form')}</button></form>`;
  ptWire();
}

/* ---------- the PT tab ---------- */
const PT_IC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4h6v3H9zM7 5.5H5.5v15h13v-15H17"/><path d="M9 13l2 2 4-4"/></svg>';
const backBtn = (t, right = '') => `<div class="row" style="align-items:center;margin-bottom:12px"><button class="icon-btn" data-a="back" type="button" aria-label="Wapas"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg></button><p class="h sp" style="margin:0">${t}</p>${right}</div>`;
function vPT() {
  if (!(ACC && ACC.admin)) ptLoad();
  /* v106: after a reload the PT data may still be loading: wait for it instead of dropping the form / page that was open */
  if (!PT && isPT() && (PTSUB(sub) || /^p-\w+$/.test(sub || ''))) return ptLoading();
  if (PTSUB(sub) && (!isPT() || RO())) sub = null;
  if (sub === 'ci' && !(ciDue() || ptThisCi())) sub = null;
  if (sub === 'diet' && PT && !ptSubmitted()) sub = null;
  if (sub === 'meas' && (!PT || !ptSubmitted())) sub = null;
  if (!PTSUB(sub) && PTD) ptLeave();
  if (sub === 'form') return vPTForm();
  if (sub === 'diet') return vPTDiet();
  if (sub === 'ci') return vPTCi();
  if (sub === 'meas') return vPTMeas();
  if (!isPT()) return vPTOpt();
  const pg = /^p-(\w+)$/.exec(sub || ''); if (pg && PT_PAGES[pg[1]] && PT && ptSubmitted()) return vPTPage(pg[1]);
  return vPTHome();
}
function ptLoading() { view.innerHTML = `<div class="sk" role="status" aria-label="PT ki details aa rahi hain…"><i style="height:64px;width:62%"></i><div style="display:grid;grid-template-columns:1fr 1fr;gap:12px"><i style="height:172px"></i><i style="height:172px"></i></div><i style="height:96px"></i><i style="height:150px"></i></div>`; view.onclick = null; }
/* not a PT client: what PT is, and the request */
function vPTOpt() {
  const admin = ACC && ACC.admin, was = !!(PT && PT.doc && PT.doc.a), req = PT && PT.doc && PT.doc.requestAt && PT.doc.requestAt > ((ACC && ACC.ptAt) || 0) ? PT.doc.requestAt : 0;
  if (!admin && !PT) return ptLoading();
  view.innerHTML = `<section class="pt-hero photo"><h1 class="pt-title">Personal<br>Training</h1>
      <p>Abhinav aapke goal, body aur schedule ke hisaab se har hafte aapka plan banayenge, aur har Sunday aapka haal poochenge.</p></section>
    <div class="card pt-coach-mini">${coachAv('sm')}<div class="sp"><div class="pt-cm-top"><b>Abhinav Vyas</b><span class="pt-cm-badge">COACH</span></div><span class="pt-cm-sub">${L('Personal Trainer · Arc Log', 'Personal Trainer · Arc Log')}</span><span class="pt-cm-meta">${L('Weekly custom plans · Sunday check-ins', 'Weekly custom plans · Sunday check-ins')}</span></div></div>
    <div class="card"><p class="h" style="margin-top:0">${L('PT me kya milega', "What's included in PT")}</p><div class="pt-feats">
      <div class="pt-feat"><span class="pt-fi">${UIC.lift}</span><div><b>${L('Custom Workout Plan', 'Custom Workout Plan')}</b><span>${L('Aapke goal, level, equipment aur injury ke hisaab se tailored weekly training plan.', 'Tailored weekly training plan built around your goal, level, gear and injuries.')}</span></div></div>
      <div class="pt-feat"><span class="pt-fi">${UIC.diet}</span><div><b>${L('Custom Diet Plan + Meal Tracker', 'Custom Diet Plan + Meal Tracker')}</b><span>${L('Daily meals tick karo, options badlo aur diet PDF ek tap me download karo.', 'Check off daily meals, swap options and export your diet PDF in one tap.')}</span></div></div>
      <div class="pt-feat"><span class="pt-fi">${UIC.list}</span><div><b>${L('Har Sunday Check-in', 'Weekly Sunday Check-in')}</b><span>${L('Weight, energy aur feedback review — usi se agle hafte ka target update.', 'Weight, energy and feedback review to tune next week’s plan.')}</span></div></div>
      <div class="pt-feat"><span class="pt-fi">${UIC.prog}</span><div><b>${L('Progress, Milestones & Reports', 'Progress, Milestones & Reports')}</b><span>${L('Consistency ring, body measurements aur monthly coach report cards.', 'Consistency ring, body measurements and monthly coach report cards.')}</span></div></div>
      <div class="pt-feat"><span class="pt-fi">${UIC.head}</span><div><b>${L('Direct Coach Support', 'Direct Coach Support')}</b><span>${L('Abhinav ke direct notes aur WhatsApp guidance jab bhi zaroorat ho.', 'Direct coach notes and WhatsApp support from Abhinav whenever needed.')}</span></div></div>
    </div></div>
    <div class="card pt-how"><p class="h" style="margin-top:0">Kaise chalta hai</p><ol class="pt-steps">
      <li><b>Apply karo</b><span>Neeche "Apply for PT" dabao. Abhinav aapse WhatsApp par baat karenge.</span></li>
      <li><b>PT on hoga</b><span>Abhinav aapke account me PT chalu karenge.</span></li>
      <li><b>Assessment form</b><span>Goal, level, injury, diet, neend. Hinglish ya English, jaise chaho likho.</span></li>
      <li><b>Har Sunday check-in</b><span>Weight, energy aur feedback. Usi se agle hafte ka plan.</span></li></ol></div>
    ${admin ? `<div class="card"><p class="small mute" style="margin:0">Aap admin ho. Clients ki PT requests aur forms admin app me dikhte hain.</p></div>`
      : req ? `<div class="card pt-sent"><p class="h" style="margin-top:0">✓ PT ke liye apply kar diya</p><p class="small mute" style="margin:0 0 10px">${accDate(req)} ko bheji. Abhinav PT on karenge to isi tab me form khul jayega.</p>${waBtn('pt')}</div>`
      : `<div class="card">${was ? '<p class="small" style="margin:0 0 4px;color:var(--yel)">Aapka PT abhi band hai. Dobara shuru karna ho to apply karo, purana form saath rahega.</p>' : ''}<label class="l" for="ptRq" style="margin-top:0">Kuch batana hai? <span class="mute">(zaroori nahi)</span></label>
        <textarea class="in" id="ptRq" rows="2" maxlength="300" placeholder="Jaise: weight kam karna hai, subah time milta hai"></textarea>
        <p class="small pt-err" id="ptRqErr" role="alert"></p>
        <div class="pt-acts"><button class="btn wide" data-a="ptReq" type="button">Apply for PT</button>${waBtn('pt', 'alt')}</div></div>`}`;
  view.onclick = async e => { const b = e.target.closest('[data-a=ptReq]'); if (!b) return;
    const note = ($('ptRq').value || '').trim(); b.disabled = true; b.textContent = 'Bhej rahe hain…'; const n0 = LOGN;
    try { await window.cloudPT.request(note, 'app'); if (LOGN !== n0) return; PT = { ...(PT || { uid: USER.uid, checks: [] }), at: Date.now(), err: false, doc: { ...((PT && PT.doc) || {}), requestAt: Date.now(), requestNote: note } }; ptKeep(); toast('PT ke liye apply ho gaya ✓'); render(); }
    catch (x) { b.disabled = false; b.textContent = 'Apply for PT'; $('ptRqErr').textContent = 'Request nahi gayi. Internet check karke dobara try karo.'; } };
}
/* PT client: form first, then the check-in, this week and the form summary */
function vPTHome() {
  if (!PT) return ptLoading();
  const ro = RO();
  if (!ptSubmitted()) {
    view.innerHTML = `<section class="pt-hero on photo run"><span class="pt-on">PT chalu hai ✓</span><h1 class="pt-title">Pehle aapko<br>jaan lein</h1>
        <p>Ek chhota form: goal, level, schedule, injury aur diet. Isi se Abhinav aapka pehla plan banayenge. Hinglish ya English, jaise chaho likho.</p></section>
      ${PT.err ? '<div class="card"><p class="small" style="margin:0;color:var(--yel)">Internet nahi mila, isliye purana form check nahi ho paya. Net on karke PT tab dobara kholo.</p></div>' : ''}
      ${PT.err ? '' : coachCard()}
      ${ro ? `<div class="card"><p class="small mute" style="margin:0 0 10px">Plan khatam ho gaya hai, isliye abhi form nahi bhar sakte.</p>${waBtn('renew')}</div>` : (ptDraftSign('form') + `<button class="btn wide pt-cta" data-a="go-form" type="button">${ptDraftGet('form') ? L('Form poora karke bhejo', 'Finish and send the form') : 'Assessment form bharo'}</button><button class="btn alt wide pt-tourb" data-a="ptTour" type="button">${L('▶ PT tour dekho', '▶ Watch the PT tour')}</button>`)}`;
    view.onclick = e => { if (e.target.closest('[data-a=go-form]')) return go('pt', 'form'); const b = e.target.closest('[data-a]'); if (!b) return;
      if (b.dataset.a === 'ccW') return go('history', b.dataset.id); if (b.dataset.a === 'ccAll') return cnSheet(); if (b.dataset.a === 'ccWel') return welcomeSheet(); if (b.dataset.a === 'ptTour') return tourStart('pt'); };
    return;
  }
  const o = ptCtx();
  setTimeout(msCheck, 500);
  view.innerHTML = ptHomeHtml(o);
  view.onclick = ptClick;
}
/* v105: the PT section is one simple home (to-dos, two big buttons Workout / Diet, three small ones Progress / Reports / Coach)
   and each button opens its own page (sub 'p-wk', 'p-diet', 'p-prog', 'p-rep', 'p-coach'; back returns to the home) */
function ptCtx() {
  const ro = RO(), a = PT.doc.a, sun = sundayOf(), next = new Date(sun); next.setDate(sun.getDate() + 7);
  const mine = ptThisCi(), due = ciDue(), first = PT.doc.submittedAt >= sun.getTime();
  const wk = S.workouts.filter(w => w.start >= sun.getTime()), runs = S.runs.filter(r => r.date >= ymd(sun)), km = runs.reduce((s, r) => s + (+r.km || 0), 0);
  const tgt = weekGoal(), done = new Set(wk.map(w => ymd(new Date(w.start)))).size;
  const ciCard = due ? `<div class="card pt-ci due"><p class="h" style="margin-top:0">Is hafte ka check-in baaki</p><p class="small mute" style="margin:0 0 10px">Sunday ${ptDay(ymd(sun))} ka. Weight, energy aur feedback, 2 minute.</p>${ptDraftSign('ci')}<button class="btn wide" data-a="go-ci" type="button">${ptDraftGet('ci') ? L('Check-in poora karke bhejo', 'Finish and send the check-in') : 'Check-in bharo'}</button></div>`
    : mine ? `<div class="card pt-ci"><div class="row" style="align-items:center"><span class="sp"><b>✓ Is Sunday ka check-in ho gaya</b><br><span class="small mute">Agla check-in: Sunday, ${ptDay(ymd(next))}</span></span>${ro ? '' : `<button class="btn alt sm" data-a="go-ci" type="button">${ptBtnTxt('ci', 'Edit')}</button>`}</div>${ro ? '' : ptDraftSign('ci')}</div>`
    : `<div class="card pt-ci"><b>Agla check-in: Sunday, ${ptDay(ymd(first ? next : sun))}</b><p class="small mute" style="margin:4px 0 0">${first ? 'Form isi hafte bhara hai, pehla check-in agle Sunday.' : ''}</p></div>`;
  return { ro, a, ciCard, hist: PT.checks.slice().reverse(), tgt, done, runs, km, due };
}
const PT_PAGES = { wk: [UIC.lift, 'Workout', 'Workout'], diet: [UIC.diet, 'Diet', 'Diet'], prog: [UIC.prog, 'Progress', 'Progress'], rep: [UIC.rep, 'Reports', 'Reports'], coach: [UIC.chat, 'Coach', 'Coach'] };
function ptWkLine() {
  const n = planNow(); if (!n) return L('Plan jald aa raha hai', 'Plan coming soon');
  if (n.before) return L(`Plan ${ptDay(n.P.start)} se shuru`, `Plan starts ${ptDay(n.P.start)}`);
  if (n.over) return L('Naya plan aa raha hai', 'New plan coming');
  const d = n.day; if (d.rest) return L('Aaj rest day 😴', 'Rest day today 😴');
  if (planDone(ymd(new Date()))) return L('Aaj ka ho gaya ✓', 'Done for today ✓');
  return `${L('Aaj', 'Today')}: ${esc(d.name || 'Workout')}<span class="nw ln">${d.items.length} ${d.items.length === 1 ? 'exercise' : 'exercises'}</span>`;
}
function ptDietLine() {
  const D = PT && PT.diet; if (!D || !D.meals.length) return dfDone() ? L('Plan jald aa raha hai', 'Plan coming soon') : L('Pehle diet form bharo', 'Fill the diet form first');
  const d = dtDay(); return L(`Aaj ${d.done.length}/${D.meals.length} meals ✓`, `Today ${d.done.length}/${D.meals.length} meals ✓`);
}
function ptHomeHtml(o) {
  const { ro, tgt, done, runs, km } = o, end = planEndTxt();
  /* everything the client still has to do sits in one short list; each row opens its own form */
  const sun = sundayOf(), dr = k => ptDraftHint(k);
  const todo = ro ? [] : [
    !dfDone() && ['go-diet', L('Diet form bharo', 'Fill the diet form'), L('Aap kya khate ho, 3-4 minute', 'What you eat, 3-4 minutes') + dr('diet'), ptDraftGet('diet') ? L('Poora karo', 'Finish') : L('Bharo', 'Fill in'), 'diet'],
    o.due && ['go-ci', L('Is hafte ka check-in', "This week's check-in"), L(`Sunday ${ptDay(ymd(sun))} ka · 2 minute`, `For Sunday ${ptDay(ymd(sun))} · 2 minutes`) + dr('ci'), ptDraftGet('ci') ? L('Poora karo', 'Finish') : L('Bharo', 'Fill in'), 'ci'],
    measDue() && ['go-meas', L(`${monShort(ym())} ke measurements`, `${monShort(ym())} measurements`), L('Weight aur waist, 2 minute', 'Weight and waist, 2 minutes') + dr('meas'), ptDraftGet('meas') ? L('Poora karo', 'Finish') : L('Bharo', 'Fill in'), 'meas']].filter(Boolean);
  const todoHtml = todo.length ? `<div class="card pt-todo"><p class="h" style="margin:0 0 4px">${L('Aapke kaam', 'Your to-do')} <span class="td-n">${todo.length}</span></p>
      ${todo.map(([act, t, sub, btn, kind]) => { const h = ptDraftHint(kind), line = h ? sub.replace(h, '') : sub; return `<div class="td-row${h ? ' has-dr' : ''}"><span class="sp"><b>${t}</b><span class="small mute">${line}</span>${h}</span><button class="btn sm${h ? ' dr' : ''}" data-a="${act}" type="button">${btn}</button></div>`; }).join('')}</div>` : '';
  const N = cnList(), cnNew = !!N[0] && N[0].at > lsNum('arclog_cnseen_' + USER.uid);
  const R = (PT && PT.reports) || {}, repCount = Object.values(R).filter(r => r && r.text).length;
  const lastMs = (PT && PT.meas || []).slice().sort((a, b) => a.id < b.id ? 1 : -1)[0];
  const sSub = {
    prog: lastMs && lastMs.weightKg ? `${kg(lastMs.weightKg)} kg` : L('Stats & body', 'Stats & body'),
    rep: ptRepNew() ? L('Nayi report!', 'New report!') : (repCount ? L(`${repCount} reports`, `${repCount} reports`) : L('Check-ins', 'Check-ins')),
    coach: cnNew ? L('Naya note!', 'New note!') : 'Abhinav'
  };
  const big = k => { const [ic, hi, en] = PT_PAGES[k]; return `<button class="ptt ptt-${k}" data-pgo="${k}" type="button"><span class="ptt-ic" aria-hidden="true">${ic}</span><b>${L(hi, en)}</b><small>${k === 'wk' ? ptWkLine() : ptDietLine()}</small><span class="ptt-go">${L('Kholo', 'Open')} ›</span></button>`; };
  const small = (k, dot) => { const [ic, hi, en] = PT_PAGES[k]; const av = `<span class="ptt-sib" aria-hidden="true">${ic}</span>`;
    return `<button class="ptt-s s-${k}${dot ? ' has-new' : ''}" data-pgo="${k}" type="button">${av}<b>${L(hi, en)}</b><small>${sSub[k]}</small>${dot ? `<i class="pt-tdot" aria-label="${L('naya', 'new')}"></i>` : ''}</button>`; };
  return `<section class="pt-hero on slim"><h1 class="pt-title">Mera PT<span class="pt-tick" role="img" aria-label="${L('PT chalu hai', 'PT is on')}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span></h1>
      <p class="pt-sub">${L('Coach', 'Coach')}: <b>Abhinav</b>${end ? ` · ${esc(end)}` : ''}</p></section>
    ${ro ? `<div class="card"><p class="small mute" style="margin:0 0 10px">Plan khatam ho gaya hai. Purani details dekh sakte ho, naya check-in plan renew hone par.</p>${waBtn('renew')}</div>` : ''}
    <div class="ptt-big">${big('wk')}${big('diet')}</div>
    <div class="ptt-row">${small('prog')}${small('rep', ptRepNew())}${small('coach', cnNew)}</div>
    ${todoHtml}
    <div class="card pt-wkc"><div class="row" style="align-items:center"><p class="h sp" style="margin:0">${L('Is hafte', 'This week')}</p><span class="small"><b>${done}</b> / ${tgt} ${L('din workout', 'workout days')}${runs.length ? ` · <b>${kg1(km)}</b> km` : ''}</span></div>
      <div class="pt-week">${Array.from({ length: Math.max(tgt, done) }, (_, i) => `<span class="${i < done ? 'on' : ''}"></span>`).join('')}</div></div>
    ${o.due ? '' : o.ciCard}
    ${ro ? '' : `<button class="linkb pt-tourb" data-a="ptTour" type="button">${L('▶ PT kaise chalta hai, tour dekho', '▶ How PT works: watch the tour')}</button>`}`;
}
/* one PT page (Workout / Diet / Progress / Reports / Coach) with a back button */
function vPTPage(k) {
  const o = ptCtx(), [, hi, en] = PT_PAGES[k];
  if (k === 'prog') setTimeout(msCheck, 500);
  const right = k === 'wk' && planNow()
    ? `<button class="btn alt sm pdf-btn" data-a="ptPdf" data-pk="train" type="button" aria-label="${L('Training plan PDF download karo', 'Download training plan PDF')}">${PDF_DL_IC}<span>PDF</span></button>`
    : k === 'diet' && PT && PT.diet && PT.diet.meals && PT.diet.meals.length
    ? `<button class="btn alt sm pdf-btn" data-a="ptPdf" data-pk="diet" type="button" aria-label="${L('Diet plan PDF download karo', 'Download diet plan PDF')}">${PDF_DL_IC}<span>PDF</span></button>`
    : '';
  view.innerHTML = backBtn(L(hi, en), right) + `<div id="ptSec">${ptSecHtml(k, o)}</div>`;
  view.onclick = ptClick;
}
function ptClick(e) {
  if (e.target.closest('[data-a=back]')) return history.back();
  const g = e.target.closest('[data-pgo]'); if (g) return go('pt', 'p-' + g.dataset.pgo);
  const d = e.target.closest('[data-pld]'); if (d) { PLDAY = +d.dataset.pld; return keepScroll(); }
  const t = e.target.closest('[data-dm],[data-ds]'); if (t) return t.dataset.dm != null ? dietTick(+t.dataset.dm) : dietSwap(+t.dataset.ds);
  const ms = e.target.closest('[data-ms]'); if (ms) { MSEL = ms.dataset.ms; return keepScroll(); }
  const b = e.target.closest('[data-a]'); if (!b) return; if (b.dataset.a === 'go-form') go('pt', 'form'); if (b.dataset.a === 'go-ci') go('pt', 'ci'); if (b.dataset.a === 'go-diet') go('pt', 'diet'); if (b.dataset.a === 'go-meas') go('pt', 'meas'); if (b.dataset.a === 'plStart') planStart(+b.dataset.di);
  if (b.dataset.a === 'ccW') return go('history', b.dataset.id);
  if (b.dataset.a === 'ccAll') return cnSheet();
  if (b.dataset.a === 'ccWel') return welcomeSheet();
  if (b.dataset.a === 'ptTour') return tourStart('pt');
  if (b.dataset.a === 'ptPdf') return exportPlanPdf(b.dataset.pk);
  if (b.dataset.a === 'rmPrev' || b.dataset.a === 'rmNext') { RMON += b.dataset.a === 'rmPrev' ? -1 : 1; return keepScroll(); }
}
/* open one PT page from anywhere ('today' = the PT home) */
function ptGo(sec) { if (sec === 'plan') sec = 'wk'; if (!PT_PAGES[sec]) return go('pt'); go('pt', 'p-' + sec); }
function ptRepNew() { const R = (PT && PT.reports) || {}, ts = Object.values(R).filter(r => r && r.text).map(r => r.at || 0); return ts.length > 0 && Math.max(...ts) > lsNum('arclog_rpseen_' + (USER && USER.uid)); }
function ptSecHtml(PTSEC, o) {
  const { ro, a, hist } = o;
  /* v102: training and diet on their own pages; each ends with the form it was made from */
  if (PTSEC === 'wk') { const pl = planCardHtml();
    return (pl || `<div class="card pt-empty"><span aria-hidden="true">🏋️</span><p class="small mute" style="margin:0">${L('Abhinav aapka training plan bana rahe hain. Plan aate hi yahan dikhega: har din ke exercises, sets aur target.', 'Abhinav is making your training plan. It shows here as soon as it is ready: each day\'s exercises, sets and targets.')}</p></div>`) + ptFormCard(a, ro); }
  if (PTSEC === 'diet') { const dt = dietCardHtml();
    return (dt || `<div class="card pt-empty"><span aria-hidden="true">${UIC.diet}</span><p class="small mute" style="margin:0">${dfDone() ? L('Abhinav aapka diet plan bana rahe hain. Plan aate hi yahan dikhega.', 'Abhinav is making your diet plan. It shows here as soon as it is ready.') : L('Pehle neeche diet form bharo. Usi se Abhinav aapka diet plan banayenge.', 'First fill the diet form below. Abhinav makes your diet plan from it.')}</p></div>`) + dietFormCardHtml(ro); }
  if (PTSEC === 'prog') return measCard() + monthCard() + msCard();
  if (PTSEC === 'rep') {
    const R = (PT && PT.reports) || {}, repCount = Object.values(R).filter(r => r && r.text).length;
    const latestW = hist.length ? kg1(hist[0].weightKg) : (a && a.weightKg ? kg1(a.weightKg) : null);
    const dw = hist.length > 1 ? kg1(hist[0].weightKg - hist[hist.length - 1].weightKg) : 0;
    const hero = `<div class="rep-hero">
      <div class="rep-stat"><div class="rep-top"><span class="rep-sic">${UIC.rep}</span><b>${repCount}</b></div><small>${L('Reports', 'Reports')}</small></div>
      <div class="rep-stat"><div class="rep-top"><span class="rep-sic">${UIC.cal}</span><b>${hist.length}</b></div><small>${L('Check-ins', 'Check-ins')}</small></div>
      <div class="rep-stat"><div class="rep-top"><span class="rep-sic">${UIC.scale}</span><b>${latestW != null ? latestW + '<span class="rep-u"> kg</span>' : '–'}</b></div><small>${dw ? `${dw > 0 ? '+' : ''}${dw} kg` : L('Weight', 'Weight')}</small></div>
    </div>`;
    return hero + ptReportCard() + ptCiCard(hist, a) + ptFormCard(a, ro) + (dfDone() ? dietFormCardHtml(ro) : '');
  }
  /* coach: his card (big photo, plan end, welcome, latest note, social links, WhatsApp) */
  return coachCard(true);
}
/* PT home: reports Abhinav writes after the form and after each Sunday check-in (newest first) */
function ptReportCard() {
  const R = (PT && PT.reports) || {}, ids = Object.keys(R).filter(k => R[k] && R[k].text).sort((a, b) => (R[b].at || 0) - (R[a].at || 0) || (a === 'form' ? 1 : b === 'form' ? -1 : a < b ? 1 : -1));
  if (!ids.length) return `<div class="card rp-card rp-empty-card"><div class="row" style="align-items:center;margin-bottom:8px"><p class="h sp" style="margin:0">${L('Abhinav ki report', 'Reports from Abhinav')}</p></div><div class="ci-empty"><span aria-hidden="true">📄</span><p class="small mute" style="margin:0">${L('Abhinav ki assessment aur weekly reports yahan aayengi.', 'Your assessment and weekly reports from Abhinav will appear here.')}</p></div></div>`;
  const key = 'arclog_rpseen_' + (USER && USER.uid), seen = +(localStorage.getItem(key) || 0), newest = Math.max(...ids.map(k => R[k].at || 0));
  try { localStorage.setItem(key, String(newest)); } catch (e) { }
  return `<div class="card rp-card"><div class="row" style="align-items:center;margin-bottom:8px"><p class="h sp" style="margin:0">${L('Abhinav ki report', 'Reports from Abhinav')}</p>${newest > seen ? `<span class="rp-new">${L('Nayi', 'New')}</span>` : ''}</div>
    ${(() => { const nm = String((PT.doc && PT.doc.a && PT.doc.a.name) || (S.profile && S.profile.name) || '').trim();
      /* latest report always starts open (whether weekly or assessment) */
      const one = (k, i) => `<details class="rp-i"${i === 0 ? ' open' : ''}><summary><span class="rp-ic">${k === 'form' ? '📝' : '📊'}</span><span class="sp"><b>${k === 'form' ? (nm ? L(`${esc(nm)} ki assessment report`, `${esc(nm)}'s assessment report`) : L('Assessment report', 'Assessment report')) : `${L('Hafte ki report', 'Weekly report')} · ${ptDay(k)}`}</b><span class="small mute">${R[k].at ? accDate(R[k].at) : ''}</span></span></summary><p class="rp-tx" data-noi18n>${esc(R[k].text)}</p></details>`;
      const top = ids.slice(0, 3), old = ids.slice(3);
      return top.map(one).join('') + (old.length ? `<details class="rp-old"><summary>${L(`Purani reports (${old.length})`, `Older reports (${old.length})`)}</summary>${old.map(k => one(k, 1)).join('')}</details>` : ''); })()}</div>`;
}
/* ---------- v98: coach touch (E), progress proof (F), plan end date + PT gold look (G), privacy ----------
   pt/{uid}.welcome = { text, textEn (v107, optional English copy), at, by }: the coach's welcome message (admin writes), shown once as a popup and on the coach card.
   pt/{uid}/cnotes/{workoutId} = { text, at, by }: the coach's note on one finished workout (admin writes; History + coach card).
   pt/{uid}/meas/{YYYY-MM} = { weightKg, waistCm, chestCm, hipsCm, armCm, thighCm, fatPct, note, at, updatedAt }: monthly body measurements (client writes). */
const ym = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
const monName = id => new Date(id + '-01T00:00:00').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
const monShort = id => new Date(id + '-01T00:00:00').toLocaleDateString('en-IN', { month: 'short' });
const lsNum = k => { try { return +(localStorage.getItem(k) || 0); } catch (e) { return 0; } };
const lsPut = (k, v) => { try { localStorage.setItem(k, String(v)); } catch (e) { } };
/* [key, label, unit, min, max, required] */
const MS = [['weightKg', 'Weight', 'kg', 25, 250, true], ['waistCm', 'Waist', 'cm', 40, 200, true], ['chestCm', 'Chest', 'cm', 50, 200], ['hipsCm', 'Hips', 'cm', 50, 200],
  ['armCm', 'Arm', 'cm', 15, 70], ['thighCm', 'Thigh', 'cm', 25, 100], ['fatPct', 'Body fat', '%', 3, 60]];
const measThis = () => PT && (PT.meas || []).find(m => m.id === ym());
function measDue() { return isPT() && !RO() && !!PT && ptSubmitted() && !measThis(); }
let MSEL = 'weightKg', RMON = 0;

/* G: the client's plan end date, in one line */
function planEndTxt() {
  if (!ACC || ACC.admin) return '';
  if (ACC.unlimited) return L('Unlimited plan', 'Unlimited plan');
  if (!ACC.exp) return '';
  const d = Math.ceil(daysLeft());
  return d <= 0 ? L(`Plan khatam: ${accDate(ACC.exp)}`, `Plan ended: ${accDate(ACC.exp)}`)
    : L(`${accDate(ACC.exp)} tak · ${d} din baaki`, `Till ${accDate(ACC.exp)} · ${d} day${d === 1 ? '' : 's'} left`);
}

/* E: coach notes + welcome */
/* v101: a default welcome (same words as the admin app's WEL_DEF) until the coach writes his own; dated by when PT was turned on */
const welDefTxt = () => { const n = String((S.profile && S.profile.name) || (ACC && ACC.name) || '').trim().split(' ')[0] || '';
  return L(`Namaste ${n}! 🙏
Personal Training mein aapka swagat hai. Main Abhinav, aapka coach. Ab se aapki fitness hum saath milkar sambhalenge.

PT mein aapko ye sab milega:
📝 Assessment aur diet form: inse main aapki body, routine aur khana samajhta hoon
🏋️ Aapka apna training plan: kis din kaunsi exercise, kitne sets aur reps
🥗 Diet plan: roz ke meals, jinhe aap app mein tick karte jaoge
📅 Har Sunday check-in: 2 minute mein hafte ka haal batao
📏 Har mahine body measurements, graph ke saath
💬 Aapke workouts par mere notes, aur har check-in ke baad aapki report
📊 Mahine ka report card aur milestones, taaki progress saaf dikhe

Workouts app mein log karte rehna, main sab dekhta rahunga. Koi bhi sawaal ho to WhatsApp karo. Chalo shuru karte hain! 💪`, `Hi ${n}! 🙏
Welcome to Personal Training. I'm Abhinav, your coach. From now on we look after your fitness together.

Here is what you get in PT:
📝 Assessment and diet forms: they tell me about your body, routine and food
🏋️ Your own training plan: which exercise on which day, how many sets and reps
🥗 A diet plan: daily meals you tick off in the app
📅 A Sunday check-in: tell me about your week in 2 minutes
📏 Body measurements every month, with a graph
💬 My notes on your workouts, and a report after every check-in
📊 A monthly report card and milestones, so your progress is easy to see

Keep logging your workouts in the app; I'll keep an eye on everything. Any questions, just WhatsApp me. Let's get started! 💪`); };
function welOf() { const W = PT && PT.doc && PT.doc.welcome; if (W && W.text) return window.LANG === 'en' && W.textEn ? { ...W, text: W.textEn } : W;   /* v107: English copy when the coach wrote one */ if (!isPT() || !PT || lsNum('arclog_nodefwel')) return null; /* arclog_nodefwel: set only by the test harness */ return { text: welDefTxt(), at: (ACC && ACC.ptAt) || 1, def: true }; }
const cnOf = id => (PT && PT.cnotes && PT.cnotes[String(id)]) || null;
const cnList = () => Object.entries((PT && PT.cnotes) || {}).map(([id, v]) => ({ id, ...v })).filter(x => x.text).sort((a, b) => (b.at || 0) - (a.at || 0));
/* v107: coach photo (admin app → config/app.coachPic, a small JPEG as a data URL); the AV initials when there is none */
let COACH_PIC = (() => { try { return localStorage.getItem('arclog_coachpic') || ''; } catch (e) { return ''; } })();
const picOk = p => typeof p === 'string' && p.length < 400000 && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(p);
if (!picOk(COACH_PIC)) COACH_PIC = '';
const coachAv = (cls = '') => `<span class="cc-av${cls ? ' ' + cls : ''}${COACH_PIC ? ' pic' : ''}" aria-hidden="true">${COACH_PIC ? `<img src="${esc(COACH_PIC)}" alt="">` : 'AV'}</span>`;
function setCoachPic(p) { const v = picOk(p) ? p : ''; if (v === COACH_PIC) return; COACH_PIC = v;
  try { v ? localStorage.setItem('arclog_coachpic', v) : localStorage.removeItem('arclog_coachpic'); } catch (e) { }
  if (S && tab === 'pt' && !document.querySelector('.modal') && !TOUR && !ptDirty()) render(); }
/* v107: the coach's social links, after his message */
const ccSoc = () => `<div class="cc-soc">${SOCIAL.map(x => `<a class="cc-so soc-${x.k}" href="${x.url}" target="_blank" rel="noopener noreferrer"><span class="cc-so-ic">${x.ic}</span><span>${x.name}</span></a>`).join('')}</div>`;
function coachCard(big) {
  const W = welOf(), N = cnList(), last = N[0], seenK = 'arclog_cnseen_' + USER.uid, isNew = !!last && last.at > lsNum(seenK);
  if (last) lsPut(seenK, last.at);
  const w = last && S.workouts.find(x => String(x.id) === last.id), end = planEndTxt();
  const msg = last ? `<div class="cc-msg${isNew ? ' new' : ''}"><p class="cc-lab">💬 ${L('Workout par note', 'Note on a workout')}${w ? ` · <b>${esc(w.name)}</b>, ${fmtDate(w.start)}` : ''}${isNew ? ` <span class="rp-new">${L('Naya', 'New')}</span>` : ''}</p>
      <p class="cc-tx" data-noi18n>${esc(last.text)}</p>
      <div class="cc-acts">${w ? `<button class="btn alt sm" data-a="ccW" data-id="${esc(last.id)}" type="button">${L('Workout dekho', 'Open workout')}</button>` : ''}${N.length > 1 ? `<button class="linkb" data-a="ccAll" type="button">${L(`Saare notes (${N.length})`, `All notes (${N.length})`)}</button>` : ''}${W ? `<button class="linkb" data-a="ccWel" type="button">${L('Welcome message', 'Welcome message')}</button>` : ''}</div></div>`
    : W ? `<div class="cc-msg"><p class="cc-lab">👋 ${L('Welcome message', 'Welcome message')}</p><p class="cc-tx" data-noi18n>${esc(W.text)}</p></div>`
    : `<p class="small mute cc-empty">${L('Abhinav aapke workouts dekhte rahenge aur yahan notes likhenge.', 'Abhinav will look at your workouts and leave notes here.')}</p>`;
  return `<div class="card coach-card${big ? ' cc-big' : ''}">${big ? `<div class="cc-hero">${coachAv('xl')}<b>Abhinav Vyas</b><span class="small">${L('Aapke coach', 'Your coach')} · <span class="pt-gold-chip">PT</span></span></div>`
      : `<div class="cc-h">${coachAv()}<span class="sp"><b>Abhinav Vyas</b><span class="small">${L('Aapke coach', 'Your coach')}</span></span><span class="pt-gold-chip">PT</span></div>`}
    ${end ? `<p class="cc-end">${L('Aapka plan', 'Your plan')}: <b>${esc(end)}</b></p>` : ''}
    ${msg}${waBtn('coach', 'alt cc-wa')}${ccSoc()}</div>`;
}
function cnSheet() {
  const N = cnList();
  modal(`<p class="h" style="margin:0 0 10px">${L('Abhinav ke notes', 'Notes from Abhinav')}</p><div class="cn-all">${N.map(n => { const w = S.workouts.find(x => String(x.id) === n.id);
      return `<div class="cn-i"><p class="small mute" style="margin:0">${w ? `<b>${esc(w.name)}</b> · ${fmtDate(w.start)}` : L('Workout hata diya gaya', 'Workout was deleted')} · ${n.at ? accDate(n.at) : ''}</p><p class="cn-tx" data-noi18n>${esc(n.text)}</p>${w ? `<button class="btn alt sm" data-w="${esc(n.id)}" type="button">${L('Workout dekho', 'Open workout')}</button>` : ''}</div>`; }).join('')}</div>
    <button class="btn alt wide" data-a="x" type="button" style="margin-top:12px">${L('Band karo', 'Close')}</button>`,
    (e, close) => { const w = e.target.closest('[data-w]'); if (w) { close(); return setTimeout(() => go('history', w.dataset.w), 30); } if (e.target.closest('[data-a=x]')) close(); });
}
function welcomeSheet() {
  const W = welOf(); if (!W) return;
  const { m } = modal(`<div class="wel">${coachAv('big')}<p class="h" style="margin:10px 0 2px">${L('Abhinav ka message', 'A message from Abhinav')}</p><p class="small mute" style="margin:0 0 12px">${L('Aapke coach', 'Your coach')}${W.at && !W.def ? ' · ' + accDate(W.at) : ''}</p>
    <div class="wel-box"><p class="wel-tx" data-noi18n tabindex="0">${esc(W.text)}<span class="wel-more" hidden><button class="wel-dn" type="button">${L('Neeche scroll karo', 'Scroll down')} <span class="wel-arr" aria-hidden="true">↓</span></button></span></p></div>
    <button class="btn wide" data-a="ok" type="button">${L('Chalo shuru karein 💪', "Let's start 💪")}</button></div>`, (e, close) => { if (e.target.closest('[data-a=ok]')) close(); });
  /* v107: a long message scrolls inside its box; the hint shows until the end is reached; a tap on it goes to the end. It sits inside the scrolling box, so a swipe that starts on it still scrolls */
  const tx = m.querySelector('.wel-tx'), hint = m.querySelector('.wel-more'), upd = () => { hint.hidden = tx.scrollHeight - tx.scrollTop - tx.clientHeight < 8; };
  hint.querySelector('.wel-dn').onclick = () => { tx.focus({ preventScroll: true }); tx.scrollTo({ top: tx.scrollHeight, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
  tx.addEventListener('scroll', upd, { passive: true }); requestAnimationFrame(upd); setTimeout(upd, 400);
}
/* the welcome message pops up once when it arrives (and again only if the coach changes it) */
function welcomeCheck() {
  const W = welOf(); if (tab !== 'pt' || sub || !isPT() || RO() || !W || !W.at || !USER || document.querySelector('.modal') || TOUR || LOCKED()) return;
  const k = 'arclog_welseen_' + USER.uid; if (W.at <= lsNum(k)) return;
  lsPut(k, W.at); welcomeSheet();
}

/* F: monthly body measurements */
function vPTMeas() {
  if (!PT) return ptLoading();
  const D = ptDraft('meas'), v = D.v, edit = !!measThis(), id = ym();
  const fld = ([k, t, u, lo, hi, req]) => `<div><label class="l" for="ms_${k}">${t} (${u})${req ? '' : ` <span class="mute small">${L('(zaroori nahi)', '(optional)')}</span>`}</label><input class="in" id="ms_${k}" data-f="${k}" type="number" inputmode="decimal" min="${lo}" max="${hi}" step="0.1" value="${esc(v[k])}">${fErr(k)}</div>`;
  view.innerHTML = `${backBtn(edit ? L('Measurements edit karo', 'Edit measurements') : L('Body measurements', 'Body measurements'))}
    <p class="small mute" style="margin:-4px 0 14px">${L(`${monName(id)} ke liye. Mahine me ek baar, subah naashte se pehle naapo.`, `For ${monName(id)}. Once a month, in the morning before breakfast.`)}</p>${ptDraftNote(D)}
    <form class="pt-form" id="ptF" novalidate>
    <fieldset class="card"><legend class="h">${L('Zaroori', 'Required')}</legend><div class="he-two ms-two">${fld(MS[0])}${fld(MS[1])}</div>
      <p class="small mute ms-tip">${L('📏 Waist: naabhi (belly button) ki seedh me naapo. Saans normal chhodo, tape tight mat karo.', '📏 Waist: measure level with the belly button. Breathe out normally, keep the tape snug, not tight.')}</p></fieldset>
    <fieldset class="card"><legend class="h">${L('Aur naap', 'More measurements')} <span class="mute small">${L('(zaroori nahi)', '(optional)')}</span></legend>
      <div class="he-two ms-two">${fld(MS[2])}${fld(MS[3])}</div><div class="he-two ms-two">${fld(MS[4])}${fld(MS[5])}</div>${fld(MS[6])}
      <p class="small mute ms-tip">${L('Chest: nipple ki seedh me. Hips: sabse chaudi jagah. Arm: right bicep ka beech, haath seedha. Thigh: right jaangh ka sabse mota hissa.', 'Chest: at nipple level. Hips: at the widest point. Arm: middle of the right bicep, arm straight. Thigh: thickest part of the right thigh.')}</p>
      <label class="l" for="msN">Note <span class="mute small">${L('(zaroori nahi)', '(optional)')}</span></label><textarea class="in" id="msN" data-f="note" rows="2" maxlength="300" placeholder="${L('Jaise: aaj thoda bloated tha', 'For example: felt a bit bloated today')}">${esc(v.note)}</textarea></fieldset>
    <button class="btn wide pt-cta" data-a="ptSave" type="button">${edit ? L('Changes save karo', 'Save changes') : L('Measurements bhejo', 'Send measurements')}</button></form>`;
  ptWire();
}
/* which way is "better" for a measurement (weight follows the client's target) */
function msGood(k, ch) {
  if (!ch) return null;
  const a = PT && PT.doc && PT.doc.a;
  if (k === 'weightKg') return a && a.targetKg && a.weightKg && a.targetKg !== a.weightKg ? (a.targetKg < a.weightKg ? ch < 0 : ch > 0) : null;
  if (k === 'waistCm' || k === 'hipsCm' || k === 'fatPct') return ch < 0;
  if (k === 'armCm' || k === 'chestCm') return ch > 0;
  return null;
}
/* a small line chart: values over labels (months) */
function lineSvg(vals, labs) {
  const W = 300, H = 90, pl = 8, pr = 8, pt = 14, pb = 18, lo = Math.min(...vals), hi = Math.max(...vals), n = vals.length;
  const xy = (v, i) => [n === 1 ? W / 2 : pl + i * (W - pl - pr) / (n - 1), hi === lo ? (pt + H - pb) / 2 : pt + (hi - v) * (H - pt - pb) / (hi - lo)];
  const P = vals.map(xy), d = P.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join('');
  return `<svg class="ms-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(labs.map((l, i) => monShort(l) + ' ' + vals[i]).join(', '))}"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    ${P.map(([x, y], i) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${i === n - 1 ? 4.5 : 3}"/>`).join('')}
    ${P.map(([x], i) => i === 0 || i === n - 1 || n <= 6 ? `<text x="${x.toFixed(1)}" y="${H - 3}" text-anchor="${i === 0 && n > 1 ? 'start' : i === n - 1 && n > 1 ? 'end' : 'middle'}">${monShort(labs[i])}</text>` : '').join('')}</svg>`;
}
function measCard() {
  const M = (PT.meas || []).filter(m => MS.some(([k]) => m[k] != null)), due = measDue(), ro = RO();
  const dueHtml = due ? `<div class="ms-due"><span class="sp"><b>${L(`${monName(ym())} ke measurements baaki`, `${monName(ym())} measurements are due`)}</b><span class="small mute">${L('Weight aur waist zaroori, baaki chaho to. 2 minute.', 'Weight and waist are needed, the rest if you like. 2 minutes.')}</span>${ptDraftSign('meas')}</span><button class="btn sm" data-a="go-meas" type="button">${ptDraftGet('meas') ? L('Draft kholo', 'Open draft') : L('Bharo', 'Fill in')}</button></div>` : '';
  const head = `<div class="row" style="align-items:center;margin-bottom:8px"><p class="h sp" style="margin:0">Body measurements</p>${measThis() && !ro ? `<button class="btn alt sm" data-a="go-meas" type="button">${ptBtnTxt('meas', 'Edit')}</button>` : ''}</div>${measThis() && !ro ? ptDraftSign('meas') : ''}`;
  if (!M.length) return `<div class="card ms-card">${head}${dueHtml || `<p class="small mute" style="margin:0">${L('Har mahine yahan aapka naap judega, graph ke saath.', 'Your measurements get added here every month, with a graph.')}</p>`}</div>`;
  const have = MS.filter(([k]) => M.some(m => m[k] != null)); if (!have.some(x => x[0] === MSEL)) MSEL = have[0][0];
  const [k, , u] = MS.find(x => x[0] === MSEL), pts = M.filter(m => m[k] != null).slice(-12), f = pts[0], l = pts[pts.length - 1], ch = kg1(l[k] - f[k]), good = msGood(k, ch);
  const prev = M.length > 1 ? M[M.length - 2] : null, last = M[M.length - 1];
  const rows = MS.filter(([kk]) => last[kk] != null).map(([kk, t, uu]) => { const d = prev && prev[kk] != null ? kg1(last[kk] - prev[kk]) : null, g = msGood(kk, d);
    return `<div class="mz-row"><span>${t}</span><b>${kg1(last[kk])} <small>${uu}</small></b><i class="${g === true ? 'ok' : g === false ? 'bad' : ''}">${d ? (d > 0 ? '+' : '') + d : d === 0 ? '0' : '—'}</i></div>`; }).join('');
  return `<div class="card ms-card">${head}${dueHtml}
    <div class="ms-chips" role="radiogroup" aria-label="${L('Kaunsa naap', 'Which measurement')}">${have.map(([kk, t]) => `<button type="button" role="radio" aria-checked="${kk === MSEL}" data-ms="${kk}">${t}</button>`).join('')}</div>
    <div class="ms-now"><b>${kg1(l[k])}<i>${u}</i></b>${pts.length > 1 ? `<span class="${good === true ? 'ok' : good === false ? 'bad' : ''}">${ch > 0 ? '+' : ''}${ch} ${u} · ${L(`${monShort(f.id)} se`, `since ${monShort(f.id)}`)}</span>` : `<span class="mute">${monName(l.id)}</span>`}</div>
    ${pts.length > 1 ? lineSvg(pts.map(p => p[k]), pts.map(p => p.id)) : ''}
    <p class="ms-sub">${L(`${monName(last.id)} ka naap`, `${monName(last.id)} measurements`)}${prev ? ` <span class="mute">· ${L(`${monShort(prev.id)} se badlav`, `change since ${monShort(prev.id)}`)}</span>` : ''}</p><div class="mz-rows">${rows}</div></div>`;
}

/* F: monthly report card (this month so far, or an earlier month) */
function monthStats(off) {
  const d0 = new Date(); d0.setDate(1); d0.setHours(0, 0, 0, 0); d0.setMonth(d0.getMonth() + off);
  const d1 = new Date(d0); d1.setMonth(d1.getMonth() + 1);
  const a = d0.getTime(), b = d1.getTime(), id = ym(d0), ws = S.workouts.filter(w => w.start >= a && w.start < b), runs = S.runs.filter(r => String(r.date || '').slice(0, 7) === id);
  const days = new Set(ws.map(w => ymd(new Date(w.start)))).size, sets = ws.reduce((x, w) => x + setsOf(w), 0), vol = ws.reduce((x, w) => x + volOf(w), 0);
  const km = ws.reduce((x, w) => x + kmOf(w), 0) + runs.reduce((x, r) => x + (+r.km || 0), 0), prs = ws.reduce((x, w) => x + (w.prs || []).length, 0);
  const cis = ((PT && PT.checks) || []).filter(c => String(c.id).slice(0, 7) === id);
  const energy = cis.length ? kg1(cis.reduce((x, c) => x + (+c.energy || 0), 0) / cis.length) : null;
  const dp = cis.filter(c => c.dietPct != null), diet = dp.length ? Math.round(dp.reduce((x, c) => x + c.dietPct, 0) / dp.length) : null;
  /* target counts from the PT start (form sent) when PT started inside this month, else from the 1st; today counts as a day */
  const per = (PT && PT.doc && PT.doc.a && PT.doc.a.daysPerWeek) || 0, ps0 = (PT && PT.doc && PT.doc.submittedAt) || 0, ps = ps0 ? new Date(ps0).setHours(0, 0, 0, 0) : 0;
  const ta = ps > a && ps < b ? ps : a, end = Math.min(b, Date.now()), dN = Math.max(1, Math.ceil((end - ta) / 864e5)), target = per ? Math.max(1, Math.round(per * dN / 7)) : 0;
  const ms = ((PT && PT.meas) || []).find(m => m.id === id), pm = ((PT && PT.meas) || []).filter(m => m.id < id).slice(-1)[0];
  return { id, days, sets, vol, km, prs, cis, energy, diet, target, score: target ? Math.min(100, Math.round(days / target * 100)) : null, ms, pm, cur: off === 0, n: ws.length };
}
function monthCard() {
  const first = new Date(Math.min((PT.doc && PT.doc.submittedAt) || Date.now(), ...S.workouts.map(w => w.start))), now = new Date();
  const minOff = (first.getFullYear() - now.getFullYear()) * 12 + first.getMonth() - now.getMonth();
  RMON = Math.max(minOff, Math.min(0, RMON));
  const M = monthStats(RMON), P = monthStats(RMON - 1);
  const dl = (x, y, unit = '') => y ? `<i class="${x >= y ? 'ok' : 'bad'}">${x >= y ? '▲' : '▼'} ${L('pichle mahine', 'last month')}: ${y}${unit}</i>` : '';
  const tile = (ic, v, lab, extra = '') => `<div class="mr-t"><div class="mr-th"><span class="mr-tic">${ic}</span><b>${v}</b></div><span>${lab}</span>${extra}</div>`;
  const wch = M.ms && M.pm && M.ms.weightKg != null && M.pm.weightKg != null ? kg1(M.ms.weightKg - M.pm.weightKg) : M.cis.length > 1 ? kg1(M.cis[M.cis.length - 1].weightKg - M.cis[0].weightKg) : null;
  const wst = M.ms && M.pm && M.ms.waistCm != null && M.pm.waistCm != null ? kg1(M.ms.waistCm - M.pm.waistCm) : null;
  const ring = M.score == null ? '' : (() => { const C = 2 * Math.PI * 41, off = C * (1 - Math.max(0, Math.min(100, M.score)) / 100);
    return `<div class="mr-ring"><svg viewBox="0 0 100 100" aria-hidden="true"><circle class="mr-trk" cx="50" cy="50" r="41"/><circle class="mr-arc" cx="50" cy="50" r="41" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}"/></svg><div class="mr-in"><b>${M.score}<i>%</i></b><span>${L('Consistency', 'Consistency')}</span></div></div>`; })();
  return `<div class="card mr-card"><div class="mr-h"><button class="icon-btn sm" data-a="rmPrev" type="button" aria-label="${L('Pichla mahina', 'Previous month')}" ${RMON <= minOff ? 'disabled' : ''}>‹</button>
      <span class="sp"><span class="small mute">${L('Mahine ka report card', 'Monthly report card')}</span><b>${monName(M.id)}${M.cur ? ` <small class="mute">${L('(ab tak)', '(so far)')}</small>` : ''}</b></span>
      <button class="icon-btn sm" data-a="rmNext" type="button" aria-label="${L('Agla mahina', 'Next month')}" ${RMON >= 0 ? 'disabled' : ''}>›</button></div>
    <div class="mr-top">${ring}<div class="mr-big"><b>${M.days}</b><span>${L('din workout kiya', 'days worked out')}</span>${M.target ? `<span class="mr-tgt">${L('target', 'target')} ${M.target}</span>` : ''}${dl(M.days, P.days)}</div></div>
    <div class="mr-grid">${tile(UIC.list, M.sets, 'Sets')}${M.vol ? tile(UIC.lift, Math.round(M.vol).toLocaleString('en-IN'), 'kg volume') : ''}${M.km ? tile(UIC.route, kg1(M.km), 'km run') : ''}${tile(UIC.cup, M.prs, L('naye PR', 'new PRs'))}
      ${M.energy != null ? tile('⚡', M.energy + '/5', L('avg energy', 'avg energy')) : ''}${M.diet != null ? tile('🥗', M.diet + '%', L('diet follow', 'diet followed')) : ''}
      ${wch != null ? tile('⚖️', (wch > 0 ? '+' : '') + wch + ' kg', L('weight badla', 'weight change')) : ''}${wst != null ? tile('📏', (wst > 0 ? '+' : '') + wst + ' cm', L('waist badli', 'waist change')) : ''}</div>
    ${M.n ? '' : `<p class="small mute" style="margin:8px 0 0">${L('Is mahine abhi koi workout nahi.', 'No workouts this month yet.')}</p>`}</div>`;
}

/* F: milestones (gold when earned; a toast when a new one comes) */
function msDefs() {
  const W = S.workouts.length, prs = S.workouts.reduce((x, w) => x + (w.prs || []).length, 0);
  const runKm = [...S.runs.map(r => +r.km || 0), ...S.workouts.flatMap(w => w.items.flatMap(it => it.sets.filter(s => s.done && s.km).map(s => +s.km)))];
  const longest = runKm.length ? Math.max(...runKm) : 0, cis = ((PT && PT.checks) || []).length, mss = ((PT && PT.meas) || []).length;
  /* most weeks in a row with at least one workout */
  const wk = [...new Set(S.workouts.map(w => sundayOf(new Date(w.start)).getTime()))].sort((a, b) => a - b);
  let best = 0, run = 0; wk.forEach((t, i) => { run = i && Math.round((t - wk[i - 1]) / 864e5) === 7 ? run + 1 : 1; best = Math.max(best, run); });
  const a = PT && PT.doc && PT.doc.a, lastW = (() => { const m = ((PT && PT.meas) || []).filter(x => x.weightKg != null).slice(-1)[0], c = ((PT && PT.checks) || []).slice(-1)[0];
    return m && (!c || m.updatedAt >= c.updatedAt) ? m.weightKg : c ? c.weightKg : null; })();
  const goal = a && a.targetKg && a.weightKg && a.targetKg !== a.weightKg && lastW != null && (a.targetKg < a.weightKg ? lastW <= a.targetKg : lastW >= a.targetKg);
  return [['w1', '🏁', L('Pehla workout', 'First workout'), W, 1], ['w10', '💪', '10 workouts', W, 10], ['w25', '🔥', '25 workouts', W, 25], ['w50', '⚡', '50 workouts', W, 50], ['w100', '🏆', '100 workouts', W, 100],
    ['wk4', '📅', L('4 hafte lagatar', '4 weeks in a row'), best, 4], ['wk12', '🗓️', L('12 hafte lagatar', '12 weeks in a row'), best, 12], ['pr10', '🥇', '10 PRs', prs, 10],
    ['r5', '🏃', L('5 km ki run', '5 km run'), longest, 5], ['r10', '🏃', L('10 km ki run', '10 km run'), longest, 10], ['r21', '🎽', 'Half marathon', longest, 21.1],
    ['ci4', '✅', '4 check-ins', cis, 4], ['ci12', '🧭', '12 check-ins', cis, 12], ['ms3', '📏', L('3 mahine ka naap', '3 months measured'), mss, 3], ['goal', '🎯', L('Target weight', 'Target weight'), goal ? 1 : 0, 1]]
    .map(([id, ic, t, cur, max]) => ({ id, ic, t, cur, max, done: cur >= max }));
}
function msCard() {
  const D = msDefs(), n = D.filter(x => x.done).length;
  return `<div class="card ms-badges"><div class="row" style="align-items:center;margin-bottom:10px"><p class="h sp" style="margin:0">${L('Milestones', 'Milestones')}</p><span class="small mute">${n}/${D.length}</span></div>
    ${(() => { const tile = x => `<div class="mb${x.done ? ' on' : ''}" role="img" aria-label="${esc(x.t)}: ${x.done ? L('mil gaya', 'earned') : L(`${kg1(Math.min(x.cur, x.max))} / ${x.max}`, `${kg1(Math.min(x.cur, x.max))} of ${x.max}`)}"><span class="mb-ic" aria-hidden="true">${x.ic}</span><b>${esc(x.t)}</b><small${x.done ? ' class="mb-done"' : ''}>${x.done ? '✓ ' + L('Done', 'Earned') : `${kg1(Math.min(x.cur, x.max))}/${x.max}`}</small></div>`;
      /* v100: only the nearest 3 to earn show up front (earned ones go first); the rest open on a tap */
      const got = D.filter(x => x.done), next = D.filter(x => !x.done).sort((p, q) => q.cur / q.max - p.cur / p.max), top = next.slice(0, 3), rest = next.slice(3);
      return `${got.length ? `<p class="small mute mb-lab">${L('Mil gaye', 'Earned')}</p><div class="mb-grid">${got.map(tile).join('')}</div>` : ''}
        ${top.length ? `<p class="small mute mb-lab">${L('Agle paas wale', 'Up next')}</p><div class="mb-grid">${top.map(tile).join('')}</div>` : ''}
        ${rest.length ? `<details class="mb-more"><summary>${L(`Baaki milestones (${rest.length})`, `More milestones (${rest.length})`)}</summary><div class="mb-grid">${rest.map(tile).join('')}</div></details>` : ''}`; })()}</div>`;
}
function msCheck() {
  if (!isPT() || !USER || !S || LOCKED()) return;
  const k = 'arclog_ms_' + USER.uid, got = msDefs().filter(x => x.done).map(x => x.id);
  let seen = null; try { seen = JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { }
  try { localStorage.setItem(k, JSON.stringify(got)); } catch (e) { }
  if (!Array.isArray(seen)) return;   /* first time on this phone: keep the old ones quietly */
  const fresh = msDefs().filter(x => x.done && !seen.includes(x.id));
  if (fresh.length) toast(`🏅 ${L('Naya milestone', 'New milestone')}: ${fresh.map(x => x.t).join(', ')}`);
}

/* privacy note (More page, and the login screen) */
function privHtml() {
  const li = (h, p) => `<div class="pv-i"><b>${h}</b><p>${p}</p></div>`;
  return `<div class="pvn">
    ${li(L('Kya save hota hai', 'What is saved'), L('Aapka email, naam, age, gender aur mobile number. Aapke workouts, runs aur saved workouts. PT clients ka assessment form (injury, medical issues, aadatein), diet form, Sunday check-in, body measurements aur meal ticks.', 'Your email, name, age, gender and mobile number. Your workouts, runs and saved workouts. For PT clients: the assessment form (injuries, medical issues, habits), the diet form, Sunday check-ins, body measurements and meal ticks.'))}
    ${li(L('Kaun dekh sakta hai', 'Who can see it'), L('Sirf aap aur aapke coach Abhinav Vyas (admin app se). Koi doosra user aapka data nahi dekh sakta. Data Google Firebase ke servers par save hota hai, login aur security rules ke peeche.', 'Only you and your coach Abhinav Vyas (through the admin app). No other user can see your data. It is stored on Google Firebase servers, behind your login and security rules.'))}
    ${li(L('Share link', 'Share links'), L('Jab aap koi workout share karte ho, link wale ko sirf us workout ki exercises aur notes dikhte hain, aapka baaki data nahi.', 'When you share a workout, people with the link see only that workout\'s exercises and notes, not the rest of your data.'))}
    ${li(L('Kya nahi hota', 'What we never do'), L('Aapka data becha nahi jata, ads ke liye use nahi hota aur kisi company ke saath share nahi hota.', 'Your data is never sold, never used for ads and never shared with any company.'))}
    ${li(L('Phone par', 'On your phone'), L('App bina internet ke chale, isliye aapke data ki ek copy is phone par bhi rehti hai. Logout karne ke baad bhi wo copy phone par rehti hai, jab tak browser ka data clear na karo.', 'So the app works offline, a copy of your data is also kept on this phone. It stays there after logout until you clear the browser\'s data.'))}
    ${li(L('Aapke haath me', 'In your hands'), L('More → Profile me: Backup, "Saara data mitao" aur "Account delete karo". Account delete karne par workouts, PT form, check-ins aur saara online data hamesha ke liye mit jata hai. Sirf approval record (naam, number, plan ki tareekh) Abhinav ke paas rehta hai, taaki pata rahe ki account band hua.', 'In More → Profile: download a backup, "Delete all data" and "Delete account". Deleting the account removes your workouts, PT forms, check-ins and all online data for good. Only the approval record (name, number, plan dates) stays with Abhinav, so he knows the account was closed.'))}
  </div>`;
}
function vPrivacy() {
  view.innerHTML = `${backBtn(L('Privacy note', 'Privacy note'))}<div class="card">${privHtml()}</div>
    <div class="card"><p class="h" style="margin-top:0">${L('Koi sawaal?', 'Any questions?')}</p><p class="small mute" style="margin:0 0 10px">${L('Apne data ke baare me kuch bhi poochna ho ya kuch hatwana ho, Abhinav ko WhatsApp karo.', 'For any question about your data, or to get something removed, message Abhinav on WhatsApp.')}</p>${waBtn('privacy') || `<p class="small mute" style="margin:0">${L('Abhinav Vyas se contact karo.', 'Contact Abhinav Vyas.')}</p>`}</div>`;
  view.onclick = e => { if (e.target.closest('[data-a=back]')) history.back(); };
}
/* login screen: the same note in a sheet */
(() => { const b = document.getElementById('aPriv'); if (b) b.onclick = () => modal(`<p class="h" style="margin:0 0 6px">${L('Privacy note', 'Privacy note')}</p>${privHtml()}<button class="btn alt wide" data-a="x" type="button" style="margin-top:12px">${L('Band karo', 'Close')}</button>`, (e, close) => { if (e.target.closest('[data-a=x]')) close(); }); })();

/* PT home: the form as numbers + tags + health rows */
function ptFormCard(a, ro) {
  const d = a.targetKg && a.weightKg ? kg1(a.targetKg - a.weightKg) : 0, none = arr => !arr || !arr.length || arr.includes('none');
  const tag = (t, on) => `<span class="pf-tag${on ? ' on' : ''}">${esc(t)}</span>`;
  const rowH = (lab, ok, val, note) => `<div class="pf-row ${ok ? 'ok' : 'warn'}"><span class="pf-dot" aria-hidden="true"></span><span class="pf-k">${lab}</span><span class="pf-v">${val}${note ? `<small>${esc(note)}</small>` : ''}</span></div>`;
  const habits = a.smoke ? [['Smoking', 'smoke'], ['Alcohol', 'alcohol'], ['Tobacco', 'tobacco']].map(([l, k]) => `${l}: ${esc(ptLab(k, a[k]))}`).join(' · ') : '';
  const habitOk = !a.smoke || ['smoke', 'alcohol', 'tobacco'].every(k => a[k] === 'none');
  return `<div class="card pf-card"><div class="row" style="align-items:center;margin-bottom:12px"><p class="h sp" style="margin:0">Mera assessment form</p>${ro ? '' : `<button class="btn alt sm" data-a="go-form" type="button">${ptBtnTxt('form', 'Edit')}</button>`}</div>${ro ? '' : ptDraftSign('form')}
    <div class="pf-stats">
      <div><small>Weight</small><b>${kg1(a.weightKg)}<i>kg</i></b><span>→ ${kg1(a.targetKg)} kg${d ? ` (${d > 0 ? '+' : ''}${d})` : ''}</span></div>
      <div><small>Height</small><b>${a.heightCm ? Math.round(a.heightCm) : '—'}<i>cm</i></b><span>${a.heightCm ? `${ftIn(a.heightCm)[0]}'${ftIn(a.heightCm)[1]}"` : ''}</span></div>
      <div><small>Schedule</small><b>${a.daysPerWeek}<i>× ${a.sessionMin}m</i></b><span>${L('din / hafta', 'days / week')}</span></div></div>
    <div class="pf-tags">${(a.goals || [a.goal]).map(x => tag(ptLab('goal', x), true)).join('')}</div><div class="pf-tags pf-more">${a.train ? tag(ptLab('train', a.train)) : ''}${a.level && a.train !== 'run' ? tag((a.train === 'both' ? 'Gym: ' : '') + ptLab('level', a.level)) : ''}${a.runLevel || a.train === 'run' ? tag((a.train === 'both' ? 'Running: ' : '') + ptLab('runLevel', a.runLevel || a.level)) : ''}${tag(ptLab('setup', a.setup))}</div>${a.race && a.race.km && a.race.date && a.train !== 'gym' ? `<div class="pf-tags pf-more">${tag('🏁 ' + rcTag(a.race))}</div>` : ''}
    <div class="pf-rows">${rowH('Injury', none(a.injuries), none(a.injuries) ? 'None' : esc(a.injuries.map(x => ptLab('inj', x)).join(', ')), a.injuryNote)}
      ${rowH('Medical issues', none(a.conditions), none(a.conditions) ? 'None' : esc(a.conditions.map(x => ptLab('cond', x)).join(', ')), a.conditionNote)}
</div>
    <p class="small mute pf-sent">Bheja: ${accDate(PT.doc.submittedAt)}${PT.doc.updatedAt > PT.doc.submittedAt + 6e4 ? ' · Badla: ' + accDate(PT.doc.updatedAt) : ''}</p></div>`;
}
/* PT home: weight line + one card per Sunday check-in (newest first) */
function ptCiCard(hist, a) {
  const ciBtn = !RO() && (ciDue() || ptThisCi()) ? `<button class="btn alt sm" data-a="go-ci" type="button">${ptBtnTxt('ci', ptThisCi() ? 'Edit' : L('Bharo', 'Fill in'))}</button>` : '';
  const head = `<div class="row" style="align-items:center;margin-bottom:10px"><p class="h sp" style="margin:0">Check-ins</p>${ciBtn}</div>`;
  if (!hist.length) return `<div class="card">${head}<div class="ci-empty"><span aria-hidden="true">${UIC.cal}</span><p class="small mute" style="margin:0">Abhi koi check-in nahi. Har Sunday yahan judta jayega.</p></div></div>`;
  const pts = hist.slice(0, 12).reverse(), ws = pts.map(c => +c.weightKg || 0), lo = Math.min(...ws), hi = Math.max(...ws), W = 300, H = 54, pad = 6;
  const xy = (w, i) => [pts.length === 1 ? W / 2 : pad + i * (W - 2 * pad) / (pts.length - 1), hi === lo ? H / 2 : pad + (hi - w) * (H - 2 * pad) / (hi - lo)];
  const line = ws.map((w, i) => xy(w, i).map(v => v.toFixed(1)).join(',')).join(' '), [lx, ly] = xy(ws[ws.length - 1], ws.length - 1);
  const tot = kg1(ws[ws.length - 1] - ws[0]);
  const spark = pts.length > 1 ? `<div class="ci-spark"><div class="ci-sp-w"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><polyline points="${line}" fill="none" stroke="var(--ok)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg><span class="ci-last" style="left:${(lx / W * 100).toFixed(1)}%;top:${(ly / H * 100).toFixed(1)}%"></span></div>
    <p class="small"><span class="mute">${kg1(ws[0])} kg → </span><b>${kg1(ws[ws.length - 1])} kg</b>${tot ? ` <span class="ci-d ${toward(tot, ws[0], a) ? 'good' : 'bad'}">${tot > 0 ? '+' : ''}${tot}</span>` : ''}<span class="mute"> · ${pts.length} check-ins</span></p></div>` : '';
  const dots = n => `<span class="ci-en" aria-label="Energy ${n}/5">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span>`;
  return `<div class="card">${head}${spark}<div class="ci-list">${hist.map((c, i) => { const prev = hist[i + 1], dw = prev ? kg1(c.weightKg - prev.weightKg) : 0, [dd, mm] = ptDay(c.id).split(' ');
    return `<div class="ci-i"><span class="ci-date"><b>${dd}</b><small>${mm || ''}</small></span><span class="sp"><span class="ci-top"><b>${kg1(c.weightKg)} kg</b>${dw ? `<span class="ci-d ${toward(dw, prev.weightKg, a) ? 'good' : 'bad'}">${dw > 0 ? '+' : ''}${dw}</span>` : ''}<span class="ci-wk">Week ${c.week || PT.checks.indexOf(c) + 1}</span></span>
      <span class="ci-meta">${dots(+c.energy || 0)}<span class="ci-fb">${esc(ptLab('fb', c.feedback))}</span>${c.pain ? '<span class="ci-pain">Dard / issue</span>' : ''}${c.dietPct != null ? `<span class="ci-fb">🍽 ${c.dietPct}%</span>` : ''}</span></span></div>`; }).join('')}</div></div>`;
}
/* is a weight change in the direction of the client's target? */
const toward = (dw, from, a) => !a || !a.targetKg ? dw < 0 : Math.sign(dw) === Math.sign(a.targetKg - from);
/* chip rows: one choice (radio) or many (checkbox) */
const chips = (k, opts, val, multi, cls = '') => `<div class="pt-chips ${cls}" role="${multi ? 'group' : 'radiogroup'}" data-k="${k}">${opts.map(o => { const v = Array.isArray(o) ? o[0] : o, t = Array.isArray(o) ? o[1] : o, sub2 = Array.isArray(o) && o[2];
  const on = multi ? val.includes(v) : val === v; return `<button type="button" role="${multi ? 'checkbox' : 'radio'}" aria-checked="${on}" data-v="${v}"${multi && on && val.length > 1 ? ` data-n="${val.indexOf(v) + 1}"` : ''}>${esc(t)}${sub2 ? `<small>${esc(sub2)}</small>` : ''}</button>`; }).join('')}</div>`;
const fErr = (k) => `<p class="small pt-err" id="pe_${k}" role="alert">${esc((PTD.err || {})[k] || '')}</p>`;
function vPTForm() {
  if (!PT) return ptLoading();
  const D = ptDraft('form'), v = D.v, edit = ptSubmitted();
  view.innerHTML = `${backBtn(edit ? 'Form edit karo' : 'PT assessment form')}
    <p class="small mute" style="margin:-4px 0 14px">Sab sawaal zaroori hain, sirf notes chhod sakte ho. Hinglish ya English, jaise chaho likho.</p>${ptDraftNote(D)}
    <form class="pt-form" id="ptF" novalidate>
    <fieldset class="card"><legend class="h">Aapke baare me</legend>
      <label class="l" for="ptN">Naam</label><input class="in" id="ptN" data-f="name" maxlength="40" autocomplete="name" value="${esc(v.name)}">${fErr('name')}
      <label class="l" for="ptAge">Age (years)</label><input class="in" id="ptAge" data-f="age" type="number" inputmode="numeric" min="10" max="100" value="${esc(v.age)}">${fErr('age')}
      <p class="l">Gender</p>${genderPick('ptG', v.gender, 'data-f="gender"', PTGENDERS)}${fErr('gender')}
      <div class="row ht-row"><label class="l">Height</label>${chips('hUnit', [['cm', 'cm'], ['ft', 'feet']], v.hUnit, false, 'mini')}</div>
      ${v.hUnit === 'cm' ? `<input class="in" id="ptHc" data-f="heightCm" type="number" inputmode="decimal" min="100" max="230" placeholder="Jaise 170" aria-label="Height cm me" value="${esc(v.heightCm)}">`
        : `<div class="he-two"><input class="in" id="ptHf" data-f="ft" type="number" inputmode="numeric" min="3" max="7" placeholder="Feet (5)" aria-label="Feet" value="${esc(v.ft)}"><input class="in" id="ptHi" data-f="inch" type="number" inputmode="numeric" min="0" max="11" placeholder="Inch (7)" aria-label="Inch" value="${esc(v.inch)}"></div>`}${fErr('height')}
      <div class="he-two"><div><label class="l" for="ptW">Abhi ka weight (kg)</label><input class="in" id="ptW" data-f="weightKg" type="number" inputmode="decimal" min="25" max="250" step="0.1" value="${esc(v.weightKg)}"></div>
        <div><label class="l" for="ptT">Target weight (kg)</label><input class="in" id="ptT" data-f="targetKg" type="number" inputmode="decimal" min="25" max="250" step="0.1" value="${esc(v.targetKg)}"></div></div>${fErr('weightKg')}${fErr('targetKg')}</fieldset>
    <fieldset class="card"><legend class="h">Goal aur level</legend>
      <p class="l">Goal kya hai? <span class="mute small">(ek se zyada chun sakte ho, sabse zaroori pehle)</span></p>${chips('goals', PTO.goal, v.goals, true, 'col goals')}${fErr('goals')}
      <p class="l">Kya karna chahte ho?</p>${chips('train', PTO.train, v.train, false, 'train')}${fErr('train')}
      ${ptLevels(v)}</fieldset>
    <fieldset class="card"><legend class="h">Schedule aur setup</legend>
      <p class="l">Hafte me kitne din train kar sakte ho?</p>${chips('daysPerWeek', [1, 2, 3, 4, 5, 6, 7], v.daysPerWeek, false, 'num')}${fErr('daysPerWeek')}
      <p class="l">${L('Kaunse din train nahi kar sakte?', 'Which days can you not train?')} <span class="mute small">${L('(zaroori nahi)', '(optional)')}</span></p>${chips('offDays', L(['Som', 'Mangal', 'Budh', 'Guru', 'Shukra', 'Shani', 'Ravi'], ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']).map((t, i) => [i, t]), v.offDays || [], true)}${fErr('offDays')}
      <p class="l">Ek session kitne minute ka?</p>${chips('sessionMin', PTO.mins, v.sessionMin, false, 'num')}${fErr('sessionMin')}
      <p class="l">Kahan train karoge?</p>${chips('setup', PTO.setup, v.setup, false, 'col')}${fErr('setup')}</fieldset>
    <fieldset class="card"><legend class="h">Injury aur medical issues</legend>
      <p class="l">Koi injury ya dard? <span class="mute small">(ek se zyada chun sakte ho)</span></p>${chips('injuries', PTO.inj, v.injuries, true)}
      <textarea class="in" id="ptIn" data-f="injuryNote" rows="2" maxlength="500" placeholder="Detail likho: kab se, kis movement me dard hota hai" aria-label="Injury ki detail">${esc(v.injuryNote)}</textarea>${fErr('injuries')}
      <p class="l">Koi medical issue?</p>${chips('conditions', PTO.cond, v.conditions, true)}
      <textarea class="in" id="ptCn" data-f="conditionNote" rows="2" maxlength="500" placeholder="Dawai ya doctor ki salah ho to likho" aria-label="Medical issue ki detail">${esc(v.conditionNote)}</textarea>${fErr('conditions')}</fieldset>
    <fieldset class="card"><legend class="h">Lifestyle</legend>
      <p class="l">Diet</p>${chips('diet', PTO.diet, v.diet)}${fErr('diet')}
      <label class="l" for="ptSl">Roz kitne ghante sote ho?</label><input class="in" id="ptSl" data-f="sleepHrs" type="number" inputmode="decimal" min="3" max="12" step="0.5" placeholder="Jaise 7" value="${esc(v.sleepHrs)}">${fErr('sleepHrs')}
      <p class="l">Kaam kaisa hai?</p>${chips('job', PTO.job, v.job, false, 'col')}${fErr('job')}</fieldset>
    <fieldset class="card"><legend class="h">Aadatein</legend><p class="small mute" style="margin:0">Sach batao, ye sirf Abhinav dekhenge. Isse plan aur recovery sahi banti hai.</p>
      <p class="l">Smoking / vape</p>${chips('smoke', PTO.smoke, v.smoke)}${fErr('smoke')}
      <p class="l">Sharab / alcohol</p>${chips('alcohol', PTO.alcohol, v.alcohol, false, 'col')}${fErr('alcohol')}
      <label class="l" for="ptHb">Detail likho <span class="mute small">(zaroori nahi)</span></label>
      <textarea class="in" id="ptHb" data-f="habitNote" rows="3" maxlength="500" placeholder="Jaise: din me 5 cigarette, weekend pe 2-3 peg, din me 4 chai, chhodna chahta hoon…">${esc(v.habitNote)}</textarea></fieldset>
    <button class="btn wide pt-cta" data-a="ptSave" type="button">${edit ? 'Changes save karo' : 'Form bhejo'}</button></form>`;
  ptWire();
}
/* training level: one question for gym or running, two (gym + running) for hybrid */
function ptLevels(v) {
  if (!v.train) return `<p class="small mute pt-lv-wait">${L('Upar Gym, Running ya Hybrid chuno, phir yahan training level poochenge.', 'Pick Gym, Running or Hybrid above, then we ask your training level here.')}</p>`;
  const gym = v.train !== 'run', run = v.train !== 'gym';
  return `${gym ? `<p class="l">${run ? L('Gym ka training level', 'Gym training level') : L('Training ka level', 'Training level')}</p>${chips('level', PTO.level, v.level, false, 'col')}${fErr('level')}` : ''}
    ${run ? `<p class="l">${L('Running ka level', 'Running level')}</p>${chips('runLevel', PTO.runLevel, v.runLevel, false, 'col')}${fErr('runLevel')}${ptRace(v)}` : ''}`;
}
/* running and hybrid: a race, an exam run or an own target. The plan is then made towards that day */
function ptRace(v) {
  const on = v.rc && v.rc !== 'none', long = rcKmOf(v) > 12, day = n => ymd(new Date(Date.now() + n * 864e5));
  const time = (ids, lab) => `<div class="rc-t">${(long ? [['H', L('Ghante', 'Hours'), 9]] : []).concat([['M', 'Min', long ? 59 : 599], ['S', 'Sec', 59]]).map(([k, t, max]) => `<label><input class="in" data-f="${ids}${k}" type="number" inputmode="numeric" min="0" max="${max}" aria-label="${esc(lab)}: ${t}" value="${esc(v[ids + k])}"><small>${t}</small></label>`).join('')}</div>`;
  return `<p class="l">${L('Kisi race ya exam ki taiyari hai?', 'Preparing for a race or an exam run?')} <span class="mute small">${L('(zaroori nahi)', '(optional)')}</span></p>${chips('rc', PTO.race, v.rc || 'none', false)}
    ${on ? `<div class="rc-box"><label class="l" for="rcN">${v.rc === 'exam' ? L('Kaunsa exam?', 'Which exam?') : L('Naam', 'Name')} <span class="mute small">${L('(zaroori nahi)', '(optional)')}</span></label><input class="in" id="rcN" data-f="rcName" maxlength="40" autocomplete="off" placeholder="${v.rc === 'exam' ? L('Jaise SSC GD, Agniveer', 'Like SSC GD, Agniveer') : v.rc === 'race' ? L('Jaise City Half Marathon', 'Like City Half Marathon') : L('Jaise 5 km 25 min me', 'Like 5 km in 25 min')}" value="${esc(v.rcName)}">
      <p class="l">${L('Kitni distance?', 'What distance?')}</p>${chips('rcD', PTO.raceKm, v.rcD, false)}${v.rcD === 'o' ? `<input class="in" id="rcK" data-f="rcKm" type="number" inputmode="decimal" min="0.1" max="100" step="0.1" placeholder="${L('km me, jaise 4.8', 'in km, like 4.8')}" aria-label="${L('Distance km me', 'Distance in km')}" value="${esc(v.rcKm)}">` : ''}${fErr('rcD')}
      <p class="l">${L('Kitne time me karna hai?', 'In what time?')}${v.rc === 'race' ? ` <span class="mute small">${L('(sirf poora karna hai to khali chhodo)', '(leave empty if you just want to finish)')}</span>` : ''}</p>${time('rc', L('Target time', 'Target time'))}<p class="small mute" id="rcP">${esc(rcPace(v))}</p>${fErr('rcT')}
      <label class="l" for="rcDt">${L('Kis date ko hai?', 'On which date?')}</label><input class="in" id="rcDt" data-f="rcDate" type="date" min="${day(1)}" max="${day(730)}" value="${esc(v.rcDate)}">${fErr('rcDate')}
      <p class="l">${L('Abhi itni distance kitne time me karte ho?', 'How long does this distance take you now?')} <span class="mute small">${L('(pata ho to likho)', '(if you know it)')}</span></p>${time('rcN', L('Abhi ka time', 'Time now'))}${fErr('rcNow')}</div>` : ''}`;
}
function vPTCi() {
  const D = ptDraft('ci'), v = D.v, sun = ymd(sundayOf()), edit = !!ptThisCi();
  view.innerHTML = `${backBtn(edit ? 'Check-in edit karo' : 'Sunday check-in')}
    <p class="small mute" style="margin:-4px 0 14px">Sunday ${ptDay(sun)} wala hafta. Sach-sach bharo, isi se agle hafte ka plan banega.</p>${ptDraftNote(D)}
    <form class="pt-form" id="ptF" novalidate>
    <fieldset class="card"><legend class="h">Body</legend>
      <label class="l" for="ciW">Aaj ka weight (kg)</label><input class="in" id="ciW" data-f="weightKg" type="number" inputmode="decimal" min="25" max="250" step="0.1" value="${esc(v.weightKg)}">${fErr('weightKg')}
      <p class="l">Is hafte energy kaisi rahi?</p>${chips('energy', PTO.energy.map(([n, t]) => [n, n + '', t]), v.energy, false, 'energy')}${fErr('energy')}
      <p class="l">Koi naya dard, injury ya health issue?</p>${chips('pain', [[true, 'Yes'], [false, 'No']], v.pain, false, 'mini')}
      ${v.pain ? `<textarea class="in" id="ciPn" data-f="painNote" rows="2" maxlength="500" placeholder="Kahan, kab se, kis exercise me" aria-label="Dard ki detail">${esc(v.painNote)}</textarea>` : ''}${fErr('pain')}</fieldset>
    <fieldset class="card"><legend class="h">Pichle hafte ka plan</legend>
      <p class="l">Plan kaisa laga?</p>${chips('feedback', PTO.fb, v.feedback, false, 'col')}
      <textarea class="in" id="ciFn" data-f="feedbackNote" rows="2" maxlength="500" placeholder="${v.feedback === 'confusing' ? 'Kaunsi exercise samajh nahi aayi?' : 'Kuch aur batana ho to (zaroori nahi)'}" aria-label="Feedback note">${esc(v.feedbackNote)}</textarea>${fErr('feedback')}</fieldset>
    <fieldset class="card"><legend class="h">Agla hafta</legend>
      <p class="l">Agle hafte kitne din train kar paoge?</p>${chips('nextDays', [0, 1, 2, 3, 4, 5, 6, 7], v.nextDays, false, 'num')}
      <textarea class="in" id="ciNn" data-f="nextNote" rows="2" maxlength="300" placeholder="Jaise: Wednesday busy hoon, travel hai (zaroori nahi)" aria-label="Agle hafte ki note">${esc(v.nextNote)}</textarea>${fErr('nextDays')}</fieldset>
    ${(dw => dw ? `<fieldset class="card"><legend class="h">Diet</legend><p class="dt-ci"><b>${dw.pct}%</b><span>${L(`meals is hafte khaye (${dw.done}/${dw.tot}). Ye aapke ✓ se apne aap gina gaya, Abhinav ko check-in ke saath jayega.`, `of this week's meals eaten (${dw.done}/${dw.tot}). Counted from your ✓ ticks; it goes to Abhinav with the check-in.`)}</span></p></fieldset>` : '')(dietForCi(sun))}
    <button class="btn wide pt-cta" data-a="ptSave" type="button">${edit ? 'Changes save karo' : 'Check-in bhejo'}</button></form>`;
  ptWire();
}
function ptWire() {
  const f = $('ptF'), v = PTD.v;
  f.oninput = e => { const k = e.target.dataset.f; if (!k || !PTD || PTD.v !== v) return; v[k] = e.target.value; const ek = k === 'ft' || k === 'inch' || k === 'heightCm' ? 'height' : k === 'injuryNote' ? 'injuries' : k === 'conditionNote' ? 'conditions' : k === 'painNote' ? 'pain' : k === 'feedbackNote' ? 'feedback' : k === 'nextNote' ? 'nextDays' : k === 'avoidNote' ? 'avoid' : k === 'suppNote' ? 'supps' : k === 'sleep' ? 'wake' : k === 'rcKm' ? 'rcD' : /^rcN[HMS]$/.test(k) ? 'rcNow' : /^rc[HMS]$/.test(k) ? 'rcT' : k; if (/^rc/.test(k) && $('rcP')) $('rcP').textContent = rcPace(v);
    if (PTD.err[ek]) { PTD.err[ek] = ''; const p = $('pe_' + ek); if (p) p.textContent = ''; } };
  f.onchange = f.oninput; f.addEventListener('input', () => ptCta()); setTimeout(ptCta, 0);
  view.onclick = e => { setTimeout(ptCta, 0);
    if (e.target.closest('[data-a=back]')) return history.back();
    if (e.target.closest('[data-a=ptSave]')) return ptSave();
    const c = e.target.closest('.pt-chips [data-v]'); if (!c) return;
    const g = c.parentElement, k = g.dataset.k, multi = g.getAttribute('role') === 'group', raw = c.dataset.v, val = raw === 'true' ? true : raw === 'false' ? false : /^\d+$/.test(raw) ? +raw : raw;
    if (multi) { const was = v[k] || []; let arr = was.includes(val) ? was.filter(x => x !== val) : [...was, val];
      if (val === 'none' && arr.includes('none')) arr = ['none']; else arr = arr.filter(x => x !== 'none'); v[k] = arr;
      g.querySelectorAll('[data-v]').forEach(b => { const at = arr.findIndex(x => String(x) === b.dataset.v); b.setAttribute('aria-checked', at >= 0); if (arr.length > 1 && at >= 0) b.dataset.n = at + 1; else delete b.dataset.n; }); }
    else { v[k] = val; g.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-checked', b === c)); }
    if (PTD.err[k]) { PTD.err[k] = ''; const p = $('pe_' + k); if (p) p.textContent = ''; }
    if (k === 'hUnit') { if (val === 'ft' && +v.heightCm) { [v.ft, v.inch] = ftIn(+v.heightCm); } if (val === 'cm' && +v.ft) v.heightCm = Math.round((+v.ft * 12 + (+v.inch || 0)) * 2.54); keepScroll(); }
    if (k === 'pain' || k === 'feedback' || k === 'train' || k === 'rc' || k === 'rcD') keepScroll();
  };
}
const ptDraftNote = D => !D.kept ? '' : `<div class="pt-draft" data-noi18n><p>${ptSent(D.kind) ? L('📝 <b>Aapke adhoore badlav</b> yahan hain. Abhi save nahi hue: neeche button dabao, tab badlenge.', '📝 <b>Your unfinished changes</b> are here. Not saved yet: tap the button below to save them.') : L('📝 <b>Adhoora draft:</b> pichhli baar ka bhara hua yahan hai. Abhi bheja nahi gaya. Baaki bhar ke neeche button dabao.', '📝 <b>Unfinished draft:</b> what you filled last time is here. It has not been sent. Fill the rest and tap the button below.')}</p>
  <button class="linkb pt-ddrop" data-a="ptDropDraft" type="button">${ptSent(D.kind) ? L('Badlav hatao, purana wapas lao', 'Drop the changes, show the sent version') : L('Draft hatao, khaali se shuru karo', 'Delete the draft, start empty')}</button></div>`;
/* "Draft hatao": asks once, then opens the form again without the draft */
document.addEventListener('click', e => { const b = e.target.closest('[data-a=ptDropDraft]'); if (!b || !PTD || tab !== 'pt' || !PTSUB(sub)) return; e.stopPropagation();
  const kind = PTD.kind;
  ask(ptSent(kind) ? L('Adhoore badlav hata dein? Jo bheja tha wahi rahega.', 'Drop the unfinished changes? The sent version stays.') : L('Draft hata dein? Bhara hua sab mit jayega.', 'Delete the draft? Everything filled in will be cleared.'), () => { ptDraftDrop(kind); PTD = null; render(); scrollTo(0, 0); toast(L('Draft hata diya', 'Draft deleted'), 'info'); }, true);
}, true);
const keepScroll = () => { const y = scrollY; render(); scrollTo(0, y); };
/* checks; returns { field: message } */
function ptCheck() {
  const v = PTD.v, E = {}, num = ptNum;
  if (PTD.kind === 'form') {
    const n = String(v.name || '').trim(); if (n.length < 2) E.name = 'Naam kam se kam 2 akshar ka likho.'; else if (/[^\p{L}\p{M} .'-]/u.test(n)) E.name = 'Naam me sirf akshar likho.';
    const ag = num(v.age); if (!(Number.isInteger(ag) && ag >= 10 && ag <= 100)) E.age = 'Age 10 se 100 years ke beech likho.';
    if (!GENDERS.includes(v.gender)) E.gender = 'Gender chuno.';
    const cm = v.hUnit === 'cm' ? num(v.heightCm) : (num(v.ft) * 12 + (String(v.inch).trim() === '' ? 0 : num(v.inch))) * 2.54;
    if (v.hUnit === 'ft' && !(Number.isInteger(num(v.ft)) && (String(v.inch).trim() === '' || (Number.isInteger(num(v.inch)) && num(v.inch) >= 0 && num(v.inch) <= 11)))) E.height = 'Feet aur inch poore number me likho (inch 0 se 11).';
    else if (!(cm >= 100 && cm <= 230)) E.height = v.hUnit === 'cm' ? 'Height 100 se 230 cm ke beech likho.' : "Height 3'4\" se 7'6\" ke beech likho.";
    const w = num(v.weightKg), t = num(v.targetKg);
    if (!(w >= 25 && w <= 250)) E.weightKg = 'Weight 25 se 250 kg ke beech likho.';
    if (!(t >= 25 && t <= 250)) E.targetKg = 'Target weight 25 se 250 kg ke beech likho.';
    if (v.goals[0] === 'gain' && w >= 25 && t >= 25 && t <= w) E.targetKg = L('Weight gain chuna hai, to target weight abhi ke weight se zyada likho.', 'You picked weight gain, so the target must be more than your weight now.');
    if (!v.goals.length) E.goals = 'Kam se kam ek goal chuno.';
    if (!v.train) E.train = 'Gym, Running ya Hybrid me se chuno.';
    for (const [k, m] of [['smoke', 'Smoking ke liye kuch chuno.'], ['alcohol', 'Alcohol ke liye kuch chuno.'], ...(v.train !== 'run' ? [['level', v.train === 'both' ? L('Gym ka level chuno.', 'Pick your gym level.') : 'Level chuno.']] : []), ...(v.train && v.train !== 'gym' ? [['runLevel', L('Running ka level chuno.', 'Pick your running level.')]] : []), ['daysPerWeek', 'Din chuno.'], ['sessionMin', 'Session ka time chuno.'], ['setup', 'Kahan train karoge, ye chuno.'], ['diet', 'Diet chuno.'], ['job', 'Kaam kaisa hai, ye chuno.']]) if (!v[k]) E[k] = m;
    if (v.daysPerWeek && (v.offDays || []).length > 7 - v.daysPerWeek) E.offDays = L(`${v.daysPerWeek} din train karna hai to ${7 - v.daysPerWeek} se zyada din khali nahi ho sakte.`, `With ${v.daysPerWeek} training days you can keep at most ${7 - v.daysPerWeek} days free.`);
    if (v.train && v.train !== 'gym' && v.rc && v.rc !== 'none') { const km = rcKmOf(v), sec = rcSec(km > 12 ? v.rcH : '', v.rcM, v.rcS), was = rcSec(km > 12 ? v.rcNH : '', v.rcNM, v.rcNS), fine = s => s / km >= 120 && s / km <= 1500;
      if (!v.rcD) E.rcD = L('Distance chuno.', 'Pick the distance.'); else if (!(km >= .1 && km <= 100)) E.rcD = L('Distance 0.1 se 100 km ke beech likho.', 'Distance: 0.1 to 100 km.');
      else { if (sec === 0 ? v.rc !== 'race' : !fine(sec)) E.rcT = sec === 0 ? L('Target time likho.', 'Enter the target time.') : L('Ye time is distance ke liye sahi nahi lagta, dobara dekho.', 'This time does not fit the distance, please check.'); if (was !== 0 && !fine(was)) E.rcNow = L('Ye time is distance ke liye sahi nahi lagta, dobara dekho.', 'This time does not fit the distance, please check.'); }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(v.rcDate || '')) E.rcDate = L('Date chuno.', 'Pick the date.'); else if (v.rcDate <= ymd(new Date())) E.rcDate = L('Ye date nikal gayi. Nayi date chuno, ya upar "No" chuno.', 'This date has passed. Pick a new one, or choose "No" above.'); else if (v.rcDate > ymd(new Date(Date.now() + 730 * 864e5))) E.rcDate = L('Date 2 saal ke andar ki chuno.', 'Pick a date within 2 years.'); }
    if (!v.injuries.length) E.injuries = 'Koi injury nahi hai to "Koi nahi" chuno.'; else if (v.injuries.includes('other') && String(v.injuryNote).trim().length < 3) E.injuries = '"Kuch aur" chuna hai to note me likho kya injury hai.';
    if (!v.conditions.length) E.conditions = 'Koi condition nahi hai to "Koi nahi" chuno.'; else if (v.conditions.includes('other') && String(v.conditionNote).trim().length < 3) E.conditions = '"Kuch aur" chuna hai to note me likho kya condition hai.';
    const sl = num(v.sleepHrs); if (!(sl >= 3 && sl <= 12)) E.sleepHrs = 'Neend 3 se 12 ghante ke beech likho.';
  } else if (PTD.kind === 'diet') {
    if (!v.diet) E.diet = L('Veg, egg, non-veg ya vegan chuno.', 'Pick veg, egg, non-veg or vegan.');
    if (!(v.meals >= 2 && v.meals <= 6)) E.meals = L('Din me kitni baar khate ho, chuno.', 'Pick how many times a day you eat.');
    if (String(v.dayFood || '').trim().length < 15) E.dayFood = L('Ek din ka khana thoda detail me likho (kam se kam 15 akshar).', 'Describe a normal day\'s food in a bit more detail (at least 15 characters).');
    if (!v.avoid.length) E.avoid = L('Kuch nahi hai to "None" chuno.', 'If nothing, pick "None".'); else if (v.avoid.includes('other') && String(v.avoidNote).trim().length < 3) E.avoid = L('"Other" chuna hai to note me likho kya nahi khate.', 'You picked "Other": write what you avoid in the note.');
    if (!/^\d{2}:\d{2}$/.test(v.wake || '') || !/^\d{2}:\d{2}$/.test(v.sleep || '')) E.wake = L('Uthne aur sone ka time dono bharo.', 'Fill in both wake-up time and bedtime.');
    for (const [k, m] of [['trainTime', L('Workout ka time chuno.', 'Pick when you work out.')], ['cook', L('Khana kaun banata hai, chuno.', 'Pick who cooks.')], ['outside', L('Bahar ka khana kitni baar, chuno.', 'Pick how often you eat out.')], ['budget', L('Budget chuno.', 'Pick a budget.')]]) if (!v[k]) E[k] = m;
    const wt = num(v.water); if (!(wt >= 0.5 && wt <= 8)) E.water = L('Paani 0.5 se 8 litre ke beech likho.', 'Water: 0.5 to 8 litres.');
    const te = num(v.tea); if (!(Number.isInteger(te) && te >= 0 && te <= 15)) E.tea = L('Chai / coffee 0 se 15 cup ke beech likho.', 'Tea / coffee: 0 to 15 cups.');
    if (!v.supps.length) E.supps = L('Koi supplement nahi to "None" chuno.', 'If none, pick "None".'); else if (v.supps.includes('other') && String(v.suppNote).trim().length < 3) E.supps = L('"Other" chuna hai to note me likho kaunsa.', 'You picked "Other": write which one.');
  } else if (PTD.kind === 'meas') {
    for (const [k, t, u, lo, hi, req] of MS) { const s = String(v[k] ?? '').trim(), n = num(s);
      if (s === '') { if (req) E[k] = L(`${t} likho.`, `Enter your ${t.toLowerCase()}.`); }
      else if (!(n >= lo && n <= hi)) E[k] = L(`${t} ${lo} se ${hi} ${u} ke beech likho.`, `${t}: ${lo} to ${hi} ${u}.`); }
  } else {
    const w = num(v.weightKg); if (!(w >= 25 && w <= 250)) E.weightKg = 'Weight 25 se 250 kg ke beech likho.';
    if (!v.energy) E.energy = 'Energy chuno (1 se 5).';
    if (v.pain == null) E.pain = 'Haan ya Nahi chuno.'; else if (v.pain && String(v.painNote).trim().length < 3) E.pain = 'Dard ya issue ke baare me thoda likho.';
    if (!v.feedback) E.feedback = 'Plan kaisa laga, ye chuno.'; else if (v.feedback === 'confusing' && String(v.feedbackNote).trim().length < 3) E.feedback = 'Kaunsi exercise samajh nahi aayi, ye likho.';
    if (v.nextDays == null) E.nextDays = 'Agle hafte ke din chuno.';
  }
  return E;
}
const rcOut = v => { if (v.train === 'gym' || !v.rc || v.rc === 'none') return {}; const km = Math.round(rcKmOf(v) * 100) / 100, h = km > 12, sec = rcSec(h ? v.rcH : '', v.rcM, v.rcS), now = rcSec(h ? v.rcNH : '', v.rcNM, v.rcNS), name = String(v.rcName || '').trim().replace(/\s+/g, ' ').slice(0, 40); return { race: { kind: v.rc, km, date: v.rcDate, ...(name ? { name } : {}), ...(sec ? { sec } : {}), ...(now ? { now } : {}) } }; };
async function ptSave(noNav) {
  if (!PTD || RO() || !isPT()) return false;
  const E = ptCheck(); PTD.err = E; const keys = Object.keys(E);
  view.querySelectorAll('.pt-err[id^=pe_]').forEach(p => { p.textContent = E[p.id.slice(3)] || ''; });
  if (keys.length) { const p = view.querySelector('.pt-err[id^=pe_]:not(:empty)'); if (p) { p.scrollIntoView({ block: 'center', behavior: 'smooth' }); const f = p.previousElementSibling && p.previousElementSibling.matches('input,select,textarea') ? p.previousElementSibling : null; if (f) setTimeout(() => f.focus({ preventScroll: true }), 300); }
    toast(keys.length === 1 ? L('Ek cheez baaki hai, laal likha dekho', '1 thing is missing, see the red text') : L(keys.length + ' cheezein baaki hain, laal likha dekho', keys.length + ' things are missing, see the red text'), 'bad'); return false; }
  const v = PTD.v, btn = view.querySelector('[data-a=ptSave]'), txt = btn && btn.textContent; if (btn) { btn.disabled = true; btn.textContent = 'Save ho raha hai…'; }
  /* slow net: what is typed while the form goes out would be lost, so its page waits; the way back and the tabs stay open */
  const sub0 = sub, D0 = PTD, hold = [...view.children]; hold.forEach(e => { e.inert = true; });
  const clip = (s, n) => String(s || '').trim().slice(0, n), n0 = LOGN;
  try {
    if (PTD.kind === 'form') {
      const cm = v.hUnit === 'cm' ? ptNum(v.heightCm) : (ptNum(v.ft) * 12 + (+v.inch || 0)) * 2.54, first = !ptSubmitted();
      const a = { name: clip(v.name, 40).replace(/\s+/g, ' '), age: +v.age, gender: v.gender, hUnit: v.hUnit, heightCm: Math.round(cm * 10) / 10, weightKg: kg1(ptNum(v.weightKg)), targetKg: kg1(ptNum(v.targetKg)),
        train: v.train, goals: v.goals.slice(0, 5), ...(v.train !== 'run' ? { level: v.level } : {}), ...(v.train !== 'gym' ? { runLevel: v.runLevel } : {}), ...rcOut(v), daysPerWeek: +v.daysPerWeek, ...(v.offDays && v.offDays.length ? { offDays: v.offDays.map(Number).sort() } : {}), sessionMin: +v.sessionMin, setup: v.setup, injuries: v.injuries.slice(0, 10), injuryNote: clip(v.injuryNote, 500),
        conditions: v.conditions.slice(0, 8), conditionNote: clip(v.conditionNote, 500), diet: v.diet, sleepHrs: Math.round(ptNum(v.sleepHrs) * 2) / 2, job: v.job, smoke: v.smoke, alcohol: v.alcohol, ...(v.tobacco ? { tobacco: v.tobacco } : {}), habitNote: clip(v.habitNote, 500) };
      const r = await window.cloudPT.saveA(a, first); if (LOGN !== n0) return false;
      PT.doc = { ...(PT.doc || {}), a, submittedAt: first ? Date.now() : PT.doc.submittedAt, updatedAt: Date.now() }; ptKeep(); if (PTD === D0) PTD = null; ptDraftDrop('form');
      if (a.daysPerWeek) syncWeeklyGoal(a.daysPerWeek, 'form');
      toast(r === 'queued' ? 'Phone me save hua, net aate hi Abhinav ko chala jayega' : first ? 'Form Abhinav ko chala gaya ✓' : 'Form save ho gaya ✓');
    } else if (PTD.kind === 'diet') {
      const first = !dfDone(), f = { diet: v.diet, meals: +v.meals, dayFood: clip(v.dayFood, 800), likes: clip(v.likes, 300), avoid: v.avoid.slice(0, 8), avoidNote: clip(v.avoidNote, 300), wake: v.wake, sleep: v.sleep, trainTime: v.trainTime,
        cook: v.cook, outside: v.outside, budget: v.budget, water: Math.round(ptNum(v.water) * 2) / 2, tea: Math.round(ptNum(v.tea)), supps: v.supps.slice(0, 7), suppNote: clip(v.suppNote, 300), note: clip(v.note, 400) };
      const r = await window.cloudPT.saveDF(f, first); if (LOGN !== n0) return false;
      PT.dietForm = { f, at: first ? Date.now() : PT.dietForm.at, updatedAt: Date.now() }; ptKeep(); if (PTD === D0) PTD = null; ptDraftDrop('diet');
      toast(r === 'queued' ? L('Phone me save hua, net aate hi Abhinav ko chala jayega', 'Saved on the phone; it goes to Abhinav when you are online') : first ? L('Diet form Abhinav ko chala gaya ✓', 'Diet form sent to Abhinav ✓') : L('Diet form save ho gaya ✓', 'Diet form saved ✓'));
    } else if (PTD.kind === 'meas') {
      const id = ym(), old = measThis(), c = { note: clip(v.note, 300) };
      for (const [k] of MS) { const s = String(v[k] ?? '').trim(); c[k] = s === '' ? null : kg1(ptNum(s)); }
      const r = await window.cloudPT.meas(id, c, !old); if (LOGN !== n0) return false;
      PT.meas = [...(PT.meas || []).filter(x => x.id !== id), { ...c, id, at: old ? old.at : Date.now(), updatedAt: Date.now() }].sort((x, y) => x.id < y.id ? -1 : 1); ptKeep(); if (PTD === D0) PTD = null; ptDraftDrop('meas');
      toast(r === 'queued' ? L('Phone me save hua, net aate hi chala jayega', 'Saved on the phone; it goes up when you are online') : L('Measurements save ho gaye ✓', 'Measurements saved ✓'));
    } else {
      const id = ymd(sundayOf()), old = ptThisCi();
      const c = { week: old ? old.week : PT.checks.filter(x => x.id < id).length + 1, weightKg: kg1(ptNum(v.weightKg)), energy: +v.energy, pain: !!v.pain, painNote: v.pain ? clip(v.painNote, 500) : '',
        feedback: v.feedback, feedbackNote: clip(v.feedbackNote, 500), nextDays: +v.nextDays, nextNote: clip(v.nextNote, 300) };
      const dw = dietForCi(id); if (dw) Object.assign(c, { dietPct: dw.pct, dietDone: dw.done, dietTot: dw.tot });
      const r = await window.cloudPT.checkin(id, c, !old); if (LOGN !== n0) return false;
      PT.checks = [...PT.checks.filter(x => x.id !== id), { ...c, id, at: old ? old.at : Date.now(), updatedAt: Date.now() }].sort((x, y) => x.id < y.id ? -1 : 1); ptKeep(); if (PTD === D0) PTD = null; ptDraftDrop('ci');
      if (c.nextDays > 0) syncWeeklyGoal(c.nextDays, 'ci');
      toast(r === 'queued' ? 'Phone me save hua, net aate hi chala jayega' : old ? 'Check-in save ho gaya ✓' : 'Check-in Abhinav ko chala gaya ✓');
    }
    if (!noNav && tab === 'pt' && sub === sub0 && PTSUB(sub)) history.back();
    return true;
  } catch (x) {
    if (LOGN !== n0) return false;
    hold.forEach(e => { e.inert = false; });
    if (btn && btn.isConnected) { btn.disabled = false; btn.textContent = txt; }
    toast(x && x.code === 'permission-denied' ? 'Save nahi hua: PT abhi chalu nahi hai ya plan khatam hai. Abhinav se baat karo.' : 'Save nahi hua. Internet check karke dobara try karo.', 'bad');
    return false;
  }
}

/* ---------- start screen ---------- */
const expanded = new Set(); let viewing = null;
const DEL = '<button class="swipe-del" data-a="delR" type="button" tabindex="-1" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>Delete</button>';
/* search saved workouts by name (same forgiving matching as exercises: "pushday" finds "Push day") */
let rQuery = '', rSearchOn = false;
function rRank(r, q) {
  const w = String(q || '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  if (!w.length) return 1;
  const full = squash(q), n = squash(r.name || '');
  if (full && n.startsWith(full)) return 4;
  if (n.includes(full) || w.every(x => n.includes(x))) return 3;
  if (full.length >= 3) {
    const names = r.items.map(it => squash(exById(it.ex).name));
    if (names.some(nm => nm.startsWith(full))) return 2;
    const ex = names.join(' ');
    if (ex.includes(full) || w.every(x => ex.includes(x))) return 1;
  }
  return 0;
}
const rMatch = (r, q) => rRank(r, q) > 0;
const rSearchBox = () => `<div class="r-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input class="in" id="rQ" type="search" placeholder="Workout ka naam search karo…" autocomplete="off" maxlength="40" value="${esc(rQuery)}" aria-label="Saved workout search"></div>`;
function rListHtml(card) {
  const hasQ = !!String(rQuery || '').trim();
  const list = hasQ
    ? S.routines.map((r, i) => [r, rRank(r, rQuery), i]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1] || a[2] - b[2]).map(x => x[0])
    : S.routines;
  return list.length ? list.map(card).join('') : `<div class="empty-r">"${esc(rQuery)}" naam ka koi workout nahi mila.</div>`;
}
function hookRSearch(card, after) { const q = $('rQ'); if (!q) return;
  q.oninput = () => { rQuery = q.value.slice(0, 40); $('rcList').innerHTML = rListHtml(card); after && after(); }; }
/* compact header badges for non-warmup set types (Drop-set / Failure-set) beside Superset badge */
function stBadges(items) {
  let hasD = false, hasF = false;
  (items || []).forEach(it => { (it.tags || []).forEach(t => { if (t === 'd') hasD = true; if (t === 'f') hasF = true; }); });
  return `${hasD ? `<span class="st-badge tag-d">${L('Drop-set', 'Drop-set')}</span>` : ''}${hasF ? `<span class="st-badge tag-f">${L('Failure-set', 'Failure-set')}</span>` : ''}`;
}
/* shared set-type badge chips for saved workout cards & description page */
function routineTagChips(it, cls = 'rv-tags') {
  const tot = +it.sets || 0, tgs = Array.isArray(it.tags) ? it.tags.slice(0, tot) : [];
  const nonNorm = tgs.map((t, idx) => ['w', 'd', 'f'].includes(t) ? [idx + 1, t] : null).filter(Boolean);
  if (!nonNorm.length) return '';
  const ord = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['', 'st', 'nd', 'rd'][n % 10] || 'th');
  const setLab = n => n === 1 ? L('1st set', '1st set') : (tot > 1 && n === tot) ? L('Last set', 'Last set') : `${ord(n)} set`;
  return `<div class="${cls}">${nonNorm.map(([n, t]) => `<span class="ds-tchip tag-${t}">${setLab(n)} · ${t === 'w' ? L('Warmup-set', 'Warmup-set') : t === 'd' ? L('Drop-set', 'Drop-set') : L('Failure-set', 'Failure-set')}</span>`).join('')}</div>`;
}
/* one saved-workout card (Workout page, and the share list in More without the start button) */
function rCard(r, o = { start: true, swipe: true }) { const ex = r.items.map(it => exById(it.ex)), sets = r.items.reduce((a, it) => a + (+it.sets || 0), 0);
      const mus = [...new Set(ex.map(e => MH[e.muscle] || e.muscle).filter(Boolean))].slice(0, 3), open = expanded.has(r.id);
      const SI = ssInfo(normGroups(r.items)), nSS = new Set(r.items.filter(x => x.g).map(x => x.g)).size;
      return `<div class="${o.swipe ? 'swipe' : 'rc-wrap'}" data-id="${r.id}">${o.swipe ? DEL : ''}<div class="card swipe-card rcard" data-a="viewR" data-id="${r.id}" role="button" tabindex="0" aria-label="${esc(r.name || 'Workout')} kholo">
        <div class="rc-top"><div class="sp"><div class="rc-title"><b class="rc-name">${esc(r.name || 'Bina naam ka workout')}</b>${ssBadge(nSS)}${stBadges(r.items)}</div><span class="rc-meta">${r.items.length} exercises · ${sets} sets${mus.length ? ' · ' + mus.map(esc).join(', ') : ''}</span></div>
          <button class="icon-btn" data-a="shareR" data-id="${r.id}" type="button" aria-label="${esc(r.name || 'Workout')} share karo"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg></button></div>
        ${ex.length ? (open ? `<ol class="rc-full">${r.items.map((it, k) => { const f = SI[k];
            return `<li class="${f ? `ss-li${f.first ? '' : ' ss-nt'}${f.last ? '' : ' ss-nb'}` : ''}"${f ? ` style="--ss:${f.col}"` : ''}><span>${esc(exById(it.ex).name)}${f && f.first ? ` <span class="ss-chip on ss-mini">⛓ ${f.label.replace('Superset ', '')}</span>` : ''}${routineTagChips(it, 'rc-ftags')}${it.note ? `<small class="rc-note">${NOTE_IC}${esc(it.note)}</small>` : ''}</span><b>${it.sets}×</b></li>`; }).join('')}</ol>`
          : `<p class="rc-list">${r.items.map((it, k) => { const f = SI[k], n = esc(exById(it.ex).name);
            return (k ? (f && !f.first ? '<span class="ss-plus"> + </span>' : ' · ') : '') + (f ? `<span class="rc-ss">${f.first ? '⛓ ' : ''}${n}</span>` : n); }).join('')}</p>`) : '<p class="rc-list mute">Koi exercise nahi</p>'}
        <div class="rc-foot">${ex.length ? `<button class="rc-more" data-a="moreR" data-id="${r.id}" type="button" aria-expanded="${open}">${open ? 'Kam dikhao ▲' : 'Sab dikhao ▼'}</button>` : '<span class="rc-more-sp"></span>'}${madeOn(r) ? `<span class="rc-date">Date created: ${madeOn(r)}</span>` : ''}</div>
        ${o.start ? `<button class="btn wide rc-go" data-a="startR" data-id="${r.id}" type="button">▶ Shuru karo</button>` : ''}</div></div>`; }
/* weekly goal: own choice, else whichever PT target (assessment or latest weekly check-in) was updated last, else 4 */
function ptLatestGoal(p) {
  if (!p) return 0;
  const aT = (p.doc && (p.doc.updatedAt || p.doc.submittedAt)) || 0, aD = (p.doc && p.doc.a && +p.doc.a.daysPerWeek) || 0;
  const cis = (p.checks || []).filter(x => +x.nextDays > 0).sort((x, y) => ((y.updatedAt || y.at || 0) - (x.updatedAt || x.at || 0)));
  const cT = cis[0] ? (cis[0].updatedAt || cis[0].at || 0) : 0, cD = cis[0] ? +cis[0].nextDays : 0;
  return cD && cT >= aT ? cD : (aD || cD || 0);
}
function weekGoal() {
  let d = +S.settings.goal || ptLatestGoal(PT);
  if (!d && USER) try { d = ptLatestGoal(JSON.parse(localStorage.getItem(ptKey(USER.uid)) || 'null')); } catch (e) { }
  return Math.max(1, Math.min(7, d || 4));
}
/* keep weekly workout days identical across main screen ring, PT assessment form, and weekly check-in */
function syncWeeklyGoal(n, src) {
  const g = Math.max(1, Math.min(7, +n || 0));
  if (!g) return;
  S.settings.goal = g; save();
  if (!(isPT() && PT)) return;
  let dirty = false;
  if (src !== 'form' && PT.doc && PT.doc.a && +PT.doc.a.daysPerWeek !== g) {
    PT.doc.a.daysPerWeek = g; PT.doc.updatedAt = Date.now(); dirty = true;
    if (window.cloudPT && window.cloudPT.saveA) Promise.resolve(window.cloudPT.saveA(PT.doc.a, false)).catch(() => { });
  }
  if (src !== 'ci') {
    const ci = ptThisCi();
    if (ci && +ci.nextDays !== g) {
      ci.nextDays = g; ci.updatedAt = Date.now(); dirty = true;
      if (window.cloudPT && window.cloudPT.checkin) Promise.resolve(window.cloudPT.checkin(ci.id, { nextDays: g }, false)).catch(() => { });
    }
  }
  if (dirty) ptKeep();
  [['form', 'daysPerWeek'], ['ci', 'nextDays']].forEach(([k, f]) => {
    if (k === src) return;
    try {
      const dk = ptDraftKey(k), raw = dk && localStorage.getItem(dk);
      if (raw) { const d = JSON.parse(raw); if (d && d.v) { d.v[f] = g; localStorage.setItem(dk, JSON.stringify(d)); } }
    } catch (e) { }
  });
}
function vStart() {
  const last = S.workouts.reduce((a, w) => !a || w.start > a.start ? w : a, null), wk = weekStats();
  const ago = last ? Math.round((new Date().setHours(0, 0, 0, 0) - new Date(last.start).setHours(0, 0, 0, 0)) / 864e5) : 0;
  const mon = new Date(); mon.setHours(0, 0, 0, 0); mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7));
  const days = ['S', 'M', 'T', 'W', 'T', 'F', 'S'], todayI = (new Date().getDay() + 6) % 7;
  const done = new Set(S.workouts.filter(w => w.start >= mon.getTime()).map(w => (new Date(w.start).getDay() + 6) % 7));
  /* days before the first workout ever are not "skipped" (same rule as the History calendar) */
  const first0 = S.workouts.length ? new Date(Math.min(...S.workouts.map(w => w.start))).setHours(0, 0, 0, 0) : Infinity;
  const skipK = k => k < todayI && !done.has(k) && mon.getTime() + k * 864e5 >= first0;
  const hr = new Date().getHours(), hello = hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';
  const fname = String((S.profile && S.profile.name) || '').trim().split(/\s+/)[0].slice(0, 16);
  /* weekly goal ring: days with a workout this week / goal (own setting, else the PT form's days per week, else 4) */
  const goal = weekGoal(), wDone = done.size, RR = 50, C = 2 * Math.PI * RR;
  view.innerHTML = `
    <section class="hero hero2">
      <p class="hero-hi">${hello}${fname ? ',' : ''} <b>${fname ? esc(fname) : 'Arc Log'}</b></p>
      <div class="h2-main">
        <button class="h2-ring${wDone >= goal ? ' full' : ''}" data-a="goal" type="button" aria-label="${L(`Is hafte ${wDone} / ${goal} din. Goal badlo`, `This week ${wDone} of ${goal} days. Change goal`)}">
          <svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="${RR}" class="rg-bg"/><circle cx="60" cy="60" r="${RR}" class="rg-fg"${wDone ? '' : ' style="opacity:0"'} stroke-dasharray="${(C * Math.min(1, wDone / goal)).toFixed(1)} ${C.toFixed(1)}"/></svg>
          <span class="rg-in"><b>${wDone}<small>/${goal}</small></b><span>${wDone >= goal ? L('Goal poora 🔥', 'Goal done 🔥') : 'consistency<br>this week'}</span></span></button>
        <div class="h2-side">${S.workouts.length ? `
          ${last ? `<button class="h2-last" data-a="lastW" data-id="${last.id}" type="button" aria-label="${L('Pichhla workout kholo', 'Open last workout')}">
            <span class="h2-l1">${L('Pichhla workout', 'Last workout')}<em>${ago <= 0 ? L('Aaj', 'Today') : ago === 1 ? L('Kal', 'Yesterday') : L(`${ago} din pehle`, `${ago} days ago`)}</em></span>
            <span class="h2-l2">${esc(last.name || 'Workout')}</span>
            <span class="h2-l3">${(m => m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m} min`)(Math.max(1, Math.round(((last.end || last.start) - last.start) / 60000)))} · ${setsOf(last)} sets</span>
            <span class="h2-foot"><span class="h2-stack">${(xs => xs.slice(0, 3).map(id => thumb(exById(id), 'sm')).join('') + (xs.length > 3 ? `<i class="h2-more">+${xs.length - 3}</i>` : ''))([...new Set((last.items || []).map(it => it.ex))])}</span><span class="h2-go" aria-hidden="true">›</span></span></button>` : ''}
`
          : `<p class="h2-new"><b>${L('Pehla workout shuru karo', 'Start your first workout')}</b>${L('Neeche <b>Abhi shuru karo</b> dabao. Har set ke baad ✓ lagao, aur ye ring bharti jaegi.', 'Tap <b>Start now</b> below. Tick ✓ after each set and this ring fills up.')}</p>`}</div>
      </div>
      <div class="week h2-week" aria-label="${L('Is hafte ke din', 'Days this week')}">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, k) => `<span class="${done.has(k) ? 'on' : k > todayI ? 'later' : ''} ${k === todayI ? 'today' : ''}" title="${done.has(k) ? L('Workout hua', 'Worked out') : ''}">${d}</span>`).join('')}</div>
    </section>
    <div class="start-sticky">
      <div class="start-row"><button class="btn alt start-empty" data-a="empty" type="button"><span class="sb-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg></span><span class="sb-t"><b>Abhi shuru karo</b><small>Bina plan, exercise jodte jao</small></span></button>
        <button class="btn start-new" data-a="newR" type="button"><span class="sb-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></span><span class="sb-t"><b>Plan banao</b><small>Save karo, baar-baar use karo</small></span></button></div>
    </div>
    <div class="sec-h"><h2>Mere workouts</h2>${S.routines.length > 1 ? `<button class="icon-btn r-sbtn${rSearchOn ? ' on' : ''}" data-a="rSearch" type="button" aria-label="${rSearchOn ? L('Search band karo', 'Close search') : L('Workout search karo', 'Search workouts')}" aria-expanded="${rSearchOn}">${rSearchOn ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>' : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>'}</button>` : ''}</div>
    ${S.routines.length > 1 && rSearchOn ? rSearchBox() : ''}
    ${S.routines.length ? tips([['swipe', L('Delete karne ke liye card ko <b>left swipe</b> karo', '<b>Swipe a card left</b> to delete it')]], 'sticky-hint') : ''}
    ${S.routines.length ? '' : '<div class="empty-r">Abhi koi saved workout nahi. "Plan banao" se apna pehla workout banao.</div>'}
    <div id="rcList">${rListHtml(r => rCard(r))}</div>`;
  hookRSearch(r => rCard(r), () => view.querySelectorAll('#rcList .swipe').forEach(el => swipeable(el)));
  view.onclick = e => { const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a;
    if (a === 'empty') startWorkout(null);
    if (a === 'startR') startWorkout(S.routines.find(r => r.id === b.dataset.id));
    if (a === 'newR') { const r = { id: uid(), name: '', items: [], created: Date.now() }; S.routines.unshift(r); save(); editing = r.id; go('workout', 'routine'); }
    if (a === 'editR') { editing = b.dataset.id; go('workout', 'routine'); }
    if (a === 'shareR') shareRoutine(S.routines.find(r => r.id === b.dataset.id));
    if (a === 'moreR') { expanded.has(b.dataset.id) ? expanded.delete(b.dataset.id) : expanded.add(b.dataset.id); render(); }
    if (a === 'viewR') { viewing = b.dataset.id; go('workout', 'rview'); }
    if (a === 'lastW') { const w = S.workouts.find(x => x.id === b.dataset.id); if (w) { const d = new Date(w.start); histMonth = new Date(d.getFullYear(), d.getMonth(), 1); } openFromHome(b.dataset.id); }
    if (a === 'goal') { const cur = weekGoal();
      return modal(`<p class="h" style="margin:0">${L('Hafte ka goal', 'Weekly goal')}</p><p class="small mute" style="margin:4px 0 12px">${L('Hafte me kitne din workout karna hai? Ring isi se bharti hai.', 'How many days a week do you want to work out? The ring fills up toward this.')}</p>
        <div class="goal-pick">${[1, 2, 3, 4, 5, 6, 7].map(n => `<button type="button" data-g="${n}" class="${n === cur ? 'on' : ''}">${n}</button>`).join('')}</div><p class="small mute" style="margin:10px 0 0;text-align:center">${L('din / hafta', 'days / week')}</p>`,
        (e, close) => { const g = e.target.closest('[data-g]'); if (!g) return; const n = +g.dataset.g; syncWeeklyGoal(n, 'home');
          close(); render(); toast(L(`Goal: hafte me ${n} din ✓`, `Goal: ${n} days a week ✓`), 'ok'); }); }
    if (a === 'rSearch') { rSearchOn = !rSearchOn; if (!rSearchOn) rQuery = ''; render(); if (rSearchOn) setTimeout(() => { const q = $('rQ'); q && q.focus(); }, 30); } };
  view.onkeydown = e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.rcard')) { e.preventDefault(); viewing = e.target.dataset.id; go('workout', 'rview'); }
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.hero-lw')) { e.preventDefault(); go('history', e.target.dataset.id); }
    if (e.key === 'Escape' && e.target.id === 'rQ') { rSearchOn = false; rQuery = ''; render(); } };
  view.querySelectorAll('.swipe').forEach(el => swipeable(el));
}
function delRoutine(id) { const r = S.routines.find(x => x.id === id); if (!r || document.querySelector('.modal')) return;
  ask(`"${r.name || 'Ye workout'}" workout delete karna hai?`, () => { trashPut('routine', r); S.routines = S.routines.filter(x => x !== r); save(); render(); trashToast(); }, true); }
/* a tap anywhere outside an open card's Delete button slides the card closed again */
document.addEventListener('pointerdown', e => {
  document.querySelectorAll('.swipe.open').forEach(o => {
    if (e.target.closest('.swipe-del') && o.contains(e.target)) return;
    if (o.contains(e.target) && e.target.closest('.swipe-card')) return;   /* its own card: the card's tap handler closes it */
    const c = o.querySelector('.swipe-card'); c.style.transition = 'transform .22s ease'; c.style.transform = ''; o.classList.remove('open');
    const d = o.querySelector('.swipe-del'); d.tabIndex = -1; d.setAttribute('aria-hidden', 'true');
    setTimeout(() => { if (!o.classList.contains('open')) o.classList.remove('mv'); }, 240);
  });
}, true);
/* Delete acts on finger lift; the browser's click for that same tap comes a moment later and would land on the sheet that just opened */
let GHOST = 0;
document.addEventListener('click', e => { if (Date.now() < GHOST) { GHOST = 0; if (!e.target.closest('.swipe-del')) { e.stopPropagation(); e.preventDefault(); } } }, true);
/* left swipe on a routine card shows a Delete button behind it */
const OPEN = 96;
function swipeable(el, onDel = () => delRoutine(el.dataset.id)) {
  const card = el.querySelector('.swipe-card'), del = el.querySelector('.swipe-del');
  let x0 = 0, y0 = 0, dx = 0, base = 0, drag = false, decided = false, horiz = false;
  const set = (v, anim) => { card.style.transition = anim ? 'transform .22s ease' : 'none'; card.style.transform = v ? `translateX(${v}px)` : ''; el.classList.toggle('open', v <= -OPEN / 2); if (v < 0) el.classList.add('mv'); else if (anim) setTimeout(() => { if (!card.style.transform) el.classList.remove('mv'); }, 240); else el.classList.remove('mv'); del.tabIndex = v <= -OPEN / 2 ? 0 : -1; del.setAttribute('aria-hidden', v <= -OPEN / 2 ? 'false' : 'true'); };
  const closeOthers = () => view.querySelectorAll('.swipe.open').forEach(o => { if (o !== el) { o.querySelector('.swipe-card').style.transition = 'transform .22s ease'; o.querySelector('.swipe-card').style.transform = ''; o.classList.remove('open'); setTimeout(() => o.classList.remove('mv'), 240); } });
  card.addEventListener('pointerdown', e => { if ((e.pointerType === 'mouse' && e.button) || e.target.closest('.grip, textarea') || e.target.closest('.swipe') !== el) return; x0 = e.clientX; y0 = e.clientY; dx = 0; drag = true; decided = false; horiz = false; base = el.classList.contains('open') ? -OPEN : 0; });
  card.addEventListener('pointermove', e => { if (!drag) return; const mx = e.clientX - x0, my = e.clientY - y0;
    if (!decided && Math.hypot(mx, my) > 8) { decided = true; horiz = Math.abs(mx) > Math.abs(my); if (horiz) { closeOthers(); card.setPointerCapture(e.pointerId); const f = document.activeElement; if (f && card.contains(f)) f.blur(); } }
    if (!horiz) return; dx = mx; let v = base + dx; if (v > 0) v = 0; if (v < -OPEN) v = -OPEN - (-OPEN - v) * 0.25; set(v, false); });
  const end = () => { if (!drag) return; drag = false; if (!horiz) return; const v = base + dx; set(v < -OPEN / 2 ? -OPEN : 0, true); };
  card.addEventListener('pointerup', end); card.addEventListener('pointercancel', end);
  /* delete reacts on finger lift, without waiting for the browser's click */
  /* once per tap: on finger lift, or on the click if the lift was lost (a long hold before the swipe can swallow it) */
  let delAt = 0; const fire = () => { if (Date.now() - delAt < 700) return; delAt = Date.now(); GHOST = Date.now() + 500; onDel(); };
  del.addEventListener('pointerup', e => { if (!el.classList.contains('open')) return; e.preventDefault(); e.stopPropagation(); fire(); });
  del.addEventListener('click', e => { e.stopPropagation(); if (el.classList.contains('open') || e.detail === 0) fire(); });
  /* a long press must not open the phone's menu / text selection (it cancels the finger and leaves the card stuck) */
  el.addEventListener('contextmenu', e => { if (!e.target.closest('input, textarea')) e.preventDefault(); });
  card.addEventListener('lostpointercapture', e => { if (e.target === card && drag && horiz) end(); });
  /* a swipe should not also count as a tap on the buttons */
  card.addEventListener('click', e => { if (horiz && Math.abs(dx) > 8) { e.stopPropagation(); e.preventDefault(); horiz = false; return; }
    if (el.classList.contains('open')) { e.stopPropagation(); set(0, true); } }, true);
}
/* workouts done this calendar month */
function monthCount() { const m = new Date(); m.setHours(0, 0, 0, 0); m.setDate(1); return S.workouts.filter(w => w.start >= m.getTime()).length; }
/* personal records set this week: an exercise beats everything logged for it before that workout */
function weekPRs() {
  const mon = new Date(); mon.setHours(0, 0, 0, 0); mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7));
  const val = (ex, s) => { const k = exType(ex).k; return k === 'kt' ? (s.km || 0) : k === 'wr' || k === 'wd' ? (s.w || 0) : (s.r || 0); };
  let n = 0;
  for (const w of S.workouts) { if (w.start < mon.getTime()) continue;
    for (const it of w.items) { const ex = exById(it.ex), done = it.sets.filter(x => x.done); if (!done.length) continue;
      const now = Math.max(...done.map(x => val(ex, x)));
      let before = -1; for (const p of S.workouts) { if (p.start >= w.start) continue; for (const pi of p.items) if (pi.ex === it.ex) for (const ps of pi.sets) if (ps.done) before = Math.max(before, val(ex, ps)); }
      if (before >= 0 && now > before) n++; } }
  return n;
}
function weekStats() { const now = new Date(), mon = new Date(now); mon.setHours(0, 0, 0, 0); mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7));
  const ws = S.workouts.filter(w => w.start >= mon.getTime()); return { n: ws.length, vol: ws.reduce((a, w) => a + volOf(w), 0) }; }


/* ---------- share a routine: short link (Firebase) or a story image ---------- */
const APP_URL = 'https://designer-annapurna.github.io/arc-log-test/app/';
const sharePayload = r => ({ v: 1, name: (r.name || 'Workout').slice(0, 60), items: r.items.slice(0, 40).map(it => { const e = exById(it.ex), tgs = Array.isArray(it.tags) && it.tags.some(Boolean) ? it.tags.map(t => ['w', 'd', 'f'].includes(t) ? t : '') : null; return { ex: it.ex, name: e.name, muscle: e.muscle, equip: e.equip, sets: +it.sets || 3, ...(tgs ? { tags: tgs } : {}), ...(it.g ? { g: String(it.g).slice(0, 16) } : {}), ...(it.note ? { note: String(it.note).slice(0, 300) } : {}) }; }) });
function shareRoutine(r) {
  if (!r) return;
  if (!r.items.length) { toast('Pehle workout me exercise jodo'); return; }
  const { m, close } = modal(`<p class="h" style="margin-top:0">"${esc(r.name || 'Workout')}" share karo</p>
    <button class="share-opt" data-a="link" type="button"><span class="so-ic">🔗</span><span class="sp"><b>Link bhejo</b><br><span class="small mute">WhatsApp, Instagram DM ya kahin bhi. Link kholne wala ye workout apne app me jod sakta hai.</span></span></button>
    <button class="share-opt" data-a="img" type="button"><span class="so-ic" aria-hidden="true">📱</span><span class="sp"><b>Story image banao</b><br><span class="small mute">Instagram story ya WhatsApp status ke liye image.</span></span></button>
    ${r.log && !RO() ? `<button class="share-opt" data-a="savePlan" type="button"><span class="so-ic">📋</span><span class="sp"><b>${L('Saved workouts me jodo', 'Add to saved workouts')}</b><br><span class="small mute">${L('Ye workout aapke "My workouts" me plan ban jaega, agli baar seedha shuru karo.', 'This workout becomes a plan in "My workouts", ready to start next time.')}</span></span></button>` : ''}
    <p class="small" id="shMsg" role="status" style="min-height:1.4em;margin:8px 2px 0;color:var(--mute)"></p>`,
    async (e) => { const a = e.target.closest('[data-a]'); if (!a) return; const msg = m.querySelector('#shMsg');
      if (a.dataset.a === 'savePlan') { const key = x => JSON.stringify(x.items.map(it => [it.ex, +it.sets, it.g ? 1 : 0]));
        const have = S.routines.find(x => key(x) === key(r));   /* same exercises, sets and supersets: already saved */
        if (have) { msg.style.color = 'var(--mute)'; msg.textContent = L(`"${have.name}" pehle se My workouts me hai.`, `"${have.name}" is already in My workouts.`); return; }
        const items = r.items.map(it => { const src = r.log.items.find(x => x.ex === it.ex), o = { ex: it.ex, sets: it.sets }; if (Array.isArray(it.tags) && it.tags.some(Boolean)) o.tags = it.tags; if (it.g) o.g = it.g; if (src && src.note) o.note = src.note; return o; });
        let nm = (r.name || 'Workout').trim().slice(0, 40);
        if (S.routines.some(x => (x.name || '').trim().toLowerCase() === nm.toLowerCase())) nm = `${nm.slice(0, 30)} (${new Date(r.log.start).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })})`;
        const nr = { id: uid(), name: nm, items: normGroups(items), created: Date.now() }; S.routines.unshift(nr); save();
        a.disabled = true; msg.style.color = 'var(--ok)'; msg.textContent = L(`My workouts me jud gaya ✓ (${nr.items.length} exercises)`, `Added to My workouts ✓ (${nr.items.length} exercises)`); return; }
      if (a.dataset.a === 'link') { a.disabled = true; msg.textContent = 'Link ban raha hai…';
        try { const url = await shareLink(r); msg.textContent = '';
          await shareOut({ title: r.name || 'Workout', text: L(`Mera "${r.name || 'Workout'}" workout dekho Arc Log par 💪`, `Check out my "${r.name || 'Workout'}" workout on Arc Log 💪`), url }, () => { msg.style.color = 'var(--ok)'; msg.textContent = 'Link copy ho gaya: ' + url; });
        } catch (x) { msg.style.color = 'var(--bad)'; msg.textContent = navigator.onLine ? 'Link nahi bana. Dobara try karo.' : 'Link banane ke liye internet chahiye.'; }
        a.disabled = false; }
      if (a.dataset.a === 'img') {
        if (r.log) { close(); setTimeout(() => storyOverlayStudio(r), 40); return; }
        a.disabled = true; msg.textContent = 'Image ban rahi hai…';
        try { const blob = await storyImage(r); msg.textContent = '';
          const file = new File([blob], (r.name || 'workout').replace(/[^\w ]+/g, '').trim().replace(/\s+/g, '-') + '-arc-log.png', { type: 'image/png' });
          if (navigator.canShare && navigator.canShare({ files: [file] })) await navigator.share({ files: [file], title: r.name }).catch(() => { });
          else { const u = URL.createObjectURL(blob), aa = document.createElement('a'); aa.href = u; aa.download = file.name; aa.click(); setTimeout(() => URL.revokeObjectURL(u), 4000); msg.style.color = 'var(--ok)'; msg.textContent = 'Image download ho gayi.'; }
        } catch (x) { msg.style.color = 'var(--bad)'; msg.textContent = 'Image nahi bani. Dobara try karo.'; }
        a.disabled = false; } });
}
async function shareLink(r) {
  const p = sharePayload(r), key = JSON.stringify(p);
  if (r.share && r.share.key === key) return APP_URL + '#r/' + r.share.id;   /* unchanged since the last share: same link */
  if (!window.cloudShare) throw new Error('offline');
  const id = await window.cloudShare(p); r.share = { id, key }; if (r.log) r.log.share = r.share; save();
  return APP_URL + '#r/' + id;
}
async function shareOut(data, onCopied) {
  if (navigator.share) { try { await navigator.share(data); return; } catch (x) { if (x && x.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(data.url); } catch (x) { const t = document.createElement('textarea'); t.value = data.url; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); }
  onCopied && onCopied();
}
/* 1080×1920 story picture drawn on a canvas */
async function storyImage(r) {
  const W = 1080, H = 1920, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  try { await document.fonts.load('80px Anton'); await document.fonts.load('600 40px "Fira Sans"'); } catch (x) { }
  const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#0c0d10'); bg.addColorStop(1, '#141820'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const glow = (x, y, rad, col) => { const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); };
  glow(120, 180, 700, 'rgba(142,241,74,.20)'); glow(1000, 900, 700, 'rgba(56,214,255,.14)');
  const rr = (x, y, w, h, rad) => { g.beginPath(); g.moveTo(x + rad, y); g.arcTo(x + w, y, x + w, y + h, rad); g.arcTo(x + w, y + h, x, y + h, rad); g.arcTo(x, y + h, x, y, rad); g.arcTo(x, y, x + w, y, rad); g.closePath(); };
  g.textBaseline = 'alphabetic';
  g.font = '64px Anton, Impact, sans-serif'; g.fillStyle = '#fff'; g.fillText('ARC', 80, 170); const aw = g.measureText('ARC ').width; g.fillStyle = '#8ef14a'; g.fillText('LOG', 80 + aw, 170);
  const lg = r.log, lgDate = lg ? new Date(lg.start).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  g.font = '600 34px "Fira Sans", sans-serif'; g.fillStyle = '#9aa1ad'; g.fillText(lg ? L('WORKOUT HO GAYA', 'WORKOUT DONE') + ' · ' + lgDate.toUpperCase() : L('MERA WORKOUT', 'MY WORKOUT'), 80, 270);
  const name = (r.name || 'Workout').toUpperCase(); let fs = 120; g.font = `${fs}px Anton, Impact, sans-serif`;
  while (g.measureText(name).width > W - 160 && fs > 64) { fs -= 6; g.font = `${fs}px Anton, Impact, sans-serif`; }
  g.fillStyle = '#fff'; g.fillText(name, 80, 270 + fs + 10);
  const ex = r.items.map(it => ({ e: exById(it.ex), sets: it.sets })), sets = r.items.reduce((a, it) => a + (+it.sets || 0), 0);
  g.font = '600 36px "Fira Sans", sans-serif'; g.fillStyle = '#8ef14a'; g.fillText(lg ? `${fmtDur((lg.end - lg.start) / 1000)} · ${sets} sets${volOf(lg) ? ` · ${kg(volOf(lg))} kg` : ''}` : `${ex.length} exercises · ${sets} sets`, 80, 270 + fs + 80);
  const top = 270 + fs + 140, maxRows = 9, rows = ex.slice(0, maxRows), rowH = Math.min(170, Math.floor((1600 - top) / Math.max(rows.length + (ex.length > maxRows ? 1 : 0), 1)));
  const loadImg = src => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
  for (let k = 0; k < rows.length; k++) {
    const y = top + k * rowH, { e, sets: n } = rows[k];
    rr(80, y, W - 160, rowH - 16, 26); g.fillStyle = 'rgba(255,255,255,.05)'; g.fill(); g.strokeStyle = 'rgba(255,255,255,.08)'; g.lineWidth = 2; g.stroke();
    const ts = rowH - 40, tx = 100, ty = y + 12;
    const ph = window.exPhoto && exPhoto(e); let im = null;
    if (ph) im = await loadImg(ph);
    else if (window.exImg) im = await loadImg('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(exImg(e).replace('<svg ', '<svg width="240" height="180" ')));
    rr(tx, ty, ts * 1.25, ts, 18); g.fillStyle = ph ? '#fff' : '#1b1e24'; g.fill();
    if (im) { g.save(); rr(tx, ty, ts * 1.25, ts, 18); g.clip(); const sc = Math.min(ts * 1.25 / im.width, ts / im.height), iw = im.width * sc, ih = im.height * sc; g.drawImage(im, tx + (ts * 1.25 - iw) / 2, ty + (ts - ih) / 2, iw, ih); g.restore(); }
    let t = e.name; g.font = '600 38px "Fira Sans", sans-serif'; const maxW = W - 160 - ts * 1.25 - 200;
    while (g.measureText(t).width > maxW && t.length > 4) t = t.slice(0, -2).trimEnd() + '…';
    g.fillStyle = '#fff'; g.fillText(t, tx + ts * 1.25 + 28, y + (rowH - 16) / 2 + 2);
    g.font = '30px "Fira Sans", sans-serif'; g.fillStyle = '#9aa1ad'; g.fillText(MH[e.muscle] || e.muscle || '', tx + ts * 1.25 + 28, y + (rowH - 16) / 2 + 40);
    g.font = '44px Anton, Impact, sans-serif'; g.fillStyle = '#8ef14a'; g.textAlign = 'right'; g.fillText(`${n}×`, W - 110, y + (rowH - 16) / 2 + (lg ? -4 : 16));
    if (lg) { const li = lg.items.find(it => it.ex === e.id), dn = li ? li.sets.filter(x => x.done) : [], T = exType(e), kk = s => setKey(T, s), bs = dn.reduce((a, s) => !a || kk(s) > kk(a) ? s : a, null);
      if (bs) { g.font = '600 28px "Fira Sans", sans-serif'; g.fillStyle = '#c9ced6'; g.fillText(L('Best: ', 'Best: ') + fmtSet(e, bs), W - 110, y + (rowH - 16) / 2 + 38); } }
    g.textAlign = 'left';
  }
  if (ex.length > maxRows) { g.font = '600 34px "Fira Sans", sans-serif'; g.fillStyle = '#9aa1ad'; g.fillText(L(`+ ${ex.length - maxRows} aur exercises`, `+ ${ex.length - maxRows} more exercises`), 100, top + rows.length * rowH + 40); }
  rr(80, H - 230, W - 160, 140, 34); g.fillStyle = '#8ef14a'; g.fill();
  g.fillStyle = '#10140c'; g.font = '44px Anton, Impact, sans-serif'; g.textAlign = 'center'; g.fillText(L('ARC LOG PAR TRACK KARO', 'TRACK IT ON ARC LOG'), W / 2, H - 165);
  g.font = '600 30px "Fira Sans", sans-serif'; g.fillText('TEST VERSION', W / 2, H - 118); g.textAlign = 'left';
  return new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error('blob')), 'image/png'));
}
/* v158: what the overlays in story.js show, from the finished workout. Numbers the workout does not have stay empty and the overlays that need them are hidden. */
function storyData(r) {
  const lg = r.log, items = (lg.items || []).map(it => ({ e: exById(it.ex), T: exType(exById(it.ex)), sets: it.sets.filter(s => s.done) })).filter(x => x.sets.length);
  const vol = volOf(lg), km = kmOf(lg), sec = items.filter(x => x.T.k === 'kt').reduce((a, x) => a + x.sets.reduce((b, s) => b + (+s.km > 0 ? +s.r || 0 : 0), 0), 0);
  const run = km > 0 && (!vol || items.every(x => x.T.k === 'kt')), sets = items.reduce((a, x) => a + x.sets.length, 0);
  const secs = run && sec ? sec : (lg.end - lg.start) / 1000, d = new Date(lg.start), date = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).toUpperCase();
  const bestOf = x => x.sets.reduce((a, s) => !a || setKey(x.T, s) > setKey(x.T, a) ? s : a, null), up = s => String(s).toUpperCase();
  const lifts = items.filter(x => x.T.k === 'wr').map(x => { const b = bestOf(x), prev = bests(x.e.id, lg.start).w; return { name: x.e.name, equip: x.e.equip, w: +b.w || 0, r: +b.r || 0, prev, pr: prev > 0 && b.w > prev, sets: x.sets.filter(s => s.w > 0).map(s => [+s.w, +s.r || 0]) }; }).filter(x => x.w > 0).sort((a, b) => b.pr - a.pr || b.w - a.w);
  const runRec = items.filter(x => x.T.k === 'kt').map(x => ({ name: x.e.name, v: Math.max(...x.sets.map(s => +s.km || 0)), prev: runBests(x.e.id, lg.start).km, u: 'KM' })).find(x => x.prev > 0 && x.v > x.prev);
  const top = lifts[0], big = run ? String(+km.toFixed(2)) : vol ? kg(vol) : String(sets), bigU = run ? 'KM' : vol ? 'KG' : 'SETS';
  const pace = run && sec ? paceTxt(sec / km).replace(' /km', '') : '', dur = fmtDur(secs), min = Math.max(1, Math.round(secs / 60)), name = String(r.name || 'Workout').trim();
  const rows = items.map(x => { const b = bestOf(x), v = x.sets.reduce((a, s) => a + (s.w || 0) * (s.r || 0), 0), k = x.sets.reduce((a, s) => a + (+s.km || 0), 0);
    return { name: x.e.name, right: k ? kmTxt(k) : v ? kg(v) : x.sets.length + '×', sub: x.T.k === 'kt' ? `${fmtDur(x.sets.reduce((a, s) => a + (+s.r || 0), 0))} · ${paceTxt(runPace(b))}` : `${x.sets.length} ${x.sets.length === 1 ? 'set' : 'sets'} · best ${fmtSet(x.e, b)}` }; });
  const runs = km > 0 ? { big: String(+km.toFixed(2)), dur: sec ? fmtDur(sec) : dur, pace: sec ? paceTxt(sec / km).replace(' /km', '') : '' } : null;   /* the run alone, also inside a weights workout */
  const cover = run ? { v: `${big} KM`, name, sub: [dur, pace && pace + ' /KM'].filter(Boolean).join('  ·  ') } : top ? { v: `${kg(top.w)} KG`, name: top.name, sub: `${top.r} REPS${top.pr ? L(', NAYA RECORD', ', NEW RECORD') : ''}` } : { v: `${sets} SETS`, name: rows[0] ? rows[0].name : name, sub: rows[0] ? up(rows[0].sub) : '' };
  const lines = !run && runs ? [`${big} KG TOTAL`, `${runs.big} KM RUN`] : run ? [`TIME ${dur}`, pace ? `PACE ${pace} /KM` : ''].filter(Boolean) : [vol ? `${big} KG TOTAL` : `${rows.length} EXERCISES`, L(`${sets} SETS, ${min} MINUTE`, `${sets} SETS, ${min} MINUTES`)];
  const punch = run ? (runRec ? L('Ab tak ka sabse lamba run!', 'My longest run yet!') : pace ? `Pace ${pace} /km` : date) : top ? `${top.name} ${kg(top.w)} kg${top.pr ? L('. Naya record!', '. New record!') : ` × ${top.r}`}` : rows[0] ? `${rows[0].name}, ${rows[0].sub.split('best ').pop()}` : name;
  return { run, runs, mix: !!runs && !run, name, date, day: date.split(' ').slice(0, 2).join(' '), dur, min, sets, vol, big, bigU, pace, rows, cover, lines, punch,
    rec: run ? runRec : top && top.pr ? { name: top.name, v: top.w, prev: top.prev, u: 'KG' } : runRec,
    bar: lifts.filter(x => x.equip === 'Barbell' && x.w >= 20 && !/t-?bar|landmine/i.test(x.name)).sort((a, b) => b.w - a.w)[0], steps: lifts.find(x => x.sets.length > 2 || x.sets.length === 2 && x.sets[0][0] !== x.sets[1][0]) };
}
/* v140: Story Studio — Portrait 35mm Film overlay (760x1140) with viewfinder crosshair */
async function storyOverlayStudio(r) {
  try { await document.fonts.load('80px Anton'); await document.fonts.load('800 40px "Fira Sans"'); await document.fonts.load('600 40px "Fira Sans"'); } catch (x) { }
  const lg = r.log;
  const wName = String(r.name || 'Workout').trim().toUpperCase();
  const nameFit = (g, max) => { let t = wName; if (g.measureText(t).width <= max) return t; while (t.length > 3 && g.measureText(t + '…').width > max) t = t.slice(0, -1); return t.trim() + '…'; };   /* v159: at the smallest size it still does not fit */
  const wDate = lg ? new Date(lg.start).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).toUpperCase() : '';
  const sets = r.items.reduce((a, it) => a + (+it.sets || 0), 0);
  const dur = lg ? fmtDur((lg.end - lg.start) / 1000) : '';
  const volNum = lg ? volOf(lg) : 0;
  const vol = volNum ? kg(volNum) : '';
  let runKm = 0, runSec = 0;
  if (lg && Array.isArray(lg.items)) {
    lg.items.forEach(li => {
      if (exType(exById(li.ex)).k === 'kt') {
        li.sets.forEach(s => { if (s.done && +s.km > 0) { runKm += +s.km; runSec += +s.r || 0; } });
      }
    });
  }
  const allKt = r.items.length > 0 && r.items.every(it => exType(exById(it.ex)).k === 'kt');
  const isRun = runKm > 0 && (allKt || volNum === 0);
  const runDistStr = runKm > 0 ? kmTxt(runKm) : '';
  const runTimeStr = runSec > 0 ? fmtDur(runSec) : dur;
  const runPaceStr = runKm > 0 && runSec > 0 ? paceTxt(runSec / runKm) : '';
  const runSpeedStr = runKm > 0 && runSec > 0 ? (runKm / (runSec / 3600)).toFixed(1) + ' km/h' : '';
  const muscles = [...new Set(r.items.map(it => exById(it.ex).muscle).filter(Boolean))].slice(0, 3).join(' · ').toUpperCase();
  const exRows = r.items.slice(0, 6).map(it => {
    const e = exById(it.ex), li = lg && lg.items.find(x => x.ex === it.ex), dn = li ? li.sets.filter(x => x.done) : [];
    const T = exType(e), bs = dn.reduce((a, s) => !a || setKey(T, s) > setKey(T, a) ? s : a, null);
    const bestW = bs && bs.w ? +bs.w : 0;
    const bestShort = bs ? (bs.w ? kg(bs.w) + ' kg × ' + (bs.r || 0) : fmtSet(e, bs)) : '';
    return { id: e.id, ex: e, name: e.name, muscle: (MH[e.muscle] || e.muscle || ''), sets: +it.sets || 0, best: bs ? fmtSet(e, bs) : '', bestW, bestShort };
  });
  const musMap = {};
  r.items.forEach(it => { const e = exById(it.ex), mk = (e.muscle || 'Other').toUpperCase(); musMap[mk] = (musMap[mk] || 0) + (+it.sets || 0); });
  const musRows = Object.entries(musMap).sort((a, b) => b[1] - a[1]).slice(0, 4);
  const musMax = musRows[0] ? musRows[0][1] : 1;
  const topLift = [...exRows].sort((a, b) => b.bestW - a.bestW).find(x => x.bestW > 0) || exRows.find(x => x.best) || exRows[0] || null;
  const exThumbs = {};
  const SD = lg && window.STORY ? storyData(r) : null, isNew = st => !!SD && STORY.has(st);
  const FREE_W = 540, FREE_H = 680;
  const mkSlot = (i = 0) => {
    const col = i % 2, row = Math.floor(i / 2) % 3;
    const fx = Math.max(0.24, Math.min(0.76, (col === 0 ? 0.36 : 0.64) + (i >= 2 ? (i % 2 === 0 ? 0.05 : -0.05) : 0)));
    const fy = Math.max(0.24, Math.min(0.72, 0.32 + row * 0.17 + (col === 1 ? 0.08 : 0)));
    const fRot = i % 2 === 0 ? -0.045 : 0.045;
    return { photo: null, blurBg: null, px: 0, py: 0, pScale: 1, pRot: 0, flip: false, sharp: false, fx, fy, fScale: i >= 2 ? 0.88 : 1, fRot, z: i + 1 };
  };
  const freeIndices = () => {
    const withP = [];
    slots.forEach((s, i) => { if (s && s.photo) withP.push(i); });
    if (withP.length >= 2) return withP;
    const res = new Set(withP);
    if (res.size < 2 && slots[0]) res.add(0);
    if (res.size < 2 && slots[1]) res.add(1);
    return [...res];
  };
  let tab = 'layout', style = 'checklist', accent = 'neon', surface = 'clear', pFilter = 'normal', dim = 0.15, bgPreset = 'midnight';
  let ox = 0.5, oy = 0.62, oScale = 1, oRot = 0;
  let collage = '1', activeSlot = -1, topZ = 2, slots = [mkSlot(0), mkSlot(1), mkSlot(2), mkSlot(3)];
  let snapX = false, snapY = false, leaving = false;
  const hist = [], redoStack = [];
  const snap = () => ({ style, accent, surface, pFilter, dim, bgPreset, ox, oy, oScale, oRot, collage, activeSlot, topZ, slots: slots.map(s => ({ ...s })) });
  const PAL = {
    neon: { fg: '#ffffff', sub: 'rgba(255,255,255,.80)', acc: '#8ef14a', accInk: '#081004', glass: 'rgba(10,12,18,.68)', bd: 'rgba(255,255,255,.26)', sh: 'rgba(0,0,0,.74)', dot: '#8ef14a' },
    gold: { fg: '#ffffff', sub: 'rgba(255,255,255,.82)', acc: '#f5c542', accInk: '#141005', glass: 'rgba(12,11,10,.70)', bd: 'rgba(245,197,66,.48)', sh: 'rgba(0,0,0,.76)', dot: '#f5c542' },
    cyan: { fg: '#ffffff', sub: 'rgba(255,255,255,.82)', acc: '#38d6ff', accInk: '#06141a', glass: 'rgba(8,14,22,.68)', bd: 'rgba(56,214,255,.44)', sh: 'rgba(0,0,0,.74)', dot: '#38d6ff' },
    dark: { fg: '#0f172a', sub: 'rgba(15,23,42,.70)', acc: '#15803d', accInk: '#ffffff', glass: 'rgba(255,255,255,.90)', bd: 'rgba(15,23,42,.22)', sh: 'rgba(255,255,255,.45)', dot: '#1e293b' }
  };
  const LAYOUTS = [
    ['checklist', 'Routine'], ['card', 'Arc Card'], ['strava', 'Strava'], ['side', 'Minimal'],
    ['cinema', 'Cinema'], ['widget', 'iOS Widget'], ['pulse', 'Arc Gauge'],
    ['muscles', 'Muscle Map'], ['film', '35mm Film'], ['kinetic', 'Poster']
  ];
  if (SD) LAYOUTS.unshift(...STORY.styles.filter(x => STORY.ok(x[0], SD)).map(([k, hi, en]) => [k, L(hi, en)]));   /* v158: only the ones this workout can fill */
  /* where a layout starts; a layout the user has not moved goes to its own place when another one is picked */
  const homeOf = st => isNew(st) ? STORY.at(st, SD) : { x: 0.5, y: st === 'film' ? 0.50 : 0.62, s: 1 };
  style = LAYOUTS[0][0];   /* opens on the first one that fits: Naya Record after a record */
  const goHome = () => { const h = homeOf(style); ox = h.x; oy = h.y; oScale = h.s; oRot = 0; };
  const atHome = () => { const h = homeOf(style); return Math.abs(ox - h.x) < 0.001 && Math.abs(oy - h.y) < 0.001 && oScale === h.s && !oRot; };
  goHome();
  const COLLAGES = [['1', '1 Photo'], ['free', 'Free'], ['2v', '2 Split'], ['2h', '2 Side'], ['3', '3 Grid'], ['4', '4 Grid']];
  const ACCS = [['neon', 'Neon'], ['gold', 'Gold'], ['cyan', 'Cyan'], ['dark', 'Ink']];
  const SURFS = [['clear', 'Transparent'], ['border', 'Border'], ['solid', 'Solid']];
  const BG_PRESETS = [
    ['midnight', 'Midnight', 'linear-gradient(135deg,#0f172a,#070a0f)'],
    ['obsidian', 'Obsidian', 'linear-gradient(135deg,#181b22,#050608)'],
    ['sunset', 'Sunset', 'linear-gradient(135deg,#4c1d3d,#9a3412)'],
    ['ocean', 'Ocean', 'linear-gradient(135deg,#082f49,#0f766e)'],
    ['emerald', 'Emerald', 'linear-gradient(135deg,#052e16,#14532d)'],
    ['royal', 'Royal', 'linear-gradient(135deg,#1e1b4b,#581c87)'],
    ['grid', 'Carbon Grid', 'linear-gradient(135deg,#161b22,#0d1117)'],
    ['light', 'Light', 'linear-gradient(135deg,#f8fafc,#cbd5e1)']
  ];
  const FILTERS = [
    ['normal', 'Original', 'none'],
    ['vivid', 'Vivid', 'contrast(1.12) saturate(1.28) brightness(1.03)'],
    ['moody', 'Moody', 'contrast(1.14) saturate(0.80) brightness(0.90)'],
    ['warm', 'Warm', 'sepia(0.22) saturate(1.18) contrast(1.04) brightness(1.02)'],
    ['cool', 'Cool', 'hue-rotate(12deg) saturate(0.92) contrast(1.06) brightness(0.98)'],
    ['fade', 'Fade', 'contrast(0.88) brightness(1.08) saturate(0.82)'],
    ['bw', 'B&W', 'grayscale(1) contrast(1.20)'],
    ['sticker', 'Sticker PNG', 'none']
  ];
  const DIMS = [0, 0.15, 0.30, 0.45, 0.60];
  const getFilterCss = () => (FILTERS.find(x => x[0] === pFilter) || FILTERS[0])[2];
  const drawBgPreset = (g, W, H) => {
    const gr = g.createLinearGradient(0, 0, W * 0.35, H);
    if (bgPreset === 'obsidian') { gr.addColorStop(0, '#14171f'); gr.addColorStop(1, '#050608'); }
    else if (bgPreset === 'sunset') { gr.addColorStop(0, '#2b1024'); gr.addColorStop(0.55, '#7c2d12'); gr.addColorStop(1, '#0f0c18'); }
    else if (bgPreset === 'ocean') { gr.addColorStop(0, '#082f49'); gr.addColorStop(0.55, '#0f3a4a'); gr.addColorStop(1, '#06131c'); }
    else if (bgPreset === 'emerald') { gr.addColorStop(0, '#052e16'); gr.addColorStop(0.55, '#0f3d26'); gr.addColorStop(1, '#050c09'); }
    else if (bgPreset === 'royal') { gr.addColorStop(0, '#1e1b4b'); gr.addColorStop(0.55, '#3b0764'); gr.addColorStop(1, '#090714'); }
    else if (bgPreset === 'grid') { gr.addColorStop(0, '#11161f'); gr.addColorStop(1, '#090c12'); }
    else if (bgPreset === 'light') { gr.addColorStop(0, '#f8fafc'); gr.addColorStop(1, '#e2e8f0'); }
    else { gr.addColorStop(0, '#101827'); gr.addColorStop(0.5, '#0f172a'); gr.addColorStop(1, '#070a0f'); }
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    if (bgPreset === 'grid') {
      const step = Math.round(72 * (W / 1080));
      g.save(); g.strokeStyle = 'rgba(255,255,255,.06)'; g.lineWidth = Math.max(1, Math.round(W / 1080));
      for (let x = 0; x <= W; x += step) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
      for (let y = 0; y <= H; y += step) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
      g.restore();
    }
    if (bgPreset !== 'light') {
      const gl = g.createRadialGradient(W * 0.22, H * 0.20, 0, W * 0.22, H * 0.20, W * 0.85);
      gl.addColorStop(0, accent === 'gold' ? 'rgba(245,197,66,.20)' : accent === 'cyan' ? 'rgba(56,214,255,.20)' : 'rgba(142,241,74,.18)');
      gl.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gl; g.fillRect(0, 0, W, H);
    }
  };
  const slotRects = (W, H) => {
    const gap = Math.round(14 * W / 1080), pad = gap;
    if (collage === '2v') {
      const rh = (H - pad * 2 - gap) / 2;
      return [{ x: pad, y: pad, w: W - pad * 2, h: rh }, { x: pad, y: pad + rh + gap, w: W - pad * 2, h: rh }];
    }
    if (collage === '2h') {
      const rw = (W - pad * 2 - gap) / 2;
      return [{ x: pad, y: pad, w: rw, h: H - pad * 2 }, { x: pad + rw + gap, y: pad, w: rw, h: H - pad * 2 }];
    }
    if (collage === '3') {
      const rh = (H - pad * 2 - gap) / 2, rw = (W - pad * 2 - gap) / 2;
      return [{ x: pad, y: pad, w: W - pad * 2, h: rh }, { x: pad, y: pad + rh + gap, w: rw, h: rh }, { x: pad + rw + gap, y: pad + rh + gap, w: rw, h: rh }];
    }
    if (collage === '4') {
      const rw = (W - pad * 2 - gap) / 2, rh = (H - pad * 2 - gap) / 2;
      return [
        { x: pad, y: pad, w: rw, h: rh },
        { x: pad + rw + gap, y: pad, w: rw, h: rh },
        { x: pad, y: pad + rh + gap, w: rw, h: rh },
        { x: pad + rw + gap, y: pad + rh + gap, w: rw, h: rh }
      ];
    }
    return [{ x: 0, y: 0, w: W, h: H }];
  };
  const rr = (g, x, y, w, h, rad) => { g.beginPath(); g.moveTo(x + rad, y); g.arcTo(x + w, y, x + w, y + h, rad); g.arcTo(x + w, y + h, x, y + h, rad); g.arcTo(x, y + h, x, y, rad); g.arcTo(x, y, x + w, y, rad); g.closePath(); };
  const drawBox = (g, x, y, w, h, rad, P) => {
    if (surface === 'clear') return false;
    g.save(); g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetY = 0;
    rr(g, x, y, w, h, rad);
    if (surface === 'solid') { g.fillStyle = P.glass; g.fill(); g.strokeStyle = P.bd; g.lineWidth = 2.5; g.stroke(); }
    else if (surface === 'border') { g.strokeStyle = accent === 'dark' ? 'rgba(15,23,42,.58)' : 'rgba(255,255,255,.64)'; g.lineWidth = 3.5; g.stroke(); }
    g.restore(); return true;
  };
  const cardRowsCount = Math.max(1, exRows.length);
  const boxOf = () => isNew(style) ? STORY.box(style, SD) : style === 'card' ? [860, 290 + cardRowsCount * 116 + 100] : style === 'strava' ? [580, 560] : style === 'side' ? [680, 440] : style === 'cinema' ? [920, 210] : style === 'widget' ? [760, 420] : style === 'pulse' ? [660, 420] : style === 'checklist' ? [820, 200 + Math.min(5, exRows.length) * 60 + 80] : style === 'muscles' ? [840, 200 + musRows.length * 60 + 80] : style === 'film' ? [760, 1140] : [920, 380];
  const drawChecker = (g, W, H) => {
    const s = Math.max(24, Math.round(W / 24));
    g.fillStyle = '#1b2029'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#262d38';
    for (let y = 0; y < H; y += s) for (let x = (Math.floor(y / s) % 2) * s; x < W; x += s * 2) g.fillRect(x, y, s, s);
  };
  const coverDraw = (g, img, W, H, scMul = 1, offX = 0, offY = 0) => {
    const iw = img.width || img.naturalWidth, ih = img.height || img.naturalHeight;
    const sc = Math.max(W / iw, H / ih) * scMul, dw = iw * sc, dh = ih * sc;
    g.drawImage(img, (W - dw) / 2 + offX * W, (H - dh) / 2 + offY * H, dw, dh);
    return { x: (W - dw) / 2 + offX * W, y: (H - dh) / 2 + offY * H, w: dw, h: dh };
  };
  const drawPhotoInRect = (g, sl, rx, ry, rw, rh, fltCss, isExport, isSingle, idx) => {
    const rad = Math.round(22 * (Math.min(rw, rh) / 520));
    if (!isSingle) {
      g.save();
      rr(g, rx, ry, rw, rh, Math.max(16, Math.min(28, rad)));
      g.fillStyle = '#131823'; g.fill();
      g.clip();
      if (sl.photo) {
        if (fltCss !== 'none') g.filter = fltCss;
        const iw = sl.photo.width || sl.photo.naturalWidth, ih = sl.photo.height || sl.photo.naturalHeight;
        const sc = Math.max(rw / iw, rh / ih) * sl.pScale, dw = iw * sc, dh = ih * sc;
        g.save();
        if (sl.flip) { g.translate(rx + rw / 2, ry + rh / 2); g.scale(-1, 1); g.translate(-(rx + rw / 2), -(ry + rh / 2)); }
        g.drawImage(sl.photo, rx + (rw - dw) / 2 + sl.px * rw, ry + (rh - dh) / 2 + sl.py * rh, dw, dh);
        g.restore();
      } else if (!isExport) {
        g.strokeStyle = 'rgba(255,255,255,.16)'; g.lineWidth = 3; g.setLineDash([12, 10]);
        rr(g, rx + 8, ry + 8, rw - 16, rh - 16, Math.max(12, Math.min(22, rad))); g.stroke();
        g.setLineDash([]);
        g.fillStyle = 'rgba(255,255,255,.52)';
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = '700 64px "Fira Sans", sans-serif'; g.fillText('+', rx + rw / 2, ry + rh / 2 - 22);
        g.font = '700 26px "Fira Sans", sans-serif'; g.fillText(L('Tap to add', 'Tap to add'), rx + rw / 2, ry + rh / 2 + 34);
      }
      g.restore();
      if (!isExport && idx === activeSlot) {
        g.save();
        g.strokeStyle = '#8ef14a'; g.lineWidth = 5;
        rr(g, rx + 2.5, ry + 2.5, rw - 5, rh - 5, Math.max(16, Math.min(28, rad)));
        g.stroke();
        g.restore();
      }
      return;
    }
    /* Single full-frame photo mode with blurred expanded backdrop */
    g.save();
    if (sl.flip) { g.translate(rw / 2, rh / 2); g.scale(-1, 1); g.translate(-rw / 2, -rh / 2); }
    if (isExport) {
      g.filter = (fltCss !== 'none' ? fltCss + ' ' : '') + 'blur(44px) brightness(0.72)';
      coverDraw(g, sl.photo, rw, rh, 1.14, 0, 0);
    } else if (sl.blurBg) {
      g.drawImage(sl.blurBg, 0, 0, rw, rh);
    } else {
      g.fillStyle = '#090b0f'; g.fillRect(0, 0, rw, rh);
    }
    g.restore();
    g.save();
    if (fltCss !== 'none') g.filter = fltCss;
    const iw = sl.photo.width || sl.photo.naturalWidth, ih = sl.photo.height || sl.photo.naturalHeight;
    const baseSc = Math.max(rw / iw, rh / ih), sc = baseSc * sl.pScale, dw = iw * sc, dh = ih * sc;
    const fx = (rw - dw) / 2 + sl.px * rw, fy = (rh - dh) / 2 + sl.py * rh;
    const rot = sl.pRot || 0;
    const floating = sl.pScale < 0.99 || Math.abs(sl.px) > 0.005 || Math.abs(sl.py) > 0.005 || Math.abs(rot) > 0.005;
    g.translate(fx + dw / 2, fy + dh / 2);
    if (rot) g.rotate(rot);
    if (floating) {
      const fr = 28 * (rw / 1080);
      g.save(); g.shadowColor = 'rgba(0,0,0,.48)'; g.shadowBlur = 32 * (rw / 1080); g.shadowOffsetY = 8 * (rw / 1080);
      rr(g, -dw / 2, -dh / 2, dw, dh, fr); g.fillStyle = '#000'; g.fill(); g.restore();
      rr(g, -dw / 2, -dh / 2, dw, dh, fr); g.clip();
    }
    if (sl.flip) g.scale(-1, 1);
    g.drawImage(sl.photo, -dw / 2, -dh / 2, dw, dh);
    g.restore();
  };
  const drawFreeCard = (g, sl, W, H, fltCss, isExport, idx) => {
    const k = (W / 1080) * sl.fScale;
    g.save();
    g.translate(sl.fx * W, sl.fy * H);
    g.rotate(sl.fRot);
    g.scale(k, k);
    const x = -FREE_W / 2, y = -FREE_H / 2, rad = sl.sharp ? 0 : 30;
    g.save();
    g.shadowColor = 'rgba(0,0,0,.52)'; g.shadowBlur = 36; g.shadowOffsetY = 12;
    rr(g, x, y, FREE_W, FREE_H, rad); g.fillStyle = '#131823'; g.fill();
    g.restore();
    g.save();
    rr(g, x, y, FREE_W, FREE_H, rad); g.clip();
    if (sl.photo) {
      if (fltCss !== 'none') g.filter = fltCss;
      const iw = sl.photo.width || sl.photo.naturalWidth, ih = sl.photo.height || sl.photo.naturalHeight;
      const sc = Math.max(FREE_W / iw, FREE_H / ih), dw = iw * sc, dh = ih * sc;
      if (sl.flip) g.scale(-1, 1);
      g.drawImage(sl.photo, -dw / 2, -dh / 2, dw, dh);
    } else {
      g.fillStyle = '#131823'; g.fillRect(x, y, FREE_W, FREE_H);
      g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 4; g.setLineDash([14, 12]);
      rr(g, x + 16, y + 16, FREE_W - 32, FREE_H - 32, 22); g.stroke();
      g.setLineDash([]);
      g.fillStyle = 'rgba(255,255,255,.68)'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '700 84px "Fira Sans", sans-serif'; g.fillText('+', 0, -28);
      g.font = '700 28px "Fira Sans", sans-serif'; g.fillText(L('Tap to add', 'Tap to add'), 0, 44);
    }
    g.restore();
    if (!isExport && idx === activeSlot) {
      rr(g, x, y, FREE_W, FREE_H, rad);
      g.strokeStyle = '#8ef14a';
      g.lineWidth = 6;
      g.stroke();
    }
    g.restore();
  };
  const drawScene = (g, W, H, isExport, onlyOverlay = false) => {
    const P = PAL[accent], k = (W / 1080) * oScale;
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.clearRect(0, 0, W, H);
    const fltCss = getFilterCss();
    const anyPhoto = slots.some(s => !!s.photo);
    if (!onlyOverlay) {
      if (pFilter === 'sticker') {
        if (!isExport) drawChecker(g, W, H);
      } else if (collage === 'free') {
        drawBgPreset(g, W, H);
        freeIndices().sort((a, b) => slots[a].z - slots[b].z).forEach(idx => drawFreeCard(g, slots[idx], W, H, fltCss, isExport, idx));
        if (dim > 0) { g.fillStyle = `rgba(0,0,0,${dim.toFixed(2)})`; g.fillRect(0, 0, W, H); }
      } else if (collage !== '1' || slots[0].photo) {
        if (collage !== '1') drawBgPreset(g, W, H);
        const rs = slotRects(W, H);
        rs.forEach((rc, idx) => drawPhotoInRect(g, slots[idx], rc.x, rc.y, rc.w, rc.h, fltCss, isExport, collage === '1', idx));
        if (dim > 0 && anyPhoto) { g.fillStyle = `rgba(0,0,0,${dim.toFixed(2)})`; g.fillRect(0, 0, W, H); }
        if ((pFilter === 'moody' || pFilter === 'fade') && anyPhoto) {
          const vig = g.createRadialGradient(W / 2, H / 2, W * 0.24, W / 2, H / 2, H * 0.72);
          vig.addColorStop(0, 'rgba(0,0,0,0)');
          vig.addColorStop(1, pFilter === 'moody' ? 'rgba(0,0,0,.44)' : 'rgba(255,248,236,.12)');
          g.fillStyle = vig; g.fillRect(0, 0, W, H);
        }
      } else {
        drawBgPreset(g, W, H);
      }
      if (!isExport && (snapX || snapY)) {
        g.save(); g.strokeStyle = 'rgba(142,241,74,.82)'; g.lineWidth = 3; g.setLineDash([12, 8]);
        if (snapX) { g.beginPath(); g.moveTo(W / 2, 0); g.lineTo(W / 2, H); g.stroke(); }
        if (snapY) { g.beginPath(); g.moveTo(0, H / 2); g.lineTo(W, H / 2); g.stroke(); }
        g.restore();
      }
    }
    if (!onlyOverlay && pFilter !== 'sticker' && isNew(style)) STORY.shade(g, style, W, H, accent === 'dark');
    const cx = ox * W, cy = oy * H;
    g.save(); g.translate(cx, cy); g.rotate(oRot); g.scale(k, k); g.textBaseline = 'alphabetic';
    const hasSh = surface === 'clear';
    const setSh = (blur = 20) => { if (hasSh) { g.shadowColor = P.sh; g.shadowBlur = blur; g.shadowOffsetY = 4; } else { g.shadowColor = 'transparent'; g.shadowBlur = 0; } };
    const brand = (x, y, sz, align = 'left') => {
      g.font = `${sz}px Anton, Impact, sans-serif`;
      const w1 = g.measureText('ARC ').width, w2 = g.measureText('LOG').width;
      const sx = align === 'center' ? x - (w1 + w2) / 2 : align === 'right' ? x - (w1 + w2) : x;
      g.textAlign = 'left'; g.fillStyle = P.fg; g.fillText('ARC ', sx, y); g.fillStyle = P.acc; g.fillText('LOG', sx + w1, y);
    };
    const stats = isRun ? [
      ['DISTANCE', runDistStr],
      ...(runPaceStr ? [['PACE', runPaceStr]] : []),
      ...(runTimeStr ? [['TIME', runTimeStr]] : [])
    ].slice(0, 3) : [
      ...(vol ? [['VOLUME', vol + ' kg']] : []),
      ...(runKm > 0 ? [['DISTANCE', runDistStr]] : []),   /* v158: a run inside a weights workout shows too */
      ...(dur ? [['TIME', dur]] : []),
      ['SETS', String(sets)],
      ...(!vol || !dur ? [['EXERCISES', String(r.items.length)]] : [])
    ].slice(0, 3);
    if (isNew(style)) {
      const bare = STORY.bare(style), [bw, bh] = boxOf();
      if (bare) drawBox(g, -bw / 2, -bh / 2, bw, bh, 40, P);
      STORY.draw(g, style, P, SD, { ink: accent === 'dark', haze: !onlyOverlay && pFilter !== 'sticker' && !(bare && surface === 'solid') });
    } else if (style === 'card') {
      const rows = exRows.slice(0, 6);
      const cw = 860, headH = 274, rowH = 116, footH = 104, ch = headH + Math.max(1, rows.length) * rowH + footH;
      drawBox(g, -cw / 2, -ch / 2, cw, ch, 40, P);
      setSh(18);
      const lx = -cw / 2 + 44, rx = cw / 2 - 44, top = -ch / 2;
      brand(lx, top + 64, 42, 'left');
      g.textAlign = 'right'; g.font = '700 22px "Fira Sans", sans-serif'; g.fillStyle = P.sub;
      g.fillText(L('WORKOUT DONE', 'WORKOUT DONE') + (wDate ? ' · ' + wDate : ''), rx, top + 58);
      g.textAlign = 'left';
      let fs = 80; g.font = `${fs}px Anton, Impact, sans-serif`;
      while (g.measureText(wName).width > cw - 88 && fs > 44) { fs -= 4; g.font = `${fs}px Anton, Impact, sans-serif`; }
      g.fillStyle = P.fg; g.fillText(nameFit(g, cw - 88), lx, top + 162);
      g.font = '700 28px "Fira Sans", sans-serif'; g.fillStyle = P.acc;
      const sumLine = isRun ? [runDistStr, runPaceStr, runTimeStr].filter(Boolean).join('  ·  ') : [dur, sets + ' sets', vol ? vol + ' kg' : ''].filter(Boolean).join('  ·  ');
      g.fillText(sumLine, lx, top + 216);
      g.strokeStyle = P.bd; g.lineWidth = 2; g.beginPath(); g.moveTo(lx, top + 244); g.lineTo(rx, top + 244); g.stroke();
      rows.forEach((er, idx) => {
        const y = top + headH + idx * rowH;
        g.save();
        g.shadowColor = 'transparent'; g.shadowBlur = 0;
        rr(g, lx, y, cw - 88, rowH - 14, 22);
        g.fillStyle = accent === 'dark' ? 'rgba(15,23,42,.06)' : 'rgba(255,255,255,.08)';
        g.fill();
        g.strokeStyle = accent === 'dark' ? 'rgba(15,23,42,.12)' : 'rgba(255,255,255,.14)';
        g.lineWidth = 1.5; g.stroke();
        const th = exThumbs[er.id], ts = 76, tx = lx + 14, ty = y + 13;
        rr(g, tx, ty, ts * 1.25, ts, 14); g.fillStyle = th ? '#ffffff' : 'rgba(255,255,255,.12)'; g.fill();
        if (th) {
          g.save(); rr(g, tx, ty, ts * 1.25, ts, 14); g.clip();
          const sc = Math.min((ts * 1.25) / th.width, ts / th.height), iw = th.width * sc, ih = th.height * sc;
          g.drawImage(th, tx + (ts * 1.25 - iw) / 2, ty + (ts - ih) / 2, iw, ih);
          g.restore();
        }
        g.restore();
        let nm = er.name; g.font = '700 28px "Fira Sans", sans-serif';
        const nmMax = cw - 88 - ts * 1.25 - 210;
        while (g.measureText(nm).width > nmMax && nm.length > 4) nm = nm.slice(0, -2) + '…';
        g.textAlign = 'left'; g.fillStyle = P.fg; g.fillText(nm, tx + ts * 1.25 + 22, y + 48);
        g.font = '600 21px "Fira Sans", sans-serif'; g.fillStyle = P.sub;
        g.fillText(er.muscle, tx + ts * 1.25 + 22, y + 78);
        const erIsRun = exType(er.ex).k === 'kt';
        if (erIsRun && er.best) {
          g.textAlign = 'right'; g.font = '700 24px "Fira Sans", sans-serif'; g.fillStyle = P.acc;
          g.fillText(er.best, rx - 20, y + 62);
        } else {
          g.textAlign = 'right'; g.font = '36px Anton, Impact, sans-serif'; g.fillStyle = P.acc;
          g.fillText(er.sets + '×', rx - 20, y + (er.bestShort ? 48 : 62));
          if (er.bestShort) {
            g.font = '600 21px "Fira Sans", sans-serif'; g.fillStyle = P.sub;
            g.fillText(er.bestShort, rx - 20, y + 78);
          }
        }
      });
      g.save();
      g.shadowColor = 'transparent'; g.shadowBlur = 0;
      rr(g, lx, ch / 2 - 76, cw - 88, 56, 18); g.fillStyle = P.acc; g.fill();
      g.fillStyle = P.accInk; g.font = '30px Anton, Impact, sans-serif'; g.textAlign = 'center';
      g.fillText(L('TRACK IT ON ARC LOG', 'TRACK IT ON ARC LOG'), 0, ch / 2 - 38);
      g.restore();
    } else if (style === 'strava') {
      const cw = 560, ch = 540;
      drawBox(g, -cw / 2, -ch / 2, cw, ch, 40, P);
      setSh(20); g.textAlign = 'center';
      let fs = 54; g.font = `${fs}px Anton, Impact, sans-serif`;
      while (g.measureText(wName).width > cw - 72 && fs > 34) { fs -= 2; g.font = `${fs}px Anton, Impact, sans-serif`; }
      g.fillStyle = P.fg; g.fillText(nameFit(g, cw - 72), 0, -210);
      g.font = '700 20px "Fira Sans", sans-serif'; g.fillStyle = P.sub; g.fillText(wDate || 'SESSION', 0, -176);
      const y0 = -112, gap = 108;   /* v159: the last number no longer touches ARC LOG */
      stats.forEach(([lb, vl], idx) => {
        const y = y0 + idx * gap;
        g.font = '700 20px "Fira Sans", sans-serif'; g.fillStyle = P.sub; g.fillText(lb, 0, y);
        g.font = '76px Anton, Impact, sans-serif'; g.fillStyle = idx === 0 ? P.acc : P.fg; g.fillText(vl, 0, y + 66);
      });
      brand(0, 232, 32, 'center');
    } else if (style === 'side') {
      const cw = 640, ch = 410;
      drawBox(g, -cw / 2, -ch / 2, cw, ch, 34, P);
      setSh(18);
      g.fillStyle = P.acc; rr(g, -cw / 2 + 34, -ch / 2 + 38, 7, ch - 76, 4); g.fill();
      const lx = -cw / 2 + 64, maxW = cw - 98;
      g.textAlign = 'left'; g.font = '800 18px "Fira Sans", sans-serif'; g.fillStyle = P.acc;
      g.fillText([wDate, muscles].filter(Boolean).join('  ·  '), lx, -ch / 2 + 62);
      let fs = 64; g.font = `${fs}px Anton, Impact, sans-serif`;
      while (g.measureText(wName).width > maxW && fs > 36) { fs -= 3; g.font = `${fs}px Anton, Impact, sans-serif`; }
      g.fillStyle = P.fg; g.fillText(nameFit(g, maxW), lx, -ch / 2 + 128);
      const row = stats.map(x => x[1]).join('   ·   ');
      let rfs = 42; g.font = `${rfs}px Anton, Impact, sans-serif`;
      while (g.measureText(row).width > maxW && rfs > 24) { rfs -= 2; g.font = `${rfs}px Anton, Impact, sans-serif`; }
      g.fillStyle = P.fg; g.fillText(row, lx, -ch / 2 + 206);
      if (isRun) {
        g.font = '700 21px "Fira Sans", sans-serif'; g.fillStyle = P.sub;
        g.fillText([runPaceStr ? 'AVG PACE  ·  ' + runPaceStr : '', runSpeedStr].filter(Boolean).join('  ·  ').toUpperCase(), lx, -ch / 2 + 266);
      } else if (topLift) {
        g.font = '700 21px "Fira Sans", sans-serif'; g.fillStyle = P.sub;
        const prefix = 'TOP LIFT  ·  ';
        const suffix = topLift.bestShort ? ('  ·  ' + topLift.bestShort).toUpperCase() : '';
        let nm = String(topLift.name || '').toUpperCase();
        while (nm.length > 4 && g.measureText(prefix + nm + suffix).width > maxW) nm = nm.slice(0, -2) + '…';
        g.fillText(prefix + nm + suffix, lx, -ch / 2 + 266);
      }
      brand(lx, ch / 2 - 42, 30, 'left');
    } else if (style === 'cinema') {
      const cw = 900, ch = 196;
      drawBox(g, -cw / 2, -ch / 2, cw, ch, 24, P);
      setSh(18);
      const lx = -cw / 2 + 34, rx = cw / 2 - 34;
      g.strokeStyle = P.fg; g.lineWidth = 2;
      g.beginPath(); g.moveTo(lx, -ch / 2 + 30); g.lineTo(rx, -ch / 2 + 30); g.moveTo(lx, ch / 2 - 54); g.lineTo(rx, ch / 2 - 54); g.stroke();
      g.textAlign = 'left';
      let nm = wName; g.font = '50px Anton, Impact, sans-serif';
      while (g.measureText(nm).width > 340 && nm.length > 4) nm = nm.slice(0, -2) + '…';
      g.fillStyle = P.fg; g.fillText(nm, lx, 8);
      g.font = '700 17px "Fira Sans", sans-serif'; g.fillStyle = P.sub; g.fillText(wDate || 'SESSION', lx, 34);
      const rs = stats.slice(0, 3), startX = lx + 370, colW = (rx - startX) / rs.length;
      rs.forEach(([lb, vl], idx) => {
        const sx = startX + idx * colW;
        g.font = '800 15px "Fira Sans", sans-serif'; g.fillStyle = P.sub; g.fillText(lb, sx, -24);
        let vfs = 40; g.font = `${vfs}px Anton, Impact, sans-serif`;
        while (g.measureText(vl).width > colW - 18 && vfs > 22) { vfs -= 2; g.font = `${vfs}px Anton, Impact, sans-serif`; }
        g.fillStyle = idx === 0 ? P.acc : P.fg; g.fillText(vl, sx, 22);
      });
      brand(rx, ch / 2 - 18, 24, 'right');
      g.textAlign = 'left';
    } else if (style === 'widget') {
      const cw = 720, ch = 390;
      drawBox(g, -cw / 2, -ch / 2, cw, ch, 46, P);
      setSh(16);
      brand(-cw / 2 + 40, -ch / 2 + 54, 26, 'left');
      g.textAlign = 'right'; g.font = '800 18px "Fira Sans", sans-serif'; g.fillStyle = P.acc; g.fillText(wName.slice(0, 20), cw / 2 - 40, -ch / 2 + 50);
      g.strokeStyle = P.bd; g.lineWidth = 1.8;
      g.beginPath(); g.moveTo(0, -ch / 2 + 78); g.lineTo(0, ch / 2 - 34); g.moveTo(-cw / 2 + 36, 20); g.lineTo(cw / 2 - 36, 20); g.stroke();
      const cells = isRun ? [['DISTANCE', runDistStr], ['PACE', runPaceStr || '—'], ['TIME', runTimeStr || '—'], ['AVG SPEED', runSpeedStr || '—']] : [[stats[0] ? stats[0][0] : 'SETS', stats[0] ? stats[0][1] : String(sets)], [stats[1] ? stats[1][0] : 'TIME', stats[1] ? stats[1][1] : dur || '—'], [stats[2] ? stats[2][0] : 'SETS', stats[2] ? stats[2][1] : String(sets)], ['EXERCISES', String(r.items.length)]];
      [[0, -cw / 2 + 40, -ch / 2 + 122], [1, 30, -ch / 2 + 122], [2, -cw / 2 + 40, 62], [3, 30, 62]].forEach(([idx, x, y]) => {
        const [lb, vl] = cells[idx];
        g.textAlign = 'left'; g.font = '800 17px "Fira Sans", sans-serif'; g.fillStyle = P.sub; g.fillText(lb, x, y);
        let vfs = 54; g.font = `${vfs}px Anton, Impact, sans-serif`;
        while (g.measureText(vl).width > 290 && vfs > 30) { vfs -= 2; g.font = `${vfs}px Anton, Impact, sans-serif`; }
        g.fillStyle = idx === 0 ? P.acc : P.fg; g.fillText(vl, x, y + 60);
      });
    } else if (style === 'pulse') {
      const cw = 640, ch = 400;
      drawBox(g, -cw / 2, -ch / 2, cw, ch, 44, P);
      setSh(20);
      const rad = 185, cy0 = 40;
      g.strokeStyle = accent === 'dark' ? 'rgba(15,23,42,.20)' : 'rgba(255,255,255,.24)'; g.lineWidth = 14; g.lineCap = 'round';
      g.beginPath(); g.arc(0, cy0, rad, Math.PI, 0); g.stroke();
      const frac = Math.min(1, Math.max(0.18, sets / 22));
      g.strokeStyle = P.acc; g.beginPath(); g.arc(0, cy0, rad, Math.PI, Math.PI + frac * Math.PI); g.stroke();
      g.textAlign = 'center';
      const heroVal = isRun ? runDistStr.toUpperCase() : vol ? vol + ' KG' : dur || (sets + ' SETS');
      let hfs = 88; g.font = `${hfs}px Anton, Impact, sans-serif`;
      while (g.measureText(heroVal).width > 340 && hfs > 46) { hfs -= 4; g.font = `${hfs}px Anton, Impact, sans-serif`; }
      g.fillStyle = P.fg; g.fillText(heroVal, 0, cy0 - 10);
      g.font = '800 18px "Fira Sans", sans-serif'; g.fillStyle = P.acc; g.fillText(isRun ? 'TOTAL DISTANCE' : vol ? 'TOTAL VOLUME' : 'SESSION', 0, cy0 + 28);
      g.font = '40px Anton, Impact, sans-serif'; g.fillStyle = P.fg; g.fillText(nameFit(g, cw - 60), 0, cy0 + 82);
      g.font = '700 18px "Fira Sans", sans-serif'; g.fillStyle = P.sub; g.fillText((isRun ? [runPaceStr, runTimeStr, wDate] : [dur, sets + ' SETS', wDate]).filter(Boolean).join('  ·  '), 0, cy0 + 114);
      brand(0, cy0 + 150, 26, 'center');
    } else if (style === 'checklist') {
      const ckRows = exRows.slice(0, 5);
      const cw = 800, headH = 140, rowH = 58, footH = 78, ch = headH + ckRows.length * rowH + footH;
      drawBox(g, -cw / 2, -ch / 2, cw, ch, 36, P);
      setSh(18);
      brand(-cw / 2 + 40, -ch / 2 + 54, 30, 'left');
      g.textAlign = 'right'; g.font = '800 17px "Fira Sans", sans-serif'; g.fillStyle = P.sub; g.fillText(wDate, cw / 2 - 40, -ch / 2 + 50);
      g.textAlign = 'left';
      let fs = 50; g.font = `${fs}px Anton, Impact, sans-serif`;
      while (g.measureText(wName).width > cw - 80 && fs > 32) { fs -= 2; g.font = `${fs}px Anton, Impact, sans-serif`; }
      g.fillStyle = P.fg; g.fillText(nameFit(g, cw - 80), -cw / 2 + 40, -ch / 2 + 116);
      ckRows.forEach((er, idx) => {
        const y = -ch / 2 + headH + idx * rowH;
        g.fillStyle = P.acc; g.font = '800 24px "Fira Sans", sans-serif'; g.fillText('✓', -cw / 2 + 40, y + 36);
        let tn = er.name; g.font = '600 26px "Fira Sans", sans-serif';
        while (g.measureText(tn).width > 440 && tn.length > 4) tn = tn.slice(0, -2) + '…';
        g.fillStyle = P.fg; g.fillText(tn, -cw / 2 + 76, y + 36);
        g.textAlign = 'right'; g.font = '800 23px "Fira Sans", sans-serif'; g.fillStyle = P.acc;
        g.fillText(er.best || er.sets + ' sets', cw / 2 - 40, y + 36); g.textAlign = 'left';
      });
      g.font = '28px Anton, Impact, sans-serif'; g.fillStyle = P.sub;
      g.fillText(stats.map(x => `${x[1]} ${x[0]}`).join('   ·   '), -cw / 2 + 40, ch / 2 - 28);
    } else if (style === 'muscles') {
      const cw = 820, headH = 144, rowH = 58, footH = 80, ch = headH + musRows.length * rowH + footH;
      drawBox(g, -cw / 2, -ch / 2, cw, ch, 36, P);
      setSh(18);
      brand(-cw / 2 + 40, -ch / 2 + 54, 30, 'left');
      g.textAlign = 'right'; g.font = '800 17px "Fira Sans", sans-serif'; g.fillStyle = P.acc; g.fillText('MUSCLE SCAN', cw / 2 - 40, -ch / 2 + 50);
      g.textAlign = 'left';
      let fs = 50; g.font = `${fs}px Anton, Impact, sans-serif`;
      while (g.measureText(wName).width > cw - 80 && fs > 32) { fs -= 2; g.font = `${fs}px Anton, Impact, sans-serif`; }
      g.fillStyle = P.fg; g.fillText(nameFit(g, cw - 80), -cw / 2 + 40, -ch / 2 + 118);
      musRows.forEach(([mk, ct], idx) => {
        const y = -ch / 2 + headH + idx * rowH;
        g.font = '800 19px "Fira Sans", sans-serif'; g.fillStyle = P.fg; g.fillText(mk.slice(0, 14), -cw / 2 + 40, y + 24);
        g.textAlign = 'right'; g.fillStyle = P.acc; g.fillText(ct + ' sets', cw / 2 - 40, y + 24); g.textAlign = 'left';
        const bx = -cw / 2 + 40, bw = cw - 80, by = y + 34, bh = 11;
        rr(g, bx, by, bw, bh, 6); g.fillStyle = accent === 'dark' ? 'rgba(15,23,42,.12)' : 'rgba(255,255,255,.16)'; g.fill();
        rr(g, bx, by, Math.max(22, bw * (ct / musMax)), bh, 6); g.fillStyle = P.acc; g.fill();
      });
      g.font = '28px Anton, Impact, sans-serif'; g.fillStyle = P.sub;
      g.fillText(stats.map(x => `${x[1]} ${x[0]}`).join('   ·   '), -cw / 2 + 40, ch / 2 - 30);
    } else if (style === 'film') {
      const fw = 760, fh = 1140, L = 66;
      if (surface === 'solid') drawBox(g, -fw / 2, -fh / 2, fw, fh, 30, P);
      g.strokeStyle = P.fg; g.lineWidth = 6; g.lineCap = 'square';
      const br = (x, y, sx, sy) => { g.beginPath(); g.moveTo(x, y + sy * L); g.lineTo(x, y); g.lineTo(x + sx * L, y); g.stroke(); };
      br(-fw / 2, -fh / 2, 1, 1); br(fw / 2, -fh / 2, -1, 1); br(-fw / 2, fh / 2, 1, -1); br(fw / 2, fh / 2, -1, -1);
      g.save(); g.strokeStyle = accent === 'dark' ? 'rgba(15,23,42,.35)' : 'rgba(255,255,255,.32)'; g.lineWidth = 2.5;
      g.beginPath(); g.moveTo(-22, 0); g.lineTo(22, 0); g.moveTo(0, -22); g.lineTo(0, 22); g.stroke(); g.restore();
      setSh(16);
      g.fillStyle = '#ff3b4e'; g.beginPath(); g.arc(-fw / 2 + 52, -fh / 2 + 52, 11, 0, Math.PI * 2); g.fill();
      g.textAlign = 'left'; g.fillStyle = P.fg; g.font = '800 25px "Fira Sans", sans-serif';
      g.fillText('REC  ' + (dur || '00:00'), -fw / 2 + 76, -fh / 2 + 60);
      brand(fw / 2 - 42, -fh / 2 + 62, 32, 'right');
      g.textAlign = 'center';
      let fs = 66; g.font = `${fs}px Anton, Impact, sans-serif`;
      while (g.measureText(wName).width > fw - 96 && fs > 36) { fs -= 3; g.font = `${fs}px Anton, Impact, sans-serif`; }
      g.fillStyle = P.fg; g.fillText(nameFit(g, fw - 96), 0, fh / 2 - 96);
      const meta = (isRun ? [runDistStr.toUpperCase(), runPaceStr.toUpperCase(), runTimeStr, wDate] : [vol ? vol + ' KG' : '', sets + ' SETS', r.items.length + ' EX', wDate]).filter(Boolean).join('   |   ');
      g.font = '800 22px "Fira Sans", sans-serif'; g.fillStyle = P.acc; g.fillText(meta, 0, fh / 2 - 44);
      g.textAlign = 'left';
    } else if (style === 'kinetic') {
      const cw = 920, ch = 360;
      drawBox(g, -cw / 2, -ch / 2, cw, ch, 36, P);
      g.textAlign = 'center';
      let gfs = 172; g.font = `${gfs}px Anton, Impact, sans-serif`;
      while (g.measureText(wName).width > 920 && gfs > 80) { gfs -= 6; g.font = `${gfs}px Anton, Impact, sans-serif`; }
      g.strokeStyle = accent === 'dark' ? 'rgba(15,23,42,.20)' : 'rgba(255,255,255,.22)'; g.lineWidth = 4;
      g.strokeText(nameFit(g, 920), 0, -28);
      setSh(22);
      g.fillStyle = P.acc; g.font = '800 21px "Fira Sans", sans-serif'; g.fillText('+   ' + (wDate || 'SESSION') + '   +', 0, -130);
      let fs = 100; g.font = `${fs}px Anton, Impact, sans-serif`;
      while (g.measureText(wName).width > 840 && fs > 48) { fs -= 4; g.font = `${fs}px Anton, Impact, sans-serif`; }
      g.fillStyle = P.fg; g.fillText(nameFit(g, 840), 0, 4);
      const inline = stats.map(x => `${x[1]} ${x[0]}`).join('  //  ');
      let ifs = 32; g.font = `${ifs}px Anton, Impact, sans-serif`;
      while (g.measureText(inline).width > 860 && ifs > 20) { ifs -= 2; g.font = `${ifs}px Anton, Impact, sans-serif`; }
      g.fillStyle = P.acc; g.fillText(inline, 0, 64);
      brand(0, 126, 32, 'center');
    }
    g.restore();
  };
  const { m, close } = modal(`<div class="ov-wrap">
    <div class="ov-top">
      <button class="ov-gbtn" data-a="back" type="button" aria-label="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg></button>
      <button class="ov-gbtn" id="ovUndo" data-a="undo" type="button" aria-label="Undo" disabled><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"/></svg></button>
      <button class="ov-gbtn" id="ovRedo" data-a="redo" type="button" aria-label="Redo" disabled><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M21 7v6h-6"/><path d="M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6 2.3L21 13"/></svg></button>
      <span class="ov-sp"></span>
      <button class="ov-gbtn" data-a="save" type="button" aria-label="Save"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg></button>
      <button class="ov-share" data-a="share" type="button">${L('Share', 'Share')}</button>
    </div>
    <div class="ov-stage">
      <canvas id="ovCv" class="ov-cv" width="1080" height="1920"></canvas>
      <div class="ov-hint" id="ovHint">${L('Drag · Pinch Zoom Out / In · Rotate', 'Drag · Pinch Zoom Out / In · Rotate')}</div>
      <div class="ov-empty" id="ovEmpty">
        <span class="ov-empty-lbl">${L('Apni photo lagao', 'Add your photo')}</span>
        <div class="ov-empty-btns">
          <button type="button" class="pri" data-a="cam">📷 ${L('Camera', 'Camera')}</button>
          <button type="button" data-a="gal">🖼️ ${L('Gallery', 'Gallery')}</button>
        </div>
      </div>
      <div class="ov-load" id="ovLoad" hidden><div class="ov-spin"></div><span id="ovLoadTxt">${L('Ban raha hai…', 'Rendering…')}</span></div>
    </div>
    <div class="ov-panel" id="ovPanel">
      <div class="ov-tray" id="ovTray"></div>
      <div class="ov-tabs" id="ovTabs">
        <button type="button" class="ov-tab on" data-tb="layout"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg><span>${L('Layout', 'Layout')}</span></button>
        <button type="button" class="ov-tab" data-tb="photo"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg><span>${L('Photo', 'Photo')}</span></button>
        <button type="button" class="ov-tab" data-tb="style"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z"/></svg><span>${L('Style', 'Style')}</span></button>
        <button type="button" class="ov-tab" data-tb="filter"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="12" r="5"/><circle cx="15" cy="12" r="5"/></svg><span>${L('Filter', 'Filter')}</span></button>
        <button type="button" class="ov-tab" data-tb="tint"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg><span>${L('Tint', 'Tint')}</span></button>
      </div>
    </div>
    <input type="file" id="ovCamIn" accept="image/*" capture="environment" hidden>
    <input type="file" id="ovGalIn" accept="image/*" multiple hidden>
  </div>`, null);
  m.classList.add('full');
  m._ask = () => !leaving;
  m._guard = proceed => {
    if (leaving || document.querySelector('.modal.ov-ask')) return !!document.querySelector('.modal.ov-ask');
    const { m: am } = modal(`<p class="h">${L('Story studio band karna hai?', 'Leave Story Studio?')}</p>
      <p class="small mute" style="margin-top:-4px">${L('Story Studio me ki hui saari editing hat jayegi.', 'All your edits in Story Studio will be lost.')}</p>
      <button class="btn red wide" data-a="leave" type="button" style="margin-top:10px">${L('Haan, bahar jao', 'Yes, leave')}</button>
      <button class="btn alt wide" data-a="stay" type="button" style="margin-top:8px">${L('Nahi, yahi raho', 'No, stay')}</button>`, (e, c2) => {
      const b = e.target.closest('[data-a]'); if (!b) return;
      c2();
      if (b.dataset.a === 'leave') { leaving = true; proceed(); if (r && r.log && r.log.id) { const d = new Date(r.log.start); histMonth = new Date(d.getFullYear(), d.getMonth(), 1); setTimeout(() => go('history', r.log.id), 40); } }
    }, true);
    am.classList.add('ov-ask', 'nohist');
    return true;
  };
  const cv = m.querySelector('#ovCv'), ctx = cv.getContext('2d'), hint = m.querySelector('#ovHint');
  const emptyEl = m.querySelector('#ovEmpty'), loadEl = m.querySelector('#ovLoad'), loadTxt = m.querySelector('#ovLoadTxt');
  const trayEl = m.querySelector('#ovTray'), undoBtn = m.querySelector('#ovUndo'), redoBtn = m.querySelector('#ovRedo');
  const syncUndoRedo = () => {
    if (undoBtn) undoBtn.disabled = !hist.length;
    if (redoBtn) redoBtn.disabled = !redoStack.length;
  };
  const pushHist = (s = snap()) => { hist.push(s); if (hist.length > 30) hist.shift(); redoStack.length = 0; syncUndoRedo(); };
  const restore = st => {
    style = st.style; accent = st.accent; surface = st.surface; pFilter = st.pFilter; dim = st.dim; bgPreset = st.bgPreset;
    ox = st.ox; oy = st.oy; oScale = st.oScale; oRot = st.oRot;
    collage = st.collage; activeSlot = st.activeSlot; topZ = st.topZ || 2;
    slots = st.slots.map(s => ({ ...s }));
    slots.forEach(s => { if (s.photo) makeBlurBg(s); });
    syncUndoRedo(); renderTray(); paint();
  };
  const setLoading = (on, txt) => {
    loadEl.hidden = !on;
    if (txt && loadTxt) loadTxt.textContent = txt;
  };
  const bgSwatches = () => BG_PRESETS.map(([k, lb, css]) => `<button type="button" class="ov-bgsw${bgPreset === k ? ' on' : ''}" data-bg="${k}" style="--bg:${css}" aria-label="${lb}" title="${lb}"></button>`).join('');
  const renderTray = () => {
    m.querySelectorAll('[data-tb]').forEach(b => b.classList.toggle('on', b.dataset.tb === tab));
    const cur = (activeSlot >= 0 ? slots[activeSlot] : (collage === '1' ? slots[0] : null)) || { photo: null, flip: false };
    if (tab === 'layout') {
      trayEl.innerHTML = LAYOUTS.map(([k, lb]) => `<button type="button" class="ov-chip${style === k ? ' on' : ''}" data-st="${k}">${lb}</button>`).join('');
    } else if (tab === 'photo') {
      const showBg = (collage === '1' && !slots[0].photo) || collage === 'free';
      trayEl.innerHTML = `<button type="button" class="ov-chip pri" data-a="cam">📷 ${L('Camera', 'Camera')}</button>
        <button type="button" class="ov-chip" data-a="gal">🖼️ ${L('Gallery', 'Gallery')}</button>
        ${collage === 'free' ? `<button type="button" class="ov-chip" data-a="addFree">+ ${L('Add Photo', 'Add Photo')}</button>` : ''}
        <button type="button" class="ov-chip${cur.flip ? ' on' : ''}" data-a="flip">⇄ ${L('Flip', 'Flip')}</button>
        <button type="button" class="ov-chip" data-a="savePng">✨ ${L('Overlay PNG', 'Overlay PNG')}</button>
        <span class="ov-sep"></span>
        ${COLLAGES.map(([k, lb]) => `<button type="button" class="ov-chip${collage === k ? ' on' : ''}" data-cg="${k}">${lb}</button>`).join('')}
        ${showBg ? '<span class="ov-sep"></span>' + bgSwatches() : ''}
        <span class="ov-sep"></span>
        <button type="button" class="ov-chip" data-a="rst">↺ ${L('Reset', 'Reset')}</button>
        ${cur.photo ? `<button type="button" class="ov-chip" data-a="rmPhoto">✕ ${L('Remove', 'Remove')}</button>` : ''}`;
    } else if (tab === 'style') {
      trayEl.innerHTML = (isNew(style) && !STORY.bare(style) ? [] : SURFS).map(([k, lb]) => `<button type="button" class="ov-chip${surface === k ? ' on' : ''}" data-sf="${k}">${lb}</button>`).join('')
        + (isNew(style) && !STORY.bare(style) ? '' : '<span class="ov-sep"></span>')
        + ACCS.map(([k, lb]) => `<button type="button" class="ov-dot${accent === k ? ' on' : ''}" data-ac="${k}" style="--dc:${PAL[k].dot}" aria-label="${lb}"></button>`).join('')
        + '<span class="ov-sep"></span>'
        + bgSwatches();
    } else if (tab === 'filter') {
      trayEl.innerHTML = FILTERS.map(([k, lb]) => `<button type="button" class="ov-chip${pFilter === k ? ' on' : ''}" data-fl="${k}">${lb}</button>`).join('');
    } else if (tab === 'tint') {
      trayEl.innerHTML = DIMS.map(v => `<button type="button" class="ov-chip${Math.abs(dim - v) < 0.01 ? ' on' : ''}" data-dm="${v}">${Math.round(v * 100)}%</button>`).join('');
    }
  };
  const paint = () => {
    emptyEl.hidden = collage !== '1' || !!slots[0].photo || pFilter === 'sticker';
    syncUndoRedo();
    drawScene(ctx, cv.width, cv.height, false, false);
  };
  renderTray(); paint();
  if (SD) Promise.all(['500 25px "Fira Mono"', '700 25px "Fira Mono"'].map(f => document.fonts.load(f))).then(() => { if (style === 'bill' && m.isConnected) paint(); }).catch(() => { });   /* the bill's font */
  setTimeout(() => { if (hint) hint.style.opacity = '0'; }, 2800);
  /* Preload exercise thumbnails for Arc Card overlay */
  Promise.all(exRows.map(er => new Promise(res => {
    const ph = window.exPhoto && exPhoto(er.ex);
    const srcUrl = ph || (window.exImg ? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(exImg(er.ex).replace('<svg ', '<svg width="240" height="180" ')) : '');
    if (!srcUrl) return res();
    const im = new Image(); im.onload = () => { exThumbs[er.id] = im; res(); }; im.onerror = () => res(); im.src = srcUrl;
  }))).then(() => { if (style === 'card' && m.isConnected) paint(); });
  const makeBlurBg = sl => {
    if (!sl || !sl.photo) return;
    const bc = document.createElement('canvas'); bc.width = 360; bc.height = 640;
    const bg = bc.getContext('2d');
    const fltCss = getFilterCss();
    bg.imageSmoothingEnabled = true; bg.imageSmoothingQuality = 'high';
    bg.filter = (fltCss !== 'none' ? fltCss + ' ' : '') + 'blur(22px) brightness(0.72)';
    coverDraw(bg, sl.photo, 360, 640, 1.16, 0, 0);
    sl.blurBg = bc;
  };
  const decodePhoto = async f => {
    let raw;
    if (window.createImageBitmap) raw = await createImageBitmap(f, { imageOrientation: 'from-image' });
    else {
      const u = URL.createObjectURL(f);
      raw = await new Promise((res, rej) => { const im = new Image(); im.onload = () => { URL.revokeObjectURL(u); res(im); }; im.onerror = rej; im.src = u; });
    }
    const iw = raw.width || raw.naturalWidth, ih = raw.height || raw.naturalHeight, mx = 2160;
    const sc = Math.min(1, mx / Math.max(iw, ih));
    const nc = document.createElement('canvas'); nc.width = Math.max(1, Math.round(iw * sc)); nc.height = Math.max(1, Math.round(ih * sc));
    const nctx = nc.getContext('2d'); nctx.imageSmoothingEnabled = true; nctx.imageSmoothingQuality = 'high';
    nctx.drawImage(raw, 0, 0, nc.width, nc.height);
    return nc;
  };
  const loadFiles = async fileList => {
    const files = [...(fileList || [])].filter(Boolean).slice(0, (collage === 'free' || collage === '1') ? 12 : 4);
    if (!files.length) return;
    const pre = snap();
    setLoading(true, files.length > 1 ? L('Photos load ho rahi hain…', 'Loading photos…') : L('Photo load ho rahi hai…', 'Loading photo…'));
    await new Promise(res => requestAnimationFrame(() => requestAnimationFrame(res)));
    try {
      const decoded = [];
      for (const f of files) decoded.push(await decodePhoto(f));
      pushHist(pre);
      if (collage === '1' && decoded.length > 1) collage = 'free';
      if (collage === 'free') {
        let lastIdx = -1;
        decoded.forEach((nc, k) => {
          let targetIdx = -1;
          if (k === 0 && activeSlot >= 0 && slots[activeSlot] && !slots[activeSlot].photo) targetIdx = activeSlot;
          else if (slots[0] && !slots[0].photo) targetIdx = 0;
          else if (slots[1] && !slots[1].photo) targetIdx = 1;
          if (targetIdx >= 0) {
            const prev = slots[targetIdx];
            slots[targetIdx] = { ...prev, photo: nc, blurBg: null, px: 0, py: 0, pScale: 1, pRot: 0, flip: false, z: ++topZ };
            makeBlurBg(slots[targetIdx]);
            lastIdx = targetIdx;
          } else {
            const ns = { ...mkSlot(slots.length), photo: nc, z: ++topZ };
            makeBlurBg(ns);
            slots.push(ns);
            lastIdx = slots.length - 1;
          }
        });
        activeSlot = lastIdx;
      } else if (decoded.length > 1) {
        if (collage === '1') collage = decoded.length === 2 ? '2v' : decoded.length === 3 ? '3' : '4';
        decoded.slice(0, 4).forEach((nc, i) => {
          const prev = slots[i] || mkSlot(i);
          slots[i] = { ...prev, photo: nc, blurBg: null, px: 0, py: 0, pScale: 1, flip: false };
          makeBlurBg(slots[i]);
        });
        activeSlot = 0;
      } else {
        const tIdx = activeSlot >= 0 ? activeSlot : 0;
        const prev = slots[tIdx] || mkSlot(tIdx);
        const sl = { ...prev, photo: decoded[0], blurBg: null, px: 0, py: 0, pScale: 1, pRot: 0, flip: false };
        makeBlurBg(sl);
        slots[tIdx] = sl;
        activeSlot = collage === '1' ? -1 : tIdx;
      }
      if (pFilter === 'sticker') pFilter = 'normal';
      renderTray(); paint();
    } catch (e) { toast(L('Photo load nahi hui, dobara try karo', 'Could not load photo'), 'bad'); }
    setLoading(false);
  };
  const makeBlob = async (onlyOverlay = false) => {
    const out = document.createElement('canvas'); out.width = 1080; out.height = 1920;
    drawScene(out.getContext('2d'), 1080, 1920, true, onlyOverlay);
    return new Promise((res, rej) => out.toBlob(b => b ? res(b) : rej(new Error('blob')), 'image/png'));
  };
  const fileName = (onlyOverlay = false) => (r.name || 'workout').replace(/[^\w ]+/g, '').trim().replace(/\s+/g, '-') + (onlyOverlay ? '-overlay-arc-log.png' : pFilter === 'sticker' ? '-sticker-arc-log.png' : '-story-arc-log.png');
  const dlBlob = (b, onlyOverlay = false) => {
    const u = URL.createObjectURL(b), aa = document.createElement('a');
    aa.href = u; aa.download = fileName(onlyOverlay); aa.click();
    setTimeout(() => URL.revokeObjectURL(u), 4000);
    toast(onlyOverlay || pFilter === 'sticker' ? L('Transparent Overlay PNG save ho gaya ✓', 'Transparent Overlay PNG saved ✓') : L('Story HD image save ho gayi ✓', 'HD Story image saved ✓'), 'ok');
  };
  m.querySelector('#ovCamIn').onchange = e => { loadFiles(e.target.files); e.target.value = ''; };
  m.querySelector('#ovGalIn').onchange = e => { loadFiles(e.target.files); e.target.value = ''; };
  const pts = new Map();
  let gest = null;
  const hitOverlay = (clientX, clientY) => {
    const rect = cv.getBoundingClientRect();
    const x = (clientX - rect.left) / Math.max(1, rect.width) * 1080;
    const y = (clientY - rect.top) / Math.max(1, rect.height) * 1920;
    const dx = x - ox * 1080, dy = y - oy * 1920;
    const cos = Math.cos(-oRot), sin = Math.sin(-oRot);
    const lx = (dx * cos - dy * sin) / oScale, ly = (dx * sin + dy * cos) / oScale;
    const [bw, bh] = boxOf();
    return Math.abs(lx) <= bw * 0.56 && Math.abs(ly) <= bh * 0.62 && (!isNew(style) || STORY.hit(style, ly));
  };
  const freeSlotAt = (clientX, clientY) => {
    const rect = cv.getBoundingClientRect();
    const x = (clientX - rect.left) / Math.max(1, rect.width) * 1080;
    const y = (clientY - rect.top) / Math.max(1, rect.height) * 1920;
    const order = freeIndices().sort((a, b) => slots[b].z - slots[a].z);
    for (const idx of order) {
      const sl = slots[idx];
      const dx = x - sl.fx * 1080, dy = y - sl.fy * 1920;
      const cos = Math.cos(-sl.fRot), sin = Math.sin(-sl.fRot);
      const lx = (dx * cos - dy * sin) / sl.fScale, ly = (dx * sin + dy * cos) / sl.fScale;
      if (Math.abs(lx) <= FREE_W / 2 && Math.abs(ly) <= FREE_H / 2) return idx;
    }
    return -1;
  };
  const slotAt = (clientX, clientY) => {
    if (collage === '1') return 0;
    if (collage === 'free') return freeSlotAt(clientX, clientY);
    const rect = cv.getBoundingClientRect();
    const x = (clientX - rect.left) / Math.max(1, rect.width) * 1080;
    const y = (clientY - rect.top) / Math.max(1, rect.height) * 1920;
    const rs = slotRects(1080, 1920);
    const hit = rs.findIndex(rc => x >= rc.x && x <= rc.x + rc.w && y >= rc.y && y <= rc.y + rc.h);
    return hit >= 0 ? hit : activeSlot;
  };
  const startGest = () => {
    const arr = [...pts.values()];
    if (!arr.length) { gest = null; snapX = snapY = false; return; }
    const cx = arr.length === 1 ? arr[0].x : (arr[0].x + arr[1].x) / 2;
    const cy = arr.length === 1 ? arr[0].y : (arr[0].y + arr[1].y) / 2;
    const over = hitOverlay(cx, cy);
    const slIdx = slotAt(cx, cy);
    let target = 'none', slot = activeSlot, wasActive = false;
    if (over) {
      target = 'overlay';
      if (activeSlot !== -1) { activeSlot = -1; renderTray(); paint(); }
    } else if (collage === 'free' && slIdx >= 0) {
      target = 'free'; slot = slIdx; wasActive = (activeSlot === slot);
      slots[slot].z = ++topZ; activeSlot = slot; renderTray(); paint();
    } else if (collage === 'free') {
      target = 'none';
      if (activeSlot !== -1) { activeSlot = -1; renderTray(); paint(); }
    } else if (collage !== '1' && collage !== 'free' && slIdx >= 0) {
      target = 'photo'; slot = slIdx; activeSlot = slot; renderTray();
    } else if (collage === '1' && slots[0].photo) {
      target = 'photo'; slot = 0;
    }
    const sl = slots[slot] || slots[0];
    if (arr.length === 1) {
      gest = { n: 1, target, slot, wasActive, x0: arr[0].x, y0: arr[0].y, ox, oy, px: sl.px, py: sl.py, fx: sl.fx, fy: sl.fy, moved: false, pushed: false, preSnap: snap() };
    } else {
      const dist = Math.hypot(arr[1].x - arr[0].x, arr[1].y - arr[0].y) || 1;
      const ang = Math.atan2(arr[1].y - arr[0].y, arr[1].x - arr[0].x);
      gest = { n: 2, target, slot, mx: cx, my: cy, dist, ang, ox, oy, oScale, oRot, px: sl.px, py: sl.py, pScale: sl.pScale, pRot: sl.pRot || 0, fx: sl.fx, fy: sl.fy, fScale: sl.fScale, fRot: sl.fRot, moved: false, pushed: false, preSnap: snap() };
    }
  };
  cv.addEventListener('pointerdown', e => {
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    cv.setPointerCapture && cv.setPointerCapture(e.pointerId);
    cv.classList.add('drag');
    startGest();
  });
  cv.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId) || !gest) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const rect = cv.getBoundingClientRect(), W = Math.max(1, rect.width), H = Math.max(1, rect.height);
    const arr = [...pts.values()];
    if (arr.length === 1 && gest.n === 1) {
      const md = Math.hypot(arr[0].x - gest.x0, arr[0].y - gest.y0);
      if (md > 5) { gest.moved = true; if (!gest.pushed) { pushHist(gest.preSnap); gest.pushed = true; } }
      if (gest.target === 'none') return;
      const dx = (arr[0].x - gest.x0) / W, dy = (arr[0].y - gest.y0) / H;
      if (gest.target === 'overlay') {
        let nx = gest.ox + dx, ny = gest.oy + dy;
        snapX = Math.abs(nx - 0.5) < 0.025; if (snapX) nx = 0.5;
        snapY = Math.abs(ny - 0.5) < 0.025; if (snapY) ny = 0.5;
        ox = Math.max(0.08, Math.min(0.92, nx)); oy = Math.max(0.08, Math.min(0.92, ny));
      } else if (gest.target === 'free') {
        const sl = slots[gest.slot];
        sl.fx = Math.max(0.08, Math.min(0.92, gest.fx + dx));
        sl.fy = Math.max(0.08, Math.min(0.92, gest.fy + dy));
      } else {
        const sl = slots[gest.slot];
        if (sl && sl.photo) {
          sl.px = Math.max(-0.6, Math.min(0.6, gest.px + dx));
          sl.py = Math.max(-0.6, Math.min(0.6, gest.py + dy));
        }
      }
      paint();
    } else if (arr.length >= 2 && gest.n === 2) {
      if (!gest.pushed) { pushHist(gest.preSnap); gest.pushed = true; }
      gest.moved = true;
      const mx = (arr[0].x + arr[1].x) / 2, my = (arr[0].y + arr[1].y) / 2;
      const dist = Math.hypot(arr[1].x - arr[0].x, arr[1].y - arr[0].y) || 1;
      const ang = Math.atan2(arr[1].y - arr[0].y, arr[1].x - arr[0].x);
      if (gest.target === 'none') return;
      if (gest.target === 'overlay') {
        const normAng = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
        const snapAng = a => { const s = Math.PI / 2, n = Math.round(a / s) * s; return Math.abs(a - n) < 0.055 ? n : a; };
        oScale = Math.max(0.45, Math.min(1.85, gest.oScale * (dist / gest.dist)));
        oRot = snapAng(gest.oRot + normAng(ang - gest.ang));
        let nx = gest.ox + (mx - gest.mx) / W, ny = gest.oy + (my - gest.my) / H;
        snapX = Math.abs(nx - 0.5) < 0.025; if (snapX) nx = 0.5;
        snapY = Math.abs(ny - 0.5) < 0.025; if (snapY) ny = 0.5;
        ox = Math.max(0.08, Math.min(0.92, nx)); oy = Math.max(0.08, Math.min(0.92, ny));
      } else if (gest.target === 'free') {
        const sl = slots[gest.slot];
        const normAng = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
        const snapAng = a => { const s = Math.PI / 2, n = Math.round(a / s) * s; return Math.abs(a - n) < 0.055 ? n : a; };
        sl.fScale = Math.max(0.35, Math.min(2.2, gest.fScale * (dist / gest.dist)));
        sl.fRot = snapAng(gest.fRot + normAng(ang - gest.ang));
        sl.fx = Math.max(0.02, Math.min(0.98, gest.fx + (mx - gest.mx) / W));
        sl.fy = Math.max(0.02, Math.min(0.98, gest.fy + (my - gest.my) / H));
      } else {
        const sl = slots[gest.slot];
        if (sl && sl.photo) {
          sl.pScale = Math.max(0.45, Math.min(3.2, gest.pScale * (dist / gest.dist)));
          sl.px = Math.max(-0.6, Math.min(0.6, gest.px + (mx - gest.mx) / W));
          sl.py = Math.max(-0.6, Math.min(0.6, gest.py + (my - gest.my) / H));
          if (collage === '1') {
            const normAng = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
            const snapAng = a => { const s = Math.PI / 2, n = Math.round(a / s) * s; return Math.abs(a - n) < 0.055 ? n : a; };
            sl.pRot = snapAng((gest.pRot || 0) + normAng(ang - gest.ang));
          }
        }
      }
      paint();
    }
  });
  const endPt = e => {
    const prev = gest;
    pts.delete(e.pointerId);
    if (!pts.size) {
      gest = null; snapX = snapY = false; cv.classList.remove('drag');
      if (prev && prev.n === 1 && !prev.moved && (prev.target === 'photo' || prev.target === 'free') && collage !== '1' && !slots[prev.slot].photo) {
        activeSlot = prev.slot; renderTray(); paint();
        m.querySelector('#ovGalIn').click();
        return;
      }
      if (prev && prev.n === 1 && !prev.moved && prev.wasActive && prev.target === 'free' && slots[prev.slot] && slots[prev.slot].photo) {
        pushHist();
        slots[prev.slot].sharp = !slots[prev.slot].sharp;
        paint();
        return;
      }
      paint();
    } else startGest();
  };
  cv.addEventListener('pointerup', endPt); cv.addEventListener('pointercancel', endPt);
  const stageEl = m.querySelector('.ov-stage');
  if (stageEl) stageEl.addEventListener('pointerdown', e => { if (e.target === stageEl && activeSlot !== -1) { activeSlot = -1; renderTray(); paint(); } });
  m.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.a === 'back') return close();
    if (b.dataset.a === 'undo') {
      if (!hist.length) return;
      redoStack.push(snap());
      return restore(hist.pop());
    }
    if (b.dataset.a === 'redo') {
      if (!redoStack.length) return;
      hist.push(snap());
      return restore(redoStack.pop());
    }
    if (b.dataset.tb) { tab = b.dataset.tb; return renderTray(); }
    if (b.dataset.st) { const own = atHome(); pushHist(); style = b.dataset.st; if (own || style === 'mag') goHome(); else if (style === 'film') oy = 0.50; renderTray(); return paint(); }
    if (b.dataset.sf) { pushHist(); surface = b.dataset.sf; renderTray(); return paint(); }
    if (b.dataset.ac) { pushHist(); accent = b.dataset.ac; renderTray(); return paint(); }
    if (b.dataset.bg) { pushHist(); bgPreset = b.dataset.bg; renderTray(); return paint(); }
    if (b.dataset.fl) {
      pushHist(); pFilter = b.dataset.fl;
      if (pFilter !== 'sticker') slots.forEach(s => { if (s.photo) makeBlurBg(s); });
      renderTray(); return paint();
    }
    if (b.dataset.dm !== undefined) { pushHist(); dim = parseFloat(b.dataset.dm) || 0; renderTray(); return paint(); }
    if (b.dataset.cg) {
      pushHist(); collage = b.dataset.cg; activeSlot = -1;
      renderTray(); return paint();
    }
    if (b.dataset.a === 'addFree') {
      activeSlot = -1;
      return m.querySelector('#ovGalIn').click();
    }
    if (b.dataset.a === 'flip') {
      const fIdx = activeSlot >= 0 ? activeSlot : (collage === '1' ? 0 : -1);
      if (fIdx < 0) { toast(L('Pehle photo par tap karo', 'Tap a photo first'), 'info'); return; }
      const sl = slots[fIdx];
      if (!sl || !sl.photo) { toast(L('Pehle photo lagao', 'Add a photo first'), 'info'); return; }
      pushHist(); sl.flip = !sl.flip; renderTray(); return paint();
    }
    if (b.dataset.a === 'rst') {
      pushHist(); goHome(); topZ = slots.length; activeSlot = -1;
      slots.forEach((s, i) => {
        const d = mkSlot(i);
        s.px = 0; s.py = 0; s.pScale = 1; s.pRot = 0; s.flip = false; s.sharp = false;
        s.fx = d.fx; s.fy = d.fy; s.fScale = d.fScale; s.fRot = d.fRot; s.z = i + 1;
      });
      dim = 0.15; surface = 'clear'; renderTray(); return paint();
    }
    if (b.dataset.a === 'rmPhoto') {
      const rIdx = activeSlot >= 0 ? activeSlot : (collage === '1' ? 0 : -1);
      if (rIdx < 0 || !slots[rIdx] || !slots[rIdx].photo) { toast(L('Pehle photo par tap karo', 'Tap a photo first'), 'info'); return; }
      pushHist();
      if (collage === 'free' && slots.length > 2) slots.splice(rIdx, 1);
      else {
        const prev = slots[rIdx] || mkSlot(rIdx);
        slots[rIdx] = { ...mkSlot(rIdx), fx: prev.fx, fy: prev.fy, fScale: prev.fScale, fRot: prev.fRot, z: prev.z };
      }
      activeSlot = -1; renderTray(); return paint();
    }
    if (b.dataset.a === 'cam') return m.querySelector('#ovCamIn').click();
    if (b.dataset.a === 'gal') return m.querySelector('#ovGalIn').click();
    if (b.dataset.a === 'savePng') {
      b.disabled = true;
      setLoading(true, L('Overlay PNG ban raha hai…', 'Exporting Overlay PNG…'));
      await new Promise(res => requestAnimationFrame(res));
      try { const blob = await makeBlob(true); dlBlob(blob, true); }
      catch (x) { toast(L('PNG nahi bana, dobara try karo', 'Could not create PNG'), 'bad'); }
      setLoading(false); b.disabled = false; return;
    }
    if (b.dataset.a === 'save' || b.dataset.a === 'share') {
      b.disabled = true;
      setLoading(true, L('HD export ho raha hai…', 'Exporting HD…'));
      await new Promise(res => requestAnimationFrame(res));
      try {
        const blob = await makeBlob(false);
        if (b.dataset.a === 'save') dlBlob(blob, false);
        else {
          const file = new File([blob], fileName(false), { type: 'image/png' });
          if (navigator.canShare && navigator.canShare({ files: [file] })) await navigator.share({ files: [file], title: r.name }).catch(() => { });
          else dlBlob(blob, false);
        }
      } catch (x) { toast(L('Image nahi bani, dobara try karo', 'Could not create image'), 'bad'); }
      setLoading(false);
      b.disabled = false;
    }
  });
}
/* opening a shared link: #r/<id> → preview → add to my routines */
/* two kinds of workout links:
   #r/<id>   made by the app's Share button (stored in Firestore shares/<id>)
   #w=<text> written by hand or by an AI, no server needed. Text: "Name;Exercise*sets;A:Exercise*sets~note;…"
             ";" or a new line between parts, "*" or " x " before the sets, "A:" / "B:" = same superset, "~" = note, "+" or %20 = space */
const linkOf = h => { const r = String(h || '').match(/^#r\/([a-z0-9]{5,12})$/); if (r) return r[1];
  const w = String(h || '').match(/^#w=(.+)$/s); if (w) { let t = w[1].replace(/\+/g, ' '); try { t = decodeURIComponent(t); } catch (x) { } return 'w:' + t.slice(0, 4000); } return null; };
let pendingShare = linkOf(location.hash);
const shareSeen = new Set();
if (pendingShare) try { history.replaceState(history.state, '', location.pathname + location.search); } catch (x) { }
async function openShared() {
  if (!pendingShare || !S || !USER || profNeed() || document.querySelector('.modal.shared')) return;
  if (accMode() !== 'full') { if (RO()) { pendingShare = null; toast('Plan khatam hai, shared workout add nahi ho sakta'); } return; }
  if (window.__shBusy) return; window.__shBusy = true; try { await openShared2(); } finally { window.__shBusy = false; }
}
async function openShared2() {
  const id = pendingShare;
  let loading = document.querySelector('.modal.sh-loading');
  if (!loading) { loading = document.createElement('div'); loading.className = 'modal sh-loading'; loading.innerHTML = `<div class="sheet"><div class="sh-load" role="status"><span class="spin" aria-hidden="true"></span><p>Workout load ho raha hai…</p></div></div>`; document.body.appendChild(loading); }
  if (!window.cloudGetShare) { addEventListener('cloud-ready', openShared, { once: true }); return; }
  let d = null; if (id.startsWith('w:')) d = parseWLink(id.slice(2)); else try { d = await window.cloudGetShare(id); } catch (x) { }
  loading.remove();
  pendingShare = null; shareSeen.add(id); try { history.replaceState(history.state, '', location.pathname + location.search); } catch (x) { }
  if (!d) { toast('Ye workout link kaam nahi kar raha'); return; }
  const items = (d.items || []).map(it => ({ ...it, e: exStay(LIB.find(x => x.id === it.ex && (x.name === it.name || x.imgName === it.name))) || matchEx(it.name) || { id: null, name: it.name, muscle: it.muscle, equip: it.equip } }));
  items.forEach(it => { if (it.e.id) { it.name = it.e.name; it.muscle = it.e.muscle; } });
  const { m, close } = modal(`<p class="small mute" style="margin:0">Kisi ne aapke saath workout share kiya</p>
    <h2 style="font-size:28px;margin:4px 0 4px">${esc(d.name || 'Workout')}</h2>
    <p class="small mute" style="margin:0 0 12px">${items.length} exercises · ${items.reduce((a, it) => a + (+it.sets || 0), 0)} sets</p>
    <div class="sh-list">${items.map(it => { const tgs = Array.isArray(it.tags) && it.tags.some(Boolean) ? it.tags.filter(t => ['w', 'd', 'f'].includes(t)).map(t => `<span class="ds-n tag-${t}">${t.toUpperCase()}</span>`).join('') : ''; return `<div class="sh-row">${thumb(it.e.id ? it.e : { ...it.e, id: 'x' }, 'sm')}<span class="sp"><b>${esc(it.name)}</b><br><span class="small mute">${it.e.id ? esc(MH[it.muscle] || it.muscle || '') : L('Nayi exercise (list me nahi thi)', 'New exercise (not in the list)')}${it.note ? ' · ' + esc(it.note) : ''}</span>${tgs ? `<span class="sh-tags">${tgs}</span>` : ''}</span><b class="sh-sets">${+it.sets || 3}×</b></div>`; }).join('')}</div>
    ${items.some(it => it.g) ? '<p class="small mute" style="margin:8px 0 0">⛓ Is workout me supersets bhi hain.</p>' : ''}
    <button class="btn wide" data-a="add" type="button" style="margin-top:14px">+ Apne workouts me jodo</button>
    <button class="btn alt wide" data-a="no" type="button" style="margin-top:8px">Nahi chahiye</button>`,
    (e, close) => { const a = e.target.closest('[data-a]'); if (!a) return;
      if (a.dataset.a === 'no') return close();
      const r = { id: uid(), created: Date.now(), name: (d.name || 'Workout').slice(0, 40), items: items.map(it => {
        let ex = it.e.id ? it.e : null;
        if (!ex) { ex = { id: 'c' + uid(), name: String(it.name).slice(0, 40), muscle: MUSCLES.includes(it.muscle) ? it.muscle : 'Full body', equip: it.equip || 'Other' }; S.custom.push(ex); }
        const sets = Math.min(Math.max(Math.round(+it.sets) || 3, 1), 12), tgs = Array.isArray(it.tags) && it.tags.some(Boolean) ? Array.from({ length: sets }, (_, k) => ['w', 'd', 'f'].includes(it.tags[k]) ? it.tags[k] : '') : null;
        return { ex: ex.id, sets, ...(tgs && tgs.some(Boolean) ? { tags: tgs } : {}), ...(typeof it.g === 'string' && it.g ? { g: it.g.slice(0, 16) } : {}), ...(it.note ? { note: String(it.note).slice(0, 300) } : {}) }; }) };
      normGroups(r.items);
      S.routines.unshift(r); save(); close(); tab = 'workout'; sub = null; render(); toast(L(`"${r.name}" aapke workouts me jud gaya ✓`, `"${r.name}" added to your workouts ✓`), 'ok'); });
  m.classList.add('shared');
  /* opened from a link, so there was no tap yet and Chrome skips its history entry: the phone's back button would close the app.
     A CloseWatcher catches that first back press instead (Android Chrome 120+): the sheet closes and the Workout page shows. */
  if ('CloseWatcher' in window) try {
    const cw = new CloseWatcher();
    cw.onclose = () => { if (m.isConnected) { m.remove(); clearTimeout(modalBackT); } tab = 'workout'; sub = null; try { history.replaceState(ROOT, ''); } catch (x) { } render(); guard(); };
    const mo = new MutationObserver(() => { if (!m.isConnected) { mo.disconnect(); try { cw.destroy(); } catch (x) { } } }); mo.observe(document.body, { childList: true });
  } catch (x) { }
}
/* "#w=" text link → the same shape as a stored share */
function parseWLink(t) {
  const parts = String(t).split(/[;\n]+/).map(x => x.trim()).filter(Boolean); if (parts.length < 2) return null;
  const name = parts.shift().replace(/^name\s*[:=]\s*/i, '').slice(0, 40) || 'Workout', items = [];
  for (const raw of parts.slice(0, 40)) {
    let x = raw, g = null, note = '';
    const gm = x.match(/^([A-H])\s*[:.)]\s*/i); if (gm) { g = 'w' + gm[1].toUpperCase(); x = x.slice(gm[0].length); }
    const nm = x.indexOf('~'); if (nm >= 0) { note = x.slice(nm + 1).trim(); x = x.slice(0, nm); }
    const sm = x.match(/\s*(?:\*|\bx\b|×)\s*(\d{1,2})\s*(?:sets?)?\s*$/i); let sets = 3; if (sm) { sets = +sm[1]; x = x.slice(0, sm.index); }
    x = x.replace(/\s+/g, ' ').trim(); if (!x) continue;
    items.push({ name: x.slice(0, 60), sets: Math.min(Math.max(sets, 1), 12), ...(g ? { g } : {}), ...(note ? { note: note.slice(0, 300) } : {}) });
  }
  return items.length ? { v: 1, name, items } : null;
}
/* find a library exercise for a name written by a person or an AI: same name (case, spaces and brackets ignored), else the one clear best search match */
function matchEx(n) {
  const k = x => String(x || '').toLowerCase().replace(/[^a-z0-9]+/g, ''), want = k(n); if (!want) return null;
  const pool = allEx().filter(e => !e.hidden);
  const same = pool.find(e => k(e.name) === want || (e.imgName && k(e.imgName) === want)); if (same) return same;
  const old = LIB.find(e => e.to && k(e.name) === want); if (old) return exStay(old);   /* the name of a hidden repeat */
  /* "Romanian Deadlift (Barbell)" → "Romanian Deadlift": same name without the bracket, picking the one whose bracket or equipment fits */
  const nb = x => k(String(x).replace(/\(.*?\)/g, '')), br = k((String(n).match(/\((.*?)\)/) || [])[1] || '');
  const base = pool.filter(e => nb(e.name) === nb(n));
  if (base.length) { const fit = base.find(e => br && (k((e.name.match(/\((.*?)\)/) || [])[1]) === br || k(e.equip) === br)) || base.find(e => !/\(/.test(e.name)); if (fit) return fit; }
  /* the same words in another order: "Bent Over Barbell Row" = "Bent-over Row (Barbell)", "Mid Grip Lat Pulldown" = "Lat Pulldown (Mid Grip)" */
  const wset = x => String(x).toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).sort().join(' '), mix = pool.filter(e => wset(e.name) === wset(n)); if (mix.length === 1) return mix[0];
  const sc = pool.map(e => [e, exScore(e, n)]).filter(x => x[1] >= 60).sort((a, b) => b[1] - a[1]);
  return sc.length && sc[0][1] >= 80 && (!sc[1] || sc[0][1] > sc[1][1]) ? sc[0][0] : null;
}
addEventListener('hashchange', () => { const h = linkOf(location.hash);
  if (!h) return; try { history.replaceState(history.state, '', location.pathname + location.search); } catch (x) { }
  if (shareSeen.has(h)) return; pendingShare = h; openShared(); });

/* ---------- routine view: all exercises with sets, Edit and Start on top ---------- */
let SIV = [];
function vRoutineView() {
  const r = S.routines.find(x => x.id === viewing); if (!r) return go('workout');
  const sets = r.items.reduce((a, it) => a + (+it.sets || 0), 0);
  view.innerHTML = `<div class="rv-head"><button class="kebab rv-menu" data-a="rvMenu" type="button" aria-label="Aur options"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg></button><h2 class="rv-name">${esc(r.name || 'Bina naam ka workout')}</h2>${ssBadge(new Set(r.items.filter(x => x.g).map(x => x.g)).size)}${stBadges(r.items)}
      <p class="rc-meta">${r.items.length} exercises · ${sets} sets${madeOn(r) ? ` · Date created: ${madeOn(r)}` : ''}</p>
      <div class="rv-actions rv-dock"><button class="icon-btn danger" data-a="delV" type="button" aria-label="Workout delete karo"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg></button><button class="btn alt" data-a="edit" type="button">Edit</button><button class="icon-btn" data-a="share" type="button" aria-label="Share karo"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg></button><button class="btn wide" data-a="start" type="button">▶ Shuru karo</button></div></div>
    ${r.items.length ? `<ol class="rv-list">${(SIV = ssInfo(normGroups(r.items))) && r.items.map((it, k) => { const e = exById(it.ex);
      const tagRow = routineTagChips(it, 'rv-tags');
      return `<li class="card rv-row${SIV[k] && !SIV[k].last ? ' ss-join' : ''}${ssCls(SIV[k])}"><span class="rv-n">${k + 1}</span>${thumb(e)}<span class="sp"><b class="exn" data-exn="${e.id}">${esc(e.name)}</b>${SIV[k] ? ' ' + ssChip(SIV[k], k, false) : ''}<br><span class="small mute">${esc(MH[e.muscle] || e.muscle)} · ${esc(e.equip)}</span></span><b class="rv-sets">${it.sets}<small> sets</small></b>${tagRow}${noteStrip(it)}</li>`; }).join('')}</ol>`
      : '<div class="empty-r">Is workout me abhi koi exercise nahi. Edit dabakar jodo.</div>'}`;
  view.onclick = e => { const b = e.target.closest('[data-a]'); if (!b) return;
    if (b.dataset.a === 'start') startWorkout(r);
    if (b.dataset.a === 'edit') { editing = r.id; go('workout', 'routine'); }
    if (b.dataset.a === 'share') shareRoutine(r);
    if (b.dataset.a === 'rvMenu') return rvMenu(r);
    if (b.dataset.a === 'delV') ask(`"${r.name || 'Ye workout'}" workout delete karna hai?`, () => { trashPut('routine', r); S.routines = S.routines.filter(x => x !== r); viewing = null; keepSel(); save(); go('workout'); trashToast(); }, true); };
}

/* ⋮ on a saved workout's page */
function rvMenu(r) {
  modal(`<p class="h" style="margin:0 0 10px">${esc(r.name || 'Workout')}</p>
    <button class="share-opt" data-a="dup" type="button"><span class="so-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg></span><span class="sp"><b>Duplicate workout</b><br><span class="small mute">Isi ki copy banao, phir naam ya exercises badlo</span></span></button>`,
    (e, close) => { if (!e.target.closest('[data-a=dup]')) return; close(); setTimeout(() => dupRoutine(r), 120); });
}
/* Duplicate: ask the name (the original's name filled in), save as is or save and keep adding; the copy goes to the top of the list */
function dupRoutine(r) {
  if (RO()) return planOverSheet();
  const { m } = modal(`<p class="h" style="margin:0">Duplicate workout</p><p class="small mute" style="margin:2px 0 10px">"${esc(r.name || 'Workout')}" ki copy banegi. Naam chaho to badal lo.</p>
    <label class="l" for="dupN">Naya workout ka naam</label><input class="in" id="dupN" maxlength="40" autocomplete="off" value="${esc(r.name || '')}">
    <p class="small" id="dupErr" role="alert" style="color:var(--bad);margin:6px 2px 0;min-height:1.2em"></p>
    <button class="btn wide" data-a="save" type="button">Save karo</button>
    <button class="btn alt wide" data-a="edit" type="button" style="margin-top:8px">Save karke aur exercise jodo</button>`,
    (e, close) => { const a = e.target.closest('[data-a]'); if (!a) return;
      const n = m.querySelector('#dupN').value.trim().replace(/\s+/g, ' ').slice(0, 40);
      if (!n) { m.querySelector('#dupErr').textContent = 'Workout ka naam likho.'; m.querySelector('#dupN').focus(); return; }
      const c = JSON.parse(JSON.stringify(r)); c.id = uid(); c.created = Date.now(); c.name = n; delete c.share;
      S.routines.unshift(c); save(); close();
      if (a.dataset.a === 'edit') { viewing = c.id; editing = c.id; keepSel(); setTimeout(() => go('workout', 'routine'), 120); toast(`"${n}" ban gaya. Ab exercise jodo ya badlo.`); }
      else { viewing = null; keepSel(); setTimeout(() => go('workout'), 120); toast(`"${n}" ban gaya, list me sabse upar hai ✓`); } });
  m.querySelector('#dupN').oninput = () => { m.querySelector('#dupErr').textContent = ''; };
  setTimeout(() => { const i = m.querySelector('#dupN'); i.focus(); i.select(); }, 250);
}
/* ---------- routine editor ---------- */
let editing = null;
/* remember which saved workout is open, so a page refresh lands on the same page */
function keepSel() { try { sessionStorage.setItem('arc_sel', JSON.stringify({ viewing, editing })); } catch (e) { } }
try { const k = JSON.parse(sessionStorage.getItem('arc_sel') || 'null'); if (k) { viewing = k.viewing || null; editing = k.editing || null; } } catch (e) { }
const dupExIcon = (it, i) => `<button class="note-ic" data-a="dupEx" data-i="${i}" type="button" aria-label="${esc(exById(it.ex).name)}: ${L('copy banao', 'make a copy')}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg><span>Copy</span></button>`;
function vRoutineEdit() {
  const r = S.routines.find(x => x.id === editing); if (!r) return go('workout');
  normGroups(r.items); const SI = ssInfo(r.items);
  if (!editSnap || editSnap.id !== r.id) { editSnap = { id: r.id, json: JSON.stringify(r), isNew: !(r.name || '').trim() && !r.items.length }; keepSnap(); }
  view.innerHTML = `<label class="l" for="rName">Workout ka naam</label><input class="in" id="rName" value="${esc(r.name)}" maxlength="40" placeholder="Jaise: Push day, Leg day" autocomplete="off" aria-describedby="rNameErr">
    <p class="small" id="rNameErr" role="alert" style="color:var(--bad);margin:6px 2px 0;min-height:0"></p>
    <p class="h" style="margin-top:16px">Exercises</p>
    ${r.items.length ? tips([...(r.items.length > 1 ? [['grip', L('<b>⠿</b> pakad kar upar-neeche khiskao: order badlega', 'Hold <b>⠿</b> and drag: changes the order')]] : []),
      ['swipe', L('Exercise hatane ke liye <b>left swipe</b> karo', '<b>Swipe left</b> to remove an exercise')],
      ...(r.items.length > 1 ? [['chain', L('<b>Superset</b>: 2 exercise bina rest ke, ek ke baad ek', '<b>Superset</b>: 2 exercises back to back, no rest')]] : []),
      ['tag', L('Set pill (<b>1, 2</b>) dabao: <b>W / D / F</b> set type', 'Tap set pill (<b>1, 2</b>): <b>W / D / F</b> set type')],
      ['tap', L('Photo ya naam dabao: exercise kaise karni hai', 'Tap the photo or name: how to do the exercise')]]) : ''}
    <div id="exList">${r.items.map((it, i) => { syncTags(it); const nSets = Math.max(1, Math.min(12, Math.round(+it.sets) || 3)); const tagRow = `<div class="ri-tags">${Array.from({ length: nSets }, (_, j) => { const tg = (it.tags && it.tags[j]) || ''; return `<button class="set-tag ri-tbtn${tg ? ' tag-' + tg : ''}" type="button" data-a="rtag" data-i="${i}" data-s="${j}" aria-label="Set ${j + 1} type">${tg ? tg.toUpperCase() : j + 1}</button>`; }).join('')}</div>`;
      return `<div class="swipe srow ri-wrap${SI[i] && !SI[i].last ? ' ss-join' : ''}" data-i="${i}"><button class="swipe-del" data-a="swDel" type="button" tabindex="-1" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>Delete</button><div class="card ri swipe-card${ssCls(SI[i])}">
      <button class="grip" type="button" aria-label="${esc(exById(it.ex).name)}: order badlo (khiskao, ya arrow keys)"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="9" cy="6" r="1.7"/><circle cx="15" cy="6" r="1.7"/><circle cx="9" cy="12" r="1.7"/><circle cx="15" cy="12" r="1.7"/><circle cx="9" cy="18" r="1.7"/><circle cx="15" cy="18" r="1.7"/></svg></button>
      ${thumb(exById(it.ex), 'sm')}<span class="sp ri-name"><b class="exn" data-exn="${it.ex}">${esc(exById(it.ex).name)}</b><span class="ri-meta">${esc(MH[exById(it.ex).muscle] || exById(it.ex).muscle || '')} · ${esc(exById(it.ex).equip || '')}</span></span><span class="ri-acts">${dupExIcon(it, i)}${noteIcon(it, i)}</span>
      
      <div class="ss-line ri-bot">${r.items.length > 1 || it.g ? ssChip(SI[i], i) : '<span></span>'}<div class="setsL small mute"><span>Sets</span><button class="stp" data-a="setsDn" data-i="${i}" type="button" aria-label="${esc(exById(it.ex).name)}: ek set kam karo" ${+it.sets <= 1 ? 'disabled' : ''}>−</button><input class="setsIn" type="number" inputmode="numeric" min="1" max="12" step="1" value="${it.sets}" data-sets="${i}" aria-label="${esc(exById(it.ex).name)} ke sets"><button class="stp" data-a="setsUp" data-i="${i}" type="button" aria-label="${esc(exById(it.ex).name)}: ek set badhao" ${+it.sets >= 12 ? 'disabled' : ''}>+</button></div></div>
      ${tagRow}
      ${noteStrip(it, i)}
      </div></div>`; }).join('') || '<p class="mute">Abhi koi exercise nahi.</p>'}</div>
    <div class="row" style="margin-top:16px">${editSnap.isNew ? `<button class="btn alt sp" data-a="cancelNew" type="button">${L('Cancel', 'Cancel')}</button>` : `<button class="btn red sp" data-a="del" type="button">${L('Workout delete', 'Delete workout')}</button>`}${editSnap.isNew ? '<button class="btn sp" data-a="done" type="button">Save</button>' : `<button class="btn sp upd ${editDirty() ? '' : 'off'}" data-a="done" type="button">Update</button>`}</div>
    <div class="fab-space" aria-hidden="true"></div>${ADD_FAB('add')}`;
  $('rName').oninput = e => { r.name = e.target.value.trim() ? e.target.value : ''; $('rName').classList.remove('bad'); $('rNameErr').textContent = ''; save(); updBtn(); };
  if (!r.name) setTimeout(() => { const n = $('rName'); if (n && !n.value) n.focus(); }, 60);
  view.oninput = e => { const t = e.target;
    if (t.dataset.note != null) { const it = r.items[+t.dataset.note]; if (it) { it.note = t.value.slice(0, 300); if (!it.note) delete it.note; save(); updBtn(); } return; }
    if (t.dataset.sets == null) return; const v = num(t.value), ok = v != null && Number.isInteger(v) && v >= 1 && v <= 12;
    t.classList.toggle('bad', !ok); if (ok) { r.items[+t.dataset.sets].sets = v; save(); const bx = t.parentNode; bx.querySelector('[data-a=setsDn]').disabled = v <= 1; bx.querySelector('[data-a=setsUp]').disabled = v >= 12; } };
  view.onchange = e => { const t = e.target; if (t.dataset.sets == null) return; const v = num(t.value), it = r.items[+t.dataset.sets];
    if (v == null || v < 1 || v > 12 || !Number.isInteger(v)) toast('Sets 1 se 12 ke beech rakho'); it.sets = Math.max(1, Math.min(12, Math.round(v || it.sets || 3))); syncTags(it); if (it.g) r.items.forEach(x => { if (x.g === it.g) { x.sets = it.sets; syncTags(x); } }); save(); return render(); };
  view.onclick = e => { const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a, i = +b.dataset.i;
    if (a === 'add') pickExercises({ kind: 'routine', id: r.id });
    if (a === 'dupEx') { const it = r.items[i]; if (!it) return; const copy = { ex: it.ex, sets: it.sets, ...(Array.isArray(it.tags) ? { tags: [...it.tags] } : {}), ...(it.note ? { note: it.note } : {}) }; r.items.splice(i + 1, 0, copy); normGroups(r.items); save(); updBtn(); render(); toast(L('Exercise duplicate ho gayi ✓', 'Exercise duplicated ✓'), 'ok'); return; }
    if (a === 'note') return r.items[i] && noteSheet(r.items[i], () => { save(); render(); });
    if (a === 'rtag') { const it = r.items[i], j = +b.dataset.s; if (!it) return; return setTagSheet({ items: r.items }, i, j, () => { save(); updBtn(); render(); }, true); }
    if (a === 'setsUp' || a === 'setsDn') { const it = r.items[i]; if (!it) return; const v = Math.max(1, Math.min(12, (Math.round(+it.sets) || 3) + (a === 'setsUp' ? 1 : -1)));
      if (it.g && r.items.some(x => x !== it && x.g === it.g)) { r.items.forEach(x => { if (x.g === it.g) { x.sets = v; syncTags(x); } }); save(); return render(); }
      it.sets = v; syncTags(it); save(); return render(); }
    if (a === 'ss') ssMenu(r.items, i, () => { save(); render(); });
    if (a === 'cancelNew') { const leave = () => { S.routines = S.routines.filter(x => x !== r); editing = null; editSnap = null; keepSnap(); keepSel(); save(); const st = history.state || ROOT; if (st.d > 0 && !st.m) history.back(); else go('workout'); };
      if (!(r.name || '').trim() && !r.items.length) return leave();
      return ask(L('Ye naya workout save nahi hua. Chhod dena hai?', 'This new workout is not saved. Discard it?'), () => { leave(); toast(L('Workout chhod diya', 'Workout discarded'), 'ok'); }, true); }
    if (a === 'del') ask(`"${r.name || 'Ye workout'}" delete karna hai?`, () => { const keep = editSnap && editSnap.id === r.id && !editSnap.isNew ? JSON.parse(editSnap.json) : r; if (keep.items.length || (keep.name || '').trim()) trashPut('routine', keep); S.routines = S.routines.filter(x => x !== r); editSnap = null; keepSnap(); save(); go('workout'); trashToast(); }, true);
    if (a === 'done') { if (!nameOk()) return; const was = editSnap && !editSnap.isNew, ch = editDirty(); editSnap = null; keepSnap(); if (!was) toast('Workout save ho gaya ✓'); else if (ch) toast('Workout update ho gaya ✓'); const st = history.state || ROOT; if (st.d > 1 && !st.m) history.back(); else go('workout'); } };
  view.querySelectorAll('.ri-wrap').forEach(w => swipeable(w, () => { const i = +w.dataset.i, it = r.items[i]; if (!it || document.querySelector('.modal')) return;
    ask(`"${exById(it.ex).name}" ko is workout se hatana hai?`, () => { r.items.splice(i, 1); normGroups(r.items); save(); render(); toast('Exercise hata di'); }, true); }));
  sortable($('exList'), (from, to) => { const [m] = r.items.splice(from, 1); r.items.splice(to, 0, m); normGroups(r.items); save(); render(); });
  noteSwipes(r.items, () => { save(); render(); });
}
/* snapshot of the workout when the editor opened, to ask before leaving with unsaved changes */
let editSnap = null;
try { editSnap = JSON.parse(sessionStorage.getItem('arc_snap') || 'null'); } catch (e) { }
const snapKey = () => 'arclog_snap_' + USER.uid;
function keepSnap() { try { editSnap ? sessionStorage.setItem('arc_snap', JSON.stringify(editSnap)) : sessionStorage.removeItem('arc_snap'); } catch (e) { }
  /* v159: also kept past closing the app, with the edited plan as it is now (cur) */
  if (USER) try { const r = editSnap && S && S.routines.find(x => x.id === editSnap.id); r ? localStorage.setItem(snapKey(), JSON.stringify({ ...editSnap, cur: canon(r) })) : localStorage.removeItem(snapKey()); } catch (e) { } }
/* fields sorted by name: the account gives them back in another order */
const canon = v => JSON.stringify(v, (k, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map(y => [y, x[y]])) : x);
/* v159: the app was closed in the middle of editing a saved workout (no Update pressed): the workout is as it was before. A new one that is still empty
   is dropped, one with exercises stays. Not after a refresh (arc_snap is still there and the editor goes on), and not if the workout was changed
   somewhere else since. last = the account's copy is in, so it is settled for good. */
function dropHalfEdit(last) {
  if (!S || !USER || editSnap || accMode() !== 'full') return; let k = null; try { k = JSON.parse(localStorage.getItem(snapKey()) || 'null'); } catch (e) { } if (!k) return;
  const i = S.routines.findIndex(r => r.id === k.id), r = S.routines[i]; let ch = false;
  if (r && canon(r) === k.cur) try {
    if (!k.isNew) { const o = JSON.parse(k.json); ch = canon(o) !== k.cur; S.routines[i] = o; }
    else if (!(r.name || '').trim()) { ch = true; if (r.items.length) S.routines[i] = { ...r, name: 'Workout' }; else S.routines.splice(i, 1); }
  } catch (e) { }
  if (last) { try { localStorage.removeItem(snapKey()); } catch (e) { } if (ch) save(); }
}
function editDirty() { const r = S.routines.find(x => x.id === editing); return !!(editSnap && r && editSnap.id === r.id && editSnap.json !== JSON.stringify(r)); }
/* a brand-new plan left completely empty is just dropped, no question */
function dropEmptyOk() { const r = S.routines.find(x => x.id === editing); return !!(r && !(r.name || '').trim() && !r.items.length); }
function askLeave(then, noHist) {
  if (document.querySelector('.modal.leave')) return;
  const { m: lm } = modal(`<p class="h">Changes save karne hain?</p><p class="small mute" style="margin-top:-4px">Is workout me aapne kuch badla hai.</p>
    <button class="btn wide" data-a="save" type="button" style="margin-top:10px">Haan, save karo</button>
    <button class="btn red wide" data-a="drop" type="button" style="margin-top:8px">Nahi, changes hatao</button>
    <button class="btn alt wide" data-a="stay" type="button" style="margin-top:8px">Edit karte raho</button>`, (e, close) => { const a = e.target.closest('[data-a]'); if (!a) return; close();
      if (a.dataset.a === 'save') { if (!nameOk()) return; editSnap = null; keepSnap(); setTimeout(then, 80); }
      if (a.dataset.a === 'drop') { const k = S.routines.findIndex(x => x.id === editSnap.id);
        if (k >= 0) { if (editSnap.isNew) { S.routines.splice(k, 1); editing = null; } else S.routines[k] = JSON.parse(editSnap.json); }
        editSnap = null; keepSnap(); keepSel(); save(); setTimeout(then, 80); toast('Changes hata diye'); } }, noHist);
  lm.classList.add('leave'); if (noHist) lm.classList.add('nohist');
}
/* plan with no name and no exercises: throw it away instead of saving */
function dropEmpty() {
  const r = S.routines.find(x => x.id === editing);
  if (!r || (r.name || '').trim() || r.items.length) return false;
  S.routines = S.routines.filter(x => x !== r); editing = null; viewing = null;
  keepSel(); save(); return true;
}
/* a routine needs a name: show the error under the field instead of leaving */
function nameOk() {
  const r = S.routines.find(x => x.id === editing), n = $('rName');
  if (!r || !n) return true;
  const nm = (r.name || '').trim().toLowerCase(), dup = false;
  if (nm && !dup) return true;
  n.classList.add('bad'); $('rNameErr').textContent = dup ? 'Is naam ka workout pehle se hai. Koi aur naam do.' : 'Workout ka naam likho.'; n.focus(); n.scrollIntoView({ block: 'center', behavior: 'smooth' }); return false;
}
/* drag the ⠿ handle to reorder rows; arrow keys on the handle do the same */
function sortable(list, onMove, rowSel = '.ri-wrap') {
  if (!list) return;
  const rows = () => [...list.querySelectorAll(rowSel)];
  list.addEventListener('keydown', e => { const g = e.target.closest('.grip'); if (!g || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
    e.preventDefault(); const i = +g.closest(rowSel).dataset.i, j = i + (e.key === 'ArrowUp' ? -1 : 1); if (j < 0 || j >= rows().length) return;
    onMove(i, j); const ng = $('exList') && $('exList').querySelectorAll('.grip')[j]; if (ng) ng.focus(); });
  /* the drag starts only after the handle is held for a moment, so a passing touch does not move a card by mistake */
  list.addEventListener('pointerdown', e => {
    const g = e.target.closest('.grip'); if (!g || (e.pointerType === 'mouse' && e.button) || document.querySelector('.srow.ghost')) return;
    e.preventDefault(); const x0 = e.clientX, y00 = e.clientY, pid = e.pointerId; try { g.setPointerCapture(pid); } catch (x) { }
    g.classList.add('arming');
    const stop = () => { clearTimeout(t); g.classList.remove('arming'); g.removeEventListener('pointermove', mv); g.removeEventListener('pointerup', stop); g.removeEventListener('pointercancel', stop); };
    const mv = ev => { if (Math.hypot(ev.clientX - x0, ev.clientY - y00) > 10) stop(); };
    const t = setTimeout(() => { stop(); if (document.querySelector('.srow.ghost') || !g.isConnected) return; begin({ target: g, clientX: x0, clientY: y00, pointerId: pid, pointerType: e.pointerType, button: 0, preventDefault() { } }); }, 230);
    g.addEventListener('pointermove', mv); g.addEventListener('pointerup', stop); g.addEventListener('pointercancel', stop);
  });
  const begin = e => {
    const g = e.target.closest('.grip');
    try { g.setPointerCapture(e.pointerId); } catch (x) { }
    const row = g.closest(rowSel), all = rows(), from = all.indexOf(row);
    const rects = all.map(el => el.getBoundingClientRect()), rb = rects[from];
    const gap = all.length > 1 ? (from + 1 < all.length ? rects[from + 1].top - rb.bottom : rb.top - rects[from - 1].bottom) : 0;
    const h = rb.height + gap;
    /* the card that follows the finger */
    const ghost = row.cloneNode(true); ghost.classList.add('ghost'); ghost.removeAttribute('data-i');
    Object.assign(ghost.style, { left: rb.left + 'px', top: rb.top + 'px', width: rb.width + 'px', height: rb.height + 'px' });
    document.body.appendChild(ghost);
    row.classList.add('slot');                       /* original stays as an invisible gap */
    all.forEach(el => { if (el !== row) el.style.transition = 'transform .2s cubic-bezier(.2,.8,.2,1)'; });
    requestAnimationFrame(() => ghost.classList.add('lift'));
    const y0 = e.clientY, sy0 = scrollY;
    let to = from, lastY = y0, moved = false, raf = 0, scrollT = 0;
    const sc = () => scrollY - sy0;
    const place = () => {
      raf = 0;
      ghost.style.transform = `translateY(${lastY - y0}px)`;
      const top = rb.top + (lastY - y0) + sc(), bot = top + rb.height;   /* ghost edges, in page coords of the start */
      to = from;
      for (let k = from + 1; k < all.length; k++) if (bot > rects[k].top + Math.min(rects[k].height, rb.height) / 2) to = k;
      for (let k = from - 1; k >= 0; k--) if (top < rects[k].bottom - Math.min(rects[k].height, rb.height) / 2) to = k;
      for (let k = 0; k < all.length; k++) { if (k === from) continue;
        all[k].style.transform = k > from && k <= to ? `translateY(${-h}px)` : k < from && k >= to ? `translateY(${h}px)` : ''; }
    };
    const schedule = () => { if (!raf) raf = requestAnimationFrame(place); };
    const edge = () => {
      if (moved) { const z = 80, v = lastY < z ? -Math.ceil((z - lastY) / 8) : lastY > innerHeight - z - 60 ? Math.ceil((lastY - innerHeight + z + 60) / 8) : 0;
        if (v) { scrollBy(0, v); schedule(); } }
      scrollT = requestAnimationFrame(edge);
    };
    scrollT = requestAnimationFrame(edge);
    const move = ev => { lastY = ev.clientY; if (Math.abs(lastY - y0) > 4) moved = true; schedule(); };
    const up = () => {
      cancelAnimationFrame(scrollT); cancelAnimationFrame(raf);
      g.removeEventListener('pointermove', move); g.removeEventListener('pointerup', up); g.removeEventListener('pointercancel', up);
      /* glide the card into its new place, then save the new order */
      const finalTop = to > from ? rects[to].bottom - rb.height : rects[to].top;
      ghost.classList.remove('lift'); ghost.classList.add('drop');
      ghost.style.transform = `translateY(${finalTop - rb.top - sc()}px)`;
      setTimeout(() => {
        ghost.remove(); row.classList.remove('slot');
        all.forEach(el => { el.style.transition = 'none'; el.style.transform = ''; });
        if (to !== from) { onMove(from, to); try { navigator.vibrate && navigator.vibrate(15); } catch (x) { } }
        else requestAnimationFrame(() => all.forEach(el => { el.style.transition = ''; }));
      }, 200);
    };
    g.addEventListener('pointermove', move); g.addEventListener('pointerup', up); g.addEventListener('pointercancel', up);
    try { navigator.vibrate && navigator.vibrate(10); } catch (x) { }
  };
}

/* ---------- exercise picker ---------- */
/* add picked exercises to the right place, always looked up fresh (data can be reloaded from the cloud while the picker is open) */
function addPicked(ctx, ids) {
  ids = ids.filter(id => exById(id).name !== 'Unknown exercise'); if (!ids.length) return false;
  if (ctx.kind === 'routine') { const r = S.routines.find(x => x.id === ctx.id); if (!r) return false;
    ids.forEach(id => r.items.push({ ex: id, sets: 3 })); }
  else { const A = S.active; if (!A || (ctx.id && A.id !== ctx.id)) return false;
    ids.forEach(id => A.items.push({ ex: id, sets: [{ w: null, r: null, done: false }] })); }
  save(); render(); toast(ids.length === 1 ? L('Exercise jud gayi ✓', 'Exercise added ✓') : L(`${ids.length} exercises jud gayi ✓`, `${ids.length} exercises added ✓`), 'ok'); return true;
}
/* the open picker is kept in sessionStorage, so switching apps (even if the phone reloads the page) keeps your picks */
const PICK_KEY = 'arc_pick';
const pickSave = st => { try { st ? sessionStorage.setItem(PICK_KEY, JSON.stringify(st)) : sessionStorage.removeItem(PICK_KEY); } catch (e) { } };
function pickResume() {
  let st = null; try { st = JSON.parse(sessionStorage.getItem(PICK_KEY) || 'null'); } catch (e) { }
  if (!st || !st.ctx || document.querySelector('.modal')) return;
  const ok = st.ctx.kind === 'routine' ? tab === 'workout' && sub === 'routine' && editing === st.ctx.id && S.routines.some(r => r.id === st.ctx.id)
    : tab === 'workout' && !!S.active && (!st.ctx.id || S.active.id === st.ctx.id);
  if (!ok) return pickSave(null);
  pickExercises(st.ctx, st);
}
/* v145: a sideways swipe on a list must not count as a scroll: the phone kept 'scrolling' after it and swallowed taps for about 0.7 s */
function noFling(el) { let x = 0, y = 0, side = null;
  el.addEventListener('touchstart', e => { x = e.touches[0].clientX; y = e.touches[0].clientY; side = null; }, { passive: true });
  el.addEventListener('touchmove', e => { if (side == null) { const dx = Math.abs(e.touches[0].clientX - x), dy = Math.abs(e.touches[0].clientY - y); if (dx + dy < 3) return; side = dx > dy; } if (side && e.cancelable) e.preventDefault(); }, { passive: false }); }
function pickExercises(ctx, restore) {
  const cb = typeof ctx === 'function' ? ctx : ids => { if (!addPicked(ctx, ids)) toast('Workout nahi mila, dobara try karo'); };
  let q = restore && restore.q || '', mus = restore && restore.mus || 'All', done = false;
  const sel = (restore && restore.sel || []).filter(id => exById(id).name !== 'Unknown exercise');
  let pinned = new Set(sel);   /* chosen ones go on top when browsing without search */
  const justPicked = new Set();
  const keep = () => { if (typeof ctx !== 'function' && !done) pickSave({ ctx, sel: [...sel], q, mus }); };
  const rowHtml = (e, si) => `<div class="pick ${si >= 0 ? 'sel' : ''}" data-id="${e.id}"${si >= 0 ? ` data-si="${si}"` : ''} role="checkbox" tabindex="0" aria-checked="${si >= 0}"><span class="pk-th">${thumb(e)}${si >= 0 ? `<span class="pk-tick pk-num" aria-label="${L('Number', 'Number')} ${si + 1}">${si + 1}</span>` : ''}</span><span class="sp"><b>${esc(e.name)}</b><br><span class="m">${esc(partsTxt(e))} · ${esc(e.equip)}</span></span><span class="pk-info" data-info="${e.id}" role="button" tabindex="0" aria-label="${esc(e.name)} kaise karein"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="12" cy="12" r="9.5"/><path d="M12 11v6"/><circle cx="12" cy="7.6" r=".6" fill="currentColor"/></svg></span></div>`;
  const listHtml = () => {
    const matched = allEx().filter(e => !e.hidden && inPart(e, mus)).map(e => [e, exScore(e, q)]).filter(([, sc]) => sc > 0);
    const out = [];
    if (String(q || '').trim()) {
      matched.sort((a, b) => (b[1] - a[1]) || a[0].name.localeCompare(b[0].name));
      for (const [e] of matched) {
        if (justPicked.has(e.id)) {
          for (let idx = 0; idx < sel.length; idx++) if (sel[idx] === e.id) out.push(rowHtml(e, idx));
          out.push(rowHtml(e, -1));
        } else {
          out.push(rowHtml(e, -1));
          for (let idx = 0; idx < sel.length; idx++) if (sel[idx] === e.id) out.push(rowHtml(e, idx));
        }
      }
    } else {
      const mSet = new Set(matched.map(([e]) => e.id));
      for (let idx = 0; idx < sel.length; idx++) {
        const id = sel[idx];
        if (pinned.has(id) && mSet.has(id)) out.push(rowHtml(exById(id), idx));
      }
      matched.sort((a, b) => a[0].name.localeCompare(b[0].name));
      for (const [e] of matched) {
        if (pinned.has(e.id) && sel.includes(e.id)) continue;
        const idxs = [];
        for (let idx = 0; idx < sel.length; idx++) if (sel[idx] === e.id) idxs.push(idx);
        if (idxs.length) idxs.forEach(idx => out.push(rowHtml(e, idx)));
        else out.push(rowHtml(e, -1));
      }
    }
    return out;
  };
  /* v145: the rows on screen are drawn at once and the rest right after in small steps, so a tap just after a swipe or a pick is not held up */
  let paintNo = 0;
  const paint = top => { const L = m.querySelector('#pkL'), scr = m.querySelector('#pkScroll'), rows = listHtml(), no = ++paintNo;
    if (top) scr.scrollTop = 0;
    let n = top ? 14 : Math.max(14, Math.ceil((scr.scrollTop + scr.clientHeight) / 60) + 6);
    L.innerHTML = rows.slice(0, n).join('') || `<p class="mute">Nahi mila. Upar naam likhkar "Nayi exercise" banao.</p>`;
    const more = () => { if (no !== paintNo || !m.isConnected || n >= rows.length) return; L.insertAdjacentHTML('beforeend', rows.slice(n, n += 24).join('')); setTimeout(more, 16); };
    if (n < rows.length) setTimeout(more, 60); };
  const { m, close } = modal(`<div class="pk-head"><div class="row"><p class="h sp" style="margin:0">Exercise chuno</p></div>
    <input class="in" id="pkQ" placeholder="Search…" style="margin-top:10px" type="search" autocomplete="off">
    <div class="filters" id="pkF">${['All', 'Running', ...MUSCLES.filter(m => m !== 'Running')].map(x => `<button type="button" data-m="${x}" aria-pressed="${x === 'All'}">${x === 'All' ? 'Sab' : MH[x]}</button>`).join('')}</div></div>
    <div class="pk-list" id="pkScroll"><div id="pkL"></div><button class="btn alt wide" data-a="new" type="button" style="margin-top:10px">+ Nayi exercise banao</button></div>
    <div class="pk-add" id="pkAdd" hidden><button class="btn wide" data-a="ok" type="button" id="pkOk">Jodo</button></div>`,
    (e, close) => { const inf = e.target.closest('[data-info]'), p = !inf && e.target.closest('.pick'), f = e.target.closest('[data-m]'), a = e.target.closest('[data-a]');
      if (inf) { exInfo(exById(inf.dataset.info)); return; }
      if (p) { if (p.dataset.si != null) { const id = sel.splice(+p.dataset.si, 1)[0]; if (!sel.includes(id)) { pinned.delete(id); justPicked.delete(id); } } else { sel.push(p.dataset.id); justPicked.add(p.dataset.id); } paint(); upd(); keep(); }
      if (f) { pinned = new Set(sel); mus = f.dataset.m; setTimeout(keep, 0); for (const x of m.querySelectorAll('[data-m]')) x.setAttribute('aria-pressed', x === f); paint(true); }
      if (a && a.dataset.a === 'ok') { if (done) return; done = true; pickSave(null); const ids = [...sel]; close(); try { cb(ids); } catch (x) { console.error(x); toast('Exercise jodne me dikkat aayi, dobara try karo'); } }
      if (a && a.dataset.a === 'new') { done = true; pickSave(null); const prev = [...sel]; close(); newExercise(q, id => cb([...prev, id])); } });
  /* closing with picks that were not added (back, tap outside, drag down): ask first */
  m._ask = () => !done && sel.length > 0;
  m._guard = proceed => { if (done || !sel.length || document.querySelector('.modal.pk-ask')) return !!document.querySelector('.modal.pk-ask');
    const n = sel.length, { m: am } = modal(`<p class="h">${L(n === 1 ? '1 exercise chuni hai, jodi nahi' : n + ' exercises chuni hain, jodi nahi', n === 1 ? '1 exercise picked but not added' : n + ' exercises picked but not added')}</p>
      <p class="small mute" style="margin-top:-4px">${L('Inhe workout me jodna hai?', 'Add them to the workout?')}</p>
      <button class="btn wide" data-a="add" type="button" style="margin-top:10px">${L(n === 1 ? 'Haan, jodo' : `Haan, ${n} jodo`, n === 1 ? 'Yes, add it' : `Yes, add ${n}`)}</button>
      <button class="btn red wide" data-a="drop" type="button" style="margin-top:8px">${L('Nahi, chhod do', 'No, discard')}</button>
      <button class="btn alt wide" data-a="stay" type="button" style="margin-top:8px">${L('Chunte raho', 'Keep picking')}</button>`, (e, c2) => { const b = e.target.closest('[data-a]'); if (!b) return; c2();
        if (b.dataset.a === 'add') setTimeout(() => { const ok = m.querySelector('#pkOk'); if (ok) ok.click(); }, 60);
        if (b.dataset.a === 'drop') setTimeout(() => { done = true; pickSave(null); proceed(); }, 60); }, true);
    am.classList.add('pk-ask', 'nohist'); return true; };
  const upd = () => { const n = sel.length; m.querySelector('#pkAdd').hidden = !n; m.querySelector('#pkOk').textContent = n === 1 ? L('1 exercise jodo', 'Add 1 exercise') : L(n + ' exercises jodo', 'Add ' + n + ' exercises'); m.querySelector('#pkScroll').classList.toggle('has-add', !!n); };
  m.querySelector('#pkL').addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.pick, [data-info]')) { e.preventDefault(); e.target.click(); } });
  m.querySelector('.sheet').classList.add('pk-sheet');
  /* picker closed without adding (back, tap outside, drag down): forget it */
  new MutationObserver((_, ob) => { if (!m.isConnected) { ob.disconnect(); if (!done) { done = true; pickSave(null); } } }).observe(document.body, { childList: true });
  if (restore) { const qi = m.querySelector('#pkQ'); qi.value = q; m.querySelectorAll('[data-m]').forEach(x => x.setAttribute('aria-pressed', x.dataset.m === mus)); paint(true); upd(); }
  else { paint(true); const qi = m.querySelector('#pkQ'); if (qi) { try { qi.focus({ preventScroll: true }); } catch (e) { qi.focus(); } } }
  keep();
  /* swipe the list left/right to move to the next/previous body part */
  const scr = m.querySelector('#pkScroll'), chips = () => [...m.querySelectorAll('[data-m]')];
  const flip = dir => { const c = chips(), k = c.findIndex(x => x.dataset.m === mus), n = c[k + dir]; if (!n) return;
    n.click(); n.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
    const L = m.querySelector('#pkL'); L.classList.remove('slide-l', 'slide-r'); void L.offsetWidth; L.classList.add(dir > 0 ? 'slide-l' : 'slide-r'); };
  let sx = null, sy = 0, st = 0;
  const begin = (x, y) => { sx = x; sy = y; st = Date.now(); };
  const finish = (x, y) => { if (sx == null) return; const dx = x - sx, dy = y - sy; sx = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.6 && Date.now() - st < 800) flip(dx < 0 ? 1 : -1); };
  scr.addEventListener('touchstart', e => { const t = e.touches[0]; if (e.touches.length === 1) begin(t.clientX, t.clientY); }, { passive: true });
  noFling(scr);
  scr.addEventListener('touchend', e => { const t = e.changedTouches[0]; finish(t.clientX, t.clientY); }, { passive: true });
  scr.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') begin(e.clientX, e.clientY); });
  scr.addEventListener('pointerup', e => { if (e.pointerType === 'mouse') finish(e.clientX, e.clientY); });
  m.querySelector('#pkQ').oninput = e => { pinned = new Set(sel); justPicked.clear(); q = e.target.value; setTimeout(keep, 0); paint(true); };
}
/* one entry per workout with this exercise, oldest first (Progress and the how-to page) */
/* every set of an exercise in one workout: it can stand there twice */
const setsIn = (w, id) => w.items.filter(it => it.ex === id).flatMap(it => it.sets);
const exSess = id => S.workouts.filter(w => w.items.some(it => it.ex === id)).sort((a, b) => a.start - b.start).map(w => { const ss = setsIn(w, id);
  return { t: w.start, mw: Math.max(...ss.map(s => s.w || 0)), mr: Math.max(...ss.map(s => s.r || 0)), e: Math.max(...ss.map(s => e1rm(s.w || 0, s.r || 0))), best: ss.reduce((a, s) => e1rm(s.w || 0, s.r || 0) > e1rm(a.w || 0, a.r || 0) ? s : a) }; });
const runSess = id => S.workouts.filter(w => w.items.some(it => it.ex === id)).sort((a, b) => a.start - b.start).map(w => { const d = setsIn(w, id).filter(s => s.done);
  return { t: w.start, km: Math.max(0, ...d.map(s => s.km || 0)), tot: d.reduce((a, s) => a + (s.km || 0), 0), pace: Math.min(...d.map(s => runPace(s) || Infinity)) }; });
const statTile = (k, v, t, aria) => `<button type="button" class="pst" data-pst="${k}" aria-label="${aria || t}: ${L('matlab samjho', 'what it means')}"><i class="pst-i" aria-hidden="true">i</i><b>${v}</b><span>${t}</span></button>`;
function exStats(ex, n) {
  const T = exType(ex), times = statTile('ss', n, L('Baar kiya', 'Times done'));
  if (T.k === 'kt') { const r = runBests(ex.id); return `<div class="stat pg-stat">${statTile('pr', +r.km.toFixed(2), L('Sabse lamba (km)', 'Longest (km)'))}${statTile('rm', r.pace ? paceTxt(r.pace).replace(' /km', '') : '--', 'Best pace (/km)')}${times}</div>`; }
  const b = bests(ex.id);
  if (T.k !== 'wr' && T.k !== 'wd') { const p = prSet(ex); return `<div class="stat pg-stat two">${statTile('pr', p ? fmtSet(ex, p) : '–', 'PR')}${times}</div>`; }
  return `<div class="stat pg-stat">${statTile('pr', kg(b.w), 'PR (kg)')}${statTile('rm', kg(b.e), 'Est. 1RM (kg)')}${times}</div>`;
}
/* "last time": when it was and every set as its own chip */
function lastTime(ex) {
  const lw = S.workouts.filter(w => setsIn(w, ex.id).some(s => s.done)).reduce((a, w) => !a || w.start > a.start ? w : a, null); if (!lw) return '';
  const t = lw.start, sets = setsIn(lw, ex.id).filter(s => s.done);
  const d0 = new Date(), d1 = new Date(t); d0.setHours(0, 0, 0, 0); d1.setHours(0, 0, 0, 0); const ago = Math.round((d0 - d1) / 864e5);
  let n = 0;
  return `<section class="lt" aria-label="${L('Pichhli baar', 'Last time')}"><div class="lt-h"><span class="lt-ic" aria-hidden="true">${UIC.clock}</span><span class="sp"><b>${L('Pichhli baar', 'Last time')}</b><small>${fmtDate(t)} · ${sets.length} ${sets.length === 1 ? 'set' : 'sets'}</small></span><em>${ago <= 0 ? L('Aaj', 'Today') : ago === 1 ? L('Kal', 'Yesterday') : L(`${ago} din pehle`, `${ago} days ago`)}</em></div>
    <ol class="lt-s">${sets.map(s => { const tag = s.tag ? s.tag.toUpperCase() : String(++n), p = fmtSet(ex, s).split(' × '); return `<li><i class="${s.tag ? 'tag-' + s.tag : ''}">${tag}</i><span><b>${p[0]}</b>${p[1] ? `<u>×</u><b>${p.slice(1).join(' × ')}</b>` : ''}</span></li>`; }).join('')}</ol></section>`;
}
/* the picker opens with the keyboard up (search box). A full page opened at that moment is first drawn while the keyboard covers its lower half
   (the steps), and that part could stay blank on the phone. So close the keyboard first, then open the page (at the latest after 0.6 s). */
const kbUp = () => kbInset() > 100 && Math.abs(visualViewport.scale - 1) < .02;   /* not the focus: the tap itself already took it off the search box */
let kbWait = false;
function afterKb(fn) {
  if (kbWait) return; kbWait = true;
  const at = JSON.stringify(history.state), f = kbField(); let quiet = 0;
  const done = () => { clearTimeout(quiet); clearTimeout(max); visualViewport.removeEventListener('resize', moved); kbWait = false;
    if (JSON.stringify(history.state) === at) fn(); };   /* Back was pressed meanwhile: do not open */
  const moved = () => { clearTimeout(quiet); if (!kbUp()) quiet = setTimeout(done, 60); };
  const max = setTimeout(done, 600);
  visualViewport.addEventListener('resize', moved); if (f) f.blur();
}
/* how-to video: the page opens with the first frame, the film is loaded only after the page has slid in and plays silently in a loop.
   A tap pauses / plays. With "reduce motion" or data saver it waits for a tap. If it cannot load, the picture stays. */
function howtoVideo(box, v, photo) {
  const img = box.querySelector('img'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches || !!(navigator.connection && navigator.connection.saveData);
  img.addEventListener('error', () => { if (photo) img.src = photo; }, { once: true });
  const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'info-play'; btn.innerHTML = '<i aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.2v13.6a.8.8 0 0 0 1.2.7l10.6-6.8a.8.8 0 0 0 0-1.4L9.2 4.5a.8.8 0 0 0-1.2.7z"/></svg></i>';
  let vd = null;
  const show = on => { btn.classList.toggle('on', on); btn.setAttribute('aria-label', on ? L('Video chalao', 'Play video') : L('Video roko', 'Pause video')); };
  const play = () => { const p = vd.play(); if (p) p.catch(() => { if (vd) show(true); }); };
  const load = () => {
    if (!box.isConnected || vd) return;
    vd = document.createElement('video'); vd.muted = vd.defaultMuted = vd.loop = vd.playsInline = true; vd.setAttribute('playsinline', ''); vd.disablePictureInPicture = true; vd.disableRemotePlayback = true; vd.setAttribute('aria-hidden', 'true'); vd.preload = 'auto';
    vd.addEventListener('playing', () => { vd && vd.classList.add('on'); show(false); });
    vd.addEventListener('error', () => { if (vd) vd.remove(); vd = null; show(true); });
    vd.src = v.src; box.insertBefore(vd, btn); play();
  };
  btn.addEventListener('click', () => { if (!vd) load(); else if (vd.paused) play(); else { vd.pause(); show(true); } });
  show(calm); box.append(btn); if (!calm) setTimeout(load, 350);
}
/* how-to page: big picture, name, muscle and equipment, steps, and the user's own record */
function exInfo(ex, kbLate) {
  if (kbUp() && !kbLate) return afterKb(() => exInfo(ex, true));
  const ph = window.exPhoto && exPhoto(ex), vid = window.exVideo && exVideo(ex), steps = window.exSteps && exSteps(ex);
  const sessions = S.workouts.filter(w => w.items.some(it => it.ex === ex.id)).length;
  const { m } = modal(`<div class="info">
    <div class="info-bar"><button class="info-back" data-a="x" type="button" aria-label="Wapas"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></button><span class="info-bt">Kaise karein</span><span style="width:44px"></span></div>
    <div class="info-hero ${ph ? 'photo' : ''}${vid ? ' film' : ''}">${ph ? `<img src="${vid ? vid.poster : ph}" alt="${esc(ex.name)} karte hue">` : (window.exImg ? exImg(ex) : '')}</div>
    <div class="info-body">
      <h2 class="info-title">${esc(ex.name)}</h2>
      <div class="info-tags">${partsOf(ex).map(p => `<span class="tag mus">${esc(MH[p] || p)}</span>`).join('')}<span class="tag">${esc(ex.equip)}</span></div>
      ${sessions ? exStats(ex, sessions) + (exType(ex).k === 'kt' ? (r => r.long ? `<div class="run-rec lt">${[[UIC.route, L('Sabse lamba run', 'Longest run'), r.long], [UIC.bolt, L('Sabse tez pace', 'Fastest pace'), r.fast]].map(([ic, t, x]) => x ? `<div class="rr"><span class="rr-ic" aria-hidden="true">${ic}</span><span class="sp"><span class="small mute">${t}</span><span class="rr-v"><b>${kmTxt(x.km)}</b><i>·</i><b>${fmtDur(x.r)}</b><i>·</i><b class="ok">${paceTxt(runPace(x))}</b></span></span></div>` : '').join('')}</div>` : '')(runBests(ex.id)) : '') + lastTime(ex) : ''}
      <p class="info-h">Steps</p>
      ${steps ? `<ol class="steps">${steps.map((x, k) => { const m = String(x).match(/^(.+?[.!?])\s+(.+)$/); return `<li><span class="num">${k + 1}</span><span class="st-tx">${m ? `<b>${esc(m[1])}</b> ${esc(m[2])}` : `<span class="st-one">${esc(x)}</span>`}</span></li>`; }).join('')}</ol>` : '<div class="info-empty">Is exercise ke steps jald jodenge.</div>'}
    </div></div>`,
    (e, close) => { if (e.target.closest('[data-a=x]')) return close(); const p = e.target.closest('[data-pst]'); if (!p) return;
      if (exType(ex).k === 'kt') runInfo(p.dataset.pst, runBests(ex.id), runSess(ex.id)); else pstInfo(p.dataset.pst, ex, bests(ex.id), exSess(ex.id)); });
  m.classList.add('full', 'howto');
  if (vid) howtoVideo(m.querySelector('.info-hero'), vid, ph);
}
function newExercise(name, cb) {
  modal(`<p class="h">Nayi exercise</p><label class="l" for="neN">Naam</label><input class="in" id="neN" value="${esc(name)}" maxlength="40" autocomplete="off"><p class="small" id="neErr" role="alert" style="color:var(--bad);margin:6px 2px 0"></p>
    <label class="l" for="neM">Muscle</label><select class="in" id="neM">${MUSCLES.map(x => `<option value="${x}">${MH[x]}</option>`).join('')}</select>
    <label class="l" for="neE">Equipment</label><select class="in" id="neE">${['Barbell', 'Dumbbell', 'Machine', 'Cable', 'Bodyweight', 'Smith Machine', 'Kettlebell', 'EZ Bar', 'Band', 'Other'].map(x => `<option>${x}</option>`).join('')}</select>
    <button class="btn wide" data-a="ok" type="button" style="margin-top:14px">Banao</button>`, (e, close, m) => {
      if (!e.target.closest('[data-a=ok]')) return; const inp = m.querySelector('#neN'), n = inp.value.trim().replace(/\s+/g, ' '), er = m.querySelector('#neErr');
      const bad = t => { er.textContent = t; inp.classList.add('bad'); inp.focus(); };
      if (n.length < 2) return bad('Exercise ka naam likho (kam se kam 2 akshar).');
      if (allEx().some(x => !x.hidden && x.name.toLowerCase() === n.toLowerCase())) return bad('Ye exercise pehle se list me hai. Search me dhundo.');
      const ex = { id: 'c' + uid(), name: n, muscle: m.querySelector('#neM').value, equip: m.querySelector('#neE').value }; S.custom.push(ex); save(); close(); cb(ex.id); });
}

/* ---------- active workout ---------- */
function syncTags(it) {
  const n = Math.max(1, Math.min(12, Math.round(+it.sets) || 3));
  if (!Array.isArray(it.tags)) return;
  it.tags = Array.from({ length: n }, (_, k) => ['w', 'd', 'f'].includes(it.tags[k]) ? it.tags[k] : '');
  if (!it.tags.some(Boolean)) delete it.tags;
}
function startWorkout(r) {
  if (S.active) return go('workout');
  S.active = { id: uid(), ...(r ? { rid: r.id } : {}), name: r ? (r.name || 'Workout') : 'Workout', start: Date.now(), items: normGroups((r ? r.items : []).map(it => ({ ex: it.ex, ...(it.g ? { g: it.g } : {}), ...(it.note ? { note: it.note } : {}), sets: Array.from({ length: Math.max(1, Math.min(12, +it.sets || 3)) }, (_, j) => ({ w: null, r: null, done: false, ...(Array.isArray(it.tags) && ['w', 'd', 'f'].includes(it.tags[j]) ? { tag: it.tags[j] } : {}) })) }))) };
  save(); go('workout');
}
let rest = null, restTick = null, SIA = [];
/* running workout name: plain heading, pencil opens a text box only when you want to rename */
const awTitle = A => `<h2 class="aw-name">${esc(A.name || 'Workout')}</h2><button class="aw-edit lab" data-a="shareA" type="button" aria-label="Ye workout share karo"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="19" r="2.6"/><path d="M8.3 10.8l7.4-4.4M8.3 13.2l7.4 4.4"/></svg><span>Share</span></button><button class="aw-edit lab" data-a="rename" type="button" aria-label="Workout ka naam badlo"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L18.5 9.5a2.1 2.1 0 0 0-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/></svg><span>Naam</span></button>`;
/* tap a column heading in a running exercise: a sheet explains what goes there */
/* how-to hints on a page: a small icon for the gesture + one short line each */
const TIP_IC = {
  swipe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H6M10 7.5L5.5 12l4.5 4.5"/><path d="M21 7v10" opacity=".45"/></svg>',
  grip: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="9" cy="6" r="1.7"/><circle cx="15" cy="6" r="1.7"/><circle cx="9" cy="12" r="1.7"/><circle cx="15" cy="12" r="1.7"/><circle cx="9" cy="18" r="1.7"/><circle cx="15" cy="18" r="1.7"/></svg>',
  chain: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>',
  more: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>',
  note: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L18.5 9.5a2.1 2.1 0 0 0-4-4L4 16v4z"/></svg>',
  tag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h10l6 5-6 5H4z"/></svg>',
  plates: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12h20M5 8v8M8 6v12M16 6v12M19 8v8"/></svg>',
  tap: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V11m0-1.5a1.5 1.5 0 0 1 3 0V11m0-.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-.5a6 6 0 0 1-4.6-2.2L4.6 15.6a1.6 1.6 0 0 1 2.4-2.1L9 15"/></svg>'
};
const tips = (list, cls = '') => `<div class="tips ${cls}">${list.map(([ic, t]) => `<span class="tip"><i aria-hidden="true">${TIP_IC[ic]}</i><span>${t}</span></span>`).join('')}</div>`;
/* the "what does this mean" sheets: icon, one-line meaning, a small picture of it, short points, and the user's own number */
const IS_TICK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
function infoSheet(o) {
  modal(`<div class="is-sheet" data-noi18n><div class="is-top"><span class="is-ic" aria-hidden="true">${o.ic}</span><span class="sp"><p class="is-t">${esc(o.t)}</p><p class="is-lead">${o.lead}</p></span></div>
    ${o.demo ? `<div class="is-demo">${o.demo}</div>` : ''}
    ${o.you ? `<div class="is-you"><span>${o.you[0]}</span><b>${o.you[1]}</b></div>` : ''}
    <ul class="is-pts">${o.pts.map(x => `<li><i aria-hidden="true">${IS_TICK}</i><span>${x}</span></li>`).join('')}</ul>
    <button class="btn wide" data-a="ok" type="button">${L('Samajh gaya!', 'Got it!')}</button></div>`, (e, close) => { if (e.target.closest('[data-a=ok]')) close(); });
}
/* tap a column heading in a running exercise: a sheet explains what goes there, with a sample set row and that column lit up */
function hdInfo(k, it) {
  const ex = exById(it.ex), T = exType(ex), hasW = T.k === 'wr' || T.k === 'wd';
  if (T.k === 'kt') {
    const cols = [['set', 'Set'], ['prev', L('Pichhla', 'Previous')], ['km', 'km'], ['val', 'Time'], ['ck', '✓']], sample = { set: '1', prev: '5 km · 29:10', km: '5', val: '28:30', ck: IS_TICK };
    const demo = `<div class="is-row" style="grid-template-columns:.6fr 1.3fr .8fr 1fr .6fr">${cols.map(([c, t]) => `<span class="is-c${c === k ? ' on' : ''}"><small>${t}</small><b class="${c === 'ck' ? 'is-ck' : ''}" style="${c === 'prev' ? 'font-size:11px' : ''}">${sample[c]}</b></span>`).join('')}</div><p class="is-cap">${L('Pace: 5:42 /km (apne aap)', 'Pace: 5:42 /km (worked out for you)')}</p>`;
    const R = {
      set: { ic: '#', t: 'Set', lead: L('Ek run, ya interval ka ek round.', 'One run, or one round of intervals.'), pts: [L('Intervals me har round ka alag set banao (jaise 6 × 400 m = 6 sets).', 'For intervals make one set per round (e.g. 6 × 400 m = 6 sets).'), L('Set hatana ho to line ko <b>left swipe</b> karo.', 'To remove a set, <b>swipe its line left</b>.')] },
      prev: { ic: '↺', t: L('Pichhla', 'Previous'), lead: L('Pichhli baar isi set me kitna aur kitne time me.', 'Distance and time of this set last time.'), pts: [L('Box khaali chhod kar <b>✓</b> dabao, to wahi bhar jaata hai.', 'Leave the boxes empty and tap <b>✓</b> to reuse it.')] },
      km: { ic: 'km', t: 'Distance (km)', lead: L('Kitna daude, km me.', 'How far you went, in km.'), pts: [L('400 m = <b>0.4</b> km, 1.5 km = <b>1.5</b>.', '400 m = <b>0.4</b> km, 1.5 km = <b>1.5</b>.'), L('Watch ya Strava me jo distance aaya, wahi likho.', 'Write what your watch or Strava shows.')] },
      val: { ic: '⏱', t: 'Time', lead: L('Kitne time me daude.', 'How long it took.'), pts: [L('Time ke box par dabao: bade <b>min</b> aur <b>sec</b> box khulenge, colon (:) likhna nahi padta.', 'Tap the time box: big <b>min</b> and <b>sec</b> boxes open, no colon (:) to type.'), L('Time yaad nahi par pace pata hai? <b>Pace daalo</b> chuno, time apne aap ban jayega.', 'Know the pace but not the time? Pick <b>Enter pace</b> and the time is worked out.'), L('Pace (min per km) app khud nikalta hai.', 'The app works out the pace (min per km).')] },
      ck: { ic: IS_TICK, t: L('Run poora', 'Run done'), lead: L('Run ya round khatam hote hi <b>✓</b> dabao.', 'Tap <b>✓</b> as soon as the run or round is done.'), pts: [L('Tabhi set gina jaata hai aur rest timer chalta hai.', 'Only then does the set count and the rest timer start.')] }
    }[k];
    return R && infoSheet({ ...R, demo });
  }
  const valLab = T.k === 't' ? (T.u === 'sec' ? L('Sec', 'Sec') : L('Min', 'Min')) : T.k === 'd' || T.k === 'wd' ? 'm' : 'Reps';
  const sample = { set: '2', prev: hasW ? '60×8' : T.k === 't' ? '45' : '12', kg: '62.5', val: T.k === 't' ? '50' : T.k === 'd' || T.k === 'wd' ? '30' : '8', ck: IS_TICK };
  const cols = [['set', 'Set'], ['prev', L('Pichhla', 'Previous')], ...(hasW ? [['kg', 'kg']] : []), ['val', valLab], ['ck', '✓']];
  const demo = `<div class="is-row" style="grid-template-columns:${cols.map(([c]) => c === 'set' || c === 'ck' ? '.7fr' : '1fr').join(' ')}">${cols.map(([c, t]) => `<span class="is-c${c === k ? ' on' : ''}"><small>${t}</small><b class="${c === 'ck' ? 'is-ck' : ''}">${sample[c]}</b></span>`).join('')}</div>`;
  const tm = T.k === 't', ds = T.k === 'd' || T.k === 'wd';
  const D = {
    set: { ic: '#', t: 'Set', lead: L('Set ka number.', 'The set number.'),
      pts: [L('Ek set = exercise ke kuch reps, bina ruke ek saath.', 'One set = a few reps of the exercise, done in one go.'), L('Set hatana ho to us line ko <b>left swipe</b> karo.', 'To remove a set, <b>swipe its line left</b>.'), L('Baaki sets apne aap 1, 2, 3… me lag jaate hain.', 'The other sets renumber themselves 1, 2, 3…')] },
    prev: { ic: '↺', t: L('Pichhla', 'Previous'), lead: L('Pichhli baar isi set me aapne kya kiya tha.', 'What you did in this same set last time.'),
      pts: [L('Box khaali chhod kar <b>✓</b> dabao, to wahi value apne aap bhar jaati hai.', 'Leave the boxes empty and tap <b>✓</b>: last time\'s values fill in.'), L('Aaj usse thoda zyada karne ki koshish karo.', 'Try to beat it a little today.')] },
    kg: { ic: 'kg', t: L('Weight (kg)', 'Weight (kg)'), lead: L('Is set me kitna weight uthaya.', 'How much weight you lifted in this set.'),
      pts: [L('<b>Dumbbell:</b> ek haath ka weight likho.', '<b>Dumbbell:</b> write the weight of one hand.'), L('<b>Barbell:</b> rod + plates milakar.', '<b>Barbell:</b> bar + plates together.'), L(`${LIM.kg[0]} se ${LIM.kg[1]} kg tak.`, `From ${LIM.kg[0]} to ${LIM.kg[1]} kg.`)] },
    val: tm ? { ic: '⏱', t: T.u === 'sec' ? L('Seconds', 'Seconds') : L('Minutes', 'Minutes'), lead: T.u === 'sec' ? L('Exercise kitne second tak ki ya hold ki.', 'How many seconds you did or held it.') : L('Exercise kitne minute tak ki.', 'How many minutes you did it.'),
        pts: [T.u === 'sec' ? L('Jaise plank <b>45</b> sec.', 'For example a <b>45</b> sec plank.') : L('Jaise treadmill walk <b>20</b> min.', 'For example a <b>20</b> min treadmill walk.')] }
      : ds ? { ic: '↔', t: L('Meter', 'Metres'), lead: L('Kitni doori tak ki, meter me.', 'How far you went, in metres.'), pts: [L('Jaise sled push <b>30</b> m.', 'For example a <b>30</b> m sled push.')] }
      : { ic: '<span style="font-size:17px">×10</span>', t: 'Reps', lead: L('Is set me exercise kitni baar poori ki.', 'How many times you did the exercise in this set.'),
        pts: [L('Reps = repetitions. 10 push-ups = <b>10 reps</b>.', 'Reps = repetitions. 10 push-ups = <b>10 reps</b>.'), L('Sirf poore reps gino, adhoore nahi.', 'Count only full reps, not half ones.')] },
    ck: { ic: IS_TICK, t: L('Set poora', 'Set done'), lead: L('Set khatam hote hi <b>✓</b> dabao.', 'Tap <b>✓</b> as soon as you finish the set.'),
      pts: [L('Tabhi set gina jaata hai.', 'Only then does the set count.'), L('Rest timer apne aap chalu hota hai.', 'The rest timer starts by itself.'), L('Bina ✓ wale sets workout khatam karne par save nahi hote.', 'Sets without ✓ are not saved when you finish.')] }
  }[k];
  if (!D) return;
  infoSheet({ ...D, demo });
}
/* the running workout as a plan (exercises, set count, supersets) so it can be shared */
/* a done workout from History, shared like a plan (the story image shows the real sets) */
const histAsPlan = w => ({ id: 'h:' + w.id, log: w, share: w.share, name: w.name || 'Workout', items: w.items.filter(it => it.sets.some(x => x.done)).map(it => { const dn = it.sets.filter(x => x.done), tgs = dn.map(x => ['w', 'd', 'f'].includes(x.tag) ? x.tag : ''); return { ex: it.ex, sets: Math.max(1, Math.min(12, dn.length)), ...(tgs.some(Boolean) ? { tags: tgs } : {}), ...(it.g ? { g: it.g } : {}), ...(it.note ? { note: it.note } : {}) }; }) });
const activeAsPlan = () => { const A = S.active; return { id: 'active', name: A.name || 'Workout', items: A.items.map(it => { const tgs = it.sets.slice(0, 12).map(x => ['w', 'd', 'f'].includes(x.tag) ? x.tag : ''); return { ex: it.ex, sets: Math.max(1, Math.min(12, it.sets.length)), ...(tgs.some(Boolean) ? { tags: tgs } : {}), ...(it.g ? { g: it.g } : {}), ...(it.note ? { note: it.note } : {}) }; }) }; };
let renamedAt = 0;
function renameActive() {
  if (Date.now() - renamedAt < 500) return;
  const A = S.active, box = $('awTitle'); if (!A || !box) return;
  box.innerHTML = `<input class="in aw-in" id="wName" value="${esc(A.name || 'Workout')}" maxlength="40" aria-label="Workout ka naam" autocomplete="off"><button class="btn sm aw-ok" data-a="nameOk" type="button">✓</button>`;
  const inp = $('wName'); inp.focus(); const L = inp.value.length; try { inp.setSelectionRange(L, L); } catch (e) { }
  let done = false;
  const fin = () => { if (done) return; done = true; const v = inp.value.trim().replace(/\s+/g, ' ');
    if (v && v !== A.name) { A.name = v.slice(0, 40); save(); toast('Naam badal diya ✓'); } box.innerHTML = awTitle(A); renamedAt = Date.now(); };
  inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); fin(); } if (e.key === 'Escape') { e.preventDefault(); done = true; box.innerHTML = awTitle(A); } };
  const ok = box.querySelector('.aw-ok');
  inp.onblur = e => { if (e.relatedTarget === ok) return; setTimeout(fin, 250); };
  ok.onpointerdown = e => e.preventDefault();
  ok.onclick = e => { e.stopPropagation(); fin(); };
}
/* per running workout: show move handles / superset buttons only when switched on in the ⋮ panel */
/* the workout whose exercise cards are on screen: the running one, or a History workout being edited */
let CUR = null, CURMODE = 'active';
const UI = () => (CUR && (CUR.ui || (CUR.ui = { move: false, ss: false }))) || { move: false, ss: false };
function exMenu(i) {
  const A = CUR, it = A && A.items[i]; if (!it) return; const u = UI(), ex = exById(it.ex), T = exType(ex), hasW = T.k === 'wr' || T.k === 'wd';
  const sw = (k, t, d) => `<label class="tgl"><span class="sp"><b>${t}</b><br><span class="small mute">${d}</span></span><input type="checkbox" data-t="${k}" role="switch" ${u[k] ? 'checked' : ''}><span class="sw" aria-hidden="true"></span></label>`;
  const { m } = modal(`<p class="h" style="margin-bottom:2px">${esc(ex.name)}</p><p class="small mute" style="margin:0 0 8px">Ye settings sirf is chal rahe workout ke liye hain.</p>
    ${hasW ? `<button class="btn alt wide" data-a="plates" type="button" style="margin-bottom:10px">🏋️ ${L('Plate calculator', 'Plate calculator')}</button>` : ''}
    ${sw('move', 'Exercise sequence badlo', '⠿ pakad kar exercises ka order upar-neeche karo')}
    ${sw('ss', 'Superset edit karo', 'Har exercise par ⛓ Superset button dikhao')}
    ${sw('notes', 'Note likho', 'Har exercise par Note button dikhao. Pehle se likhe notes hamesha dikhte hain.')}
    <button class="btn red wide" data-a="rmEx" type="button" style="margin-top:12px">Ye exercise hatao</button>`,
    (e, close) => {
      if (e.target.closest('[data-a=plates]')) { close(); return plateSheet(plateInitKg(it), ex, i); }
      if (e.target.closest('[data-a=rmEx]')) { close(); ask(`"${ex.name}" ko is workout se hatana hai? Iske sets bhi hat jayenge.`, () => { const k = A.items.indexOf(it); if (k >= 0) A.items.splice(k, 1); normGroups(A.items); save(); render(); toast('Exercise hata di'); }, true); } });
  m.addEventListener('change', e => { const t = e.target.dataset.t; if (!t) return; UI()[t] = e.target.checked; save(); render(); });
}
/* exercise cards shared by the running workout and History edit: same look, same actions */
function wkCardsHtml(A) { const hasWAny = A.items.some(it => { const k = exType(exById(it.ex)).k; return k === 'wr' || k === 'wd'; });
  return `${A.items.length ? `<details class="wk-tips"><summary><span class="wk-tips-ic">💡</span><span>${L('Tips aur controls', 'Tips & controls')}</span><span class="wk-tips-chev" aria-hidden="true">▸</span></summary>${tips([...(UI().move ? [['grip', L('<b>⠿</b> pakad kar order badlo', 'Hold <b>⠿</b> to change the order')]] : []), ...(UI().notes ? [['note', L('<b>Note</b> se exercise ka note likho', 'Tap <b>Note</b> to write a note')]] : []),
    ['tag', L('Set number (<b>1, 2</b>) dabao: <b>W / D / F</b> set type', 'Tap set number (<b>1, 2</b>): <b>W / D / F</b> set type')],
    ...(hasWAny ? [['plates', L('Barbell icon dabao: <b>Plate calculator</b>', 'Tap barbell icon: <b>Plate calculator</b>')]] : []),
    ['swipe', L('Set ya note hatane ke liye <b>left swipe</b> karo', '<b>Swipe left</b> on a set or note to remove it')], ['more', L('<b>⋮</b> se note, order aur superset', '<b>⋮</b> for note, order and superset')], ['tap', L('Photo ya naam dabao: kaise karein', 'Tap the photo or name: how to do it')]], 'wk-hint')}</details>` : ''}
    <div id="exList">${(SIA = ssInfo(normGroups(A.items)), A.items.map((it, i) => exCard(it, i)).join('')) || '<div class="empty">Neeche se exercise jodo.</div>'}</div>`; }
function wkBind(A, extraClick) {
  view.oninput = e => { const t = e.target;
    if (t.dataset.note != null) { const it = A.items[+t.dataset.note]; if (it) { it.note = t.value.slice(0, 300); if (!it.note) delete it.note; save(); } extraClick && extraClick.input && extraClick.input(e); return; }
    if (t.dataset.f == null) { extraClick && extraClick.input && extraClick.input(e); return; } const it = A.items[+t.dataset.i], s = it.sets[+t.dataset.s], f = t.dataset.f, T0 = exType(exById(it.ex)), v = T0.k === 'kt' && f === 'r' ? parseClock(t.value) : num(t.value);
    s[f] = v; const ok = v == null || okVal(T0, f, v);
    t.classList.toggle('bad', !ok && t.value !== ''); if (s.done && !ok) { s.done = false; t.closest('.sets').querySelectorAll(`[data-s="${t.dataset.s}"]`).forEach(x => { x.classList.remove('on'); x.parentElement.classList.remove('done'); }); }
    t.closest('.set-row') && t.closest('.set-row').classList.remove('need'); save(); };
  view.onchange = e => { const t = e.target; if (t.dataset.f == null) return; const it = A.items[+t.dataset.i], s = it.sets[+t.dataset.s], f = t.dataset.f, T = exType(exById(it.ex));
    if (t.value === '') { s[f] = null; t.classList.remove('bad'); save(); return; }
    const clock = T.k === 'kt' && f === 'r', v = clock ? parseClock(t.value) : tidy(f, num(t.value)); s[f] = v;
    if (v != null && isFinite(v)) { const txt = clock ? fmtDur(v) : String(v); if (txt !== t.value) t.value = txt; }
    if (!okVal(T, f, v)) { t.classList.add('bad'); toast(limMsg(T, f)); } else t.classList.remove('bad'); save(); };
  view.onclick = e => { const h = e.target.closest('[data-hd]'); if (h) return hdInfo(h.dataset.hd, A.items[+h.dataset.i]);
    const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a, i = +b.dataset.i, si = +b.dataset.s;
    if (a === 'ss') return ssMenu(A.items, i, () => { save(); render(); });
    if (a === 'more') return exMenu(i);
    if (a === 'note') return A.items[i] && noteSheet(A.items[i], () => { save(); render(); });
    if (a === 'addSet') { const it = A.items[i], ss = it.sets; if (ss.length >= 20) return toast('Ek exercise me 20 se zyada sets nahi');
      /* superset: every exercise in the group gets the new set too */
      const mates = it.g ? A.items.filter(x => x.g === it.g) : [it], n = ss.length + 1;
      mates.forEach(x => { while (x.sets.length < n && x.sets.length < 20) x.sets.push({ w: null, r: null, done: false }); });
      save(); render(); if (mates.length > 1) toast(L(`${ssInfo(A.items)[i].label}: sab exercises me set ${n} jud gaya ✓`, `${ssInfo(A.items)[i].label}: set ${n} added to every exercise ✓`)); return; }
    if (a === 'rmSet') { A.items[i].sets.splice(si, 1); if (!A.items[i].sets.length) A.items.splice(i, 1); normGroups(A.items); save(); return render(); }
    if (a === 'rmEx') return ask(`${exById(A.items[i].ex).name} hatana hai?`, () => { A.items.splice(i, 1); normGroups(A.items); save(); render(); }, true);
    if (a === 'ck') return toggleSet(i, si);
    if (a === 'stag') return setTagSheet(A, i, si);
    if (a === 'plates') return A.items[i] && plateSheet(plateInitKg(A.items[i]), exById(A.items[i].ex), i);
    if (a === 'rt') return runSheet(A, i, si);
    extraClick && extraClick.click && extraClick.click(a, b, e); };
  view.querySelectorAll('.set-sw').forEach(w => swipeable(w, () => { const it = A.items[+w.dataset.i], j = +w.dataset.s; if (!it || document.querySelector('.modal')) return;
    const shut = () => { w.querySelector('.swipe-card').style.transform = ''; w.classList.remove('open', 'mv'); };
    if (it.sets.length < 2) { toast('Aakhri set nahi hata sakte. Exercise hatane ke liye ⋮ use karo.'); shut(); return; }
    const mates = it.g ? A.items.filter(x => x.g === it.g) : [it];
    if (mates.length > 1) {
      const names = mates.map(x => exById(x.ex).name), lab = ssInfo(A.items)[A.items.indexOf(it)].label;
      ask(`⚠ Ye ${lab} hai. Set ${j + 1} saari superset exercises se hatega: ${names.join(', ')}. Pakka hatana hai?`, () => {
        mates.forEach(x => { if (x.sets.length > 1 && x.sets[j]) x.sets.splice(j, 1); }); save(); render(); toast(`${lab}: set ${j + 1} sab exercises se hata diya ✓`); }, true);
      shut(); return; }
    ask(L(`Set ${j + 1} hatana hai?`, `Remove set ${j + 1}?`), () => {
      w.classList.add('gone'); setTimeout(() => { it.sets.splice(j, 1); save(); render(); toast(`Set ${j + 1} hata diya ✓`); }, 180); }, true, shut); }));
  sortable($('exList'), (from, to) => { const [m] = A.items.splice(from, 1); A.items.splice(to, 0, m); normGroups(A.items); save(); render(); }, '.ex-wrap');
  noteSwipes(A.items, () => { save(); render(); });
}
/* every set must be filled and ticked: list the open ones and point at them */
function openSetsBlock(A, verb) {
  const open = []; A.items.forEach((it, i) => { const js = it.sets.map((x, j) => x.done ? -1 : j).filter(j => j >= 0); if (js.length) open.push({ i, js }); });
  if (!open.length) return false;
  view.querySelectorAll('.set-row.need').forEach(x => x.classList.remove('need'));
  open.forEach(o => o.js.forEach(j => { const r = view.querySelector(`.set-sw[data-i="${o.i}"][data-s="${j}"] .set-row`); if (r) r.classList.add('need'); }));
  modal(`<p class="h" style="margin:0 0 6px">Kuch sets adhoore hain</p><p class="small mute" style="margin:0 0 10px">${verb} se pehle har set ko bharke ✓ karo, ya jo set nahi kiya use left swipe karke hatao.</p>
    <div class="fin-list">${open.map(o => `<div class="fin-row"><b>${esc(exById(A.items[o.i].ex).name)}</b><span>Set ${o.js.map(j => j + 1).join(', ')}</span></div>`).join('')}</div>
    <button class="btn wide" data-a="show" type="button" style="margin-top:12px">Theek hai, dikhao</button>`, (e, close) => { if (!e.target.closest('[data-a=show]')) return; close();
      setTimeout(() => { const r = view.querySelector('.set-row.need'); if (r) r.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 120); });
  return true;
}
function vActive() {
  const A = S.active; CUR = A; CURMODE = 'active';
  $('topRight').innerHTML = `<span class="mute small" id="elapsed">${fmtDur((Date.now() - A.start) / 1000)}</span>`;
  view.innerHTML = `<div class="aw-title" id="awTitle">${awTitle(A)}</div>
    ${wkCardsHtml(A)}
    <div class="row" style="margin-top:14px"><button class="btn red sp" data-a="cancel" type="button">Cancel</button><button class="btn sp" data-a="finish" type="button">✓ Finish</button></div>
    <div class="fab-space" aria-hidden="true"></div>${ADD_FAB('add')}`;
  $('awTitle').onclick = e => { if (e.target.closest('[data-a=shareA]')) { e.stopPropagation(); return shareRoutine(activeAsPlan()); }
    if (!e.target.closest('[data-a=rename]')) return; e.stopPropagation(); renameActive(); };
  wkBind(A, { click: a => {
    if (a === 'add') pickExercises({ kind: 'active', id: A.id });
    if (a === 'cancel') ask('Ye workout cancel karna hai? Iska data save nahi hoga.', () => { const A0 = S.active; S.active = null; stopRest(); save(); go('workout'); planChangeAsk(A0); }, true);
    if (a === 'finish') finish(); } });
  drawRest();
}
/* heaviest set ever logged for an exercise (weight first, then reps; time/distance/reps types by value) */
/* last time's sets lined up from the end: fewer sets today still show the last (heaviest) ones */
function prevAt(prev, n, j) { if (!prev || !prev.length) return null; return prev[j + Math.max(0, prev.length - n)] || null; }
function prSet(ex) {
  const T = exType(ex), hasW = T.k === 'wr' || T.k === 'wd'; let best = null;
  for (const w of S.workouts) for (const it of w.items) if (it.ex === ex.id) for (const st of it.sets) { if (!st.done) continue;
    if (!best || (hasW ? (st.w || 0) > (best.w || 0) || ((st.w || 0) === (best.w || 0) && (st.r || 0) > (best.r || 0)) : (st.r || 0) > (best.r || 0))) best = st; }
  return best && (hasW ? best.w > 0 : best.r > 0) ? best : null;
}
/* "+ Exercise jodo" stays fixed at the bottom while building or editing a workout */
const ADD_FAB = (a, cls = '') => `<button class="add-fab ${cls}" data-a="${a}" type="button"><span aria-hidden="true">+</span> Exercise jodo</button>`;
/* while typing, "+ Exercise jodo" stays just above the phone keyboard (owner, v156: do not hide it) and fabClear() scrolls the box being typed in out from under it */
let vvMax = 0;
function kbCheck() { const vv = window.visualViewport, h = vv ? vv.height : innerHeight; vvMax = Math.max(vvMax, h);
  const a = document.activeElement, field = !!a && a.matches('input:not([type=checkbox]):not([type=radio]), textarea, select');
  const kb = kbInset();   /* keyboard drawn over the page (the page itself did not shrink) */
  document.documentElement.style.setProperty('--kb', kb + 'px');
  document.body.classList.toggle('typing', field && h < vvMax - 150);   /* a field has focus and the screen got much shorter: the keyboard is up */
  document.body.classList.toggle('kbover', field && kb > 100);
  const up = field && (kb > 100 || h < vvMax - 150);
  if (up && (!fabKb.up || kb > fabKb.kb + 8)) fabKb.due = true;   /* the keyboard just opened or grew */
  fabKb.up = up; fabKb.kb = up ? kb : 0;
  if (up && fabKb.due) { clearTimeout(fabKb.t); fabKb.t = setTimeout(fabClear, 120); } }
/* once per box and per keyboard opening, after the browser's own scrolling: later the user may scroll as they like */
const fabKb = { up: false, kb: 0, due: false, t: 0 };
function fabClear() {
  const a = kbField(), fab = view.querySelector('.add-fab'); if (!fabKb.up || !a || !fab || !view.contains(a)) return;
  fabKb.due = false;
  const r = (a.closest('.set-row') || a).getBoundingClientRect(), top = document.querySelector('.top'), head = Math.max(0, top ? top.getBoundingClientRect().bottom : 0);
  const by = Math.min(r.bottom + 14 - fab.getBoundingClientRect().top, a.getBoundingClientRect().top - head - 8);   /* a tall box: its top stays in view */
  if (by > 0) scrollBy({ top: by, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}
document.addEventListener('focusin', () => { fabKb.due = true; setTimeout(kbCheck, 250); });
document.addEventListener('focusout', () => setTimeout(kbCheck, 60));
if (window.visualViewport) { visualViewport.addEventListener('resize', kbCheck); visualViewport.addEventListener('scroll', kbCheck); } else addEventListener('resize', kbCheck);
/* Update button on an edit page: dark till something changes, green after */
function updBtn() {
  const b = view.querySelector('.upd'); if (!b) return;
  const d = tab === 'history' ? hDirty() : tab === 'workout' && sub === 'routine' ? editDirty() : false;
  b.classList.toggle('off', !d);
}
['input', 'change'].forEach(ev => document.addEventListener(ev, () => setTimeout(updBtn, 0)));
document.addEventListener('click', () => setTimeout(updBtn, 0));
/* a note per exercise (seat height, grip, how it felt): a note icon on the exercise opens a sheet to write it;
   a saved note shows as a yellow strip under the name (tap it to change). Read-only strips on the description pages. */
const NOTE_IC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/></svg>';
const NOTE_PAD = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 3h10l4 4v14H5z"/><path d="M15 3v4h4M9 12h6M9 16h4"/></svg>';
const noteIcon = (it, i) => `<button class="note-ic ${it.note ? 'on' : ''}" data-a="note" data-i="${i}" type="button" aria-label="${esc(exById(it.ex).name)}: ${it.note ? 'note badlo' : 'note likho'}">${NOTE_PAD}<span>Note</span></button>`;
const NOTE_DEL = '<button class="swipe-del" type="button" tabindex="-1" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg></button>';
const noteStrip = (it, i) => it.note ? (i == null ? `<p class="note-strip">${NOTE_IC}<span>${esc(it.note)}</span></p>`
  : `<div class="swipe note-sw" data-i="${i}">${NOTE_DEL}<button class="note-strip swipe-card" data-a="note" data-i="${i}" type="button" aria-label="Note badlo: ${esc(it.note)}. Hatane ke liye left swipe karo.">${NOTE_IC}<span>${esc(it.note)}</span></button></div>`) : '';
/* left swipe on a note strip removes the note (same as removing a set) */
function noteSwipes(items, after) {
  view.querySelectorAll('.note-sw').forEach(w => swipeable(w, () => { const it = items[+w.dataset.i]; if (!it || document.querySelector('.modal')) return;
    const c = w.querySelector('.swipe-card'), shut = () => { c.style.transition = 'transform .22s ease'; c.style.transform = ''; w.classList.remove('open'); setTimeout(() => w.classList.remove('mv'), 240); };
    ask(L('Ye note hatana hai?', 'Remove this note?'), () => {
      /* slide the strip out to the left, then fold the gap shut */
      w.style.maxHeight = w.offsetHeight + 'px'; w.classList.add('going'); c.style.transition = 'transform .22s ease-in, opacity .22s'; c.style.transform = 'translateX(-105%)'; c.style.opacity = '0';
      setTimeout(() => { w.classList.add('gone'); }, 200);
      setTimeout(() => { delete it.note; after(); toast('Note hata diya ✓'); }, 420); }, true, shut); }));
}
const NOTE_TAGS = ['Seat / machine setting', 'Grip', 'Tempo', 'Form cue', L('Dard / khinchav', 'Pain / strain')];
function noteSheet(it, done) {
  const name = exById(it.ex).name;
  const { m, close } = modal(`<p class="h" style="margin:0">Note</p><p class="small mute" style="margin:2px 0 10px">${esc(name)}</p>
    <div class="note-tags">${NOTE_TAGS.map(t => `<button type="button" class="chip-b" data-tag="${t}">+ ${t}</button>`).join('')}</div>
    <textarea class="in note-in" id="noteIn" rows="4" maxlength="300" placeholder="Jaise: seat 4 number, grip shoulder se thoda wide, 3 sec neeche">${esc(it.note || '')}</textarea>
    <p class="small mute note-cnt" id="noteCnt">${(it.note || '').length}/300</p>
    <button class="btn wide" data-a="ok" type="button">Note save karo</button>
    <p class="small mute" style="margin:8px 2px 0;text-align:center">${it.note ? 'Note hatana ho to exercise par note ko left swipe karo.' : 'Note exercise ke neeche dikhega.'}</p>`,
    (e, close) => { const tg = e.target.closest('[data-tag]'), a = e.target.closest('[data-a]'), ta = m.querySelector('#noteIn');
      if (tg) { const v = ta.value.trimEnd(); ta.value = (v ? v + (/[.,;:]$/.test(v) ? ' ' : ', ') : '') + tg.dataset.tag + ': '; ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); m.querySelector('#noteCnt').textContent = ta.value.length + '/300'; return; }
      if (!a) return;
      const v = ta.value.replace(/\s+$/, '').replace(/[,:]\s*$/, '').trim().slice(0, 300), had = it.note || '';
      if (v) it.note = v; else delete it.note;
      close(); if (v !== had) { done(); if (v) toast('Note save ho gaya ✓'); } });
  const ta = m.querySelector('#noteIn'); ta.oninput = () => { m.querySelector('#noteCnt').textContent = ta.value.length + '/300'; };
  setTimeout(() => { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); syncModalKb(); }, 250);
}
/* a run set's time: a sheet with big min / sec boxes (or the pace), distance and the live pace; no colons to type */
function runSheet(A, i, j) {
  const it = A.items[i], s = it && it.sets[j]; if (!s) return;
  const p = CURMODE === 'active' ? prevAt(lastSets(it.ex, CUR._before || Infinity), it.sets.length, j) : null, name = exById(it.ex).name;
  const sp = v => v == null || !isFinite(v) ? ['', '', ''] : [Math.floor(v / 3600), Math.floor(v % 3600 / 60), Math.round(v % 60)].map((x, k) => k === 0 && !x ? '' : String(x));
  const [h0, m0, s0] = sp(s.r), [ph, pm, ps] = sp(p && p.r);
  let mode = 'time', saved = false;
  const box = (id, v, pl, lab, max) => `<label class="rs-box"><input id="${id}" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="2" autocomplete="off" value="${v}" placeholder="${pl}" data-max="${max}" aria-label="${lab}"><span>${lab}</span></label>`;
  const { m, close } = modal(`<p class="h" style="margin:0">${L(`Set ${j + 1}: distance aur time`, `Set ${j + 1}: distance and time`)}</p><p class="small mute" style="margin:2px 0 12px">${esc(name)}${CUR && CUR.plan && it.tgt ? `<br>Coach: <b>${esc(it.tgt)}</b>` : ''}</p>
    <label class="l" for="rsKm">Distance (km)</label>
    <div class="rs-km"><input class="in" id="rsKm" type="text" inputmode="decimal" autocomplete="off" value="${s.km ?? ''}" placeholder="${p && p.km ? p.km : '5'}"><span>km</span></div>
    <div class="rs-chips">${[1, 2, 3, 5, 10, 21.1].map(k => `<button type="button" class="chip-b" data-km="${k}">${k}</button>`).join('')}</div>
    <div class="seg rs-seg" role="tablist"><button type="button" role="tab" data-mode="time" aria-selected="true">${L('Time daalo', 'Enter time')}</button><button type="button" role="tab" data-mode="pace" aria-selected="false">${L('Pace daalo', 'Enter pace')}</button></div>
    <div class="rs-time" id="rsT">${box('rsH', h0, ph || '0', L('ghante', 'hr'), 23)}<b>:</b>${box('rsM', m0, pm || '00', 'min', 59)}<b>:</b>${box('rsS', s0, ps || '00', 'sec', 59)}</div>
    <div class="rs-time" id="rsP" hidden>${box('rsPM', '', '5', 'min', 59)}<b>:</b>${box('rsPS', '', '30', 'sec', 59)}<span class="rs-per">/km</span></div>
    <p class="rs-live" id="rsLive" aria-live="polite"></p><p class="rs-err" id="rsErr" role="alert"></p>
    <button class="btn wide" data-a="done" type="button">${s.done ? L('Save karo ✓', 'Save ✓') : L('Save + set done ✓', 'Save + mark done ✓')}</button>
    ${s.done ? '' : `<button class="btn alt wide" data-a="save" type="button" style="margin-top:8px">${L('Sirf save karo', 'Save only')}</button>`}`,
    (e) => { const k = e.target.closest('[data-km]'), md = e.target.closest('[data-mode]'), a = e.target.closest('[data-a]');
      if (k) { m.querySelector('#rsKm').value = k.dataset.km; live(); return; }
      if (md) { mode = md.dataset.mode; m.querySelectorAll('[data-mode]').forEach(x => x.setAttribute('aria-selected', x === md)); m.querySelector('#rsT').hidden = mode !== 'time'; m.querySelector('#rsP').hidden = mode !== 'pace'; (mode === 'time' ? m.querySelector('#rsM') : m.querySelector('#rsPM')).focus(); live(); return; }
      if (a) commit(a.dataset.a === 'done'); });
  const q = id => m.querySelector('#' + id), n = id => { const v = q(id).value.trim(); return v === '' ? 0 : +v; };
  const read = () => { const km = num(q('rsKm').value.replace(',', '.'));
    let r = null;
    if (mode === 'time') { if (['rsH', 'rsM', 'rsS'].some(id => q(id).value.trim() !== '')) r = n('rsH') * 3600 + n('rsM') * 60 + n('rsS'); }
    else if (['rsPM', 'rsPS'].some(id => q(id).value.trim() !== '') && km > 0) r = Math.round((n('rsPM') * 60 + n('rsPS')) * km);
    return { km, r }; };
  const check = ({ km, r }) => { const T = exType(exById(it.ex));
    if (km == null || !isFinite(km)) return L('Distance (km) likho', 'Enter the distance (km)');
    if (!okVal(T, 'km', km)) return limMsg(T, 'km');
    if (mode === 'pace' && ['rsPM', 'rsPS'].every(id => q(id).value.trim() === '')) return L('Pace likho: 1 km kitne min:sec me', 'Enter the pace: min:sec for 1 km');
    if (r == null) return L('Time likho: kitne minute aur second', 'Enter the time: minutes and seconds');
    if (r < LIM.run[0] || r > LIM.run[1]) return L('Time 10 second se 24 ghante ke beech hona chahiye', 'The time must be between 10 seconds and 24 hours');
    return ''; };
  const live = () => { const v = read(), el = q('rsLive');
    el.innerHTML = mode === 'time' ? (v.km > 0 && v.r ? `${L('Pace', 'Pace')}: <b>${paceTxt(v.r / v.km)}</b>` : '') : (v.r ? `${L('Time', 'Time')}: <b>${fmtDur(v.r)}</b>` : v.km > 0 ? '' : L('Pace se time ke liye pehle distance likho', 'Enter the distance first to work out the time'));
    q('rsErr').textContent = ''; };
  const apply = v => { s.km = tidy('km', v.km); s.r = v.r; saved = true; save(); };
  function commit(done) { const v = read(), err = check(v); if (err) { q('rsErr').textContent = err; return; }
    apply(v); close(true); render(); if (done && !s.done) setTimeout(() => toggleSet(i, j), 30); }
  /* typing: digits only, too-big values flagged, 2 digits in a box moves to the next one */
  const order = ['rsH', 'rsM', 'rsS', 'rsPM', 'rsPS'];
  m.addEventListener('input', e => { const t = e.target;
    if (t.id === 'rsKm') { live(); return; } if (!order.includes(t.id)) return;
    t.value = t.value.replace(/\D/g, '').slice(0, 2); t.classList.toggle('bad', +t.value > +t.dataset.max);
    if (t.value.length === 2 && t.id !== 'rsS' && t.id !== 'rsPS') { const nx = q(order[order.indexOf(t.id) + 1]); if (nx) { nx.focus(); nx.select(); } }
    live(); });
  m.addEventListener('focusin', e => { if (order.includes(e.target.id)) e.target.select(); });
  /* back / drag down / tap outside: keep what was typed if it is complete and valid, else leave the set as it was */
  const keep = () => { if (saved) return; const v = read(); if (v.r != null && !check(v) && (v.km !== s.km || v.r !== s.r)) { apply(v); setTimeout(() => { render(); toast(L('Time save ho gaya ✓', 'Time saved ✓')); }, 0); } };
  m._guard = () => { keep(); return false; }; m._beforeRemove = keep;
  live();
  setTimeout(() => { const f = s.km == null && !(p && p.km) ? q('rsKm') : q('rsM'); f.focus(); }, 250);
}
const PLATE_LIST = [25, 20, 15, 10, 7.5, 5, 2.5];
const BAR_LIST = [20, 15, 10, 7.5, 5];
const defaultBarKg = ex => {
  if (!ex) return 20;
  if (/\b(ez bar|preacher|skull|curl bar)\b/i.test(ex.name || '')) return 10;
  if (ex.equip === 'Smith Machine' || /\bsmith\b/i.test(ex.name || '')) return 15;
  return 20;
};
const isBarEx = ex => !!ex && (ex.equip === 'Barbell' || ex.equip === 'Smith Machine' || /\b(barbell|smith|ez bar)\b/i.test(ex.name || ''));
const plateInitKg = it => { const ex = exById(it.ex), b = (S.settings.exBar && S.settings.exBar[it.ex]) || defaultBarKg(ex), s = (it.sets.find(x => !x.done && x.w > 0) || [...it.sets].reverse().find(x => x.w > 0)); return s && s.w > 0 ? +s.w : b + 40; };
const PLATE_IC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12h20M5 8v8M8 6v12M16 6v12M19 8v8"/></svg>';
const PDF_DL_IC = '<svg class="pdf-dl" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m0 0l-4-4m4 4l4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>';
/* set tag sheet: Normal / W Warm-up / D Drop-set / F Failure (shared by active workout, history edit, and routine editor) */
function setTagSheet(A, i, j, onDone, isRoutine) {
  const it = A.items[i]; if (!it) return;
  const cur = isRoutine ? ((it.tags && it.tags[j]) || '') : ((it.sets[j] && it.sets[j].tag) || '');
  const opts = [
    ['', String(j + 1), L('Normal set', 'Normal set'), L('Aam working set, bina kisi tag ke.', 'A regular working set, no tag.')],
    ['w', 'W', L('Warmup-set', 'Warmup-set'), L('Halka set — body garam karne ke liye.', 'Light prep set to warm up.')],
    ['d', 'D', L('Drop-set', 'Drop-set'), L('Weight kam karke bina rest agla set.', 'Lower the weight and continue immediately.')],
    ['f', 'F', L('Failure-set', 'Failure-set'), L('Aakhiri rep tak poori jaan lagayi.', 'Pushed to technical/muscular failure.')]
  ];
  modal(`<p class="h" style="margin:0">${L(`Set ${j + 1} ka type`, `Set ${j + 1} type`)}</p><p class="small mute" style="margin:2px 0 12px">${esc(exById(it.ex).name)}. ${L('Har type ka set PR, Est. 1RM, volume aur sets me gina jata hai.', 'Every type of set counts toward PR, Est. 1RM, volume and sets.')}</p>
    <div class="stag-list">${opts.map(([k, badge, t, d]) => `<button type="button" class="stag-opt${cur === k ? ' on' : ''}${k ? ' st-' + k : ''}" data-st="${k}"><span class="stag-b${k ? ' tag-' + k : ''}">${badge}</span><span class="sp"><b>${t}</b><small>${d}</small></span>${cur === k ? '<span class="stag-ck">✓</span>' : ''}</button>`).join('')}</div>`,
    (e, close) => { const b = e.target.closest('[data-st]'); if (!b) return;
      const v = b.dataset.st;
      if (isRoutine) {
        const n = Math.max(1, Math.min(12, Math.round(+it.sets) || 3));
        it.tags = Array.isArray(it.tags) ? [...it.tags] : Array(n).fill('');
        while (it.tags.length < n) it.tags.push('');
        it.tags[j] = v;
        syncTags(it);
      } else {
        const s = it.sets[j]; if (s) { if (v) s.tag = v; else delete s.tag; }
      }
      close(); if (onDone) onDone(); else { save(); render(); } });
}
/* greedy barbell plate calculator with visual SVG */
function calcPlates(target, bar, avail) {
  const plates = [...avail].filter(p => p > 0).sort((a, b) => b - a);
  if (!(target > bar) || !plates.length) return { side: [], rem: Math.max(0, target - bar), actual: bar };
  let rem = Math.round(((target - bar) / 2) * 1000) / 1000;
  const side = [];
  for (const p of plates) { while (rem + 1e-6 >= p) { side.push(p); rem = Math.round((rem - p) * 1000) / 1000; } }
  const actual = Math.round((bar + side.reduce((a, x) => a + x, 0) * 2) * 100) / 100;
  return { side, rem: Math.round((target - actual) * 100) / 100, actual };
}
function plateSvg(side) {
  const col = p => p >= 25 ? '#e11d48' : p >= 20 ? '#2563eb' : p >= 15 ? '#eab308' : p >= 10 ? '#16a34a' : p >= 7.5 ? '#8b5cf6' : p >= 5 ? '#64748b' : '#94a3b8';
  const ht = p => p >= 25 ? 74 : p >= 20 ? 70 : p >= 15 ? 62 : p >= 10 ? 52 : p >= 7.5 ? 47 : p >= 5 ? 42 : 34;
  const wd = p => p >= 20 ? 11 : p >= 10 ? 9 : p >= 7.5 ? 8 : 7;
  const W = 320, H = 96, cy = 48, barW = 108, cx = W / 2;
  let Lx = cx - barW / 2 - 4, Rx = cx + barW / 2 + 4, ps = '';
  const drawSide = side.slice(0, 8);
  for (const p of drawSide) {
    const h = ht(p), w = wd(p), c = col(p);
    Lx -= w;
    ps += `<rect x="${Lx}" y="${cy - h / 2}" width="${w}" height="${h}" rx="2.5" fill="${c}" stroke="rgba(0,0,0,.25)" stroke-width=".8"/>`;
    ps += `<rect x="${Rx}" y="${cy - h / 2}" width="${w}" height="${h}" rx="2.5" fill="${c}" stroke="rgba(0,0,0,.25)" stroke-width=".8"/>`;
    Rx += w + 2; Lx -= 2;
  }
  return `<svg class="pc-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Barbell plates diagram">
    <rect x="8" y="${cy - 4}" width="${W - 16}" height="8" rx="3" fill="#9aa0ab"/>
    <rect x="${cx - barW / 2 - 6}" y="${cy - 9}" width="6" height="18" rx="1.5" fill="#6b7280"/>
    <rect x="${cx + barW / 2}" y="${cy - 9}" width="6" height="18" rx="1.5" fill="#6b7280"/>
    ${ps}
    <rect x="${cx - barW / 2}" y="${cy - 3.5}" width="${barW}" height="7" fill="#cbd5e1"/>
  </svg>`;
}
/* the set that is up next: the first one still without a weight, else the first one not ticked yet (-1: every set is done) */
const nextSetAt = it => { const open = it.sets.map((x, j) => x.done ? -1 : j).filter(j => j >= 0), e = open.find(j => it.sets[j].w == null); return e != null ? e : open.length ? open[0] : -1; };
/* at = place of the exercise in the workout on screen: the weight can then go straight into one of its open sets */
function plateSheet(initKg, ex, at) {
  let mode = 'rev', fillAt = null, fillKg = null;
  const fillIt = () => { const x = at != null && CUR && CUR.items[at]; return x && ex && x.ex === ex.id ? x : null; };
  const defBar = defaultBarKg(ex);
  let bar = (ex && S.settings.exBar && isFinite(S.settings.exBar[ex.id])) ? +S.settings.exBar[ex.id] : (ex ? defBar : (isFinite(S.settings.barKg) ? +S.settings.barKg : 20));
  let target = isFinite(initKg) && initKg > 0 ? +initKg : bar + 40;
  let avail = Array.isArray(S.settings.plates) && S.settings.plates.length ? S.settings.plates.filter(p => PLATE_LIST.includes(+p)) : [...PLATE_LIST];
  if (!avail.length) avail = [...PLATE_LIST];
  let revSide = [];
  const plateColor = p => p >= 25 ? '#dc2626' : p >= 20 ? '#2563eb' : p >= 15 ? '#ca8a04' : p >= 10 ? '#16a34a' : p >= 7.5 ? '#7c3aed' : p >= 5 ? '#475569' : '#64748b';
  const saveBar = v => {
    bar = v;
    S.settings.barKg = bar;
    if (ex && ex.id) { S.settings.exBar = S.settings.exBar || {}; S.settings.exBar[ex.id] = bar; }
    save();
  };
  const { m } = modal(`<div class="pc-wrap"><p class="h" style="margin:0 0 10px">🏋️ ${L('Plate calculator', 'Plate calculator')}</p>
    <div class="seg pc-seg" role="tablist"><button type="button" role="tab" data-pm="rev" aria-selected="true">${L('Plates → Weight', 'Plates → Weight')}</button><button type="button" role="tab" data-pm="fwd" aria-selected="false">${L('Weight → Plates', 'Weight → Plates')}</button></div>
    <div class="pc-vis" id="pcVis"></div>
    <p class="pc-res" id="pcRes"></p>
    <div class="pc-stage">
    <div id="pcRev" class="pc-pane">
      <div class="pc-added" id="pcAdded"></div>
      <p class="pc-lbl">${L('Neeche se plate dabao (1 side)', 'Tap plate to add (1 side)')}</p>
      <div class="pc-grid">${PLATE_LIST.map(p => `<button type="button" class="pc-addbtn" data-addp="${p}"><span>+${p}</span><em class="pc-cnt" data-cnt="${p}" hidden></em></button>`).join('')}</div>
      <div class="pc-acts"><button type="button" class="btn alt sm" data-undop="1">↶ ${L('Undo', 'Undo')}</button><button type="button" class="btn alt sm pc-clr" data-clrp="1">${L('Clear', 'Clear')}</button></div>
    </div>
    <div id="pcFwd" class="pc-pane" hidden>
      <div class="pc-top"><button class="btn alt sm" type="button" data-step="-5">−5</button>
        <label class="pc-wt"><input class="in" id="pcKg" type="number" inputmode="decimal" step="0.5" min="0" max="500" value="${target}"><span>kg</span></label>
        <button class="btn alt sm" type="button" data-step="5">+5</button></div>
      <div id="pcAvailBox"><p class="pc-lbl" style="margin-top:14px">${L('Available plates (1 side)', 'Available plates (1 side)')}</p>
        <div class="pc-chips" id="pcPl">${PLATE_LIST.map(p => `<button type="button" class="chip-b${avail.includes(p) ? ' on' : ''}" data-pl="${p}">${p}</button>`).join('')}</div></div>
    </div>
    </div>
    <div class="pc-set">
      <p class="pc-lbl">${L('Bar ka weight', 'Bar weight')}${ex ? ` <span class="mute">(${L('default', 'default')} ${kg(defBar)} kg)</span>` : ''}</p>
      <div class="pc-chips" id="pcBar">${BAR_LIST.map(b => `<button type="button" class="chip-b${bar === b ? ' on' : ''}" data-bar="${b}">${b} kg</button>`).join('')}</div>
      <div class="pc-bar-row"><label class="small mute" for="pcBarC">${L('Custom bar (kg)', 'Custom bar (kg)')}</label><input class="in pc-bcustom" id="pcBarC" type="number" inputmode="decimal" step="0.5" min="0" max="50" value="${bar}" placeholder="kg"></div>
    </div></div>${fillIt() ? '<div class="pc-fill" id="pcFill"></div>' : ''}`,
    (e, close) => {
      const fs = e.target.closest('[data-fs]'); if (fs) { fillAt = +fs.dataset.fs; drawFill(); return; }
      if (e.target.closest('[data-fill]')) {
        const it = fillIt(), s = it && it.sets[fillAt]; if (!s || s.done || !okVal(exType(ex), 'w', fillKg)) return drawFill();
        const j = fillAt; s.w = fillKg; save(); close(); render(); toast(L(`Set ${j + 1} me ${kg(s.w)} kg bhar diya ✓`, `${kg(s.w)} kg filled in set ${j + 1} ✓`), 'ok');
        const row = view.querySelector(`.set-sw[data-i="${at}"][data-s="${j}"]`); if (row) { row.scrollIntoView({ block: 'center', behavior: 'smooth' }); row.classList.add('filled'); setTimeout(() => row.classList.remove('filled'), 1600); }
        return; }
      const pm = e.target.closest('[data-pm]');
      if (pm) { mode = pm.dataset.pm; m.querySelectorAll('[data-pm]').forEach(x => x.setAttribute('aria-selected', x === pm));
        m.querySelector('#pcFwd').hidden = mode !== 'fwd'; m.querySelector('#pcRev').hidden = mode !== 'rev';
        draw(); return; }
      const ap = e.target.closest('[data-addp]');
      if (ap) { if (revSide.length < 10) { revSide.push(+ap.dataset.addp); draw(); } return; }
      const rp = e.target.closest('[data-rmp]');
      if (rp) { revSide.splice(+rp.dataset.rmp, 1); draw(); return; }
      if (e.target.closest('[data-undop]')) { if (revSide.length) { revSide.pop(); draw(); } return; }
      if (e.target.closest('[data-clrp]')) { revSide = []; draw(); return; }
      const st = e.target.closest('[data-step]');
      if (st) { target = Math.max(0, Math.min(500, Math.round((target + +st.dataset.step) * 100) / 100)); m.querySelector('#pcKg').value = target; draw(); return; }
      const br = e.target.closest('[data-bar]');
      if (br) { saveBar(+br.dataset.bar); m.querySelector('#pcBarC').value = bar; m.querySelectorAll('[data-bar]').forEach(x => x.classList.toggle('on', +x.dataset.bar === bar)); draw(); return; }
      const pl = e.target.closest('[data-pl]');
      if (pl) { const v = +pl.dataset.pl; avail = avail.includes(v) ? (avail.length > 1 ? avail.filter(x => x !== v) : avail) : [...avail, v].sort((a, b) => b - a);
        S.settings.plates = avail; save(); m.querySelectorAll('[data-pl]').forEach(x => x.classList.toggle('on', avail.includes(+x.dataset.pl))); draw(); }
    });
  const drawFill = () => { const box = m.querySelector('#pcFill'); if (!box) return; const it = fillIt();
    const open = it ? it.sets.map((x, j) => x.done ? -1 : j).filter(j => j >= 0) : [];
    if (!open.length) { box.innerHTML = `<p class="pc-fill-no">${L('Is exercise ke saare sets ho chuke hain ✓', 'Every set of this exercise is done ✓')}</p>`; return; }
    if (!open.includes(fillAt)) fillAt = nextSetAt(it);
    const ok = okVal(exType(ex), 'w', fillKg), left = (box.querySelector('.pc-fsets') || {}).scrollLeft || 0;
    box.innerHTML = `${open.length > 1 ? `<div class="pc-fsets" role="group" aria-label="${L('Kis set me bharna hai', 'Which set to fill')}">${open.map(j => { const x = it.sets[j]; return `<button type="button" class="pc-fs${j === fillAt ? ' on' : ''}" data-fs="${j}" aria-pressed="${j === fillAt}">Set ${j + 1}${x.tag ? ` <i class="tag-${x.tag}">${x.tag.toUpperCase()}</i>` : ''}${x.w != null ? `<small>${kg(x.w)} kg</small>` : ''}</button>`; }).join('')}</div>` : ''}
      <button type="button" class="btn wide pc-fbtn" data-fill="1"${ok ? '' : ' disabled'}>${ok ? L(`Set ${fillAt + 1} me ${kg(fillKg)} kg bharo`, `Fill ${kg(fillKg)} kg in set ${fillAt + 1}`) : L('Pehle weight banao', 'Set a weight first')}</button>`;
    const row = box.querySelector('.pc-fsets'); if (row) row.scrollLeft = left; };
  const draw = () => {
    /* what is really on the bar: also when the wanted weight cannot be made with these plates */
    fillKg = tidy('w', mode === 'rev' ? bar + revSide.reduce((a, x) => a + x, 0) * 2 : target <= bar ? bar : calcPlates(target, bar, avail).actual); drawFill();
    const el = m.querySelector('#pcRes');
    if (mode === 'rev') {
      const sorted = [...revSide].sort((a, b) => b - a);
      const platesKg = sorted.reduce((a, x) => a + x, 0) * 2;
      const tot = Math.round((bar + platesKg) * 100) / 100;
      m.querySelector('#pcVis').innerHTML = plateSvg(sorted);
      el.innerHTML = `<b class="pc-big">${kg(tot)} kg</b><br><span class="small mute">${L('Bar', 'Bar')} ${kg(bar)} + ${kg(platesKg)} ${L('plates', 'plates')} (${kg(platesKg / 2)} ${L('har side', 'each side')})</span>`;
      const addBox = m.querySelector('#pcAdded');
      if (addBox) {
        addBox.classList.toggle('has', revSide.length > 0);
        addBox.innerHTML = revSide.length
          ? `<div class="pc-added-h">${L('Har side jodi hui plates', 'Added per side')} <span class="mute">(${L('hatane ke liye tap karo', 'tap to remove')})</span></div><div class="pc-pills">${revSide.map((p, idx) => `<button type="button" class="pc-pill" style="--pc:${plateColor(p)}" data-rmp="${idx}" aria-label="Remove ${p} kg"><i class="pc-dot"></i>${kg(p)} kg <span aria-hidden="true">✕</span></button>`).join('')}</div>`
          : `<span class="pc-added-empty">${L('Bar khali hai — neeche se plates dabao (1 side)', 'Bar is empty — tap plates below (1 side)')}</span>`;
      }
      const counts = {}; revSide.forEach(p => { counts[p] = (counts[p] || 0) + 1; });
      m.querySelectorAll('[data-cnt]').forEach(em => { const c = counts[+em.dataset.cnt] || 0; em.hidden = !c; if (c) em.textContent = '×' + c; });
      const undo = m.querySelector('[data-undop]'); if (undo) undo.disabled = !revSide.length;
      const clr = m.querySelector('[data-clrp]'); if (clr) clr.disabled = !revSide.length;
      return;
    }
    const r = calcPlates(target, bar, avail);
    m.querySelector('#pcVis').innerHTML = plateSvg(r.side);
    if (target <= bar) { el.innerHTML = `<b class="pc-big">${kg(bar)} kg</b><br><span class="small mute">${L('Sirf bar (koi plate nahi)', 'Empty bar (no plates)')}</span>`; return; }
    const grp = []; r.side.forEach(p => { const l = grp.at(-1); if (l && l.p === p) l.n++; else grp.push({ p, n: 1 }); });
    const txt = r.side.length ? grp.map(g => g.n > 1 ? `${g.n}×${g.p}` : `${g.p}`).join(' + ') + ' kg' : '–';
    el.innerHTML = `<span class="small mute">${L('Har side lagao', 'Put on each side')}:</span><br><b class="pc-big">${txt}</b>` + (Math.abs(r.rem) > 0.01 ? `<br><span class="small" style="color:var(--yel)">${L(`Sabse paas: ${kg(r.actual)} kg (${r.rem > 0 ? '+' : ''}${kg(r.rem)} kg)`, `Closest: ${kg(r.actual)} kg (${r.rem > 0 ? '+' : ''}${kg(r.rem)} kg)`)}</span>` : `<br><span class="small mute">${L('Total', 'Total')}: ${kg(r.actual)} kg (${L('Bar', 'Bar')} ${kg(bar)} + ${kg(r.actual - bar)})</span>`);
  };
  m.querySelector('#pcKg').oninput = e => { target = Math.max(0, Math.min(500, num(e.target.value) || 0)); draw(); };
  m.querySelector('#pcBarC').oninput = e => { const v = num(e.target.value); if (v != null && v >= 0 && v <= 50) { saveBar(v); m.querySelectorAll('[data-bar]').forEach(x => x.classList.toggle('on', +x.dataset.bar === bar)); draw(); } };
  draw();
}
/* 1-tap direct-download branded A4 table PDF (Training Plan / Diet Plan) via pdf.js */
function exportPlanPdf(kind) {
  if (!window.ArcPdf) return toast(L('PDF module load nahi hua. Page refresh karo.', 'PDF module not loaded. Refresh the page.'));
  const cname = (PT && PT.doc && PT.doc.a && PT.doc.a.name) || (S.profile && S.profile.name) || 'Client';
  const dateStr = accDate(Date.now());
  if (kind === 'train') {
    const n = planNow(); if (!n) return toast(L('Koi training plan nahi hai', 'No training plan found'));
    const rows = [];
    DOW().forEach((nm, k) => {
      const d = planDay(k);
      if (d.rest) { rows.push({ _rest: true, cells: [nm, 'Rest Day', '-', d.note || 'Light walk & recovery'] }); return; }
      (d.items || []).forEach((x, idx) => {
        const e = (x.ex && exStay(allEx().find(z => z.id === x.ex))) || matchEx(x.name) || { name: x.name, muscle: x.muscle || '' };
        rows.push([idx === 0 ? `${nm}${d.name ? ' | ' + d.name : ''}` : '', e.name || x.name, planTgt({ ...x, k: e.id && exType(e).k === 'kt' ? 'kt' : x.k }), x.note || '-']);
      });
    });
    window.ArcPdf.downloadTrain({ clientName: cname, planName: n.P.name || 'Training Plan', subtitle: `${fmtDate(n.start)} - ${fmtDate(n.end)} | Week ${n.before ? 1 : n.over ? n.weeks : n.week}/${n.weeks}`, note: n.P.note || '', date: dateStr, rows });
    return toast(L('Training PDF download ho gayi ✓', 'Training PDF downloaded ✓'), 'ok');
  }
  const D = PT && PT.diet; if (!D || !D.meals || !D.meals.length) return toast(L('Koi diet plan nahi hai', 'No diet plan found'));
  const tg = D.tg || {}, rows = [];
  D.meals.forEach((m, i) => {
    (m.opts || []).forEach((o, k) => {
      const sm = optSum(o);
      const itemsTxt = (o.items || []).map(x => `${x.n} (${x.q}${x.u})`).join(', ') || '-';
      const macTxt = `${dtNum(sm.kcal)} kcal | P:${dtNum(sm.p)}g C:${dtNum(sm.c)}g F:${dtNum(sm.f)}g${o.note ? ' | ' + o.note : ''}`;
      rows.push([k === 0 ? `${i + 1}. ${m.name || 'Meal'}${m.time ? ' (' + t12(m.time) + ')' : ''}` : '', `Opt ${k + 1}`, itemsTxt, macTxt]);
    });
  });
  window.ArcPdf.downloadDiet({ clientName: cname, planName: D.name || 'Diet Plan', targets: { kcal: dtNum(tg.kcal || 0), p: dtNum(tg.p || 0), c: dtNum(tg.c || 0), f: dtNum(tg.f || 0) }, note: D.note || '', date: dateStr, rows });
  toast(L('Diet PDF download ho gayi ✓', 'Diet PDF downloaded ✓'), 'ok');
}
function exCard(it, i) {
  const ex = exById(it.ex), showPrev = CURMODE === 'active', prev = showPrev ? lastSets(it.ex, CUR && CUR._before || Infinity) : null, T = exType(ex), hasW = T.k === 'wr' || T.k === 'wd', run = T.k === 'kt';
  const inf = SIA[i];
  return `<div class="srow ex-wrap${inf && !inf.last ? ' ss-join' : ''}" data-i="${i}"><div class="ex swipe-card${ssCls(inf)}"><div class="ex-h">${UI().move ? `<button class="grip" type="button" aria-label="${esc(ex.name)}: order badlo (khiskao, ya arrow keys)"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="9" cy="6" r="1.7"/><circle cx="15" cy="6" r="1.7"/><circle cx="9" cy="12" r="1.7"/><circle cx="15" cy="12" r="1.7"/><circle cx="9" cy="18" r="1.7"/><circle cx="15" cy="18" r="1.7"/></svg></button>` : ''}${thumb(ex)}<b class="exn" data-exn="${ex.id}">${esc(ex.name)}</b>
    ${hasW && isBarEx(ex) ? `<button class="pc-icb" data-a="plates" data-i="${i}" type="button" aria-label="${L('Plate calculator', 'Plate calculator')}">${PLATE_IC}</button>` : ''}${UI().notes ? noteIcon(it, i) : ''}<button class="kebab" data-a="more" data-i="${i}" type="button" aria-label="${esc(ex.name)}: aur options"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg></button></div>
    ${it.tgt ? `<p class="ex-tgt">Coach: <b>${esc(it.tgt)}</b></p>` : ''}${noteStrip(it, i)}${UI().ss && (CUR.items.length > 1 || it.g) ? `<div class="ss-line">${ssChip(inf, i)}</div>` : inf ? `<div class="ss-line">${ssChip(inf, i, false)}</div>` : ''}
    <div class="sets ${hasW || run ? '' : 'one'} ${run ? 'run' : ''} ${showPrev ? '' : 'noprev'}"><div class="set-h">${[['set', 'Set'], ...(showPrev ? [['prev', 'Pichhla']] : []), ...(hasW ? [['kg', 'kg']] : run ? [['km', 'km']] : []), ['val', T.lab], ['ck', '✓']].map(([k, t]) => `<button class="hd" type="button" data-hd="${k}" data-i="${i}" aria-label="${t}: matlab samjho">${t}</button>`).join('')}</div>
    ${it.sets.map((s, j) => { const p = prevAt(prev, it.sets.length, j);
      return `<div class="swipe set-sw" data-i="${i}" data-s="${j}"><button class="swipe-del" type="button" tabindex="-1" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>Delete</button><div class="swipe-card set-row ${s.done ? 'is-done' : ''}${s.tag ? ' row-' + s.tag : ''}">
      <button class="n set-tag${s.tag ? ' tag-' + s.tag : ''}" type="button" data-a="stag" data-i="${i}" data-s="${j}" aria-label="Set ${j + 1} type">${s.tag ? s.tag.toUpperCase() : j + 1}</button>${showPrev ? `<div class="pv">${p ? (run ? `${kmTxt(p.km)} · ${fmtDur(p.r || 0)}` : fmtSet(ex, p).replace(/^(.+?) (× .+)$/, '<b>$1</b> <span>$2</span>')) : '–'}</div>` : ''}
      ${run ? `<div class="${s.done ? 'done' : ''}"><input type="number" inputmode="decimal" step="0.01" min="0.05" max="100" value="${s.km ?? ''}" placeholder="${p && p.km != null ? p.km : ''}" data-f="km" data-i="${i}" data-s="${j}" aria-label="Set ${j + 1} km"></div>` : ''}
      ${hasW ? `<div class="${s.done ? 'done' : ''}"><input type="number" inputmode="decimal" step="0.25" min="0.5" max="500" value="${s.w ?? ''}" placeholder="${p && p.w != null ? p.w : ''}" data-f="w" data-i="${i}" data-s="${j}" aria-label="Set ${j + 1} kg"></div>` : ''}
      <div class="${s.done ? 'done' : ''}">${run ? `<button type="button" class="rt-btn${s.r != null && isFinite(s.r) ? '' : ' ph'}" data-a="rt" data-f="r" data-i="${i}" data-s="${j}" aria-label="Set ${j + 1} time${s.r ? ': ' + fmtDur(s.r) : ''}, ${L('badalne ke liye dabao', 'tap to change')}">${s.r != null && isFinite(s.r) ? fmtDur(s.r) : p && p.r ? fmtDur(p.r) : L('Time', 'Time')}</button>` : `<input type="number" inputmode="numeric" step="1" min="1" max="${setLim(T, 'r')[1]}" value="${s.r ?? ''}" placeholder="${p ? p.r : ''}" data-f="r" data-i="${i}" data-s="${j}" aria-label="Set ${j + 1} ${T.lab}">`}</div>
      <button class="ck ${s.done ? 'on' : ''}" data-a="ck" data-i="${i}" data-s="${j}" type="button" aria-pressed="${s.done}" aria-label="Set ${j + 1} done">✓</button></div>${run && runPace(s) ? `<p class="run-pace">${L('Pace', 'Pace')} ${paceTxt(runPace(s))}</p>` : ''}</div>`; }).join('')}
    </div><div class="ex-foot"><button class="btn alt sm" data-a="addSet" data-i="${i}" type="button">+ Set</button><span class="ex-pr${run ? ' run-pr' : ''}">${run ? (b => b.long ? `<span>🏆 ${L('Sabse lamba', 'Longest')}: <b>${runTxt(b.long)}</b></span><span>⚡ ${L('Sabse tez', 'Fastest')}: <b>${runTxt(b.fast)}</b></span>` : '🏆 PR: –')(runBests(ex.id)) : `🏆 PR: ${(b => b ? `<b>${fmtSet(ex, b)}</b>` : '–')(prSet(ex))}`}</span></div></div></div>`;
}
function toggleSet(i, si, sure) {
  const it = CUR.items[i], s = it.sets[si], p = CURMODE === 'active' ? prevAt(lastSets(it.ex, CUR._before || Infinity), it.sets.length, si) : null;
  const T = exType(exById(it.ex)), hasW = T.k === 'wr' || T.k === 'wd';
  const mark = f => { const el = view.querySelector(`[data-f="${f}"][data-i="${i}"][data-s="${si}"]`); if (el) { el.classList.add('bad'); el.focus(); } };
  const run = T.k === 'kt';
  if (!s.done) { if (run && CUR.plan && it.tgt && (s.km == null || s.r == null)) return runSheet(CUR, i, si);   /* a run of the coach's plan: never filled in from last time, the coach needs what he really ran */
    if (s.w == null && p && hasW) s.w = p.w; if (s.r == null && p) s.r = p.r; if (!hasW) s.w = null; if (run && s.km == null && p && p.km != null) s.km = p.km;
    if (run && (s.km == null || s.r == null)) return runSheet(CUR, i, si);
    if (run && !okVal(T, 'km', s.km)) { toast(limMsg(T, 'km')); mark('km'); return; }
    if (hasW && s.w == null) { toast('Pehle weight (kg) likho'); mark('w'); return; }
    if (hasW && !okVal(T, 'w', s.w)) { toast(limMsg(T, 'w')); mark('w'); return; }
    if (s.r == null) { toast(T.k === 't' || run ? 'Pehle time likho' : T.k === 'd' || T.k === 'wd' ? 'Pehle meter likho' : 'Pehle reps likho'); mark('r'); return; }
    if (!okVal(T, 'r', s.r)) { toast(limMsg(T, 'r')); mark('r'); return; }
    sure = +sure || 0;
    /* plates go in 2.5 kg steps: any other weight may be a typing slip, so ask once */
    if (hasW && s.w > 0 && Math.abs(s.w / 2.5 - Math.round(s.w / 2.5)) > 1e-6 && !(sure & 1)) return ask(L(`${kg(s.w)} kg likha hai, jo 2.5 ka multiple nahi hai. Sahi hai?`, `You entered ${kg(s.w)} kg, which is not a multiple of 2.5. Is that right?`), () => toggleSet(i, si, sure | 1), false, () => mark('w'));
    /* more than 100 reps is rare: make sure it is not a typing slip before the set counts */
    if ((T.k === 'wr' || T.k === 'r') && s.r > 100 && !(sure & 2)) return ask(L(`${s.r} reps likhe hain. Sahi hai?`, `You entered ${s.r} reps. Is that right?`), () => toggleSet(i, si, sure | 2), false, () => mark('r'));
    s.done = true;
    /* superset: go straight to the same set of the next exercise; rest only after the round */
    const A = CUR, mem = it.g ? A.items.map((x, k) => x.g === it.g ? k : -1).filter(k => k >= 0) : [], pos = mem.indexOf(i);
    const nxt = pos >= 0 && pos < mem.length - 1 ? mem[pos + 1] : -1;
    if (nxt >= 0 && A.items[nxt].sets[si] && !A.items[nxt].sets[si].done) {
      save(); render(); toast(`Superset: ab ${exById(A.items[nxt].ex).name}`);
      const el = view.querySelector(`input[data-i="${nxt}"][data-s="${si}"]`); if (el) { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.closest('.ex').classList.add('ss-flash'); setTimeout(() => el.closest('.ex') && el.closest('.ex').classList.remove('ss-flash'), 1200); }
      return; }
    if (CURMODE === 'active') startRest(); }
  else s.done = false;
  save(); render();
}
function startRest() { if (S.settings.restOn === false) return; rest = { end: Date.now() + S.settings.rest * 1000, total: S.settings.rest }; clearInterval(restTick); restTick = setInterval(drawRest, 250); drawRest(); }
function stopRest() { rest = null; clearInterval(restTick); const r = $('rest'); if (r) r.remove(); document.body.classList.remove('resting'); }
function beep() { try { const c = new (window.AudioContext || window.webkitAudioContext)(), o = c.createOscillator(), g = c.createGain(); o.frequency.value = 880; o.connect(g); g.connect(c.destination); g.gain.value = .2; o.start(); o.stop(c.currentTime + .35); } catch (e) { } try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch (e) { } }
function drawRest() {
  const el = $('elapsed'); if (el && S.active) el.textContent = fmtDur((Date.now() - S.active.start) / 1000);
  if (!rest || !S.active || tab !== 'workout') { const r = $('rest'); if (r) r.remove(); document.body.classList.remove('resting'); return; }
  const left = (rest.end - Date.now()) / 1000;
  if (left <= 0) { beep(); stopRest(); toast('Rest khatam, agla set!'); return; }
  let box = $('rest');
  if (!box) { box = document.createElement('div'); box.id = 'rest'; box.className = 'rest'; box.setAttribute('role', 'timer');
    box.innerHTML = `<span class="t" id="restT"></span><span class="sp small mute">Rest</span><button class="btn alt sm" data-r="-15" type="button">−15</button><button class="btn alt sm" data-r="15" type="button">+15</button><button class="btn cy sm" data-r="skip" type="button">Skip</button><i class="bar" id="restB"></i>`;
    box.onclick = e => { const b = e.target.closest('[data-r]'); if (!b) return; if (b.dataset.r === 'skip') return stopRest(); rest.end += +b.dataset.r * 1000; rest.total = Math.max(rest.total, (rest.end - Date.now()) / 1000); drawRest(); };
    document.body.appendChild(box); }
  document.body.classList.add('resting');
  $('restT').textContent = fmtDur(left); $('restB').style.setProperty('--p', Math.max(0, Math.min(1, left / rest.total)));
}
setInterval(() => { if (S && S.active && tab === 'workout') { const el = $('elapsed'); if (el) el.textContent = fmtDur((Date.now() - S.active.start) / 1000); } }, 1000);

/* v159: records a workout made over everything before it (finish, and again after it is corrected in History) */
function prsOf(A) {
  const prs = [];
  for (const it of A.items) { const b = bests(it.ex, A.start), name = exById(it.ex).name; if (!lastSets(it.ex, A.start)) continue;
    if (exType(exById(it.ex)).k === 'kt') { const rb = runBests(it.ex, A.start), dn = it.sets.filter(s => s.done && s.km && s.r), ls = dn.reduce((a, s) => !a || s.km > a.km ? s : a, null), fs = dn.reduce((a, s) => !a || runPace(s) < runPace(a) ? s : a, null);
      if (ls && ls.km > rb.km) prs.push(L(`${name}: sabse lamba run · ${runTxt(ls)}`, `${name}: longest run · ${runTxt(ls)}`)); if (fs && rb.pace && runPace(fs) < rb.pace - .5) prs.push(L(`${name}: sabse tez pace · ${runTxt(fs)}`, `${name}: fastest pace · ${runTxt(fs)}`)); continue; }
    const ws = it.sets;
    if (!ws.length) continue;
    const mw = Math.max(...ws.map(s => s.w || 0)), me = Math.max(...ws.map(s => e1rm(s.w || 0, s.r || 0)));
    if (mw > b.w && mw > 0) prs.push(`${name}: PR ${kg(mw)} kg`); else if (me > b.e + .01 && me > 0) prs.push(`${name}: best set (est. 1RM ${kg(me)} kg)`); }
  return prs;
}
/* a workout left running by mistake: ask how long it really was */
const LONG_H = 5;
function longAsk(A, go) {
  const real = Math.round((Date.now() - A.start) / 60000), { m, close } = modal(`<p class="h">${L('Workout asal me kitni der chala?', 'How long was the workout really?')}</p>
    <p class="small mute" style="margin:-4px 0 12px">${L(`Ye ${Math.floor(real / 60)} ghante se chal raha hai. Lagta hai Finish dabana reh gaya.`, `It has been running for ${Math.floor(real / 60)} hours. It looks like Finish was not tapped.`)}</p>
    <div class="row" style="flex-wrap:wrap;gap:8px;margin-bottom:12px">${[45, 60, 75, 90, 120].map(x => `<button class="btn alt sm" data-min="${x}" type="button">${x} min</button>`).join('')}</div>
    <div class="he-two"><label class="he-dur"><input class="in" id="lgH" type="number" inputmode="numeric" min="0" max="12" step="1" aria-label="${L('Ghante', 'Hours')}"><span>${L('ghante', 'hours')}</span></label><label class="he-dur"><input class="in" id="lgM" type="number" inputmode="numeric" min="0" max="59" step="1" aria-label="${L('Minute', 'Minutes')}"><span>min</span></label></div>
    <p class="small" id="lgE" role="alert" style="color:var(--bad);min-height:1.2em;margin:8px 2px 0"></p>
    <button class="btn wide" data-a="ok" type="button" style="margin-top:6px">✓ Finish</button><button class="btn alt wide" data-a="no" type="button" style="margin-top:8px">${L('Abhi nahi', 'Not now')}</button>`, e => {
      const c = e.target.closest('[data-min]'), a = e.target.closest('[data-a]'), H = m.querySelector('#lgH'), M = m.querySelector('#lgM');
      if (c) { H.value = Math.floor(+c.dataset.min / 60); M.value = +c.dataset.min % 60; m.querySelector('#lgE').textContent = ''; return; }
      if (!a) return; if (a.dataset.a === 'no') return close();
      const h = H.value === '' ? 0 : num(H.value), n = M.value === '' ? 0 : num(M.value), t = h * 60 + n;
      if (!Number.isInteger(h) || !Number.isInteger(n) || h < 0 || n < 0 || n > 59 || t < 1 || t > Math.min(720, real)) { m.querySelector('#lgE').textContent = L('1 minute se 12 ghante ke beech likho.', 'Enter between 1 minute and 12 hours.'); return; }
      close(); if (S.active === A) go(A.start + t * 60000); });
}
function finish(endAt) {
  const A = S.active, done = setsOf(A);
  if (!done) { ask('Koi set ✓ nahi hua. Phir bhi khatam karna hai? (Save nahi hoga)', () => { S.active = null; stopRest(); save(); go('workout'); planChangeAsk(A); }, true); return; }
  if (openSetsBlock(A, 'Workout khatam karne')) return;
  for (let i = 0; i < A.items.length; i++) { const it = A.items[i], T = exType(exById(it.ex)), hasW = T.k === 'wr' || T.k === 'wd';
    for (let j = 0; j < it.sets.length; j++) { const s = it.sets[j]; if (!s.done) continue;
      const f = hasW && !okVal(T, 'w', s.w) ? 'w' : T.k === 'kt' && !okVal(T, 'km', s.km) ? 'km' : !okVal(T, 'r', s.r) ? 'r' : null;
      if (f) { toast(`${exById(it.ex).name}, set ${j + 1}: ${limMsg(T, f)}`); const el = view.querySelector(`input[data-f="${f}"][data-i="${i}"][data-s="${j}"]`); if (el) { el.classList.add('bad'); el.scrollIntoView({ block: 'center' }); } return; } } }
  if (!endAt && Date.now() - A.start > LONG_H * 36e5) return longAsk(A, finish);
  const late = RO();   /* the plan ended in this very minute */
  /* exercises added during the workout (and done) that the saved plan doesn't have yet */
  const plan = !late && A.rid && S.routines.find(r => r.id === A.rid), inPlan = new Set(plan ? plan.items.map(x => x.ex) : []);
  const added = plan ? A.items.filter(it => !inPlan.has(it.ex) && it.sets.some(x => x.done)) : [];
  /* plan exercises that were removed from the running workout (every plan exercise is copied in at the start, so a missing one was taken out) */
  const removed = plan ? plan.items.filter(x => !A.items.some(it => it.ex === x.ex)).map(x => x.ex) : [];
  A.end = endAt || Date.now(); if (A.start > A.end - 1000) A.start = A.end - 60000;   /* v151: the phone's clock was set back during the workout */
  A.items = normGroups(A.items.map(it => { const o = { ...it, sets: it.sets.filter(s => s.done) }; if (o.note != null) { o.note = String(o.note).trim().slice(0, 300); if (!o.note) delete o.note; } return o; }).filter(it => it.sets.length));
  const prs = prsOf(A); A.prs = prs; S.workouts.push(A); S.active = null; stopRest(); if (late) { keepHere(); toast(L('Plan khatam ho gaya hai. Ye workout phone me safe hai, plan renew hote hi account me chala jayega.', 'Your plan has ended. This workout is safe on the phone and goes to your account when the plan is renewed.')); } else save();
  if (window.FX) setTimeout(() => FX.party(!!prs.length), 160);
  modal(`<p class="h" style="font-size:24px;margin:2px 0 14px">Workout ho gaya! 💪</p><div class="stat"><div><b>${fmtDur((A.end - A.start) / 1000)}</b><span>Time</span></div><div><b>${bigStat(A)[0]}</b><span>${bigStat(A)[1]}</span></div><div><b>${setsOf(A)}</b><span>Sets</span></div></div>
    ${prs.length ? `<p class="h" style="margin-top:14px">Naye record 🏆</p>${prs.map(p => `<p style="margin:4px 0">${esc(p)}</p>`).join('')}` : ''}
    ${added.length || removed.length ? `<div class="plan-add"><p class="h" style="margin:14px 0 6px">${L(`"${esc(plan.name || 'Workout')}" bhi update karna hai?`, `Update "${esc(plan.name || 'Workout')}" too?`)}</p>
      ${added.length ? `<p class="pa-line"><b class="pa-add">+</b><span>${L('Jodi', 'Added')}: ${added.map(it => esc(exById(it.ex).name)).join(', ')}</span></p>` : ''}
      ${removed.length ? `<p class="pa-line"><b class="pa-rm">−</b><span>${L('Hatai', 'Removed')}: ${removed.map(x => esc(exById(x).name)).join(', ')}</span></p>` : ''}
      <p class="small mute" style="margin:4px 0 10px">${L('Saved workout me bhi ye badlav kar do to agli baar waisa hi shuru hoga.', 'Make the same change in the saved workout so it starts that way next time.')}</p>
      <button class="btn wide" data-a="addPlan" type="button">${L('Haan, saved workout update karo', 'Yes, update saved workout')}</button><button class="btn alt wide" data-a="ok" type="button" style="margin-top:8px">${L('Nahi, sirf aaj ke liye', 'No, just for today')}</button></div>`
    : '<button class="btn wide" data-a="ok" type="button" style="margin-top:14px">Badhiya</button>'}
    <button class="btn alt wide" data-a="shareStory" type="button" style="margin-top:8px">${L('📱 Story par share karo', '📱 Share to Story')}</button>`, (e, close) => {
      if (e.target.closest('[data-a=shareStory]')) { close(); setTimeout(() => storyOverlayStudio(histAsPlan(A)), 40); return; }
      if (e.target.closest('[data-a=addPlan]')) { addToPlan(plan, A, added); if (removed.length) { plan.items = normGroups(plan.items.filter(x => !removed.includes(x.ex))); save(); } close(); toast(L('Saved workout update ho gaya ✓', 'Saved workout updated ✓'), 'ok'); return; }
      if (e.target.closest('[data-a=ok]')) close(); });
  go('history');
}

/* a workout started from a saved plan was cancelled (or ended with nothing ticked): the sets are gone,
   but if exercises were added or taken out, still offer to make that change in the saved workout */
function planChangeAsk(A) {
  const plan = A && A.rid && S.routines.find(r => r.id === A.rid); if (!plan) return;
  const inPlan = new Set(plan.items.map(x => x.ex)), seen = new Set();
  const added = A.items.filter(it => !inPlan.has(it.ex) && !seen.has(it.ex) && seen.add(it.ex));
  const removed = plan.items.filter(x => !A.items.some(it => it.ex === x.ex)).map(x => x.ex);
  if (!added.length && !removed.length) return;
  setTimeout(() => modal(`<p class="h">${L(`"${esc(plan.name || 'Workout')}" update karna hai?`, `Update "${esc(plan.name || 'Workout')}"?`)}</p>
    <p class="small mute" style="margin:0 0 10px">${L('Workout cancel ho gaya, uske sets save nahi hue. Par aapne exercises badli thi:', 'The workout was cancelled and its sets were not saved. But you changed the exercises:')}</p>
    ${added.length ? `<p class="pa-line"><b class="pa-add">+</b><span>${L('Jodi', 'Added')}: ${added.map(it => esc(exById(it.ex).name)).join(', ')}</span></p>` : ''}
    ${removed.length ? `<p class="pa-line"><b class="pa-rm">−</b><span>${L('Hatai', 'Removed')}: ${removed.map(x => esc(exById(x).name)).join(', ')}</span></p>` : ''}
    <p class="small mute" style="margin:4px 0 12px">${L('Saved workout me ye badlav kar du? Agli baar waisa hi shuru hoga.', 'Make this change in the saved workout? It will start that way next time.')}</p>
    <button class="btn wide" data-a="addPlan" type="button">${L('Haan, saved workout update karo', 'Yes, update saved workout')}</button><button class="btn alt wide" data-a="ok" type="button" style="margin-top:8px">${L('Nahi, jaisa tha waisa rakho', 'No, keep it as it was')}</button>`, (e, close) => {
      if (e.target.closest('[data-a=addPlan]')) { const p = S.routines.find(r => r.id === plan.id); if (p) { addToPlan(p, A, added); if (removed.length) p.items = normGroups(p.items.filter(x => !removed.includes(x.ex))); save(); if (tab === 'workout' && !sub) render(); }
        close(); toast(L('Saved workout update ho gaya ✓', 'Saved workout updated ✓'), 'ok'); return; }
      if (e.target.closest('[data-a=ok]')) close(); }), 250);
}

/* put exercises added in a running workout into its saved plan, at the same place (after the plan exercise done before them) */
function addToPlan(plan, A, added) {
  if (!plan || !added.length) return; const want = new Set(added.map(it => it.ex)); let at = -1;
  for (const it of A.items) {
    const k = plan.items.findIndex(x => x.ex === it.ex);
    if (k >= 0) { at = k; continue; }
    if (!want.has(it.ex)) continue; want.delete(it.ex);
    const o = { ex: it.ex, sets: Math.max(1, Math.min(12, it.sets.length || 3)) }; if (it.g) o.g = it.g; if (it.note) o.note = it.note;
    plan.items.splice(++at, 0, o); }
  normGroups(plan.items); save();
}

/* ---------- history ---------- */
let histMonth = null;   /* first day of the month shown in History */
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/* jump straight to any month: only years from the first workout to now, never a future month */
function pickMonth(minY, cur) {
  const maxY = cur.getFullYear(); let y = Math.min(Math.max(histMonth.getFullYear(), minY), maxY);
  const has = new Set(S.workouts.map(w => { const d = new Date(w.start); return d.getFullYear() * 12 + d.getMonth(); }));
  const grid = () => MON.map((n, i) => { const future = y * 12 + i > maxY * 12 + cur.getMonth(), on = y === histMonth.getFullYear() && i === histMonth.getMonth();
    return `<button type="button" class="mp-m ${on ? 'on' : ''} ${has.has(y * 12 + i) ? 'has' : ''}" data-mi="${i}" ${future ? 'disabled' : ''}>${n}</button>`; }).join('');
  const { m, close } = modal(`<p class="h" style="margin:0 0 10px">Mahina chuno</p>
    <div class="mp-y"><button class="icon-btn" data-y="-1" type="button" aria-label="Pichhla saal" ${y <= minY ? 'disabled' : ''}>‹</button>
      <select class="in" id="mpY" aria-label="Saal">${Array.from({ length: maxY - minY + 1 }, (_, k) => maxY - k).map(v => `<option value="${v}" ${v === y ? 'selected' : ''}>${v}</option>`).join('')}</select>
      <button class="icon-btn" data-y="1" type="button" aria-label="Agla saal" ${y >= maxY ? 'disabled' : ''}>›</button></div>
    <div class="mp-grid" id="mpG">${grid()}</div><p class="small mute" style="margin:10px 0 0">Hare dot wale mahino me workouts hain.</p>`,
    (e, close) => { const yb = e.target.closest('[data-y]'), mb = e.target.closest('[data-mi]');
      if (yb && !yb.disabled) setY(y + +yb.dataset.y);
      if (mb && !mb.disabled) { const mi = Math.round(+mb.dataset.mi); if (!(mi >= 0 && mi <= 11)) return;
        const d = new Date(y, mi, 1); if (d > cur) return; histMonth = d; try { sessionStorage.setItem('arc_hm', d.getTime()); } catch (x) { } close(); render(); } });
  const setY = v => { v = Math.round(+v); if (!isFinite(v)) return; y = Math.min(Math.max(v, minY), maxY);
    m.querySelector('#mpY').value = y; m.querySelector('#mpG').innerHTML = grid();
    m.querySelector('[data-y="-1"]').disabled = y <= minY; m.querySelector('[data-y="1"]').disabled = y >= maxY; };
  m.querySelector('#mpY').onchange = e => setY(e.target.value);
}
function vHistory() {
  if (isPT()) ptLoad();
  const now = new Date(), cur = new Date(now.getFullYear(), now.getMonth(), 1);
  if (!histMonth) { try { const k = +sessionStorage.getItem('arc_hm'); histMonth = k && isFinite(k) ? new Date(k) : cur; } catch (e) { histMonth = cur; } }
  if (!(histMonth instanceof Date) || isNaN(histMonth)) histMonth = cur;
  histMonth = new Date(histMonth.getFullYear(), histMonth.getMonth(), 1);
  if (histMonth > cur) histMonth = cur;
  const minY = Math.min(cur.getFullYear(), ...S.workouts.map(w => new Date(w.start).getFullYear()).filter(y => y >= 2000)); if (histMonth.getFullYear() < minY) histMonth = new Date(minY, 0, 1);
  const y = histMonth.getFullYear(), mo = histMonth.getMonth(), from = histMonth.getTime(), to = new Date(y, mo + 1, 1).getTime();
  const ws = S.workouts.filter(w => w.start >= from && w.start < to).sort((a, b) => b.start - a.start);
  const daysIn = new Date(y, mo + 1, 0).getDate(), lead = (new Date(y, mo, 1).getDay() + 6) % 7;
  const doneDays = new Set(ws.map(w => new Date(w.start).getDate()));
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const first = S.workouts.length ? Math.min(...S.workouts.map(w => w.start)) : now.getTime();
  const firstDay = new Date(new Date(first).getFullYear(), new Date(first).getMonth(), new Date(first).getDate()).getTime();
  let cells = '';
  for (let k = 0; k < lead; k++) cells += '<span class="cal-d empty"></span>';
  for (let d = 1; d <= daysIn; d++) {
    const t = new Date(y, mo, d).getTime(), cls = doneDays.has(d) ? 'on' : t < today && t >= firstDay ? 'skip' : t > today ? 'future' : '';
    cells += `<span class="cal-d ${cls} ${t === today ? 'today' : ''}" title="${doneDays.has(d) ? 'Workout hua' : cls === 'skip' ? 'Skip' : ''}">${d}</span>`;
  }
  const sets = ws.reduce((a, w) => a + setsOf(w), 0), time = ws.reduce((a, w) => a + (w.end - w.start), 0), atCur = histMonth.getTime() === cur.getTime();
  const pastDays = Math.max(0, Math.min(daysIn, Math.floor((Math.min(to, today + 86400000) - Math.max(from, firstDay)) / 86400000)));
  let html = `<div class="mon-nav"><button class="icon-btn" data-a="prevM" type="button" aria-label="Pichhla mahina"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></button>
      <button class="mon-title mon-pick" data-a="pickM" type="button" aria-label="Mahina aur saal chuno">${histMonth.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })} <span aria-hidden="true">▾</span></button>
      <button class="icon-btn" data-a="nextM" type="button" aria-label="Agla mahina" ${atCur ? 'disabled' : ''}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg></button></div>
    <section class="cal-card">
      <div class="cal-head">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(x => `<span>${x}</span>`).join('')}</div>
      <div class="cal-grid">${cells}</div>
      <div class="cal-legend"><span><i class="lg on"></i>Workout hua</span><span><i class="lg skip"></i>Skip</span>${pastDays ? `<span class="cal-rate">${doneDays.size}/${pastDays} din</span>` : ''}</div>
    </section>
    <div class="hist-sum"><div><b>${ws.length}</b><span>Workouts</span></div><div><b>${time < 3600000 ? Math.round(time / 60000) + '<small>m</small>' : (time / 3600000).toFixed(time >= 36000000 ? 0 : 1) + '<small>h</small>'}</b><span>Gym time</span></div></div>
    <div class="hist-mrow"><p class="hist-month">Is mahine ke workouts</p>${RO() ? '' : '<button class="icon-btn hist-more" data-a="histMenu" type="button" aria-label="Aur options"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg></button>'}</div>`;
  html += ws.length ? ws.map(w => { const d = new Date(w.start), names = w.items.map(it => exById(it.ex).name), prs = (w.prs || []).length;
    return `<button class="hist-card" data-id="${w.id}" type="button">
      <span class="hc-date"><b>${d.getDate()}</b><span>${d.toLocaleDateString('en-IN', { weekday: 'short' })}</span></span>
      <span class="hc-main"><span class="hc-top"><b class="hc-name">${esc(w.name)}</b>${prs ? `<span class="chip pr">🏆 ${prs}</span>` : ''}${cnOf(w.id) ? `<span class="chip cn" title="${L('Coach ka note', 'Coach note')}" aria-label="${L('Coach ka note', 'Coach note')}">💬</span>` : ''}<span class="hc-time">${d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</span></span>
        <span class="hc-chips"><span>${fmtDur((w.end - w.start) / 1000)}</span><span>${setsOf(w)} sets</span>${volOf(w) ? `<span>${kg(volOf(w))} kg</span>` : ''}</span>
        <span class="hc-ex">${names.map(esc).join(' · ') || 'Koi exercise nahi'}</span></span>
      <span class="hc-go" aria-hidden="true">›</span></button>`; }).join('')
    : `<div class="empty-r">Is mahine koi workout nahi hua.</div>`;
  view.innerHTML = html;
  view.onclick = e => { const a = e.target.closest('[data-a]');
    if (a && a.dataset.a === 'pickM') return pickMonth(minY, cur);
    if (a && a.dataset.a === 'histMenu') return modal(`<p class="h" style="margin:0 0 10px">History</p>
      <button class="share-opt" data-a="newW" type="button"><span class="so-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></span><span class="sp"><b>Workout jodo</b><br><span class="small mute">Jo workout app ke bina kiya, use date aur time ke saath likho</span></span></button>`,
      (e, close) => { if (!e.target.closest('[data-a=newW]')) return; close(); hDraft = null; setTimeout(() => go('history', 'e:new'), 120); });
    if (a && a.dataset.a === 'newW') { hDraft = null; return go('history', 'e:new'); }
    if (a && (a.dataset.a === 'prevM' || a.dataset.a === 'nextM')) { histMonth = new Date(y, mo + (a.dataset.a === 'prevM' ? -1 : 1), 1); try { sessionStorage.setItem('arc_hm', histMonth.getTime()); } catch (x) { } render(); return; }
    const b = e.target.closest('[data-id]'); if (b) go('history', b.dataset.id); };
}
let SID = [];
function vDetail() {
  const w = S.workouts.find(x => x.id === sub); if (!w) return go('history');
  if (isPT()) ptLoad();
  const cn = cnOf(w.id);
  const d = new Date(w.start);
  view.innerHTML = `<button class="back-link" data-a="back" type="button"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>Wapas</button>
    <section class="det-hero">
      <p class="det-date">${d.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} · ${d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</p>
      <h2 class="det-name">${esc(w.name)}</h2>
      <div class="det-stats"><div><b>${fmtDur((w.end - w.start) / 1000)}</b><span>Time</span></div><div><b>${setsOf(w)}</b><span>Sets</span></div><div><b>${bigStat(w)[0]}</b><span>${bigStat(w)[1]}</span></div></div>
    </section>
    ${(w.prs || []).length ? `<div class="det-prs"><b>🏆 Naye record</b>${w.prs.map(p => `<p>${esc(p)}</p>`).join('')}</div>` : ''}
    ${cn ? `<div class="card cn-card"><div class="cn-h">${coachAv('sm')}<span class="sp"><b>${L('Abhinav ka note', 'Note from Abhinav')}</b><span class="small mute">${cn.at ? accDate(cn.at) : ''}</span></span></div><p class="cn-tx" data-noi18n>${esc(cn.text)}</p></div>` : ''}
    <div class="det-list">${(SID = ssInfo(w.items)) && w.items.map((it, k) => { const ex = exById(it.ex), done = it.sets.filter(x => x.done), T = exType(ex);
      const key = s => setKey(T, s), best = done.reduce((a, s) => !a || key(s) > key(a) ? s : a, null);
      const workDone = done.length;
      return `<div class="card det-ex${SID[k] && !SID[k].last ? ' ss-join' : ''}${ssCls(SID[k])}"><div class="det-ex-h">${thumb(ex)}<span class="sp"><b class="exn" data-exn="${ex.id}">${esc(ex.name)}</b>${SID[k] ? ' ' + ssChip(SID[k], k, false) : ''}<br><span class="small mute">${esc(MH[ex.muscle] || ex.muscle)} · ${done.length}/${it.sets.length} sets</span></span></div>
        ${noteStrip(it)}<div class="det-sets">${it.sets.map((s, j) => { const tLabel = s.tag === 'w' ? L('Warmup-set', 'Warmup-set') : s.tag === 'd' ? L('Drop-set', 'Drop-set') : s.tag === 'f' ? L('Failure-set', 'Failure-set') : '';
          return `<div class="det-set ${s === best ? 'best' : ''} ${s.done ? '' : 'skip'}"><span class="ds-n${s.tag ? ' tag-' + s.tag : ''}">${s.tag ? s.tag.toUpperCase() : j + 1}</span><b>${s.done || s.r ? fmtSet(ex, s) : '–'}</b>${tLabel ? `<span class="ds-tchip tag-${s.tag}">${tLabel}</span>` : ''}${s === best && workDone > 1 ? '<span class="ds-tag">Best</span>' : ''}</div>`; }).join('')}</div></div>`; }).join('')}</div>
    ${RO() ? '<p class="small mute ro-note">🔒 Plan khatam: ye workout sirf dekh sakte ho.</p><div class="rv-actions rv-dock"><button class="icon-btn" data-a="hshare" type="button" aria-label="Share karo"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg></button></div>' : `<div class="rv-actions rv-dock"><button class="btn wide" data-a="again" type="button">↻ Dobara karo</button><button class="btn alt" data-a="hedit" type="button">Edit</button><button class="icon-btn" data-a="hshare" type="button" aria-label="Share karo"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg></button><button class="icon-btn danger" data-a="del" type="button" aria-label="Workout delete karo"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg></button>`}</div>`;
  view.onclick = e => { const b = e.target.closest('[data-a]'); if (!b) return;
    if (b.dataset.a === 'back') history.back();
    if (b.dataset.a === 'del') ask('Ye workout history se delete karna hai?', () => { trashPut('workout', w); S.workouts = S.workouts.filter(x => x !== w); save(); go('history'); trashToast(); }, true);
    if (b.dataset.a === 'hedit') { hDraft = null; go('history', 'e:' + w.id); }
    if (b.dataset.a === 'hshare') shareRoutine(histAsPlan(w));
    if (b.dataset.a === 'again') { if (S.active) return toast('Pehle chal raha workout khatam karo'); startWorkout({ name: w.name, items: w.items.map(it => ({ ex: it.ex, g: it.g, sets: it.sets.length, ...(it.sets.some(x => x.tag) ? { tags: it.sets.map(x => ['w', 'd', 'f'].includes(x.tag) ? x.tag : '') } : {}), ...(it.note ? { note: it.note } : {}) })) }); go('workout'); } };
}

/* ---------- charts ---------- */
function lineChart(svgHost, pts, unit, color, labels = false) {
  const lt = document.documentElement.dataset.theme === 'light';
  color = lt && (!color || color === '#8ef14a') ? '#16a34a' : (color || '#8ef14a');
  const gridCol = lt ? '#d3ddd6' : '#262931', txtCol = lt ? '#475569' : '#9aa0ab', valCol = lt ? '#0f172a' : '#f3f4f6';
  const draw = () => { const W = svgHost.clientWidth, H = svgHost.clientHeight, svg = svgHost.querySelector('svg'); if (!W || !pts.length) { svg.innerHTML = ''; return; }
    const pad = { l: 40, r: 12, t: 12, b: 24 }, xs = pts.map(p => p.x), ys = pts.map(p => p.y);
    let y0 = Math.min(...ys), y1 = Math.max(...ys); if (y0 === y1) { y0 -= 1; y1 += 1; } const span = y1 - y0; y0 -= span * .1; y1 += span * .1;
    /* round axis steps (1, 2, 2.5, 5 × 10ⁿ) so no two labels show the same number */
    const raw = (y1 - y0) / 3, p10 = Math.pow(10, Math.floor(Math.log10(raw))), step = [1, 2, 2.5, 5, 10].map(m => m * p10).find(v => v >= raw);
    y0 = Math.floor(y0 / step) * step; y1 = Math.ceil(y1 / step) * step; if (y0 < 0 && Math.min(...ys) >= 0) y0 = 0;
    const one = Math.max(...xs) === Math.min(...xs), x0 = Math.min(...xs) - (one ? 1 : 0), x1 = one ? x0 + 2 : Math.max(...xs);
    const X = x => pad.l + (x - x0) / (x1 - x0) * (W - pad.l - pad.r), Y = y => pad.t + (1 - (y - y0) / (y1 - y0)) * (H - pad.t - pad.b);
    let g = '';
    for (let v = y0; v <= y1 + step / 2; v += step) { const yy = Y(v); g += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${yy}" y2="${yy}" stroke="${gridCol}"/><text x="${pad.l - 6}" y="${yy + 4}" fill="${txtCol}" font-size="11" text-anchor="end">${kg(+v.toFixed(2))}</text>`; }
    const d = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.x).toFixed(1)},${Y(p.y).toFixed(1)}`).join('');
    if (pts.length > 1) g += `<defs><linearGradient id="lcF" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".28"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs><path d="${d}L${X(pts.at(-1).x).toFixed(1)},${H - pad.b}L${X(pts[0].x).toFixed(1)},${H - pad.b}Z" fill="url(#lcF)"/>`;
    g += `<path d="${d}" fill="none" stroke="${color}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>` + pts.map(p => `<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="4" fill="${color}"/>`).join('');
    if (labels && pts.length <= 14) g += pts.map((p, i) => (i === 0 || i === pts.length - 1 || p.y !== pts[i - 1].y) ? `<text x="${X(p.x)}" y="${Y(p.y) - 9}" fill="${valCol}" font-size="11" font-weight="700" text-anchor="middle">${kg(p.y)}</text>` : '').join('');
    g += one ? `<text x="${X(xs[0])}" y="${H - 6}" fill="${txtCol}" font-size="11" text-anchor="middle">${esc(fmtDate(xs[0]))}</text>` : `<text x="${pad.l}" y="${H - 6}" fill="${txtCol}" font-size="11">${esc(fmtDate(x0))}</text><text x="${W - pad.r}" y="${H - 6}" fill="${txtCol}" font-size="11" text-anchor="end">${esc(fmtDate(x1))}</text>`;
    svg.innerHTML = g; };
  const ro = new ResizeObserver(draw); ro.observe(svgHost); draw(); if (window.FX) FX.chart(svgHost.querySelector('svg'));
}
function barChart(svgHost, bars, color) {
  const lt = document.documentElement.dataset.theme === 'light';
  color = color || (lt ? '#0284c7' : '#38d6ff');
  const txtCol = lt ? '#475569' : '#9aa0ab', valCol = lt ? '#0f172a' : '#f3f4f6';
  const draw = () => { const W = svgHost.clientWidth, H = svgHost.clientHeight, svg = svgHost.querySelector('svg'); if (!W) return;
    const mx = Math.max(1, ...bars.map(b => b.v)), bw = (W - 10) / bars.length;
    svg.innerHTML = bars.map((b, i) => { const h = (H - 40) * b.v / mx, x = 5 + i * bw;
      return `<rect x="${x + bw * .15}" y="${H - 22 - h}" width="${bw * .7}" height="${Math.max(h, b.v ? 2 : 0)}" rx="4" fill="${i === bars.length - 1 ? color : color + '88'}"/>
        <text x="${x + bw / 2}" y="${H - 6}" fill="${txtCol}" font-size="11" text-anchor="middle">${esc(b.l)}</text>
        ${b.v ? `<text x="${x + bw / 2}" y="${H - 28 - h}" fill="${valCol}" font-size="11" text-anchor="middle">${esc(b.t ?? Math.round(b.v))}</text>` : ''}`; }).join(''); };
  const ro = new ResizeObserver(draw); ro.observe(svgHost); draw(); if (window.FX) FX.chart(svgHost.querySelector('svg'));
}
/* Progress tiles: what PR / Est. 1RM / Sessions mean, with this exercise's own numbers */
function pstInfo(k, ex, b, sess) {
  const bs = sess.reduce((a, x) => !a || e1rm(x.best.w || 0, x.best.r || 0) > e1rm(a.w || 0, a.r || 0) ? x.best : a, null);
  const last = sess.slice(-6), hi = Math.max(1, ...last.map(x => x.best.w || 0));
  const bars = last.length > 1 ? `<div class="is-bars">${last.map(x => { const w = x.best.w || 0, top = w > 0 && w === b.w; return `<span class="${top ? 'on' : ''}"><i style="height:${Math.max(8, Math.round(w / hi * 100))}%"></i><small>${top ? 'PR' : kg(w)}</small></span>`; }).join('')}</div><p class="is-cap">${L('Har bar = ek workout ka sabse bhaari set', 'Each bar = the heaviest set of one workout')}</p>` : '';
  const T = exType(ex), hasW = T.k === 'wr' || T.k === 'wd', p0 = hasW ? null : prSet(ex);
  const D = k === 'pr' && !hasW ? { ic: '🏆', t: 'PR (Personal Record)', lead: L('Is exercise me ek set me ab tak ka aapka sabse zyada.', 'The most you have done in one set of this exercise.'), you: [L('Aapka PR', 'Your PR'), p0 ? fmtSet(ex, p0) : '–'],
    pts: [L('Kisi bhi set me isse zyada karoge to <b>naya PR</b> banega.', 'Do more in any set and you set a <b>new PR</b>.')] } : {
    pr: { ic: '🏆', t: 'PR (Personal Record)', lead: L('Is exercise me ab tak ka sabse bhaari weight.', 'The heaviest weight you have lifted in this exercise.'), demo: bars, you: [L('Aapka PR', 'Your PR'), `${kg(b.w)} kg`],
      pts: [L('Kisi bhi set me isse zyada uthaoge to <b>naya PR</b> banega.', 'Lift more in any set and you set a <b>new PR</b>.'), L('Workout khatam karne par 🏆 dikhega.', 'You will see 🏆 when you finish the workout.')] },
    rm: { ic: '1', t: 'Est. 1RM (One-Rep Max)', lead: L('Andaza: ek hi rep me max kitna utha sakte ho.', 'An estimate of the most you could lift for one rep.'),
      demo: `<div class="is-formula"><span>${bs && bs.w ? `${kg(bs.w)} kg` : '60 kg'}</span><i>×</i><span>(1 + ${bs && bs.w ? bs.r : 8} ÷ 30)</span><i>≈</i><b>${bs && bs.w ? kg(b.e) : '76'} kg</b></div><p class="is-cap">${bs && bs.w ? L(`Aapka best set: ${kg(bs.w)} kg × ${bs.r} reps`, `Your best set: ${kg(bs.w)} kg × ${bs.r} reps`) : L('Weight × (1 + reps ÷ 30)', 'Weight × (1 + reps ÷ 30)')}</p>`,
      you: [L('Aapka Est. 1RM', 'Your Est. 1RM'), `${kg(b.e)} kg`],
      pts: [L('Asli me 1 rep max try karna zaroori nahi.', 'You don\'t need to try a real one-rep max.'), L('Ye badhe = strength badh rahi hai.', 'If it goes up, your strength is going up.')] },
    ss: { ic: '📅', t: 'Sessions', lead: L('Kitne alag workouts me ye exercise ki.', 'How many different workouts had this exercise.'),
      demo: `<div class="is-dots">${Array.from({ length: Math.min(sess.length, 12) || 3 }, (_, i) => `<span class="${sess.length ? 'on' : ''}">${i + 1}</span>`).join('')}${sess.length > 12 ? `<small>+${sess.length - 12}</small>` : ''}</div>`,
      you: [L('Ab tak', 'So far'), L(`${sess.length} baar`, `${sess.length} ${sess.length === 1 ? 'time' : 'times'}`)],
      pts: [L('Ek workout me kitne bhi sets karo, woh <b>1 session</b> gina jaata hai.', 'However many sets in one workout, it counts as <b>1 session</b>.')] }
  }[k];
  if (!D) return;
  infoSheet(D);
}
/* weekly streak: weeks in a row (Mon–Sun) with at least one workout */
function streakCard() {
  const mon = new Date(); mon.setHours(0, 0, 0, 0); mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7));
  const wk = t => Math.round((mon.getTime() - (() => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); })()) / 604800000);
  const cnt = {}; S.workouts.forEach(w => { const k = wk(w.start); cnt[k] = (cnt[k] || 0) + 1; });
  let cur = 0, k = cnt[0] ? 0 : 1; while (cnt[k]) { cur++; k++; }
  const keys = Object.keys(cnt).map(Number).sort((a, b) => a - b); let best = 0, run = 0, prev = null;
  keys.forEach(x => { run = prev !== null && x === prev + 1 ? run + 1 : 1; best = Math.max(best, run); prev = x; });
  const thisWeek = cnt[0] || 0;
  return `<section class="streak-card"><div class="sk-top"><div class="sk-fire" aria-hidden="true">${FLAME}</div><div class="sp"><b class="sk-num">${cur}</b><span class="sk-lab"> ${L(`${cur === 1 ? 'hafte' : 'hafton'} ki streak`, 'week streak')}</span>
      <p class="small mute" style="margin:2px 0 0">${thisWeek ? L(`Is hafte ${thisWeek} workout ho ${thisWeek === 1 ? 'gaya' : 'gaye'} ✓`, `${thisWeek} workout${thisWeek === 1 ? '' : 's'} done this week ✓`) : cur ? 'Is hafte ek workout karo, streak bachao!' : 'Is hafte workout karke streak shuru karo'}</p></div>
      <div class="sk-best"><b>${best}</b><span>Best</span></div></div></section>`;
}
function weeks(n, items, getTs, getV) {
  const mon = new Date(); mon.setHours(0, 0, 0, 0); mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7));
  const out = []; for (let k = n - 1; k >= 0; k--) { const a = new Date(mon); a.setDate(a.getDate() - 7 * k); const b = new Date(a); b.setDate(b.getDate() + 7);
    out.push({ l: `${a.getDate()}/${a.getMonth() + 1}`, v: items.filter(x => getTs(x) >= a.getTime() && getTs(x) < b.getTime()).reduce((s, x) => s + getV(x), 0) }); }
  return out;
}

/* ---------- progress ---------- */
let progEx = null, progTab = 'week', prShowAll = false;
/* exercise chooser for Progress: search, body-part chips, each row with times done and PR */
function progPicker(used) {
  let q = '', mus = 'All';
  const info = used.map(e => { const ws = S.workouts.filter(w => w.items.some(it => it.ex === e.id)), T = exType(e), hasW = T.k === 'wr' || T.k === 'wd';
    const top = Math.max(0, ...ws.flatMap(w => w.items.filter(it => it.ex === e.id).flatMap(it => it.sets.map(s => T.k === 'kt' ? s.km || 0 : hasW ? s.w || 0 : s.r || 0))));
    return { e, n: ws.length, last: Math.max(...ws.map(w => w.start)), top: T.k === 'kt' ? kmTxt(top) : hasW ? kg(top) + ' kg' : kg(top) + (T.k === 't' ? ' ' + T.u : T.k === 'd' ? ' m' : ' reps') }; });
  const muscles = MUSCLES.filter(x => used.some(e => inPart(e, x)));
  const rows = () => {
    const list = info.filter(o => inPart(o.e, mus) && exScore(o.e, q) > 0).sort((a, b) => (q ? exScore(b.e, q) - exScore(a.e, q) : 0) || b.last - a.last);
    return list.map(o => `<button class="pg-row ${o.e.id === progEx ? 'on' : ''}" data-id="${o.e.id}" type="button">${thumb(o.e, 'sm')}<span class="sp"><b>${esc(o.e.name)}</b><span class="small mute">${esc(partsTxt(o.e))} · ${L(o.n + ' baar', o.n + (o.n === 1 ? ' time' : ' times'))} · ${fmtDate(o.last)}</span></span><span class="pg-pr"><b>${o.top}</b><span>PR</span></span></button>`).join('') || '<p class="mute" style="padding:12px 4px">Kuch nahi mila.</p>'; };
  const { m, close } = modal(`<p class="h" style="margin:0">Exercise chuno</p>
    <input class="in" id="pgQ" placeholder="Search…" type="search" autocomplete="off" style="margin-top:10px">
    ${muscles.length > 1 ? `<div class="filters" id="pgF">${['All', ...muscles.filter(m => m === 'Running'), ...muscles.filter(m => m !== 'Running')].map(x => `<button type="button" data-m="${x}" aria-pressed="${x === 'All'}">${x === 'All' ? 'Sab' : MH[x]}</button>`).join('')}</div>` : ''}
    <div class="pg-list" id="pgL">${rows()}</div>`, (e, close) => { const r = e.target.closest('[data-id]'), f = e.target.closest('[data-m]');
      if (r) { progEx = r.dataset.id; close(); render(); }
      if (f) { mus = f.dataset.m; m.querySelectorAll('[data-m]').forEach(x => x.setAttribute('aria-pressed', x === f)); m.querySelector('#pgL').innerHTML = rows(); } });
  m.querySelector('.sheet').classList.add('pg-sheet');
  m.querySelector('#pgQ').oninput = e => { q = e.target.value; m.querySelector('#pgL').innerHTML = rows(); };
  /* swipe the list left/right to move to the next/previous body part (same as the Add exercise picker) */
  const scr = m.querySelector('#pgL'); if (!m.querySelector('#pgF')) return;
  const flip = dir => { const c = [...m.querySelectorAll('[data-m]')], k = c.findIndex(x => x.dataset.m === mus), n = c[k + dir]; if (!n) return;
    n.click(); n.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); scr.scrollTop = 0;
    scr.classList.remove('slide-l', 'slide-r'); void scr.offsetWidth; scr.classList.add(dir > 0 ? 'slide-l' : 'slide-r'); };
  let sx = null, sy = 0, st = 0;
  const begin = (x, y) => { sx = x; sy = y; st = Date.now(); };
  const end = (x, y) => { if (sx == null) return; const dx = x - sx, dy = y - sy; sx = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.6 && Date.now() - st < 800) flip(dx < 0 ? 1 : -1); };
  scr.addEventListener('touchstart', e => { const t = e.touches[0]; if (e.touches.length === 1) begin(t.clientX, t.clientY); }, { passive: true });
  noFling(scr);
  scr.addEventListener('touchend', e => { const t = e.changedTouches[0]; end(t.clientX, t.clientY); }, { passive: true });
  scr.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') begin(e.clientX, e.clientY); });
  scr.addEventListener('pointerup', e => { if (e.pointerType === 'mouse') end(e.clientX, e.clientY); });
}
function progSegHtml() {
  return `<div class="seg prw-seg" role="tablist" aria-label="${L('Progress view', 'Progress view')}">
    <button type="button" role="tab" data-ptab="week" aria-selected="${progTab === 'week'}">${L('Hafta', 'Week')}</button>
    <button type="button" role="tab" data-ptab="graph" aria-selected="${progTab === 'graph'}">${L('Graph', 'Graph')}</button>
    <button type="button" role="tab" data-ptab="pr" aria-selected="${progTab === 'pr'}">${L('PR Wall', 'PR Wall')}</button></div>`;
}
function vPRWall(used) {
  const str = [];
  let rLong = null, rFast = null;
  const std = [1, 5, 10, 21.1], stdBest = {};
  used.forEach(ex => {
    const T = exType(ex), hasW = T.k === 'wr' || T.k === 'wd';
    if (T.k === 'kt') {
      const rb = runBests(ex.id);
      if (rb.long && (!rLong || rb.long.km > rLong.km)) rLong = { ...rb.long, ex };
      if (rb.fast && (!rFast || runPace(rb.fast) < runPace(rFast))) rFast = { ...rb.fast, ex };
      for (const wk of S.workouts) for (const it of wk.items) if (it.ex === ex.id) for (const s of it.sets) if (s.done && s.km && s.r) {
        for (const d of std) if (Math.abs(s.km - d) <= 0.12) {
          if (!stdBest[d] || s.r < stdBest[d].r) stdBest[d] = { km: s.km, r: s.r, t: wk.start, ex };
        }
      }
      return;
    }
    if (!hasW) return;
    let best = null, eBest = null, sessN = 0;
    for (const wk of S.workouts) {
      let hit = false;
      for (const it of wk.items) if (it.ex === ex.id) for (const s of it.sets) {
        if (!s.done || !(s.w > 0)) continue;
        hit = true;
        if (!best || s.w > best.w || (s.w === best.w && (s.r || 0) > (best.r || 0))) best = { w: s.w, r: s.r || 0, t: wk.start };
        const e = e1rm(s.w, s.r || 0);
        if (!eBest || e > eBest.e) eBest = { e, w: s.w, r: s.r || 0, t: wk.start };
      }
      if (hit) sessN++;
    }
    if (best) str.push({ ex, best, eBest, sessN, comp: isBarEx(ex) ? 1 : 0 });
  });
  str.sort((a, b) => (b.comp - a.comp) || (b.sessN - a.sessN) || (b.eBest.e - a.eBest.e));
  const shown = prShowAll ? str : str.slice(0, 8);
  const stdRows = std.filter(d => stdBest[d]).map(d => ({ lab: d === 21.1 ? 'Half Marathon' : d + ' km', x: stdBest[d] }));
  const hasRun = rLong || rFast || stdRows.length;
  view.innerHTML = `<h1 class="pg-h">Progress</h1>${streakCard()}${progSegHtml()}
    <div class="prw-head"><p class="h" style="margin:0">${L('PR Wall', 'PR Wall')}</p><span class="small mute">${str.length} ${L('strength records', 'strength records')}</span></div>
    ${shown.length ? `<div class="prw-grid">${shown.map(o => `<button class="card prw-card" type="button" data-prex="${o.ex.id}">
      <div class="prw-top">${thumb(o.ex, 'sm')}<span class="sp"><b>${esc(o.ex.name)}</b><small>${fmtDate(o.best.t)}</small></span></div>
      <div class="prw-val"><b>${kg(o.best.w)} kg</b><span>× ${o.best.r}</span></div>
      <p class="prw-e1">${L('Est. 1RM', 'Est. 1RM')}: <b>${kg(o.eBest.e)} kg</b></p></button>`).join('')}</div>
      ${str.length > 8 ? `<button class="btn alt wide" data-a="prAll" type="button" style="margin-top:8px">${prShowAll ? L('Kam dikhao', 'Show less') : L(`Sab dikhao (${str.length})`, `Show all (${str.length})`)}</button>` : ''}`
      : `<div class="card"><p class="small mute" style="margin:0">${L('Weighted exercise log karte hi aapke PRs yahan dikhenge.', 'Your strength PRs will appear here once you log weighted exercises.')}</p></div>`}
    ${hasRun ? `<p class="h" style="margin:22px 0 10px">${L('Running PRs', 'Running PRs')}</p><div class="card prw-run">
      ${rLong ? `<button class="rr prw-rr" type="button" data-prex="${rLong.ex.id}"><span class="rr-ic">${UIC.route}</span><span class="sp"><span class="small mute">${L('Sabse lamba run', 'Longest run')} · ${fmtDate(rLong.t)}</span><span class="rr-v"><b>${kmTxt(rLong.km)}</b><i>·</i><b>${fmtDur(rLong.r)}</b><i>·</i><b class="ok">${paceTxt(runPace(rLong))}</b></span></span></button>` : ''}
      ${rFast ? `<button class="rr prw-rr" type="button" data-prex="${rFast.ex.id}"><span class="rr-ic">${UIC.bolt}</span><span class="sp"><span class="small mute">${L('Sabse tez pace', 'Fastest pace')} · ${fmtDate(rFast.t)}</span><span class="rr-v"><b>${paceTxt(runPace(rFast))}</b><i>·</i><b>${kmTxt(rFast.km)}</b></span></span></button>` : ''}
      ${stdRows.map(r => `<button class="rr prw-rr" type="button" data-prex="${r.x.ex.id}"><span class="rr-ic">${UIC.clock}</span><span class="sp"><span class="small mute">${r.lab} · ${fmtDate(r.x.t)}</span><span class="rr-v"><b>${fmtDur(r.x.r)}</b><i>·</i><b class="ok">${paceTxt(runPace(r.x))}</b></span></span></button>`).join('')}</div>` : ''}`;
  view.onclick = e => {
    const pt = e.target.closest('[data-ptab]'); if (pt) { progTab = pt.dataset.ptab; return render(); }
    const pe = e.target.closest('[data-prex]'); if (pe) { progEx = pe.dataset.prex; progTab = 'graph'; return render(); }
    if (e.target.closest('[data-a=prAll]')) { prShowAll = !prShowAll; return render(); }
  };
}
/* ---------- weekly muscle map (Progress > Week) ----------
   Worked out from the workouts on the phone each time it is shown; nothing of it is saved. The exercise → muscle table and the pictures' names are in muscles.js.
   A done set counts 1 for the main muscle and MW_HELP (0.25, owner's choice of 24 Dec; it was 0.5) for each helping one. A run counts by its time: 10 min = 1 set for calves and quads, 0.25 for hamstrings and glutes; a walk half of that (owner's choice).
   Not counted: warm-up sets, cardio machines, stretches. "Total sets" stays strength only. Week = Monday to Sunday, the phone's time. */
let mwOff = 0, mwAll = false, mwWarm = false;   /* weeks back; whole muscle list open; pictures fetched for offline use */
const MUS_CACHE = new Map();
const RUN_MUS = { main: 'calves', too: 'quads', help: ['hamstrings', 'glutes'] };
const isMain = (r, m) => !!r && (r.main === m || r.too === m), isWalk = e => /\bwalk\b/i.test(e.name) && !/run/i.test(e.name);
function musOf(e) {
  const k = e.id + '|' + e.name + '|' + e.muscle; if (MUS_CACHE.has(k)) return MUS_CACHE.get(k);
  const o = LIB_ORIG.get(e.id); let r;
  if (e.muscle === 'Running') r = exType(e).k === 'kt' ? RUN_MUS : null;
  else if (o) r = MUS.MAP.get(o.imgName || o.name) || null;   /* in our own list: not in the table = no muscle of the map (stretches, shin) */
  else { const t = matchEx(e.name), to = t && t.id !== e.id && t.muscle === e.muscle && LIB_ORIG.get(t.id); r = (to && MUS.MAP.get(to.imgName || to.name)) || MUS.guess(e); }
  MUS_CACHE.set(k, r); return r;
}
const isLift = e => !['Cardio', 'Running'].includes(e.muscle) && !/stretch/i.test(e.name);
const liftSets = it => isLift(exById(it.ex)) ? it.sets.filter(s => s.done && s.tag !== 'w').length : 0;
const runSecs = it => it.sets.reduce((a, s) => a + (s.done && s.km > 0 && s.r > 0 ? +s.r : 0), 0);
/* how many sets an exercise of a workout is worth on the map */
const mwWorth = (it, e, r) => r === RUN_MUS ? runSecs(it) / 600 * (isWalk(e) ? .5 : 1) : liftSets(it);
const monOf = off => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + 7 * off); return d; };
/* everything between two times: workouts, sets, km, records, and per muscle {n, main, ex: exercise id → sets} */
function mwSum(a, b) {
  const ws = S.workouts.filter(w => w.start >= a && w.start < b), mus = {}; let sets = 0;
  for (const w of ws) for (const it of w.items) { sets += liftSets(it);
    const e = exStay(exById(it.ex)), r = musOf(e), n = r ? mwWorth(it, e, r) : 0; if (!n) continue; const run = r === RUN_MUS ? runSecs(it) : 0;
    for (const m of [r.main, r.too, ...r.help]) { if (!m) continue; const x = mus[m] || (mus[m] = { n: 0, main: 0, ex: new Map(), secs: new Map() }), M = isMain(r, m), v = M ? n : n * MW_HELP; x.n += v; if (M) x.main += n; if (run) x.secs.set(e.id, (x.secs.get(e.id) || 0) + run); x.ex.set(e.id, (x.ex.get(e.id) || 0) + v); } }
  for (const m in mus) if (!(mus[m].n = Math.round(mus[m].n * 100) / 100)) delete mus[m];   /* the number shown is the number that picks the colour */
  const km = ws.reduce((x, w) => x + kmOf(w), 0) + S.runs.reduce((x, r) => { const t = new Date(r.date + 'T12:00').getTime(); return x + (t >= a && t < b ? +r.km || 0 : 0); }, 0);
  return { ws, sets, km, mus, prs: ws.flatMap(w => (w.prs || []).map(p => String(p))) };
}
const mwLvl = n => n >= 10 ? 3 : n >= 5 ? 2 : n > 0 ? 1 : 0;
const MW_OP = [0, .4, .7, 1], MW_HELP = .25;
const mwN = n => String(Math.round(n * 100) / 100);
const mwSets = n => `${mwN(n)} ${n === 1 ? 'set' : 'sets'}`;
const mwName = off => off === 0 ? L('Is hafte', 'This week') : off === -1 ? L('Pichhle hafte', 'Last week') : L(`${-off} hafte pehle`, `${-off} weeks ago`);
const mwDates = off => { const a = monOf(off), b = monOf(off + 1); b.setDate(b.getDate() - 1); const f = d => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }); return a.getMonth() === b.getMonth() ? `${a.getDate()} – ${f(b)}` : `${f(a)} – ${f(b)}`; };
const mwFirst = () => { const t = Math.min(...S.workouts.map(w => w.start)); let o = 0; while (o > -520 && monOf(o).getTime() > t) o--; return o; };
/* the one most useful thing to say about the week */
function mwTip(W, off) {
  const n = m => (W.mus[m] || {}).n || 0, main = (...l) => l.reduce((x, m) => x + ((W.mus[m] || {}).main || 0), 0), all = (...l) => l.reduce((x, m) => x + n(m), 0), now = off === 0, left = 6 - (new Date().getDay() + 6) % 7;
  if (!W.ws.length) return now ? L('Is hafte abhi koi workout nahi hua. Pehla workout save hote hi body par rang aane lagega.', 'No workout yet this week. The body starts to fill in as soon as you save the first one.') : L('Us hafte koi workout nahi hua.', 'There was no workout that week.');
  if (!W.sets) return W.mus.calves ? L('Is hafte sirf running / walking hui. Ek strength workout bhi jodo.', 'Only running or walking in this week. Add a strength workout too.') : L('Is hafte koi strength set nahi hua, isliye body khaali hai. Ek strength workout bhi jodo.', 'No strength sets in this week, so the body is empty. Add a strength workout too.');
  const miss = [['Legs', Math.floor(main('quads', 'hamstrings', 'glutes'))], ['Back', main('lats', 'upper_back', 'lower_back')], ['Chest', main('chest')], ['Shoulders', Math.floor(all('shoulders'))], ['Arms', Math.floor(all('biceps', 'triceps'))], ['Core', Math.floor(all('abs', 'obliques'))]].filter(x => !x[1]).map(x => x[0]);
  if (miss.length) { const t = miss.slice(0, 2), hi = t.join(' aur '), en = t.join(' and '), pl = t.length > 1 || /s$/.test(t[0]);
    if (!now) return L(`Is hafte ${hi} nahi ${pl ? 'hue' : 'hua'}.`, `${en} ${pl ? 'were' : 'was'} not trained in this week.`);
    return L(`${hi} abhi baaki ${pl ? 'hain' : 'hai'}. ${left ? `Hafte me ${left} din aur ${left === 1 ? 'bacha hai' : 'bache hain'}.` : 'Aaj hafte ka aakhri din hai.'}`, `${en} ${pl ? 'are' : 'is'} still to do. ${left ? `${left} more ${left === 1 ? 'day' : 'days'} left in the week.` : 'Today is the last day of the week.'}`); }
  const top = Object.keys(W.mus).sort((a, b) => n(b) - n(a))[0]; if (n(top) > 20) return L(`${MUS.NAMES[top]} ke ${mwN(n(top))} sets ho gaye, ye kaafi zyada hai. Baaki muscles ko bhi time do.`, `${MUS.NAMES[top]} already has ${mwN(n(top))} sets, which is a lot. Give the other muscles time too.`);
  const back = n('lats') + n('upper_back'); if (n('chest') >= 6 && back * 2 <= n('chest')) return L(`Chest ke ${mwN(n('chest'))} sets, par back ke sirf ${mwN(back)}. Agla workout back ka rakho.`, `Chest has ${mwN(n('chest'))} sets, but back only ${mwN(back)}. Make the next workout a back day.`);
  if (n('quads') >= 8 && n('hamstrings') * 3 <= n('quads')) return L(`Quads ke ${mwN(n('quads'))} sets, par hamstrings ke sirf ${mwN(n('hamstrings'))}. Leg curl ya Romanian Deadlift jodo.`, `Quads have ${mwN(n('quads'))} sets, but hamstrings only ${mwN(n('hamstrings'))}. Add leg curls or Romanian Deadlifts.`);
  const low = ['chest', 'lats', 'upper_back', 'shoulders', 'quads', 'hamstrings', 'glutes', 'biceps', 'triceps'].sort((a, b) => n(a) - n(b))[0];
  return n(low) < 5 ? L(`Har bada body part train hua. Sabse kam: ${MUS.NAMES[low]} (${mwSets(n(low))}).`, `Every big body part was trained. Least: ${MUS.NAMES[low]} (${mwSets(n(low))}).`) : L('Har bade muscle ko 5 ya zyada sets mile. Aise hi chalte raho.', 'Every big muscle got 5 or more sets. Keep it going.');
}
function vProgWeek() {
  const first = mwFirst(); mwOff = Math.max(first, Math.min(0, mwOff));
  const chev = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const body = v => `<figure class="mw-b" data-view="${v}"><div class="mw-pic"><img src="img/muscles/body-${v}.webp" width="522" height="999" alt="" draggable="false"></div><figcaption>${v === 'front' ? L('Aage', 'Front') : L('Peeche', 'Back')}</figcaption></figure>`;
  view.innerHTML = `<h1 class="pg-h">Progress</h1>${streakCard()}${progSegHtml()}
    <section class="card mw" aria-label="${L('Hafte ka muscle map', 'Weekly muscle map')}">
      <div class="mw-head"><button class="icon-btn" type="button" data-mw="-1" aria-label="${L('Ek hafta peeche', 'One week back')}">${chev('M15 6l-6 6 6 6')}</button><span class="sp" aria-live="polite"><b id="mwT"></b><small id="mwD"></small></span><button class="icon-btn" type="button" data-mw="1" aria-label="${L('Ek hafta aage', 'One week forward')}">${chev('M9 6l6 6-6 6')}</button></div>
      <div class="mw-fig">${body('front')}${body('back')}</div><p class="small mute mw-nopic">${L('Body ki photo internet aane par dikhegi. Sets neeche dekh sakte ho.', 'The body picture shows when you are online again. The sets are listed below.')}</p>
      <div class="mw-leg"><div class="mw-lh"><span>${L('Rang ka matlab: hafte ke sets', 'What the colours mean: sets in the week')}</span><button type="button" data-mwi aria-label="${L('Sets kaise gine jaate hain', 'How sets are counted')}"><i class="pst-i" aria-hidden="true">i</i></button></div>
        <ol>${[['0', L('Nahi hua', 'Not trained')], [L('5 se kam', 'Under 5'), L('Kam', 'Low')], ['5+', L('Theek', 'Good')], ['10+', L('Zyada', 'High')]].map(([n, t], k) => `<li><i class="mw-c${k}" aria-hidden="true"></i><b>${n}</b><small>${t}</small></li>`).join('')}</ol></div>
    </section><div id="mwRest"></div>`;
  const draw = () => {
    const W = mwSum(monOf(mwOff).getTime(), monOf(mwOff + 1).getTime());
    /* a running week is compared with the same part of the week before, a finished one with the whole week */
    const pe = new Date(); pe.setDate(pe.getDate() - 7); const P = mwSum(monOf(mwOff - 1).getTime(), mwOff ? monOf(mwOff).getTime() : pe.getTime()), hasP = mwOff > first;
    $('mwT').textContent = mwName(mwOff); $('mwD').textContent = mwDates(mwOff);
    view.querySelector('[data-mw="-1"]').disabled = mwOff <= first; view.querySelector('[data-mw="1"]').disabled = mwOff >= 0;
    for (const f of view.querySelectorAll('.mw-b')) { const v = f.dataset.view, box = f.querySelector('.mw-pic');
      for (const m of MUS.VIEWS[v]) { const op = MW_OP[mwLvl((W.mus[m] || {}).n || 0)]; let im = box.querySelector(`[data-m="${m}"]`);
        if (!im) { if (!op) continue; im = new Image(522, 999); im.alt = ''; im.draggable = false; im.dataset.m = m; im.onerror = e => e.target.remove(); im.src = MUS.src(m, v); box.append(im); void im.offsetWidth; }
        im.style.opacity = op; } }
    const on = Object.keys(W.mus).sort((a, b) => W.mus[b].n - W.mus[a].n), off = Object.keys(MUS.NAMES).filter(m => !W.mus[m]), max = Math.max(10, ...on.map(m => W.mus[m].n)), shown = mwAll ? on : on.slice(0, 6);
    const d = (a, b) => { if (!hasP) return ''; const x = a - b; return `<em class="${x > 0 ? 'up' : ''}">${x > 0 ? '+' + x : x < 0 ? '−' + -x : L('barabar', 'same')}</em>`; };
    const tile = (v, t, e) => `<div><b>${v}</b><span>${t}</span>${e}</div>`;
    const tr = []; for (let o = Math.max(first, Math.min(-7, mwOff)), k = 0; k < 8 && o <= 0; o++, k++) tr.push([o, mwSum(monOf(o).getTime(), monOf(o + 1).getTime()).sets]);
    const th = Math.max(1, ...tr.map(x => x[1]));
    $('mwRest').innerHTML = `<div class="mw-tip" role="note"><span aria-hidden="true">${UIC.goal}</span><p>${esc(mwTip(W, mwOff))}</p></div>
      ${S.active && !mwOff ? `<p class="small mute mw-note">${L('Jo workout abhi chal raha hai, wo Finish karne par judega.', 'The workout that is running now is added when you finish it.')}</p>` : ''}
      <div class="stat mw-stat">${tile(W.ws.length, 'Workouts', d(W.ws.length, P.ws.length))}${tile(W.sets, L('Total sets', 'Total sets'), d(W.sets, P.sets))}${tile(W.prs.length, L('Naye record', 'New records'), d(W.prs.length, P.prs.length))}</div>
      ${hasP ? `<p class="small mute mw-note">${mwOff ? L('Farak: us se pichhle hafte se', 'Change: from the week before') : L('Farak: pichhle hafte isi din, isi waqt tak se', 'Change: from last week up to this same day and time')}${W.km ? ` · <span class="nw">${kmTxt(W.km)} run / walk</span>` : ''}</p>` : W.km ? `<p class="small mute mw-note">${kmTxt(W.km)} run / walk</p>` : ''}
      ${W.prs.length ? `<div class="card mw-prs"><p class="h">${L('Naye record', 'New records')}</p>${W.prs.slice(0, 5).map(p => { const i = p.indexOf(': '); return `<div class="mw-pr"><span class="rr-ic" aria-hidden="true">${UIC.cup}</span><span class="sp"><b>${esc(i > 0 ? p.slice(0, i) : p)}</b>${i > 0 ? `<small>${esc(p.slice(i + 2))}</small>` : ''}</span></div>`; }).join('')}${W.prs.length > 5 ? `<p class="small mute" style="margin:8px 0 0">${L(`aur ${W.prs.length - 5}, History me dekho`, `and ${W.prs.length - 5} more in History`)}</p>` : ''}</div>` : ''}
      <div class="card mw-list"><p class="h">${L('Kis muscle ke kitne sets', 'Sets per muscle')}</p>
        ${shown.map(m => { const x = W.mus[m].n; return `<button type="button" data-mus="${m}"><span>${MUS.NAMES[m]}</span><i aria-hidden="true"><u class="mw-c${mwLvl(x)}" style="width:${Math.max(4, x / max * 100)}%"></u></i><b>${mwN(x)}</b></button>`; }).join('') || `<p class="small mute" style="margin:0">${L('Abhi koi set nahi.', 'No sets yet.')}</p>`}
        ${on.length > 6 ? `<button class="btn alt wide" type="button" data-mwall>${mwAll ? L('Kam dikhao', 'Show less') : L(`Sab dikhao (${on.length})`, `Show all (${on.length})`)}</button>` : ''}
        ${off.length ? `<p class="mw-sub">${mwOff ? L('Nahi hue', 'Not trained') : L('Abhi baaki', 'Still to do')}</p><div class="mw-chips">${off.map(m => `<button type="button" data-mus="${m}">${MUS.NAMES[m]}</button>`).join('')}</div>` : ''}</div>
      ${tr.length > 1 ? `<div class="card"><p class="h" style="margin:0 0 12px">${L('Har hafte total sets', 'Total sets each week')}</p><div class="mw-tr">${tr.map(([o, v]) => `<button type="button" data-off="${o}" aria-pressed="${o === mwOff}" aria-label="${mwDates(o)}: ${v} sets"><b>${v}</b><i style="height:${Math.max(3, Math.round(v / th * 84))}px"></i><small>${o ? monOf(o).getDate() + '/' + (monOf(o).getMonth() + 1) : L('Abhi', 'Now')}</small></button>`).join('')}</div></div>` : ''}`;
  };
  draw();
  /* no internet and not on the phone yet: a line of text instead of an empty box; tried again when the net is back */
  view.querySelectorAll('.mw-pic>img:not([data-m])').forEach(x => { x.onerror = () => { const c = x.closest('.mw'); if (!c) return; c.classList.add('nopic'); addEventListener('online', () => { if (c.isConnected && c.classList.contains('nopic')) render(); }, { once: true }); }; });
  /* the other pictures too, so the map is complete without internet later (the service worker keeps them) */
  if (!mwWarm && navigator.onLine !== false) { mwWarm = true; setTimeout(() => { for (const v in MUS.VIEWS) for (const m of MUS.VIEWS[v]) fetch(MUS.src(m, v)).catch(() => { mwWarm = false; }); }, 1500); }
  view.onclick = e => {
    const pt = e.target.closest('[data-ptab]'); if (pt) { progTab = pt.dataset.ptab; return render(); }
    const st = e.target.closest('[data-mw]'); if (st) { mwOff += +st.dataset.mw; return draw(); }
    const o = e.target.closest('[data-off]'); if (o) { mwOff = +o.dataset.off; return draw(); }
    if (e.target.closest('[data-mwall]')) { mwAll = !mwAll; return draw(); }
    if (e.target.closest('[data-mwi]')) return mwInfo();
    const r = e.target.closest('[data-mus]'); if (r) return mwSheet(r.dataset.mus);
    const f = e.target.closest('.mw-pic'); if (f) { const b = f.getBoundingClientRect(), m = MUS.hit(f.parentNode.dataset.view, (e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height); if (m) mwSheet(m); }
  };
}
/* one muscle: its sets in the shown week and where they came from, when it was last trained, exercises for it */
function mwSheet(m) {
  const W = mwSum(monOf(mwOff).getTime(), monOf(mwOff + 1).getTime()), P = mwSum(monOf(mwOff - 1).getTime(), monOf(mwOff).getTime()), x = W.mus[m], p = (P.mus[m] || {}).n || 0;
  const mainly = e => isMain(musOf(e), m), cnt = new Map(); let last = 0;
  for (const w of S.workouts) for (const it of w.items) { const e = exStay(exById(it.ex)), r = musOf(e); if (!r || !mwWorth(it, e, r)) continue; if (isMain(r, m)) cnt.set(e.id, (cnt.get(e.id) || 0) + 1); if ((isMain(r, m) || r.help.includes(m)) && w.start > last) last = w.start; }
  const mine = [...cnt].sort((a, b) => b[1] - a[1]).map(([id]) => exById(id)).filter(e => !e.hidden && e.name !== 'Unknown exercise'), done = new Set(x ? x.ex.keys() : []);
  const idea = [...new Set([...mine, ...LIB.filter(e => !e.hidden && mainly(e))])].filter(e => !done.has(e.id) && e.muscle !== 'Running').slice(0, 3);
  const row = (e, r) => `<button type="button" class="mw-ex" data-ex="${esc(e.id)}">${thumb(e, 'sm')}<span class="sp"><b>${esc(e.name)}</b>${r ? `<small>${r}</small>` : ''}</span></button>`;
  modal(`<div class="mw-sheet" data-noi18n><p class="h">${MUS.NAMES[m]}</p>
    <div class="stat two"><div><b>${mwN(x ? x.n : 0)}</b><span>${mwName(mwOff)} (sets)</span></div><div><b>${mwN(p)}</b><span>${mwOff ? L('Us se pichhle hafte', 'Week before') : L('Pichhle poore hafte', 'All of last week')}</span></div></div>
    <p class="small mute mw-last">${last ? L(`Aakhri baar: ${fmtDate(last)}`, `Last trained: ${fmtDate(last)}`) : L('Ye muscle abhi tak train nahi hua.', 'This muscle has not been trained yet.')}</p>
    ${x ? `<p class="mw-sub">${L('Kahan se aaye', 'Where they came from')}</p>${[...x.ex].sort((a, b) => b[1] - a[1]).map(([id, n]) => { const e = exById(id); const t = x.secs.get(id); return row(e, `${mwSets(n)}${t ? ` · ${Math.max(1, Math.round(t / 60))} min` : ''}${mainly(e) ? '' : L(' · madad ki, chauthai gina', ' · helped, counted as a quarter')}`); }).join('')}` : ''}
    ${idea.length ? `<p class="mw-sub">${L(`${MUS.NAMES[m]} ke liye exercises`, `Exercises for ${MUS.NAMES[m]}`)}</p>${idea.map(e => row(e, cnt.has(e.id) ? L('Aap pehle kar chuke ho', 'You have done this before') : esc(e.equip || ''))).join('')}` : ''}
    <button class="btn alt wide" data-a="x" type="button" style="margin-top:14px">${L('Band karo', 'Close')}</button></div>`, (e, close) => {
      const r = e.target.closest('[data-ex]'); if (r) return exInfo(exById(r.dataset.ex)); if (e.target.closest('[data-a=x]')) close(); });
}
function mwInfo() {
  infoSheet({ ic: 'i', t: L('Sets kaise gine jaate hain', 'How sets are counted'), lead: L('Jis muscle ke zyada sets, uska rang utna gehra.', 'The more sets a muscle gets, the deeper its colour.'),
    pts: [L('Main muscle ko har set ka <b>1</b>, madad karne wale muscle ko <b>0.25</b>. Jaise Bench Press: Chest 1, Triceps 0.25.', 'The main muscle gets <b>1</b> per set, a helping muscle <b>0.25</b>. Bench Press, for example: Chest 1, Triceps 0.25.'), L('Running time se ginti hai: <b>10 min = 1 set</b> calves aur quads ko, 0.25 hamstrings aur glutes ko. Walk ka aadha ginta hai.', 'Running counts by time: <b>10 min = 1 set</b> for calves and quads, 0.25 for hamstrings and glutes. A walk counts half of that.'), L('Total sets me sirf strength ke sets hain. Warm-up sets, cardio machines aur stretching nahi gine jaate.', 'Total sets has strength sets only. Warm-up sets, cardio machines and stretching are not counted.'), L('Hafta Monday se Sunday tak hai.', 'A week runs from Monday to Sunday.'), L('Body ke kisi bhi muscle par tap karke uski exercises dekho.', 'Tap any muscle on the body to see its exercises.')] });
}
function vProgress() {
  const used = [...new Set(S.workouts.flatMap(w => w.items.map(it => it.ex)))].map(exById).sort((a, b) => a.name.localeCompare(b.name));
  if (!S.workouts.length) { view.innerHTML = `<div class="empty"><p>Progress yahan dikhega jab aap kuch workouts log kar loge.</p></div>`; return; }
  if (progTab === 'week') return vProgWeek();
  if (progTab === 'pr') return vPRWall(used);
  if (!progEx || !used.find(e => e.id === progEx)) progEx = used[0].id;
  const sess = exSess(progEx);
  if (exType(exById(progEx)).k === 'kt') return vProgressRun(used);
  const b = bests(progEx), bestSet = sess.reduce((a, s) => s.e > a.e ? s : a, sess[0]);
  const PT = exType(exById(progEx)), hasW = PT.k === 'wr' || PT.k === 'wd', top = sess.map(x => ({ x: x.t, y: hasW ? x.mw : x.mr }));
  const unit = hasW ? 'kg' : PT.k === 't' ? PT.u : PT.k === 'd' ? 'm' : 'reps', bestTop = Math.max(...top.map(p => p.y)), lastTop = top.at(-1).y;
  view.innerHTML = `<h1 class="pg-h">Progress</h1>${streakCard()}${progSegHtml()}
    <p class="h">Exercise progress</p>
    <button class="card pg-pick" id="progSel" type="button" aria-haspopup="dialog">${thumb(exById(progEx))}<span class="sp"><b>${esc(exById(progEx).name)}</b><span class="small mute">${esc(MH[exById(progEx).muscle] || exById(progEx).muscle)} · ${L(sess.length + ' baar', sess.length + (sess.length === 1 ? ' time' : ' times'))} · ${L('aakhri', 'last')} ${fmtDate(sess.at(-1).t)}</span></span><span class="pg-chev" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg></span></button>
    <div class="stat pg-stat" style="margin-top:10px"><button type="button" class="pst" data-pst="pr" aria-label="PR: matlab samjho"><i class="pst-i" aria-hidden="true">i</i><b>${kg(b.w)}</b><span>PR (kg)</span></button><button type="button" class="pst" data-pst="rm" aria-label="Est. 1RM: matlab samjho"><i class="pst-i" aria-hidden="true">i</i><b>${kg(b.e)}</b><span>Est. 1RM (kg)</span></button><button type="button" class="pst" data-pst="ss" aria-label="Sessions: matlab samjho"><i class="pst-i" aria-hidden="true">i</i><b>${sess.length}</b><span>Sessions</span></button></div>
    <div class="card" style="margin-top:10px"><p class="h" style="margin:0 0 2px;font-size:15px">${hasW ? 'Har baar ka sabse bhaari weight' : 'Har baar ka best'} (${unit})</p>
      <p class="small mute" style="margin:0 0 6px">Jab bhi ye exercise ki, us din ka sabse zyada ${hasW ? 'weight' : unit}. Abhi: <b style="color:var(--ink)">${kg(lastTop)} ${unit}</b> · Best: <b style="color:var(--ok)">${kg(bestTop)} ${unit}</b></p>
      <div class="fig" id="e1Fig"><svg></svg></div>
    ${hasW ? `<div class="bset"><span class="lt-ic" aria-hidden="true">${UIC.cup}</span><span class="sp"><small>Best set</small><span class="bs-v"><b>${kg(bestSet.best.w || 0)}</b> kg<i>×</i><b>${bestSet.best.r}</b> reps</span></span><em>${fmtDate(bestSet.t)}</em></div>` : ''}</div>`;
  { const isPt = document.body.classList.contains('ptg'); lineChart($('e1Fig'), top, unit, document.documentElement.dataset.theme === 'light' ? (isPt ? '#b47b00' : '#16a34a') : (isPt ? '#f5c451' : '#8ef14a'), true); }
  $('progSel').onclick = () => progPicker(used);
  view.onclick = e => { const pt = e.target.closest('[data-ptab]'); if (pt) { progTab = pt.dataset.ptab; return render(); } };
  view.querySelectorAll('[data-pst]').forEach(x => x.onclick = () => pstInfo(x.dataset.pst, exById(progEx), b, sess));
}

/* Progress for a run: longest distance, fastest pace, sessions; graph = the longest run of each day (km) */
function vProgressRun(used) {
  const ex = exById(progEx), rb = runBests(progEx);
  const sess = runSess(progEx);
  const top = sess.map(x => ({ x: x.t, y: Math.round(x.km * 100) / 100 })), tot = sess.reduce((a, x) => a + x.tot, 0);
  view.innerHTML = `<h1 class="pg-h">Progress</h1>${streakCard()}${progSegHtml()}
    <p class="h">Exercise progress</p>
    <button class="card pg-pick" id="progSel" type="button" aria-haspopup="dialog">${thumb(ex)}<span class="sp"><b>${esc(ex.name)}</b><span class="small mute">Running · ${L(sess.length + ' baar', sess.length + (sess.length === 1 ? ' time' : ' times'))} · ${L('total', 'total')} ${kmTxt(tot)}</span></span><span class="pg-chev" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg></span></button>
    <div class="stat pg-stat" style="margin-top:10px"><button type="button" class="pst" data-pst="pr" aria-label="Longest: matlab samjho"><i class="pst-i" aria-hidden="true">i</i><b>${+rb.km.toFixed(2)}</b><span>${L('Sabse lamba (km)', 'Longest (km)')}</span></button><button type="button" class="pst" data-pst="rm" aria-label="Pace: matlab samjho"><i class="pst-i" aria-hidden="true">i</i><b>${rb.pace ? paceTxt(rb.pace).replace(' /km', '') : '--'}</b><span>${L('Best pace (/km)', 'Best pace (/km)')}</span></button><button type="button" class="pst" data-pst="ss" aria-label="Sessions: matlab samjho"><i class="pst-i" aria-hidden="true">i</i><b>${sess.length}</b><span>Sessions</span></button></div>
    <div class="card" style="margin-top:10px"><p class="h" style="margin:0 0 2px;font-size:15px">${L('Har baar ka sabse lamba run (km)', 'Longest run each time (km)')}</p>
      <p class="small mute" style="margin:0 0 6px">${L('Abhi', 'Latest')}: <b style="color:var(--ink)">${kmTxt(top.at(-1).y)}</b> · Best: <b style="color:var(--ok)">${kmTxt(rb.km)}</b></p>
      <div class="fig" id="e1Fig"><svg></svg></div></div>
    <div class="card run-rec" style="margin-top:10px"><p class="h" style="margin:0 0 8px;font-size:15px">${L('Records', 'Records')}</p>
      ${[[UIC.route, L('Sabse lamba run', 'Longest run'), rb.long], [UIC.bolt, L('Sabse tez pace', 'Fastest pace'), rb.fast]].map(([ic, t, x]) => `<div class="rr"><span class="rr-ic" aria-hidden="true">${ic}</span><span class="sp"><span class="small mute">${t}${x ? ' · ' + fmtDate(new Date(x.t)) : ''}</span>
        <span class="rr-v">${x ? `<b>${kmTxt(x.km)}</b><i>·</i><b>${fmtDur(x.r)}</b><i>·</i><b class="ok">${paceTxt(runPace(x))}</b>` : '–'}</span></span></div>`).join('')}</div>`;
  { const isPt = document.body.classList.contains('ptg'); lineChart($('e1Fig'), top, 'km', document.documentElement.dataset.theme === 'light' ? (isPt ? '#b47b00' : '#16a34a') : (isPt ? '#f5c451' : '#8ef14a'), true); }
  $('progSel').onclick = () => progPicker(used);
  view.onclick = e => { const pt = e.target.closest('[data-ptab]'); if (pt) { progTab = pt.dataset.ptab; return render(); } };
  view.querySelectorAll('[data-pst]').forEach(x => x.onclick = () => runInfo(x.dataset.pst, rb, sess));
}
function runInfo(k, rb, sess) {
  const D = {
    pr: { ic: '📏', t: L('Sabse lamba run', 'Longest run'), lead: L('Is run me ab tak ka sabse lamba distance, ek set me.', 'The longest distance you have done in one set of this run.'), you: [L('Aapka', 'Yours'), runTxt(rb.long)],
      pts: [L('Har round (interval) ek alag set hai, isliye yahan ek set ka distance gina jaata hai.', 'Each round (interval) is its own set, so this counts one set\'s distance.'), L('Isse lamba karoge to workout ke baad 🏆 dikhega.', 'Go longer and you will see 🏆 after the workout.')] },
    rm: { ic: '⏱', t: L('Best pace', 'Best pace'), lead: L('1 km kitne time me: jitna kam, utna tez.', 'Time per 1 km: the lower, the faster.'),
      demo: `<div class="is-formula"><span>5 km</span><i>+</i><span>28:30</span><i>=</i><b>5:42 /km</b></div><p class="is-cap">${L('Time ÷ distance = pace (app khud nikalta hai)', 'Time ÷ distance = pace (the app works it out)')}</p>`, you: [L('Aapka', 'Yours'), runTxt(rb.fast)],
      pts: [L('Sirf km aur time bharo, pace apne aap aata hai.', 'Just fill in km and time; the pace comes by itself.'), L('Easy run dheere hi karo: har run tez nahi hona chahiye.', 'Keep easy runs easy: not every run should be fast.')] },
    ss: { ic: '📅', t: 'Sessions', lead: L('Kitne alag workouts me ye run kiya.', 'How many different workouts had this run.'), you: [L('Ab tak', 'So far'), L(`${sess.length} baar`, `${sess.length} ${sess.length === 1 ? 'time' : 'times'}`)],
      pts: [L('Ek workout me kitne bhi rounds karo, woh <b>1 session</b> gina jaata hai.', 'However many rounds in one workout, it counts as <b>1 session</b>.')] }
  }[k];
  if (D) infoSheet(D);
}

/* ---------- running ---------- */
function parseTime(s) { const p = String(s).trim().split(':').map(Number); if (p.some(x => !isFinite(x))) return null;
  return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p.length === 2 ? p[0] * 60 + p[1] : p[0] * 60; }
const paceOf = r => r.km > 0 ? r.sec / r.km : 0;
const fmtPace = s => s ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')} /km` : '--';
function vRun() {
  const runs = [...S.runs].sort((a, b) => b.date.localeCompare(a.date)), tot = S.runs.reduce((a, r) => a + r.km, 0);
  const wk = weeks(8, S.runs, r => new Date(r.date + 'T12:00').getTime(), r => r.km);
  const longest = S.runs.reduce((a, r) => Math.max(a, r.km), 0), fastest = S.runs.filter(r => r.km >= 1).reduce((a, r) => !a || paceOf(r) < a ? paceOf(r) : a, 0);
  view.innerHTML = `<div class="card"><p class="h" style="margin-top:0">Run add karo</p>
      <div class="row"><div class="sp"><label class="l" for="rD">Date</label><input class="in" id="rD" type="date" value="${today()}"></div>
      <div class="sp"><label class="l" for="rK">Distance (km)</label><input class="in" id="rK" type="number" inputmode="decimal" step="0.01" min="0" placeholder="5"></div></div>
      <div class="row"><div class="sp"><label class="l" for="rT">Time (mm:ss ya h:mm:ss)</label><input class="in" id="rT" inputmode="numeric" placeholder="28:30"></div>
      <div class="sp"><label class="l" for="rN">Note</label><input class="in" id="rN" placeholder="Easy run, tempo…" maxlength="60"></div></div>
      <p class="small mute" id="rP" style="margin:8px 0 0">Pace: --</p>
      <button class="btn wide" data-a="addRun" type="button" style="margin-top:10px">+ Save run</button></div>
    <div class="stat"><div><b>${kg(tot)}</b><span>Total km</span></div><div><b>${kg(longest)}</b><span>Sabse lambi (km)</span></div><div><b>${fmtPace(fastest).replace(' /km', '')}</b><span>Best pace /km</span></div></div>
    <p class="h" style="margin-top:16px">Har hafte km</p><div class="card"><div class="fig" id="kmFig"><svg></svg></div></div>
    <p class="h">Saare runs</p>
    ${runs.map(r => `<div class="list-item"><span class="sp"><b>${kg(r.km)} km</b> · ${fmtDur(r.sec)} · ${fmtPace(paceOf(r))}<br><span class="small mute">${fmtDate(new Date(r.date + 'T12:00'))}${r.note ? ' · ' + esc(r.note) : ''}</span></span>
      <button class="btn red sm" data-a="delRun" data-id="${r.id}" type="button" aria-label="Run delete">✕</button></div>`).join('') || '<p class="mute">Abhi koi run nahi.</p>'}`;
  const upd = () => { const km = num($('rK').value), s = parseTime($('rT').value); $('rP').textContent = 'Pace: ' + (km && s ? fmtPace(s / km) : '--'); };
  $('rK').oninput = upd; $('rT').oninput = upd;
  barChart($('kmFig'), wk.map(x => ({ ...x, t: x.v ? kg(x.v) : '' })), '#8ef14a');
  view.onclick = e => { const b = e.target.closest('[data-a]'); if (!b) return;
    if (b.dataset.a === 'addRun') { const km = num($('rK').value), s = parseTime($('rT').value);
      if (!km || km <= 0) return toast('Distance likho'); if (!s) return toast('Time likho, jaise 28:30');
      S.runs.push({ id: uid(), date: $('rD').value || today(), km, sec: s, note: $('rN').value.trim() }); save(); toast('Run save ho gaya'); render(); }
    if (b.dataset.a === 'delRun') ask('Ye run delete karna hai?', () => { S.runs = S.runs.filter(r => r.id !== b.dataset.id); save(); render(); }, true); };
}

/* ---------- more ---------- */
/* More → Delete kiye hue: saved workouts and history in separate sections; tap for details, swipe left to remove for good */
const trashLeft = t => Math.max(1, Math.ceil((t.at + TRASH_DAYS * 864e5 - Date.now()) / 864e5));
function trashRestore(t) {
  const it = JSON.parse(JSON.stringify(t.item));
  if (t.kind === 'routine') { if (S.routines.some(r => r.id === it.id)) it.id = uid(); S.routines.unshift(it); }
  else { if (S.workouts.some(w => w.id === it.id)) it.id = uid(); S.workouts.push(it); S.workouts.sort((a, b) => a.start - b.start); }
  S.trash = S.trash.filter(x => x !== t); save(); toast(`"${it.name || 'Workout'}" wapas aa gaya ✓`);
}
function vTrash() {
  S.trash = trashLive(S.trash);
  const R = S.trash.filter(t => t.kind === 'routine'), W = S.trash.filter(t => t.kind === 'workout');
  const card = t => { const it = t.item, isW = t.kind === 'workout', d = isW ? new Date(it.start) : null, left = trashLeft(t);
    const info = isW ? `${d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })} · ${fmtDur((it.end - it.start) / 1000)} · ${setsOf(it)} sets` : `${(it.items || []).length} exercises · ${(it.items || []).reduce((a, x) => a + (+x.sets || 0), 0)} sets`;
    const exs = (it.items || []).map(x => exById(x.ex).name).join(' · ');
    return `<div class="swipe tr-sw" data-t="${t.id}"><button class="swipe-del" type="button" tabindex="-1" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>Delete</button>
      <div class="card swipe-card tr-card" data-open="${t.id}" role="button" tabindex="0" aria-label="${esc(it.name || 'Workout')} dekho">
        ${isW ? `<span class="hc-date"><b>${d.getDate()}</b><span>${d.toLocaleDateString('en-IN', { month: 'short' })}</span></span>` : `<span class="tr-ic" aria-hidden="true">📋</span>`}
        <span class="sp tr-main"><b>${esc(it.name || 'Workout')}</b><span class="small mute">${info}</span><span class="tr-ex">${esc(exs) || 'Koi exercise nahi'}</span></span>
        <span class="tr-side"><span class="tr-left ${left <= 3 ? 'warn' : ''}">${left} din</span><button class="tr-res" data-res="${t.id}" type="button" aria-label="${esc(it.name || 'Workout')} wapas lao">↺</button></span></div></div>`; };
  const sec = (title, sub2, list, empty) => `<section class="tr-sec"><div class="tr-h"><h3>${title}</h3><span>${list.length}</span></div><p class="small mute" style="margin:-2px 0 8px">${sub2}</p>${list.length ? list.map(card).join('') : `<div class="tr-empty">${empty}</div>`}</section>`;
  view.innerHTML = `<div class="row" style="align-items:center;margin-bottom:8px"><button class="icon-btn" data-a="back" type="button" aria-label="Wapas"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg></button><p class="h sp" style="margin:0">Delete kiye hue</p></div>
    <div class="tr-info">🗑 Yahan ${TRASH_DAYS} din tak rehte hain, phir apne aap hat jaate hain. Card par tap karke dekho, ↺ se wapas lao, left swipe karke hamesha ke liye hatao.</div>
    ${sec('📋 Saved workouts', 'Workout page se delete kiye hue plans', R, 'Koi saved workout delete nahi hua.')}
    ${sec('📅 History workouts', 'History se delete kiye hue workouts', W, 'History ka koi workout delete nahi hua.')}
    ${S.trash.length ? `<button class="btn red wide" data-a="killAll" type="button" style="margin-top:8px">Sab hamesha ke liye hatao</button>` : ''}`;
  const kill = t => ask(`"${t.item.name || 'Workout'}" hamesha ke liye hatana hai? Ye wapas nahi aayega.`, () => { S.trash = S.trash.filter(x => x !== t); save(); render(); toast('Hamesha ke liye hata diya ✓'); }, true);
  view.querySelectorAll('.tr-sw').forEach(el => swipeable(el, () => { const t = S.trash.find(x => x.id === el.dataset.t); if (t && !document.querySelector('.modal')) kill(t); el.classList.remove('open'); el.querySelector('.swipe-card').style.transform = ''; }));
  view.onclick = e => { const b = e.target.closest('[data-a],[data-res],[data-open]'); if (!b) return;
    if (b.dataset.a === 'back') return history.back();
    if (b.dataset.a === 'killAll') return ask(`Saare ${S.trash.length} hamesha ke liye hata dein? Ye wapas nahi aayenge.`, () => { S.trash = []; save(); render(); toast('Sab hata diya ✓'); }, true);
    if (b.dataset.res) { const t = S.trash.find(x => x.id === b.dataset.res); if (t) { trashRestore(t); render(); } return; }
    if (b.dataset.open) go('more', 't:' + b.dataset.open); };
  view.onkeydown = e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.tr-card')) { e.preventDefault(); go('more', 't:' + e.target.dataset.open); } };
}
/* one deleted item, shown like the Workout / History detail pages, with Wapas lao */
function vTrashItem() {
  const t = (S.trash || []).find(x => x.id === String(sub).slice(2)); if (!t) return go('more', 'trash');
  const it = t.item, isW = t.kind === 'workout', d = isW ? new Date(it.start) : null;
  view.innerHTML = `<button class="back-link" data-a="back" type="button"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>Wapas</button>
    <div class="tr-banner">🗑 Ye ${isW ? 'history workout' : 'saved workout'} delete hua hai · ${trashLeft(t)} din me hamesha ke liye hat jayega</div>
    ${isW ? `<section class="det-hero"><p class="det-date">${d.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} · ${d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</p>
      <h2 class="det-name">${esc(it.name || 'Workout')}</h2><div class="det-stats"><div><b>${fmtDur((it.end - it.start) / 1000)}</b><span>Time</span></div><div><b>${setsOf(it)}</b><span>Sets</span></div><div><b>${bigStat(it)[0]}</b><span>${bigStat(it)[2]} ${bigStat(it)[1]}</span></div></div></section>
      <div class="det-list">${it.items.map(x => { const ex = exById(x.ex); return `<div class="card det-ex"><div class="det-ex-h">${thumb(ex)}<span class="sp"><b class="exn" data-exn="${ex.id}">${esc(ex.name)}</b><br><span class="small mute">${esc(MH[ex.muscle] || ex.muscle)}</span></span></div>
        <div class="det-sets">${x.sets.map((st, j) => `<div class="det-set"><span class="ds-n">${j + 1}</span><b>${fmtSet(ex, st)}</b></div>`).join('')}</div></div>`; }).join('')}</div>`
    : `<div class="rv-head"><h2 class="rv-name">${esc(it.name || 'Bina naam ka workout')}</h2><p class="rc-meta">${it.items.length} exercises · ${it.items.reduce((a, x) => a + (+x.sets || 0), 0)} sets</p></div>
      <ol class="rv-list">${it.items.map((x, k) => { const ex = exById(x.ex); return `<li class="card rv-row"><span class="rv-n">${k + 1}</span>${thumb(ex)}<span class="sp"><b class="exn" data-exn="${ex.id}">${esc(ex.name)}</b><br><span class="small mute">${esc(MH[ex.muscle] || ex.muscle)} · ${esc(ex.equip)}</span></span><b class="rv-sets">${x.sets}<small> sets</small></b></li>`; }).join('')}</ol>`}
    <div style="height:90px" aria-hidden="true"></div>
    <div class="rv-actions rv-dock"><button class="btn wide" data-a="restore" type="button">↺ Wapas lao</button></div>`;
  view.onclick = e => { const b = e.target.closest('[data-a]'); if (!b) return;
    if (b.dataset.a === 'back') return history.back();
    if (b.dataset.a === 'restore') { trashRestore(t); history.back(); } };
}
/* History → Edit: name, date, start time, duration, and the same exercise cards as the running workout */
let hDraft = null, hDraft0 = '';
const pad2 = n => String(n).padStart(2, '0');
const hSig = D => JSON.stringify({ n: D.name, d: D._d, t: D._t, h: String(D._h), m: String(D._m), items: D.items });
function hDirty() { return !!(hDraft && hSig(hDraft) !== hDraft0); }
function hStart(w) {
  const st = new Date(w.start), mins = Math.max(1, Math.round((w.end - w.start) / 60000));
  hDraft = JSON.parse(JSON.stringify(w)); delete hDraft.ui;
  Object.assign(hDraft, { _before: w.start, _d: `${st.getFullYear()}-${pad2(st.getMonth() + 1)}-${pad2(st.getDate())}`, _t: `${pad2(st.getHours())}:${pad2(st.getMinutes())}`, _h: String(Math.floor(mins / 60)), _m: String(mins % 60) });
  hDraft.items.forEach(it => it.sets.forEach(x => { if (x.done == null) x.done = true; }));
  hDraft0 = hSig(hDraft);
}
/* check everything and write it into the History workout; returns false (with a message) if something is wrong */
function hSave(w) {
  const D = hDraft, err = t => { const e = $('heErr'); if (e) { e.textContent = t; e.scrollIntoView({ block: 'center', behavior: 'smooth' }); } else toast(t); return false; };
  const name = String(D.name || '').trim().replace(/\s+/g, ' ').slice(0, 40) || 'Workout';
  const dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(D._d || ''), tm = /^(\d{2}):(\d{2})$/.exec(D._t || '');
  if (!dm) return err('Sahi date chuno.'); if (!tm) return err('Shuru ka sahi time chuno.');
  const start = new Date(+dm[1], +dm[2] - 1, +dm[3], +tm[1], +tm[2]).getTime();
  if (!isFinite(start) || +dm[1] < 2000) return err('Sahi date chuno.');
  if (start > Date.now()) return err('Aane wala time nahi chun sakte.');
  const h = num(D._h), m = num(D._m);
  if (h == null && m == null) return err('Workout kitni der chala, likho.');
  if (h != null && (!Number.isInteger(h) || h < 0 || h > 12)) return err('Ghante 0 se 12 ke beech likho.');
  if (m != null && (!Number.isInteger(m) || m < 0 || m > 59)) return err('Minute 0 se 59 ke beech likho.');
  const dur = (h || 0) * 60 + (m || 0); if (dur < 1) return err('Workout kam se kam 1 minute ka hona chahiye.'); if (dur > 720) return err('Workout 12 ghante se lamba nahi ho sakta.');
  if (!D.items.length) return err(D.id === 'new' ? 'Kam se kam ek exercise jodo (neeche "+ Exercise jodo" dabao).' : 'Kam se kam ek exercise chahiye. Poora hatana ho to Delete use karo.');
  if (openSetsBlock(D, 'Save karne')) return false;
  for (let a = 0; a < D.items.length; a++) { const it = D.items[a], T = exType(exById(it.ex)), hasW = T.k === 'wr' || T.k === 'wd';
    for (let b = 0; b < it.sets.length; b++) { const x = it.sets[b], f = hasW && !okVal(T, 'w', x.w) ? 'w' : T.k === 'kt' && !okVal(T, 'km', x.km) ? 'km' : !okVal(T, 'r', x.r) ? 'r' : null;
      if (f) { const el = view.querySelector(`input[data-f="${f}"][data-i="${a}"][data-s="${b}"]`); if (el) { el.classList.add('bad'); el.scrollIntoView({ block: 'center' }); } toast(`${exById(it.ex).name}, set ${b + 1}: ${limMsg(T, f)}`); return false; } } }
  if (!w) { w = { id: uid() }; S.workouts.push(w); }   /* a workout typed in from History */
  const wasNew = hDraft.id === 'new', was = canon([w.start, w.items]);
  Object.assign(w, { name, start, end: start + dur * 60000, items: normGroups(D.items.map(it => { const o = { ex: it.ex, sets: it.sets.map(x => ({ w: x.w ?? null, r: x.r, ...(x.km != null ? { km: x.km } : {}), ...(x.tag && ['w', 'd', 'f'].includes(x.tag) ? { tag: x.tag } : {}), done: true })) }; if (it.g) o.g = it.g; if (it.wasEx) o.wasEx = it.wasEx; const n = String(it.note || '').trim().slice(0, 300); if (n) o.note = n; return o; })) });
  if (!wasNew && canon([w.start, w.items]) !== was) w.prs = prsOf(w);   /* v159: a corrected weight must not leave its old "PR 400 kg" */
  S.workouts.sort((x, y) => x.start - y.start); const isNew = hDraft.id === 'new'; hDraft = null; save(); toast(isNew ? 'Workout History me jud gaya ✓' : 'Workout update ho gaya ✓'); return true;
}
/* leaving the edit page with changes: save / throw away / keep editing */
function askLeaveH(then, noHist) {
  if (document.querySelector('.modal.leave')) return;
  const w = hDraft && S.workouts.find(x => x.id === hDraft.id);
  const { m: lm } = modal(`<p class="h">Changes save karne hain?</p><p class="small mute" style="margin-top:-4px">Is workout me aapne kuch badla hai.</p>
    <button class="btn wide" data-a="save" type="button" style="margin-top:10px">Haan, save karo</button>
    <button class="btn red wide" data-a="drop" type="button" style="margin-top:8px">Nahi, changes hatao</button>
    <button class="btn alt wide" data-a="stay" type="button" style="margin-top:8px">Edit karte raho</button>`, (e, close) => { const a = e.target.closest('[data-a]'); if (!a) return; close();
      if (a.dataset.a === 'save') { if (w && hSave(w)) setTimeout(then, 80); }
      if (a.dataset.a === 'drop') { hDraft = null; setTimeout(then, 80); toast('Changes hata diye'); } }, noHist);
  lm.classList.add('leave'); if (noHist) lm.classList.add('nohist');
}
/* History → "+ Workout jodo": a workout done earlier, typed in from zero (id 'new' until it is saved) */
function newWorkoutDraft() { const end = Date.now(), start = end - 60 * 60000; return { id: 'new', name: 'Workout', start, end, items: [] }; }
function vHEdit() {
  const id = String(sub).slice(2), isNew = id === 'new', w = isNew ? null : S.workouts.find(x => x.id === id); if (!w && !isNew) return go('history');
  if (!hDraft || hDraft.id !== id) { hStart(w || newWorkoutDraft()); if (isNew) { hDraft._d0 = hDraft0; } }
  const D = hDraft, today = new Date(); CUR = D; CURMODE = 'hedit';
  view.innerHTML = `<div class="row" style="align-items:center;margin-bottom:12px"><button class="icon-btn" data-a="cancel" type="button" aria-label="Wapas"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg></button><p class="h sp" style="margin:0">${isNew ? 'Naya workout likho' : 'Workout edit karo'}</p></div>
    <div class="card he-card"><label class="l" for="heN">Naam</label><input class="in" id="heN" maxlength="40" value="${esc(D.name || '')}" autocomplete="off">
      <div class="he-two"><div><label class="l" for="heD">Date</label><input class="in" id="heD" type="date" min="2000-01-01" max="${today.getFullYear()}-${pad2(today.getMonth() + 1)}-${pad2(today.getDate())}" value="${D._d}"></div>
      <div><label class="l" for="heT_h">Shuru ka time</label>${tp12('id="heT"', D._t, 'Shuru ka time', 1)}</div></div>
      <label class="l">Kitni der chala</label><div class="he-two"><label class="he-dur"><input class="in" id="heH" type="number" inputmode="numeric" min="0" max="12" step="1" value="${esc(D._h)}"><span>ghante</span></label>
      <label class="he-dur"><input class="in" id="heM" type="number" inputmode="numeric" min="0" max="59" step="1" value="${esc(D._m)}"><span>minute</span></label></div>
      <p class="small" id="heErr" role="alert" style="color:var(--bad);margin:8px 2px 0;min-height:1.2em"></p></div>
    ${wkCardsHtml(D)}
    <div class="fab-space dock" aria-hidden="true"></div>${ADD_FAB('addEx', 'over-dock')}
    <div class="rv-actions rv-dock">${isNew ? '' : `<button class="icon-btn danger" data-a="delH" type="button" aria-label="Workout delete karo"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg></button>`}<button class="btn alt" data-a="cancel" type="button">Cancel</button>${isNew ? '<button class="btn wide" data-a="saveH" type="button">Save karo</button>' : `<button class="btn wide upd ${hDirty() ? '' : 'off'}" data-a="saveH" type="button">Update</button>`}</div>`;
  const top = { heN: 'name', heD: '_d', heT: '_t', heH: '_h', heM: '_m' };
  wkBind(D, {
    input: e => { const k = top[e.target.id]; if (k) { D[k] = e.target.value; $('heErr').textContent = ''; } },
    click: a => {
      if (a === 'cancel') return history.back();
      if (a === 'delH') return ask('Ye workout history se delete karna hai?', () => { trashPut('workout', w); S.workouts = S.workouts.filter(x => x !== w); hDraft = null; CUR = null; save(); go('history'); trashToast(); }, true);
      if (a === 'addEx') return pickExercises(ids => { ids.forEach(x => D.items.push({ ex: x, sets: [{ w: null, r: null, done: false }] })); render(); });
      if (a === 'saveH') { if (!isNew && !hDirty()) { hDraft = null; return history.back(); } if (hSave(w)) history.back(); } } });
}
/* More → Workouts share karo: saved workouts listed like the Workout page, tap one to share it */
function vShareList() {
  view.innerHTML = `<div class="row" style="align-items:center;margin-bottom:12px"><button class="icon-btn" data-a="back" type="button" aria-label="Wapas"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg></button><p class="h sp" style="margin:0">Workouts share karo</p></div>
    ${S.routines.length ? `${S.routines.length > 1 ? rSearchBox() : ''}<p class="small mute" style="margin:-4px 0 10px">Jo workout share karna hai us par tap karo.</p><div id="rcList">${rListHtml(r => rCard(r, { start: false, swipe: false }))}</div>` : '<div class="empty-r">Abhi koi saved workout nahi hai. Workout page par "Plan banao" se banao.</div>'}`;
  hookRSearch(r => rCard(r, { start: false, swipe: false }));
  view.onclick = e => { const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a, r = S.routines.find(x => x.id === b.dataset.id);
    if (a === 'back') return history.back();
    if (a === 'moreR') { expanded.has(b.dataset.id) ? expanded.delete(b.dataset.id) : expanded.add(b.dataset.id); return render(); }
    if (a === 'viewR' || a === 'shareR') shareRoutine(r); };
  view.onkeydown = e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.rcard')) { e.preventDefault(); shareRoutine(S.routines.find(x => x.id === e.target.dataset.id)); } };
}
const SOCIAL = [
  { k: 'yt', name: 'YouTube', handle: '@The_Abhinav_Arc', url: 'https://www.youtube.com/@The_Abhinav_Arc', ic: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="4" fill="currentColor"/><path d="M10 9l5 3-5 3z" fill="#fff"/></svg>' },
  { k: 'ig', name: 'Instagram', handle: '@the_abhinav_arc', url: 'https://www.instagram.com/the_abhinav_arc', ic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1.2" fill="currentColor" stroke="none"/></svg>' },
  { k: 'fb', name: 'Facebook', handle: 'Abhinav Vyas', url: 'https://www.facebook.com/profile.php?id=61595576904714', ic: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="currentColor"/><path d="M13.2 19v-6h2l.3-2.4h-2.3V9.2c0-.7.2-1.1 1.2-1.1h1.2V6a16 16 0 0 0-1.8-.1c-1.8 0-3 1.1-3 3.1v1.6H8.8V13h2v6z" fill="#fff"/></svg>' }];
function socialCard() {
  return `<div class="card soc-card"><p class="h" style="margin-top:0">Mujhe follow karo</p>
    <div class="soc-list">${SOCIAL.map(x => `<a class="soc soc-${x.k}" href="${x.url}" target="_blank" rel="noopener noreferrer"><span class="soc-ic">${x.ic}</span><span class="sp"><b>${x.name}</b><span class="small mute">${esc(x.handle)}</span></span><span class="soc-go" aria-hidden="true">↗</span></a>`).join('')}</div>
    <p class="credit">Made by <b>Abhinav Vyas</b></p></div>`;
}
function langCard() {
  const b = (l, t) => `<button type="button" role="radio" aria-checked="${LANG === l}" data-a="lang" data-l="${l}">${t}</button>`;
  return `<div class="card lang-card" data-noi18n><p class="h" style="margin-top:0">${L('Bhasha (Language)', 'Language')}</p><div class="gpick lang-pick" role="radiogroup" aria-label="${L('Bhasha', 'Language')}">${b('en', 'English')}${b('hi', 'Hinglish')}</div></div>`;
}
function themeCard() {
  const th = window.THEME_PREF === 'light' || window.THEME_PREF === 'dark' ? window.THEME_PREF : 'system';
  const b = (v, t) => `<button type="button" role="radio" aria-checked="${th === v}" data-a="theme" data-th="${v}">${t}</button>`;
  return `<div class="card theme-card"><p class="h" style="margin-top:0">${L('Theme', 'Theme')}</p><div class="gpick lang-pick theme-pick" role="radiogroup" aria-label="Theme">${b('system', UIC.auto + 'System')}${b('dark', UIC.moon + 'Dark')}${b('light', UIC.sun + 'Light')}</div></div>`;
}
function installCard() {
  const inApp = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (inApp) return `<div class="card"><p class="h" style="margin-top:0">Phone par app ki tarah</p><p class="small" style="margin:0;color:var(--ok)">✓ App aapke phone par install hai. Isse home screen ke icon se kholo.</p></div>`;
  const step = (n, t) => `<li><span class="ins-n">${n}</span><span>${t}</span></li>`;
  return `<div class="card ins-card"><p class="h" style="margin-top:0">Phone par app ki tarah install karo</p>
    <p class="small mute" style="margin:0 0 10px">Install karne ke baad Arc Log home screen par ek app ki tarah khulegi, poori screen me, aur bina internet ke bhi chalegi.</p>
    ${window.__instP ? '<button class="btn wide" data-a="instNow" type="button" style="margin-bottom:12px">⬇ Abhi install karo</button>' : ''}
    <div class="ins-tabs" role="tablist"><button type="button" role="tab" data-os="and" class="${ios ? '' : 'on'}" aria-selected="${!ios}">Android</button><button type="button" role="tab" data-os="ios" class="${ios ? 'on' : ''}" aria-selected="${ios}">iPhone</button></div>
    <ol class="ins-steps" data-for="and" ${ios ? 'hidden' : ''}>
      ${step(1, L('Ye link <b>Google Chrome</b> me kholo (Instagram ya WhatsApp ke andar wale browser me install nahi hota; wahan ⋮ dabake "Open in Chrome" chuno).', 'Open this link in <b>Google Chrome</b> (it can\'t be installed from the browser inside Instagram or WhatsApp; there, tap ⋮ and choose "Open in Chrome").'))}
      ${step(2, L('Upar right corner me <b>⋮</b> (teen dots) dabao.', 'Tap <b>⋮</b> (three dots) in the top right corner.'))}
      ${step(3, L('<b>"Install app"</b> ya <b>"Add to Home screen"</b> dabao.', 'Tap <b>"Install app"</b> or <b>"Add to Home screen"</b>.'))}
      ${step(4, L('Agar "Add to Home screen" aaye to <b>"Install"</b> chuno (shortcut nahi).', 'If you see "Add to Home screen", choose <b>"Install"</b> (not shortcut).'))}
      ${step(5, L('Popup me phir se <b>"Install"</b> dabao.', 'In the popup, tap <b>"Install"</b> again.'))}
      ${step(6, L('Home screen par <b>Arc Log</b> ka icon aa jayega. Ab app wahi se kholo.', 'The <b>Arc Log</b> icon will appear on your home screen. Open the app from there.'))}</ol>
    <ol class="ins-steps" data-for="ios" ${ios ? '' : 'hidden'}>
      ${step(1, L('Ye link <b>Safari</b> me kholo (Instagram ya WhatsApp ke andar se nahi; wahan ••• dabake "Open in Safari" chuno).', 'Open this link in <b>Safari</b> (not inside Instagram or WhatsApp; there, tap ••• and choose "Open in Safari").'))}
      ${step(2, L('Neeche beech me <b>Share</b> button dabao (dabba jisme upar teer bana hai). iPad par ye upar right me hota hai.', 'Tap the <b>Share</b> button at the bottom centre (the box with an arrow pointing up). On iPad it\'s at the top right.'))}
      ${step(3, L('List ko thoda upar scroll karo aur <b>"Add to Home Screen"</b> dabao. Na dikhe to neeche "Edit Actions" se jod lo.', 'Scroll the list up a little and tap <b>"Add to Home Screen"</b>. If you don\'t see it, add it from "Edit Actions" at the bottom.'))}
      ${step(4, L('"Open as Web App" on rehne do aur upar right me <b>"Add"</b> dabao.', 'Keep "Open as Web App" on and tap <b>"Add"</b> at the top right.'))}
      ${step(5, L('Home screen par <b>Arc Log</b> ka icon aa jayega. Ab app wahi se kholo.', 'The <b>Arc Log</b> icon will appear on your home screen. Open the app from there.'))}</ol>
    <p class="small mute" style="margin:8px 0 0">Data aapke account me online save rehta hai, isliye app me wahi email se login karo jisse abhi kiya hai.</p></div>`;
}
addEventListener('beforeinstallprompt', e => { e.preventDefault(); window.__instP = e; if (typeof tab !== 'undefined' && tab === 'more' && !sub) render(); });
addEventListener('appinstalled', () => { window.__instP = null; if (tab === 'more') render(); });
function vMore() {
  const isProf = sub === 'profile', P = S.profile;
  view.innerHTML = isProf ? `<div class="row" style="align-items:center;margin-bottom:12px"><button class="icon-btn" data-a="back" type="button" aria-label="Wapas"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg></button><p class="h sp" style="margin:0">Profile</p></div>
    <section class="prof-hero"><span class="ph-av">${esc(P ? initials(P.name) : '🙂')}</span><div class="sp"><b>${esc(P ? P.name : 'Naam nahi diya')}${isPT() ? ' <span class="pt-gold-chip">PT</span>' : ''}</b>
      <span class="small mute">${P ? [P.age ? P.age + ' years' : '', P.gender ? gLab(P.gender) : ''].filter(Boolean).join(' · ') || '' : 'Profile adhoori hai'}</span>${P && P.phone ? `<span class="small mute">📞 ${esc(fmtPhone(P.phone))}</span>` : P ? '<span class="small" style="color:var(--yel)">Mobile number nahi diya</span>' : ''}<span class="small mute ph-mail">${esc(USER ? USER.email : '')}</span></div>
      ${RO() ? '' : `<button class="btn alt sm" data-a="pfEdit" type="button">${P ? 'Edit' : 'Bharo'}</button>`}</section>
    ${planCard()}
    <div class="card"><p class="h" style="margin-top:0">Account</p><p class="small" style="margin:0 0 4px;word-break:break-all">${esc(USER ? USER.email : '')}</p>
      <p class="small mute" style="margin:0 0 10px" id="syncState">${window.cloudStatus ? window.cloudStatus() : ''}</p>
      <button class="btn alt wide" data-a="logout" type="button">Logout</button></div>
    <div class="card"><p class="h" style="margin-top:0">Backup</p><p class="small mute" style="margin:0 0 10px">Data aapke account me online save hota hai. Chaho to ek file bhi download kar lo.</p>
      <div class="row"><button class="btn alt sp" data-a="exp" type="button">${UIC.down} Backup</button>${RO() ? '' : '<label class="btn alt sp" style="text-align:center">' + UIC.up + ' Restore<input type="file" id="imp" accept="application/json,.json" hidden></label>'}</div></div>
    <div class="card"><p class="small mute" style="margin:0 0 6px">App version: ${(document.querySelector('script[src^="app.js"]') || { src: '' }).src.split('v=')[1] || '?'}</p><p class="small mute" style="margin:0 0 10px">${S.workouts.length} workouts · ${S.routines.length} routines · ${S.custom.length} apni exercises</p></div>
    ${socialCard()}
    ${RO() ? '' : '<div class="card acc-del"><p class="h" style="margin-top:0">Saara data mitao</p><p class="small mute" style="margin:0 0 10px">Workouts, history aur apni exercises mit jayengi. Account aur login rahega.</p><button class="btn red wide" data-a="reset" type="button">Saara data mitao</button></div>'}
    <div class="card acc-del"><p class="h" style="margin-top:0">Account delete karo</p><p class="small mute" style="margin:0 0 10px">Aapka account aur saara online data hamesha ke liye mit jayega.</p>
      <button class="btn red wide" data-a="delAcc" type="button">Account delete karo</button></div>` : `<h1 class="pg-h">More</h1>${langCard()}${themeCard()}${RO() ? `<div class="card plan-over-card"><p class="h" style="margin-top:0">⌛ Plan khatam ho gaya</p><p class="small mute" style="margin:0 0 10px">History aur progress dekh sakte ho. Naya workout log karne ke liye plan renew karwao.</p>${waBtn('renew')}</div>` : `<div class="card"><p class="h" style="margin-top:0">Rest timer</p>
      <label class="tgl"><span class="sp"><b>Rest timer chalu</b><br><span class="small mute">${S.settings.restOn === false ? 'Band hai: set ✓ karne par timer nahi chalega' : 'Set ✓ karne par timer chalega'}</span></span>
        <input type="checkbox" id="restOn" role="switch" ${S.settings.restOn === false ? '' : 'checked'}><span class="sw" aria-hidden="true"></span></label>
      <div class="row" style="margin-top:10px;${S.settings.restOn === false ? 'opacity:.4;pointer-events:none' : ''}">${[60, 90, 120, 150, 180].map(s => `<button class="btn ${S.settings.rest === s ? '' : 'alt'} sm" data-rest="${s}" type="button">${fmtDur(s)}</button>`).join('')}</div>
      <p class="small mute" style="margin:8px 0 0">Har set ✓ karne par itna rest timer chalega.</p></div>
    <div class="card more-tour"><p class="h" style="margin-top:0">${L('App ka tour', 'App tour')}</p><p class="small mute" style="margin:0 0 10px">${L('Har screen aur uske kaam ki cheezein ek-ek karke dekho.', 'See every screen and its main features, one by one.')}</p>
      <button class="btn alt wide" data-a="tour" type="button">${L('▶ Tour dekho', '▶ Watch the tour')}</button>${isPT() ? `<button class="btn alt wide" data-a="ptTourM" type="button" style="margin-top:8px">${L('▶ PT tour dekho', '▶ Watch the PT tour')}</button>` : ''}</div>
    <div class="card"><p class="h" style="margin-top:0">Workouts share karo</p><p class="small mute" style="margin:0 0 10px">Workout chal raha ho tab bhi apne saved workouts yahan se share kar sakte ho.</p>
      <button class="btn alt wide" data-a="shareList" type="button">Workouts share karo</button></div>`}
    ${ACC && ACC.adminLink ? `<div class="card"><p class="h" style="margin-top:0">🛠 Admin app</p><p class="small mute" style="margin:0 0 10px">Clients approve karna, plan dena aur exercises badalna. Ise alag app ki tarah install bhi kar sakte ho.</p>
      <a class="btn alt wide" href="https://designer-annapurna.github.io/arc-log-test/admin/" target="_blank" rel="noopener" style="display:block;text-align:center;text-decoration:none">Admin app kholo</a></div>` : ''}
    ${socialCard()}
    ${RO() ? '' : `<div class="card"><p class="h" style="margin-top:0">Delete kiye hue</p><p class="small mute" style="margin:0 0 10px">Delete kiye saved workouts aur history ke workouts ${TRASH_DAYS} din tak yahan rehte hain. Chaho to wapas la sakte ho.</p>
      <button class="btn alt wide" data-a="trash" type="button">Delete kiye hue dekho${(S.trash || []).length ? ` (${S.trash.length})` : ''}</button></div>`}
    <div class="card"><p class="h" style="margin-top:0">${L('Privacy', 'Privacy')}</p><p class="small mute" style="margin:0 0 10px">${L('Aapka data kaun dekh sakta hai, kya save hota hai aur use kaise mitayein.', 'Who can see your data, what is saved and how to delete it.')}</p>
      <button class="btn alt wide" data-a="privacy" type="button">🔒 ${L('Privacy note padho', 'Read the privacy note')}</button></div>
    ${installCard()}
    <div class="card"><p class="h" style="margin-top:0">About</p><p class="small mute mw-credit" data-noi18n>Muscle map: BodyParts3D, © The Database Center for Life Science, licensed under <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC Attribution 4.0 International</a>. Changed: fitted to another body, simplified and partly redrawn.</p></div>
    <div class="card more-acc"><p class="h" style="margin-top:0">Account</p><p class="small mute" style="margin:0 0 10px;word-break:break-all">${esc(USER ? USER.email : '')}</p>
      <button class="btn alt wide" data-a="logout" type="button">Logout</button></div>`;   /* v107: Logout is the last thing on More (owner) */
  view.onclick = e => { const b = e.target.closest('[data-rest],[data-a],[data-os]'); if (!b) return;
    if (b.dataset.a === 'privacy') return go('more', 'privacy');
    if (b.dataset.a === 'lang') { if (b.dataset.l !== LANG) window.setLang(b.dataset.l); return; }
    if (b.dataset.a === 'theme') { const v = b.dataset.th; if (window.setTheme) window.setTheme(v); view.querySelectorAll('[data-a=theme]').forEach(x => x.setAttribute('aria-checked', x.dataset.th === v)); return; }
    if (b.dataset.a === 'shareList') return go('more', 'share');
    if (b.dataset.a === 'tour') return tourStart();
    if (b.dataset.a === 'ptTourM') { go('pt'); return setTimeout(() => tourStart('pt'), 60); }
    if (b.dataset.a === 'trash') return go('more', 'trash');
    if (b.dataset.a === 'back') return history.back();
    if (b.dataset.a === 'pfEdit') return profileSheet(false);
    if (b.dataset.a === 'instNow') { const p = window.__instP; if (!p) return; window.__instP = null; p.prompt(); p.userChoice.then(c => { if (c && c.outcome === 'accepted') toast('App install ho gayi ✓'); render(); }).catch(() => { }); return; }
    if (b.dataset.os) { view.querySelectorAll('[data-os]').forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-selected', on); });
      view.querySelectorAll('.ins-steps').forEach(x => x.hidden = x.dataset.for !== b.dataset.os); return; }
    if (b.dataset.rest) { S.settings.rest = +b.dataset.rest; save(); render(); }
    if (b.dataset.a === 'exp') { const blob = new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' }), a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = `arc-log-backup-${today()}.json`; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 3000); }
    if (b.dataset.a === 'logout') {   /* v107: logout also clears this phone's copy (cloud.js), so say what that means */
      let drafts = false; try { drafts = Object.keys(localStorage).some(k => k.startsWith('arclog_ptd_' + USER.uid)); } catch (e) { }
      const msg = window.cloudUnsaved && window.cloudUnsaved() ? 'Logout karna hai? Kuch badlav abhi account me nahi gaye. Pehle internet on karke thoda ruko, warna wo badlav kho sakte hain.'
        : drafts ? 'Logout karna hai? Data account me safe hai, par adhoore PT form drafts is phone se hat jayenge.'
        : 'Logout karna hai? Data account me safe hai. Is phone se aapki copy hata di jayegi.';
      ask(msg, () => window.cloudLogout && window.cloudLogout(), !!(window.cloudUnsaved && window.cloudUnsaved())); }
    if (b.dataset.a === 'delAcc') window.cloudDelete && window.cloudDelete();
    if (b.dataset.a === 'reset') ask('Saari history aur saved workouts hamesha ke liye mit jayenge. Pakka?', () => { S = fresh(); save(); render(); toast('Data mita diya'); }, true); };
  if ($('restOn')) $('restOn').onchange = e => { S.settings.restOn = e.target.checked; if (!e.target.checked) stopRest(); save(); render(); };
  if ($('imp')) $('imp').onchange = async e => { const f = e.target.files[0]; if (!f) return;
    if (f.size > 20 * 1024 * 1024) { e.target.value = ''; return toast('File bahut badi hai, ye backup nahi lagta'); }
    try { const d = JSON.parse(await f.text()); if (!d || !Array.isArray(d.workouts) || !Array.isArray(d.routines) || !safeIds(d)) throw 0;
      d.workouts = d.workouts.filter(w => w && typeof w === 'object' && isFinite(w.start) && Array.isArray(w.items));
      d.routines = d.routines.filter(r => r && typeof r === 'object' && Array.isArray(r.items)); d.routines.forEach(r => normGroups(r.items));
      if (d.custom && !Array.isArray(d.custom)) d.custom = []; e.target.value = '';
      ask(`Backup me ${d.workouts.length} workouts aur ${(d.runs || []).length} runs hain. Jo app me nahi hai sirf wahi judega, abhi ka data waisa hi rahega. Restore karein?`, () => {
        const n = restoreAdd(d); save(); render(); toast(n ? `Backup restore ho gaya: ${n} cheezein judi` : 'Backup ka saara data app me pehle se hai', 'ok'); }); }
    catch (x) { toast('Ye sahi backup file nahi hai'); } };
}

/* v159: a backup only adds what the app does not have: nothing of now is replaced or removed (before, all newer workouts were gone). Returns how many were added */
function restoreAdd(d) {
  const mine = x => { const { id, ...o } = x; return canon(o); };
  const num32 = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (Math.imul(h, 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };
  for (const k of ['workouts', 'runs', 'routines']) (Array.isArray(d[k]) ? d[k] : []).forEach(x => { if (x && typeof x === 'object' && x.id == null) x.id = 'b' + num32(canon(x)); });   /* no id in the file: always the same one for the same item */
  const first = !S.workouts.length && !S.runs.length; d = normalize(d); let n = 0;
  const add = (k, kind) => { const ids = new Set(S[k].map(x => String(x.id))), same = new Set(S[k].map(mine));
    for (const x of d[k]) { if (ids.has(String(x.id)) || same.has(mine(x))) continue; ids.add(String(x.id)); S[k].push(x); n++; if (kind) S.trash = (S.trash || []).filter(t => !(t.kind === kind && String(t.item.id) === String(x.id))); } };
  add('custom'); add('workouts', 'workout'); add('runs'); add('routines', 'routine');
  S.workouts.sort((a, b) => a.start - b.start);
  if (first) S.settings = { ...S.settings, ...d.settings };
  if (!S.profile && d.profile) S.profile = d.profile;
  if (!S.active && d.active && !S.workouts.some(w => String(w.id) === String(d.active.id))) { S.active = d.active; n++; }
  return n;
}
/* v159: a wrong date on the phone puts workouts on the wrong day: compare with the web server's clock once per start and say so */
async function clockCheck() {
  if (!navigator.onLine || !S || LOCKED() || document.querySelector('.modal') || TOUR) return; let off = 0;
  try { const t0 = Date.now(), r = await fetch('./manifest.webmanifest?x=' + t0, { method: 'HEAD', cache: 'no-store' }), t = Date.parse(r.headers.get('date') || ''); if (!isFinite(t) || Date.now() - t0 > 20000) return; off = Date.now() - t; } catch (e) { return; }
  if (Math.abs(off) < 36e5 || document.querySelector('.modal') || TOUR) return;
  modal(`<p class="h">${L('Phone ki date ya time galat hai', 'The date or time on your phone is wrong')}</p><p class="small mute" style="margin:-4px 0 14px">${L('Isse workout galat din par save hoga. Phone ki Settings me "Automatic date and time" on karo.', 'Workouts will be saved on the wrong day. Turn on "Automatic date and time" in your phone settings.')}</p><button class="btn wide" data-a="ok" type="button">${L('Theek hai', 'OK')}</button>`, (e, close) => { if (e.target.closest('[data-a=ok]')) close(); });
}
setTimeout(clockCheck, 6000);

/* ---------- start ---------- */
let verDismissed = false;
function showVerBar() {
  if ($('verBar') || verDismissed) return;
  const b = document.createElement('div'); b.id = 'verBar'; b.className = 'ver-bar'; b.setAttribute('role', 'status');
  b.innerHTML = `<span class="sp"><b>${L('Naya update aaya hai', 'New update is ready')}</b><span>${L('Aapka data safe rahega.', 'Your data stays safe.')}</span></span><button class="btn sm" type="button">${L('Update karo', 'Update')}</button>`;
  const btn = b.querySelector('button');
  btn.onclick = async () => {
    btn.disabled = true; btn.textContent = L('Updating…', 'Updating…');
    try { if (window.caches) { const ks = await caches.keys(); await Promise.all(ks.map(k => caches.delete(k))); } } catch (e) { }
    try { if (navigator.serviceWorker) { const r = await navigator.serviceWorker.getRegistration(); if (r) { if (r.waiting) r.waiting.postMessage && r.waiting.postMessage('SKIP_WAITING'); await r.update().catch(() => { }); } } } catch (e) { }
    const nu = new URL(location.href); nu.searchParams.set('_u', Date.now());
    location.replace(nu.toString());
  };
  let sx = 0, sy = 0, dx = 0, dy = 0, drag = false;
  b.addEventListener('pointerdown', e => {
    if (e.target.closest('button')) return;
    drag = true; sx = e.clientX; sy = e.clientY; dx = 0; dy = 0;
    b.style.transition = 'none';
    b.setPointerCapture && b.setPointerCapture(e.pointerId);
  });
  b.addEventListener('pointermove', e => {
    if (!drag) return;
    dx = e.clientX - sx; dy = e.clientY - sy;
    const ty = Math.min(0, dy);
    const fade = Math.max(0.2, 1 - Math.max(Math.abs(dx) / 140, Math.abs(ty) / 70));
    b.style.transform = `translate(${dx}px,${ty}px)`;
    b.style.opacity = String(fade);
  });
  const endSw = () => {
    if (!drag) return;
    drag = false;
    b.style.transition = 'transform .22s ease, opacity .22s ease';
    if (Math.abs(dx) > 65 || dy < -32) {
      verDismissed = true;
      const tx = Math.abs(dx) > 65 ? (dx > 0 ? 120 : -120) + '%' : '0';
      const ty = dy < -32 ? '-120%' : '0';
      b.style.transform = `translate(${tx},${ty})`;
      b.style.opacity = '0';
      setTimeout(() => b.remove(), 220);
    } else {
      b.style.transform = '';
      b.style.opacity = '';
    }
  };
  b.addEventListener('pointerup', endSw);
  b.addEventListener('pointercancel', endSw);
  document.body.appendChild(b);
}
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').then(reg => {
  reg.update().catch(() => { });
  if (reg.waiting && navigator.serviceWorker.controller) setTimeout(() => verCheck(true), 800);
  reg.addEventListener('updatefound', () => {
    const nw = reg.installing;
    if (nw) nw.addEventListener('statechange', () => { if (nw.state === 'installed' && navigator.serviceWorker.controller) verCheck(true); });
  });
}).catch(() => { });
/* an app left open for hours keeps its old code: when it comes back to the screen, look for a newer version and offer it */
const APP_V = +((document.querySelector('script[src^="app.js"]') || { src: '' }).src.split('v=')[1] || 0);
let verT = 0;
async function verCheck(force = false) {
  if (!APP_V || verDismissed || (!force && Date.now() - verT < 20000) || $('verBar')) return; verT = Date.now();
  try { const t = await (await fetch('index.html?x=' + Date.now(), { cache: 'reload' })).text(), v = +((t.match(/app\.js\?v=(\d+)/) || [])[1] || 0);
    if (v > APP_V) showVerBar(); } catch (e) { }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') verCheck(); });
addEventListener('focus', verCheck);
addEventListener('online', verCheck);
setInterval(verCheck, 15 * 60000); setTimeout(verCheck, 3000);
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { });
/* v134: clean update query param & dismiss theme-matched splash screen */
try { const cu = new URL(location.href); if (cu.searchParams.has('_u')) { cu.searchParams.delete('_u'); history.replaceState(history.state, '', cu.pathname + cu.search + cu.hash); } } catch (e) { }
/* the app opens through the plate's hole. Opened from closed: the whole opening plays (SPLASH_MS + 0.38 s zoom, about 1.2 s) while the app loads behind it; a tap skips it. After a reload or an update, or with reduced motion, it goes as soon as the app is ready */
const SPLASH_MS = 850; let splashReady = false;
const hideSplash = force => { const sp = $('appSplash'); if (!sp || sp.classList.contains('out')) return; splashReady = true;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (force !== true && !still && !sp.dataset.skip && !sp.classList.contains('quick')) { let t = SPLASH_MS; try { t = sp.querySelector('.sp-face').getAnimations()[0].currentTime || 0; } catch (e) { }
    if (t < SPLASH_MS) { setTimeout(() => hideSplash(true), SPLASH_MS - t); return; } }
  try { sp.querySelectorAll('.sp-face,.sp-disc').forEach(x => x.getAnimations().forEach(a => a.finish())); } catch (e) { }   /* skipped half way: the plate is there at once */
  sp.classList.add('out', still ? 'fade' : 'zoom'); setTimeout(() => sp.remove(), still ? 320 : 400); };
if ($('appSplash')) $('appSplash').addEventListener('click', () => { if (splashReady) hideSplash(true); });
setTimeout(hideSplash, 2500);
/* fast start: show the last account's data from this phone while the cloud connects */
(() => { let last = null; try { last = JSON.parse(localStorage.getItem('arclog_last')); } catch (e) { }
  const d = last && App.local(last.uid);
  if (last) { ACC = accCached(last.uid); if (ACC && ACC.admin) ACC = null; }   /* an old saved 'admin' copy is checked again with the server */
  if (last && d && !LOCKED()) { USER = last; S = normalize(d); dropHalfEdit(false); accLast = accMode(); showApp(true); render(); setTimeout(pickResume, 400); setTimeout(profileCheck, 1200); }
  else if (last && ACC) { USER = last; accLast = accMode(); showApp(true); } else { ACC = null; showApp(false); }
  setTimeout(hideSplash, 180); })();
addEventListener('cloud-ready', () => setTimeout(openShared, 500));
/* sticky parts sit right under the top bar */
(() => { const top = document.querySelector('.top'); if (!top) return; const tabs = $('tabs'), set = () => { document.documentElement.style.setProperty('--toph', top.offsetHeight + 'px'); if (tabs && tabs.offsetHeight) document.documentElement.style.setProperty('--tabh', tabs.offsetHeight + 'px'); }; set(); try { const ro = new ResizeObserver(set); ro.observe(top); tabs && ro.observe(tabs); } catch (e) { addEventListener('resize', set); } })();
setTimeout(() => { if (!window.cloudSave && !S) { const l = $('aLoading'); if (l) l.textContent = 'Login ke liye internet chahiye. Net on karke page dobara kholo.'; } }, 12000);
}
