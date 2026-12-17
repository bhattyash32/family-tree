'use strict';

/**
 * GEDCOM 5.5.1 import / export for the family tree data model.
 *
 * Person: { id, firstName, lastName, birthName, nickname, gender, birthDate, birthPlace,
 *           deceased, deathDate, deathPlace, occupation, notes, parents[], spouses[],
 *           parentTypes{parentId: birth|adoptive|step|foster},
 *           partnerInfo{spouseId: {type, date, place, endDate}}, events[] }
 * Dates are "YYYY", "YYYY-MM" or "YYYY-MM-DD"; anything else is kept as text.
 */

const crypto = require('crypto');

const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

// app event type -> [GEDCOM tag, TYPE text for EVEN]
const EVENT_TO_GED = {
  residence: ['RESI'],
  education: ['EDUC'],
  graduation: ['GRAD'],
  occupation: ['OCCU'],
  military: ['EVEN', 'Military service'],
  emigration: ['EMIG'],
  immigration: ['IMMI'],
  religious: ['EVEN', 'Religious ceremony'],
  retirement: ['RETI'],
  award: ['EVEN', 'Award'],
  medical: ['EVEN', 'Medical'],
  other: ['EVEN', 'Event'],
};
const GED_TO_EVENT = {
  RESI: 'residence',
  EDUC: 'education',
  GRAD: 'graduation',
  EMIG: 'emigration',
  IMMI: 'immigration',
  RETI: 'retirement',
  BAPM: 'religious',
  CHR: 'religious',
  CONF: 'religious',
  BARM: 'religious',
  BASM: 'religious',
  ORDN: 'religious',
  BURI: 'other',
  CREM: 'other',
  NATU: 'immigration',
  CENS: 'residence',
  PROP: 'other',
  WILL: 'other',
};
const GED_EVENT_LABEL = { BAPM: 'Baptism', CHR: 'Christening', CONF: 'Confirmation', BARM: 'Bar mitzvah', BASM: 'Bat mitzvah', ORDN: 'Ordination', BURI: 'Burial', CREM: 'Cremation', NATU: 'Naturalisation', CENS: 'Census', PROP: 'Property', WILL: 'Will' };

/* ------------------------------------------------------------------ export */

function gedDate(s) {
  const m = String(s || '').trim().match(/^(\d{1,4})(?:-(\d{1,2})(?:-(\d{1,2}))?)?$/);
  if (!m) return String(s || '').trim().toUpperCase();
  if (m[3]) return `${Number(m[3])} ${MON[Number(m[2]) - 1]} ${m[1]}`;
  if (m[2]) return `${MON[Number(m[2]) - 1]} ${m[1]}`;
  return m[1];
}

function toGedcom(db) {
  const out = [];
  const line = (level, tag, value) => {
    if (value === undefined || value === null || value === '') {
      out.push(`${level} ${tag}`);
      return;
    }
    const parts = String(value).replace(/\r\n?/g, '\n').split('\n');
    parts.forEach((part, i) => {
      // GEDCOM lines should stay short: split long text with CONC
      const chunks = part.match(/[\s\S]{1,200}/g) || [''];
      chunks.forEach((chunk, j) => {
        if (i === 0 && j === 0) out.push(`${level} ${tag} ${chunk}`);
        else out.push(`${level + 1} ${j === 0 ? 'CONT' : 'CONC'} ${chunk}`.trimEnd());
      });
    });
  };
  const eventBlock = (level, tag, date, place, extra) => {
    line(level, tag, extra && extra.value);
    if (extra && extra.type) line(level + 1, 'TYPE', extra.type);
    if (date) line(level + 1, 'DATE', gedDate(date));
    if (place) line(level + 1, 'PLAC', place);
    if (extra && extra.note) line(level + 1, 'NOTE', extra.note);
  };

  const people = Object.values(db.people);
  const iref = new Map(people.map((p, i) => [p.id, `@I${i + 1}@`]));

  // families: one per co-parent set and per couple
  const fams = new Map();
  const fam = (ids) => {
    const key = [...ids].sort().join('+');
    if (!fams.has(key)) fams.set(key, { key, partners: [...ids].sort(), children: [], info: null, ref: `@F${fams.size + 1}@` });
    return fams.get(key);
  };
  for (const p of people) {
    for (const s of p.spouses || []) if (db.people[s]) fam([p.id, s]).info = (p.partnerInfo || {})[s] || null;
  }
  for (const p of people) {
    const ps = (p.parents || []).filter((x) => db.people[x]);
    if (ps.length) fam(ps).children.push(p.id);
  }

  line(0, 'HEAD');
  line(1, 'SOUR', 'FAMILY_TREE');
  line(2, 'NAME', 'Family Tree');
  line(1, 'DATE', gedDate(new Date().toISOString().slice(0, 10)));
  line(1, 'SUBM', '@U1@');
  line(1, 'GEDC');
  line(2, 'VERS', '5.5.1');
  line(2, 'FORM', 'LINEAGE-LINKED');
  line(1, 'CHAR', 'UTF-8');
  line(0, '@U1@ SUBM');
  line(1, 'NAME', 'Family Tree');

  for (const p of people) {
    line(0, `${iref.get(p.id)} INDI`);
    line(1, 'NAME', `${p.firstName || ''} /${p.lastName || ''}/`.trim());
    if (p.firstName) line(2, 'GIVN', p.firstName);
    if (p.lastName) line(2, 'SURN', p.lastName);
    if (p.nickname) line(2, 'NICK', p.nickname);
    if (p.birthName && p.birthName !== p.lastName) {
      line(1, 'NAME', `${p.firstName || ''} /${p.birthName}/`.trim());
      line(2, 'TYPE', 'birth');
    }
    line(1, 'SEX', p.gender === 'male' ? 'M' : p.gender === 'female' ? 'F' : 'U');
    if (p.birthDate || p.birthPlace) eventBlock(1, 'BIRT', p.birthDate, p.birthPlace);
    if (p.deceased) {
      if (p.deathDate || p.deathPlace) eventBlock(1, 'DEAT', p.deathDate, p.deathPlace);
      else line(1, 'DEAT', 'Y');
    }
    if (p.occupation) line(1, 'OCCU', p.occupation);
    for (const e of p.events || []) {
      const [tag, type] = EVENT_TO_GED[e.type] || EVENT_TO_GED.other;
      if (tag === 'EVEN') eventBlock(1, 'EVEN', e.date, e.place, { value: e.description, type });
      else if (tag === 'OCCU') eventBlock(1, 'OCCU', e.date, e.place, { value: e.description });
      else eventBlock(1, tag, e.date, e.place, { note: e.description });
    }
    if (p.notes) line(1, 'NOTE', p.notes);
    const ps = (p.parents || []).filter((x) => db.people[x]);
    if (ps.length) {
      line(1, 'FAMC', fam(ps).ref);
      const types = [...new Set(ps.map((x) => (p.parentTypes || {})[x] || 'birth'))];
      const t = types.length === 1 ? types[0] : 'birth';
      if (t === 'adoptive') line(2, 'PEDI', 'adopted');
      else if (t === 'foster') line(2, 'PEDI', 'foster');
      else if (t === 'birth') line(2, 'PEDI', 'birth');
    }
    for (const f of fams.values()) if (f.partners.includes(p.id)) line(1, 'FAMS', f.ref);
  }

  for (const f of fams.values()) {
    line(0, `${f.ref} FAM`);
    const ps = f.partners.map((id) => db.people[id]);
    if (ps.length === 1) {
      line(1, ps[0].gender === 'female' ? 'WIFE' : 'HUSB', iref.get(ps[0].id));
    } else {
      let [h, w] = ps;
      if (h.gender === 'female' || w.gender === 'male') [h, w] = [w, h];
      line(1, 'HUSB', iref.get(h.id));
      line(1, 'WIFE', iref.get(w.id));
    }
    for (const c of f.children) line(1, 'CHIL', iref.get(c));
    const info = f.info;
    if (info) {
      if (info.type === 'engaged') eventBlock(1, 'ENGA', info.date, info.place);
      else if (info.type !== 'partner' || info.date || info.place) eventBlock(1, 'MARR', info.date, info.place, info.type === 'partner' ? { type: 'Partnership' } : null);
      if (info.type === 'divorced') eventBlock(1, 'DIV', info.endDate);
      if (info.type === 'separated') eventBlock(1, 'EVEN', info.endDate, '', { value: 'Separated', type: 'Separation' });
    }
  }
  line(0, 'TRLR');
  return out.join('\r\n') + '\r\n';
}

/* ------------------------------------------------------------------ import */

function parseLines(text) {
  const root = { level: -1, children: [] };
  const stack = [root];
  const lines = String(text).replace(/^﻿/, '').split(/\r\n|\r|\n/);
  for (const raw of lines) {
    if (!raw.trim()) continue;
    const m = raw.match(/^\s*(\d+)\s+(?:(@[^@\s]+@)\s+)?(\S+)(?: (.*))?$/);
    if (!m) continue;
    const node = { level: Number(m[1]), xref: m[2] || null, tag: m[3].toUpperCase(), value: m[4] ?? '', children: [] };
    while (stack.length && stack[stack.length - 1].level >= node.level) stack.pop();
    (stack[stack.length - 1] || root).children.push(node);
    stack.push(node);
  }
  return root.children;
}

const child = (n, tag) => n.children.find((c) => c.tag === tag);
const childVal = (n, tag) => {
  const c = child(n, tag);
  return c ? c.value.trim() : '';
};
function fullText(n) {
  let s = n.value || '';
  for (const c of n.children) {
    if (c.tag === 'CONT') s += `\n${c.value}`;
    else if (c.tag === 'CONC') s += c.value;
  }
  return s;
}

const QUAL = { ABT: 'about', EST: 'est.', CAL: 'calc.', BEF: 'before', AFT: 'after', FROM: 'from', TO: 'to', BET: 'between', AND: 'and', INT: '' };
function appDate(s) {
  s = String(s || '').trim();
  if (!s) return '';
  let m = s.match(/^(\d{1,2})\s+([A-Za-z]{3})\s+(\d{3,4})$/);
  if (m && MON.includes(m[2].toUpperCase())) {
    return `${m[3].padStart(4, '0')}-${String(MON.indexOf(m[2].toUpperCase()) + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  }
  m = s.match(/^([A-Za-z]{3})\s+(\d{3,4})$/);
  if (m && MON.includes(m[1].toUpperCase())) return `${m[2].padStart(4, '0')}-${String(MON.indexOf(m[1].toUpperCase()) + 1).padStart(2, '0')}`;
  m = s.match(/^(\d{3,4})$/);
  if (m) return m[1].padStart(4, '0');
  // approximate / ranged dates: keep readable text
  return s
    .split(/\s+/)
    .map((w) => {
      const u = w.toUpperCase();
      if (u in QUAL) return QUAL[u];
      if (MON.includes(u)) return w[0].toUpperCase() + w.slice(1).toLowerCase();
      return w;
    })
    .filter(Boolean)
    .join(' ')
    .slice(0, 40);
}

function parseGedcom(text) {
  const records = parseLines(text);
  if (!records.some((r) => r.tag === 'HEAD') && !records.some((r) => r.tag === 'INDI')) {
    throw new Error('This does not look like a GEDCOM file');
  }
  const notes = new Map(records.filter((r) => r.tag === 'NOTE' && r.xref).map((r) => [r.xref, fullText(r)]));
  const noteText = (n) => {
    const v = n.value.trim();
    return /^@[^@]+@$/.test(v) ? notes.get(v) || '' : fullText(n);
  };

  const people = new Map(); // xref -> person
  const famc = new Map(); // indi xref -> [{fam, pedi}]
  for (const r of records.filter((x) => x.tag === 'INDI')) {
    const p = {
      id: crypto.randomUUID(),
      firstName: '', lastName: '', birthName: '', nickname: '', gender: '',
      birthDate: '', birthPlace: '', deceased: false, deathDate: '', deathPlace: '',
      occupation: '', notes: '', photo: '', parents: [], spouses: [], parentTypes: {}, partnerInfo: {}, events: [],
    };
    const names = r.children.filter((c) => c.tag === 'NAME');
    const parseName = (n) => {
      const v = n.value;
      const sm = v.match(/\/([^/]*)\//);
      return {
        given: (childVal(n, 'GIVN') || v.replace(/\/[^/]*\/?/, '').trim()).replace(/\s+/g, ' '),
        surname: childVal(n, 'SURN') || (sm ? sm[1].trim() : ''),
        nick: childVal(n, 'NICK'),
        type: childVal(n, 'TYPE').toLowerCase(),
      };
    };
    if (names.length) {
      const all = names.map(parseName);
      const main = all.find((n) => n.type === 'married') || all[0];
      p.firstName = main.given || all[0].given;
      p.lastName = main.surname;
      p.nickname = all.map((n) => n.nick).find(Boolean) || '';
      const birth = all.find((n) => n !== main && (n.type === 'birth' || n.type === 'maiden' || !n.type));
      if (birth && birth.surname && birth.surname !== p.lastName) p.birthName = birth.surname;
    }
    if (!p.firstName && !p.lastName) p.firstName = 'Unnamed';
    const sex = childVal(r, 'SEX').toUpperCase();
    p.gender = sex === 'M' ? 'male' : sex === 'F' ? 'female' : sex === 'X' ? 'other' : '';

    for (const c of r.children) {
      const date = appDate(childVal(c, 'DATE'));
      const place = childVal(c, 'PLAC');
      if (c.tag === 'BIRT') {
        p.birthDate = p.birthDate || date;
        p.birthPlace = p.birthPlace || place;
      } else if (c.tag === 'DEAT') {
        p.deceased = true;
        p.deathDate = p.deathDate || date;
        p.deathPlace = p.deathPlace || place;
      } else if (c.tag === 'OCCU') {
        if (!p.occupation) p.occupation = c.value.trim();
        if (date || place) p.events.push({ type: 'occupation', date, place, description: c.value.trim() });
      } else if (c.tag === 'NOTE') {
        const t = noteText(c).trim();
        if (t) p.notes = p.notes ? `${p.notes}\n\n${t}` : t;
      } else if (c.tag === 'FAMC') {
        const pedi = childVal(c, 'PEDI').toLowerCase();
        if (!famc.has(r.xref)) famc.set(r.xref, []);
        famc.get(r.xref).push({ fam: c.value.trim(), pedi });
      } else if (c.tag === 'EVEN' || c.tag === 'FACT') {
        const type = childVal(c, 'TYPE');
        const lower = type.toLowerCase();
        const t = /milit/.test(lower) ? 'military' : /award|honou?r|medal/.test(lower) ? 'award' : /medic|health|ill/.test(lower) ? 'medical' : /relig|bapt|wedding cer/.test(lower) ? 'religious' : 'other';
        const desc = [type && t === 'other' ? type : '', c.value.trim()].filter(Boolean).join(': ');
        p.events.push({ type: t, date, place, description: desc });
      } else if (GED_TO_EVENT[c.tag]) {
        const label = GED_EVENT_LABEL[c.tag];
        const noteNode = child(c, 'NOTE');
        const desc = [label, c.value.trim(), noteNode ? noteText(noteNode).trim() : ''].filter((x) => x && x !== 'Y').join(' · ');
        if (date || place || desc) p.events.push({ type: GED_TO_EVENT[c.tag], date, place, description: desc });
      }
    }
    p.events = p.events.slice(0, 200).map((e) => ({ id: crypto.randomUUID(), ...e }));
    people.set(r.xref, p);
  }

  const famRecords = new Map(records.filter((x) => x.tag === 'FAM').map((r) => [r.xref, r]));
  for (const [xref, r] of famRecords) {
    const husb = people.get(childVal(r, 'HUSB'));
    const wife = people.get(childVal(r, 'WIFE'));
    if (husb && wife && husb !== wife) {
      const marr = child(r, 'MARR');
      const enga = child(r, 'ENGA');
      const div = child(r, 'DIV');
      const info = {
        type: div ? 'divorced' : marr ? 'married' : enga ? 'engaged' : 'partner',
        date: appDate(childVal(marr || enga || { children: [] }, 'DATE')),
        place: childVal(marr || enga || { children: [] }, 'PLAC'),
        endDate: div ? appDate(childVal(div, 'DATE')) : '',
      };
      if (!husb.spouses.includes(wife.id)) husb.spouses.push(wife.id);
      if (!wife.spouses.includes(husb.id)) wife.spouses.push(husb.id);
      husb.partnerInfo[wife.id] = { ...info };
      wife.partnerInfo[husb.id] = { ...info };
    }
    for (const c of r.children.filter((x) => x.tag === 'CHIL')) {
      const kid = people.get(c.value.trim());
      if (!kid || kid.parents.length) continue;
      // prefer the child's birth family when it belongs to several
      const links = famc.get(c.value.trim()) || [];
      const birthFam = links.find((l) => l.pedi === 'birth' || !l.pedi);
      if (birthFam && birthFam.fam !== xref && famRecords.has(birthFam.fam)) continue;
      const link = links.find((l) => l.fam === xref);
      const pedi = link ? link.pedi : '';
      const type = pedi === 'adopted' ? 'adoptive' : pedi === 'foster' ? 'foster' : 'birth';
      for (const par of [husb, wife]) {
        if (par && par !== kid && kid.parents.length < 2) {
          kid.parents.push(par.id);
          kid.parentTypes[par.id] = type;
        }
      }
    }
  }

  const list = [...people.values()];
  return { version: 1, people: list, settings: { homeId: list[0] ? list[0].id : null } };
}

module.exports = { toGedcom, parseGedcom };
