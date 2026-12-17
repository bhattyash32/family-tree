/* Illustrated profile pictures (used when a person has no photo).
 * Male, female and unknown, each with an elder look (grey hair, glasses) from age 65. */
'use strict';

const ELDER_AGE = 65;
const GEN_GAP = 28; // rough years between a parent's birth and a child's

let avatarSeq = 0;
let birthEstCache = null;

/**
 * Best guess at everyone's birth year. Known birth dates are used as they are;
 * a missing one is estimated from relatives (parents +28, children -28, spouse and
 * siblings about the same), repeating until the estimates stop spreading.
 */
function birthYearEstimates() {
  if (birthEstCache) return birthEstCache;
  const people = Object.values(state.people);
  const est = {};
  const children = {};
  for (const p of people) {
    const y = yearOf(p.birthDate);
    if (y) est[p.id] = y;
    else if (p.deathDate && ageOf(p) === null) est[p.id] = yearOf(p.deathDate) - 70;
    for (const par of p.parents) (children[par] = children[par] || []).push(p.id);
  }
  for (let pass = 0; pass < 12; pass++) {
    let changed = false;
    for (const p of people) {
      if (yearOf(p.birthDate)) continue;
      const guesses = [];
      for (const id of p.parents) if (est[id]) guesses.push(est[id] + GEN_GAP);
      for (const id of children[p.id] || []) if (est[id]) guesses.push(est[id] - GEN_GAP);
      for (const id of p.spouses) if (est[id]) guesses.push(est[id]);
      for (const par of p.parents)
        for (const sib of children[par] || []) if (sib !== p.id && est[sib]) guesses.push(est[sib]);
      if (!guesses.length) continue;
      const g = Math.round(guesses.reduce((a, b) => a + b, 0) / guesses.length);
      if (est[p.id] !== g) {
        est[p.id] = g;
        changed = true;
      }
    }
    if (!changed) break;
  }
  birthEstCache = est;
  setTimeout(() => (birthEstCache = null), 0); // valid for this render only
  return est;
}

/** 65 or older: their real age (at death, for those who have died), else the estimate */
function isElder(p) {
  const real = ageOf(p);
  if (real !== null) return real >= ELDER_AGE;
  const b = birthYearEstimates()[p.id];
  if (!b) return !!p.deceased && !p.birthDate; // no clue at all: ancestors are remembered old
  return new Date().getFullYear() - b >= ELDER_AGE;
}

const SKIN = '#C98B62';
const SKIN_OLD = '#B97D57';
const EAR = '#BD7F57';
const EAR_OLD = '#AD7350';
const HAIR = '#2A1E18';
const GREY = '#E4E1DB';
const GREY_F = '#CFCAC2';

function glasses(y, dx) {
  return `<g fill="none" stroke="#3B3B3B" stroke-width="1.1"><circle cx="${32 - dx}" cy="${y}" r="3.1"/><circle cx="${32 + dx}" cy="${y}" r="3.1"/><path d="M${32 - dx + 3.1} ${y}H${32 + dx - 3.1}"/></g>`;
}

/**
 * The picture as SVG markup. kind: 'male' | 'female' | anything else (neutral).
 * bg is the circle colour: a CSS value (var(--c-soft)) on screen, a hex in exports.
 */
function avatarArt(kind, elder, bg) {
  const id = `avc${++avatarSeq}`;
  const skin = elder ? SKIN_OLD : SKIN;
  const ear = elder ? EAR_OLD : EAR;
  let body;
  if (kind === 'male') {
    body = `<path d="M8 66C8 50 18 43 32 43S56 50 56 66Z" fill="#F3EEE4"/><path d="M32 43V55" stroke="#CFC5B3" stroke-width="1.2"/>
<rect x="28" y="35" width="8" height="9" fill="${skin}"/><circle cx="21" cy="27" r="2.6" fill="${ear}"/><circle cx="43" cy="27" r="2.6" fill="${ear}"/>
<ellipse cx="32" cy="26" rx="11" ry="12" fill="${skin}"/>`;
    body += elder
      ? `<path d="M21 27C20 20 22 17 24 16C23 20 23 23 23.5 27Z" fill="${GREY}"/><path d="M43 27C44 20 42 17 40 16C41 20 41 23 40.5 27Z" fill="${GREY}"/>${glasses(26.5, 4.2)}`
      : `<path d="M21 25C20 12 44 12 43 25C40 19 33 18 27 20C25 21 23 22 21 25Z" fill="${HAIR}"/>`;
    body += `<circle cx="27.8" cy="26.6" r="1.2" fill="${HAIR}"/><circle cx="36.2" cy="26.6" r="1.2" fill="${HAIR}"/>
<path d="M27 32.5C29 31 31 31.5 32 32.5C33 31.5 35 31 37 32.5C35 34 33 33.6 32 33.1C31 33.6 29 34 27 32.5Z" fill="${elder ? GREY : HAIR}"/>`;
    if (!elder) body += `<path d="M29.5 35.6Q32 37.2 34.5 35.6" stroke="#8A4B32" stroke-width="1" fill="none"/>`;
  } else if (kind === 'female') {
    body = elder
      ? `<circle cx="32" cy="13" r="5.5" fill="#BDB8B0"/><path d="M8 66C8 50 18 43 32 43S56 50 56 66Z" fill="#F2EDE4"/><path d="M22 45L40 43L54 66H41Z" fill="#E9E2D3" stroke="#A8284F" stroke-width="1.5"/>`
      : `<path d="M19 27C18 12 46 12 45 27L46 44C41 42 23 42 18 44Z" fill="${HAIR}"/><path d="M8 66C8 50 18 43 32 43S56 50 56 66Z" fill="#A8284F"/><path d="M22 45L40 43L54 66H41Z" fill="#D9577F" stroke="#E6B54A" stroke-width="1.5"/>`;
    body += `<rect x="28.5" y="35" width="7" height="9" fill="${skin}"/><ellipse cx="32" cy="27" rx="10.5" ry="11.5" fill="${skin}"/>
<path d="M21.5 ${elder ? 27 : 26}C21 15 43 15 42.5 ${elder ? 27 : 26}C40 20 35 18.5 32 18.2C29 18.5 24 20 21.5 ${elder ? 27 : 26}Z" fill="${elder ? GREY_F : HAIR}"/>
<circle cx="32" cy="22.5" r="1.4" fill="#C8102E"/><circle cx="28.2" cy="27.4" r="1.1" fill="${HAIR}"/><circle cx="35.8" cy="27.4" r="1.1" fill="${HAIR}"/>
<path d="M29.6 33.2Q32 34.9 34.4 33.2" stroke="#8A4B32" stroke-width="1" fill="none"/>`;
    body += elder ? glasses(27.3, 3.8) : `<circle cx="21.6" cy="31" r="1.5" fill="#E6B54A"/><circle cx="42.4" cy="31" r="1.5" fill="#E6B54A"/>`;
  } else {
    body = `<path d="M8 66C8 50 18 43 32 43S56 50 56 66Z" fill="#B7B0A3"/><rect x="28" y="35" width="8" height="9" fill="${skin}"/>
<ellipse cx="32" cy="26" rx="11" ry="12" fill="${skin}"/><path d="M21 24C20 13 44 13 43 24C40 19 24 19 21 24Z" fill="${elder ? GREY_F : '#4A3B32'}"/>
<circle cx="28" cy="27" r="1.2" fill="${HAIR}"/><circle cx="36" cy="27" r="1.2" fill="${HAIR}"/>
<path d="M29.5 33Q32 34.6 34.5 33" stroke="#8A4B32" stroke-width="1" fill="none"/>`;
    if (elder) body += glasses(27, 4);
  }
  return `<clipPath id="${id}"><circle cx="32" cy="32" r="32"/></clipPath><g clip-path="url(#${id})"><rect width="64" height="64" style="fill:${bg}"/>${body}</g>`;
}

/** an <svg> element for the page */
function avatarSVG(p) {
  return `<svg class="av-art" viewBox="0 0 64 64" aria-hidden="true">${avatarArt(p.gender, isElder(p), 'var(--c-soft)')}</svg>`;
}
