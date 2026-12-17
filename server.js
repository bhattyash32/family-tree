'use strict';

/**
 * Family Tree server — zero dependencies.
 * Serves the static UI from ./public and a small JSON API.
 * Data lives in a single JSON file in DATA_DIR (a Docker volume).
 */

const http = require('http');
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const crypto = require('crypto');
const { toGedcom, parseGedcom } = require('./gedcom');

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'family.json');
const PUBLIC_DIR = path.join(__dirname, 'public');
const LEAFLET_DIR = path.join(__dirname, 'node_modules', 'leaflet', 'dist');
const MAX_BODY = 20 * 1024 * 1024;
const MAX_PHOTO = 3 * 1024 * 1024;

const TEXT_FIELDS = {
  firstName: 100,
  lastName: 100,
  birthName: 100,
  nickname: 100,
  birthDate: 40,
  birthPlace: 200,
  deathDate: 40,
  deathPlace: 200,
  occupation: 200,
  notes: 20000,
  // the same details written in Gujarati (shown when the app is switched to Gujarati)
  firstNameGu: 100,
  lastNameGu: 100,
  birthNameGu: 100,
  nicknameGu: 100,
  occupationGu: 200,
};
const GENDERS = ['male', 'female', 'other', ''];
const PARTNER_TYPES = ['married', 'partner', 'engaged', 'divorced', 'separated'];
const PARENT_TYPES = ['birth', 'adoptive', 'step', 'foster'];
const EVENT_TYPES = ['residence', 'education', 'graduation', 'occupation', 'military', 'emigration', 'immigration', 'religious', 'retirement', 'award', 'medical', 'other'];
const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);

function cleanPartnerInfo(raw, spouses) {
  const out = {};
  for (const s of spouses) {
    const i = (isObj(raw) && isObj(raw[s]) && raw[s]) || {};
    out[s] = {
      type: PARTNER_TYPES.includes(i.type) ? i.type : 'married',
      date: str(i.date, 40),
      place: str(i.place, 200),
      endDate: str(i.endDate, 40),
    };
  }
  return out;
}

function cleanParentTypes(raw, parents) {
  const out = {};
  for (const p of parents) out[p] = isObj(raw) && PARENT_TYPES.includes(raw[p]) ? raw[p] : 'birth';
  return out;
}

function cleanEvents(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, 200)
    .filter(isObj)
    .map((e) => ({
      id: typeof e.id === 'string' && /^[\w-]{1,40}$/.test(e.id) ? e.id : crypto.randomUUID(),
      type: EVENT_TYPES.includes(e.type) ? e.type : 'other',
      date: str(e.date, 40),
      place: str(e.place, 200),
      description: str(e.description, 2000),
    }))
    .filter((e) => e.date || e.place || e.description);
}
const PHOTO_RE = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/;

let db = { version: 1, people: {}, settings: { homeId: null } };

/* ---------------------------------------------------------------- geocoding
 * Place names are looked up once with OpenStreetMap's Nominatim service (max one
 * request per second, as its usage policy asks) and cached in DATA_DIR/geocache.json.
 * Set GEOCODING=off to disable lookups entirely.
 */
const GEO_FILE = path.join(DATA_DIR, 'geocache.json');
const GEOCODING = process.env.GEOCODING !== 'off';
let geo = {};
let geoLast = 0;
let geoQueue = Promise.resolve();
let geoDirty = false;

function loadGeo() {
  try {
    if (fs.existsSync(GEO_FILE)) geo = JSON.parse(fs.readFileSync(GEO_FILE, 'utf8')) || {};
  } catch {
    geo = {};
  }
}

async function lookupPlace(place) {
  const wait = geoLast + 1100 - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  geoLast = Date.now();
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(place)}`;
  const r = await fetch(url, {
    headers: { 'User-Agent': 'self-hosted-family-tree/1.0 (personal genealogy app)', 'Accept-Language': 'en' },
    signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) throw new Error(`Geocoder returned ${r.status}`);
  const j = await r.json();
  return j[0] ? { lat: Number(j[0].lat), lon: Number(j[0].lon), name: j[0].display_name } : null;
}

/** resolve what is cached, look up new places for up to ~8 s, report the rest as pending */
function geocodeMany(places) {
  const run = async () => {
    const results = {};
    let pending = 0;
    const deadline = Date.now() + 8000;
    for (const raw of places) {
      const key = raw.trim().toLowerCase().slice(0, 200);
      if (key in geo) {
        results[raw] = geo[key];
        continue;
      }
      if (!GEOCODING || Date.now() > deadline) {
        pending += GEOCODING ? 1 : 0;
        if (!GEOCODING) results[raw] = null;
        continue;
      }
      try {
        geo[key] = await lookupPlace(raw.trim());
        geoDirty = true;
        results[raw] = geo[key];
      } catch (err) {
        console.error(`Geocoding "${raw}" failed: ${err.message}`);
        results[raw] = null; // not cached, so it is retried next time
      }
    }
    if (geoDirty) {
      geoDirty = false;
      await fsp.writeFile(GEO_FILE, JSON.stringify(geo));
    }
    return { results, pending, enabled: GEOCODING };
  };
  const p = geoQueue.then(run, run);
  geoQueue = p.catch(() => {});
  return p;
}

/* ------------------------------------------------------------------ storage */

function load() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DATA_FILE)) return;
  try {
    const raw = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    db = normalizeDb(raw);
    console.log(`Loaded ${Object.keys(db.people).length} people from ${DATA_FILE}`);
  } catch (err) {
    const bad = `${DATA_FILE}.corrupt-${Date.now()}`;
    fs.copyFileSync(DATA_FILE, bad);
    console.error(`Could not read ${DATA_FILE} (${err.message}); copied it to ${bad} and starting empty.`);
  }
}

let saveChain = Promise.resolve();
function save() {
  const data = JSON.stringify(db, null, 2);
  saveChain = saveChain
    .then(async () => {
      const tmp = `${DATA_FILE}.tmp`;
      await fsp.writeFile(tmp, data);
      await fsp.rename(tmp, DATA_FILE);
    })
    .catch((err) => console.error('Save failed:', err));
  return saveChain;
}

/* --------------------------------------------------------------- validation */

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const exists = (id) => typeof id === 'string' && Object.prototype.hasOwnProperty.call(db.people, id);

/** true if `ancestorId` appears anywhere above `personId` */
function isAncestor(ancestorId, personId) {
  const stack = [personId];
  const seen = new Set();
  while (stack.length) {
    const cur = stack.pop();
    if (seen.has(cur)) continue;
    seen.add(cur);
    const p = db.people[cur];
    if (!p) continue;
    for (const par of p.parents) {
      if (par === ancestorId) return true;
      stack.push(par);
    }
  }
  return false;
}

function cleanIds(list, selfId, max) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const id of list) {
    if (id === selfId || !exists(id) || out.includes(id)) continue;
    out.push(id);
    if (max && out.length >= max) break;
  }
  return out;
}

function sanitize(input, selfId) {
  if (!input || typeof input !== 'object') throw new HttpError(400, 'Invalid person data');
  const out = {};
  for (const [key, max] of Object.entries(TEXT_FIELDS)) {
    out[key] = typeof input[key] === 'string' ? input[key].trim().slice(0, max) : '';
  }
  out.gender = GENDERS.includes(input.gender) ? input.gender : '';
  out.deceased = Boolean(input.deceased) || Boolean(out.deathDate);
  out.photo = '';
  if (typeof input.photo === 'string' && input.photo) {
    if (input.photo.length > MAX_PHOTO || !PHOTO_RE.test(input.photo)) {
      throw new HttpError(400, 'Photo must be a PNG, JPEG, WebP or GIF under 3 MB');
    }
    out.photo = input.photo;
  }
  out.parents = cleanIds(input.parents, selfId, 2);
  out.spouses = cleanIds(input.spouses, selfId);
  out.parentTypes = cleanParentTypes(input.parentTypes, out.parents);
  out.partnerInfo = cleanPartnerInfo(input.partnerInfo, out.spouses);
  out.events = cleanEvents(input.events);
  if (!out.firstName && !out.lastName) throw new HttpError(400, 'Please enter at least a first or last name');
  if (selfId) {
    for (const par of out.parents) {
      if (isAncestor(selfId, par)) {
        throw new HttpError(400, `${displayName(db.people[par])} is a descendant of this person and can't also be their parent`);
      }
    }
  }
  for (const sp of out.spouses) {
    if (out.parents.includes(sp)) throw new HttpError(400, 'A person cannot be both a parent and a partner');
  }
  return out;
}

function displayName(p) {
  return [p.firstName, p.lastName].filter(Boolean).join(' ') || 'Unnamed';
}

/** keep partner links (and their marriage details) identical on both people */
function syncSpouses(id, before, after, info = {}) {
  for (const s of before) {
    const sp = db.people[s];
    if (!after.includes(s) && sp) {
      sp.spouses = sp.spouses.filter((x) => x !== id);
      if (sp.partnerInfo) delete sp.partnerInfo[id];
    }
  }
  for (const s of after) {
    const sp = db.people[s];
    if (!sp) continue;
    if (!sp.spouses.includes(id)) sp.spouses.push(id);
    sp.partnerInfo = sp.partnerInfo || {};
    if (info[s]) sp.partnerInfo[id] = { ...info[s] };
  }
}

/** { "Surat": "સુરત", ... } — Gujarati spellings of place names */
function cleanPlacesGu(raw) {
  const out = {};
  if (!isObj(raw)) return out;
  for (const [k, v] of Object.entries(raw).slice(0, 5000)) {
    const key = str(k, 200);
    const val = str(v, 200);
    if (key && val) out[key] = val;
  }
  return out;
}

function normalizeDb(raw) {
  if (!raw || typeof raw !== 'object') throw new Error('Not a family tree file');
  const list = Array.isArray(raw.people) ? raw.people : Object.values(raw.people || {});
  const next = { version: 1, people: {}, settings: { homeId: null } };
  const prev = db;
  db = next;
  // pass 1: register ids so references can resolve
  for (const p of list) {
    if (p && typeof p.id === 'string' && p.id.length <= 100) next.people[p.id] = { id: p.id, parents: [], spouses: [] };
  }
  try {
    // pass 2: content (relations resolved without cycle checks)
    for (const p of list) {
      if (!p || !next.people[p.id]) continue;
      let clean;
      try {
        clean = sanitize({ ...p, parents: [], spouses: [] });
      } catch {
        clean = sanitize({ ...p, firstName: p.firstName || 'Unnamed', photo: '', parents: [], spouses: [] });
      }
      const parents = cleanIds(p.parents, p.id, 2);
      const spouses = cleanIds(p.spouses, p.id);
      Object.assign(next.people[p.id], clean, {
        parents,
        spouses,
        parentTypes: cleanParentTypes(p.parentTypes, parents),
        partnerInfo: cleanPartnerInfo(p.partnerInfo, spouses),
        createdAt: p.createdAt || new Date().toISOString(),
        updatedAt: p.updatedAt || new Date().toISOString(),
      });
    }
    // pass 3: drop parent links that create cycles, make spouses symmetric
    for (const p of Object.values(next.people)) {
      p.parents = p.parents.filter((par) => !isAncestor(p.id, par));
      p.parentTypes = cleanParentTypes(p.parentTypes, p.parents);
    }
    for (const p of Object.values(next.people)) {
      for (const s of p.spouses) {
        const sp = next.people[s];
        if (!sp.spouses.includes(p.id)) {
          sp.spouses.push(p.id);
          sp.partnerInfo[p.id] = { ...p.partnerInfo[s] };
        }
      }
    }
    const home = raw.settings && raw.settings.homeId;
    next.settings.homeId = exists(home) ? home : null;
    next.settings.placesGu = cleanPlacesGu(raw.settings && raw.settings.placesGu);
  } catch (err) {
    db = prev;
    throw err;
  }
  return next;
}

/* --------------------------------------------------------------------- http */

function send(res, status, body, headers = {}) {
  const isBuf = Buffer.isBuffer(body);
  const payload = isBuf || typeof body === 'string' ? body : JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': isBuf || typeof body === 'string' ? 'text/plain; charset=utf-8' : 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
    ...headers,
  });
  res.end(payload);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) {
        reject(new HttpError(413, 'Request too large'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new HttpError(400, 'Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

const snapshot = () => ({ people: Object.values(db.people), settings: db.settings });

async function api(req, res, pathname) {
  const parts = pathname.split('/').filter(Boolean); // ['api', ...]
  const method = req.method;

  if (parts[1] === 'health') return send(res, 200, { ok: true });

  if (parts[1] === 'people' && parts.length === 2) {
    if (method === 'GET') return send(res, 200, snapshot());
    if (method === 'POST') {
      const body = await readBody(req);
      const clean = sanitize(body, null);
      const id = crypto.randomUUID();
      const now = new Date().toISOString();
      db.people[id] = { id, ...clean, createdAt: now, updatedAt: now };
      syncSpouses(id, [], clean.spouses, clean.partnerInfo);
      if (!db.settings.homeId) db.settings.homeId = id;
      await save();
      return send(res, 201, { person: db.people[id], ...snapshot() });
    }
  }

  if (parts[1] === 'people' && parts.length === 3) {
    const id = decodeURIComponent(parts[2]);
    if (!exists(id)) throw new HttpError(404, 'Person not found');
    if (method === 'GET') return send(res, 200, db.people[id]);
    if (method === 'PUT') {
      const body = await readBody(req);
      const clean = sanitize(body, id);
      const before = db.people[id].spouses;
      db.people[id] = { ...db.people[id], ...clean, updatedAt: new Date().toISOString() };
      syncSpouses(id, before, clean.spouses, clean.partnerInfo);
      await save();
      return send(res, 200, { person: db.people[id], ...snapshot() });
    }
    if (method === 'DELETE') {
      delete db.people[id];
      for (const p of Object.values(db.people)) {
        p.parents = p.parents.filter((x) => x !== id);
        p.spouses = p.spouses.filter((x) => x !== id);
        if (p.parentTypes) delete p.parentTypes[id];
        if (p.partnerInfo) delete p.partnerInfo[id];
      }
      if (db.settings.homeId === id) db.settings.homeId = Object.keys(db.people)[0] || null;
      await save();
      return send(res, 200, snapshot());
    }
  }

  if (parts[1] === 'settings' && method === 'PUT') {
    const body = await readBody(req);
    if ('homeId' in body) db.settings.homeId = exists(body.homeId) ? body.homeId : null;
    if ('placesGu' in body) db.settings.placesGu = cleanPlacesGu(body.placesGu);
    await save();
    return send(res, 200, snapshot());
  }

  if (parts[1] === 'export' && method === 'GET') {
    const stamp = new Date().toISOString().slice(0, 10);
    return send(res, 200, JSON.stringify(db, null, 2), {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="family-tree-${stamp}.json"`,
    });
  }

  if (parts[1] === 'import' && method === 'POST') {
    const body = await readBody(req);
    let next;
    try {
      next = normalizeDb(body);
    } catch (err) {
      throw new HttpError(400, `Could not import: ${err.message}`);
    }
    if (fs.existsSync(DATA_FILE)) {
      await fsp.copyFile(DATA_FILE, path.join(DATA_DIR, `family.backup-${Date.now()}.json`));
    }
    db = next;
    await save();
    return send(res, 200, snapshot());
  }

  if (parts[1] === 'export.ged' && method === 'GET') {
    const stamp = new Date().toISOString().slice(0, 10);
    return send(res, 200, toGedcom(db), {
      'Content-Type': 'text/vnd.familysearch.gedcom; charset=utf-8',
      'Content-Disposition': `attachment; filename="family-tree-${stamp}.ged"`,
    });
  }

  if (parts[1] === 'import-gedcom' && method === 'POST') {
    const body = await readBody(req);
    let next;
    try {
      next = normalizeDb(parseGedcom(body.text || ''));
    } catch (err) {
      throw new HttpError(400, `Could not import GEDCOM: ${err.message}`);
    }
    if (fs.existsSync(DATA_FILE)) {
      await fsp.copyFile(DATA_FILE, path.join(DATA_DIR, `family.backup-${Date.now()}.json`));
    }
    db = next;
    await save();
    return send(res, 200, snapshot());
  }

  if (parts[1] === 'geocode' && method === 'POST') {
    const body = await readBody(req);
    const places = Array.isArray(body.places) ? body.places.filter((p) => typeof p === 'string' && p.trim()).slice(0, 2000) : [];
    return send(res, 200, await geocodeMany(places));
  }

  throw new HttpError(404, 'Not found');
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.json': 'application/json',
};

async function serveStatic(req, res, pathname) {
  const rel = pathname === '/' ? '/index.html' : pathname;
  // the map library is served straight from its npm package
  const base = rel.startsWith('/vendor/leaflet/') ? LEAFLET_DIR : PUBLIC_DIR;
  const file = path.normalize(path.join(base, base === LEAFLET_DIR ? rel.slice('/vendor/leaflet/'.length) : rel));
  if (!file.startsWith(base + path.sep)) return send(res, 403, 'Forbidden');
  try {
    const data = await fsp.readFile(file);
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(file)] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    });
    res.end(data);
  } catch {
    send(res, 404, 'Not found');
  }
}

const server = http.createServer(async (req, res) => {
  try {
    const { pathname } = new URL(req.url, 'http://localhost');
    if (pathname.startsWith('/api/')) return await api(req, res, pathname);
    if (req.method !== 'GET' && req.method !== 'HEAD') throw new HttpError(405, 'Method not allowed');
    return await serveStatic(req, res, decodeURIComponent(pathname));
  } catch (err) {
    const status = err.status || 500;
    if (status === 500) console.error(err);
    send(res, status, { error: status === 500 ? 'Something went wrong' : err.message });
  }
});

load();
loadGeo();
server.listen(PORT, () => console.log(`Family Tree running on http://localhost:${PORT}`));

function shutdown() {
  server.close();
  saveChain.finally(() => process.exit(0));
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
