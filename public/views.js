'use strict';

/* ======================================================================
   Pages beside the tree: People list, Map, Dates (birthdays &
   anniversaries) and Stats. Each page renders from `state.people`.
   ====================================================================== */

const Pages = {};
window.Pages = Pages;

const people = () => Object.values(state.people);
const goTo = (id) => setFocus(id);
const countBy = (items) => {
  const m = new Map();
  for (const it of items) if (it) m.set(it, (m.get(it) || 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0])));
};
const pct = (n, d) => (d ? Math.round((n / d) * 100) : 0);
const plural = (n, one, many = `${one}s`) => {
  if (!I18N.gu) return `${n} ${n === 1 ? one : many}`;
  const word = { person: 'વ્યક્તિ', people: 'વ્યક્તિ', year: 'વર્ષ', years: 'વર્ષ', birth: 'જન્મ', births: 'જન્મ' }[n === 1 ? one : many];
  return `${guDigits(n)} ${word || one}`;
};

function emptyPage(el, text) {
  el.innerHTML = `<div class="page-wrap"><div class="card-box empty-note">${text}</div></div>`;
}

/* ================================================================ People */

const listState = { q: '', filter: 'all', missing: false, sort: 'name', dir: 1 };

function missingOf(p) {
  const m = [];
  if (!p.birthDate) m.push(t('birth date'));
  if (!p.birthPlace) m.push(t('birthplace'));
  if (!p.parents.filter(P).length) m.push(t('parents'));
  if (p.deceased && !p.deathDate) m.push(t('death date'));
  if (!p.photo) m.push(t('photo'));
  return m;
}

const LIST_COLS = [
  { key: 'name', label: 'Name', val: (p) => `${nameIn(p, 'lastName')} ${nameIn(p, 'firstName')}`.toLowerCase() },
  { key: 'relation', label: 'Relation', val: (p) => relToHome(p.id) || '~' },
  { key: 'born', label: 'Born', val: (p) => dateKey(p.birthDate) ?? Infinity },
  { key: 'place', label: 'Birthplace', val: (p) => (placeIn(p.birthPlace) || '~').toLowerCase() },
  { key: 'died', label: 'Died', val: (p) => dateKey(p.deathDate) ?? Infinity },
  { key: 'age', label: 'Age', val: (p) => ageOf(p) ?? -1, num: true },
  { key: 'parents', label: 'Parents' },
  { key: 'partners', label: 'Partners' },
  { key: 'children', label: 'Children', val: (p) => childrenOf(p.id).length, num: true },
];

function listRows() {
  const q = listState.q.trim().toLowerCase();
  let rows = people().filter((p) => {
    if (listState.filter === 'living' && p.deceased) return false;
    if (listState.filter === 'deceased' && !p.deceased) return false;
    if (listState.missing && !missingOf(p).length) return false;
    if (!q) return true;
    return [fullName(p), fullNameEn(p), p.birthName, p.nickname, p.birthPlace, p.deathPlace, placeIn(p.birthPlace), placeIn(p.deathPlace), p.occupation, nameIn(p, 'occupation'), relToHome(p.id)]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
      .includes(q);
  });
  const col = LIST_COLS.find((c) => c.key === listState.sort) || LIST_COLS[0];
  rows = rows.sort((a, b) => {
    const va = col.val(a);
    const vb = col.val(b);
    return (va < vb ? -1 : va > vb ? 1 : 0) * listState.dir || fullName(a).localeCompare(fullName(b));
  });
  return rows;
}

Pages.list = () => {
  const el = $('#page-list');
  if (!people().length) return emptyPage(el, t('No one here yet — add people from the tree.'));
  if (!el.querySelector('.ptable')) {
    el.innerHTML = `
      <div class="page-wrap">
        <header class="page-head">
          <div><h2>${t('People')}</h2><p class="sub" id="listSub"></p></div>
          <div class="page-tools">
            <input class="input-sm" id="listQ" type="search" placeholder="${esc(t('Filter by name, place, job…'))}" />
            <div class="seg-sm" id="listFilter">
              <button data-f="all">${t('Everyone')}</button><button data-f="living">${t('Living')}</button><button data-f="deceased">${t('In memory')}</button>
            </div>
            <label class="check sm"><input type="checkbox" id="listMissing" />${t('Missing info')}</label>
            <button class="btn outline sm" id="listCsv"><svg viewBox="0 0 24 24"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>CSV</button>
          </div>
        </header>
        <div class="card-box table-scroll"><table class="ptable"><thead></thead><tbody></tbody></table></div>
      </div>`;
    $('#listQ').addEventListener('input', (e) => {
      listState.q = e.target.value;
      renderListBody();
    });
    $('#listFilter').addEventListener('click', (e) => {
      const b = e.target.closest('[data-f]');
      if (!b) return;
      listState.filter = b.dataset.f;
      renderListBody();
    });
    $('#listMissing').addEventListener('change', (e) => {
      listState.missing = e.target.checked;
      renderListBody();
    });
    $('#listCsv').onclick = exportCSV;
    el.querySelector('thead').addEventListener('click', (e) => {
      const th = e.target.closest('[data-sort]');
      if (!th) return;
      if (listState.sort === th.dataset.sort) listState.dir *= -1;
      else {
        listState.sort = th.dataset.sort;
        listState.dir = 1;
      }
      renderListBody();
    });
    el.querySelector('tbody').addEventListener('click', (e) => {
      const tr = e.target.closest('[data-goto]');
      if (tr) goTo(tr.dataset.goto);
    });
  }
  $('#listQ').value = listState.q;
  $('#listMissing').checked = listState.missing;
  renderListBody();
};

function renderListBody() {
  const el = $('#page-list');
  $$('#listFilter button').forEach((b) => b.classList.toggle('on', b.dataset.f === listState.filter));
  el.querySelector('thead').innerHTML = `<tr>${LIST_COLS.map((c) => {
    const on = listState.sort === c.key;
    return `<th ${c.val ? `data-sort="${c.key}"` : ''} class="${c.num ? 'num' : ''}">${t(c.label)}${on ? `<span class="arr">${listState.dir > 0 ? '↑' : '↓'}</span>` : ''}</th>`;
  }).join('')}</tr>`;
  const rows = listRows();
  const total = people().length;
  $('#listSub').textContent = rows.length === total ? plural(total, 'person', 'people') : t('{a} of {b}', { a: num(rows.length), b: plural(total, 'person', 'people') });
  const names = (ids) => ids.map((x) => esc(shortName(P(x)))).join(', ');
  el.querySelector('tbody').innerHTML = rows.length
    ? rows
        .map((p) => {
          const miss = listState.missing ? missingOf(p).map((m) => `<span class="miss">${esc(t('no {what}', { what: m }))}</span>`).join('') : '';
          const age = ageOf(p);
          return `<tr data-goto="${esc(p.id)}">
            <td><div class="pt-name ${p.gender || ''}">${miniAvatar(p)}<div><strong>${esc(fullName(p))}</strong>${p.nickname ? `<small>“${esc(nameIn(p, 'nickname'))}”</small>` : ''}${miss ? `<div>${miss}</div>` : ''}</div></div></td>
            <td>${esc(capFirst(relToHome(p.id)) || (p.id === state.settings.homeId ? t('Home person') : '—'))}</td>
            <td>${esc(prettyDate(p.birthDate) || '—')}</td>
            <td>${esc(placeIn(p.birthPlace) || '—')}</td>
            <td>${p.deceased ? esc(prettyDate(p.deathDate) || t('Unknown')) : '—'}</td>
            <td class="num">${age === null ? '—' : num(age)}</td>
            <td>${names(parentsOf(p.id)) || '—'}</td>
            <td>${names(spousesOf(p.id)) || '—'}</td>
            <td class="num">${num(childrenOf(p.id).length || '—')}</td>
          </tr>`;
        })
        .join('')
    : `<tr><td colspan="${LIST_COLS.length}" class="empty-note">${t('No one matches these filters.')}</td></tr>`;
}

function exportCSV() {
  const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const head = ['First name', 'Last name', 'Birth surname', 'Nickname', 'Gender', 'Born', 'Birthplace', 'Died', 'Place of death', 'Age', 'Occupation', 'Parents', 'Partners', 'Children', 'Relation to home person', 'Notes'];
  const lines = listRows().map((p) =>
    [
      p.firstName, p.lastName, p.birthName, p.nickname, p.gender, p.birthDate, p.birthPlace, p.deceased ? p.deathDate || 'yes' : '', p.deathPlace,
      ageOf(p) ?? '', p.occupation,
      parentsOf(p.id).map((x) => fullNameEn(P(x))).join('; '),
      spousesOf(p.id).map((x) => fullNameEn(P(x))).join('; '),
      childrenOf(p.id).map((x) => fullNameEn(P(x))).join('; '),
      relToHomeEn(p.id), p.notes,
    ].map(cell).join(','),
  );
  download('family-tree-people.csv', `﻿${[head.map(cell).join(','), ...lines].join('\r\n')}`, 'text/csv;charset=utf-8');
  toast(t('People list saved as CSV'));
}

/* ================================================================= Stats */

function generationCount() {
  const memo = new Map();
  const depth = (id, guard = new Set()) => {
    if (memo.has(id)) return memo.get(id);
    if (guard.has(id)) return 1;
    guard.add(id);
    const kids = childrenOf(id);
    const d = 1 + (kids.length ? Math.max(...kids.map((k) => depth(k, guard))) : 0);
    guard.delete(id);
    memo.set(id, d);
    return d;
  };
  return people().reduce((m, p) => Math.max(m, depth(p.id)), 0);
}

function allPlaces() {
  const out = [];
  for (const p of people()) {
    out.push(p.birthPlace, p.deathPlace, ...(p.events || []).map((e) => e.place), ...Object.values(p.partnerInfo || {}).map((i) => i.place));
  }
  return out.filter(Boolean).map((s) => s.trim().toLowerCase());
}

function hbars(entries, total) {
  if (!entries.length) return `<p class="muted-note">${t('Not enough information yet.')}</p>`;
  const max = entries[0][1];
  return `<div class="hbars">${entries
    .map(
      ([k, v]) => `<div class="hbar" title="${esc(k)}: ${v}${total ? ` (${pct(v, total)}%)` : ''}">
        <span class="h-l">${esc(k)}</span><span class="h-t"><span class="h-f" style="width:${Math.max(2, (v / max) * 100)}%"></span></span><span class="h-v">${num(v)}</span>
      </div>`,
    )
    .join('')}</div>`;
}

function decadeColumns() {
  const years = people().map((p) => yearOf(p.birthDate)).filter(Boolean);
  if (!years.length) return `<p class="muted-note">${t('Add birth dates to see when your family was born.')}</p>`;
  const lo = Math.floor(Math.min(...years) / 10) * 10;
  const hi = Math.floor(Math.max(...years) / 10) * 10;
  const step = (hi - lo) / 10 + 1 > 18 ? 20 : 10;
  const start = Math.floor(lo / step) * step;
  const buckets = [];
  for (let d = start; d <= hi; d += step) buckets.push([d, years.filter((y) => y >= d && y < d + step).length]);
  const max = Math.max(...buckets.map((b) => b[1]));
  const every = buckets.length > 12 ? 2 : 1;
  return `<div class="cols">${buckets
    .map(
      ([d, n], i) => `<div class="col" title="${num(step === 10 ? t('{d}s', { d }) : `${d}–${d + step - 1}`)}: ${plural(n, 'birth')}">
        ${n ? `<span class="v">${num(n)}</span><span class="bar" style="height:${Math.max(3, (n / max) * 78)}%"></span>` : ''}
        <span class="x">${i % every === 0 ? num(I18N.gu ? d : `${d}s`) : '&nbsp;'}</span>
      </div>`,
    )
    .join('')}</div>`;
}

Pages.stats = () => {
  const el = $('#page-stats');
  const all = people();
  if (!all.length) return emptyPage(el, t('Statistics appear once you have added some people.'));
  const living = all.filter((p) => !p.deceased);
  const deceased = all.filter((p) => p.deceased);
  const couples = new Set();
  for (const p of all) for (const s of p.spouses) couples.add([p.id, s].sort().join('+'));
  const places = new Set(allPlaces());

  const withAge = (list) => list.map((p) => [p, ageOf(p)]).filter(([, a]) => a !== null && a >= 0);
  const livingAges = withAge(living).sort((a, b) => b[1] - a[1]);
  const lifespans = withAge(deceased.filter((p) => p.birthDate && p.deathDate)).sort((a, b) => b[1] - a[1]);
  const avgLife = lifespans.length ? Math.round(lifespans.reduce((s, [, a]) => s + a, 0) / lifespans.length) : null;
  const personLink = (p) => `<a data-goto="${esc(p.id)}">${esc(fullName(p))}</a>`;
  const factRow = (big, k, v) => `<div class="fact-row"><span class="f-big">${num(big)}</span><div><div class="f-k">${k}</div><div class="f-v">${v}</div></div></div>`;

  const g = { male: 0, female: 0, other: 0, unknown: 0 };
  for (const p of all) g[p.gender || 'unknown']++;
  const gLabels = { male: t('Male'), female: t('Female'), other: t('Other'), unknown: t('Not recorded') };
  const gKeys = Object.keys(g).filter((k) => g[k]);

  const complete = [
    [t('Birth dates'), all.filter((p) => p.birthDate).length],
    [t('Birthplaces'), all.filter((p) => p.birthPlace).length],
    [t('Linked to a parent'), all.filter((p) => p.parents.filter(P).length).length],
    [t('Photos'), all.filter((p) => p.photo).length],
    [t('Story & notes'), all.filter((p) => p.notes).length],
  ];

  el.innerHTML = `
    <div class="page-wrap">
      <header class="page-head"><div><h2>${t('Family statistics')}</h2><p class="sub">${t('A snapshot of everything in your tree.')}</p></div></header>
      <div class="kpis">
        <div class="card-box kpi"><div class="k-val">${num(all.length)}</div><div class="k-lbl">${t('People')}</div></div>
        <div class="card-box kpi"><div class="k-val">${num(living.length)}</div><div class="k-lbl">${t('Living')}</div></div>
        <div class="card-box kpi"><div class="k-val">${num(deceased.length)}</div><div class="k-lbl">${t('In memory')}</div></div>
        <div class="card-box kpi"><div class="k-val">${num(generationCount())}</div><div class="k-lbl">${t('Generations')}</div></div>
        <div class="card-box kpi"><div class="k-val">${num(couples.size)}</div><div class="k-lbl">${t('Couples')}</div></div>
        <div class="card-box kpi"><div class="k-val">${num(places.size)}</div><div class="k-lbl">${t('Places')}</div></div>
      </div>
      <div class="stat-grid">
        <div class="card-box stat-card span2"><h3>${t('Births by decade')}</h3>${decadeColumns()}<div class="cols-base"></div></div>
        <div class="card-box stat-card"><h3>${t('Lives')}</h3><div class="facts-list">
          ${livingAges[0] ? factRow(livingAges[0][1], t('Oldest living'), personLink(livingAges[0][0])) : ''}
          ${livingAges.length > 1 ? factRow(livingAges[livingAges.length - 1][1], t('Youngest'), personLink(livingAges[livingAges.length - 1][0])) : ''}
          ${lifespans[0] ? factRow(lifespans[0][1], t('Longest life'), personLink(lifespans[0][0])) : ''}
          ${avgLife !== null && lifespans.length > 1 ? factRow(avgLife, t('Average lifespan'), I18N.gu ? t('years, across {n} with both dates', { n: num(lifespans.length) }) : `years, across ${plural(lifespans.length, 'person', 'people')} with both dates`) : ''}
          ${!livingAges.length && !lifespans.length ? `<p class="muted-note">${t('Add birth and death dates to see ages and lifespans.')}</p>` : ''}
        </div></div>
        <div class="card-box stat-card"><h3>${t('Gender')}</h3>
          <div class="split">${gKeys.map((k) => `<span title="${gLabels[k]}: ${num(g[k])}" style="flex:${g[k]};background:var(--${k})"></span>`).join('')}</div>
          <div class="legend">${gKeys.map((k) => `<span><i style="background:var(--${k})"></i>${gLabels[k]} · ${num(`${g[k]} (${pct(g[k], all.length)}%)`)}</span>`).join('')}</div>
        </div>
        <div class="card-box stat-card"><h3>${t('Family names')}</h3>${hbars(countBy(all.map((p) => nameIn(p, p.birthName ? 'birthName' : 'lastName'))).slice(0, 8), all.length)}</div>
        <div class="card-box stat-card"><h3>${t('First names')}</h3>${hbars(countBy(all.map((p) => nameIn(p, 'firstName'))).slice(0, 8), all.length)}</div>
        <div class="card-box stat-card"><h3>${t('Birthplaces')}</h3>${hbars(countBy(all.map((p) => placeIn(p.birthPlace))).slice(0, 8), all.length)}</div>
        <div class="card-box stat-card"><h3>${t('How complete is the tree?')}</h3><div class="progress">${complete
          .map(
            ([k, n]) => `<div class="prog-row"><div class="pr-top"><span>${esc(k)}</span><b>${num(pct(n, all.length))}%</b></div>
              <div class="prog-track" title="${num(t('{n} of {m}', { n, m: all.length }))}"><div class="prog-fill" style="width:${pct(n, all.length)}%"></div></div></div>`,
          )
          .join('')}</div></div>
      </div>
    </div>`;
  el.onclick = (e) => {
    const a = e.target.closest('[data-goto]');
    if (a) goTo(a.dataset.goto);
  };
};

/* ================================================================= Dates */

const datesState = { filter: 'all' };

/** next occurrence (today or later) of a month/day, and how many days away */
function nextOccurrence(m, d, from = new Date()) {
  const today = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const make = (y) => {
    const leapFix = m === 1 && d === 29 && new Date(y, 1, 29).getMonth() !== 1;
    return new Date(y, m, leapFix ? 28 : d);
  };
  let when = make(today.getFullYear());
  if (when < today) when = make(today.getFullYear() + 1);
  return { when, days: Math.round((when - today) / 86400000) };
}

function upcomingDates() {
  const items = [];
  for (const p of people()) {
    const b = parseDate(p.birthDate);
    if (b && b.d) {
      const { when, days } = nextOccurrence(b.m, b.d);
      const n = when.getFullYear() - b.y;
      const who = `<strong>${esc(fullName(p))}</strong>`;
      if (!p.deceased) items.push({ kind: 'birthday', icon: '🎂', when, days, ids: [p.id], html: t('{name} turns {n}', { name: who, n: num(n) }), sub: n === 1 ? t('First birthday!') : relToHome(p.id) ? capFirst(relToHome(p.id)) : '' });
      else if (n > 0) items.push({ kind: 'remember', icon: '🕯️', when, days, ids: [p.id], html: I18N.gu ? t('{name} was born {n} years ago', { name: who, n: num(n) }) : `${who} was born ${plural(n, 'year')} ago`, sub: `${t('Born')} ${prettyDate(p.birthDate)}` });
    }
    const dd = parseDate(p.deathDate);
    if (p.deceased && dd && dd.d) {
      const { when, days } = nextOccurrence(dd.m, dd.d);
      const n = when.getFullYear() - dd.y;
      if (n > 0) items.push({ kind: 'remember', icon: '🕊️', when, days, ids: [p.id], html: t('Remembering {name}', { name: `<strong>${esc(fullName(p))}</strong>` }), sub: I18N.gu ? t('Passed away {n} years ago, {date}', { n: num(n), date: prettyDate(p.deathDate) }) : `Passed away ${plural(n, 'year')} ago, ${prettyDate(p.deathDate)}` });
    }
  }
  const done = new Set();
  for (const p of people()) {
    for (const s of p.spouses) {
      const key = [p.id, s].sort().join('+');
      if (done.has(key) || !P(s)) continue;
      done.add(key);
      const info = p.partnerInfo[s] || {};
      const md = parseDate(info.date);
      if (!md || !md.d || endedType(info.type) || info.type === 'engaged' || p.deceased || P(s).deceased) continue;
      const { when, days } = nextOccurrence(md.m, md.d);
      const n = when.getFullYear() - md.y;
      if (n <= 0) continue;
      items.push({
        kind: 'anniversary', icon: '💍', when, days, ids: [p.id, s],
        html: I18N.gu
          ? `<strong>${esc(shortName(p))} અને ${esc(shortName(P(s)))}</strong> — લગ્નની ${guOrdinal(n)} વર્ષગાંઠ`
          : `<strong>${esc(shortName(p))} &amp; ${esc(shortName(P(s)))}</strong> — ${ordNum(n)} anniversary`,
        sub: `${t(info.type === 'partner' ? 'Together since' : 'Married')} ${prettyDate(info.date)}${info.place ? ` · ${placeIn(info.place)}` : ''}`,
      });
    }
  }
  return items.sort((a, b) => a.days - b.days || a.kind.localeCompare(b.kind));
}

const whenText = (days) =>
  days === 0 ? t('Today') : days === 1 ? t('Tomorrow') : days < 7 || days >= 14 ? t('In {n} days', { n: num(days) }) : t('Next week');

Pages.dates = () => {
  const el = $('#page-dates');
  const all = upcomingDates();
  const shown = all.filter((it) => datesState.filter === 'all' || it.kind === datesState.filter);
  const today = all.filter((it) => it.days === 0);
  const groups = new Map();
  for (const it of shown) {
    const key = I18N.gu ? `${GU_MONTHS[it.when.getMonth()]} ${guDigits(it.when.getFullYear())}` : it.when.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(it);
  }
  const seg = (f, label) => `<button data-f="${f}" class="${datesState.filter === f ? 'on' : ''}">${label}</button>`;
  el.innerHTML = `
    <div class="page-wrap narrow">
      <header class="page-head">
        <div><h2>${esc(t('Birthdays & anniversaries'))}</h2><p class="sub">${t('The next twelve months, from dates with a known day.')}</p></div>
        <div class="seg-sm" id="datesFilter">${seg('all', t('All'))}${seg('birthday', t('Birthdays'))}${seg('anniversary', t('Anniversaries'))}${seg('remember', t('Remembrance'))}</div>
      </header>
      ${today.length ? `<div class="today-card"><span class="big">🎉</span><div><h3>${t('Today')}</h3><p>${today.map((t) => t.html).join(' · ')}</p></div></div>` : ''}
      ${
        shown.length
          ? [...groups.entries()]
              .map(
                ([month, items]) => `<section class="month-group"><h3>${esc(month)}</h3><ul class="date-list">${items
                  .map(
                    (it) => `<li class="date-item k-${it.kind}${it.days === 0 ? ' is-today' : ''}" data-goto="${esc(it.ids[0])}">
                      <div class="day-badge"><b>${num(it.when.getDate())}</b><span>${I18N.gu ? GU_DOW[it.when.getDay()] : it.when.toLocaleDateString(undefined, { weekday: 'short' })}</span></div>
                      <span class="di-icon">${it.icon}</span>
                      <div class="di-text">${it.html}${it.sub ? `<small>${esc(it.sub)}</small>` : ''}</div>
                      <span class="di-when">${whenText(it.days)}</span>
                    </li>`,
                  )
                  .join('')}</ul></section>`,
              )
              .join('')
          : `<div class="card-box empty-note">${all.length ? t('Nothing in this category.') : t('Add full birth dates (day, month and year) and wedding dates to see upcoming birthdays and anniversaries here.')}</div>`
      }
    </div>`;
  $('#datesFilter').onclick = (e) => {
    const b = e.target.closest('[data-f]');
    if (!b) return;
    datesState.filter = b.dataset.f;
    Pages.dates();
  };
  el.onclick = (e) => {
    const it = e.target.closest('[data-goto]');
    if (it) goTo(it.dataset.goto);
  };
};

/** a friendly nudge on page load when something is happening today */
Pages.greet = () => {
  const today = upcomingDates().filter((it) => it.days === 0 && it.kind !== 'remember');
  if (!today.length) return;
  const text = today
    .slice(0, 2)
    .map((it) => `${it.icon} ${it.html.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&')}`)
    .join('  ·  ');
  setTimeout(() => toast(t('Today: {text}', { text }), '', 6000), 600);
};

/* =================================================================== Map */

const mapState = { map: null, layer: null, filters: { birth: true, death: true, event: true, journeys: false }, geo: {}, fitted: false, loading: false };

function loadLeaflet() {
  if (window.L) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = '/vendor/leaflet/leaflet.css';
    document.head.append(css);
    const s = document.createElement('script');
    s.src = '/vendor/leaflet/leaflet.js';
    s.onload = resolve;
    s.onerror = () => reject(new Error('Could not load the map library'));
    document.head.append(s);
  });
}

function mapEntries() {
  const out = [];
  const seenCouples = new Set();
  for (const p of people()) {
    if (p.birthPlace) out.push({ place: p.birthPlace, kind: 'birth', id: p.id, text: `born${yearOf(p.birthDate) ? ` ${yearOf(p.birthDate)}` : ''}`, date: p.birthDate, order: 0 });
    for (const e of p.events || []) {
      if (e.place) out.push({ place: e.place, kind: 'event', id: p.id, text: `${(EVENT_TYPES[e.type] || EVENT_TYPES.other).label.toLowerCase()}${yearOf(e.date) ? ` ${yearOf(e.date)}` : ''}`, date: e.date, order: 1 });
    }
    for (const s of p.spouses) {
      const info = p.partnerInfo[s] || {};
      const key = [p.id, s].sort().join('+');
      if (info.place && !seenCouples.has(key) && P(s)) {
        seenCouples.add(key);
        out.push({ place: info.place, kind: 'event', id: p.id, text: `married ${shortNameEn(P(s))}${yearOf(info.date) ? ` ${yearOf(info.date)}` : ''}`, date: info.date, order: 1 });
      }
    }
    if (p.deathPlace) out.push({ place: p.deathPlace, kind: 'death', id: p.id, text: `died${yearOf(p.deathDate) ? ` ${yearOf(p.deathDate)}` : ''}`, date: p.deathDate, order: 2 });
  }
  return out;
}

const MAP_COLORS = { birth: 'var(--accent)', event: 'var(--gold)', death: 'var(--muted)' };
const cssVar = (v) => getComputedStyle(document.documentElement).getPropertyValue(v.slice(4, -1)).trim() || '#888';

Pages.map = async () => {
  const el = $('#page-map');
  if (!people().length) return emptyPage(el, 'The map shows where your family was born, lived and died — add some places first.');
  if (!el.querySelector('#map')) {
    el.innerHTML = `
      <div id="map"></div>
      <aside class="map-side">
        <div><h2>Family map</h2><p class="sub">Where your family was born, lived and died.</p></div>
        <div class="map-filters" id="mapFilters">
          <label><input type="checkbox" data-k="birth" checked /><span class="dot" style="background:${MAP_COLORS.birth}"></span>Births</label>
          <label><input type="checkbox" data-k="event" checked /><span class="dot" style="background:${MAP_COLORS.event}"></span>Lived, married &amp; events</label>
          <label><input type="checkbox" data-k="death" checked /><span class="dot" style="background:${MAP_COLORS.death}"></span>Deaths</label>
          <label><input type="checkbox" data-k="journeys" /><span class="dot" style="background:transparent;box-shadow:inset 0 0 0 2px var(--male)"></span>Life journeys (lines)</label>
        </div>
        <div class="map-status" id="mapStatus" hidden></div>
        <ul class="place-list" id="placeList"></ul>
        <p class="map-note">Place names are looked up once with OpenStreetMap's free geocoder and remembered on your server. Map © OpenStreetMap contributors.</p>
      </aside>`;
    try {
      await loadLeaflet();
    } catch (err) {
      $('#mapStatus').hidden = false;
      $('#mapStatus').classList.add('err');
      $('#mapStatus').textContent = err.message;
      return;
    }
    mapState.map = L.map('map', { zoomControl: true, worldCopyJump: true }).setView([25, 10], 2);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(mapState.map);
    mapState.layer = L.layerGroup().addTo(mapState.map);
    mapState.fitted = false;
    $('#mapFilters').addEventListener('change', (e) => {
      mapState.filters[e.target.dataset.k] = e.target.checked;
      drawMap();
    });
    $('#map').addEventListener('click', (e) => {
      const a = e.target.closest('[data-goto]');
      if (a) goTo(a.dataset.goto);
    });
    $('#placeList').addEventListener('click', (e) => {
      const li = e.target.closest('[data-lat]');
      if (li) mapState.map.flyTo([Number(li.dataset.lat), Number(li.dataset.lon)], 9, { duration: 0.8 });
    });
    document.addEventListener('themechange', () => state.page === 'map' && drawMap());
  } else {
    setTimeout(() => mapState.map && mapState.map.invalidateSize(), 50);
  }
  if (!mapState.map) return;
  drawMap();
  geocodeAll();
};

async function geocodeAll() {
  if (mapState.loading) return;
  const places = [...new Set(mapEntries().map((e) => e.place.trim()))];
  let todo = places.filter((p) => !(p in mapState.geo));
  if (!todo.length) return;
  mapState.loading = true;
  const status = $('#mapStatus');
  status.hidden = false;
  status.classList.remove('err');
  try {
    for (let round = 0; todo.length && round < 60; round++) {
      status.textContent = `Finding ${plural(todo.length, 'place')} on the map…`;
      const r = await api('POST', '/api/geocode', { places: todo });
      Object.assign(mapState.geo, r.results);
      drawMap();
      if (!r.enabled) {
        status.textContent = 'Place lookups are turned off on this server (GEOCODING=off).';
        return;
      }
      todo = todo.filter((p) => !(p in r.results));
      if (!r.pending) break;
      if (state.page !== 'map') break;
    }
    status.hidden = true;
  } catch (err) {
    status.classList.add('err');
    status.textContent = `Could not look up places: ${err.message}`;
  } finally {
    mapState.loading = false;
    if (state.page === 'map') drawMap();
  }
}

function drawMap() {
  const M = mapState.map;
  if (!M) return;
  mapState.layer.clearLayers();
  const f = mapState.filters;
  const entries = mapEntries().filter((e) => f[e.kind]);
  const byPlace = new Map();
  for (const e of entries) {
    const key = e.place.trim();
    if (!byPlace.has(key)) byPlace.set(key, []);
    byPlace.get(key).push(e);
  }
  const bounds = [];
  const found = [];
  const missing = [];
  for (const [place, list] of byPlace) {
    const g = mapState.geo[place];
    if (g === undefined) continue;
    if (!g) {
      missing.push(place);
      continue;
    }
    found.push([place, list.length, g]);
    const kind = list.some((e) => e.kind === 'birth') ? 'birth' : list.some((e) => e.kind === 'event') ? 'event' : 'death';
    const color = cssVar(MAP_COLORS[kind]);
    const marker = L.circleMarker([g.lat, g.lon], {
      radius: 7 + Math.min(11, Math.sqrt(list.length) * 3),
      color: cssVar('var(--card)'),
      weight: 2,
      fillColor: color,
      fillOpacity: 0.9,
    });
    const rows = list
      .sort((a, b) => (dateKey(a.date) ?? 1e12) - (dateKey(b.date) ?? 1e12))
      .map((e) => `<li><a data-goto="${esc(e.id)}">${esc(fullNameEn(P(e.id)))}</a> <span class="k">${esc(e.text)}</span></li>`)
      .join('');
    marker.bindPopup(`<div class="pop"><h4>${esc(place)}</h4><ul>${rows}</ul></div>`, { maxWidth: 300 });
    marker.bindTooltip(`${place} · ${list.length}`, { direction: 'top', offset: [0, -6] });
    marker.addTo(mapState.layer);
    bounds.push([g.lat, g.lon]);
  }

  if (f.journeys) {
    for (const p of people()) {
      const stops = mapEntries()
        .filter((e) => e.id === p.id)
        .sort((a, b) => a.order - b.order || (dateKey(a.date) ?? 0) - (dateKey(b.date) ?? 0))
        .map((e) => mapState.geo[e.place.trim()])
        .filter(Boolean);
      const pts = stops.filter((g, i) => i === 0 || g.lat !== stops[i - 1].lat || g.lon !== stops[i - 1].lon).map((g) => [g.lat, g.lon]);
      if (pts.length < 2) continue;
      L.polyline(pts, { color: cssVar(`var(--${p.gender || 'unknown'})`), weight: 2.5, opacity: 0.65, dashArray: '6 6' })
        .bindTooltip(fullNameEn(p), { sticky: true })
        .addTo(mapState.layer);
    }
  }

  if (bounds.length && !mapState.fitted) {
    M.fitBounds(bounds, { padding: [50, 50], maxZoom: 8 });
    mapState.fitted = true;
  }
  found.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  $('#placeList').innerHTML =
    found.map(([place, n, g]) => `<li data-lat="${g.lat}" data-lon="${g.lon}" title="${esc(g.name || place)}"><span>${esc(place)}</span><b>${n}</b></li>`).join('') +
    missing.map((place) => `<li class="missing" title="Couldn't find this place — try adding the country">${esc(place)} <b>not found</b></li>`).join('');
}

/* pages sit right under the header, whose height changes when it wraps on phones */
{
  const bar = document.querySelector('.topbar');
  const setTop = () => document.documentElement.style.setProperty('--top-h', `${bar.offsetHeight}px`);
  new ResizeObserver(setTop).observe(bar);
  setTop();
}
