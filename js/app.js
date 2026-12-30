/* The web page: loading pictures, showing the preview and the report. */
(function () {
  'use strict';
  const HC = window.HUDCheck, $ = (id) => document.getElementById(id);
  const el = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props || {}); e.append(...kids.filter((k) => k !== null && k !== undefined)); return e; };
  const ICON = {
    problem: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6.2 1h7.6L19 6.2v7.6L13.8 19H6.2L1 13.8V6.2z" fill="currentColor"/><path d="M6.5 6.5l7 7m0-7l-7 7" stroke="#fff" stroke-width="2.4"/></svg>',
    warning: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1.2L19.4 18H.6z" fill="currentColor"/><path d="M10 7v5.2m0 1.6v2.2" stroke="#fff" stroke-width="2.4"/></svg>',
    good: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="9" fill="currentColor"/><path d="M5.5 10.2l3 3 6-6.4" fill="none" stroke="#fff" stroke-width="2.4"/></svg>',
  };
  const WORD = { problem: 'Problem', warning: 'Warning', good: 'Good' };
  const icon = (k) => { const s = el('span', { className: k, innerHTML: ICON[k] }); s.style.display = 'flex'; return s; };
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const nextFrame = () => new Promise((r) => { let done = false; const go = () => { if (!done) { done = true; r(); } }; requestAnimationFrame(() => setTimeout(go)); setTimeout(go, 120); });

  const S = {
    image: null, name: '', texts: [], hidden: new Set(), preset: HC.devices[0], vision: 'normal',
    findings: [], selected: -1, open: new Set(), cache: new Map(), job: 0,
    get device() { return HC.screenFor(this.image, this.preset); },
  };

  /* ---------- loading ---------- */
  function fail(message) { $('error').textContent = message; $('error').hidden = false; window.scrollTo(0, 0); }

  async function openFile(file) {
    if (!file) return;
    if (!file.type.startsWith('image/')) return fail('That file isn\u2019t a picture. Choose a PNG or JPG screenshot.');
    let bmp;
    try { bmp = await createImageBitmap(file); } catch { return fail('This picture couldn\u2019t be opened. Try saving it again as PNG.'); }
    if (bmp.width < 320 || bmp.height < 180) return fail(`This picture is only ${bmp.width} x ${bmp.height}. Use a full screenshot of your game.`);
    if (bmp.width * bmp.height > 40e6) return fail('This picture is too big. Use a screenshot of up to 8K.');
    const c = el('canvas', { width: bmp.width, height: bmp.height });
    const g = c.getContext('2d', { willReadFrequently: true });
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(bmp, 0, 0);
    load(c, file.name);
  }

  async function load(canvas, name) {
    const job = ++S.job;
    const px = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
    Object.assign(S, { image: { width: px.width, height: px.height, data: px.data }, name, texts: [], findings: [], selected: -1 });
    S.hidden.clear(); S.open.clear(); S.cache.clear();
    setHand(false);
    $('error').hidden = true;
    $('start').hidden = true; $('work').hidden = false; $('topActions').hidden = false;
    clearCopy();
    $('copyReport').disabled = true;
    $('summary').replaceChildren(); $('sections').replaceChildren(); $('marks').replaceChildren();
    window.scrollTo(0, 0);
    drawView();
    $('busy').hidden = false; $('bar').value = 0; $('busyText').textContent = 'Looking for text';
    await nextFrame();
    const it = HC.findText(S.image);
    for (let r = it.next(); ; r = it.next()) {
      if (job !== S.job) return;
      if (r.done) { S.texts = r.value; break; }
      $('bar').value = r.value;
      await nextFrame();
    }
    $('busyText').textContent = 'Checking'; $('bar').value = 0.97;
    await nextFrame();
    if (job !== S.job) return;
    check();
    $('copyReport').disabled = false;
    $('busy').hidden = true;
  }

  /* ---------- preview ---------- */
  /** The screenshot as the device would show it: fitted to its screen, with black bars if needed. */
  function deviceCanvas(device, vision) {
    const key = device.id + vision;
    if (S.cache.has(key)) return S.cache.get(key);
    const k = HC.scaleOn(S.image, device), w = Math.round(S.image.width * k), h = Math.round(S.image.height * k);
    const small = k < 1 ? HC.shrink(S.image, w, h) : S.image;
    const pic = el('canvas', { width: small.width, height: small.height });
    const data = new ImageData(new Uint8ClampedArray(small.data), small.width, small.height);
    HC.color.simulateImage(data.data, vision);
    pic.getContext('2d').putImageData(data, 0, 0);
    const c = el('canvas', { width: device.width, height: device.height }), g = c.getContext('2d');
    g.fillRect(0, 0, c.width, c.height);
    g.imageSmoothingQuality = 'high';
    const at = { x: Math.round((device.width - w) / 2), y: Math.round((device.height - h) / 2), w, h, k };
    g.drawImage(pic, at.x, at.y, w, h);
    const out = { canvas: c, at };
    if (S.cache.size > 5) S.cache.delete(S.cache.keys().next().value);
    S.cache.set(key, out);
    return out;
  }

  function drawView() {
    if (!S.image) return;
    const { canvas } = deviceCanvas(S.device, S.vision), v = $('view');
    v.width = canvas.width; v.height = canvas.height;
    v.getContext('2d').drawImage(canvas, 0, 0);
    const d = S.device, { at } = deviceCanvas(d, S.vision);
    const bars = at.w < d.width - 1 || at.h < d.height - 1;
    const exact = S.image.width === d.width && S.image.height === d.height;
    $('caption').textContent = exact
      ? `Your screenshot is ${S.image.width} x ${S.image.height}, the same size as ${d.on}.`
      : `Your screenshot is ${S.image.width} x ${S.image.height}. On ${d.on} (${d.width} x ${d.height}) it would be shown at ${at.w} x ${at.h}${bars ? ' with black bars' : ''}. If your game moves or resizes its menus on this screen, take a screenshot at ${d.width} x ${d.height} for an exact check.`;
    if (selection) drawBox(selection);
    if ($('real').open) drawReal();
  }

  /** One mark per place. A text with two findings gets one mark with both numbers. */
  function places() {
    const map = new Map();
    S.findings.forEach((f, i) => { for (const b of [f.box, f.box2]) {
      if (!b) continue;
      const m = map.get(b) || map.set(b, { box: b, level: 'warning', list: [] }).get(b);
      m.list.push(i);
      if (f.level === 'problem') m.level = 'problem';
    } });
    return [...map.values()].map((m) => ({ ...m, label: m.list.map((i) => i + 1).join(', ') }));
  }

  function drawMarks() {
    const { at } = deviceCanvas(S.device, S.vision), d = S.device, box = $('marks');
    box.replaceChildren();
    for (const { box: b, level, list, label } of places()) {
      const pad = 5, x = at.x + b.x * at.k - pad, y = at.y + b.y * at.k - pad;
      // Clicking again goes to the next finding at the same place.
      const next = () => list[(list.indexOf(S.selected) + 1) % list.length];
      const m = el('button', { type: 'button', className: `mark ${level}${list.includes(S.selected) ? ' on' : ''}`, onclick: () => select(next(), true) }, el('b', { textContent: label }));
      m.setAttribute('aria-label', list.map((i) => `Finding ${i + 1}: ${S.findings[i].title}`).join('. '));
      Object.assign(m.style, { left: (100 * x) / d.width + '%', top: (100 * y) / d.height + '%', width: (100 * (b.w * at.k + pad * 2)) / d.width + '%', height: (100 * (b.h * at.k + pad * 2)) / d.height + '%' });
      box.append(m);
    }
    layTags();
  }

  /** Puts the numbers next to their marks. Runs again when the picture changes size. */
  function layTags() {
    const all = [...$('marks').children], area = $('marks').parentElement;
    const spots = HC.placeTags(all.map((m) => ({ x: m.offsetLeft, y: m.offsetTop, w: m.offsetWidth, h: m.offsetHeight, tagW: m.firstChild.offsetWidth, tagH: m.firstChild.offsetHeight })), area.clientWidth, area.clientHeight);
    all.forEach((m, i) => Object.assign(m.firstChild.style, { left: spots[i].x - m.offsetLeft - m.clientLeft + 'px', top: spots[i].y - m.offsetTop - m.clientTop + 'px' }));
  }
  new ResizeObserver(layTags).observe($('view'));

  /* ---------- report ---------- */
  function check() {
    if (!S.image) return;
    const texts = S.texts.filter((t) => !S.hidden.has(t));
    const all = HC.runChecks(S.image, texts, S.device);
    S.findings = HC.checks.flatMap((c) => all.filter((f) => f.check === c.id));
    clearCopy();
    S.selected = -1;
    drawMarks(); drawReport();
  }

  function drawReport() {
    const bad = S.findings.filter((f) => f.level === 'problem').length, warn = S.findings.length - bad;
    const n = S.texts.filter((t) => !S.hidden.has(t)).length;
    const head = !S.findings.length ? 'Nothing to fix here' : [bad && plural(bad, 'problem'), warn && plural(warn, 'warning')].filter(Boolean).join(', ');
    const summary = $('summary');
    summary.replaceChildren(el('h2', { tabIndex: -1, textContent: `${head} on ${S.device.on}` }));
    if (n || !S.hidden.size) {
      summary.append(el('p', { textContent: n ? `Checked ${plural(n, 'block')} of text. ${S.device.rule}` : 'No text was found in this picture. If there is some, measure it by hand below.' }));
    }
    if (S.hidden.size) {
      const show = el('button', {
        type: 'button', className: 'more', textContent: S.hidden.size === 1 ? 'Show again' : 'Show all again',
        onclick: () => { S.hidden.clear(); check(); summary.querySelector('h2').focus(); },
      });
      summary.append(el('p', {}, `${plural(S.hidden.size, 'text block')} hidden. `, show));
    }
    $('sections').replaceChildren(...HC.checks.map(section));
  }

  function section(c) {
    const list = S.findings.map((f, i) => [f, i]).filter(([f]) => f.check === c.id);
    const level = !list.length ? 'good' : list.some(([f]) => f.level === 'problem') ? 'problem' : 'warning';
    const tag = el('span', { className: `tag ${level}` }, icon(level), list.length ? plural(list.length, WORD[level].toLowerCase() === 'problem' && list.some(([f]) => f.level === 'warning') ? 'finding' : WORD[level].toLowerCase()) : 'Good');
    const box = el('section', { className: 'check' }, el('header', {}, el('h3', { textContent: c.name }), tag), el('p', { className: 'about', textContent: c.about }));
    const limit = S.open.has(c.id) ? list.length : 4;
    list.slice(0, limit).forEach(([f, i]) => box.append(card(f, i)));
    if (list.length > limit) box.append(el('button', { type: 'button', className: 'more', textContent: `Show ${list.length - limit} more`, onclick: () => { S.open.add(c.id); drawReport(); } }));
    return box;
  }

  function card(f, i) {
    const t = el('span', { className: 't' }, el('span', { className: 'num', textContent: i + 1 }), icon(f.level), el('span', { textContent: f.title }));
    t.children[1].append(el('span', { className: 'visually-hidden', textContent: WORD[f.level] + ':' }));
    const pick = el('button', { type: 'button', className: 'pick', onclick: () => select(i, false) }, t);
    if (f.vision) {
      const sw = (v, label) => el('div', {}, (() => { const s = el('div', { className: 'swatches' }); for (const c of f.colors) { const k = el('i'); k.style.background = HC.color.hex(HC.color.simulate(c, v)); s.append(k); } return s; })(), label);
      pick.append(el('div', { className: 'pair' }, sw('normal', 'Most people'), sw(f.vision, HC.color.VISION[f.vision].name.split(' (')[0])));
    } else pick.append(crop(f));
    pick.append(el('p', { textContent: f.detail }), el('p', { className: 'fix', textContent: f.fix }));
    const art = el('article', { className: `finding${i === S.selected ? ' on' : ''}`, id: `f${i}` }, pick);
    if (f.text) art.append(el('button', {
      type: 'button', className: 'dismiss', textContent: 'This isn\u2019t text, hide it',
      onclick: (e) => {
        S.hidden.add(f.text); check();
        if (e.detail === 0) $('summary').querySelector('button').focus();
      },
    }));
    return art;
  }

  /** The text, enlarged so you can see the pixels this device would really use. */
  function crop(f) {
    const { canvas, at } = deviceCanvas(S.device, S.vision), b = (f.text && f.text.first) || f.box;
    const c = el('canvas', { className: 'crop', width: 384, height: 84 }), g = c.getContext('2d');
    const h = b.h * at.k, zoom = Math.max(0.5, Math.min(6, 60 / (h * 1.5), 384 / (Math.min(b.w * at.k, 220) + 12)));
    const z = zoom >= 1 ? Math.floor(zoom) : zoom, sw = 384 / z, sh = 84 / z;
    let sx = at.x + (b.x + b.w / 2) * at.k - sw / 2;
    if (b.w * at.k > sw) sx = at.x + b.x * at.k - 6;
    g.imageSmoothingEnabled = z < 1;
    g.fillStyle = '#14242c'; g.fillRect(0, 0, 384, 84);
    g.drawImage(canvas, Math.round(sx), Math.round(at.y + (b.y + b.h / 2) * at.k - sh / 2), sw, sh, 0, 0, 384, 84);
    c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'Enlarged piece of your screenshot');
    return c;
  }

  function select(i, scroll) {
    S.selected = S.selected === i && !scroll ? -1 : i;
    if (scroll) S.open.add(S.findings[i].check);
    if (scroll) drawReport();
    document.querySelectorAll('.finding').forEach((c) => c.classList.toggle('on', c.id === `f${S.selected}`));
    drawMarks();
    if (scroll) { const c = $(`f${i}`); c.scrollIntoView({ block: 'center' }); c.querySelector('.pick').focus({ preventScroll: true }); }
  }

  /* ---------- measure by hand ---------- */
  // Keep the box in screenshot pixels, independent of the preview size and black bars.
  let selection = null, from = null;
  function setHand(on) {
    $('hand').setAttribute('aria-pressed', on);
    $('hand').textContent = on ? 'Stop measuring' : 'Measure by hand';
    $('frame').classList.toggle('drawing', on);
    $('handBox').hidden = $('handHelp').hidden = !on;
    $('handResult').textContent = '';
    from = selection = null;
    if (!on) return;
    const { width, height } = S.image, size = Math.round(Math.min(width, height) / 10);
    selection = { x: Math.floor((width - size) / 2), y: Math.floor((height - size) / 2), w: size, h: size };
    drawBox(selection);
    $('mat').scrollIntoView({ block: 'nearest' });
    $('handBox').focus({ preventScroll: true });
  }

  function drawBox({ x, y, w, h }) {
    const d = S.device, { at } = deviceCanvas(d, S.vision), box = $('handBox');
    Object.assign(box.style, {
      left: 100 * (at.x + x * at.k) / d.width + '%', top: 100 * (at.y + y * at.k) / d.height + '%',
      width: 100 * w * at.k / d.width + '%', height: 100 * h * at.k / d.height + '%',
    });
    box.setAttribute('aria-label', `Measure ${w} by ${h} pixels at ${x}, ${y}`);
  }

  const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
  $('handBox').addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || !selection) return;
    if (e.key === 'Escape') { e.preventDefault(); setHand(false); $('hand').focus(); return; }
    const dx = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    const dy = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
    if (from || (!dx && !dy)) return;
    e.preventDefault();
    const b = selection, { width, height } = S.image;
    // Tap for one pixel, hold to cross a large screenshot.
    const step = e.repeat ? Math.max(1, Math.round(Math.max(width, height) / 120)) : 1;
    if (e.shiftKey) {
      b.w = clamp(b.w + dx * step, 3, width - b.x);
      b.h = clamp(b.h + dy * step, 3, height - b.y);
    } else {
      b.x = clamp(b.x + dx * step, 0, width - b.w);
      b.y = clamp(b.y + dy * step, 0, height - b.h);
    }
    drawBox(b);
  });
  $('handBox').onclick = () => { if (selection && !from) measure(selection); };

  function spot(e) {
    const r = $('view').getBoundingClientRect(), d = S.device, { at } = deviceCanvas(d, S.vision);
    return {
      x: clamp(((e.clientX - r.left) * d.width / r.width - at.x) / at.k, 0, S.image.width),
      y: clamp(((e.clientY - r.top) * d.height / r.height - at.y) / at.k, 0, S.image.height),
    };
  }
  function dragBox(e) {
    const p = spot(e);
    const x = Math.floor(Math.min(p.x, from.x)), y = Math.floor(Math.min(p.y, from.y));
    return { x, y, w: Math.ceil(Math.max(p.x, from.x)) - x, h: Math.ceil(Math.max(p.y, from.y)) - y };
  }
  $('frame').addEventListener('pointerdown', (e) => {
    if (!selection) return;
    e.preventDefault(); from = spot(e); $('frame').setPointerCapture(e.pointerId);
  });
  $('frame').addEventListener('pointermove', (e) => { if (from) drawBox(dragBox(e)); });
  $('frame').addEventListener('pointercancel', () => { if (from) { from = null; drawBox(selection); } });
  $('frame').addEventListener('pointerup', (e) => {
    if (!from) return;
    const box = dragBox(e);
    from = null;
    // Keep a usable drag for fine adjustments if no letter is found.
    if (box.w >= 3 && box.h >= 3) selection = box;
    drawBox(selection);
    measure(box);
  });

  function measure(box) {
    const d = S.device, { at } = deviceCanvas(d, S.vision);
    const t = HC.measureBox(S.image, box);
    if (!t) { $('handResult').textContent = 'Nothing to measure there. Leave a little background around the letter.'; return; }
    setHand(false);
    // Text the finder already has in its list is only measured, not listed twice.
    const cx = t.box.x + t.box.w / 2, cy = t.box.y + t.box.h / 2;
    const known = S.texts.some((o) => !S.hidden.has(o) && cx > o.box.x && cx < o.box.x + o.box.w && cy > o.box.y && cy < o.box.y + o.box.h);
    if (!known) { S.texts.push(t); check(); }
    const tall = Math.round(t.letter * at.k), hit = S.findings.findIndex((f) => f.text === t);
    const issues = HC.runChecks(S.image, [t], d).filter((f) => f.text === t);
    const ratio = Math.floor(HC.color.contrast(t.fg, t.bg) * 10) / 10;
    $('handResult').textContent = `That letter is ${plural(tall, 'pixel')} tall on ${d.on}, with a contrast of ${ratio} to 1. ${issues.length ? issues.map((f) => f.title).join('. ') + '.' : 'Both are fine.'}`;
    if (hit >= 0) select(hit, true);
    else $('hand').focus();
  }

  /* ---------- real size ---------- */
  // How big the device would look from where you sit, drawn on your own screen.
  const SEAT_CM = 60;
  function drawReal() {
    const d = S.device, inches = +$('inches').value, { canvas } = deviceCanvas(d, S.vision), v = $('realView');
    v.width = canvas.width; v.height = canvas.height; v.getContext('2d').drawImage(canvas, 0, 0);
    const wide = (i, w, h) => (i * 2.54 * w) / Math.hypot(w, h);
    const css = (wide(d.inches, d.width, d.height) * (SEAT_CM / d.distanceCm)) * (screen.width / wide(inches, screen.width, screen.height));
    v.style.width = css + 'px';
    $('device').className = 'device' + (d.id === 'tv' ? ' tv' : '');
    const cut = css > window.innerWidth - 60;
    $('realText').textContent = `Sit about ${SEAT_CM} cm from your screen. A ${d.inches} inch ${d.on.replace(/^an? /, '')} seen from ${d.distanceCm} cm looks this big.` + (cut ? ' Make this window bigger to see all of it.' : '');
  }
  for (const i of [11.6, 13.3, 14, 15.6, 16, 17.3, 21.5, 24, 27, 32]) $('inches').append(el('option', { value: i, textContent: `${i} inches` }));
  $('inches').value = '15.6';
  try { if (localStorage.hudcheckInches) $('inches').value = localStorage.hudcheckInches; } catch { /* private window */ }
  $('inches').onchange = () => { try { localStorage.hudcheckInches = $('inches').value; } catch { /* private window */ } drawReal(); };
  $('realSize').onclick = () => { $('real').showModal(); drawReal(); };
  $('realClose').onclick = () => $('real').close();
  window.addEventListener('resize', () => { if ($('real').open) drawReal(); });

  /* ---------- report text ---------- */
  let copyJob = 0;
  function clearCopy() {
    copyJob++; // Ignore old permission prompts after a new report or another copy.
    $('copyStatus').textContent = '';
    $('reportText').hidden = true;
    $('reportText').value = '';
  }

  $('copyReport').onclick = async () => {
    clearCopy();
    const job = copyJob;
    const lines = S.findings.map((f, i) => `${i + 1}. ${WORD[f.level]}: ${f.title}. ${f.detail} ${f.fix}`);
    const text = [$('summary').querySelector('h2').textContent, ...lines].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      if (job === copyJob) $('copyStatus').textContent = 'Report copied.';
    } catch {
      if (job !== copyJob) return;
      const field = $('reportText');
      $('copyStatus').textContent = 'Copy the selected text by hand.';
      field.value = text;
      field.hidden = false;
      field.focus();
      field.setSelectionRange(0, text.length, 'backward');
      field.scrollTop = 0;
    }
  };

  /* ---------- report picture ---------- */
  function reportPicture() {
    const { canvas, at } = deviceCanvas(S.device, S.vision), W = 1600, k = W / canvas.width, ph = Math.round(canvas.height * k);
    const rows = HC.checks.map((c) => { const l = S.findings.filter((f) => f.check === c.id); return { c, l, level: !l.length ? 'good' : l.some((f) => f.level === 'problem') ? 'problem' : 'warning' }; });
    const columns = 3, columnWidth = 440, rowHeight = 90;
    const extraRows = Math.max(0, Math.ceil(rows.length / columns) - 1);
    const c = el('canvas', { width: W, height: ph + 210 + extraRows * rowHeight }), g = c.getContext('2d');
    const HEAD = 'Bahnschrift, "DIN Alternate", "Segoe UI", sans-serif', BODY = '"Segoe UI", system-ui, sans-serif';
    g.fillStyle = '#fbfcfc'; g.fillRect(0, 0, c.width, c.height);
    g.imageSmoothingQuality = 'high'; g.drawImage(canvas, 0, 0, W, ph);
    g.font = `700 20px ${BODY}`;
    const marks = places().map((m) => ({ ...m, x: (at.x + m.box.x * at.k - 5) * k, y: (at.y + m.box.y * at.k - 5) * k, w: (m.box.w * at.k + 10) * k, h: (m.box.h * at.k + 10) * k, tagW: g.measureText(m.label).width + 14, tagH: 26 }));
    const tags = HC.placeTags(marks, W, ph);
    marks.forEach(({ x, y, w, h, level }) => {
      g.lineWidth = 6; g.strokeStyle = '#14242c'; g.strokeRect(x, y, w, h);
      g.lineWidth = 3; g.strokeStyle = '#ffc845'; g.setLineDash(level === 'warning' ? [9, 6] : []); g.strokeRect(x, y, w, h); g.setLineDash([]);
    });
    marks.forEach(({ label, tagW, tagH }, i) => {
      const { x, y } = tags[i];
      g.fillStyle = '#ffc845'; g.fillRect(x, y, tagW, tagH); g.fillStyle = '#14242c'; g.textAlign = 'left'; g.fillText(label, x + 7, y + 20);
    });
    g.fillStyle = '#14242c'; g.font = `600 40px ${HEAD}`; g.fillText($('summary').querySelector('h2').textContent, 40, ph + 66);
    const color = { problem: '#a3231a', warning: '#7a4b00', good: '#17623a' };
    rows.forEach((r, i) => {
      const x = 40 + (i % columns) * columnWidth, y = ph + 128 + Math.floor(i / columns) * rowHeight;
      g.fillStyle = color[r.level]; g.font = `700 30px ${BODY}`; g.fillText({ problem: '\u2715', warning: '!', good: '\u2713' }[r.level], x, y);
      g.fillStyle = '#14242c'; g.font = `600 27px ${BODY}`; g.fillText(r.c.name, x + 38, y, columnWidth - 38 - 20);
      g.fillStyle = color[r.level]; g.font = `24px ${BODY}`; g.fillText(r.l.length ? plural(r.l.length, 'finding') : 'Good', x + 38, y + 34);
    });
    g.fillStyle = '#4a5d66'; g.font = `600 24px ${HEAD}`; g.textAlign = 'right'; g.fillText('Checked with HUDCheck', W - 40, ph + 66);
    return c;
  }
  $('saveReport').onclick = () => reportPicture().toBlob((b) => {
    const a = el('a', { href: URL.createObjectURL(b), download: `hudcheck-${S.device.id}.png` });
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  });

  /* ---------- controls ---------- */
  function choices(box, name, list, current, pick) {
    for (const [value, label] of list) {
      const input = el('input', { type: 'radio', name, value, checked: value === current, onchange: () => pick(value) });
      $(box).append(el('label', {}, input, el('span', { textContent: label })));
    }
  }
  choices('devices', 'device', HC.devices.map((d) => [d.id, d.name]), S.device.id, (id) => { S.preset = HC.devices.find((d) => d.id === id); $('handResult').textContent = ''; drawView(); check(); });
  choices('visions', 'vision', [['normal', 'Typical'], ['protan', 'Red-blind'], ['deutan', 'Green-blind'], ['tritan', 'Blue-blind']], 'normal', (v) => { S.vision = v; drawView(); drawMarks(); drawReport(); });
  $('hand').onclick = () => setHand($('hand').getAttribute('aria-pressed') !== 'true');
  $('example').onclick = () => load(HC.drawExample(), 'Example game');
  $('file').onchange = (e) => { openFile(e.target.files[0]); e.target.value = ''; };
  let depth = 0;
  addEventListener('dragenter', (e) => { e.preventDefault(); depth++; $('drop').classList.add('over'); });
  addEventListener('dragleave', () => { if (--depth <= 0) { depth = 0; $('drop').classList.remove('over'); } });
  addEventListener('dragover', (e) => e.preventDefault());
  addEventListener('drop', (e) => { e.preventDefault(); depth = 0; $('drop').classList.remove('over'); openFile(e.dataTransfer.files[0]); });
  addEventListener('paste', (e) => { const f = [...e.clipboardData.files][0]; if (f) openFile(f); });
  window.HUDCheckPage = { state: S, load, openFile, reportPicture }; // for tests and curious people
})();
