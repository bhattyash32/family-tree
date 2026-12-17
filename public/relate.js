'use strict';

/* ======================================================================
   Relationship calculator.
   relationship(a, b) describes what B is to A ("B is A's ___").
   Uses globals from app.js at call time: P, parentsOf, spousesOf, fullName.
   ====================================================================== */

const ORD_WORD = ['zeroth', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];
const ordWord = (n) => ORD_WORD[n] || `${n}th`;
const ordNum = (n) => {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
};
const timesWord = (n) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);
const greats = (n) => (n <= 0 ? '' : n === 1 ? 'great-' : n === 2 ? 'great-great-' : `${ordNum(n)}-great-`);
const gword = (p, m, f, n) => (p && p.gender === 'male' ? m : p && p.gender === 'female' ? f : n);

/** blood (and adoptive) parents only — step-parents are not ancestors */
const bloodParents = (id) => (P(id)?.parents || []).filter((x) => P(x) && (P(id).parentTypes || {})[x] !== 'step');

let relMemo = new Map();
function clearRelationCache() {
  relMemo = new Map();
}

function ancestorMap(id) {
  const key = `anc:${id}`;
  if (relMemo.has(key)) return relMemo.get(key);
  const m = new Map([[id, { d: 0, prev: null }]]);
  const queue = [id];
  while (queue.length) {
    const cur = queue.shift();
    const d = m.get(cur).d;
    for (const par of bloodParents(cur)) {
      if (!m.has(par)) {
        m.set(par, { d: d + 1, prev: cur });
        queue.push(par);
      }
    }
  }
  relMemo.set(key, m);
  return m;
}

/** closest common ancestor between a and b, with generations up from each */
function bloodLink(a, b) {
  const A = ancestorMap(a);
  const B = ancestorMap(b);
  let best = null;
  for (const [id, { d: da }] of A) {
    const hit = B.get(id);
    if (hit && (!best || da + hit.d < best.da + best.db)) best = { lca: id, da, db: hit.d };
  }
  if (!best) return null;
  const chain = (M, from) => {
    const out = [];
    for (let cur = from; cur; cur = M.get(cur).prev) out.push(cur);
    return out; // lca ... person
  };
  const up = chain(A, best.lca).reverse(); // a ... lca
  const down = chain(B, best.lca).slice(1); // after lca ... b
  best.path = [...up, ...down];
  return best;
}

/** name for B given generations up from A (da) and down to B (db) */
function bloodName(da, db, b, half, adoptive) {
  const B = P(b);
  if (da === 0 && db === 0) return 'self';
  if (da === 0) {
    if (db === 1) return (adoptive ? 'adopted ' : '') + gword(B, 'son', 'daughter', 'child');
    return greats(db - 2) + gword(B, 'grandson', 'granddaughter', 'grandchild');
  }
  if (db === 0) {
    if (da === 1) return (adoptive ? 'adoptive ' : '') + gword(B, 'father', 'mother', 'parent');
    return greats(da - 2) + gword(B, 'grandfather', 'grandmother', 'grandparent');
  }
  if (da === 1 && db === 1) return (half ? 'half-' : '') + gword(B, 'brother', 'sister', 'sibling');
  if (da === 1) {
    const base = gword(B, 'nephew', 'niece', 'niece/nephew');
    return db === 2 ? (half ? 'half-' : '') + base : `${greats(db - 3)}grand${base}`;
  }
  if (db === 1) {
    const base = gword(B, 'uncle', 'aunt', 'aunt/uncle');
    return da === 2 ? (half ? 'half-' : '') + base : greats(da - 2) + base;
  }
  const degree = Math.min(da, db) - 1;
  const removed = Math.abs(da - db);
  return `${ordWord(degree)} cousin${removed ? ` ${timesWord(removed)} removed` : ''}`;
}

function bloodRelation(a, b) {
  const link = bloodLink(a, b);
  if (!link) return null;
  const { da, db, lca } = link;
  let half = false;
  if (da >= 1 && db >= 1 && (da === 1 || db === 1)) {
    // siblings (or parent's/child's siblings) sharing only one parent
    const x = link.path[da - 1];
    const y = link.path[da + 1];
    const shared = bloodParents(x).filter((p) => bloodParents(y).includes(p));
    half = shared.length === 1 && bloodParents(x).length === 2 && bloodParents(y).length === 2;
  }
  let adoptive = false;
  if (da + db === 1) {
    const [child, parent] = da === 1 ? [a, b] : [b, a];
    adoptive = ['adoptive', 'foster'].includes((P(child).parentTypes || {})[parent]);
  }
  return { label: bloodName(da, db, b, half, adoptive), path: link.path, lca, da, db, cost: da + db };
}

function partnerWord(a, b) {
  const info = (P(a).partnerInfo || {})[b] || {};
  const B = P(b);
  if (info.type === 'divorced' || info.type === 'separated') return `ex-${gword(B, 'husband', 'wife', 'partner')}`;
  if (info.type === 'engaged') return gword(B, 'fiancé', 'fiancée', 'fiancé(e)');
  if (info.type === 'partner') return 'partner';
  return gword(B, 'husband', 'wife', 'spouse');
}

const IN_LAW = {
  '1,0': (B) => gword(B, 'father-in-law', 'mother-in-law', 'parent-in-law'),
  '1,1': (B) => gword(B, 'brother-in-law', 'sister-in-law', 'sibling-in-law'),
  '0,1': (B) => gword(B, 'stepson', 'stepdaughter', 'stepchild'),
  '0,2': (B) => gword(B, 'step-grandson', 'step-granddaughter', 'step-grandchild'),
  '2,0': (B) => gword(B, 'grandfather-in-law', 'grandmother-in-law', 'grandparent-in-law'),
  '1,2': (B) => `${gword(B, 'nephew', 'niece', 'niece/nephew')} by marriage`,
};
const BY_MARRIAGE = {
  '0,1': (B) => gword(B, 'son-in-law', 'daughter-in-law', 'child-in-law'),
  '1,1': (B) => gword(B, 'brother-in-law', 'sister-in-law', 'sibling-in-law'),
  '1,0': (B) => gword(B, 'stepfather', 'stepmother', 'step-parent'),
  '0,2': (B) => gword(B, 'grandson-in-law', 'granddaughter-in-law', 'grandchild-in-law'),
  '2,1': (B) => `${gword(B, 'uncle', 'aunt', 'aunt/uncle')} by marriage`,
  '1,2': (B) => gword(B, 'nephew-in-law', 'niece-in-law', 'niece/nephew-in-law'),
};

/** labels for one step along a path: what `to` is to `from` */
function stepWord(from, to) {
  const T = P(to);
  if ((P(from).parents || []).includes(to)) {
    const t = (P(from).parentTypes || {})[to];
    return (t === 'step' ? 'step' : '') + gword(T, 'father', 'mother', 'parent');
  }
  if ((T.parents || []).includes(from)) {
    const t = (T.parentTypes || {})[from];
    return (t === 'step' ? 'step' : '') + gword(T, 'son', 'daughter', 'child');
  }
  if ((P(from).spouses || []).includes(to)) return partnerWord(from, to);
  return gword(T, 'brother', 'sister', 'sibling');
}

/** shortest path over parent / child / partner / sibling links (fallback) */
function graphPath(a, b) {
  const prev = new Map([[a, null]]);
  const queue = [a];
  while (queue.length) {
    const cur = queue.shift();
    if (cur === b) break;
    const p = P(cur);
    const sibs = Object.values(state.people)
      .filter((q) => q.id !== cur && q.parents.some((x) => p.parents.includes(x)))
      .map((q) => q.id);
    const next = [...p.parents, ...p.spouses, ...sibs, ...Object.values(state.people).filter((q) => q.parents.includes(cur)).map((q) => q.id)];
    for (const n of next) {
      if (P(n) && !prev.has(n)) {
        prev.set(n, cur);
        queue.push(n);
      }
    }
  }
  if (!prev.has(b)) return null;
  const path = [];
  for (let cur = b; cur; cur = prev.get(cur)) path.unshift(cur);
  return path;
}

/** "sister's husband's first cousin": name each blood stretch of the path as a whole */
function chainLabel(path) {
  const words = [];
  let start = 0;
  const flush = (end) => {
    if (end <= start) return;
    const r = bloodRelation(path[start], path[end]);
    if (r && r.label !== 'self') words.push(r.label);
    else for (let i = start + 1; i <= end; i++) words.push(stepWord(path[i - 1], path[i]));
  };
  for (let i = 1; i < path.length; i++) {
    if ((P(path[i - 1]).spouses || []).includes(path[i])) {
      flush(i - 1);
      words.push(partnerWord(path[i - 1], path[i]));
      start = i;
    }
  }
  flush(path.length - 1);
  return words.join("'s ");
}

/**
 * What is B to A?
 * -> { label, kind, path, lca? }   kind: self | blood | partner | step | in-law | chain | none
 */
function relationship(a, b) {
  if (!P(a) || !P(b)) return { label: '', kind: 'none', path: [] };
  const key = `rel:${a}>${b}`;
  if (relMemo.has(key)) return relMemo.get(key);
  const res = computeRelationship(a, b);
  relMemo.set(key, res);
  return res;
}

function computeRelationship(a, b) {
  const A = P(a);
  const B = P(b);
  if (a === b) return { label: 'self', kind: 'self', path: [a] };
  if (A.spouses.includes(b)) return { label: partnerWord(a, b), kind: 'partner', path: [a, b] };
  if ((A.parentTypes || {})[b] === 'step') return { label: gword(B, 'stepfather', 'stepmother', 'step-parent'), kind: 'step', path: [a, b] };
  if ((B.parentTypes || {})[a] === 'step') return { label: gword(B, 'stepson', 'stepdaughter', 'stepchild'), kind: 'step', path: [a, b] };

  const blood = bloodRelation(a, b);
  if (blood) return { ...blood, kind: 'blood' };

  const options = [];
  // B is a blood relative of A's partner
  for (const s of spousesOf(a)) {
    const r = bloodRelation(s, b);
    if (!r) continue;
    // in-law words only for current partners: an ex's son is not a stepson
    const named = endedType(((A.partnerInfo || {})[s] || {}).type) ? null : IN_LAW[`${r.da},${r.db}`];
    options.push({
      label: named ? named(B) : `${partnerWord(a, s)}'s ${r.label}`,
      kind: 'in-law',
      path: [a, ...r.path],
      cost: r.cost + 1,
    });
  }
  // B is the partner of A's blood relative
  for (const t of spousesOf(b)) {
    const r = bloodRelation(a, t);
    if (!r) continue;
    const named = endedType(((B.partnerInfo || {})[t] || {}).type) ? null : BY_MARRIAGE[`${r.da},${r.db}`];
    options.push({
      label: named ? named(B) : `${r.label}'s ${partnerWord(t, b)}`,
      kind: 'in-law',
      path: [...r.path, b],
      cost: r.cost + 1,
    });
  }
  if (options.length) return options.sort((x, y) => x.cost - y.cost)[0];

  const path = graphPath(a, b);
  if (path && path.length <= 14) return { label: chainLabel(path), kind: 'chain', path };
  return { label: '', kind: 'none', path: [] };
}

const capFirst = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
