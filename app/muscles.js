/* Arc Log: which muscles an exercise trains, for the weekly muscle map on Progress.
   One line = main muscle | helping muscles | exercises. A set counts 1 for the main muscle and 0.25 for each helping one (MW_HELP in app.js).
   Names are the ones the library starts with in app.js (before any renaming there), so a later rename does not break the link.
   A new exercise that is missing here still counts: MUS.of() then goes by its name and its body part.
   Pictures: img/muscles/<muscle>-<front|back>.webp on body-<front|back>.webp, all 522 x 999.
   Muscle map: BodyParts3D, (c) The Database Center for Life Science, CC BY 4.0; the credit is shown under More > About. */
(() => {
  const NAMES = { chest: 'Chest', shoulders: 'Shoulders', biceps: 'Biceps', triceps: 'Triceps', forearms: 'Forearms', abs: 'Abs', obliques: 'Obliques', traps: 'Traps', upper_back: 'Upper back', lats: 'Lats', lower_back: 'Lower back', glutes: 'Glutes', quads: 'Quads', hamstrings: 'Hamstrings', inner_thigh: 'Inner thigh', calves: 'Calves' };
  const VIEWS = { front: ['traps', 'shoulders', 'chest', 'triceps', 'biceps', 'forearms', 'obliques', 'abs', 'inner_thigh', 'quads', 'calves'], back: ['traps', 'upper_back', 'lats', 'shoulders', 'triceps', 'forearms', 'obliques', 'lower_back', 'glutes', 'inner_thigh', 'hamstrings', 'calves'] };
  const TABLE = `
chest|shoulders,triceps|Bench Press (Barbell);Bench Press (Dumbbell);Bench Press (Smith Machine);Incline Bench Press (Barbell);Incline Bench Press (Dumbbell);Incline Bench Press (Smith Machine);Decline Bench Press (Barbell);Decline Bench Press (Dumbbell);Decline Bench Press (Smith Machine);Flat Dumbbell Press;Floor Press (Barbell);Floor Press (Dumbbell);Machine Chest Press;Incline Machine Press;Decline Machine Press;Hammer Strength Chest Press;Squeeze Press (Dumbbell);Landmine Press;Push-up;Incline Push-up;Decline Push-up;Diamond Push-up;Wide Push-up;Weighted Push-up;Knee Push-up;Plyo Push-up;Chest Dip;Weighted Dip;Ring Dip;Band Chest Press
chest|shoulders|Dumbbell Fly;Incline Dumbbell Fly;Decline Dumbbell Fly;Cable Crossover;Cable Fly (Low to High);Cable Fly (High to Low);Incline Cable Fly;Single-arm Cable Fly;Machine Fly;Pec Deck;Svend Press
chest|lats,triceps|Dumbbell Pullover
lower_back|glutes,hamstrings,traps,forearms|Deadlift;Trap Bar Deadlift;Rack Pull;Deficit Deadlift;Dumbbell Deadlift
lower_back|glutes,inner_thigh,hamstrings,traps|Sumo Deadlift
lower_back|glutes,hamstrings|Good Morning;Back Extension (Hyperextension);Weighted Back Extension;Superman
glutes|hamstrings,lower_back|Reverse Hyperextension
lats|biceps,upper_back,forearms|Pull-up;Weighted Pull-up;Assisted Pull-up (Machine);Neutral-grip Pull-up;Wide-grip Pull-up;Chin-up;Weighted Chin-up
lats|biceps,upper_back|Lat Pulldown;Wide-grip Lat Pulldown;Close-grip Lat Pulldown;Reverse-grip Lat Pulldown;Single-arm Lat Pulldown;Machine Lat Pulldown;Lat Pulldown (Mid Grip);Band Pulldown;One-arm Dumbbell Row;Hammer Strength Low Row;Single-arm Cable Row;Seated Cable Row (Close Grip);Meadows Row
lats|triceps|Straight-arm Pulldown;Cable Pullover (Rope);Cable Pullover (V-bar)
upper_back|lats,biceps,lower_back|Barbell Row;Bent-over Row (Barbell);T-Bar Row;Pendlay Row;Yates Row (Underhand);Bent-over Dumbbell Row (Both arms);Smith Machine Row
upper_back|lats,biceps|Seated Cable Row;Seated Cable Row (Zig-zag);Seated Cable Row (Mid Grip);Seated Cable Row (Wide Grip);Chest-supported Dumbbell Row;Chest-supported T-Bar Row;Seal Row;Machine Row;Hammer Strength High Row;Inverted Row;Band Row
upper_back|lats,biceps,abs,obliques|Renegade Row
upper_back|shoulders,traps|Face Pull;Band Pull-apart
upper_back|traps|Shoulder Blade Squeeze
quads|glutes,inner_thigh,lower_back|Back Squat (Barbell);Box Squat;Pause Squat;Zercher Squat;Safety Bar Squat
quads|glutes,abs|Front Squat
quads|glutes,shoulders,abs|Overhead Squat
quads|glutes,inner_thigh|Squat (Smith Machine);Goblet Squat;Kettlebell Goblet Squat;Dumbbell Squat;Belt Squat;Bodyweight Squat;Sit-to-Stand (Bench)
quads|glutes|Hack Squat;Reverse Hack Squat;Pendulum Squat;V-Squat;Leg Press;Single-leg Leg Press;Horizontal Leg Press;Pistol Squat;Wall Sit (seconds)
quads|glutes,calves|Jump Squat;Box Jump
quads||Leg Extension;Single-leg Leg Extension;Sissy Squat
quads|glutes,hamstrings|Walking Lunge;Forward Lunge;Reverse Lunge;Barbell Lunge;Bodyweight Lunge;Bulgarian Split Squat;Split Squat;Smith Machine Split Squat;Step-up
quads|glutes,inner_thigh,hamstrings|Lateral Lunge
glutes|quads,inner_thigh|Curtsy Lunge
hamstrings|glutes,lower_back|Romanian Deadlift;Romanian Deadlift (Dumbbell);Single-leg Romanian Deadlift;Stiff-leg Deadlift
hamstrings|calves|Lying Leg Curl;Seated Leg Curl;Standing Leg Curl
hamstrings|glutes,calves|Nordic Hamstring Curl;Glute Ham Raise
glutes|hamstrings|Hip Thrust;Hip Thrust (Machine);Hip Thrust (Smith Machine);Single-leg Hip Thrust;Glute Bridge;Single-leg Glute Bridge;Barbell Glute Bridge;Cable Glute Kickback;Glute Kickback (Machine)
glutes|hamstrings,lower_back|Cable Pull-through;Kettlebell Swing
glutes||Hip Abduction (Machine);Cable Hip Abduction;Band Lateral Walk;Frog Pump
inner_thigh||Hip Adduction (Machine)
calves||Standing Calf Raise;Seated Calf Raise;Donkey Calf Raise;Calf Press (Leg Press);Single-leg Calf Raise;Smith Machine Calf Raise;Bodyweight Calf Raise
shoulders|triceps,traps|Overhead Press (Barbell);Dumbbell Shoulder Press;Arnold Press;Arnold Press (Seated);Seated Overhead Press (Barbell);Seated Dumbbell Shoulder Press;Machine Shoulder Press;Smith Machine Shoulder Press;Single-arm Dumbbell Shoulder Press;Behind-the-neck Press;Kettlebell Press;Handstand Push-up
shoulders|triceps,chest|Landmine Shoulder Press;Pike Push-up;Shoulder Parallel Bar Dip;Shoulder Parallel Bar Dip (Weighted)
shoulders|triceps,quads|Push Press
shoulders|triceps,traps,abs|Z Press
shoulders|traps|Lateral Raise;Cable Lateral Raise;Machine Lateral Raise;Seated Lateral Raise;Lean-away Lateral Raise;Single-arm Cable Lateral Raise;Lu Raise
shoulders|chest|Front Raise;Cable Front Raise;Plate Front Raise;Barbell Front Raise
shoulders|upper_back|Rear Delt Fly;Reverse Pec Deck;Cable Rear Delt Fly;Bent-over Rear Delt Raise;Cable External Rotation;Cuban Press
shoulders|traps,upper_back|Y-Raise
shoulders|traps,biceps|Upright Row;Cable Upright Row;Dumbbell Upright Row
shoulders||Cable Internal Rotation
traps|forearms|Shrug;Shrug (Barbell);Shrug (Machine);Shrug (Smith Machine);Shrug (Cable)
biceps|forearms|Barbell Curl;Dumbbell Curl;Hammer Curl;Preacher Curl;Cable Curl;EZ Bar Curl;Incline Dumbbell Curl;Seated Dumbbell Curl;Concentration Curl;Spider Curl;Spider Curl (Barbell);Preacher Curl (EZ Bar);Preacher Curl (Dumbbell);Machine Bicep Curl;Rope Hammer Curl (Cable);Bayesian Cable Curl;Single-arm Cable Curl;Zottman Curl;Drag Curl;21s Bicep Curl;Cross-body Hammer Curl;Band Curl;Wide-grip Barbell Curl
biceps|lats,upper_back,forearms|Close-Grip Pull-up
forearms|biceps|Reverse Curl;Reverse Cable Curl (Zig-zag)
triceps||Tricep Pushdown;Tricep Pushdown (Rope);Tricep Pushdown (V-bar);Reverse-grip Tricep Pushdown;Single-arm Tricep Pushdown;Overhead Tricep Extension;One-arm Overhead Tricep Extension;Overhead Cable Tricep Extension;Overhead Cable Tricep Extension (Hammer Grip);Skull Crusher;EZ Bar Skull Crusher;Dumbbell Skull Crusher;Tricep Kickback (Dumbbell);Tricep Kickback (Cable);Machine Tricep Extension;French Press;Band Tricep Pushdown
triceps|chest,shoulders|Close-grip Bench Press;JM Press;Bench Dip;Bench Dip (Weighted);Seated Dip Machine;Tricep Dip
forearms||Wrist Curl;Reverse Wrist Curl;Barbell Wrist Curl;Machine Wrist Curl;Machine Reverse Wrist Curl;Plate Pinch (seconds)
forearms|lats|Dead Hang (seconds)
abs|obliques|Plank (seconds);Crunch;Cable Crunch;Cable Crunch (Facing Away);Hollow Hold (seconds);Dead Bug;Reverse Crunch;Sit-up;Decline Sit-up;Lying Leg Raise;Hanging Leg Raise;Hanging Knee Raise;Captain's Chair Leg Raise;Toes to Bar;V-up;Flutter Kicks;Ab Crunch Machine;Weighted Crunch
abs|obliques,lats|Ab Wheel Rollout;Kneeling Ab Wheel Rollout;Dragon Flag
abs|quads,triceps|L-sit (seconds)
abs|obliques,shoulders,quads|Mountain Climber
lower_back|abs,glutes|Bird Dog
obliques|abs|Side Plank (seconds);Russian Twist;Bicycle Crunch;Oblique Crunch;Heel Touches;Pallof Press;Cable Woodchopper;Landmine Rotation
obliques|lower_back|Side Bend (Dumbbell)
glutes|quads,hamstrings,traps,shoulders|Power Clean;Hang Clean;Snatch;Power Snatch;Kettlebell Snatch
shoulders|glutes,quads,triceps,traps|Clean and Jerk;Kettlebell Clean and Press
quads|glutes,shoulders,triceps|Thruster;Dumbbell Thruster;Wall Ball
quads|chest,shoulders,triceps,abs|Burpee
shoulders|abs,obliques,glutes|Turkish Get-up
forearms|traps,abs,glutes|Farmer's Walk (meters)
quads|glutes,calves,shoulders|Sled Push (meters)
quads|hamstrings,glutes,upper_back|Sled Pull (meters)
shoulders|abs,forearms|Battle Ropes (seconds)
chest|upper_back,shoulders,triceps,quads|Man Maker
shoulders|abs,quads,triceps|Bear Crawl (meters)`;
  const MAP = new Map();
  for (const l of TABLE.trim().split('\n')) { const [main, help, names] = l.split('|'); for (const n of names.split(';')) MAP.set(n, { main, help: help ? help.split(',') : [] }); }
  /* an exercise the user or the coach added: words in its name first, then its body part */
  const WORDS = [[/stretch|mobility|warm.?up|foam roll/, null], [/calf|calves/, 'calves'], [/leg curl|hamstring|romanian|\brdl\b|stiff/, 'hamstrings'], [/adduct|inner thigh/, 'inner_thigh'], [/hip thrust|glute|abduct|kickback.*leg/, 'glutes'], [/shrug/, 'traps'], [/oblique|twist|side bend/, 'obliques'],
    [/wrist|forearm|grip/, 'forearms', ['Forearms', 'Biceps', 'Triceps']], [/deadlift|hyperext|back extension/, 'lower_back', ['Back', 'Legs', 'Full body']], [/\brow\b|rowing|face pull/, 'upper_back', ['Back', 'Shoulders']]];
  const PART = { Chest: ['chest', 'shoulders', 'triceps'], Back: ['lats', 'biceps', 'upper_back'], Legs: ['quads', 'glutes'], Shoulders: ['shoulders', 'triceps'], Biceps: ['biceps', 'forearms'], Triceps: ['triceps'], Forearms: ['forearms'], Core: ['abs', 'obliques'] };
  const guess = e => { const n = String(e.name || '').toLowerCase();
    for (const [re, m, parts] of WORDS) if (re.test(n) && (!parts || parts.includes(e.muscle))) return m && { main: m, help: [] };
    const p = PART[e.muscle]; return p ? { main: p[0], help: p.slice(1) } : null; };
  /* where a tap on the body lands: one letter per 18 x 18 px of the picture (a = first muscle of that view) */
  const GRID = { front: '..................................................................................................................................................................................................................................................aaa...aaa................bbbbba.....abbbbb...........bbbbbcccc.ccccbbbbb..........bbbbcccccccccccbbbb..........bbcccccccccccccccbb.........bbbegcccccccccccgebbb........beeeggcccc.ccccggeeeb........eeeegggghhhhhggggeeee........feed.ggghhhhhggg.deef........fee..ggghhhhhggg..eef.......ffff...gghhhhhgg...ffff......ffff...gghhhhhgg...ffff.....ffff....gghhhhhgg....ffff....ffff....gghhhhhgg....ffff....fff....ggghhhhhggg....fff....f......ggghhhhhggg..................................................................................................................................................................jjjj.i.i.jjjj................jjjj.i.i.jjjj................jjjjji.ijjjjj................jjjjji.ijjjjj................jjjjji.ijjjjj................jjjjji.ijjjjj................jjjjj...jjjjj................jj.jj...jj.jj...................j.....j...................................................k.....k......................k.....k.....................kk.....kk....................kkk...kkk....................kk.....kk....................kk.....kk....................k.......k............................................................................................................................................................................................................................................................................................................', back: '..............................................................................................................................................................aaa..........................aaa.........................aaaaa......................aaaaaaaaa.................ddaaaaaaaaaaadd............dddddaaaaaaaaaddddd..........dddddbbaaaaabbddddd..........deebbbbbaaabbbbbeed.........eeeecbbbbaaabbbbceeee........eeeeccccbbabbcccceeee........eeeecccccbabccccceeee........eeee.cccccaccccc.eeee.........ee..ccccc.ccccc..ee........fff....ccch.hccc....fff......fff....gcch.hccg....fff.....ffff....gcch.hccg....ffff....ffff....gcchhhccg....ffff....fff....ggghhhhhggg....fff....fff....giiihhiiiig....fff.....f......iiiiiiiii....................iiiiiiiii...................iiiiiiiiiii..................iiiiiiiiiii..................iiiiiiiiiii..................k.........k..................kkkkk.kkkkk..................kkkkk.kkkkk.................kkkkkk.kkkkkk.................kkkkk.kkkkk..................kkkkk.kkkkk..................kkkk...kkkk..................kkkk...kkkk..................kll.....llk..................lll.....lll.................llll.....llll................llll.....llll................llll.....llll................lllll...lllll................llll.....llll................l.ll.....ll.l.......................................................................................................................................................................................................................................................................................................................................' };
  const COLS = 29, ROWS = 56;
  const hit = (view, x, y) => { const cx = Math.floor(x * 522 / 18), cy = Math.floor(y * 999 / 18); let best = null, bd = 9;
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const a = cx + i, b = cy + j; if (a < 0 || b < 0 || a >= COLS || b >= ROWS) continue;
      const c = GRID[view][b * COLS + a], d = i * i + j * j; if (c && c !== '.' && d < bd) { bd = d; best = VIEWS[view][c.charCodeAt(0) - 97]; } }
    return best; };
  window.MUS = { NAMES, VIEWS, MAP, guess, hit, src: (m, v) => `img/muscles/${m}-${v}.webp`, sees: (m, v) => VIEWS[v].includes(m) };
})();
