'use strict';

/* ======================================================================
   Tree export: builds a standalone SVG of the tree as currently laid out
   (same generations / extended setting), then downloads it as SVG or PNG,
   or prints it (the print dialog also offers "Save as PDF").
   ====================================================================== */

const EXPORT_PALETTE = {
  light: {
    bg: '#f5efe4', card: '#fffdf8', soft: '#fbf8f1', ink: '#2a2723', ink2: '#4a453e', muted: '#857d70', line: '#c4b296',
    edge: '#e6dccb', gold: '#c99a3b', pill: '#fffdf8',
    male: ['#4a78c4', '#dfe8f7'], female: ['#c95b86', '#f7e0ea'], other: ['#6a4fb5', '#ebe3f8'], unknown: ['#8c8577', '#ece8e0'],
  },
  dark: {
    bg: '#15171a', card: '#22262b', soft: '#1f2328', ink: '#ece7dd', ink2: '#c3bcae', muted: '#8f897d', line: '#5a564d',
    edge: '#33373d', gold: '#d8ae55', pill: '#22262b',
    male: ['#6a94de', '#26334a'], female: ['#d86d99', '#47293a'], other: ['#8f86ea', '#352c4d'], unknown: ['#a39d91', '#34332f'],
  },
};

const xmlEsc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]);

/** cut text to roughly fit a width (no DOM measuring, so it is approximate) */
function fitText(text, px, charW) {
  const max = Math.floor(px / charW);
  const letters = typeof Intl.Segmenter === 'function' ? [...new Intl.Segmenter().segment(text)].map((x) => x.segment) : [...text];
  return letters.length > max ? `${letters.slice(0, Math.max(1, max - 1)).join('').trimEnd()}…` : text;
}

/** split a name into at most two lines by words (approximate widths, no DOM measuring) */
function wrapText(text, px, charW) {
  const max = Math.floor(px / charW);
  if (textLen(text) <= max) return [text];
  const words = text.split(/\s+/);
  let first = '';
  while (words.length && textLen(first ? `${first} ${words[0]}` : words[0]) <= max) first = first ? `${first} ${words.shift()}` : words.shift();
  if (!first) first = words.shift();
  return words.length ? [first, fitText(words.join(' '), px, charW)] : [first];
}

function buildTreeSVG(theme) {
  const L = lastLayout;
  if (!L || !L.nodes.length) return null;
  const c = EXPORT_PALETTE[theme] || EXPORT_PALETTE.light;
  const { minX, maxX, minY, maxY } = layoutBounds(L);
  const pad = 48;
  const head = 64;
  const W = Math.ceil(maxX - minX + pad * 2);
  const H = Math.ceil(maxY - minY + pad * 2 + head);
  const ox = pad - minX;
  const oy = pad + head - minY + 12;
  const gujarati = "'Noto Sans Gujarati','Gujarati Sangam MN','Gujarati MT','Nirmala UI',Shruti";
  const serif = `'Iowan Old Style','Palatino Linotype',Palatino,Georgia,${gujarati},serif`;
  const sans = `-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',${gujarati},sans-serif`;
  const focus = P(state.focusId);

  const parts = [];
  parts.push(`<rect width="${W}" height="${H}" fill="${c.bg}"/>`);
  parts.push(`<text x="${pad}" y="${pad + 8}" font-family="${serif}" font-size="26" font-weight="600" fill="${c.ink}">${xmlEsc(focus ? t('The family of {name}', { name: fullName(focus) }) : t('Family Tree'))}</text>`);
  parts.push(`<text x="${pad}" y="${pad + 32}" font-family="${sans}" font-size="13" fill="${c.muted}">${xmlEsc(`${t('{n} people shown', { n: num(L.nodes.length) })} · ${prettyDate(todayStr())}`)}</text>`);
  parts.push(`<g transform="translate(${ox},${oy})">`);
  for (const l of L.links) {
    parts.push(`<path d="${l.d}" fill="none" stroke="${c.line}" stroke-width="2" stroke-linecap="round"${l.dashed ? ' stroke-dasharray="6 6"' : ''}/>`);
  }
  for (const m of L.marriages) {
    parts.push(`<path d="${m.d}" fill="none" stroke="${m.ended ? c.line : c.gold}" stroke-width="2"${m.ended ? ' stroke-dasharray="5 5"' : ''}/>`);
    if (m.ring) {
      const col = m.ended ? c.line : c.gold;
      parts.push(`<g transform="translate(${m.x},${m.y})"><circle r="10" fill="${c.card}" stroke="${col}" stroke-width="1.6"/><path transform="translate(-5.5,-5.2) scale(.46)" d="${HEART}" fill="${col}"/></g>`);
    }
  }
  L.nodes.forEach((n, i) => {
    const p = P(n.id);
    const [col, soft] = c[p.gender] || c.unknown;
    const x = n.x - CW / 2;
    const y = n.y;
    const isFocus = n.id === state.focusId;
    const cx = 12 + 27;
    const cy = CH / 2;
    const sub = nameIn(p, 'occupation') || placeIn(p.birthPlace) || '';
    const rel = relToHome(n.id);
    parts.push(`<g transform="translate(${x},${y})">`);
    // in memory: the card stays solid, its contents fade (matches the screen)
    const fade = p.deceased && !isFocus ? ' opacity=".72"' : '';
    parts.push(`<rect width="${CW}" height="${CH}" rx="18" fill="${n.role === 'relative' || n.role === 'inlaw' ? c.soft : c.card}" stroke="${isFocus ? c.gold : c.edge}" stroke-width="${isFocus ? 2 : 1}"/>`);
    parts.push(`<rect x="18" y="0" width="${CW - 36}" height="3" rx="1.5" fill="${col}" opacity=".8"/>`);
    parts.push(`<g${fade}>`);
    parts.push(`<circle cx="${cx}" cy="${cy}" r="28.5" fill="none" stroke="${col}" stroke-width="1.6"/>`);
    if (p.photo) {
      parts.push(`<clipPath id="av${i}"><circle cx="${cx}" cy="${cy}" r="26"/></clipPath>`);
      parts.push(`<image href="${xmlEsc(p.photo)}" x="${cx - 26}" y="${cy - 26}" width="52" height="52" preserveAspectRatio="xMidYMid slice" clip-path="url(#av${i})"${p.deceased ? ' opacity=".85"' : ''}/>`);
    } else {
      parts.push(`<circle cx="${cx}" cy="${cy}" r="26" fill="${soft}"/>`);
      parts.push(`<text x="${cx}" y="${cy + 6.5}" text-anchor="middle" font-family="${serif}" font-size="18" font-weight="700" fill="${col}">${xmlEsc(initials(p).toUpperCase())}</text>`);
    }
    const tx = 78;
    const textW = CW - tx - 12;
    const lines = wrapText(fullName(p), textW, 7.6);
    const extra = (lines.length - 1) * 17;
    let ty = (sub ? 32 : 39) - extra / 2;
    lines.forEach((line, li) => {
      parts.push(`<text x="${tx}" y="${ty + li * 17}" font-family="${serif}" font-size="${lines.length > 1 ? 14.5 : 15}" font-weight="600" fill="${c.ink}">${xmlEsc(line)}</text>`);
    });
    ty += extra;
    parts.push(`<text x="${tx}" y="${ty + 18}" font-family="${sans}" font-size="12" fill="${c.ink2}">${xmlEsc(lifespan(p))}</text>`);
    if (sub) parts.push(`<text x="${tx}" y="${ty + 34}" font-family="${sans}" font-size="11" fill="${c.muted}">${xmlEsc(fitText(sub, textW, 6))}</text>`);
    parts.push('</g>');
    if (rel) {
      const label = fitText(capFirst(rel), 120, 5.8);
      const pw = Math.min(140, label.length * 5.8 + 18);
      parts.push(`<rect x="${CW / 2 - pw / 2}" y="-10" width="${pw}" height="19" rx="9.5" fill="${c.pill}" stroke="${c.edge}"/>`);
      parts.push(`<text x="${CW / 2}" y="3.5" text-anchor="middle" font-family="${sans}" font-size="10.5" font-weight="700" fill="${c.ink2}">${xmlEsc(label)}</text>`);
    }
    parts.push('</g>');
  });
  parts.push('</g>');
  return {
    svg: `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${parts.join('')}</svg>`,
    width: W,
    height: H,
  };
}

function ensureTree() {
  if (!lastLayout || !lastLayout.nodes.length) {
    toast(t('Add some people first'), 'error');
    return false;
  }
  return true;
}
const exportName = (ext) => {
  const f = P(state.focusId);
  const slug = f ? fullNameEn(f).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') : 'tree';
  return `family-tree-${slug}.${ext}`;
};
const currentTheme = () => document.documentElement.dataset.theme || 'light';

function exportSVG() {
  closeMenu();
  if (!ensureTree()) return;
  const out = buildTreeSVG(currentTheme());
  download(exportName('svg'), out.svg, 'image/svg+xml');
  toast(t('Tree saved as SVG'));
}

function exportPNG() {
  closeMenu();
  if (!ensureTree()) return;
  const out = buildTreeSVG(currentTheme());
  // 2x for sharpness, but stay inside canvas size limits
  const scale = Math.max(0.5, Math.min(2, 12000 / out.width, 12000 / out.height));
  const img = new Image();
  img.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(out.width * scale);
    canvas.height = Math.round(out.height * scale);
    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0);
    canvas.toBlob((blob) => {
      if (!blob) return toast(t('The tree is too large for an image — try SVG instead'), 'error');
      download(exportName('png'), blob);
      toast(t('Tree saved as PNG'));
    }, 'image/png');
  };
  img.onerror = () => toast(t('Could not create the image'), 'error');
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(out.svg)}`;
}

function printTree() {
  closeMenu();
  if (!ensureTree()) return;
  const out = buildTreeSVG('light');
  const landscape = out.width >= out.height;
  const frame = document.createElement('iframe');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
  document.body.append(frame);
  const doc = frame.contentDocument;
  doc.open();
  doc.write(`<!DOCTYPE html><html><head><title>${xmlEsc(exportName('pdf').replace('.pdf', ''))}</title><style>
    @page { size: ${landscape ? 'landscape' : 'portrait'}; margin: 10mm; }
    html, body { margin: 0; height: 100%; }
    body { display: flex; align-items: center; justify-content: center; }
    svg { max-width: 100%; max-height: 100vh; width: auto; height: auto; }
  </style></head><body>${out.svg.replace(/width="\d+" height="\d+"/, `width="${out.width}" height="${out.height}" style="width:100%;height:auto;max-height:100vh"`)}</body></html>`);
  doc.close();
  setTimeout(() => {
    frame.contentWindow.focus();
    frame.contentWindow.print();
    setTimeout(() => frame.remove(), 1000);
  }, 300);
}

$('#exportSvg').onclick = exportSVG;
$('#exportPng').onclick = exportPNG;
$('#printTree').onclick = printTree;
