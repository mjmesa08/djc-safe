/*
 * DJC PRINT
 * One print window for every DJC project (One Click, GAMEHub, ELECT, SAFE, TRACK).
 *
 * How it works
 *   1. The project prepares its form as usual and calls window.print().
 *   2. This file takes a copy of what would be printed and opens the DJC Print window.
 *   3. The user picks the paper, orientation, fit, edge and color. The preview shows the real result.
 *   4. The pages are drawn at the exact paper size, with no browser margin.
 *
 * Optional, before window.print():
 *   DJCPrint.next({ fit: 'actual', trim: false, name: 'ID cards' });
 */
(function () {
  'use strict';

  const PAPERS = {
    A4: { label: 'A4 (210 × 297 mm)', w: 210, h: 297 },
    LETTER: { label: 'Letter / Short (8.5 × 11 in)', w: 215.9, h: 279.4 },
    FOLIO: { label: 'Folio / Long (8.5 × 13 in)', w: 215.9, h: 330.2 },
    LEGAL: { label: 'Legal (8.5 × 14 in)', w: 215.9, h: 355.6 },
    A5: { label: 'A5 (148 × 210 mm)', w: 148, h: 210 },
    A3: { label: 'A3 (297 × 420 mm)', w: 297, h: 420 },
    CUSTOM: { label: 'Custom size…', w: 210, h: 297 }
  };

  const FITS = {
    fill: ['Fill the page', 'Uses the whole paper. Long lists continue on the next page.'],
    stretch: ['Stretch to all 4 edges', 'Every page touches all four edges, even a short form.'],
    width: ['Fit all columns on 1 page', 'Full width and the original shape. Rows continue on the next page.'],
    page: ['Fit everything on 1 page', 'The whole form on one sheet, original shape.'],
    actual: ['Actual size (100%)', 'For IDs and answer sheets that must keep their real size.']
  };

  const PX_PER_MM = 96 / 25.4;
  const MAX_STRETCH = 1.35;      // "Fill the page" never changes the shape more than this
  const MIN_ROW_SQUEEZE = 0.78;  // rows may become this much shorter to save an almost empty page
  const HAIRLINE_MM = 0.3;        // keeps the outer border line of a form on the paper
  const MAX_ROW_GROWTH = 5;     // rows of a short table may become this much taller to reach the bottom edge
  const STORE = 'djc-print';

  const nativePrint = window.print.bind(window);
  let nextHints = {};
  let current = null;

  /* ---------- small helpers ---------- */

  /** Real-size cards use the paper exactly; other forms stay a hair inside it. */
  const edgeOf = options => options.fit === 'actual' ? options.edge : Math.max(options.edge, HAIRLINE_MM);

  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

  function make(tag, attributes, html) {
    const element = document.createElement(tag);
    Object.entries(attributes || {}).forEach(([key, value]) => element.setAttribute(key, value));
    if (html != null) element.innerHTML = html;
    return element;
  }

  function readSaved() {
    try {
      return JSON.parse(localStorage.getItem(STORE)) || {};
    } catch (error) {
      return {};
    }
  }

  function save(options) {
    try {
      localStorage.setItem(STORE, JSON.stringify({ color: options.color, edge: options.edge }));
    } catch (error) {
      /* private browsing: the choice is simply not remembered */
    }
  }

  /* ---------- 1. copy the styles, as the printer would see them ---------- */

  /** "body" and "html" become <djc-body> and <djc-html>, so each printed page can have its own copy. */
  function renameRoot(selector) {
    return selector
      .replace(/:root/g, 'djc-html')
      .replace(/(^|[\s>+~,(])(html|body)(?=$|[\s>+~,.:#[)])/g, '$1djc-$2');
  }

  function toMm(text) {
    const match = /^([\d.]+)(mm|cm|in|pt|px)$/.exec(String(text).trim());
    if (!match) return null;
    const unit = { mm: 1, cm: 10, in: 25.4, pt: 25.4 / 72, px: 1 / PX_PER_MM };
    return Number(match[1]) * unit[match[2]];
  }

  function readPageRule(rule, pages) {
    const name = (rule.selectorText || '').trim();
    const page = pages[name] || (pages[name] = {});
    const size = rule.style.getPropertyValue('size').trim().toLowerCase();
    if (size) {
      const words = size.split(/\s+/);
      const lengths = words.map(toMm).filter(value => value != null);
      const named = words.find(word => PAPERS[word.toUpperCase()]);
      if (named) Object.assign(page, { w: PAPERS[named.toUpperCase()].w, h: PAPERS[named.toUpperCase()].h });
      if (lengths.length) Object.assign(page, { w: lengths[0], h: lengths[1] || lengths[0] });
      if (words.includes('landscape')) {
        page.w = page.w || 210;
        page.h = page.h || 297;
        [page.w, page.h] = [Math.max(page.w, page.h), Math.min(page.w, page.h)];
      }
    }
    const side = toMm(rule.style.getPropertyValue('margin-left') || rule.style.getPropertyValue('margin'));
    if (side != null) page.margin = side;
  }

  function collectStyles() {
    const pages = {};
    const links = [];
    const walk = rules => {
      let css = '';
      for (const rule of rules) {
        if (rule instanceof CSSPageRule) {
          readPageRule(rule, pages);
        } else if (rule instanceof CSSMediaRule) {
          const media = rule.media.mediaText;
          if (/\bprint\b/.test(media) && !/not\s+print/.test(media)) {
            const rest = media.replace(/\b(only\s+)?print\b(\s+and\s+)?/g, '').trim();
            css += rest ? `@media ${rest}{${walk(rule.cssRules)}}` : walk(rule.cssRules);
          } else if (!/\bscreen\b/.test(media)) {
            css += `@media ${media}{${walk(rule.cssRules)}}`;
          }
        } else if (rule instanceof CSSStyleRule) {
          css += rule.cssText.replace(rule.selectorText, () => renameRoot(rule.selectorText)) + '\n';
        } else if (rule.cssRules && rule instanceof CSSSupportsRule) {
          css += `@supports ${rule.conditionText}{${walk(rule.cssRules)}}`;
        } else if (!(rule instanceof CSSKeyframesRule)) {
          css += rule.cssText + '\n';
        }
      }
      return css;
    };

    let css = '';
    for (const sheet of document.styleSheets) {
      if (sheet.disabled || (sheet.ownerNode && sheet.ownerNode.id === 'djcPrintStyle')) continue;
      try {
        css += walk(sheet.cssRules);
      } catch (error) {
        if (sheet.href) links.push(sheet.href); // for example Google Fonts
      }
    }
    return { css, links, pages };
  }

  /* ---------- 2. copy the form ---------- */

  function copyBody() {
    const live = document.body;
    const copy = live.cloneNode(true);
    const liveFields = live.querySelectorAll('input, select, textarea');
    copy.querySelectorAll('input, select, textarea').forEach((field, i) => {
      const source = liveFields[i];
      if (field.tagName === 'SELECT') {
        [...field.options].forEach((option, n) => option.toggleAttribute('selected', source.options[n].selected));
      } else if (field.tagName === 'TEXTAREA') {
        field.textContent = source.value;
      } else {
        field.setAttribute('value', source.value);
        field.toggleAttribute('checked', source.checked);
      }
    });
    const liveCanvases = live.querySelectorAll('canvas');
    copy.querySelectorAll('canvas').forEach((canvas, i) => {
      try {
        const source = liveCanvases[i];
        const box = source.getBoundingClientRect();
        const image = make('img', { src: source.toDataURL('image/png'), class: canvas.className });
        image.style.cssText = `width:${box.width}px;height:${box.height}px;${canvas.style.cssText}`;
        canvas.replaceWith(image);
      } catch (error) {
        /* a camera picture from another site cannot be copied */
      }
    });
    copy.querySelectorAll('script, style, link, template, iframe, noscript, video, audio').forEach(node => node.remove());
    return copy;
  }

  function copyOfRoot(source, tag) {
    const copy = document.createElement(tag);
    for (const { name, value } of source.attributes) {
      try {
        copy.setAttribute(name, value);
      } catch (error) {
        /* odd attribute names are not needed for printing */
      }
    }
    return copy;
  }

  /** Everything needed to draw the pages later, even after the project has cleaned its own print area. */
  function capture() {
    window.dispatchEvent(new Event('beforeprint'));
    const title = nextHints.name || (window.djcPrintName && window.djcPrintName()) || document.title;
    const styles = collectStyles();
    const root = copyOfRoot(document.documentElement, 'djc-html');
    const body = copyOfRoot(document.body, 'djc-body');
    const copy = copyBody();
    while (copy.firstChild) body.appendChild(copy.firstChild);
    root.appendChild(body);
    const result = {
      ...styles,
      root,
      title,
      fontSize: getComputedStyle(document.documentElement).fontSize,
      hints: nextHints
    };
    nextHints = {};
    window.dispatchEvent(new Event('afterprint'));
    return result;
  }

  /* ---------- 3. measure the form ---------- */

  const FRAME_CSS = `
    html, body { margin: 0; padding: 0; }
    djc-html, djc-body { display: block !important; position: static !important; width: auto !important; min-width: 0 !important;
      max-width: none !important; height: auto !important; min-height: 0 !important; margin: 0 !important; padding: 0 !important; overflow: visible !important; }
    djc-html, djc-html * { animation: none !important; transition: none !important; }
    #stage { position: absolute; left: 0; top: 0; visibility: hidden; }
    .djcp-sheet { position: relative; overflow: hidden; contain: strict; background: #fff; break-after: page; break-inside: avoid; }
    .djcp-sheet:last-child { break-after: auto; }
    .djcp-strip { position: absolute; overflow: hidden; }
    .djcp-paper { position: absolute; left: 0; top: 0; transform-origin: 0 0; }
    * { text-rendering: geometricPrecision; }
    * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    @media screen {
      body { background: #d9ddd3; }
      #sheets { padding: 24px; display: grid; gap: 24px; justify-content: center; }
      .djcp-sheet { box-shadow: 0 6px 30px rgba(20, 30, 10, .28); }
    }
    @media print {
      #stage { display: none !important; }
      body { zoom: 1 !important; background: none; }
    }`;

  const isWhite = color => /^rgba?\(255, 255, 255(, 1)?\)$/.test(color);
  const isClear = color => color === 'transparent' || /^rgba\(.*, 0\)$/.test(color);

  function isPainted(style) {
    if (!isClear(style.backgroundColor) && !isWhite(style.backgroundColor)) return true;
    if (style.backgroundImage !== 'none') return true;
    return ['Top', 'Right', 'Bottom', 'Left'].some(side =>
      parseFloat(style[`border${side}Width`]) > 0 &&
      style[`border${side}Style`] !== 'none' &&
      !isClear(style[`border${side}Color`]) &&
      !isWhite(style[`border${side}Color`]));
  }

  /** The smallest box around everything that has ink. The empty space around it is not printed. */
  function inkBox(nodes, view) {
    const box = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
    const range = view.document.createRange();
    const add = (rect, clip) => {
      const left = Math.max(rect.left, clip.left);
      const top = Math.max(rect.top, clip.top);
      const right = Math.min(rect.right, clip.right);
      const bottom = Math.min(rect.bottom, clip.bottom);
      if (right - left < 0.3 || bottom - top < 0.3) return;
      box.left = Math.min(box.left, left);
      box.top = Math.min(box.top, top);
      box.right = Math.max(box.right, right);
      box.bottom = Math.max(box.bottom, bottom);
    };
    const visit = (node, clip) => {
      if (node.nodeType === 3) {
        if (!node.data.trim()) return;
        range.selectNodeContents(node);
        for (const rect of range.getClientRects()) add(rect, clip);
        return;
      }
      if (node.nodeType !== 1) return;
      const style = view.getComputedStyle(node);
      if (style.display === 'none' || style.opacity === '0') return;
      const rect = node.getBoundingClientRect();
      const replaced = /^(img|svg|input|select|textarea|image)$/i.test(node.tagName);
      if (replaced || isPainted(style)) add(rect, clip);
      if (replaced) return;
      const inner = style.overflowX === 'hidden' || style.overflowX === 'clip'
        ? {
            left: Math.max(clip.left, rect.left), top: Math.max(clip.top, rect.top),
            right: Math.min(clip.right, rect.right), bottom: Math.min(clip.bottom, rect.bottom)
          }
        : clip;
      node.childNodes.forEach(child => visit(child, inner));
    };
    const everything = { left: -Infinity, top: -Infinity, right: Infinity, bottom: Infinity };
    nodes.forEach(node => visit(node, everything));
    if (box.left === Infinity) return null;
    return { left: box.left, top: box.top, width: box.right - box.left, height: box.bottom - box.top };
  }

  /** Splits the form where the project itself asks for a new page. */
  function findSegments(body, view) {
    const breakAfter = new Set();
    const breakBefore = new Set();
    const hasBreakInside = new Set();
    body.querySelectorAll('*').forEach(element => {
      const style = view.getComputedStyle(element);
      if (style.display === 'none') return;
      const after = /^(page|left|right|always)$/.test(style.breakAfter);
      const before = /^(page|left|right|always)$/.test(style.breakBefore);
      if (after) breakAfter.add(element);
      if (before) breakBefore.add(element);
      if (after || before) {
        for (let up = element.parentElement; up && up !== body.parentElement; up = up.parentElement) hasBreakInside.add(up);
      }
    });

    const segments = [];
    const split = parent => {
      let group = [];
      const close = () => {
        if (group.length) segments.push({ parent, nodes: group });
        group = [];
      };
      parent.childNodes.forEach(node => {
        if (node.nodeType === 3 && !node.data.trim()) return;
        if (node.nodeType !== 1 && node.nodeType !== 3) return;
        if (node.nodeType === 1 && view.getComputedStyle(node).display === 'none') return;
        if (breakBefore.has(node)) close();
        if (hasBreakInside.has(node)) {
          close();
          split(node);
        } else {
          group.push(node);
        }
        if (breakAfter.has(node)) close();
      });
      close();
    };
    split(body);
    return segments;
  }

  /** Places where a long list may continue on the next page without cutting a row or a picture. */
  function findCuts(segment, view) {
    const boxes = [];
    const visit = element => {
      if (element.nodeType !== 1) return;
      const style = view.getComputedStyle(element);
      if (style.display === 'none') return;
      const rect = element.getBoundingClientRect();
      if (!rect.height) return;
      const isLeaf = ![...element.children].some(child => /block|table|flex|grid|list/.test(view.getComputedStyle(child).display));
      const keepWhole = /avoid/.test(style.breakInside) && rect.height < segment.nativeHeight * 0.6;
      if (/^(TR|IMG|SVG)$/i.test(element.tagName) || isLeaf || keepWhole) {
        boxes.push([rect.top - segment.ink.top, rect.bottom - segment.ink.top]);
        return;
      }
      [...element.children].forEach(visit);
    };
    segment.nodes.forEach(visit);
    const cuts = [...new Set(boxes.map(box => box[1]))].sort((a, b) => a - b);
    const safe = cuts.filter(cut => !boxes.some(box => box[0] < cut - 1.5 && box[1] > cut + 1.5));
    const last = safe.length > 4 ? safe.slice(-3, -1) : []; // signatures stay with the last rows
    return safe.filter(cut => !last.includes(cut));
  }

  function findHeads(segment) {
    const heads = [];
    segment.nodes.forEach(node => {
      if (node.nodeType !== 1) return;
      const tables = node.tagName === 'TABLE' ? [node] : [...node.querySelectorAll('table')];
      tables.filter(table => table.tHead && table.tHead.offsetHeight).forEach(table => {
        const head = table.tHead.getBoundingClientRect();
        heads.push({
          top: head.top - segment.ink.top,
          bottom: head.bottom - segment.ink.top,
          end: table.getBoundingClientRect().bottom - segment.ink.top
        });
      });
    });
    return heads;
  }

  function describe(segment, view) {
    segment.cuts = findCuts(segment, view);
    segment.heads = findHeads(segment);
    segment.offset = { x: segment.ink.left - segment.box.left, y: segment.ink.top - segment.box.top };
  }

  function findRows(segment) {
    const all = segment.nodes.filter(node => node.nodeType === 1)
      .flatMap(node => node.tagName === 'TR' ? [node] : [...node.querySelectorAll('tr')]);
    return all
      .filter(row => row.offsetHeight && !row.closest('table').parentElement.closest('table'))
      .map(row => ({ row, height: row.getBoundingClientRect().height, style: row.getAttribute('style') }));
  }

  const setRowHeight = (row, height) => row.style.setProperty('height', height / (row.currentCSSZoom || 1) + 'px', 'important');

  /** Rows keep the height seen in the preview. The text inside gets a hair of space, so the printer cannot make a row taller. */
  function freezeRows(rows) {
    rows.forEach(({ row }) => row.querySelectorAll('*').forEach(element => {
      if (element.style.lineHeight.endsWith('px')) element.style.lineHeight = parseFloat(element.style.lineHeight) * 0.96 + 'px';
    }));
    return rows.map(({ row, height }) => {
      setRowHeight(row, height);
      return { row, height, style: row.getAttribute('style') };
    });
  }

  /** A short table reaches the bottom of the paper with taller rows, so the letters keep their normal shape. */
  function growRows(segment, options, paper, view) {
    if (segment.grown) {
      segment.rows.forEach(({ row, style }) => style == null ? row.removeAttribute('style') : row.setAttribute('style', style));
      segment.grown = false;
    }
    const measureAgain = () => {
      segment.box = segment.first.getBoundingClientRect();
      segment.ink = inkBox(segment.nodes, view);
    };
    if (segment.canGrow) measureAgain();
    if (segment.canGrow && segment.rows.length && /^(fill|stretch)$/.test(options.fit)) {
      const edge = edgeOf(options);
      const target = (paper.h - 2 * edge) / (paper.w - 2 * edge) * segment.ink.width;
      const limit = options.fit === 'fill' ? MAX_ROW_GROWTH : 12;
      const bodyRows = segment.rows.filter(({ row }) => row.parentElement.tagName !== 'THEAD');
      const growing = bodyRows.length ? bodyRows : segment.rows; // the heading keeps its height
      let factor = 1;
      for (let step = 0; step < 7 && target > segment.ink.height * 1.01 && factor < limit; step++) {
        const rowsNow = growing.reduce((sum, item) => sum + item.height * factor, 0);
        factor = Math.min(limit, factor * (1 + (target - segment.ink.height) / rowsNow));
        growing.forEach(({ row, height }) => setRowHeight(row, height * factor));
        segment.grown = true;
        measureAgain();
      }
    }
    describe(segment, view);
  }

  function nativePage(job, segments, view) {
    const first = segments[0] && segments[0].nodes.find(node => node.nodeType === 1);
    let name = '';
    for (let up = first; up && !name; up = up.parentElement) {
      const value = view.getComputedStyle(up).page;
      if (value && value !== 'auto') name = value;
    }
    const inner = first && !name && first.querySelector ? [...first.querySelectorAll('*')].map(el => view.getComputedStyle(el).page).find(v => v && v !== 'auto') : '';
    const page = { ...(job.pages[''] || {}), ...(job.pages[name || inner] || {}) };
    return { w: page.w || 0, h: page.h || 0, margin: page.margin == null ? 10 : page.margin };
  }

  /** Phone or desktop rules are decided once, at the width of the form, so the preview size cannot change the form. */
  function fixMediaRules(view) {
    const walk = rules => [...rules].forEach(rule => {
      if (rule instanceof view.CSSMediaRule && !/^(screen|print)$/.test(rule.media.mediaText)) {
        rule.media.mediaText = view.matchMedia(rule.media.mediaText).matches ? 'all' : 'not all';
      }
      if (rule.cssRules) walk(rule.cssRules);
    });
    for (const sheet of view.document.styleSheets) {
      try {
        walk(sheet.cssRules);
      } catch (error) {
        /* web fonts have no phone or desktop rules */
      }
    }
  }

  /** The printer rounds "normal" line heights differently from the screen. A fixed height keeps both the same. */
  function fixLineHeights(root, stage, view) {
    const heights = {};
    const probe = view.document.createElement('div');
    probe.textContent = 'Hg';
    stage.appendChild(probe);
    const found = [];
    root.querySelectorAll('*').forEach(element => {
      if (element.namespaceURI.endsWith('svg')) return;
      const style = view.getComputedStyle(element);
      if (style.lineHeight === 'normal' && style.display !== 'none') {
        found.push([element, `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`]);
      }
    });
    found.forEach(([, font]) => {
      if (heights[font]) return;
      probe.style.font = font;
      heights[font] = probe.getBoundingClientRect().height + 'px';
    });
    probe.remove();
    found.forEach(([element, font]) => { element.style.lineHeight = heights[font]; });
  }

  async function measure(job, frame) {
    const view = frame.contentWindow;
    const doc = view.document;
    doc.open();
    doc.write('<!DOCTYPE html><html><head><meta charset="utf-8"></head><body><div id="stage"></div><div id="sheets"></div></body></html>');
    doc.close();
    doc.title = job.title;
    doc.documentElement.style.fontSize = job.fontSize;
    doc.head.appendChild(Object.assign(doc.createElement('base'), { href: document.baseURI }));
    job.links.forEach(href => doc.head.appendChild(Object.assign(doc.createElement('link'), { rel: 'stylesheet', href })));
    doc.head.appendChild(Object.assign(doc.createElement('style'), { textContent: job.css }));
    doc.head.appendChild(Object.assign(doc.createElement('style'), { textContent: FRAME_CSS }));

    const declared = { w: 210, h: 297, margin: 10, ...(job.pages[''] || {}) };
    const stage = doc.getElementById('stage');
    const root = doc.importNode(job.root, true);
    stage.appendChild(root);
    let width = (declared.w - 2 * declared.margin) * PX_PER_MM;
    frame.style.width = width + 'px';
    stage.style.width = width + 'px';

    const pictures = [...root.querySelectorAll('img')].map(image => image.decode ? image.decode().catch(() => {}) : null);
    const timeout = new Promise(done => setTimeout(done, 5000));
    await Promise.race([Promise.all([...pictures, doc.fonts.ready]), timeout]);

    const body = root.querySelector('djc-body');
    let segments = findSegments(body, view);
    const native = nativePage(job, segments, view);
    if (native.w && Math.abs((native.w - 2 * native.margin) * PX_PER_MM - width) > 1) {
      width = (native.w - 2 * native.margin) * PX_PER_MM;
      frame.style.width = width + 'px';
      stage.style.width = width + 'px';
      segments = findSegments(body, view);
    }

    fixMediaRules(view);
    fixLineHeights(root, stage, view);
    segments = findSegments(body, view);

    const nativeHeight = ((native.h || 297) - 2 * native.margin) * PX_PER_MM;
    segments = segments.map(segment => {
      const ink = inkBox(segment.nodes, view);
      if (!ink) return null;
      const first = segment.nodes.find(node => node.nodeType === 1) || segment.parent;
      return { ...segment, first, box: first.getBoundingClientRect(), ink, nativeHeight, native };
    }).filter(Boolean);

    // Pages of the same kind (report cards, answer sheets) get the same scale, so front and back match.
    const alike = segments.length > 1 && segments.every(segment =>
      segment.nodes.length === 1 &&
      Math.abs(segment.box.width - segments[0].box.width) < 3 &&
      Math.abs(segment.box.height - segments[0].box.height) < 3);
    if (alike) {
      const left = Math.min(...segments.map(s => s.ink.left - s.box.left));
      const top = Math.min(...segments.map(s => s.ink.top - s.box.top));
      const right = Math.max(...segments.map(s => s.ink.left + s.ink.width - s.box.left));
      const bottom = Math.max(...segments.map(s => s.ink.top + s.ink.height - s.box.top));
      segments.forEach(s => {
        s.ink = { left: s.box.left + left, top: s.box.top + top, width: right - left, height: bottom - top };
      });
    }
    if (job.hints.trim === false) {
      segments.forEach(s => {
        s.ink = { left: s.box.left, top: s.box.top, width: s.box.width, height: s.box.height };
      });
    }
    segments.forEach(segment => {
      segment.isSheet = segments.length > 1 && segment.ink.height <= nativeHeight * 1.06;
      segment.canGrow = !segment.isSheet && job.hints.trim !== false;
      segment.rows = freezeRows(findRows(segment));
      segment.ink = segment.canGrow ? inkBox(segment.nodes, view) : segment.ink;
      describe(segment, view);
    });

    const main = segments[0];
    const aspect = main ? main.ink.width / main.ink.height : 1;
    const landscape = native.w ? native.w > native.h : aspect > 1.05;
    return { view, doc, stage, width, segments, native, landscape };
  }

  /* ---------- 4. plan the pages ---------- */

  function splitRows(segment, room) {
    const parts = [];
    const total = segment.ink.height;
    let position = 0;
    while (position < total - 1 && parts.length < 400) {
      const head = segment.heads.find(h => position >= h.bottom - 1.5 && position < h.end - 2);
      const headHeight = head ? head.bottom - head.top : 0;
      const limit = position + room - headHeight;
      let end = total;
      if (limit < total - 0.5) {
        const fits = segment.cuts.filter(cut => cut > position + 8 && cut <= limit + 0.5);
        end = fits.length ? fits[fits.length - 1] : limit;
      }
      parts.push({ from: position, to: end, head });
      position = end;
    }
    return parts;
  }

  const partHeight = part => part.to - part.from + (part.head ? part.head.bottom - part.head.top : 0);

  /** Returns the pages of one segment: which rows, how large, and where on the paper. */
  function planSegment(segment, options, paper) {
    const edge = edgeOf(options);
    const room = { w: (paper.w - 2 * edge) * PX_PER_MM, h: (paper.h - 2 * edge) * PX_PER_MM };
    const { width, height } = segment.ink;
    const whole = { from: 0, to: height, head: null };
    const across = room.w / width;
    const page = (part, sx, sy, center) => ({
      segment, part, sx, sy,
      x: center ? (room.w - width * sx) / 2 : 0,
      y: center ? Math.max(0, (room.h - partHeight(part) * sy) / 2) : 0
    });

    if (options.fit === 'actual') {
      const fitsOnce = segment.isSheet || height <= room.h + 4;
      const parts = fitsOnce ? [whole] : splitRows(segment, room.h);
      return parts.map(part => page(part, 1, 1, fitsOnce && segment.isSheet));
    }
    if (options.fit === 'page') {
      const scale = Math.min(across, room.h / height);
      return [page(whole, scale, scale, true)];
    }

    const downOnce = room.h / height;
    const change = downOnce / across;
    if (options.fit === 'stretch' && (segment.isSheet || change >= MIN_ROW_SQUEEZE)) return [page(whole, across, downOnce)];

    if (options.fit === 'width') {
      return splitRows(segment, room.h / across).map(part => page(part, across, across));
    }

    if (segment.isSheet || (change >= MIN_ROW_SQUEEZE && change <= MAX_STRETCH)) {
      if (change >= 1 / MAX_STRETCH && change <= MAX_STRETCH) return [page(whole, across, downOnce)];
      const scale = Math.min(across, downOnce);
      return [page(whole, scale, scale, true)];
    }
    if (change > MAX_STRETCH) return [page(whole, across, across)];

    // A long list: use the full width, and make the rows a little shorter if that saves a page.
    let down = across;
    let parts = splitRows(segment, room.h / down);
    for (let trial = across; trial >= across * MIN_ROW_SQUEEZE; trial *= 0.99) {
      const fewer = splitRows(segment, room.h / trial);
      if (fewer.length < parts.length) {
        parts = fewer;
        down = trial;
        break;
      }
    }
    return parts.map((part, i) => {
      const fillsPage = room.h / partHeight(part);
      const limit = options.fit === 'stretch' ? Infinity : down * (i === parts.length - 1 ? 1.12 : 1.25);
      return page(part, across, fillsPage <= limit ? fillsPage : down);
    });
  }

  /* ---------- 5. draw the pages ---------- */

  function cloneSegment(segment, doc, width) {
    const nodes = segment.nodes.map(node => node.cloneNode(true));
    const marker = nodes[segment.nodes.indexOf(segment.first)] || nodes[0];
    let inside = nodes;
    for (let up = segment.parent; up && up.id !== 'stage'; up = up.parentElement) {
      const shell = up.cloneNode(false);
      inside.forEach(node => shell.appendChild(node));
      inside = [shell];
    }
    const paper = doc.createElement('div');
    paper.className = 'djcp-paper';
    paper.style.width = width + 'px';
    inside.forEach(node => paper.appendChild(node));
    return { paper, marker };
  }

  function keepPictureShape(paper, sx, sy, sheetWidth) {
    if (Math.abs(sx / sy - 1) < 0.02) return;
    const x = Math.min(sx, sy) / sx;
    const y = Math.min(sx, sy) / sy;
    paper.querySelectorAll('img, svg').forEach(picture => {
      if (picture.parentElement.closest('svg')) return;
      const isSmall = picture.getBoundingClientRect().width < sheetWidth * 0.4;
      if (isSmall && !picture.style.transform) picture.style.transform = `scale(${x}, ${y})`;
    });
  }

  function draw(state) {
    const { doc, segments, width } = state.form;
    const { options } = state;
    const paper = paperSize(options);
    const holder = doc.getElementById('sheets');
    holder.textContent = '';
    let rule = doc.getElementById('pageRule');
    if (!rule) {
      rule = doc.createElement('style');
      rule.id = 'pageRule';
      doc.head.appendChild(rule);
    }
    rule.textContent = `@page { size: ${paper.w}mm ${paper.h}mm; margin: 0; }
      .djcp-sheet { width: ${paper.w}mm; height: ${paper.h - 0.05}mm; }`;

    const { view } = state.form;
    segments.filter(segment => segment.canGrow).forEach(segment => growRows(segment, options, paper, view));
    const placed = [];
    segments.flatMap(segment => planSegment(segment, options, paper)).forEach(page => {
      const { segment, part, sx, sy } = page;
      const sheet = doc.createElement('div');
      sheet.className = 'djcp-sheet';
      const edge = edgeOf(options) * PX_PER_MM;
      let y = edge + page.y;
      const strips = part.head ? [{ from: part.head.top, to: part.head.bottom }, part] : [part];
      strips.forEach(strip => {
        const box = doc.createElement('div');
        box.className = 'djcp-strip';
        const height = (strip.to - strip.from) * sy;
        box.style.cssText = `left:${edge + page.x}px;top:${y}px;width:${segment.ink.width * sx + 0.6}px;height:${height + 0.6}px`;
        const { paper: content, marker } = cloneSegment(segment, doc, width);
        box.appendChild(content);
        sheet.appendChild(box);
        placed.push({ box, content, marker, segment, from: strip.from, sx, sy });
        y += height;
      });
      holder.appendChild(sheet);
    });

    // All pages are in place: read every position first, then move them (much faster for a whole class).
    const zoom = parseFloat(doc.body.style.zoom) || 1;
    placed.forEach(item => {
      const mark = item.marker.nodeType === 1 ? item.marker : item.content;
      const a = mark.getBoundingClientRect();
      const b = item.box.getBoundingClientRect();
      const scale = item.segment.box.width ? a.width / item.segment.box.width : zoom;
      item.dx = (a.left - b.left) / (scale || 1);
      item.dy = (a.top - b.top) / (scale || 1);
    });
    placed.forEach(item => {
      const x = -(item.dx + item.segment.offset.x) * item.sx;
      const top = -(item.dy + item.segment.offset.y + item.from) * item.sy;
      item.content.style.transform = `matrix(${item.sx},0,0,${item.sy},${x},${top})`;
      keepPictureShape(item.content, item.sx, item.sy, item.segment.ink.width);
    });
    if (options.color === 'black') makeBlack(holder, view);
    return holder.childElementCount;
  }

  function paperSize(options) {
    const base = options.paper === 'CUSTOM' ? options.custom : PAPERS[options.paper];
    const short = Math.min(base.w, base.h);
    const long = Math.max(base.w, base.h);
    return options.landscape ? { w: long, h: short } : { w: short, h: long };
  }

  /* ---------- 6. black only ---------- */

  function brightness(color) {
    const parts = (color.match(/[\d.]+/g) || []).map(Number);
    const alpha = parts.length > 3 ? parts[3] : 1;
    const light = (0.299 * parts[0] + 0.587 * parts[1] + 0.114 * parts[2]) / 255;
    return { light: light * alpha + (1 - alpha), alpha };
  }

  const gray = light => {
    const level = light > 0.88 ? 255 : Math.round(clamp(light, 0, 1) * 255);
    return `rgb(${level}, ${level}, ${level})`;
  };

  function makeBlack(holder, view) {
    const changes = [];
    const visit = (element, behind) => {
      const style = view.getComputedStyle(element);
      if (style.display === 'none') return;
      const css = {};
      let back = behind;
      if (/^(img|image)$/i.test(element.tagName)) {
        css.filter = 'grayscale(1)';
      } else {
        const background = brightness(style.backgroundColor);
        if (background.alpha > 0.02) {
          back = background.light;
          css.backgroundColor = gray(back);
          if (back > 0.88) back = 1;
        }
        if (style.backgroundImage.includes('gradient(')) {
          const colors = style.backgroundImage.match(/rgba?\([^)]*\)/g) || [];
          const lights = colors.map(color => brightness(color).light);
          if (lights.length) back = lights.reduce((sum, value) => sum + value, 0) / lights.length;
          css.backgroundImage = style.backgroundImage.replace(/rgba?\([^)]*\)/g, color => gray(brightness(color).light));
        } else if (style.backgroundImage !== 'none') {
          css.filter = 'grayscale(1)';
        }
        const ink = back < 0.45 ? '#fff' : '#000';
        if (element.namespaceURI.endsWith('svg')) {
          if (style.fill !== 'none' && !style.fill.startsWith('url')) css.fill = gray(brightness(style.fill).light < 0.6 ? 0 : brightness(style.fill).light);
          if (style.stroke !== 'none' && !style.stroke.startsWith('url')) css.stroke = '#000';
        } else {
          css.color = ink;
          css.webkitTextFillColor = ink;
          ['Top', 'Right', 'Bottom', 'Left'].forEach(side => {
            if (parseFloat(style[`border${side}Width`]) > 0 && !isClear(style[`border${side}Color`])) {
              css[`border${side}Color`] = brightness(style[`border${side}Color`]).light > 0.95 ? '#fff' : '#000';
            }
          });
          css.textShadow = 'none';
          css.boxShadow = 'none';
        }
        const ownText = [...element.childNodes].some(node => node.nodeType === 3 && /\p{Extended_Pictographic}/u.test(node.data));
        if (ownText) css.filter = 'grayscale(1)';
      }
      changes.push([element, css]);
      [...element.children].forEach(child => visit(child, back));
    };
    holder.querySelectorAll('djc-html').forEach(root => visit(root, 1));
    changes.forEach(([element, css]) => {
      Object.entries(css).forEach(([name, value]) => {
        element.style.setProperty(name.replace(/^webkit/, '-webkit').replace(/[A-Z]/g, letter => '-' + letter.toLowerCase()), value, 'important');
      });
    });
  }

  /* ---------- 7. save as PDF ---------- */

  async function pictureToData(image) {
    if (!image.src || image.src.startsWith('data:')) return;
    try {
      image.src = await toDataUrl(image.src);
    } catch (error) {
      /* the picture stays as it is */
    }
  }

  /** Only the styles that are really used, so a class of 50 is still quick. */
  function usedStyles(doc) {
    const holder = doc.getElementById('sheets');
    const used = selector => {
      try {
        return Boolean(holder.querySelector(selector.replace(/::?(before|after|first-letter|first-line|marker|placeholder|selection|hover|focus|active|-webkit-[\w-]+)/g, '')));
      } catch (error) {
        return true;
      }
    };
    const walk = rules => [...rules].map(rule => {
      if (rule.selectorText != null && rule.style) return used(rule.selectorText) ? rule.cssText : '';
      if (rule.media && rule.cssRules) {
        const applies = !/print/.test(rule.media.mediaText) && doc.defaultView.matchMedia(rule.media.mediaText).matches && !/screen/.test(rule.media.mediaText);
        return applies ? walk(rule.cssRules) : '';
      }
      return /^@(font-face|supports)/.test(rule.cssText) ? rule.cssText : '';
    }).join('\n');
    let css = '';
    for (const sheet of doc.styleSheets) {
      try {
        css += walk(sheet.cssRules);
      } catch (error) {
        /* web fonts fall back to the fonts of the computer */
      }
    }
    return css;
  }

  async function toDataUrl(address) {
    const blob = await (await fetch(address)).blob();
    return new Promise((done, fail) => {
      const reader = new FileReader();
      reader.onload = () => done(reader.result);
      reader.onerror = fail;
      reader.readAsDataURL(blob);
    });
  }

  /** Web fonts must be inside the picture of the page, or the PDF would use other letters. */
  async function webFonts(doc) {
    const view = doc.defaultView;
    const used = new Set();
    const clean = name => name.trim().replace(/["']/g, '').toLowerCase();
    doc.querySelectorAll('#sheets *').forEach(element => {
      if ([...element.childNodes].some(node => node.nodeType === 3 && node.data.trim())) {
        view.getComputedStyle(element).fontFamily.split(',').forEach(name => used.add(clean(name)));
      }
    });
    const links = [...doc.querySelectorAll('link[rel=stylesheet]')].map(link => link.href);
    for (const sheet of doc.styleSheets) {
      try {
        [...sheet.cssRules].forEach(rule => rule.href && links.push(rule.href));
      } catch (error) {
        /* already in the list of links */
      }
    }
    const faces = [];
    for (const href of new Set(links.filter(link => link.includes('fonts.googleapis.com')))) {
      const css = await (await fetch(href)).text();
      for (const face of css.match(/@font-face\s*{[^}]*}/g) || []) {
        const family = (/font-family:\s*([^;]+)/.exec(face) || [])[1] || '';
        const isLatin = !/unicode-range/.test(face) || /U\+0000-00FF/i.test(face);
        const address = (/url\(["']?([^)"']+)/.exec(face) || [])[1];
        if (isLatin && address && used.has(clean(family))) faces.push([face, address]);
      }
    }
    const files = {};
    await Promise.all([...new Set(faces.map(face => face[1]))].map(async address => {
      files[address] = await toDataUrl(address);
    }));
    return faces.map(([face, address]) => face.replace(address, () => files[address])).join('\n');
  }

  async function pageToJpeg(sheet, css, paper) {
    const width = paper.w * PX_PER_MM;
    const height = paper.h * PX_PER_MM;
    const scale = Math.min(2.6, 3400 / Math.max(width, height));
    const xml = new XMLSerializer().serializeToString(sheet);
    const style = css.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">` +
      `<foreignObject width="${width}" height="${height}"><div xmlns="http://www.w3.org/1999/xhtml">` +
      `<style>${style}</style><div id="sheets" style="display:block;padding:0">${xml}</div></div></foreignObject></svg>`;
    const image = new Image();
    await new Promise((done, fail) => {
      image.onload = done;
      image.onerror = () => fail(new Error('The page could not be drawn.'));
      image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const pen = canvas.getContext('2d');
    pen.fillStyle = '#fff';
    pen.fillRect(0, 0, canvas.width, canvas.height);
    pen.drawImage(image, 0, 0, canvas.width, canvas.height);
    const text = atob(canvas.toDataURL('image/jpeg', 0.92).split(',')[1]);
    return { bytes: Uint8Array.from(text, letter => letter.charCodeAt(0)), w: canvas.width, h: canvas.height };
  }

  function buildPdf(pages, paper) {
    const encoder = new TextEncoder();
    const chunks = [];
    const offsets = [];
    let length = 0;
    const put = data => {
      const bytes = typeof data === 'string' ? encoder.encode(data) : data;
      chunks.push(bytes);
      length += bytes.length;
    };
    const object = (number, text) => {
      offsets[number] = length;
      put(`${number} 0 obj\n${text}\nendobj\n`);
    };
    const points = mm => (mm / 25.4 * 72).toFixed(2);
    const w = points(paper.w);
    const h = points(paper.h);

    put('%PDF-1.4\n');
    object(1, '<< /Type /Catalog /Pages 2 0 R >>');
    object(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] >>`);
    pages.forEach((page, i) => {
      const number = 3 + i * 3;
      const drawing = `q ${w} 0 0 ${h} 0 0 cm /Im0 Do Q`;
      object(number, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /Im0 ${number + 2} 0 R >> >> /Contents ${number + 1} 0 R >>`);
      object(number + 1, `<< /Length ${drawing.length} >>\nstream\n${drawing}\nendstream`);
      offsets[number + 2] = length;
      put(`${number + 2} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${page.w} /Height ${page.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${page.bytes.length} >>\nstream\n`);
      put(page.bytes);
      put('\nendstream\nendobj\n');
    });
    const count = 3 + pages.length * 3;
    const start = length;
    put(`xref\n0 ${count}\n0000000000 65535 f \n`);
    for (let i = 1; i < count; i++) put(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
    put(`trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`);
    return new Blob(chunks, { type: 'application/pdf' });
  }

  async function savePdf(state) {
    const { doc } = state.form;
    const paper = paperSize(state.options);
    const sheets = [...doc.querySelectorAll('.djcp-sheet')];
    state.say('Preparing the PDF…');
    await Promise.all([...doc.querySelectorAll('#sheets img')].map(pictureToData));
    const slow = new Promise(done => setTimeout(() => done(''), 6000));
    const fonts = await Promise.race([webFonts(doc).catch(() => ''), slow]);
    const css = fonts + '\n' + usedStyles(doc);
    const pages = [];
    for (const sheet of sheets) {
      pages.push(await pageToJpeg(sheet, css, paper));
      state.say(`Creating the PDF… ${pages.length} of ${sheets.length}`);
      await new Promise(done => setTimeout(done));
    }
    const link = make('a', { download: fileName(state.job.title) + '.pdf' });
    link.href = URL.createObjectURL(buildPdf(pages, paper));
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 5000);
    state.say('PDF saved ✓ Check your Downloads.');
  }

  const fileName = title => String(title || 'DJC form').replace(/[\\/:*?"<>|]+/g, '-').trim().slice(0, 90);

  /* ---------- 8. the window ---------- */

  const WINDOW_CSS = `
    #djcPrint { position: fixed; inset: 0; z-index: 2147483000; display: grid; grid-template-columns: 330px minmax(0, 1fr);
      background: #d9ddd3; color: #1b2414; font: 500 14px/1.45 "Segoe UI", system-ui, Arial, sans-serif; text-align: left; }
    #djcPrint * { box-sizing: border-box; }
    #djcPrint .dp-side { background: #fbfcf8; display: flex; flex-direction: column; min-height: 0; box-shadow: 2px 0 24px rgba(20, 30, 10, .16); z-index: 1; }
    #djcPrint .dp-form { padding: 20px 20px 8px; overflow: auto; flex: 1; display: grid; gap: 16px; align-content: start; }
    #djcPrint h2 { margin: 0; font-size: 20px; line-height: 1.2; color: #1b2414; }
    #djcPrint .dp-name { margin: 4px 0 0; color: #5d6a52; overflow-wrap: anywhere; }
    #djcPrint .dp-label { display: block; font-weight: 700; margin-bottom: 6px; }
    #djcPrint select, #djcPrint input { width: 100%; min-height: 44px; padding: 8px 12px; border: 1.5px solid #b9c4ab; border-radius: 10px; background: #fff; color: #1b2414; font: inherit; }
    #djcPrint .dp-custom { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 8px; }
    #djcPrint [hidden] { display: none; }
    #djcPrint .dp-pick { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 4px; padding: 4px; background: #e7ecdf; border-radius: 12px; }
    #djcPrint .dp-pick button { min-height: 40px; border: 0; border-radius: 9px; background: none; color: #1b2414; font: inherit; font-weight: 600; cursor: pointer; }
    #djcPrint .dp-pick button[aria-pressed=true] { background: #2f6b16; color: #fff; }
    #djcPrint .dp-help { margin: 6px 0 0; font-size: 12.5px; color: #5d6a52; }
    #djcPrint .dp-end { padding: 14px 20px 18px; border-top: 1px solid #dfe5d6; display: grid; gap: 8px; }
    #djcPrint .dp-say { min-height: 20px; margin: 0; font-weight: 600; color: #2f6b16; }
    #djcPrint .dp-end button { min-height: 46px; border-radius: 12px; border: 1.5px solid #2f6b16; background: #fff; color: #2f6b16; font: inherit; font-weight: 700; cursor: pointer; }
    #djcPrint .dp-end .dp-go { background: #2f6b16; color: #fff; }
    #djcPrint .dp-end .dp-close { border-color: transparent; background: none; color: #1b2414; }
    #djcPrint button:disabled { opacity: .55; cursor: wait; }
    #djcPrint button:focus-visible, #djcPrint select:focus-visible, #djcPrint input:focus-visible { outline: 3px solid #a6d61c; outline-offset: 2px; }
    #djcPrint .dp-view { position: relative; overflow: hidden; min-width: 0; }
    #djcPrint iframe { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; display: block; }
    @media (max-width: 760px) {
      #djcPrint { grid-template-columns: 1fr; grid-template-rows: minmax(0, 38vh) minmax(0, 1fr); }
      #djcPrint .dp-view { grid-row: 1; }
      #djcPrint .dp-end { grid-template-columns: 1fr 1fr; padding: 10px 14px; }
      #djcPrint .dp-say, #djcPrint .dp-close { grid-column: 1 / -1; }
      #djcPrint .dp-form { padding: 14px; }
    }
    @media print { #djcPrint { display: none !important; } }`;

  const pick = (name, label, choices, help) => `
    <div role="group" aria-label="${label}">
      <span class="dp-label">${label}</span>
      <div class="dp-pick" data-pick="${name}">${choices.map(([value, text]) => `<button type="button" data-value="${value}">${text}</button>`).join('')}</div>
      ${help ? `<p class="dp-help">${help}</p>` : ''}
    </div>`;

  function buildWindow(job) {
    if (!document.getElementById('djcPrintStyle')) {
      document.head.appendChild(Object.assign(make('style', { id: 'djcPrintStyle' }), { textContent: WINDOW_CSS }));
    }
    const box = make('div', { id: 'djcPrint', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Print' });
    box.innerHTML = `
      <div class="dp-side">
        <div class="dp-form">
          <div><h2>Print</h2><p class="dp-name"></p></div>
          <label><span class="dp-label">Paper size</span>
            <select data-field="paper">${Object.entries(PAPERS).map(([key, paper]) => `<option value="${key}">${paper.label}</option>`).join('')}</select>
            <span class="dp-custom" hidden><input type="number" data-custom="w" min="50" max="1000" aria-label="Width in mm"><input type="number" data-custom="h" min="50" max="1500" aria-label="Height in mm"></span>
          </label>
          ${pick('landscape', 'Orientation', [['false', 'Portrait'], ['true', 'Landscape']])}
          <label><span class="dp-label">Fit</span>
            <select data-field="fit">${Object.entries(FITS).map(([key, fit]) => `<option value="${key}">${fit[0]}</option>`).join('')}</select>
            <p class="dp-help" data-fit-help></p>
          </label>
          ${pick('color', 'Color', [['color', 'Colored'], ['black', 'Black only']])}
          ${pick('edge', 'Edge', [['0', 'None'], ['4', '4 mm'], ['8', '8 mm']], 'None uses the whole paper. If your printer cuts the outer edge, choose 4 mm.')}
        </div>
        <div class="dp-end">
          <p class="dp-say" role="status">Preparing the preview…</p>
          <button type="button" class="dp-go" disabled>Print</button>
          <button type="button" class="dp-pdf" disabled>Save as PDF</button>
          <button type="button" class="dp-close">Close</button>
        </div>
      </div>
      <div class="dp-view"><iframe title="Print preview"></iframe></div>`;
    box.querySelector('.dp-name').textContent = job.title;
    document.body.appendChild(box);
    return box;
  }

  function zoomPreview(state) {
    const { doc } = state.form;
    const room = state.box.querySelector('.dp-view').clientWidth - 64;
    doc.body.style.zoom = clamp(room / (paperSize(state.options).w * PX_PER_MM), 0.15, 1.1);
  }

  function refresh(state) {
    const { box, options } = state;
    box.querySelector('[data-field=paper]').value = options.paper;
    box.querySelector('[data-field=fit]').value = options.fit;
    box.querySelector('[data-fit-help]').textContent = FITS[options.fit][1];
    box.querySelector('.dp-custom').hidden = options.paper !== 'CUSTOM';
    box.querySelectorAll('[data-custom]').forEach(input => { input.value = options.custom[input.dataset.custom]; });
    box.querySelectorAll('[data-pick]').forEach(group => {
      const chosen = String(options[group.dataset.pick]);
      group.querySelectorAll('button').forEach(button => button.setAttribute('aria-pressed', button.dataset.value === chosen));
    });
    state.form.doc.body.style.zoom = 1;
    const count = draw(state);
    zoomPreview(state);
    save(options);
    state.say(count ? `${count} ${count === 1 ? 'page' : 'pages'}` : 'There is nothing to print here.');
    box.querySelectorAll('.dp-go, .dp-pdf').forEach(button => { button.disabled = !count; });
  }

  function choosePaper(native) {
    if (!native.w) return { paper: 'A4', custom: { w: 210, h: 297 } };
    const short = Math.min(native.w, native.h);
    const long = Math.max(native.w, native.h);
    const known = Object.keys(PAPERS).find(key => key !== 'CUSTOM' && Math.abs(PAPERS[key].w - short) < 1.5 && Math.abs(PAPERS[key].h - long) < 1.5);
    return { paper: known || 'CUSTOM', custom: { w: Math.round(short * 10) / 10, h: Math.round(long * 10) / 10 } };
  }

  async function open(hints) {
    if (current) return;
    if (hints) Object.assign(nextHints, hints);
    let state;
    try {
      const job = capture();
      const box = buildWindow(job);
      const lastFocus = document.activeElement;
      state = current = { job, box };
      state.say = text => { box.querySelector('.dp-say').textContent = text; };
      const close = () => {
        box.remove();
        current = null;
        document.removeEventListener('keydown', onKey, true);
        window.removeEventListener('resize', onResize);
        if (lastFocus && lastFocus.focus) lastFocus.focus();
      };
      const onKey = event => {
        if (event.key === 'Escape') close();
        event.stopPropagation();
      };
      const onResize = () => state.form && zoomPreview(state);
      state.close = close;
      box.querySelector('.dp-close').onclick = close;
      document.addEventListener('keydown', onKey, true);
      window.addEventListener('resize', onResize);

      const frame = box.querySelector('iframe');
      state.form = await measure(job, frame);
      frame.style.width = '';
      const saved = readSaved();
      state.options = {
        ...choosePaper(state.form.native),
        landscape: state.form.landscape,
        fit: 'fill',
        color: saved.color === 'black' ? 'black' : 'color',
        edge: [0, 4, 8].includes(saved.edge) ? saved.edge : 0
      };
      ['fit', 'paper', 'landscape', 'edge'].forEach(key => {
        if (job.hints[key] != null) state.options[key] = job.hints[key];
      });

      box.querySelectorAll('[data-field]').forEach(select => {
        select.onchange = () => {
          state.options[select.dataset.field] = select.value;
          refresh(state);
        };
      });
      box.querySelectorAll('[data-custom]').forEach(input => {
        input.onchange = () => {
          state.options.custom[input.dataset.custom] = clamp(Number(input.value) || 210, 50, 1500);
          refresh(state);
        };
      });
      box.querySelectorAll('[data-pick] button').forEach(button => {
        button.onclick = () => {
          const name = button.parentElement.dataset.pick;
          const value = button.dataset.value;
          state.options[name] = name === 'edge' ? Number(value) : name === 'landscape' ? value === 'true' : value;
          refresh(state);
        };
      });
      box.querySelector('.dp-go').onclick = () => {
        state.say('In the printer window, keep Margins and Scale on Default.');
        frame.contentWindow.focus();
        frame.contentWindow.print();
      };
      box.querySelector('.dp-pdf').onclick = async event => {
        const button = event.currentTarget;
        button.disabled = true;
        try {
          await savePdf(state);
        } catch (error) {
          console.warn(error);
          state.say('The PDF could not be created here. Click Print, then choose “Save as PDF”.');
        }
        button.disabled = false;
      };
      refresh(state);
      box.querySelector('.dp-go').focus();
    } catch (error) {
      console.warn('DJC Print:', error);
      if (state && state.close) state.close();
      current = null;
      nativePrint();
    }
  }

  window.DJCPrint = {
    open,
    next: hints => Object.assign(nextHints, hints),
    state: () => current,
    papers: PAPERS
  };
  window.print = () => { open(); };
})();
