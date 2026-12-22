/* Arc Log motion (v144). Only moves what is already on the page: it never reads or writes workouts.
   The app calls FX.page() after each render, FX.party() on a finished workout and FX.chart() for a graph.
   With "reduce motion" on the phone nothing here runs. */
(() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const ok = () => !still.matches && !!Element.prototype.animate && document.visibilityState === 'visible';
  const EASE = 'cubic-bezier(.22,1,.36,1)', POP = 'cubic-bezier(.3,1.6,.5,1)';
  let last = null;
  const each = (root, sel, f) => root.querySelectorAll(sel).forEach(f);
  const rise = (el, i) => { el.style.display === 'none' || el.animate([{ transform: 'translateY(.45em)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 480, delay: 90 + i * 55, easing: EASE, fill: 'backwards' }); };
  /* rings are drawn with stroke-dasharray "part whole": start them at zero */
  const ring = c => { const d = (c.getAttribute('stroke-dasharray') || '').split(/[ ,]+/); if (d.length < 2) return; c.animate([{ strokeDasharray: `0 ${d[1]}` }, { strokeDasharray: `${d[0]} ${d[1]}` }], { duration: 1000, delay: 160, easing: EASE, fill: 'backwards' }); };
  const FX = window.FX = {
    /* a new page (not a re-render of the same one): its blocks slide in one after the other */
    page(tab, sub, root) {
      const k = tab + '|' + (sub || ''), was = last; last = k; if (!root || k === was || !ok()) return;
      const [t0, s0] = (was || '|').split('|'), x = t0 === tab ? (sub && !s0 ? 26 : !sub && s0 ? -26 : 0) : 0;
      let n = 0;
      /* a block with a fixed bar inside is never animated itself: opacity or transform would trap the bar in that block, behind the cards that follow. Its other parts move instead, the bar stands still on top */
      const slide = box => { for (const el of box.children) { if (n > 40) break; const cs = getComputedStyle(el); if (cs.position === 'fixed' || cs.display === 'none') continue;
        if (el.querySelector('.add-fab,.rv-dock,#rest')) { slide(el); continue; }
        el.animate([{ opacity: 0, transform: x ? `translateX(${x}px)` : 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: 400, delay: Math.min(n, 8) * 32, easing: EASE, fill: 'backwards' }); n++; } };
      slide(root);
      each(root, '.det-stats b, .hist-sum b, .pg-stat b, .sk-num, .sk-best b', rise);
      each(root, '.h2-ring .rg-fg, .mr-ring .mr-arc', ring);
      each(root, '.week .on, .pt-week .on', (el, i) => el.animate([{ transform: 'scale(.5)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 460, delay: 220 + i * 60, easing: POP, fill: 'backwards' }));
      each(root, '.cal-d.on', (el, i) => el.animate([{ transform: 'scale(.4)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, delay: 140 + i * 26, easing: POP, fill: 'backwards' }));
      each(root, '.pl-prog span, .dt-track span, .dt-track i', el => el.animate([{ transform: 'scaleX(0)', transformOrigin: '0 50%' }, { transform: 'none', transformOrigin: '0 50%' }], { duration: 800, delay: 160, easing: EASE, fill: 'backwards' }));
    },
    chart(svg) { if (svg && ok()) svg.animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 900, delay: 120, easing: EASE, fill: 'backwards' }); },
    /* small dots fly out of a ticked set */
    burst(el) { if (!el || !ok()) return; const r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, col = getComputedStyle(document.documentElement).getPropertyValue('--ok').trim() || '#8ef14a';
      for (let i = 0; i < 10; i++) { const d = document.createElement('i'), a = i / 10 * Math.PI * 2 + Math.random() * .5, k = 26 + Math.random() * 20; d.className = 'fx-dot'; d.setAttribute('aria-hidden', 'true'); d.style.cssText = `left:${cx}px;top:${cy}px;background:${i % 3 ? col : '#ffd24d'}`; document.body.append(d);
        d.animate([{ transform: 'scale(1)', opacity: 1 }, { transform: `translate(${Math.cos(a) * k}px,${Math.sin(a) * k}px) scale(.2)`, opacity: 0 }], { duration: 560, easing: EASE }).onfinish = () => d.remove(); setTimeout(() => d.remove(), 900); } },
    /* confetti for a finished workout; more of it with a new record */
    party(big) { if (!ok()) return; const cv = document.createElement('canvas'), W = innerWidth, H = innerHeight, q = Math.min(2, devicePixelRatio || 1); cv.className = 'fx-cv'; cv.setAttribute('aria-hidden', 'true'); cv.width = W * q; cv.height = H * q; document.body.append(cv);
      const g = cv.getContext('2d'); g.scale(q, q); const C = ['#8ef14a', '#ffd24d', '#38d6ff', '#ffffff', '#16a34a'], P = Array.from({ length: big ? 130 : 70 }, (_, i) => { const s = i % 2 ? 1 : -1; return { x: W / 2 - s * W * .55, y: H * .62, vx: s * (3 + Math.random() * 8), vy: -(8 + Math.random() * 10), w: 5 + Math.random() * 5, h: 8 + Math.random() * 8, r: Math.random() * 6, vr: (Math.random() - .5) * .3, c: C[i % C.length] }; });
      const t0 = performance.now(), end = big ? 2600 : 1900; let pt = t0;
      const step = t => { const dt = Math.min(2.5, (t - pt) / 16.7); pt = t; const age = t - t0; if (age > end || !cv.isConnected) { cv.remove(); return; } g.clearRect(0, 0, W, H); g.globalAlpha = Math.min(1, (end - age) / 500);
        for (const p of P) { p.vy += .32 * dt; p.vx *= Math.pow(.985, dt); p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt; g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.scale(1, Math.abs(Math.cos(p.r * 1.7)) * .8 + .2); g.fillStyle = p.c; g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); g.restore(); }
        requestAnimationFrame(step); };
      requestAnimationFrame(step); setTimeout(() => cv.remove(), end + 800); }
  };
  /* ticking a set: the page is drawn again by the app, so look for the new button after the tap */
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-a=ck]'); if (!b || b.classList.contains('on')) return; const { i, s } = b.dataset;
    setTimeout(() => { const n = document.querySelector(`[data-a=ck][data-i="${i}"][data-s="${s}"].on`); if (!n || !ok()) return;
      n.animate([{ transform: 'scale(.7)' }, { transform: 'scale(1.16)', offset: .55 }, { transform: 'none' }], { duration: 420, easing: EASE }); const row = n.closest('.set-row'); if (row) row.animate([{ filter: 'brightness(1.35)' }, { filter: 'none' }], { duration: 520 }); FX.burst(n); }, 30); }, true);
  /* theme change fades instead of flashing */
  if (window.setTheme && document.startViewTransition) { const set = window.setTheme; window.setTheme = t => { if (!ok()) return set(t); try { const v = document.startViewTransition(() => set(t)); v.finished.catch(() => { }); v.ready.catch(() => { }); } catch (e) { set(t); } }; }
})();
