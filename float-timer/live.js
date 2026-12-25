/* Way B: draws the clock away from the page, four times a second, and writes each picture into a video track. */
importScripts('clock.js');
const cv = new OffscreenCanvas(CLOCK.W, CLOCK.H), c = cv.getContext('2d');
let st = { acc: 0, t0: 0, dur: 0 }, out = null, last = 0, gap = 0, n = 0, busy = false;
const ready = new FontFace('ArcNum', 'url(num.woff2)').load().then(f => self.fonts.add(f)).catch(() => {});
async function tick() {
  const now = Date.now();
  if (last) gap = Math.max(gap, now - last);
  last = now;
  if (!out || busy) return;
  busy = true;
  const [s, look] = CLOCK.at(st.acc + (st.t0 ? now - st.t0 : 0), st.dur);
  CLOCK.draw(c, s, look);
  const f = new VideoFrame(cv, { timestamp: Math.round(performance.now() * 1000) });
  try { await out.write(f); n++; } catch (e) { f.close(); }
  busy = false;
}
onmessage = async e => {
  const d = e.data;
  if (d.out) { await ready; out = d.out.getWriter(); setInterval(tick, 250); tick(); }
  if (d.st) { st = d.st; tick(); }
  if (d.mark) { gap = 0; n = 0; last = Date.now(); }
  if (d.ask) postMessage({ gap: Math.max(gap, Date.now() - last), n });
};
