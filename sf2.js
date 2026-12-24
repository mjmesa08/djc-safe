/* ======================================================================
   DJC SAFE — School Form 2 (SF2-SHS)
   Same template and same computations as DJC One Click. Used for Save (Excel) and Save (PDF).
   Data "d" comes from the server function getSf2().
   ====================================================================== */
const SF2 = (() => {
  const MN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const MOVE = { 'T/O': 'TO', 'T/I': 'TI', 'LE': 'LE', 'S/O': 'SO', 'S/I': 'SI' }, JOIN = ['TI', 'SI', 'LE'];
  const TRACK = { 'Tech-Pro': 'Technical‑Professional (Tech‑Pro)' };
  const UP = x => String(x || '').toLocaleUpperCase('en');
  const kind = r => MOVE[r] || 'NLPA', sid = s => s.sid || s.lrn;
  const male = s => /^m/i.test(s.sex), female = s => /^f/i.test(s.sex);
  const parse = k => { const p = String(k).split(' '); return [Number(p[1]), MN.indexOf(p[0])]; };

  /** Everything that appears on the form, computed the same way as One Click. */
  function compute(d) {
    const k = d.key, [y, mi] = parse(k), cur = y * 12 + mi, M = d.sf2.months[k] || {}, abs = M.abs || {}, lt = M.lt || {}, rem = d.sf2.remarks || {};
    const off = ((d.shared.calendar || {})[k] || []).map(Number), weeks = []; let w = null;
    for (let i = 1, n = new Date(y, mi + 1, 0).getDate(); i <= n; i++) {
      const dow = new Date(y, mi, i).getDay(); if (dow === 0) continue;
      if (!w || dow === 1) { w = Array(6).fill(null); weeks.push(w); }
      w[dow - 1] = { d: i, cls: dow <= 5 && !off.includes(i) };
    }
    const when = r => { const m = r && r.reason && String(r.date || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? { m: Number(m[1]) * 12 + Number(m[2]) - 1, d: Number(m[3]) } : null; };
    const joins = r => JOIN.includes(kind(r.reason));
    const listed = s => { const r = rem[sid(s)], t = when(r); return !t || (joins(r) ? cur >= t.m : cur <= t.m); };
    const counted = (s, day) => { const r = rem[sid(s)], t = when(r); return !t || t.m !== cur || (joins(r) ? day >= t.d : day < t.d); };
    const days = []; weeks.forEach(x => x.forEach(c => { if (c && c.cls) days.push(c.d); }));
    const isAbs = (s, day) => (abs[sid(s)] || []).includes(day), isLate = (s, day) => !isAbs(s, day) && (lt[sid(s)] || []).includes(day);
    const per = {};
    const group = f => {
      const list = d.students.filter(s => f(s) && listed(s)).sort((a, b) => a.name.localeCompare(b.name));
      let absent = 0, present = 0, cons = 0;
      list.forEach(s => {
        const cd = days.filter(x => counted(s, x)), a = cd.filter(x => isAbs(s, x)).length;
        const whole = weeks.some(wk => { const cl = wk.slice(0, 5).filter(c => c && c.cls && counted(s, c.d)); return cl.length >= 4 && cl.every(c => isAbs(s, c.d)); });
        per[sid(s)] = { counted: cd.length, absent: a, present: cd.length - a }; absent += a; present += cd.length - a; if (whole) cons++;
      });
      return { list, absent, present, cons, ada: days.length ? present / days.length : 0,
        onRoll: days.map(x => list.filter(s => counted(s, x)).length), perDay: days.map(x => list.filter(s => counted(s, x) && !isAbs(s, x)).length) };
    };
    const m = group(male), f = group(female);
    const all = { absent: m.absent + f.absent, present: m.present + f.present, ada: m.ada + f.ada, perDay: days.map((_, i) => m.perDay[i] + f.perDay[i]) };
    const mk = () => ({ NLPA: { M: 0, F: 0 }, TO: { M: 0, F: 0 }, TI: { M: 0, F: 0 }, LE: { M: 0, F: 0 }, SO: { M: 0, F: 0 }, SI: { M: 0, F: 0 } }), month = mk(), cum = mk(), en = { M: 0, F: 0 };
    d.students.forEach(s => {
      const r = rem[sid(s)], t = when(r), sx = female(s) ? 'F' : male(s) ? 'M' : ''; if (!sx) return;
      if (!(r && r.reason && joins(r))) en[sx]++;
      if (t) { const q = kind(r.reason); if (t.m === cur) month[q][sx]++; if (t.m <= cur) cum[q][sx]++; }
    });
    const pct = (a, b) => b > 0 ? a / b * 100 : 0, reg = { M: m.list.length, F: f.list.length };
    const jn = x => cum.LE[x] + cum.TI[x] + cum.SI[x], pE = { M: Math.min(100, pct(reg.M, en.M + jn('M'))), F: Math.min(100, pct(reg.F, en.F + jn('F'))) }; pE.T = (pE.M + pE.F) / 2;
    const pA = { M: pct(m.ada, reg.M), F: pct(f.ada, reg.F), T: pct(all.ada, reg.M + reg.F) };

    const y1 = Number((String(d.school.schoolYear).match(/\d{4}/) || [y])[0]);
    const beg = /^[A-Z][a-z]+ \d{4}$/.test(d.school.attBegin || '') ? d.school.attBegin : 'June ' + y1;
    const [by, bm] = parse(beg), ix = cur - (by * 12 + bm);
    const term = (d.shared.terms || {})[k] || (ix < 3 ? 'FIRST' : ix < 6 ? 'SECOND' : 'THIRD');
    const R = Math.round, sc = d.school, mName = UP(k.split(' ')[0]);
    const val = { F3: UP(sc.school), V3: sc.schoolId, AF3: UP(sc.district), AV3: UP(sc.division), BE3: UP(sc.region), F5: term, V5: sc.schoolYear, AF5: sc.grade,
      AV5: (TRACK[sc.track] || sc.track || '') + (sc.cluster ? ' - ' + sc.cluster : ''), F7: UP(sc.section), AV7: mName, AZ119: mName, BD117: days.length,
      AZ120: '* Enrolment as of 1st Friday of the class (' + beg.split(' ')[0] + ')', BE120: en.M, BG120: en.F, BH120: en.M + en.F,
      BE122: cum.LE.M, BG122: cum.LE.F, BH122: cum.LE.M + cum.LE.F, BE126: reg.M, BG126: reg.F, BH126: reg.M + reg.F,
      BE130: R(pE.M), BG130: R(pE.F), BH130: R(pE.T), BE134: R(m.ada), BG134: R(f.ada), BH134: R(all.ada), BE136: R(pA.M), BG136: R(pA.F), BH136: R(pA.T),
      BE137: m.cons, BG137: f.cons, BH137: m.cons + f.cons, BE138: month.NLPA.M, BG138: month.NLPA.F, BH138: month.NLPA.M + month.NLPA.F,
      BE140: month.TO.M, BG140: month.TO.F, BH140: month.TO.M + month.TO.F, BE143: month.TI.M, BG143: month.TI.F, BH143: month.TI.M + month.TI.F,
      BA147: UP(sc.adviser), BA153: UP(sc.schoolHead), AI154: '' };
    const remark = s => {
      const r = rem[sid(s)], t = when(r); if (!r || !r.reason || (t && joins(r) && t.m < cur)) return ['', ''];
      const p = String(r.date || '').match(/^(\d{4})-(\d{2})-(\d{2})/), base = MOVE[r.reason] ? r.reason : 'NLPA (' + r.reason + ')';
      return [base + (r.note && (MOVE[r.reason] || r.reason === 'f') ? ' – ' + r.note : ''), p ? p[2] + '/' + p[3] + '/' + p[1] : ''];
    };
    let wk = weeks.filter(x => x.slice(0, 5).some(Boolean)); while (wk.length < 5) wk.push(Array(6).fill(null)); wk = wk.slice(0, 5);
    const cols = {}; SF2_SPEC.dayCols.forEach((c, j) => { cols[c.c] = wk[Math.floor(j / 6)][j % 6] || { d: 0, cls: false }; });
    return { m, f, all, days, per, val, remark, cols, counted, isAbs, isLate };
  }

  const GREY = '#d9d9d9';
  /** One list of rows for both outputs, so the Excel file and the PDF always say the same thing. */
  function layout(d) {
    const C = compute(d), SP = SF2_SPEC, rows = [];
    const cell = (x, o) => Object.assign({ c: x.c, cs: x.cs, rs: x.rs, s: x.s, v: x.v == null ? '' : x.v }, o);
    const add = (spec, fn, type, extra) => rows.push(Object.assign({ h: spec.h, type, cells: spec.cells.map(x => cell(x, fn(x) || {})) }, extra));
    const fixed = x => C.val[x.a] !== undefined ? { v: C.val[x.a] } : null;
    SP.hdr.forEach(r => add(r, x => (r.r === 10 || r.r === 11) && C.cols[x.c] ? (C.cols[x.c].cls ? { v: r.r === 10 ? C.cols[x.c].d : x.v, box: 1 } : { v: r.r === 10 ? '' : x.v, bg: GREY, box: 1 }) : fixed(x), 'fixed'));
    const student = (spec, s, i, g) => add(spec, x => {
      const p = C.per[sid(s)], c = C.cols[x.c];
      if (x.c === 1) return { v: i + 1 };
      if (x.c === 3) return { v: UP(s.name), name: 1 };
      if (c) return !c.cls || !C.counted(s, c.d) ? { v: '', bg: GREY, box: 1 } : { v: C.isAbs(s, c.d) ? 'X' : C.isLate(s, c.d) ? 'L' : '', box: 1, day: c.d };
      if (x.c === 52) return { v: p.absent, bold: 1, f: 'abs' };
      if (x.c === 54) return { v: p.present, bold: 1, f: 'pres', n: p.counted };
      if (x.c === 56) return { v: '', rem: C.remark(s) };
    }, 'student', { g });
    const total = (spec, t, count, g) => add(spec, x => {
      const c = C.cols[x.c];
      if (x.c === 1) return { v: count, f: 'count' };
      if (c) { const j = C.days.indexOf(c.d); return c.cls ? { v: t.perDay[j], box: 1, f: 'day', n: t.onRoll ? t.onRoll[j] : 0 } : { v: '', bg: GREY, box: 1 }; }
      if (x.c === 52) return { v: t.absent, bold: 1, f: 'sumA' };
      if (x.c === 54) return { v: t.present, bold: 1, f: 'sumP' };
      if (x.c === 56) return { v: Math.round(t.ada), big: 1 };
    }, 'total', { g });
    C.m.list.forEach((s, i) => student(SP.stu, s, i, 'M')); total(SP.tm, C.m, C.m.list.length, 'M');
    C.f.list.forEach((s, i) => student(SP.stuF, s, i, 'F')); total(SP.tf, C.f, C.f.list.length, 'F');
    total(SP.tc, C.all, C.m.list.length + C.f.list.length, 'T');
    SP.bot.forEach(r => add(r, fixed, 'fixed', { bot: 1 }));
    return { rows, C };
  }

  const CSS = `.sf2-sheet{background:#fff;color:#000;font-family:Arial,sans-serif;font-size:10px;position:relative}
.sf2-logos{position:absolute;left:6px;right:8px;top:3px;display:flex;align-items:center;gap:6px;z-index:2}.sf2-logos img{height:44px}.sf2-logos img.dp{margin-left:auto;height:34px}
.sf2t{border-collapse:collapse;table-layout:fixed;background:#fff}.sf2t td{padding:0 1px;overflow:hidden;box-sizing:border-box;line-height:1.05;word-break:break-word;color:#000}
.rm2{display:flex;align-items:stretch;min-height:19px;height:100%}.rm2 .rr{flex:1 1 62%;display:flex;flex-direction:column;justify-content:center;padding:0 2px;font-size:8px;line-height:1.1;text-align:left}
.rm2 .rdd{flex:0 0 36%;border-left:1px solid #000;display:flex;align-items:center;justify-content:center;font-size:9px}`;
  const IMG = ['assets/sf2-deped-seal.png', 'assets/logo.png', 'assets/sf2-deped.png'];
  const dataUrl = u => fetch(u).then(r => { if (!r.ok) throw new Error('Missing file: ' + u); return r.blob(); }).then(b => new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = no; f.readAsDataURL(b); }));

  function html(d, imgs) {
    const SP = SF2_SPEC, tw = SP.colpx.reduce((a, b) => a + b, 0), nm = n => 'font-size:' + (n > 34 ? 7 : n > 30 ? 8 : n > 25 ? 9.5 : 11) + 'px;padding-left:2px;';
    const body = layout(d).rows.map(r => `<tr${r.bot ? ' class="bot"' : ''} style="height:${r.h}px">` + r.cells.map(x => {
      const css = (x.bg ? 'background:' + x.bg + ';' : '') + (x.box ? 'border-left:1px solid #000;border-right:1px solid #000;' + (r.type === 'student' ? 'border-top:1px solid #000;border-bottom:1px solid #000;' : '') : '') +
        (x.name ? nm(String(x.v).length) : '') + (x.bold || x.v === 'L' && x.day ? 'font-weight:700;' : '') + (x.big ? 'font-size:15px;font-weight:700;text-align:center;' : '') + (x.rem ? 'padding:0;' : '');
      return `<td colspan="${x.cs}" rowspan="${x.rs}" style="${SP.styles[x.s]}${css}">${x.rem ? `<div class="rm2"><div class="rr">${esc(x.rem[0])}</div><div class="rdd">${esc(x.rem[1])}</div></div>` : esc(x.v).replace(/\n/g, '<br>')}</td>`;
    }).join('') + '</tr>').join('');
    imgs = imgs || IMG;
    return `<div class="sf2-sheet" style="width:${tw}px"><div class="sf2-logos"><img src="${imgs[0]}"><img src="${imgs[1]}"><img class="dp" src="${imgs[2]}"></div>
    <table class="sf2t" style="width:${tw}px"><colgroup>${SP.colpx.map(w => `<col style="width:${w}px">`).join('')}</colgroup><tbody>${body}</tbody></table></div>`;
  }

  function download(blob, name) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  }
  const fileName = d => ('SF2_' + d.school.section + '_' + d.key).replace(/[^\w-]+/g, '_');

  /** A4 landscape PDF. Long classes continue on the next page and rows are never cut. */
  async function pdfBlob(d) {
    const imgs = await Promise.all(IMG.map(dataUrl));
    const wrap = document.createElement('div'); wrap.style.cssText = 'position:absolute;left:-30000px;top:0;background:#fff';
    wrap.innerHTML = '<style>' + CSS + '</style>' + html(d, imgs); document.body.appendChild(wrap);
    try {
      const el = wrap.lastElementChild, box = el.getBoundingClientRect(), W = Math.ceil(box.width), H = Math.ceil(box.height);
      const cuts = [...el.querySelectorAll('tr:not(.bot)')].map(r => Math.round(r.getBoundingClientRect().bottom - box.top));
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><foreignObject width="${W}" height="${H}"><div xmlns="http://www.w3.org/1999/xhtml"><style>${CSS.replace(/</g, '&lt;')}</style>${new XMLSerializer().serializeToString(el)}</div></foreignObject></svg>`;
      const img = new Image(); await new Promise((ok, no) => { img.onload = ok; img.onerror = () => no(new Error('render')); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
      const S_ = 2, PW = 842, PH = 595, mg = 14, sc = (PW - 2 * mg) / W, pageH = (PH - 2 * mg) / sc, pages = [];
      for (let pos = 0; pos < H - 1;) {
        const lim = pos + pageH, fit = cuts.filter(v => v > pos + 20 && v <= lim), end = lim >= H ? H : fit.length ? fit[fit.length - 1] : lim;
        const cv = document.createElement('canvas'); cv.width = W * S_; cv.height = Math.max(1, Math.round((end - pos) * S_));
        const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.scale(S_, S_); g.drawImage(img, 0, -pos, W, H);
        const bin = atob(cv.toDataURL('image/jpeg', .93).split(',')[1]), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
        pages.push({ u, w: cv.width, h: cv.height, pw: W * sc, ph: (end - pos) * sc }); pos = end;
      }
      const enc = new TextEncoder(), parts = [], offs = []; let len = 0;
      const put = x => { const u = typeof x === 'string' ? enc.encode(x) : x; parts.push(u); len += u.length; }, obj = (n, b) => { offs[n] = len; put(n + ' 0 obj\n' + b + '\nendobj\n'); };
      put('%PDF-1.4\n'); obj(1, '<< /Type /Catalog /Pages 2 0 R >>'); obj(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => 3 + i * 3 + ' 0 R').join(' ')}] >>`);
      pages.forEach((p, i) => {
        const o = 3 + i * 3, ct = `q ${p.pw.toFixed(2)} 0 0 ${p.ph.toFixed(2)} ${((PW - p.pw) / 2).toFixed(2)} ${(PH - mg - p.ph).toFixed(2)} cm /Im0 Do Q`;
        obj(o, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /XObject << /Im0 ${o + 2} 0 R >> >> /Contents ${o + 1} 0 R >>`);
        obj(o + 1, `<< /Length ${ct.length} >>\nstream\n${ct}\nendstream`);
        offs[o + 2] = len; put(`${o + 2} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.u.length} >>\nstream\n`); put(p.u); put('\nendstream\nendobj\n');
      });
      const n = 3 + pages.length * 3, xr = len;
      put(`xref\n0 ${n}\n0000000000 65535 f \n` + offs.slice(1).map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<< /Size ${n} /Root 1 0 R >>\nstartxref\n${xr}\n%%EOF`);
      return new Blob(parts, { type: 'application/pdf' });
    } finally { wrap.remove(); }
  }

  /* CSS text of the template → ExcelJS style */
  function xlStyle(css, x, r) {
    const p = {}; css.split(';').forEach(t => { const i = t.indexOf(':'); if (i > 0) p[t.slice(0, i).trim()] = t.slice(i + 1).trim(); });
    const hex = v => { const m = String(v).match(/#([0-9a-f]{6}|[0-9a-f]{3})\b/i); return m ? 'FF' + (m[1].length === 3 ? m[1].replace(/./g, '$&$&') : m[1]).toUpperCase() : null; };
    const line = v => { const m = String(v || '').match(/([\d.]+)px\s+(\w+)/); if (!m || m[2] === 'none' || !Number(m[1])) return undefined; return { style: m[2] === 'dashed' ? 'dashed' : m[2] === 'dotted' ? 'dotted' : m[2] === 'double' ? 'double' : Number(m[1]) >= 3 ? 'thick' : Number(m[1]) >= 1.5 ? 'medium' : 'thin' }; };
    const border = {}; ['top', 'left', 'bottom', 'right'].forEach(k => { const l = line(p['border-' + k]); if (l) border[k] = l; });
    const thin = { style: 'thin' }; if (x.box) { border.left = border.right = thin; if (r.type === 'student') border.top = border.bottom = thin; }
    const px = x.big ? 15 : x.name ? 11 : parseFloat(p['font-size']) * (/pt/.test(p['font-size']) ? 4 / 3 : 1) || 10, va = p['vertical-align'], fill = x.bg || p.background;
    const st = { font: { name: 'Arial', size: Math.round(px * .75 * 2) / 2, bold: !!(x.bold || x.big || (x.day && x.v === 'L') || /bold|[6-9]00/.test(p['font-weight'] || '')), italic: p['font-style'] === 'italic' },
      alignment: { horizontal: x.big ? 'center' : /center|right|left/.test(p['text-align']) ? p['text-align'] : 'left', vertical: va === 'top' ? 'top' : va === 'bottom' ? 'bottom' : 'middle' }, border };
    const t = String(x.v), big = t.length > 40 && r.type === 'fixed' && !r.bot;
    if (r.type !== 'fixed' || x.box || (t.length <= (r.bot ? 16 : 26) && !t.includes('\n'))) st.alignment.shrinkToFit = true; else st.alignment.wrapText = true;
    if (big && px > 12 && px < 19) st.font.size = 8; // long school name: two lines
    if (fill && hex(fill)) st.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: hex(fill) } };
    return st;
  }

  async function excelBlob(d) {
    if (!window.ExcelJS) await loadScript('https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js');
    const imgs = await Promise.all(IMG.map(dataUrl)), SP = SF2_SPEC, { rows, C } = layout(d);
    const wb = new ExcelJS.Workbook(); wb.creator = 'DJC SAFE';
    const ws = wb.addWorksheet('SF2 ' + d.key, { views: [{ showGridLines: false }], pageSetup: { paperSize: 9, orientation: 'landscape', horizontalCentered: true, margins: { left: .2, right: .2, top: .2, bottom: .2, header: 0, footer: 0 } } });
    const WIDE = 1.06, tot = SP.colpx.reduce((a, b) => a + b, 0) * WIDE; // a little wider than the PDF: Excel adds padding inside cells
    SP.colpx.forEach((w, i) => ws.getColumn(i + 1).width = Math.max(.5, w * WIDE / 7));
    const scale = Math.floor(11.29 * 96 / tot * 92), page = 7.8 * 96 / scale * 100, sum = a => a.reduce((x, r) => x + r.h, 0);
    ws.pageSetup.scale = scale;
    let used = 0; const top = rows.filter(r => !r.bot); top.forEach(r => { used = used + r.h > page ? r.h : used + r.h; });
    if (used + sum(rows.filter(r => r.bot)) > page) ws.getRow(top.length).addPageBreak();
    const at = {}; rows.forEach((r, i) => { if (r.g) { const o = at[r.g] = at[r.g] || { a: 0, b: 0, t: 0 }; if (r.type === 'student') { o.a = o.a || i + 1; o.b = i + 1; } else o.t = i + 1; } });
    const L = c => ws.getColumn(c).letter;
    rows.forEach((r, i) => {
      const n = i + 1, row = ws.getRow(n); row.height = r.h * .75;
      r.cells.forEach(x => {
        const g = at[r.g], col = L(x.c), day = SP.dayCols.map(q => q.c), rng = L(Math.min(...day)) + n + ':' + L(Math.max(...day)) + n;
        let v = x.rem ? (x.rem[0] || x.rem[1] ? (x.rem[0] + '  ' + x.rem[1]).trim() : '') : x.v, f = '';
        if (x.f === 'abs') f = `COUNTIF(${rng},"X")`;
        else if (x.f === 'pres') f = `${x.n}-${L(52)}${n}`;
        else if (r.g === 'T' && x.f) f = `${col}${at.M.t}+${col}${at.F.t}`;
        else if (x.f && g && g.a) f = x.f === 'day' ? `${x.n}-COUNTIF(${col}${g.a}:${col}${g.b},"X")` : x.f === 'count' ? `COUNTA(${L(3)}${g.a}:${L(3)}${g.b})` : `SUM(${col}${g.a}:${col}${g.b})`;
        const st = xlStyle(SP.styles[x.s] || '', x, r);
        for (let a = 0; a < x.rs; a++) for (let b = 0; b < x.cs; b++) ws.getCell(n + a, x.c + b).style = st;
        if (x.cs > 1 || x.rs > 1) ws.mergeCells(n, x.c, n + x.rs - 1, x.c + x.cs - 1);
        ws.getCell(n, x.c).value = f ? { formula: f, result: x.v } : v === '' ? null : v;
      });
    });
    const px = SP.colpx.map(w => w * WIDE), xOf = p => { let c = 0; while (c < px.length - 1 && p >= px[c]) p -= px[c++]; return c + p / px[c]; };
    [[6, 44, 44], [56, 44, 44], [tot - 8 - 67, 67, 34]].forEach(([left, w, h], i) => ws.addImage(wb.addImage({ base64: imgs[i], extension: 'png' }), { tl: { col: xOf(left), row: .1 }, ext: { width: w, height: h }, editAs: 'absolute' }));
    ws.pageSetup.printArea = 'A1:' + L(px.length) + rows.length;
    return new Blob([await wb.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  return { compute, html, CSS, pdfBlob, excelBlob, fileName, download };
})();