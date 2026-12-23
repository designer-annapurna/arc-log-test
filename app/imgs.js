/* Arc Log exercise pictures: small drawn illustrations in the app's own style (dark card,
   light figure, worked muscle in green, equipment in blue). Chest exercises have their own
   picture; every other exercise uses one shared default picture for now. */
(() => {
  const BODY = '#d6dae1', DIM = '#8b919c', MUS = '#8ef14a', EQ = '#38d6ff', BENCH = '#4b505b', FLOOR = '#2c3038';
  const r1 = n => Math.round(n * 10) / 10;
  const P = (x, y) => ({ x, y });
  const add = (a, b, k = 1) => P(a.x + b.x * k, a.y + b.y * k);
  const ang = deg => { const t = deg * Math.PI / 180; return P(Math.cos(t), Math.sin(t)); };
  const line = (a, b, c = BODY, w = 7, extra = '') => `<line x1="${r1(a.x)}" y1="${r1(a.y)}" x2="${r1(b.x)}" y2="${r1(b.y)}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" ${extra}/>`;
  const poly = (pts, c = BODY, w = 7) => `<polyline points="${pts.map(p => r1(p.x) + ',' + r1(p.y)).join(' ')}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const circ = (p, r, fill = BODY, extra = '') => `<circle cx="${r1(p.x)}" cy="${r1(p.y)}" r="${r}" fill="${fill}" ${extra}/>`;
  const rect = (x, y, w, h, c = BENCH, rx = 2) => `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}" rx="${rx}" fill="${c}"/>`;
  const dash = (d, c = MUS) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="2" stroke-dasharray="3 3" stroke-linecap="round" opacity=".85"/>`;
  const arrow = (a, b, c = MUS) => { const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1, u = P(dx / L, dy / L), n = P(-u.y, u.x);
    const h1 = add(add(b, u, -5), n, 3.5), h2 = add(add(b, u, -5), n, -3.5);
    return line(a, b, c, 2.2) + `<polygon points="${r1(b.x)},${r1(b.y)} ${r1(h1.x)},${r1(h1.y)} ${r1(h2.x)},${r1(h2.y)}" fill="${c}"/>`; };

  /* equipment held at a hand point */
  const barbellEnd = p => circ(p, 10, 'none', `stroke="${EQ}" stroke-width="3"`) + circ(p, 3, EQ);
  const dumbbell = p => rect(p.x - 7, p.y - 4, 14, 8, EQ, 3) + rect(p.x - 2, p.y - 5.5, 4, 11, '#9ee9ff', 1.5);
  const held = (eq, p) => eq === 'Barbell' || eq === 'Smith Machine' ? barbellEnd(p) : eq === 'Dumbbell' ? dumbbell(p) : eq === 'Band' ? '' : circ(p, 4, EQ);

  /* side-view figure: joints given; chest drawn green on the side facing `face` */
  function side(j, face, opt = {}) {
    let s = '';
    const torso = P(j.hip.x - j.sh.x, j.hip.y - j.sh.y), L = Math.hypot(torso.x, torso.y), u = P(torso.x / L, torso.y / L);
    s += poly([j.hip, j.knee, j.foot], opt.legC || DIM, 7);
    s += line(j.sh, j.hip, BODY, 11);
    const c = add(add(j.sh, u, 8), face, 3.2);
    s += `<ellipse cx="${r1(c.x)}" cy="${r1(c.y)}" rx="7" ry="4.2" fill="${MUS}" transform="rotate(${r1(Math.atan2(u.y, u.x) * 180 / Math.PI)} ${r1(c.x)} ${r1(c.y)})"/>`;
    s += circ(j.head, 6.5);
    s += poly([j.sh, j.el, j.hand], BODY, 6);
    return s;
  }
  const floor = (y = 82) => line(P(6, y), P(114, y), FLOOR, 2);

  /* lying on a bench (flat 0, incline >0, decline <0), pressing / fly / pullover */
  function lying(eq, incline, mode, onFloor) {
    const hip = P(72, onFloor ? 70 : 54), d = ang(180 + incline), sh = add(hip, d, 34), head = add(hip, d, 44);
    const p = P(-d.y, d.x).y > 0 ? P(d.y, -d.x) : P(-d.y, d.x);           /* points up, away from bench */
    let knee, foot, s = floor();
    if (onFloor) { knee = P(hip.x + 13, hip.y - 13); foot = P(hip.x + 24, 80); }
    else if (incline < 0) { knee = P(hip.x + 14, hip.y + 2); foot = P(hip.x + 22, hip.y + 16); }
    else { knee = P(hip.x + 16, hip.y - 3); foot = P(hip.x + 20, 80); }
    if (!onFloor) {
      const bTop = add(add(hip, d, 40), P(0, 6)), bHip = add(hip, P(0, 6));
      s += line(add(bHip, P(14, 0)), bTop, BENCH, 7);
      s += line(P(hip.x + 8, hip.y + 9), P(hip.x + 8, 81), BENCH, 4) + line(P(Math.min(bTop.x + 6, hip.x - 20), Math.max(bTop.y + 4, hip.y + 4)), P(Math.min(bTop.x + 6, hip.x - 20), 81), BENCH, 4);
      if (incline < 0) s += line(P(hip.x + 22, hip.y + 12), P(hip.x + 22, 81), BENCH, 4) + circ(P(hip.x + 22, hip.y + 12), 4, BENCH);
    }
    if (eq === 'Smith Machine') { const hx = add(sh, p, 26).x; s += line(P(hx - 13, 6), P(hx - 13, 82), '#3a3f49', 3) + line(P(hx + 13, 6), P(hx + 13, 82), '#3a3f49', 3); }
    let el, hand, extra = '';
    if (mode === 'fly') { el = add(add(sh, p, 9), d, -9); hand = add(add(sh, p, 14), d, -2); extra = dash(`M${r1(hand.x - 2)} ${r1(hand.y - 4)} Q ${r1(sh.x - 20)} ${r1(sh.y - 30)} ${r1(sh.x + 3)} ${r1(sh.y - 34)}`); }
    else if (mode === 'pullover') { el = add(add(sh, d, 13), p, 2); hand = add(add(sh, d, 25), p, -2); extra = dash(`M${r1(hand.x)} ${r1(hand.y - 8)} Q ${r1(hand.x)} ${r1(sh.y - 34)} ${r1(sh.x + 4)} ${r1(sh.y - 30)}`); }
    else { el = add(add(sh, p, 13), d, -4); hand = add(sh, p, 26); extra = arrow(add(add(hand, d, -14), p, -12), add(add(hand, d, -14), p, 2)); }
    s += side({ head, sh, el, hand, hip, knee, foot }, p);
    s += held(eq, hand) + extra;
    if (mode === 'squeeze') s += dumbbell(add(hand, d, 7));
    return s;
  }

  /* seated machine press (side view): angle 0 = straight, >0 incline, <0 decline */
  function machinePress(angle) {
    const hip = P(50, 60), sh = P(44, 28), head = P(41, 18), dir = ang(-angle);
    const hand = add(sh, dir, 30), el = add(add(sh, dir, 15), P(0, 6));
    let s = floor();
    s += rect(30, 64, 30, 6) + line(P(45, 70), P(45, 81), BENCH, 4) + line(P(34, 64), P(30, 16), BENCH, 6);
    s += line(P(96, 10), P(96, 81), '#3a3f49', 5) + line(P(96, hand.y), add(hand, P(4, 0)), '#3a3f49', 4);
    s += side({ head, sh, el, hand, hip, knee: P(74, 60), foot: P(76, 80) }, P(1, 0));
    s += rect(hand.x - 2, hand.y - 7, 6, 14, EQ, 2) + arrow(P(sh.x + 22, sh.y - 12 - angle * .3), P(sh.x + 38, sh.y - 12 - angle * .6));
    return s;
  }

  /* push-ups (side view) */
  function pushup(kind) {
    let hand = P(30, 80), foot = P(102, 80), s = floor();
    if (kind === 'incline') { s += rect(16, 58, 30, 24, BENCH, 3); hand = P(30, 58); }
    if (kind === 'decline') { s += rect(88, 58, 26, 24, BENCH, 3); foot = P(102, 58); }
    const sh = P(hand.x, hand.y - 30), dx = foot.x - sh.x, dy = foot.y - sh.y;
    const hip = P(sh.x + dx * .52, sh.y + dy * .52 - (kind === 'knee' ? 0 : 1));
    let knee = P(sh.x + dx * .76, sh.y + dy * .76), f = foot;
    if (kind === 'knee') { knee = P(78, 79); f = P(98, 66); }
    const head = P(sh.x - 9, sh.y - 4), el = P(hand.x - 1, (hand.y + sh.y) / 2);
    s += side({ head, sh, el, hand, hip, knee, foot: f }, P(0, 1));
    if (kind === 'weighted') s += rect(hip.x - 18, hip.y - 13, 20, 6, EQ, 2);
    if (kind === 'plyo') s += line(P(18, 72), P(24, 66), MUS, 2.2) + line(P(38, 72), P(34, 65), MUS, 2.2) + arrow(P(14, 50), P(14, 34));
    if (kind === 'diamond') s += `<polygon points="30,70 35,75 30,80 25,75" fill="none" stroke="${MUS}" stroke-width="2"/>`;
    if (kind === 'wide') s += arrow(P(30, 88), P(14, 88)) + arrow(P(30, 88), P(46, 88));
    return s;
  }

  /* dips (side view) */
  function dip(kind) {
    let s = floor();
    if (kind === 'ring') s += line(P(46, 4), P(46, 46), '#3a3f49', 2) + circ(P(46, 51), 5, 'none', `stroke="${EQ}" stroke-width="3"`);
    else s += line(P(26, 52), P(70, 52), EQ, 4) + line(P(32, 52), P(32, 81), BENCH, 4) + line(P(64, 52), P(64, 81), BENCH, 4);
    const hand = P(46, 52), sh = P(52, 26), head = P(50, 15), hip = P(62, 54);
    s += side({ head, sh, el: P(58, 40), hand, hip, knee: P(60, 70), foot: P(72, 76) }, P(-0.4, -1));
    if (kind === 'weighted') s += line(hip, P(60, 68), DIM, 1.5) + rect(52, 66, 16, 8, EQ, 2);
    s += arrow(P(84, 22), P(84, 40));
    return s;
  }

  /* front view standing figure for cable work and pec deck */
  function front(arms, opt = {}) {
    let s = opt.seat ? rect(46, 60, 28, 6) + line(P(60, 66), P(60, 81), BENCH, 4) + floor() : floor();
    const yShift = opt.seat ? 6 : 0;
    const head = P(60, 12 + yShift), shL = P(49, 26 + yShift), shR = P(71, 26 + yShift), hpL = P(53, 54 + yShift), hpR = P(67, 54 + yShift);
    if (opt.seat) s += poly([hpL, P(46, 64), P(44, 80)], DIM, 7) + poly([hpR, P(74, 64), P(76, 80)], DIM, 7);
    else s += poly([hpL, P(52, 68), P(50, 81)], DIM, 7) + poly([hpR, P(68, 68), P(70, 81)], DIM, 7);
    s += `<path d="M${shL.x - 2} ${shL.y - 2} L${shR.x + 2} ${shR.y - 2} L${hpR.x} ${hpR.y} L${hpL.x} ${hpL.y} Z" fill="${BODY}" stroke="${BODY}" stroke-width="3" stroke-linejoin="round"/>`;
    s += `<ellipse cx="55" cy="${32 + yShift}" rx="5.5" ry="4" fill="${MUS}"/><ellipse cx="65" cy="${32 + yShift}" rx="5.5" ry="4" fill="${MUS}"/>`;
    s += circ(head, 6.5);
    s += arms(shL, shR, yShift);
    return s;
  }
  function cable(from, single) {
    return front((shL, shR) => {
      const meet = from === 'high' ? 52 : from === 'low' ? 30 : 42, py = from === 'high' ? 8 : from === 'low' ? 80 : 22;
      const hL = P(57, meet), hR = P(63, meet), eL = P(42, (meet + shL.y) / 2 + 3), eR = P(78, (meet + shR.y) / 2 + 3);
      let s = rect(4, 4, 6, 78, '#3a3f49', 2);
      s += line(P(10, py), hL, EQ, 1.6) + poly([shL, eL, hL], BODY, 6) + circ(hL, 3.5, EQ);
      if (!single) s += rect(110, 4, 6, 78, '#3a3f49', 2) + line(P(110, py), hR, EQ, 1.6) + poly([shR, eR, hR], BODY, 6) + circ(hR, 3.5, EQ);
      else s += poly([shR, P(80, 44), P(78, 56)], BODY, 6);
      return s;
    });
  }
  const pecDeck = () => front((shL, shR, y) => {
    const eL = P(38, shL.y + 2), eR = P(82, shR.y + 2), hL = P(40, shL.y - 14), hR = P(80, shR.y - 14);
    return rect(30, hL.y - 6, 7, 26, EQ, 3) + rect(83, hR.y - 6, 7, 26, EQ, 3) + poly([shL, eL, hL], BODY, 6) + poly([shR, eR, hR], BODY, 6)
      + arrow(P(26, y + 30), P(40, y + 30)) + arrow(P(94, y + 30), P(80, y + 30));
  }, { seat: true });

  /* standing presses (side view, facing right) */
  function standing(kind) {
    let s = floor();
    const hip = P(48, 52), sh = P(46, 24), head = P(45, 13);
    let hand = P(76, 30), el = P(62, 34);
    if (kind === 'landmine') { hand = P(74, 18); el = P(60, 26); s += line(P(14, 80), P(78, 15), EQ, 4) + circ(P(14, 80), 4, BENCH); }
    if (kind === 'band') { s += `<path d="M${sh.x - 4} ${sh.y + 6} Q 20 30 ${hand.x} ${hand.y}" fill="none" stroke="${EQ}" stroke-width="2.4"/>`; }
    if (kind === 'svend') s += circ(hand, 9, 'none', `stroke="${EQ}" stroke-width="4"`);
    s += side({ head, sh, el, hand, hip, knee: P(50, 66), foot: P(50, 81) }, P(1, 0));
    s += poly([hip, P(44, 66), P(40, 81)], DIM, 7);
    s += arrow(P(84, kind === 'landmine' ? 26 : 40), P(98, kind === 'landmine' ? 12 : 40));
    return s;
  }

  const DEFAULT = () => {
    /* generic: standing figure with dumbbells, neutral colours */
    let s = floor();
    const head = P(60, 13), shL = P(50, 26), shR = P(70, 26), hpL = P(53, 52), hpR = P(67, 52);
    s += poly([hpL, P(52, 67), P(50, 81)], DIM, 7) + poly([hpR, P(68, 67), P(70, 81)], DIM, 7);
    s += `<path d="M${shL.x - 2} ${shL.y - 2} L${shR.x + 2} ${shR.y - 2} L${hpR.x} ${hpR.y} L${hpL.x} ${hpL.y} Z" fill="${BODY}" stroke="${BODY}" stroke-width="3" stroke-linejoin="round"/>`;
    s += circ(head, 6.5) + poly([shL, P(42, 40), P(40, 54)], BODY, 6) + poly([shR, P(78, 40), P(80, 54)], BODY, 6);
    s += rect(33, 51, 14, 7, EQ, 3) + rect(73, 51, 14, 7, EQ, 3);
    return s;
  };

  /* which picture each chest exercise gets */
  function chest(ex) {
    const n = ex.name.toLowerCase(), eq = ex.equip;
    const tilt = n.includes('incline') ? 30 : n.includes('decline') ? -15 : 0;
    if (n.includes('pec deck') || n === 'machine fly') return pecDeck();
    if (n.includes('cable') || n.includes('crossover')) return cable(n.includes('low to high') || n.includes('incline') ? 'low' : n.includes('high to low') ? 'high' : 'mid', n.includes('single'));
    if (n.includes('push-up')) return pushup(n.includes('incline') ? 'incline' : n.includes('decline') ? 'decline' : n.includes('knee') ? 'knee' : n.includes('weighted') ? 'weighted' : n.includes('plyo') ? 'plyo' : n.includes('diamond') ? 'diamond' : n.includes('wide') ? 'wide' : '');
    if (n.includes('dip')) return dip(n.includes('ring') ? 'ring' : n.includes('weighted') ? 'weighted' : '');
    if (n.includes('pullover')) return lying('Dumbbell', 0, 'pullover');
    if (n.includes('fly')) return lying('Dumbbell', tilt, 'fly');
    if (n.includes('squeeze')) return lying('Dumbbell', 0, 'squeeze');
    if (n.includes('floor press')) return lying(eq, 0, 'press', true);
    if (n.includes('landmine')) return standing('landmine');
    if (n.includes('svend')) return standing('svend');
    if (n.includes('band')) return standing('band');
    if (eq === 'Machine') return machinePress(tilt ? (tilt > 0 ? 25 : -20) : 0);
    return lying(eq, tilt, 'press');
  }

  /* image files in img/ (name = exercise name in lowercase with dashes). Add names here as files arrive. */
  const PHOTOS = new Set(["arnold-press-seated", "cable-crunch-facing-away", "bent-over-row-barbell", "lat-pulldown-mid-grip", "21s-bicep-curl", "sit-to-stand-bench", "spider-curl-barbell", "overhead-cable-tricep-extension-hammer-grip", "close-grip-pull-up","easy-run","long-run","recovery-run","tempo-run","progression-run","time-trial","intervals","fartlek","hill-repeats","strides","run-walk","treadmill-run","outdoor-walk", "slow-walk-minutes", "quad-stretch-seconds", "hamstring-stretch-seconds", "calf-stretch-seconds", "treadmill-walk-minutes", "shoulder-blade-squeeze", "decline-bench-press-smith-machine", "ab-crunch-machine", "ab-wheel-rollout", "assault-bike-minutes", "battle-ropes-seconds", "bear-crawl-meters", "bicycle-crunch", "bird-dog", "burpee", "cable-crunch", "cable-woodchopper", "captain-s-chair-leg-raise", "clean-and-jerk", "crunch", "dead-bug", "decline-sit-up", "dragon-flag", "dumbbell-thruster", "elliptical-minutes", "farmer-s-walk-meters", "flutter-kicks", "hang-clean", "hanging-knee-raise", "hanging-leg-raise", "heel-touches", "high-knees-seconds", "hollow-hold-seconds", "incline-treadmill-walk-minutes", "jump-rope-minutes", "jumping-jacks", "kettlebell-clean-and-press", "kettlebell-snatch", "kettlebell-swing", "kneeling-ab-wheel-rollout", "l-sit-seconds", "landmine-rotation", "lying-leg-raise", "man-maker", "mountain-climber", "oblique-crunch", "pallof-press", "plank-seconds", "power-clean", "power-snatch", "reverse-crunch", "rowing-machine-minutes", "russian-twist", "side-bend-dumbbell", "side-plank-seconds", "sit-up", "ski-erg-minutes", "sled-pull-meters", "sled-push-meters", "snatch", "spin-bike-minutes", "sprint-meters", "stair-climber-minutes", "stationary-bike-minutes", "swimming-minutes", "thruster", "toes-to-bar", "treadmill-run-minutes", "turkish-get-up", "v-up", "wall-ball", "weighted-crunch", "dumbbell-shoulder-press", "shoulder-parallel-bar-dip", "shoulder-parallel-bar-dip-weighted", "arnold-press", "assisted-pull-up-machine", "back-extension-hyperextension", "back-squat-barbell", "band-chest-press", "band-curl", "band-lateral-walk", "band-pull-apart", "band-pulldown", "band-row", "band-tricep-pushdown", "barbell-curl", "barbell-front-raise", "barbell-glute-bridge", "barbell-lunge", "barbell-row", "barbell-wrist-curl", "bayesian-cable-curl", "behind-the-neck-press", "belt-squat", "bench-dip", "bench-dip-weighted", "bench-press-barbell", "bench-press-smith-machine", "bent-over-dumbbell-row-both-arms", "bent-over-rear-delt-raise", "bodyweight-calf-raise", "bodyweight-lunge", "bodyweight-squat", "box-jump", "box-squat", "bulgarian-split-squat", "cable-crossover", "cable-curl", "cable-external-rotation", "cable-fly-high-to-low", "cable-fly-low-to-high", "cable-front-raise", "cable-glute-kickback", "cable-hip-abduction", "cable-internal-rotation", "cable-lateral-raise", "cable-pull-through", "cable-pullover-rope", "cable-pullover-v-bar", "cable-rear-delt-fly", "cable-upright-row", "calf-press-leg-press", "chest-dip", "chest-supported-dumbbell-row", "chest-supported-t-bar-row", "chin-up", "close-grip-bench-press", "close-grip-lat-pulldown", "concentration-curl", "cross-body-hammer-curl", "cuban-press", "curtsy-lunge", "dead-hang-seconds", "deadlift", "decline-bench-press-barbell", "decline-bench-press-dumbbell", "decline-dumbbell-fly", "decline-machine-press", "decline-push-up", "deficit-deadlift", "diamond-push-up", "donkey-calf-raise", "drag-curl", "dumbbell-curl", "dumbbell-deadlift", "dumbbell-fly", "dumbbell-pullover", "dumbbell-skull-crusher", "dumbbell-squat", "dumbbell-upright-row", "ez-bar-curl", "ez-bar-skull-crusher", "face-pull", "flat-dumbbell-press", "floor-press-barbell", "floor-press-dumbbell", "forward-lunge", "french-press", "frog-pump", "front-raise", "front-squat", "glute-bridge", "glute-ham-raise", "glute-kickback-machine", "goblet-squat", "good-morning", "hack-squat", "hammer-curl", "hammer-strength-chest-press", "hammer-strength-high-row", "hammer-strength-low-row", "handstand-push-up", "hip-abduction-machine", "hip-adduction-machine", "hip-thrust", "hip-thrust-machine", "hip-thrust-smith-machine", "horizontal-leg-press", "incline-bench-press-barbell", "incline-bench-press-dumbbell", "incline-bench-press-smith-machine", "incline-cable-fly", "incline-dumbbell-curl", "incline-dumbbell-fly", "incline-machine-press", "incline-push-up", "inverted-row", "jm-press", "jump-squat", "kettlebell-goblet-squat", "kettlebell-press", "knee-push-up", "landmine-press", "landmine-shoulder-press", "lat-pulldown", "lateral-lunge", "lateral-raise", "lean-away-lateral-raise", "leg-extension", "leg-press", "lu-raise", "lying-leg-curl", "machine-bicep-curl", "machine-chest-press", "machine-fly", "machine-lat-pulldown", "machine-lateral-raise", "machine-reverse-wrist-curl", "machine-row", "machine-shoulder-press", "machine-tricep-extension", "machine-wrist-curl", "meadows-row", "neutral-grip-pull-up", "nordic-hamstring-curl", "one-arm-dumbbell-row", "one-arm-overhead-tricep-extension", "overhead-cable-tricep-extension", "overhead-press-barbell", "overhead-squat", "overhead-tricep-extension", "pause-squat", "pec-deck", "pendlay-row", "pendulum-squat", "pike-push-up", "pistol-squat", "plate-front-raise", "plate-pinch-seconds", "plyo-push-up", "preacher-curl", "preacher-curl-dumbbell", "preacher-curl-ez-bar", "pull-up", "push-press", "push-up", "rack-pull", "rear-delt-fly", "renegade-row", "reverse-cable-curl-zig-zag", "reverse-curl", "reverse-grip-lat-pulldown", "reverse-grip-tricep-pushdown", "reverse-hack-squat", "reverse-hyperextension", "reverse-lunge", "reverse-pec-deck", "reverse-wrist-curl", "ring-dip", "romanian-deadlift", "romanian-deadlift-dumbbell", "rope-hammer-curl-cable", "safety-bar-squat", "seal-row", "seated-cable-row", "seated-cable-row-close-grip", "seated-cable-row-mid-grip", "seated-cable-row-wide-grip", "seated-cable-row-zig-zag", "seated-calf-raise", "seated-dip-machine", "seated-dumbbell-curl", "seated-dumbbell-shoulder-press", "seated-lateral-raise", "seated-leg-curl", "seated-overhead-press-barbell", "shrug", "shrug-barbell", "shrug-cable", "shrug-machine", "shrug-smith-machine", "single-arm-cable-curl", "single-arm-cable-fly", "single-arm-cable-lateral-raise", "single-arm-cable-row", "single-arm-dumbbell-shoulder-press", "single-arm-lat-pulldown", "single-arm-tricep-pushdown", "single-leg-calf-raise", "single-leg-glute-bridge", "single-leg-hip-thrust", "single-leg-leg-extension", "single-leg-leg-press", "single-leg-romanian-deadlift", "sissy-squat", "skull-crusher", "smith-machine-calf-raise", "smith-machine-row", "smith-machine-shoulder-press", "smith-machine-split-squat", "spider-curl", "split-squat", "squat-smith-machine", "squeeze-press-dumbbell", "standing-calf-raise", "standing-leg-curl", "step-up", "stiff-leg-deadlift", "straight-arm-pulldown", "sumo-deadlift", "superman", "svend-press", "t-bar-row", "tibialis-raise", "trap-bar-deadlift", "tricep-dip", "tricep-kickback-cable", "tricep-kickback-dumbbell", "tricep-pushdown", "tricep-pushdown-rope", "tricep-pushdown-v-bar", "upright-row", "v-squat", "walking-lunge", "wall-sit-seconds", "weighted-back-extension", "weighted-chin-up", "weighted-dip", "weighted-pull-up", "weighted-push-up", "wide-grip-barbell-curl", "wide-grip-lat-pulldown", "wide-grip-pull-up", "wide-push-up", "wrist-curl", "y-raise", "yates-row-underhand", "z-press", "zercher-squat", "zottman-curl"]);
  const slug = n => n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  /* exercises that are the same movement share one picture */
  const SAME = { 'long-run': 'easy-run', 'recovery-run': 'easy-run', 'tempo-run': 'easy-run', 'progression-run': 'easy-run', 'time-trial': 'easy-run', 'fartlek': 'easy-run',   // runs that look alike share one video and photo
    'strides': 'sprint-meters', 'intervals': 'sprint-meters', 'slow-walk-minutes': 'outdoor-walk',
    'bench-press-dumbbell': 'flat-dumbbell-press',
};
  /* exercises with a how-to video: vid/<slug>.mp4 (1080 px, no sound) + vid/<slug>.webp (its first frame, shown until it plays).
     Their list photo img/<slug>.webp is from the same set. The number behind "?" is raised when a file is replaced, so phones do not keep the old one. */
  const VIDEOS = new Set(["21s-bicep-curl", "ab-crunch-machine", "ab-wheel-rollout", "arnold-press", "arnold-press-seated", "assault-bike-minutes", "assisted-pull-up-machine", "back-extension-hyperextension", "back-squat-barbell", "band-chest-press", "band-curl", "band-lateral-walk", "band-pull-apart", "band-pulldown", "band-row", "band-tricep-pushdown", "barbell-curl", "barbell-front-raise", "barbell-glute-bridge", "barbell-lunge", "barbell-wrist-curl", "battle-ropes-seconds", "bayesian-cable-curl", "bear-crawl-meters", "behind-the-neck-press", "belt-squat", "bench-dip", "bench-dip-weighted", "bench-press-barbell", "bench-press-smith-machine", "bent-over-dumbbell-row-both-arms", "bent-over-rear-delt-raise", "bent-over-row-barbell", "bicycle-crunch", "bird-dog", "bodyweight-calf-raise", "bodyweight-lunge", "bodyweight-squat", "box-jump", "box-squat", "bulgarian-split-squat", "burpee", "cable-crossover", "cable-crunch", "cable-crunch-facing-away", "cable-curl", "cable-external-rotation", "cable-fly-high-to-low", "cable-front-raise", "cable-glute-kickback", "cable-hip-abduction", "cable-internal-rotation", "cable-lateral-raise", "cable-pull-through", "cable-pullover-rope", "cable-pullover-v-bar", "cable-rear-delt-fly", "cable-upright-row", "cable-woodchopper", "calf-press-leg-press", "calf-stretch-seconds", "captain-s-chair-leg-raise", "chest-dip", "chest-supported-dumbbell-row", "chest-supported-t-bar-row", "chin-up", "clean-and-jerk", "close-grip-bench-press", "close-grip-lat-pulldown", "close-grip-pull-up", "concentration-curl", "cross-body-hammer-curl", "crunch", "cuban-press", "curtsy-lunge", "dead-bug", "dead-hang-seconds", "deadlift", "decline-bench-press-barbell", "decline-bench-press-dumbbell", "decline-bench-press-smith-machine", "decline-dumbbell-fly", "decline-machine-press", "decline-push-up", "decline-sit-up", "deficit-deadlift", "diamond-push-up", "donkey-calf-raise", "drag-curl", "dragon-flag", "dumbbell-curl", "dumbbell-deadlift", "dumbbell-fly", "dumbbell-pullover", "dumbbell-shoulder-press", "dumbbell-skull-crusher", "dumbbell-squat", "dumbbell-thruster", "dumbbell-upright-row", "easy-run", "elliptical-minutes", "ez-bar-curl", "ez-bar-skull-crusher", "face-pull", "farmer-s-walk-meters", "flat-dumbbell-press", "floor-press-barbell", "floor-press-dumbbell", "flutter-kicks", "forward-lunge", "french-press", "frog-pump", "front-raise", "front-squat", "glute-bridge", "glute-ham-raise", "glute-kickback-machine", "goblet-squat", "good-morning", "hack-squat", "hammer-curl", "hammer-strength-chest-press", "hammer-strength-high-row", "hammer-strength-low-row", "hamstring-stretch-seconds", "handstand-push-up", "hang-clean", "hanging-knee-raise", "hanging-leg-raise", "heel-touches", "high-knees-seconds", "hill-repeats", "hip-abduction-machine", "hip-adduction-machine", "hip-thrust", "hip-thrust-machine", "hip-thrust-smith-machine", "hollow-hold-seconds", "horizontal-leg-press", "incline-bench-press-barbell", "incline-bench-press-dumbbell", "incline-bench-press-smith-machine", "incline-cable-fly", "incline-dumbbell-curl", "incline-dumbbell-fly", "incline-machine-press", "incline-push-up", "incline-treadmill-walk-minutes", "inverted-row", "jm-press", "jump-rope-minutes", "jump-squat", "jumping-jacks", "kettlebell-clean-and-press", "kettlebell-goblet-squat", "kettlebell-press", "kettlebell-snatch", "kettlebell-swing", "knee-push-up", "kneeling-ab-wheel-rollout", "l-sit-seconds", "landmine-press", "landmine-rotation", "landmine-shoulder-press", "lat-pulldown", "lat-pulldown-mid-grip", "lateral-lunge", "lateral-raise", "lean-away-lateral-raise", "leg-extension", "leg-press", "lu-raise", "lying-leg-curl", "lying-leg-raise", "machine-bicep-curl", "machine-chest-press", "machine-fly", "machine-lat-pulldown", "machine-lateral-raise", "machine-reverse-wrist-curl", "machine-row", "machine-shoulder-press", "machine-tricep-extension", "machine-wrist-curl", "man-maker", "meadows-row", "mountain-climber", "neutral-grip-pull-up", "nordic-hamstring-curl", "oblique-crunch", "one-arm-dumbbell-row", "one-arm-overhead-tricep-extension", "outdoor-walk", "overhead-cable-tricep-extension", "overhead-cable-tricep-extension-hammer-grip", "overhead-press-barbell", "overhead-squat", "overhead-tricep-extension", "pallof-press", "pause-squat", "pec-deck", "pendlay-row", "pendulum-squat", "pike-push-up", "pistol-squat", "plank-seconds", "plate-front-raise", "plate-pinch-seconds", "plyo-push-up", "power-clean", "power-snatch", "preacher-curl", "preacher-curl-dumbbell", "preacher-curl-ez-bar", "pull-up", "push-press", "push-up", "quad-stretch-seconds", "rack-pull", "rear-delt-fly", "renegade-row", "reverse-cable-curl-zig-zag", "reverse-crunch", "reverse-curl", "reverse-grip-lat-pulldown", "reverse-grip-tricep-pushdown", "reverse-hack-squat", "reverse-hyperextension", "reverse-lunge", "reverse-pec-deck", "reverse-wrist-curl", "ring-dip", "romanian-deadlift", "romanian-deadlift-dumbbell", "rope-hammer-curl-cable", "rowing-machine-minutes", "run-walk", "russian-twist", "safety-bar-squat", "seal-row", "seated-cable-row", "seated-cable-row-close-grip", "seated-cable-row-mid-grip", "seated-cable-row-wide-grip", "seated-cable-row-zig-zag", "seated-calf-raise", "seated-dip-machine", "seated-dumbbell-curl", "seated-dumbbell-shoulder-press", "seated-lateral-raise", "seated-leg-curl", "seated-overhead-press-barbell", "shoulder-blade-squeeze", "shoulder-parallel-bar-dip", "shoulder-parallel-bar-dip-weighted", "shrug", "shrug-barbell", "shrug-cable", "shrug-machine", "shrug-smith-machine", "side-bend-dumbbell", "side-plank-seconds", "single-arm-cable-curl", "single-arm-cable-fly", "single-arm-cable-lateral-raise", "single-arm-cable-row", "single-arm-dumbbell-shoulder-press", "single-arm-lat-pulldown", "single-arm-tricep-pushdown", "single-leg-calf-raise", "single-leg-glute-bridge", "single-leg-hip-thrust", "single-leg-leg-extension", "single-leg-leg-press", "single-leg-romanian-deadlift", "sissy-squat", "sit-to-stand-bench", "sit-up", "ski-erg-minutes", "skull-crusher", "sled-pull-meters", "sled-push-meters", "smith-machine-calf-raise", "smith-machine-row", "smith-machine-shoulder-press", "smith-machine-split-squat", "snatch", "spider-curl", "spider-curl-barbell", "spin-bike-minutes", "split-squat", "sprint-meters", "squat-smith-machine", "squeeze-press-dumbbell", "stair-climber-minutes", "standing-calf-raise", "standing-leg-curl", "stationary-bike-minutes", "step-up", "stiff-leg-deadlift", "straight-arm-pulldown", "sumo-deadlift", "superman", "svend-press", "swimming-minutes", "t-bar-row", "thruster", "tibialis-raise", "toes-to-bar", "trap-bar-deadlift", "treadmill-run", "treadmill-walk-minutes", "tricep-dip", "tricep-kickback-cable", "tricep-kickback-dumbbell", "tricep-pushdown", "tricep-pushdown-rope", "tricep-pushdown-v-bar", "turkish-get-up", "upright-row", "v-squat", "v-up", "walking-lunge", "wall-ball", "wall-sit-seconds", "weighted-back-extension", "weighted-chin-up", "weighted-crunch", "weighted-dip", "weighted-pull-up", "weighted-push-up", "wide-grip-barbell-curl", "wide-grip-lat-pulldown", "wide-grip-pull-up", "wide-push-up", "wrist-curl", "y-raise", "yates-row-underhand", "z-press", "zercher-squat", "zottman-curl"]);
  const key = ex => { const s = slug(ex.imgName || ex.name); return SAME[s] || s; };
  window.exPhoto = ex => { const k = key(ex); return PHOTOS.has(k) ? 'img/' + k + '.webp' + (VIDEOS.has(k) ? '?p=2' : '') : null; };
  window.exVideo = ex => { const k = key(ex); return VIDEOS.has(k) ? { src: 'vid/' + k + '.mp4?p=1', poster: 'vid/' + k + '.webp?p=2' } : null; };
  const cache = new Map();
  window.exImg = ex => {
    const key = ex.muscle === 'Chest' ? ex.id + ex.name : '_default';
    if (!cache.has(key)) {
      let body; try { body = ex.muscle === 'Chest' ? chest(ex) : DEFAULT(); } catch (e) { body = DEFAULT(); }
      cache.set(key, `<svg viewBox="0 0 120 90" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${body}</svg>`);
    }
    return cache.get(key);
  };
})();
