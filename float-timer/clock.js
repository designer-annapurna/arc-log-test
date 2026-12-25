/* The flip clock as a picture, 640 x 320. Used by the page's worker and by the script that makes up.mp4 and down.mp4. */
var CLOCK = { W: 640, H: 320 };
CLOCK.draw = function (c, sec, look) {           // look: '' white, 'end' green, 'off' green but dim
  sec = Math.max(0, sec);
  const m = Math.floor(sec / 60), s = sec % 60;
  const t = String(Math.min(m, 99)).padStart(2, '0') + String(s).padStart(2, '0');
  const fg = look === 'end' ? '#8ef14a' : look === 'off' ? '#41603a' : '#f4f6f5';
  const w = 130, h = 224, y = 48, x = [24, 164, 346, 486];
  c.fillStyle = '#101317'; c.fillRect(0, 0, 640, 320);
  for (let i = 0; i < 4; i++) {
    c.save();
    c.beginPath(); c.roundRect(x[i], y, w, h, 24); c.clip();
    let g = c.createLinearGradient(0, y, 0, y + h / 2); g.addColorStop(0, '#343b45'); g.addColorStop(1, '#2a3038');
    c.fillStyle = g; c.fillRect(x[i], y, w, h / 2);
    g = c.createLinearGradient(0, y + h / 2, 0, y + h); g.addColorStop(0, '#22272e'); g.addColorStop(1, '#262c34');
    c.fillStyle = g; c.fillRect(x[i], y + h / 2, w, h / 2);
    c.fillStyle = fg; c.font = '168px ArcNum, Anton, Impact, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    const b = c.measureText('0');
    c.fillText(t[i], x[i] + w / 2, y + h / 2 + (b.actualBoundingBoxAscent - b.actualBoundingBoxDescent) / 2);
    c.fillStyle = '#101317'; c.fillRect(x[i], y + h / 2 - 2, w, 4);
    c.restore();
  }
  c.fillStyle = look ? fg : '#f4f6f5';
  for (const dy of [-34, 34]) { c.beginPath(); c.arc(320, 160 + dy, 9, 0, 7); c.fill(); }
};
/* what to show after `ms` of a stopwatch (dur 0) or a timer of `dur` seconds */
CLOCK.at = function (ms, dur) {
  if (!dur) return [Math.floor(ms / 1000), ''];
  const left = dur - ms / 1000;
  return left > 0 ? [Math.ceil(left), ''] : [0, Math.floor(-left) % 2 ? 'off' : 'end'];
};
