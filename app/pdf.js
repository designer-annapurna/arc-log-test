/* Arc Log: Zero-dependency branded A4 table PDF generator (PDF 1.4, offline-safe).
   Exposes window.ArcPdf = { downloadTrain, downloadDiet, buildPdf }.
   Triggers a direct .pdf file download via Blob — never opens window.print(). */
(() => {
  const PAGE_W = 595.28, PAGE_H = 841.89, M = 36, CW = PAGE_W - M * 2;
  const enc = s => String(s ?? '')
    .replace(/₹/g, 'Rs. ')
    .replace(/[–—]/g, '-')
    .replace(/[·•]/g, ' | ')
    .replace(/×/g, 'x')
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/…/g, '...')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const pdfStr = s => enc(s).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  const safeFile = s => (enc(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'plan').slice(0, 48);

  /* approximate width of Helvetica text in points (conservative so lines never overflow cells) */
  const textW = (txt, size, bold) => {
    let w = 0;
    for (const ch of enc(txt)) {
      if ('ilIj1.,:;|!\'"`'.includes(ch)) w += 0.28;
      else if ('mwMW@%'.includes(ch)) w += 0.84;
      else if (ch >= 'A' && ch <= 'Z') w += 0.67;
      else w += 0.54;
    }
    return w * size * (bold ? 1.07 : 1);
  };
  const wrap = (txt, maxW, size, bold) => {
    const clean = enc(txt);
    if (!clean) return [''];
    const words = clean.split(' '), lines = [];
    let cur = '';
    for (const wd of words) {
      const next = cur ? cur + ' ' + wd : wd;
      if (textW(next, size, bold) <= maxW) cur = next;
      else {
        if (cur) lines.push(cur);
        if (textW(wd, size, bold) > maxW) {
          let part = '';
          for (const ch of wd) {
            if (textW(part + ch, size, bold) > maxW && part) { lines.push(part); part = ch; }
            else part += ch;
          }
          cur = part;
        } else cur = wd;
      }
    }
    if (cur) lines.push(cur);
    return lines.length ? lines : [''];
  };

  function buildPdf(spec) {
    const pages = [];
    let ops = [], y = PAGE_H - M;
    const newPage = () => { if (ops.length) pages.push(ops); ops = []; y = PAGE_H - M; };
    const rgb = hex => {
      const h = hex.replace('#', '');
      return `${(parseInt(h.slice(0, 2), 16) / 255).toFixed(3)} ${(parseInt(h.slice(2, 4), 16) / 255).toFixed(3)} ${(parseInt(h.slice(4, 6), 16) / 255).toFixed(3)}`;
    };
    const rect = (x, yy, w, h, fill, stroke) => {
      if (fill) { ops.push(`${rgb(fill)} rg`); ops.push(`${x.toFixed(2)} ${yy.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`); }
      if (stroke) { ops.push(`0.6 w ${rgb(stroke)} RG`); ops.push(`${x.toFixed(2)} ${yy.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S`); }
    };
    const text = (x, yy, txt, size = 10, bold = false, color = '#111827', align = 'left', maxW = 0) => {
      const s = enc(txt); if (!s) return;
      let tx = x;
      if (align === 'right' && maxW) tx = x + maxW - textW(s, size, bold);
      else if (align === 'center' && maxW) tx = x + (maxW - textW(s, size, bold)) / 2;
      ops.push(`${rgb(color)} rg BT /${bold ? 'F2' : 'F1'} ${size} Tf ${tx.toFixed(2)} ${yy.toFixed(2)} Td (${pdfStr(s)}) Tj ET`);
    };

    const drawHeader = () => {
      const hh = 64;
      rect(M, y - hh, CW, hh, '#111827', null);
      rect(M, y - hh, CW, 3, '#2e9e1e', null);
      text(M + 14, y - 22, 'ARC', 16, true, '#ffffff');
      text(M + 14 + textW('ARC ', 16, true), y - 22, 'LOG', 16, true, '#8ef14a');
      text(M + 14, y - 40, spec.title || 'Plan', 14, true, '#ffffff');
      text(M + 14, y - 54, spec.subtitle || '', 9, false, '#cbd5e1');
      text(M + 14, y - 22, 'Coach: Abhinav Vyas', 10, true, '#ffffff', 'right', CW - 28);
      text(M + 14, y - 35, '@the_abhinav_arc', 8.5, false, '#94a3b8', 'right', CW - 28);
      text(M + 14, y - 54, spec.clientName ? 'Client: ' + spec.clientName : '', 9, true, '#8ef14a', 'right', CW - 28);
      y -= hh + 12;
    };

    const drawNote = note => {
      if (!enc(note)) return;
      const lines = wrap('Coach Note: ' + note, CW - 20, 9, false);
      const nh = lines.length * 12 + 12;
      if (y - nh < M + 28) newPage();
      rect(M, y - nh, CW, nh, '#f0fdf4', '#86efac');
      rect(M, y - nh, 3, nh, '#2e9e1e', null);
      let ty = y - 14;
      lines.forEach((ln, i) => { text(M + 10, ty, ln, 9, i === 0, '#166534'); ty -= 12; });
      y -= nh + 10;
    };

    const drawTable = (cols, rows, opts = {}) => {
      const fs = opts.fontSize || 8.5;
      const lh = opts.lineH || 11.2;
      const padX = 6, padY = 5;
      const headH = 22;

      const drawHead = () => {
        let cx = M;
        rect(M, y - headH, CW, headH, '#1f2937', '#1f2937');
        cols.forEach(c => {
          text(cx + padX, y - 14.5, c.label, 8.5, true, '#ffffff', c.align || 'left', c.w - padX * 2);
          cx += c.w;
        });
        y -= headH;
      };

      if (y - (headH + 24) < M + 28) newPage();
      if (opts.section) {
        text(M, y - 12, opts.section, 10.5, true, '#111827');
        y -= 17;
      }
      drawHead();

      rows.forEach((row, ri) => {
        const isRest = !!row._rest;
        const cells = cols.map((c, ci) => wrap(row.cells ? row.cells[ci] : row[ci], c.w - padX * 2, fs, !!c.bold));
        const maxL = Math.max(1, ...cells.map(a => a.length));
        const rh = maxL * lh + padY * 2;
        if (y - rh < M + 28) { newPage(); drawHead(); }
        const bg = isRest ? '#f1f5f9' : (ri % 2 === 1 ? '#f8fafc' : '#ffffff');
        let cx = M;
        cols.forEach((c, ci) => {
          rect(cx, y - rh, c.w, rh, bg, '#cbd5e1');
          let ty = y - padY - fs + 1;
          cells[ci].forEach(ln => {
            text(cx + padX, ty, ln, fs, !!c.bold || (isRest && ci === 0), isRest ? '#475569' : '#111827', c.align || 'left', c.w - padX * 2);
            ty -= lh;
          });
          cx += c.w;
        });
        y -= rh;
      });
      y -= 12;
    };

    drawHeader();
    if (spec.summaryTable) drawTable(spec.summaryTable.cols, spec.summaryTable.rows, { section: spec.summaryTable.section, fontSize: 9.5, lineH: 13 });
    if (spec.note) drawNote(spec.note);
    (spec.tables || []).forEach(t => drawTable(t.cols, t.rows, t));
    pages.push(ops);

    /* stamp footer on every page */
    const total = pages.length;
    pages.forEach((pOps, idx) => {
      pOps.push(`0.6 w ${rgb('#cbd5e1')} RG ${M} 28 m ${PAGE_W - M} 28 l S`);
      const ft = `Prepared by Abhinav Vyas  |  TEST VERSION  |  ${spec.date || ''}`;
      pOps.push(`${rgb('#64748b')} rg BT /F1 8 Tf ${M} 16 Td (${pdfStr(ft)}) Tj ET`);
      const pg = `Page ${idx + 1} of ${total}`;
      pOps.push(`${rgb('#64748b')} rg BT /F1 8 Tf ${(PAGE_W - M - textW(pg, 8, false)).toFixed(2)} 16 Td (${pdfStr(pg)}) Tj ET`);
    });

    /* assemble PDF 1.4 binary */
    const objs = [];
    const addObj = body => { objs.push(body); return objs.length; };
    const f1 = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    const f2 = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
    const pageIds = [];
    const kids = [];
    const pagesId = objs.length + 1;
    objs.push(''); /* placeholder for /Pages */

    for (const pOps of pages) {
      const stream = pOps.join('\n');
      const cid = addObj(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
      const pid = addObj(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> >> /Contents ${cid} 0 R >>`);
      pageIds.push(pid);
      kids.push(`${pid} 0 R`);
    }
    objs[pagesId - 1] = `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${pageIds.length} >>`;
    const catId = addObj(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);

    let out = '%PDF-1.4\n';
    const offsets = [0];
    objs.forEach((b, i) => {
      offsets.push(out.length);
      out += `${i + 1} 0 obj\n${b}\nendobj\n`;
    });
    const xrefPos = out.length;
    out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
    for (let i = 1; i <= objs.length; i++) out += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
    out += `trailer\n<< /Size ${objs.length + 1} /Root ${catId} 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;

    const bytes = new Uint8Array(out.length);
    for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 0xff;
    return bytes;
  }

  function triggerDownload(bytes, filename) {
    const blob = new Blob([bytes], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 4000);
    return filename;
  }

  function downloadTrain(opts) {
    const bytes = buildPdf({
      title: opts.planName || 'Training Plan',
      subtitle: opts.subtitle || '',
      clientName: opts.clientName || '',
      note: opts.note || '',
      date: opts.date || new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }),
      tables: [{
        section: 'Weekly Training Schedule',
        cols: [
          { label: 'Day', w: 78, bold: true },
          { label: 'Exercise', w: 170 },
          { label: 'Sets & Target', w: 125 },
          { label: 'Note', w: CW - 373 }
        ],
        rows: opts.rows || []
      }]
    });
    return triggerDownload(bytes, `Arc-Log-Training-${safeFile(opts.clientName || opts.planName)}.pdf`);
  }

  function downloadDiet(opts) {
    const tg = opts.targets || {};
    const bytes = buildPdf({
      title: opts.planName || 'Diet Plan',
      subtitle: opts.subtitle || 'Daily Nutrition & Meal Plan',
      clientName: opts.clientName || '',
      note: opts.note || '',
      date: opts.date || new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }),
      summaryTable: {
        section: 'Daily Targets',
        cols: [
          { label: 'Calories', w: CW / 4, align: 'center', bold: true },
          { label: 'Protein', w: CW / 4, align: 'center', bold: true },
          { label: 'Carbs', w: CW / 4, align: 'center', bold: true },
          { label: 'Fat', w: CW / 4, align: 'center', bold: true }
        ],
        rows: [[`${tg.kcal || 0} kcal`, `${tg.p || 0} g`, `${tg.c || 0} g`, `${tg.f || 0} g`]]
      },
      tables: [{
        section: 'Meal Plan Schedule',
        cols: [
          { label: 'Meal & Time', w: 96, bold: true },
          { label: 'Opt', w: 38, align: 'center' },
          { label: 'Food Items & Quantity', w: 244 },
          { label: 'Macros & Note', w: CW - 378 }
        ],
        rows: opts.rows || []
      }]
    });
    return triggerDownload(bytes, `Arc-Log-Diet-${safeFile(opts.clientName || opts.planName)}.pdf`);
  }

  window.ArcPdf = { buildPdf, downloadTrain, downloadDiet };
})();
