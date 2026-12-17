'use strict';

/* ======================================================================
   Family Tree — client core
   Tree view centred on one "focus" person: ancestors above, siblings,
   aunts/uncles/cousins and in-laws beside, descendants below.
   Other views (people list, map, dates, stats) live in views.js,
   image/print export in exporter.js, relationship naming in relate.js.
   ====================================================================== */

const CW = 236; // card width
const CH = 84; // card height
const HG = 30; // horizontal gap between cards / subtrees
const SG = 44; // gap between partners (room for the ring marker)
const VG = 100; // vertical gap between generations
const ROW = CH + VG;

const state = {
  people: {},
  settings: { homeId: null },
  focusId: null,
  up: 3,
  down: 3,
  extended: true,
  view: { x: 0, y: 0, k: 1 },
  page: 'tree',
  panelOpen: false,
};

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const ICON = {
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  home: '<svg viewBox="0 0 24 24"><path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/></svg>',
  edit: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/></svg>',
  parent: '<svg viewBox="0 0 24 24"><circle cx="12" cy="7" r="3.2"/><path d="M6 21v-1.5A5.5 5.5 0 0 1 11.5 14h1a5.5 5.5 0 0 1 5.5 5.5V21"/><path d="M19 3v5M16.5 5.5h5"/></svg>',
  partner: '<svg viewBox="0 0 24 24"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>',
  child: '<svg viewBox="0 0 24 24"><circle cx="12" cy="9" r="2.6"/><path d="M8 20v-1a4 4 0 0 1 8 0v1"/><path d="M12 2v3"/><path d="M19 14v5M16.5 16.5h5"/></svg>',
  sibling: '<svg viewBox="0 0 24 24"><circle cx="8" cy="8" r="2.6"/><circle cx="16" cy="8" r="2.6"/><path d="M3.5 19v-1a4.5 4.5 0 0 1 9 0v1M11.5 19v-1a4.5 4.5 0 0 1 9 0v1"/></svg>',
  trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
  link: '<svg viewBox="0 0 24 24"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>',
  x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',
};

const EVENT_TYPES = {
  residence: { label: 'Lived in / moved', icon: '🏠' },
  education: { label: 'Education', icon: '📚' },
  graduation: { label: 'Graduation', icon: '🎓' },
  occupation: { label: 'Job / career', icon: '💼' },
  military: { label: 'Military service', icon: '🎖️' },
  emigration: { label: 'Emigrated', icon: '✈️' },
  immigration: { label: 'Immigrated', icon: '🛬' },
  religious: { label: 'Religious ceremony', icon: '🕊️' },
  retirement: { label: 'Retired', icon: '🌅' },
  award: { label: 'Award / achievement', icon: '🏆' },
  medical: { label: 'Health', icon: '🩺' },
  other: { label: 'Other event', icon: '📌' },
};
const PARTNER_TYPES = {
  married: 'Married',
  partner: 'Partners',
  engaged: 'Engaged',
  divorced: 'Divorced',
  separated: 'Separated',
};
const PARENT_TYPES = { birth: 'Birth', adoptive: 'Adoptive', step: 'Step', foster: 'Foster' };
const endedType = (t) => t === 'divorced' || t === 'separated';

/* -------------------------------------------------------------- helpers */

async function api(method, url, body) {
  const res = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    /* empty */
  }
  if (!res.ok) throw new Error((data && data.error) || `Request failed (${res.status})`);
  return data;
}

function applySnapshot(data) {
  state.people = Object.fromEntries(
    data.people.map((p) => [p.id, { parentTypes: {}, partnerInfo: {}, events: [], ...p }]),
  );
  state.settings = data.settings || { homeId: null };
  clearRelationCache();
}

const P = (id) => state.people[id];
/** name in the current language (Gujarati spelling when the app is in Gujarati) */
const fullName = (p) => [nameIn(p, 'firstName'), nameIn(p, 'lastName')].filter(Boolean).join(' ') || t('Unnamed');
const shortName = (p) => nameIn(p, 'firstName') || fullName(p);
/** always English (map page, CSV, file names) */
const fullNameEn = (p) => [p.firstName, p.lastName].filter(Boolean).join(' ') || 'Unnamed';
const shortNameEn = (p) => p.firstName || fullNameEn(p);
const firstLetter = (s) => {
  const str = String(s || '').trim();
  if (!str) return '';
  return typeof Intl.Segmenter === 'function' ? [...new Intl.Segmenter().segment(str)][0].segment : str[0];
};
const initials = (p) => firstLetter(nameIn(p, 'firstName')) + firstLetter(nameIn(p, 'lastName')) || '?';
/** visible length of a name (a Gujarati letter with its vowel sign counts once) */
const textLen = (s) => (typeof Intl.Segmenter === 'function' ? [...new Intl.Segmenter().segment(s)].length : s.length);
const yearOf = (s) => {
  const m = String(s || '').match(/\b(\d{3,4})\b/);
  return m ? Number(m[1]) : null;
};

/** "1948" | "1948-03" | "1948-03-21" -> {y, m (0-11 or null), d (or null)}; anything else -> null */
function parseDate(s) {
  const m = String(s || '').trim().match(/^(\d{1,4})(?:-(\d{1,2})(?:-(\d{1,2}))?)?$/);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = m[2] ? Number(m[2]) - 1 : null;
  const d = m[3] ? Number(m[3]) : null;
  if (mo !== null && (mo < 0 || mo > 11)) return null;
  if (d !== null && (d < 1 || d > new Date(y, mo + 1, 0).getDate())) return null;
  return { y, m: mo, d };
}

/** sortable number for any stored date, or null when it has no year */
function dateKey(s) {
  const p = parseDate(s);
  if (p) return p.y * 10000 + (p.m !== null ? p.m + 1 : 0) * 100 + (p.d || 0);
  const y = yearOf(s);
  return y ? y * 10000 : null;
}

/** whole years between two stored dates (exact when both have a day) */
function yearsBetween(from, to) {
  const a = parseDate(from);
  const b = parseDate(to);
  if (a && b && a.d && b.d) {
    let n = b.y - a.y;
    if (b.m < a.m || (b.m === a.m && b.d < a.d)) n--;
    return n;
  }
  const ya = yearOf(from);
  const yb = yearOf(to);
  return ya && yb ? yb - ya : null;
}
const todayStr = () => {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
};

function lifespan(p) {
  const b = yearOf(p.birthDate);
  const d = yearOf(p.deathDate);
  if (b && d) return num(`${b} – ${d}`);
  if (b && p.deceased) return num(`${b} – ?`);
  if (b) return t('Born {y}', { y: num(b) });
  if (d) return t('Died {y}', { y: num(d) });
  return p.deceased ? t('Deceased') : '';
}

function ageOf(p) {
  if (!p.birthDate) return null;
  if (p.deathDate) return yearsBetween(p.birthDate, p.deathDate);
  if (p.deceased) return null;
  const a = yearsBetween(p.birthDate, todayStr());
  return a !== null && a >= 0 && a < 130 ? a : null;
}
function ageText(p) {
  const a = ageOf(p);
  if (a === null) return '';
  return p.deceased ? t('{n} years', { n: num(a) }) : t('{n} years old', { n: num(a) });
}

function prettyDate(s) {
  if (!s) return '';
  const p = parseDate(s);
  if (!p) return s;
  if (p.m === null) return num(p.y);
  if (I18N.gu) return guDigits([p.d, GU_MONTHS[p.m], p.y].filter((x) => x !== null).join(' '));
  const d = new Date(2000, p.m, p.d || 1);
  d.setFullYear(p.y);
  return d.toLocaleDateString(undefined, p.d ? { day: 'numeric', month: 'long', year: 'numeric' } : { month: 'long', year: 'numeric' });
}

const byBirth = (a, b) => {
  const ka = dateKey(P(a).birthDate) ?? 1e12;
  const kb = dateKey(P(b).birthDate) ?? 1e12;
  return ka - kb || fullName(P(a)).localeCompare(fullName(P(b)));
};

const parentsOf = (id) => {
  const ps = (P(id)?.parents || []).filter(P);
  // conventional order: father on the left
  return ps.sort((a, b) => (P(a).gender === 'female') - (P(b).gender === 'female'));
};
const spousesOf = (id) => (P(id)?.spouses || []).filter(P);
const childrenOf = (id) =>
  Object.values(state.people)
    .filter((p) => p.parents.includes(id))
    .map((p) => p.id)
    .sort(byBirth);
function siblingsOf(id) {
  const ps = parentsOf(id);
  if (!ps.length) return [];
  return Object.values(state.people)
    .filter((p) => p.id !== id && p.parents.some((x) => ps.includes(x)))
    .map((p) => p.id)
    .sort(byBirth);
}
const isHalfSibling = (a, b) => {
  const pa = P(a).parents;
  const pb = P(b).parents;
  return pa.length === 2 && pb.length === 2 && pa.filter((x) => pb.includes(x)).length === 1;
};
const gender3 = (p, m, f, n) => (p.gender === 'male' ? m : p.gender === 'female' ? f : n);

function avatarHTML(p) {
  return p.photo ? `<img src="${esc(p.photo)}" alt="" draggable="false" />` : esc(initials(p).toUpperCase());
}
function miniAvatar(p) {
  return `<span class="mini">${p.photo ? `<img src="${esc(p.photo)}" alt="">` : esc(initials(p).toUpperCase())}</span>`;
}

function toast(msg, type = '', ms = 2600) {
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = msg;
  $('#toasts').append(el);
  setTimeout(() => el.classList.add('out'), ms);
  setTimeout(() => el.remove(), ms + 400);
}

function download(filename, data, type) {
  const blob = data instanceof Blob ? data : new Blob([data], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** relationship label of `id` relative to the home person ('' when none) */
function relToHome(id) {
  const home = state.settings.homeId;
  if (!home || !P(home) || id === home) return '';
  return I18N.gu ? relGu(home, id).label : relationship(home, id).label;
}
/** always English (CSV) */
function relToHomeEn(id) {
  const home = state.settings.homeId;
  if (!home || !P(home) || id === home) return '';
  return relationship(home, id).label;
}

/* --------------------------------------------------------------- layout */

/**
 * Returns { nodes:[{key,id,x,y,role}], links:[{d,dashed}], marriages:[{d,x,y,ring,ended}] }
 * x is the card centre, y is the card top.
 */
function computeLayout() {
  const nodes = [];
  const linkSpecs = [];
  const coupleSpecs = [];
  const keyCount = new Map();
  const f = state.focusId;
  if (!f || !P(f)) return finishLayout(nodes, linkSpecs, coupleSpecs);

  const addNode = (id, x, row, role) => {
    const n = (keyCount.get(id) || 0) + 1;
    keyCount.set(id, n);
    const node = { key: `${id}#${n}`, id, x, y: row * ROW, role };
    nodes.push(node);
    return node;
  };
  const firstNode = (id) => nodes.find((n) => n.id === id);
  const link = (parents, child, bus = 0) => {
    if (parents.length) linkSpecs.push({ parents, child, bus });
  };
  const sharedParents = (childNode, parentNodes) => parentNodes.filter((pn) => P(childNode.id).parents.includes(pn.id));
  const centreOf = (ns) => {
    const xs = ns.map((n) => n.x);
    return (Math.min(...xs) + Math.max(...xs)) / 2;
  };
  const extents = () => {
    const m = new Map();
    for (const n of nodes) {
      const r = Math.round(n.y / ROW);
      const e = m.get(r);
      if (!e) m.set(r, [n.x - CW / 2, n.x + CW / 2]);
      else {
        e[0] = Math.min(e[0], n.x - CW / 2);
        e[1] = Math.max(e[1], n.x + CW / 2);
      }
    }
    return m;
  };

  const up = state.up;
  const ext = state.extended && up > 0;
  const seen = new Set([f]);
  const focusParents = up > 0 ? parentsOf(f) : [];
  focusParents.forEach((p) => seen.add(p));
  const sibs = up > 0 ? siblingsOf(f) : [];
  sibs.forEach((s) => seen.add(s));
  const partners = spousesOf(f).filter((s) => !seen.has(s));
  const primary = partners[0] || null;
  let inLawParents = [];
  let inLawSibs = [];
  if (ext && primary) {
    inLawParents = parentsOf(primary).filter((p) => !seen.has(p) && p !== f);
    inLawSibs = siblingsOf(primary).filter((s) => !seen.has(s) && s !== f && !partners.includes(s));
    [...inLawParents, ...inLawSibs].forEach((x) => seen.add(x));
  }
  const showInLaws = inLawParents.length + inLawSibs.length > 0;

  /* ---------- descendant subtrees: build, measure, then place */
  function buildDesc(id, depth) {
    const sp = spousesOf(id).filter((s) => !seen.has(s));
    sp.forEach((s) => seen.add(s));
    // arrange partners: [p2, person, p1, p3...] so the first two lines don't cross
    const unit = sp.length >= 2 ? [sp[1], id, sp[0], ...sp.slice(2)] : [id, ...sp];
    const groups = [];
    if (depth > 0) {
      const kids = childrenOf(id).filter((k) => !seen.has(k));
      kids.forEach((k) => seen.add(k));
      const byCo = new Map([[null, []], ...sp.map((s) => [s, []])]);
      for (const k of kids) {
        const other = P(k).parents.find((x) => x !== id);
        (byCo.has(other) ? byCo.get(other) : byCo.get(null)).push(k);
      }
      // child groups follow the partners' left→right order
      const order = [null, ...unit.filter((u) => u !== id)].sort(
        (a, b) => unit.indexOf(a === null ? id : a) - unit.indexOf(b === null ? id : b),
      );
      for (const co of order) {
        const ks = byCo.get(co);
        if (ks && ks.length) groups.push({ co, kids: ks.map((k) => buildDesc(k, depth - 1)) });
      }
    }
    const unitW = unit.length * CW + (unit.length - 1) * SG;
    const all = groups.flatMap((g) => g.kids);
    const kidsW = all.reduce((s, k) => s + k.w, 0) + Math.max(0, all.length - 1) * HG;
    return { id, unit, groups, unitW, kidsW, w: Math.max(unitW, kidsW) };
  }

  function placeDesc(t, cx, row, roleOfPerson) {
    const start = cx - t.unitW / 2;
    const placed = {};
    t.unit.forEach((uid, i) => {
      placed[uid] = addNode(uid, start + i * (CW + SG) + CW / 2, row, uid === t.id ? roleOfPerson : 'spouse');
    });
    for (let i = 0; i < t.unit.length - 1; i++) coupleSpecs.push([placed[t.unit[i]], placed[t.unit[i + 1]]]);
    const me = placed[t.id];
    let x = cx - t.kidsW / 2;
    t.groups.forEach((g, gi) => {
      const parents = g.co && placed[g.co] ? [me, placed[g.co]] : [me];
      for (const k of g.kids) {
        const kn = placeDesc(k, x + k.w / 2, row + 1, 'desc');
        link(parents, kn, (gi - (t.groups.length - 1) / 2) * 10);
        x += k.w + HG;
      }
    });
    return me;
  }

  /* ---------- row 0: focus, partners, siblings, partner's siblings */
  const ft = buildDesc(f, state.down);
  const fNode = placeDesc(ft, 0, 0, 'focus');
  let left;
  let right;
  if (showInLaws) {
    left = sibs;
    right = inLawSibs;
  } else {
    const order = [...sibs, f].sort(byBirth);
    const i = order.indexOf(f);
    left = order.slice(0, i);
    right = order.slice(i + 1);
  }
  const leftNodes = [];
  let lx = -ft.unitW / 2 - HG;
  for (const id of [...left].reverse()) {
    leftNodes.unshift(addNode(id, lx - CW / 2, 0, 'sibling'));
    lx -= CW + HG;
  }
  const rightNodes = [];
  let rx = ft.unitW / 2 + HG;
  for (const id of right) {
    rightNodes.push(addNode(id, rx + CW / 2, 0, showInLaws ? 'inlaw' : 'sibling'));
    rx += CW + HG;
  }

  /* ---------- row -1: parents (and partner's parents) */
  const ancW = (id, depth) => {
    if (depth <= 0) return CW;
    const ps = parentsOf(id);
    if (!ps.length) return CW;
    return Math.max(CW, ps.reduce((s, p) => s + ancW(p, depth - 1), 0) + (ps.length - 1) * HG);
  };

  function placeParents(ps, cx, row, depth, childNodes) {
    const widths = ps.map((p) => ancW(p, depth - 1));
    const total = widths.reduce((a, b) => a + b, 0) + (ps.length - 1) * HG;
    let x = cx - total / 2;
    const pn = ps.map((p, i) => {
      const node = addNode(p, x + widths[i] / 2, row, 'ancestor');
      x += widths[i] + HG;
      if (depth - 1 > 0) {
        const gps = parentsOf(p);
        if (gps.length) placeParents(gps, node.x, row - 1, depth - 1, [node]);
      }
      return node;
    });
    if (pn.length === 2) coupleSpecs.push([pn[0], pn[1]]);
    for (const c of childNodes) link(sharedParents(c, pn), c);
    return pn;
  }

  const famKids = [...leftNodes, fNode, ...(showInLaws ? [] : rightNodes)];
  let parentNodes = [];
  if (focusParents.length) {
    const widths = focusParents.map((p) => ancW(p, up - 1));
    const total = widths.reduce((a, b) => a + b, 0) + (focusParents.length - 1) * HG;
    let x = centreOf(famKids) - total / 2;
    parentNodes = focusParents.map((p, i) => {
      const n = addNode(p, x + widths[i] / 2, -1, 'ancestor');
      x += widths[i] + HG;
      return n;
    });
    if (parentNodes.length === 2) coupleSpecs.push([parentNodes[0], parentNodes[1]]);
    for (const k of famKids) link(sharedParents(k, parentNodes), k);
  }

  if (inLawParents.length) {
    const kids = [firstNode(primary), ...rightNodes];
    const total = inLawParents.length * CW + (inLawParents.length - 1) * HG;
    let x = centreOf(kids) - total / 2;
    const ipn = inLawParents.map((p) => {
      const n = addNode(p, x + CW / 2, -1, 'inlaw');
      x += CW + HG;
      return n;
    });
    if (parentNodes.length) {
      const need = Math.max(...parentNodes.map((n) => n.x)) + CW + HG * 2 - Math.min(...ipn.map((n) => n.x));
      if (need > 0) ipn.forEach((n) => (n.x += need));
    }
    if (ipn.length === 2) coupleSpecs.push([ipn[0], ipn[1]]);
    for (const k of kids) link(sharedParents(k, ipn), k, 8);
  }

  /* ---------- aunts & uncles (row -1) with cousins (row 0), packed outward */
  const sideRelatives = [[], []];
  if (ext && up >= 2) {
    parentNodes.forEach((pn, side) => {
      const ids = siblingsOf(pn.id).filter((s) => !seen.has(s));
      ids.forEach((s) => seen.add(s));
      const toLeft = side === 0;
      for (const a of toLeft ? [...ids].reverse() : ids) {
        const t = buildDesc(a, 1);
        const e = extents();
        const r1 = e.get(-1);
        const r0 = e.get(0);
        let cx;
        if (toLeft) {
          cx = r1[0] - HG - t.unitW / 2;
          if (t.kidsW && r0) cx = Math.min(cx, r0[0] - HG - t.kidsW / 2);
        } else {
          cx = r1[1] + HG + t.unitW / 2;
          if (t.kidsW && r0) cx = Math.max(cx, r0[1] + HG + t.kidsW / 2);
        }
        sideRelatives[side].push(placeDesc(t, cx, -1, 'relative'));
      }
    });
  }

  /* ---------- grandparents and above */
  if (up >= 2) {
    parentNodes.forEach((pn, side) => {
      const gps = parentsOf(pn.id);
      if (!gps.length) return;
      const kids = [pn, ...sideRelatives[side]];
      placeParents(gps, centreOf(kids), -2, up - 1, kids);
    });
  }

  return finishLayout(nodes, linkSpecs, coupleSpecs);
}

// rounded elbow going downwards: (x0,y0) -> bus at by -> (x1,y1)
function elbow(x0, y0, x1, y1, by) {
  if (Math.abs(x1 - x0) < 0.5) return `M${x0},${y0}V${y1}`;
  const dir = x1 > x0 ? 1 : -1;
  const r = Math.max(0, Math.min(14, Math.abs(x1 - x0) / 2, by - y0, y1 - by));
  return `M${x0},${y0}V${by - r}Q${x0},${by} ${x0 + dir * r},${by}H${x1 - dir * r}Q${x1},${by} ${x1},${by + r}V${y1}`;
}

function finishLayout(nodes, linkSpecs, coupleSpecs) {
  const links = linkSpecs.map(({ parents, child, bus }) => {
    let ox;
    let oy;
    if (parents.length === 2 && parents[0].y === parents[1].y) {
      ox = (parents[0].x + parents[1].x) / 2;
      oy = parents[0].y + CH / 2;
    } else {
      ox = parents[0].x;
      oy = parents[0].y + CH;
    }
    const types = P(child.id).parentTypes || {};
    const dashed = parents.some((pn) => types[pn.id] && types[pn.id] !== 'birth');
    return { d: elbow(ox, oy, child.x, child.y, child.y - VG / 2 + bus), dashed };
  });
  const marriages = coupleSpecs.map(([a, b]) => {
    const [l, r] = a.x < b.x ? [a, b] : [b, a];
    const y = l.y + CH / 2;
    const info = (P(a.id).partnerInfo || {})[b.id] || {};
    return {
      d: `M${l.x + CW / 2},${y}H${r.x - CW / 2}`,
      x: (l.x + r.x) / 2,
      y,
      ring: P(a.id).spouses.includes(b.id),
      ended: endedType(info.type),
    };
  });
  return { nodes, links, marriages };
}

/* --------------------------------------------------------------- render */

const cardEls = new Map(); // key -> element
let lastLayout = null;

function cardHTML(p, role) {
  const sub = nameIn(p, 'occupation') || placeIn(p.birthPlace) || '';
  const rel = relToHome(p.id);
  const name = fullName(p);
  let quick = '';
  if (role === 'focus') {
    if (p.parents.filter(P).length < 2) quick += `<button class="quick q-top" data-quick="parent" data-tip="${esc(t('Add parent'))}">${ICON.plus}</button>`;
    quick += `<button class="quick q-right" data-quick="spouse" data-tip="${esc(t('Add partner'))}">${ICON.plus}</button>`;
    quick += `<button class="quick q-bottom" data-quick="child" data-tip="${esc(t('Add child'))}">${ICON.plus}</button>`;
  }
  return `
    <span class="home-badge" title="${esc(t('Home person'))}">${ICON.home}</span>
    ${rel ? `<span class="rel-pill" title="${esc(capFirst(rel))}">${esc(capFirst(rel))}</span>` : ''}
    <div class="avatar">${avatarHTML(p)}</div>
    <div class="info">
      <div class="name${textLen(name) > 17 ? ' wrapped' : ''}" title="${esc(name)}">${esc(name)}</div>
      <div class="dates">${esc(lifespan(p)) || '&nbsp;'}</div>
      ${sub ? `<div class="meta">${esc(sub)}</div>` : ''}
    </div>
    ${quick}`;
}

function render({ animate = true } = {}) {
  clearRelationCache();
  const n = Object.keys(state.people).length;
  const has = n > 0;
  $('#empty').hidden = has;
  $('#genDock').hidden = !has;
  $('.dock.right').hidden = !has;
  $('#count').textContent = n ? t(n === 1 ? '{n} person' : '{n} people', { n: num(n) }) : t('Start your story');
  $('#upVal').textContent = num(state.up);
  $('#downVal').textContent = num(state.down);
  $('#extBtn').setAttribute('aria-pressed', String(state.extended));

  const L = computeLayout();
  lastLayout = L;
  const container = $('#cards');
  const used = new Set();

  for (const node of L.nodes) {
    const p = P(node.id);
    let el = cardEls.get(node.key);
    const isNew = !el;
    if (isNew) {
      el = document.createElement('div');
      el.dataset.key = node.key;
      container.append(el);
      cardEls.set(node.key, el);
    }
    el.dataset.id = node.id;
    el.className = [
      'card',
      p.gender || 'unknown',
      node.role,
      p.deceased ? 'deceased' : '',
      node.id === state.focusId ? 'focus' : '',
      node.id === state.settings.homeId ? 'home' : '',
    ].join(' ');
    const html = cardHTML(p, node.role);
    if (el._html !== html) {
      el.innerHTML = html;
      el._html = html;
    }
    const t = `translate(${Math.round(node.x - CW / 2)}px, ${Math.round(node.y)}px)`;
    if (isNew) {
      el.style.transition = 'none';
      el.style.transform = t;
      el.classList.add('entering');
      el.getBoundingClientRect();
      el.style.transition = '';
      el.classList.remove('entering');
    } else {
      if (!animate) el.style.transition = 'none';
      el.style.transform = t;
      if (!animate) {
        el.getBoundingClientRect();
        el.style.transition = '';
      }
    }
    used.add(node.key);
  }
  for (const [key, el] of cardEls) {
    if (!used.has(key)) {
      cardEls.delete(key);
      el.classList.add('leaving');
      setTimeout(() => el.remove(), 400);
    }
  }

  $('#links').innerHTML = `<g class="fresh">
      ${L.links.map((l) => `<path class="${l.dashed ? 'dashed' : ''}" d="${l.d}"/>`).join('')}
      ${L.marriages.map((m) => `<path class="marriage${m.ended ? ' ended' : ''}" d="${m.d}"/>`).join('')}
      ${L.marriages.filter((m) => m.ring).map(ringSVG).join('')}
    </g>`;
}

const HEART = 'M12 21s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6-8 11-8 11z';
const ringSVG = (m) =>
  `<g class="ring${m.ended ? ' ended' : ''}" transform="translate(${m.x},${m.y})"><circle r="10"/><path transform="translate(-5.5,-5.2) scale(.46)" d="${HEART}"/></g>`;

/* ------------------------------------------------------------ pan & zoom */

const viewport = $('#viewport');
const world = $('#world');

/** snap to whole device pixels so text is not smeared across two pixels */
const snapPx = (v) => {
  const dpr = window.devicePixelRatio || 1;
  return Math.round(v * dpr) / dpr;
};

function applyView(animate = false) {
  world.classList.toggle('animate', animate);
  const { x, y } = state.view;
  // a zoom within half a percent of 100% is shown at exactly 100%, the sharpest
  const k = Math.abs(state.view.k - 1) < 0.005 ? 1 : state.view.k;
  // while moving, the browser may treat the tree as one picture (fast but soft);
  // once still, drop that hint so it redraws the text crisply at the new zoom
  world.classList.add('moving');
  world.style.transform = `translate(${snapPx(x)}px, ${snapPx(y)}px) scale(${k})`;
  clearTimeout(applyView.t);
  applyView.t = setTimeout(() => world.classList.remove('animate', 'moving'), animate ? 600 : 160);
}

function visibleArea() {
  const top = 68;
  const right = state.panelOpen && window.innerWidth > 760 ? 420 : 0;
  return { left: 0, top, width: window.innerWidth - right, height: window.innerHeight - top };
}

function centerOn(id, animate = true, k = state.view.k) {
  const node = lastLayout?.nodes.find((n) => n.id === id);
  if (!node) return;
  const a = visibleArea();
  state.view.k = k;
  state.view.x = a.left + a.width / 2 - node.x * k;
  state.view.y = a.top + a.height / 2 - (node.y + CH / 2) * k;
  applyView(animate);
}

function layoutBounds(L = lastLayout) {
  const xs = L.nodes.map((n) => n.x);
  const ys = L.nodes.map((n) => n.y);
  return { minX: Math.min(...xs) - CW / 2, maxX: Math.max(...xs) + CW / 2, minY: Math.min(...ys), maxY: Math.max(...ys) + CH };
}

function fit(animate = true) {
  if (!lastLayout || !lastLayout.nodes.length) return;
  const { minX, maxX, minY, maxY } = layoutBounds();
  const a = visibleArea();
  const pad = 70;
  const k = Math.max(0.15, Math.min(1.15, (a.width - pad * 2) / (maxX - minX), (a.height - pad * 2) / (maxY - minY)));
  state.view.k = k;
  state.view.x = a.left + a.width / 2 - ((minX + maxX) / 2) * k;
  state.view.y = a.top + a.height / 2 - ((minY + maxY) / 2) * k;
  applyView(animate);
}

const clampK = (k) => Math.max(0.15, Math.min(2.5, k));
function zoomAt(factor, cx, cy, animate = false) {
  const k0 = state.view.k;
  const k = clampK(k0 * factor);
  state.view.x = cx - ((cx - state.view.x) * k) / k0;
  state.view.y = cy - ((cy - state.view.y) * k) / k0;
  state.view.k = k;
  applyView(animate);
}

// one pointer drags, two pointers pinch-zoom (and pan)
const pointers = new Map();
let drag = null;
let pinch = null;
let suppressClick = false;

function startPinch() {
  const [a, b] = [...pointers.values()];
  pinch = {
    dist: Math.hypot(a.x - b.x, a.y - b.y) || 1,
    mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
    k: state.view.k,
    vx: state.view.x,
    vy: state.view.y,
  };
  drag = null;
}

viewport.addEventListener('pointerdown', (e) => {
  if ((e.pointerType === 'mouse' && e.button !== 0) || e.target.closest('.dock, .empty')) return;
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 1) {
    drag = { x: e.clientX, y: e.clientY, vx: state.view.x, vy: state.view.y, moved: false };
    suppressClick = false;
  } else if (pointers.size === 2) {
    startPinch();
    suppressClick = true;
  }
});
window.addEventListener('pointermove', (e) => {
  if (!pointers.has(e.pointerId)) return;
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch && pointers.size >= 2) {
    const [a, b] = [...pointers.values()];
    const dist = Math.hypot(a.x - b.x, a.y - b.y) || 1;
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const k = clampK((pinch.k * dist) / pinch.dist);
    // keep the world point that was under the fingers' midpoint under it
    const wx = (pinch.mid.x - pinch.vx) / pinch.k;
    const wy = (pinch.mid.y - pinch.vy) / pinch.k;
    state.view = { x: mid.x - wx * k, y: mid.y - wy * k, k };
    applyView(false);
    return;
  }
  if (!drag) return;
  const dx = e.clientX - drag.x;
  const dy = e.clientY - drag.y;
  if (!drag.moved && Math.hypot(dx, dy) < 5) return;
  drag.moved = true;
  viewport.classList.add('dragging');
  state.view.x = drag.vx + dx;
  state.view.y = drag.vy + dy;
  applyView(false);
});
function endPointer(e) {
  if (!pointers.has(e.pointerId)) return;
  pointers.delete(e.pointerId);
  if (drag?.moved) suppressClick = true;
  if (pinch && pointers.size < 2) {
    pinch = null;
    // carry on panning with the finger that is still down
    const rest = [...pointers.values()][0];
    drag = rest ? { x: rest.x, y: rest.y, vx: state.view.x, vy: state.view.y, moved: true } : null;
  }
  if (!pointers.size) {
    drag = null;
    viewport.classList.remove('dragging');
  }
}
window.addEventListener('pointerup', endPointer);
window.addEventListener('pointercancel', endPointer);

/** a notched mouse wheel (big whole steps), as opposed to a trackpad's smooth deltas */
const isMouseWheel = (e) => e.deltaMode !== 0 || (e.deltaX === 0 && Number.isInteger(e.deltaY) && Math.abs(e.deltaY) >= 50);
/** one wheel notch = one gentle step; trackpad pinch follows the fingers */
const wheelZoomFactor = (e) => (isMouseWheel(e) ? Math.exp(-Math.sign(e.deltaY) * 0.12) : Math.exp(-e.deltaY * 0.01));

viewport.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    if (e.ctrlKey || e.metaKey || isMouseWheel(e)) {
      zoomAt(wheelZoomFactor(e), e.clientX, e.clientY);
    } else {
      state.view.x -= e.deltaX;
      state.view.y -= e.deltaY;
      applyView(false);
    }
  },
  { passive: false },
);
/*
 * Ctrl/⌘ + wheel and trackpad pinch anywhere else (top bar, details panel, docks, other pages)
 * would zoom the whole web page. Never let them: on the tree they zoom the tree instead.
 */
window.addEventListener(
  'wheel',
  (e) => {
    if (!(e.ctrlKey || e.metaKey) || viewport.contains(e.target)) return;
    e.preventDefault();
    if (state.page === 'tree' && !e.target.closest('.modal-backdrop')) zoomAt(wheelZoomFactor(e), e.clientX, e.clientY);
  },
  { passive: false, capture: true },
);
// Ctrl/⌘ + plus / minus / 0 zoom the tree too, instead of the page
window.addEventListener('keydown', (e) => {
  if (!(e.ctrlKey || e.metaKey) || e.altKey || state.page !== 'tree') return;
  if (!['=', '+', '-', '_', '0'].includes(e.key)) return;
  e.preventDefault();
  if (e.key === '0') return centerOn(state.focusId, true, 1);
  zoomAt(e.key === '-' || e.key === '_' ? 0.8 : 1.25, innerWidth / 2, innerHeight / 2, true);
});
// Safari trackpad pinch (Safari sends gesture events instead of ctrl + wheel)
let gestureK = 1;
document.addEventListener('gesturestart', (e) => {
  e.preventDefault();
  gestureK = state.view.k;
});
document.addEventListener('gesturechange', (e) => {
  e.preventDefault();
  if (state.page === 'tree') zoomAt((gestureK * e.scale) / state.view.k, e.clientX, e.clientY);
});

$('#zoomIn').onclick = () => zoomAt(1.25, innerWidth / 2, innerHeight / 2, true);
$('#zoomOut').onclick = () => zoomAt(0.8, innerWidth / 2, innerHeight / 2, true);
$('#fitBtn').onclick = () => fit();
$('#centerBtn').onclick = () => centerOn(state.focusId);

/* ---------------------------------------------------------------- pages */

function showPage(page) {
  state.page = page;
  $$('#tabs [data-page]').forEach((b) => b.classList.toggle('on', b.dataset.page === page));
  const tree = page === 'tree';
  $('#viewport').hidden = !tree;
  $$('.view-page').forEach((s) => (s.hidden = s.id !== `page-${page}`));
  if (!tree) {
    closePanel();
    renderPage();
  } else {
    render({ animate: false });
    centerOn(state.focusId, false);
  }
  if (location.hash !== (tree ? `#${state.focusId || ''}` : `#/${page}`)) {
    history.replaceState(null, '', tree ? `#${state.focusId || ''}` : `#/${page}`);
  }
}
$$('#tabs [data-page]').forEach((b) => (b.onclick = () => showPage(b.dataset.page)));

function renderPage() {
  if (state.page !== 'tree' && window.Pages && Pages[state.page]) Pages[state.page]();
}

/** after any data change: redraw whichever page is visible */
function refreshAll() {
  if (state.page === 'tree') render();
  else renderPage();
  if (state.panelOpen && P($('#panelBody').dataset.id)) showPanel($('#panelBody').dataset.id);
}

/* ---------------------------------------------------------------- focus */

function setFocus(id, { openPanel = true, recenter = true } = {}) {
  if (!P(id)) return;
  state.focusId = id;
  if (state.page !== 'tree') {
    state.page = 'tree';
    $$('#tabs [data-page]').forEach((b) => b.classList.toggle('on', b.dataset.page === 'tree'));
    $('#viewport').hidden = false;
    $$('.view-page').forEach((s) => (s.hidden = true));
  }
  if (location.hash.slice(1) !== id) history.replaceState(null, '', `#${id}`);
  render();
  if (openPanel) showPanel(id);
  if (recenter) centerOn(id);
}

$('#cards').addEventListener('click', (e) => {
  if (suppressClick) {
    suppressClick = false;
    return;
  }
  const card = e.target.closest('.card');
  if (!card) return;
  const id = card.dataset.id;
  const q = e.target.closest('[data-quick]');
  if (q) {
    e.stopPropagation();
    return quickAdd(q.dataset.quick, id);
  }
  setFocus(id);
});

$('#cards').addEventListener('dblclick', (e) => {
  const card = e.target.closest('.card');
  if (card && !e.target.closest('[data-quick]')) openForm({ id: card.dataset.id });
});

$('#homeBtn').onclick = () => {
  const h = state.settings.homeId;
  if (h && P(h)) setFocus(h);
  else showPage('tree');
};

const saveGen = () => localStorage.setItem('ft-gen', JSON.stringify({ up: state.up, down: state.down, extended: state.extended }));
$$('[data-step]').forEach((b) => {
  b.onclick = () => {
    const key = b.dataset.step;
    state[key] = Math.max(0, Math.min(10, state[key] + Number(b.dataset.d)));
    saveGen();
    render();
  };
});
$('#extBtn').onclick = () => {
  state.extended = !state.extended;
  saveGen();
  render();
  toast(state.extended ? t('Showing aunts, uncles, cousins and in-laws') : t('Showing direct family only'));
};

/* ---------------------------------------------------------------- panel */

function chipHTML(id, { removable = false, note = '' } = {}) {
  const p = P(id);
  if (!p) return '';
  return `<button type="button" class="person-chip ${p.gender || ''}" data-goto="${esc(id)}">
    ${miniAvatar(p)}${esc(fullName(p))}${note ? `<em class="chip-note">${esc(note)}</em>` : ''}${removable ? `<span class="x" data-remove="${esc(id)}" aria-label="×">×</span>` : ''}
  </button>`;
}

function partnerSummary(id, s) {
  const info = (P(id).partnerInfo || {})[s] || {};
  const type = info.type || 'married';
  const bits = [t(PARTNER_TYPES[type] || 'Married')];
  if (info.date) bits.push(prettyDate(info.date));
  if (info.place) bits.push(placeIn(info.place));
  if (endedType(type) && info.endDate) bits.push(t('ended {date}', { date: prettyDate(info.endDate) }));
  return bits.join(' · ');
}

function timelineItems(id) {
  const p = P(id);
  const items = [];
  const add = (date, icon, title, sub, kind) => items.push({ date: date || '', icon, title, sub: sub || '', kind });
  if (p.birthDate || p.birthPlace) add(p.birthDate, '👶', t('Born'), placeIn(p.birthPlace), 'birth');
  for (const e of p.events || []) {
    const et = EVENT_TYPES[e.type] || EVENT_TYPES.other;
    add(e.date, et.icon, e.description || t(et.label), [e.description ? t(et.label) : '', placeIn(e.place)].filter(Boolean).join(' · '), 'event');
  }
  for (const s of spousesOf(id)) {
    const info = p.partnerInfo[s] || {};
    const name = fullName(P(s));
    const verb = info.type === 'engaged' ? 'Engaged to {name}' : info.type === 'partner' ? 'Together with {name}' : 'Married {name}';
    if (info.date) add(info.date, info.type === 'engaged' ? '💍' : '💒', t(verb, { name }), placeIn(info.place), 'family');
    if (endedType(info.type) && info.endDate) add(info.endDate, '💔', t(info.type === 'divorced' ? 'Divorced from {name}' : 'Separated from {name}', { name }), '', 'family');
    if (!endedType(info.type) && P(s).deathDate && (!p.deathDate || dateKey(P(s).deathDate) <= dateKey(p.deathDate))) {
      add(P(s).deathDate, '🕯️', capFirst(t('{rel} {name} died', { rel: t(gender3(P(s), 'husband', 'wife', 'partner')), name: shortName(P(s)) })), '', 'loss');
    }
  }
  for (const c of childrenOf(id)) {
    const C = P(c);
    if (C.birthDate) add(C.birthDate, '🍼', capFirst(t('{rel} {name} born', { rel: t(gender3(C, 'son', 'daughter', 'child')), name: shortName(C) })), placeIn(C.birthPlace), 'family');
  }
  const born = dateKey(p.birthDate);
  for (const par of parentsOf(id)) {
    const Q = P(par);
    if (Q.deathDate && (!born || dateKey(Q.deathDate) >= born) && (!p.deathDate || dateKey(Q.deathDate) <= dateKey(p.deathDate))) {
      add(Q.deathDate, '🕯️', capFirst(t('{rel} {name} died', { rel: t(gender3(Q, 'father', 'mother', 'parent')), name: shortName(Q) })), '', 'loss');
    }
  }
  if (p.deceased) add(p.deathDate, '🕊️', t('Died'), placeIn(p.deathPlace), 'death');
  const rank = { birth: 0, death: 2 };
  return items
    .map((it) => ({ ...it, key: dateKey(it.date), age: it.date && p.birthDate && it.kind !== 'birth' ? yearsBetween(p.birthDate, it.date) : null }))
    .sort((a, b) => {
      if (a.kind === 'birth') return -1;
      if (b.kind === 'birth') return 1;
      if (a.key === null || b.key === null) return (a.key === null) - (b.key === null) || (rank[a.kind] ?? 1) - (rank[b.kind] ?? 1);
      return a.key - b.key || (rank[a.kind] ?? 1) - (rank[b.kind] ?? 1);
    });
}

function timelineHTML(id) {
  const items = timelineItems(id);
  if (items.length < 2 && !(P(id).events || []).length) return '';
  return `<ol class="timeline">${items
    .map(
      (it) => `<li class="t-item k-${it.kind}">
        <span class="t-dot">${it.icon}</span>
        <div class="t-body">
          <div class="t-date">${esc(prettyDate(it.date) || t('Date unknown'))}${it.age !== null && it.age >= 0 ? esc(t(' · age {n}', { n: num(it.age) })) : ''}</div>
          <div class="t-title">${esc(it.title)}</div>
          ${it.sub ? `<div class="t-sub">${esc(it.sub)}</div>` : ''}
        </div>
      </li>`,
    )
    .join('')}</ol>`;
}

function showPanel(id) {
  const p = P(id);
  if (!p) return closePanel();
  const parents = parentsOf(id);
  const spouses = spousesOf(id);
  const kids = childrenOf(id);
  const sibs = siblingsOf(id);
  const home = state.settings.homeId;
  const isHome = home === id;

  const facts = [];
  const born = [prettyDate(p.birthDate), placeIn(p.birthPlace)].filter(Boolean).join(' · ');
  if (born) facts.push([t('Born'), born]);
  if (p.deceased) {
    const died = [prettyDate(p.deathDate), placeIn(p.deathPlace)].filter(Boolean).join(' · ');
    facts.push([t('Died'), died || t('Date unknown')]);
  }
  const age = ageText(p);
  if (age) facts.push([p.deceased ? t('Lived') : t('Age'), age]);
  if (p.occupation) facts.push([t('Occupation'), nameIn(p, 'occupation')]);
  if (p.birthName && p.birthName !== p.lastName) facts.push([t('Born as'), `${nameIn(p, 'firstName')} ${nameIn(p, 'birthName')}`.trim()]);

  const chips = (ids, note) => ids.map((x) => chipHTML(x, { note: note ? note(x) : '' })).join('');
  const group = (label, html) => (html ? `<div class="rel-group"><div class="rel-label">${label}</div><div class="rel-list">${html}</div></div>` : '');
  const partnersHTML = spouses.length
    ? `<div class="rel-group"><div class="rel-label">${spouses.length > 1 ? t('Partners') : t('Partner')}</div>${spouses
        .map((s) => `<div class="partner-line">${chipHTML(s)}<span class="partner-meta">${esc(partnerSummary(id, s))}</span></div>`)
        .join('')}</div>`
    : '';
  const familyHTML =
    group(t('Parents'), chips(parents, (x) => (p.parentTypes[x] && p.parentTypes[x] !== 'birth' ? t(PARENT_TYPES[p.parentTypes[x]]) : ''))) +
    partnersHTML +
    group(t('Children'), chips(kids, (x) => {
      const pt = (P(x).parentTypes || {})[id];
      return pt && pt !== 'birth' ? t(PARENT_TYPES[pt]) : '';
    })) +
    group(t('Siblings'), chips(sibs, (x) => (isHalfSibling(id, x) ? t('half') : '')));

  let relTag = '';
  if (home && P(home) && !isHome) {
    const phrase = relPhrase(shortName(P(home)), home, id);
    relTag = phrase
      ? `<button class="tag rel" data-act="relate" title="${esc(t('How are they related?'))}">${ICON.link}${esc(phrase)}</button>`
      : `<button class="tag" data-act="relate">${esc(t('Not linked to {name}', { name: shortName(P(home)) }))}</button>`;
  }
  const genderLabel = { male: t('Male'), female: t('Female'), other: t('Other') }[p.gender];
  const timeline = timelineHTML(id);

  $('#panelBody').innerHTML = `
    <div class="p-hero ${p.gender || ''}">
      <div class="avatar">${avatarHTML(p)}</div>
      <h2>${esc(fullName(p))}</h2>
      ${p.nickname ? `<div class="aka">“${esc(nameIn(p, 'nickname'))}”</div>` : ''}
      ${lifespan(p) ? `<div class="life">${esc(lifespan(p))}</div>` : ''}
      <div class="tags">
        ${isHome ? `<span class="tag home">${t('Home person')}</span>` : ''}
        ${relTag}
        ${genderLabel ? `<span class="tag">${genderLabel}</span>` : ''}
        ${p.deceased ? `<span class="tag">${t('In memory')}</span>` : ''}
      </div>
    </div>
    <div class="p-actions">
      <button data-act="parent" ${parents.length >= 2 ? `disabled title="${esc(t('Already has two parents'))}"` : ''}>${ICON.parent}${t('Parent')}</button>
      <button data-act="spouse">${ICON.partner}${t('Partner')}</button>
      <button data-act="child">${ICON.child}${t('Child')}</button>
      <button data-act="sibling" ${parents.length ? '' : `disabled title="${esc(t('Add a parent first'))}"`}>${ICON.sibling}${t('Sibling')}</button>
    </div>
    ${facts.length ? `<div class="p-section"><h3>${t('About')}</h3><dl class="facts">${facts.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl></div>` : ''}
    ${p.notes ? `<div class="p-section"><h3>${esc(t('Story & notes'))}</h3><p class="notes">${esc(p.notes)}</p></div>` : ''}
    ${timeline ? `<div class="p-section"><h3>${t('Life timeline')}</h3>${timeline}</div>` : ''}
    ${familyHTML ? `<div class="p-section"><h3>${t('Family')}</h3>${familyHTML}</div>` : ''}
    <div class="p-footer">
      <button class="btn ghost danger-text" data-act="delete">${ICON.trash}${t('Delete')}</button>
      <div style="display:flex;gap:6px">
        ${isHome ? '' : `<button class="btn ghost" data-act="home">${ICON.home}${t('Set as home')}</button>`}
        <button class="btn primary" data-act="edit">${ICON.edit}${t('Edit')}</button>
      </div>
    </div>`;
  $('#panelBody').dataset.id = id;
  $('#panel').classList.add('open');
  $('#panel').setAttribute('aria-hidden', 'false');
  state.panelOpen = true;
}

function closePanel() {
  $('#panel').classList.remove('open');
  $('#panel').setAttribute('aria-hidden', 'true');
  state.panelOpen = false;
}
$('#panelClose').onclick = closePanel;

$('#panelBody').addEventListener('click', async (e) => {
  const id = $('#panelBody').dataset.id;
  const go = e.target.closest('[data-goto]');
  if (go) return setFocus(go.dataset.goto);
  const act = e.target.closest('[data-act]')?.dataset.act;
  if (!act) return;
  if (act === 'edit') return openForm({ id });
  if (act === 'delete') return deletePerson(id);
  if (act === 'relate') return openRelate(state.settings.homeId, id);
  if (act === 'home') {
    applySnapshot(await api('PUT', '/api/settings', { homeId: id }));
    toast(t('{name} is now the home person', { name: fullName(P(id)) }));
    render();
    return showPanel(id);
  }
  quickAdd(act, id);
});

async function deletePerson(id) {
  const p = P(id);
  const ok = await confirmDialog(
    t('Delete {name}?', { name: fullName(p) }),
    t('They will be removed from the tree and unlinked from their parents, partners and children. Their relatives stay in the tree. This cannot be undone (unless you have an exported backup).'),
    t('Delete'),
  );
  if (!ok) return;
  try {
    const next = parentsOf(id)[0] || spousesOf(id)[0] || childrenOf(id)[0] || siblingsOf(id)[0];
    applySnapshot(await api('DELETE', `/api/people/${encodeURIComponent(id)}`));
    toast(t('{name} was removed', { name: fullName(p) }));
    const target = (next && P(next) && next) || state.settings.homeId || Object.keys(state.people)[0];
    if (target) setFocus(target, { openPanel: state.panelOpen });
    else {
      state.focusId = null;
      closePanel();
      history.replaceState(null, '', location.pathname);
      render();
    }
  } catch (err) {
    toast(err.message, 'error');
  }
}

/* --------------------------------------------------- how are we related? */

function personSelectOptions(selected) {
  return Object.values(state.people)
    .sort((a, b) => fullName(a).localeCompare(fullName(b)))
    .map((p) => `<option value="${esc(p.id)}" ${p.id === selected ? 'selected' : ''}>${esc(fullName(p))}${lifespan(p) ? ` (${esc(lifespan(p))})` : ''}</option>`)
    .join('');
}

function openRelate(a, b) {
  const ids = Object.keys(state.people);
  if (ids.length < 2) return toast(t('Add at least two people first'));
  a = P(a) ? a : state.settings.homeId || ids[0];
  b = P(b) && b !== a ? b : state.focusId !== a && P(state.focusId) ? state.focusId : ids.find((x) => x !== a);
  $('#relA').innerHTML = personSelectOptions(a);
  $('#relB').innerHTML = personSelectOptions(b);
  $('#relModal').hidden = false;
  renderRelate();
}

function renderRelate() {
  const a = $('#relA').value;
  const b = $('#relB').value;
  const out = $('#relResult');
  if (a === b) {
    out.innerHTML = `<p class="rel-none">${t('Pick two different people.')}</p>`;
    return;
  }
  const r = relationship(a, b);
  const A = P(a);
  const B = P(b);
  if (r.kind === 'none') {
    out.innerHTML = `<div class="rel-answer"><p class="rel-none">${esc(t("{b} and {a} aren't connected in the tree yet.", { b: fullName(B), a: fullName(A) }))}</p></div>`;
    return;
  }
  const reverse = relationship(b, a);
  const step = (from, to) => `<span class="rel-step">${esc(I18N.gu ? stepWordGu(from, to) : stepWord(from, to))}</span>`;
  const pathHTML = r.path
    .map((id, i) => {
      const card = `<button type="button" class="rel-node ${P(id).gender || ''}${id === r.lca ? ' lca' : ''}" data-goto="${esc(id)}">
          ${miniAvatar(P(id))}<span class="rn-name">${esc(fullName(P(id)))}</span>
          ${id === r.lca ? `<span class="rn-tag">${t('common ancestor')}</span>` : ''}
        </button>`;
      return i === 0 ? card : `<span class="rel-arrow">${step(r.path[i - 1], id)}<svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span>${card}`;
    })
    .join('');
  let answer;
  if (I18N.gu) {
    const g = relGu(a, b);
    const rv = relGu(b, a);
    answer = `
      <div class="rel-sentence"><strong>${esc(fullName(B))}</strong> એ ${esc(shortName(A))}${g.own}</div>
      <div class="rel-big">${esc(g.label)} છે</div>
      ${rv.label ? `<div class="rel-reverse">અને ${esc(shortName(A))} એ ${esc(shortName(B))}${rv.own} ${esc(rv.label)} છે</div>` : ''}`;
  } else {
    answer = `
      <div class="rel-sentence"><strong>${esc(fullName(B))}</strong> is ${esc(shortName(A))}'s</div>
      <div class="rel-big">${esc(r.label)}</div>
      ${reverse.label ? `<div class="rel-reverse">and ${esc(shortName(A))} is ${esc(shortName(B))}'s ${esc(reverse.label)}</div>` : ''}`;
  }
  out.innerHTML = `
    <div class="rel-answer">${answer}
    </div>
    <div class="rel-path-wrap"><div class="rel-path">${pathHTML}</div></div>`;
}

$('#relA').addEventListener('change', renderRelate);
$('#relB').addEventListener('change', renderRelate);
$('#relSwap').onclick = () => {
  const a = $('#relA').value;
  $('#relA').value = $('#relB').value;
  $('#relB').value = a;
  renderRelate();
};
const closeRelate = () => ($('#relModal').hidden = true);
$('#relClose').onclick = closeRelate;
$('#relModal').addEventListener('pointerdown', (e) => {
  if (e.target.id === 'relModal') closeRelate();
});
$('#relResult').addEventListener('click', (e) => {
  const go = e.target.closest('[data-goto]');
  if (go) {
    closeRelate();
    setFocus(go.dataset.goto);
  }
});

/* --------------------------------------------------------------- quick add */

function quickAdd(kind, id) {
  const p = P(id);
  if (kind === 'parent') {
    const ps = parentsOf(id);
    if (ps.length >= 2) return toast(t('This person already has two parents'));
    const other = ps[0] ? P(ps[0]) : null;
    const gender = other ? (other.gender === 'male' ? 'female' : other.gender === 'female' ? 'male' : '') : 'male';
    return openForm({
      title: t('Add a parent of {name}', { name: fullName(p) }),
      preset: { gender, lastName: gender === 'male' ? p.birthName || p.lastName : '', spouses: other ? [other.id] : [] },
      after: async (np) => {
        const cur = P(id);
        const data = await api('PUT', `/api/people/${encodeURIComponent(id)}`, {
          ...cur,
          parents: [...cur.parents, np.id],
          parentTypes: { ...cur.parentTypes, [np.id]: 'birth' },
        });
        applySnapshot(data);
      },
      focusAfter: id,
    });
  }
  if (kind === 'spouse') {
    return openForm({
      title: t('Add a partner of {name}', { name: fullName(p) }),
      preset: { gender: p.gender === 'male' ? 'female' : p.gender === 'female' ? 'male' : '', spouses: [id] },
      focusAfter: id,
    });
  }
  if (kind === 'child') {
    const sp = spousesOf(id).filter((s) => !endedType((p.partnerInfo[s] || {}).type));
    const parents = [id];
    if (sp.length === 1) parents.push(sp[0]);
    const father = parents.map(P).find((x) => x.gender === 'male');
    return openForm({
      title: t('Add a child of {name}', { name: fullName(p) }),
      preset: { parents, lastName: (father || p).lastName },
      focusAfter: id,
    });
  }
  if (kind === 'sibling') {
    return openForm({
      title: t('Add a sibling of {name}', { name: fullName(p) }),
      preset: { parents: [...p.parents], parentTypes: { ...p.parentTypes }, lastName: p.lastName },
      focusAfter: id,
    });
  }
}

/* ------------------------------------------------------------------ form */

const form = $('#personForm');
let formCtx = null;
let formPhoto = '';
let formPartners = []; // [{id, type, date, place, endDate}]
let formEvents = []; // [{id, type, date, place, description}]

function personOptions(excludeId, selected) {
  const list = Object.values(state.people)
    .filter((p) => p.id !== excludeId)
    .sort((a, b) => fullName(a).localeCompare(fullName(b)));
  return (
    `<option value="">${t('— None —')}</option>` +
    list
      .map((p) => {
        const ls = lifespan(p);
        return `<option value="${esc(p.id)}" ${p.id === selected ? 'selected' : ''}>${esc(fullName(p))}${ls ? ` (${esc(ls)})` : ''}</option>`;
      })
      .join('')
  );
}
const typeOptions = (map, selected) =>
  Object.entries(map)
    .map(([k, v]) => `<option value="${k}" ${k === selected ? 'selected' : ''}>${esc(t(v))}</option>`)
    .join('');

function renderPartnerRows() {
  const wrap = $('#partnerRows');
  wrap.innerHTML = '';
  for (const pr of formPartners) {
    const row = document.createElement('div');
    row.className = 'partner-row';
    row.innerHTML = `
      <div class="pr-head">${chipHTML(pr.id)}<button type="button" class="icon-btn sm" data-remove-partner title="${esc(t('Unlink partner'))}">${ICON.x}</button></div>
      <div class="pr-grid">
        <label class="field"><span>${t('Relationship')}</span><select data-k="type">${typeOptions(PARTNER_TYPES, pr.type)}</select></label>
        <div class="field"><span>${t(pr.type === 'engaged' ? 'Engaged on' : pr.type === 'partner' ? 'Together since' : 'Wedding date')}</span><div class="slot-date"></div></div>
        <label class="field"><span>${t('Place')}</span><input data-k="place" value="${esc(pr.place)}" placeholder="${esc(t('Town, country'))}" autocomplete="off" /></label>
        <div class="field" ${endedType(pr.type) ? '' : 'hidden'}><span>${t(pr.type === 'divorced' ? 'Divorced on' : 'Separated on')}</span><div class="slot-end"></div></div>
      </div>`;
    row.querySelector('.slot-date').replaceWith(makeDateField(pr.date, t('Pick a date'), (v) => (pr.date = v)));
    row.querySelector('.slot-end').replaceWith(makeDateField(pr.endDate, t('Pick a date'), (v) => (pr.endDate = v)));
    row.querySelector('[data-k="type"]').addEventListener('change', (e) => {
      pr.type = e.target.value;
      renderPartnerRows();
    });
    row.querySelector('[data-k="place"]').addEventListener('input', (e) => (pr.place = e.target.value));
    row.querySelector('[data-remove-partner]').addEventListener('click', () => {
      formPartners = formPartners.filter((x) => x !== pr);
      renderPartnerRows();
    });
    row.querySelector('.person-chip').addEventListener('click', (e) => e.preventDefault());
    wrap.append(row);
  }
  const taken = new Set([formCtx?.id, ...formPartners.map((x) => x.id)]);
  const opts = Object.values(state.people)
    .filter((p) => !taken.has(p.id))
    .sort((a, b) => fullName(a).localeCompare(fullName(b)));
  $('#spouseAdd').innerHTML =
    `<option value="">${t('+ Link a partner…')}</option>` + opts.map((p) => `<option value="${esc(p.id)}">${esc(fullName(p))}</option>`).join('');
  $('#spouseAdd').hidden = !opts.length;
}

function renderEventRows() {
  const wrap = $('#eventRows');
  wrap.innerHTML = formEvents.length ? '' : `<p class="muted-note">${t('Schooling, jobs, moves, migrations, military service, awards… they appear on the life timeline and the map.')}</p>`;
  for (const ev of formEvents) {
    const row = document.createElement('div');
    row.className = 'event-row';
    row.innerHTML = `
      <select data-k="type" aria-label="${esc(t('Event type'))}">${Object.entries(EVENT_TYPES)
        .map(([k, v]) => `<option value="${k}" ${k === ev.type ? 'selected' : ''}>${v.icon} ${esc(t(v.label))}</option>`)
        .join('')}</select>
      <div class="slot-date"></div>
      <input data-k="place" value="${esc(ev.place)}" placeholder="${esc(t('Place'))}" autocomplete="off" />
      <input data-k="description" class="ev-desc" value="${esc(ev.description)}" placeholder="${esc(t('Details, e.g. Studied engineering at …'))}" autocomplete="off" />
      <button type="button" class="icon-btn sm ev-remove" title="${esc(t('Remove event'))}">${ICON.x}</button>`;
    row.querySelector('.slot-date').replaceWith(makeDateField(ev.date, t('Date'), (v) => (ev.date = v)));
    row.querySelector('[data-k="type"]').addEventListener('change', (e) => (ev.type = e.target.value));
    row.querySelector('[data-k="place"]').addEventListener('input', (e) => (ev.place = e.target.value));
    row.querySelector('[data-k="description"]').addEventListener('input', (e) => (ev.description = e.target.value));
    row.querySelector('.ev-remove').addEventListener('click', () => {
      formEvents = formEvents.filter((x) => x !== ev);
      renderEventRows();
    });
    wrap.append(row);
  }
}

function setPhoto(src) {
  formPhoto = src || '';
  $('#photoPreview').src = formPhoto || '';
  $('#photoPreview').hidden = !formPhoto;
  $('#photoPh').hidden = !!formPhoto;
  $('#photoRemove').hidden = !formPhoto;
}

function openForm(ctx) {
  formCtx = ctx;
  const editing = ctx.id ? P(ctx.id) : null;
  const d = editing || {
    firstName: '', lastName: '', birthName: '', nickname: '', gender: '', birthDate: '', birthPlace: '',
    firstNameGu: '', lastNameGu: '', birthNameGu: '', nicknameGu: '', occupationGu: '',
    deceased: false, deathDate: '', deathPlace: '', occupation: '', notes: '', photo: '',
    parents: [], spouses: [], parentTypes: {}, partnerInfo: {}, events: [],
    ...(ctx.preset || {}),
  };
  $('#formTitle').textContent = ctx.title || (editing ? t('Edit {name}', { name: fullName(editing) }) : t('Add a family member'));
  for (const k of ['firstName', 'lastName', 'birthName', 'nickname', 'birthDate', 'birthPlace', 'deathDate', 'deathPlace', 'occupation', 'notes', ...GU_FIELDS.map((f) => `${f}Gu`)]) {
    form.elements[k].value = d[k] || '';
  }
  syncGuPlaceholders();
  $$('input[name="gender"]', form).forEach((r) => (r.checked = r.value === (d.gender || '')));
  form.elements.deceased.checked = !!d.deceased;
  $('#deathFields').hidden = !d.deceased;
  const ps = d.parents || [];
  const pt = d.parentTypes || {};
  form.elements.parent1.innerHTML = personOptions(ctx.id, ps[0]);
  form.elements.parent2.innerHTML = personOptions(ctx.id, ps[1]);
  form.elements.parent1Type.value = pt[ps[0]] || 'birth';
  form.elements.parent2Type.value = pt[ps[1]] || 'birth';
  formPartners = (d.spouses || []).filter(P).map((s) => {
    const info = (d.partnerInfo || {})[s] || {};
    return { id: s, type: info.type || 'married', date: info.date || '', place: info.place || '', endDate: info.endDate || '' };
  });
  formEvents = (d.events || []).map((e) => ({ ...e }));
  renderPartnerRows();
  renderEventRows();
  setPhoto(d.photo);
  syncAllDateFields();
  $('#formError').hidden = true;
  $('#saveBtn').disabled = false;
  $('#modal').hidden = false;
  $('#personForm .modal-body').scrollTop = 0;
  setTimeout(() => form.elements.firstName.focus(), 50);
}

function closeForm() {
  dp.close();
  $('#modal').hidden = true;
  formCtx = null;
}

$$('[data-close]', form).forEach((b) => (b.onclick = closeForm));
$('#modal').addEventListener('pointerdown', (e) => {
  if (e.target.id === 'modal') closeForm();
});
form.elements.deceased.addEventListener('change', (e) => ($('#deathFields').hidden = !e.target.checked));
$('#spouseAdd').addEventListener('change', (e) => {
  if (e.target.value) formPartners.push({ id: e.target.value, type: 'married', date: '', place: '', endDate: '' });
  renderPartnerRows();
});
$('#addEvent').onclick = () => {
  formEvents.push({ id: '', type: 'residence', date: '', place: '', description: '' });
  renderEventRows();
  const rows = $$('#eventRows .event-row');
  rows[rows.length - 1]?.querySelector('[data-k="place"]').focus();
};

// photo upload (resized client-side to keep the data file small)
function loadPhoto(file) {
  if (!file || !file.type.startsWith('image/')) return toast(t('Please choose an image file'), 'error');
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      const max = 360;
      const s = Math.min(1, max / Math.min(img.width, img.height));
      const w = Math.round(img.width * s);
      const h = Math.round(img.height * s);
      const side = Math.min(w, h);
      const c = document.createElement('canvas');
      c.width = c.height = side;
      c.getContext('2d').drawImage(img, (w - side) / -2, (h - side) / -2, w, h);
      setPhoto(c.toDataURL('image/jpeg', 0.86));
    };
    img.onerror = () => toast(t('Could not read that image'), 'error');
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
}
$('#photoInput').addEventListener('change', (e) => {
  loadPhoto(e.target.files[0]);
  e.target.value = '';
});
const drop = $('#photoDrop');
drop.addEventListener('dragover', (e) => {
  e.preventDefault();
  drop.classList.add('over');
});
drop.addEventListener('dragleave', () => drop.classList.remove('over'));
drop.addEventListener('drop', (e) => {
  e.preventDefault();
  drop.classList.remove('over');
  loadPhoto(e.dataTransfer.files[0]);
});
$('#photoRemove').onclick = () => setPhoto('');

/* Gujarati spellings: the box shows the automatic spelling until something is typed */
const GU_FIELDS = ['firstName', 'lastName', 'birthName', 'nickname', 'occupation'];
function syncGuPlaceholders() {
  for (const f of GU_FIELDS) {
    const en = form.elements[f].value;
    form.elements[`${f}Gu`].placeholder = f === 'occupation' ? '' : translit(en);
  }
}
GU_FIELDS.forEach((f) => form.elements[f].addEventListener('input', syncGuPlaceholders));
$('#guFill').onclick = () => {
  for (const f of GU_FIELDS) {
    const box = form.elements[`${f}Gu`];
    if (!box.value.trim() && f !== 'occupation') box.value = translit(form.elements[f].value);
  }
};

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!formCtx) return;
  const fd = new FormData(form);
  const dead = form.elements.deceased.checked;
  const parents = [];
  const parentTypes = {};
  for (const [k, t] of [['parent1', 'parent1Type'], ['parent2', 'parent2Type']]) {
    const v = fd.get(k);
    if (v && !parents.includes(v)) {
      parents.push(v);
      parentTypes[v] = fd.get(t) || 'birth';
    }
  }
  const body = {
    firstName: fd.get('firstName'),
    lastName: fd.get('lastName'),
    birthName: fd.get('birthName'),
    nickname: fd.get('nickname'),
    ...Object.fromEntries(GU_FIELDS.map((f) => [`${f}Gu`, fd.get(`${f}Gu`)])),
    gender: fd.get('gender') || '',
    birthDate: fd.get('birthDate'),
    birthPlace: fd.get('birthPlace'),
    deceased: dead,
    deathDate: dead ? fd.get('deathDate') : '',
    deathPlace: dead ? fd.get('deathPlace') : '',
    occupation: fd.get('occupation'),
    notes: fd.get('notes'),
    photo: formPhoto,
    parents,
    parentTypes,
    spouses: formPartners.map((x) => x.id),
    partnerInfo: Object.fromEntries(
      formPartners.map((x) => [x.id, { type: x.type, date: x.date, place: x.place, endDate: endedType(x.type) ? x.endDate : '' }]),
    ),
    events: formEvents.filter((ev) => ev.date || ev.place || ev.description),
  };
  if (!String(body.firstName).trim() && !String(body.lastName).trim()) {
    $('#formError').textContent = t('Please enter at least a first or last name.');
    $('#formError').hidden = false;
    $('#formError').scrollIntoView({ block: 'nearest' });
    return;
  }
  $('#saveBtn').disabled = true;
  try {
    const ctx = formCtx;
    const data = ctx.id ? await api('PUT', `/api/people/${encodeURIComponent(ctx.id)}`, body) : await api('POST', '/api/people', body);
    applySnapshot(data);
    if (ctx.after) await ctx.after(data.person);
    closeForm();
    toast(ctx.id ? t('Changes saved') : t('{name} was added to the tree', { name: fullName(data.person) }));
    const first = Object.keys(state.people).length === 1;
    const target = ctx.id || ctx.focusAfter || data.person.id;
    if (state.page === 'tree' || first) setFocus(P(target) ? target : data.person.id, { openPanel: state.panelOpen || first });
    else refreshAll();
  } catch (err) {
    $('#formError').textContent = err.message;
    $('#formError').hidden = false;
    $('#formError').scrollIntoView({ block: 'nearest' });
    $('#saveBtn').disabled = false;
  }
});

/* ------------------------------------------------------------------ theme */

const themeBtn = $('#themeBtn');
function setTheme(theme, { save = true, animate = true } = {}) {
  const root = document.documentElement;
  if (animate) {
    root.classList.add('theme-anim');
    clearTimeout(setTheme.t);
    setTheme.t = setTimeout(() => root.classList.remove('theme-anim'), 450);
  }
  root.dataset.theme = theme;
  themeBtn.title = theme === 'dark' ? t('Switch to light mode') : t('Switch to dark mode');
  if (save) localStorage.setItem('ft-theme', theme);
  document.dispatchEvent(new CustomEvent('themechange'));
}
setTheme(document.documentElement.dataset.theme || 'light', { save: false, animate: false });
themeBtn.onclick = () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
  if (!localStorage.getItem('ft-theme')) setTheme(e.matches ? 'dark' : 'light', { save: false });
});

/* --------------------------------------------------------------- language */

const langBtn = $('#langBtn');
function setLang(lang, { save = true } = {}) {
  I18N.lang = lang === 'gu' ? 'gu' : 'en';
  document.documentElement.lang = I18N.lang;
  if (save) localStorage.setItem('ft-lang', I18N.lang);
  langBtn.querySelector('span').textContent = I18N.gu ? 'EN' : 'ગુજ';
  translateStatic();
  langBtn.title = I18N.gu ? t('Switch to English') : t('Switch to Gujarati');
  langBtn.setAttribute('aria-label', langBtn.title);
  themeBtn.title = document.documentElement.dataset.theme === 'dark' ? t('Switch to light mode') : t('Switch to dark mode');
  if (I18N.gu) {
    digitObserver.observe(document.body, { subtree: true, childList: true, characterData: true });
    convertDigits(document.body);
  } else digitObserver.disconnect();
  // redraw everything in the new language
  dp.close();
  clearRelationCache();
  $('#page-list').innerHTML = '';
  render({ animate: false });
  renderPage();
  if (state.panelOpen && P($('#panelBody').dataset.id)) showPanel($('#panelBody').dataset.id);
  if (!$('#modal').hidden) {
    renderPartnerRows();
    renderEventRows();
    syncAllDateFields();
  }
  if (!$('#relModal').hidden) {
    const a = $('#relA').value;
    const b = $('#relB').value;
    $('#relA').innerHTML = personSelectOptions(a);
    $('#relB').innerHTML = personSelectOptions(b);
    renderRelate();
  }
  if (!$('#placesModal').hidden) openPlaces();
}
langBtn.onclick = () => setLang(I18N.gu ? 'en' : 'gu');

/* --------------------------------------------- Gujarati names of places */

function allPlaceNames() {
  const set = new Set();
  for (const p of Object.values(state.people)) {
    for (const pl of [p.birthPlace, p.deathPlace, ...(p.events || []).map((e) => e.place), ...Object.values(p.partnerInfo || {}).map((i) => i.place)]) {
      if (pl && pl.trim()) set.add(pl.trim());
    }
  }
  return [...set].sort((a, b) => a.localeCompare(b));
}

function openPlaces() {
  closeMenu();
  const map = state.settings.placesGu || {};
  const places = allPlaceNames();
  $('#placesRows').innerHTML = places.length
    ? places
        .map(
          (pl) => `<label class="place-row"><span>${esc(pl)}</span><input data-place="${esc(pl)}" value="${esc(map[pl] || '')}" placeholder="${esc(translit(pl))}" lang="gu" autocomplete="off" /></label>`,
        )
        .join('')
    : `<p class="muted-note">${t('No places in the tree yet.')}</p>`;
  $('#placesModal').hidden = false;
}
function closePlaces() {
  $('#placesModal').hidden = true;
}
$('#placesBtn').onclick = openPlaces;
$('#placesClose').onclick = closePlaces;
$('#placesCancel').onclick = closePlaces;
$('#placesModal').addEventListener('pointerdown', (e) => {
  if (e.target.id === 'placesModal') closePlaces();
});
$('#placesSave').onclick = async () => {
  const placesGu = { ...(state.settings.placesGu || {}) };
  for (const input of $$('#placesRows [data-place]')) {
    const v = input.value.trim();
    if (v) placesGu[input.dataset.place] = v;
    else delete placesGu[input.dataset.place];
  }
  try {
    applySnapshot(await api('PUT', '/api/settings', { placesGu }));
    closePlaces();
    toast(t('Place names saved'));
    refreshAll();
  } catch (err) {
    toast(err.message, 'error');
  }
};

/* ------------------------------------------------------------ date picker */

const EN_MONTHS = Array.from({ length: 12 }, (_, i) => new Date(2000, i, 1).toLocaleDateString(undefined, { month: 'long' }));
const EN_MONTHS_SHORT = Array.from({ length: 12 }, (_, i) => new Date(2000, i, 1).toLocaleDateString(undefined, { month: 'short' }));
const EN_DOW = Array.from({ length: 7 }, (_, i) => new Date(2023, 0, 1 + i).toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 2));
const monthsLong = () => (I18N.gu ? GU_MONTHS : EN_MONTHS);
const monthsShort = () => (I18N.gu ? GU_MONTHS_SHORT : EN_MONTHS_SHORT);
const daysShort = () => (I18N.gu ? GU_DOW : EN_DOW);
const CHEVRON = {
  left: '<svg viewBox="0 0 24 24"><path d="m15 6-6 6 6 6"/></svg>',
  right: '<svg viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg>',
  down: '<svg viewBox="0 0 24 24"><path d="m7 10 5 5 5-5"/></svg>',
  cal: '<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
};
const pad = (n, w = 2) => String(n).padStart(w, '0');
function formatDate({ y, m, d }, prec) {
  if (prec === 'year' || m === null) return pad(y, 4);
  if (prec === 'month' || d === null) return `${pad(y, 4)}-${pad(m + 1)}`;
  return `${pad(y, 4)}-${pad(m + 1)}-${pad(d)}`;
}

const dp = {
  el: null,
  field: null,
  input: null,
  view: 'days',
  y: 0,
  m: 0,
  sel: null,
  prec: 'day',
  get isOpen() {
    return !!this.el;
  },

  open(field) {
    if (this.field === field) return this.close();
    this.close();
    this.field = field;
    this.input = field.querySelector('input');
    const v = parseDate(this.input.value);
    const now = new Date();
    this.sel = v;
    this.prec = v ? (v.d !== null ? 'day' : v.m !== null ? 'month' : 'year') : 'day';
    this.y = v ? v.y : now.getFullYear();
    this.m = v && v.m !== null ? v.m : now.getMonth();
    this.view = { day: 'days', month: 'months', year: 'years' }[this.prec];
    this.el = document.createElement('div');
    this.el.className = 'dp';
    this.el.setAttribute('role', 'dialog');
    this.el.addEventListener('click', (e) => this.onClick(e));
    this.el.addEventListener('keydown', (e) => this.onKey(e));
    document.body.append(this.el);
    field.classList.add('open');
    this.render();
  },

  close() {
    if (!this.el) return;
    this.el.remove();
    this.field.classList.remove('open');
    this.el = this.field = this.input = null;
  },

  commit(sel) {
    this.input.value = sel ? formatDate(sel, this.prec) : '';
    syncDateField(this.field);
    const btn = this.field.querySelector('.date-btn');
    this.close();
    btn.focus();
  },

  render() {
    const now = new Date();
    const s = this.sel;
    let title;
    let grid;
    let titleClickable = true;
    if (this.view === 'days') {
      title = `${monthsLong()[this.m]} ${num(this.y)}`;
      const first = new Date(this.y, this.m, 1);
      first.setFullYear(this.y);
      const offset = first.getDay();
      const cells = [];
      for (let i = 0; i < 42; i++) {
        const d = new Date(this.y, this.m, 1 - offset + i);
        d.setFullYear(this.y, this.m, 1 - offset + i);
        const out = d.getMonth() !== this.m;
        const isSel = s && s.d !== null && s.y === d.getFullYear() && s.m === d.getMonth() && s.d === d.getDate();
        const isToday = d.toDateString() === now.toDateString();
        cells.push(
          `<button type="button" class="dp-cell${out ? ' out' : ''}${isSel ? ' sel' : ''}${isToday ? ' today' : ''}" data-day="${d.getFullYear()}|${d.getMonth()}|${d.getDate()}">${num(d.getDate())}</button>`,
        );
      }
      grid = `<div class="dp-grid days">${daysShort().map((d) => `<div class="dp-dow">${esc(d)}</div>`).join('')}${cells.join('')}</div>`;
    } else if (this.view === 'months') {
      title = num(this.y);
      grid = `<div class="dp-grid months">${monthsShort().map((name, i) => {
        const isSel = s && s.m !== null && s.y === this.y && s.m === i;
        const isNow = now.getFullYear() === this.y && now.getMonth() === i;
        const near = !isSel && s && s.y === this.y && s.m === null;
        return `<button type="button" class="dp-cell${isSel ? ' sel' : ''}${isNow ? ' today' : ''}${near ? ' near' : ''}" data-month="${i}">${esc(name)}</button>`;
      }).join('')}</div>`;
    } else {
      const start = Math.floor(this.y / 12) * 12;
      title = num(`${start} – ${start + 11}`);
      titleClickable = false;
      const cells = [];
      for (let yy = start; yy < start + 12; yy++) {
        const isSel = s && s.y === yy;
        cells.push(`<button type="button" class="dp-cell${isSel ? ' sel' : ''}${yy === now.getFullYear() ? ' today' : ''}" data-year="${yy}">${num(yy)}</button>`);
      }
      grid = `<div class="dp-grid years">${cells.join('')}</div>
        <div class="dp-jump"><input type="text" inputmode="numeric" maxlength="4" placeholder="${esc(t('Jump to year, e.g. 1872'))}" data-jump /></div>`;
    }
    const precBtn = (p, label) => `<button type="button" class="${this.prec === p ? 'on' : ''}" data-prec="${p}">${label}</button>`;
    this.el.innerHTML = `
      <div class="dp-head">
        <button type="button" class="dp-title" data-title ${titleClickable ? '' : 'disabled'}>${esc(title)}${titleClickable ? CHEVRON.down : ''}</button>
        <button type="button" class="dp-nav" data-nav="-1" aria-label="${esc(t('Previous'))}">${CHEVRON.left}</button>
        <button type="button" class="dp-nav" data-nav="1" aria-label="${esc(t('Next'))}">${CHEVRON.right}</button>
      </div>
      ${grid}
      <div class="dp-foot">
        <div class="dp-prec" title="${esc(t('How precisely is this date known?'))}">${precBtn('day', t('Exact'))}${precBtn('month', t('Month'))}${precBtn('year', t('Year'))}</div>
        <div class="dp-links">
          <button type="button" data-today>${t('Today')}</button>
          <button type="button" data-clear>${t('Clear')}</button>
        </div>
      </div>`;
    this.position();
    if (this.view === 'years') {
      const sel = this.el.querySelector('.dp-cell.sel') || this.el.querySelector('.dp-cell.today');
      (sel || this.el.querySelector('.dp-cell')).focus({ preventScroll: true });
    }
  },

  position() {
    if (!this.el) return;
    const r = this.field.getBoundingClientRect();
    const w = this.el.offsetWidth;
    const h = this.el.offsetHeight;
    const left = Math.max(8, Math.min(r.left, innerWidth - w - 8));
    let top = r.bottom + 6;
    const above = top + h > innerHeight - 8 && r.top - h - 6 > 8;
    if (above) top = r.top - h - 6;
    this.el.classList.toggle('above', above);
    this.el.style.left = `${left}px`;
    this.el.style.top = `${Math.max(8, top)}px`;
  },

  onClick(e) {
    const t = e.target.closest('button');
    if (!t) return;
    const ds = t.dataset;
    if (ds.day) {
      const [y, m, d] = ds.day.split('|').map(Number);
      this.sel = { y, m, d };
      return this.commit(this.sel);
    }
    if (ds.month !== undefined) {
      this.m = Number(ds.month);
      if (this.prec === 'month') return this.commit((this.sel = { y: this.y, m: this.m, d: null }));
      this.view = 'days';
    } else if (ds.year) {
      this.y = Number(ds.year);
      if (this.prec === 'year') return this.commit((this.sel = { y: this.y, m: null, d: null }));
      this.view = 'months';
    } else if ('title' in ds) {
      this.view = this.view === 'days' ? 'months' : 'years';
    } else if (ds.nav) {
      const n = Number(ds.nav);
      if (this.view === 'days') {
        this.m += n;
        if (this.m < 0) (this.m = 11), this.y--;
        if (this.m > 11) (this.m = 0), this.y++;
      } else if (this.view === 'months') this.y += n;
      else this.y += n * 12;
      this.y = Math.max(1, Math.min(9999, this.y));
    } else if (ds.prec) {
      this.prec = ds.prec;
      this.view = { day: 'days', month: 'months', year: 'years' }[this.prec];
      if (this.sel && ds.prec !== 'day') {
        const v = { ...this.sel, d: null, m: ds.prec === 'year' ? null : this.sel.m };
        if (v.m === null && ds.prec === 'month') return this.render();
        this.sel = v;
        this.input.value = formatDate(v, this.prec);
        syncDateField(this.field);
      }
    } else if ('today' in ds) {
      const n = new Date();
      return this.commit((this.sel = { y: n.getFullYear(), m: n.getMonth(), d: n.getDate() }));
    } else if ('clear' in ds) {
      this.sel = null;
      return this.commit(null);
    }
    this.render();
  },

  onKey(e) {
    if (e.target.matches('[data-jump]') && e.key === 'Enter') {
      e.preventDefault();
      const y = Number(e.target.value);
      if (!y || y < 1 || y > 9999) return;
      this.y = y;
      if (this.prec === 'year') return this.commit((this.sel = { y, m: null, d: null }));
      this.view = 'months';
      this.render();
    }
  },
};

function syncDateField(field) {
  const v = field.querySelector('input').value;
  const p = parseDate(v);
  const text = field.querySelector('.date-text');
  text.classList.toggle('ph', !v);
  text.textContent = v ? (p ? prettyDate(v) : v) : field.dataset.placeholder || t('Pick a date');
  field.querySelector('.date-clear').hidden = !v;
  if (field._last !== v) {
    field._last = v;
    field.dispatchEvent(new CustomEvent('datechange', { detail: v }));
  }
}

function initDateField(field) {
  field.insertAdjacentHTML(
    'beforeend',
    `<button type="button" class="date-btn">${CHEVRON.cal}<span class="date-text"></span></button>
     <button type="button" class="date-clear" aria-label="${esc(t('Clear date'))}">×</button>`,
  );
  field.querySelector('.date-btn').addEventListener('click', () => dp.open(field));
  field.querySelector('.date-clear').addEventListener('click', () => {
    field.querySelector('input').value = '';
    syncDateField(field);
    if (dp.field === field) dp.close();
  });
  syncDateField(field);
}

function makeDateField(value, placeholder, onChange) {
  const field = document.createElement('div');
  field.className = 'date-field';
  field.dataset.placeholder = placeholder;
  field.innerHTML = '<input type="hidden" />';
  field.querySelector('input').value = value || '';
  field._last = value || '';
  initDateField(field);
  field.addEventListener('datechange', (e) => onChange(e.detail));
  return field;
}

$$('.date-field').forEach(initDateField);
const syncAllDateFields = () => $$('.date-field').forEach(syncDateField);

document.addEventListener('pointerdown', (e) => {
  if (dp.isOpen && !e.target.closest('.dp, .date-field')) dp.close();
});
window.addEventListener('resize', () => dp.close());
document.addEventListener('scroll', () => dp.position(), true);

/* --------------------------------------------------------------- confirm */

function confirmDialog(title, text, yes = t('Confirm')) {
  return new Promise((resolve) => {
    $('#confirmTitle').textContent = title;
    $('#confirmText').textContent = text;
    $('#confirmYes').textContent = yes;
    $('#confirm').hidden = false;
    const done = (v) => {
      $('#confirm').hidden = true;
      $('#confirmYes').onclick = $('#confirmNo').onclick = null;
      resolve(v);
    };
    $('#confirmYes').onclick = () => done(true);
    $('#confirmNo').onclick = () => done(false);
    $('#confirmYes').focus();
  });
}

/* ----------------------------------------------------------------- search */

const search = $('#search');
const results = $('#searchResults');
let activeIdx = 0;

function runSearch() {
  const q = search.value.trim().toLowerCase();
  if (!q) {
    results.hidden = true;
    return;
  }
  const hits = Object.values(state.people)
    .filter((p) =>
      [fullName(p), fullNameEn(p), p.birthName, p.nickname, p.birthPlace, placeIn(p.birthPlace), p.occupation, ...GU_FIELDS.map((f) => p[`${f}Gu`])]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q),
    )
    .sort((a, b) => fullName(a).localeCompare(fullName(b)))
    .slice(0, 12);
  activeIdx = 0;
  results.innerHTML = hits.length
    ? hits
        .map(
          (p, i) => `<button class="${i === 0 ? 'active' : ''}" data-goto="${esc(p.id)}">
            <span class="person-chip ${p.gender || ''}" style="border:0;padding:0;background:none">${miniAvatar(p)}</span>
            <span><div class="sr-name">${esc(fullName(p))}</div><div class="sr-sub">${esc([relToHome(p.id) && capFirst(relToHome(p.id)), lifespan(p), placeIn(p.birthPlace)].filter(Boolean).join(' · '))}</div></span>
          </button>`,
        )
        .join('')
    : `<div class="none">${esc(t('No one matches “{q}”', { q: search.value }))}</div>`;
  results.hidden = false;
}
search.addEventListener('input', runSearch);
search.addEventListener('focus', runSearch);
search.addEventListener('keydown', (e) => {
  const items = $$('button', results);
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    if (!items.length) return;
    activeIdx = (activeIdx + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
    items.forEach((b, i) => b.classList.toggle('active', i === activeIdx));
  } else if (e.key === 'Enter' && items[activeIdx]) {
    items[activeIdx].click();
  } else if (e.key === 'Escape') {
    search.blur();
    results.hidden = true;
  }
});
results.addEventListener('pointerdown', (e) => e.preventDefault());
results.addEventListener('click', (e) => {
  const b = e.target.closest('[data-goto]');
  if (!b) return;
  results.hidden = true;
  search.value = '';
  search.blur();
  setFocus(b.dataset.goto);
});
search.addEventListener('blur', () => setTimeout(() => (results.hidden = true), 100));

/* ------------------------------------------------------------ menu/import */

const menu = $('#menu');
const closeMenu = () => (menu.hidden = true);
$('#menuBtn').onclick = (e) => {
  e.stopPropagation();
  menu.hidden = !menu.hidden;
};
document.addEventListener('click', (e) => {
  if (!e.target.closest('.menu-wrap')) closeMenu();
});
$$('#menu a').forEach((a) => a.addEventListener('click', () => setTimeout(closeMenu, 50)));
$('#fitBtn2').onclick = () => {
  closeMenu();
  if (state.page !== 'tree') showPage('tree');
  fit();
};
$('#relateBtn').onclick = () => {
  closeMenu();
  openRelate(state.settings.homeId, state.focusId);
};

const startImport = () => {
  closeMenu();
  $('#importInput').click();
};
$('#importBtn').onclick = startImport;
$('#emptyImport').onclick = startImport;
$('#importInput').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    const text = await file.text();
    const isGed = /\.ged$/i.test(file.name) || /^﻿?\s*0\s+HEAD/.test(text);
    let n;
    let json;
    if (isGed) n = (text.match(/^\s*0\s+@[^@]+@\s+INDI/gm) || []).length;
    else {
      json = JSON.parse(text);
      n = Array.isArray(json.people) ? json.people.length : Object.keys(json.people || {}).length;
    }
    if (Object.keys(state.people).length) {
      const ok = await confirmDialog(
        t('Replace your current tree?'),
        t('This {kind} contains {n} people. Importing it replaces everything currently in your tree (a backup copy of the current data is kept on the server).', {
          kind: t(isGed ? 'GEDCOM file' : 'backup'),
          n: num(n),
        }),
        t('Import'),
      );
      if (!ok) return;
    }
    applySnapshot(isGed ? await api('POST', '/api/import-gedcom', { text }) : await api('POST', '/api/import', json));
    toast(t('Imported {n} people', { n: num(Object.keys(state.people).length) }));
    const target = state.settings.homeId || Object.keys(state.people)[0];
    state.focusId = target || null;
    if (state.page === 'tree') {
      render({ animate: false });
      if (target) fit(false);
    } else renderPage();
  } catch (err) {
    toast(err instanceof SyntaxError ? t('That file is not valid JSON') : err.message, 'error');
  }
});

$('#addBtn').onclick = () => openForm({});
$('#emptyAdd').onclick = () => openForm({ title: t('Add the first person — perhaps you!') });

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (dp.isOpen) {
    const btn = dp.field.querySelector('.date-btn');
    dp.close();
    return btn.focus();
  }
  if (!$('#confirm').hidden) return $('#confirmNo').click();
  if (!$('#modal').hidden) return closeForm();
  if (!$('#relModal').hidden) return closeRelate();
  if (!$('#placesModal').hidden) return closePlaces();
  if (!menu.hidden) return closeMenu();
  if (state.panelOpen) closePanel();
});

window.addEventListener('resize', () => {
  clearTimeout(window.__rz);
  window.__rz = setTimeout(() => state.page === 'tree' && centerOn(state.focusId, false), 150);
});
window.addEventListener('hashchange', () => {
  const h = location.hash.slice(1);
  if (h.startsWith('/')) {
    if (h.slice(1) !== state.page) showPage(h.slice(1));
  } else if (h && P(h) && (h !== state.focusId || state.page !== 'tree')) setFocus(h);
});

/* ------------------------------------------------------------------- boot */

window.addEventListener('DOMContentLoaded', async () => {
  try {
    const g = JSON.parse(localStorage.getItem('ft-gen') || 'null');
    if (g) {
      state.up = g.up ?? 3;
      state.down = g.down ?? 3;
      state.extended = g.extended ?? true;
    }
  } catch {
    /* ignore */
  }
  try {
    applySnapshot(await api('GET', '/api/people'));
  } catch (err) {
    toast(t('Could not load your tree: {msg}', { msg: err.message }), 'error');
  }
  const h = location.hash.slice(1);
  I18N.lang = localStorage.getItem('ft-lang') === 'gu' ? 'gu' : 'en';
  state.focusId = (P(h) && h) || (P(state.settings.homeId) && state.settings.homeId) || Object.keys(state.people)[0] || null;
  const page = h.startsWith('/') && ['list', 'map', 'dates', 'stats'].includes(h.slice(1)) ? h.slice(1) : 'tree';
  render({ animate: false });
  if (state.focusId) centerOn(state.focusId, false, 1);
  if (page !== 'tree') showPage(page);
  setLang(I18N.lang, { save: false });
  if (state.focusId && page === 'tree') centerOn(state.focusId, false, 1);
  if (window.Pages && Pages.greet) Pages.greet();
});
