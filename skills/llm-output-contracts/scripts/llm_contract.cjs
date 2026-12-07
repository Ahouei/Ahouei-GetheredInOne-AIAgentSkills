#!/usr/bin/env node
/*
 * llm_contract.cjs: validate and clamp a model's JSON reply, and build outbound links on the server.
 * Dependency-free. Copy the parts you need; adapt the shape (OPTION_SHAPE) to your feature.
 *
 *   node llm_contract.cjs --self-test            run the built-in tests (exit 1 on any failure)
 *   node llm_contract.cjs reply.txt input.json   validate one raw reply and print options + links
 *
 * Rules it encodes:
 * - the reply is data: parse one JSON object, then accept only known fields with the right type;
 * - every string is cleaned (control characters out, URLs and e-mail addresses cut, length capped);
 * - enums fall back to a default, numbers are clamped to a range, lists are cut to a count;
 * - an item missing what it needs is dropped; too few good items is a failed reply (null), so the caller
 *   can make exactly one corrective retry and then fall back or fail;
 * - the model never writes a link: links are built here from validated fields with encodeURIComponent,
 *   and every built URL must be https on an allow-listed host;
 * - cited sources are numbers that map back to URLs the search really returned, never URLs the model typed.
 */
'use strict';

const KINDS = ['city', 'nature', 'sea', 'mountain', 'village', 'mixed'];
const MODES = ['train', 'bus', 'car', 'plane', 'ferry', 'mixed'];
const STAYS = ['hotel', 'apartment', 'hostel', 'guesthouse', 'camping'];
const ALLOWED_HOSTS = ['www.booking.com', 'www.airbnb.com', 'www.google.com', 'www.rome2rio.com'];

/* ---------- small, strict helpers ---------- */
/** One JSON object out of a reply that may be wrapped in ``` fences or prose. Null when there is none. */
function parseJsonObject(text) {
  if (typeof text !== 'string') return null;
  const s = text.replace(/^\s*```(?:json)?/i, '').replace(/```\s*$/, '');
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a < 0 || b <= a) return null;
  try { const v = JSON.parse(s.slice(a, b + 1)); return v && typeof v === 'object' && !Array.isArray(v) ? v : null; } catch { return null; }
}
/** Text the page will show as text: no control characters, no links, no e-mail addresses, capped. */
function plain(v, max) {
  if (typeof v !== 'string') return '';
  return v.replace(/[\u0000-\u001f\u007f‪-‮⁦-⁩]/g, ' ')        // controls and bidi overrides
    .replace(/\bhttps?:\/\/\S+|\bwww\.\S+|\b[\w.+-]+@[\w-]+\.[\w.-]+/gi, '')
    .replace(/\s+/g, ' ').trim().slice(0, max);
}
const pick = (v, list, d) => (list.includes(v) ? v : d);
const clampInt = (v, lo, hi) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : null);
const halfHours = v => (typeof v === 'number' && v >= 0 && v <= 48 ? Math.round(v * 2) / 2 : 0);
const texts = (v, n, max) => (Array.isArray(v) ? v.map(x => plain(x, max)).filter(Boolean).slice(0, n) : []);
const rows = (v, n) => (Array.isArray(v) ? v.filter(x => x && typeof x === 'object' && !Array.isArray(x)).slice(0, n) : []);

/* ---------- the shape: 3 to 5 destination options ---------- */
/** Null when the reply is unusable (not JSON, no list, fewer than 3 good options). */
function validateOptions(text) {
  const o = parseJsonObject(text);
  if (!o || !Array.isArray(o.options)) return null;
  const out = [];
  for (const raw of o.options) {
    if (!raw || typeof raw !== 'object') continue;
    const name = plain(raw.name, 60), country = plain(raw.country, 40);
    if (!name || !country || out.some(x => x.name.toLowerCase() === name.toLowerCase())) continue;  // required, no duplicates
    const c = raw.cost && typeof raw.cost === 'object' ? raw.cost : {};
    const cost = { transport: clampInt(c.transport, 0, 1e9) ?? 0, stay: clampInt(c.stay, 0, 1e9) ?? 0, food: clampInt(c.food, 0, 1e9) ?? 0 };
    const total = cost.transport + cost.stay + cost.food;
    if (!total) continue;                                                                           // a costless option is a broken one
    const lat = typeof raw.lat === 'number' && Math.abs(raw.lat) <= 90 ? raw.lat : null;
    const lng = typeof raw.lng === 'number' && Math.abs(raw.lng) <= 180 ? raw.lng : null;
    const tr = raw.travel && typeof raw.travel === 'object' ? raw.travel : {};
    out.push({
      name, country, kind: pick(raw.kind, KINDS, 'mixed'), hook: plain(raw.hook, 220),
      fits: texts(raw.fits, 3, 140), watch: plain(raw.watch, 180),
      travel: { mode: pick(tr.mode, MODES, 'mixed'), hours: halfHours(tr.hours), note: plain(tr.note, 140) },
      cost, total,
      stays: rows(raw.stays, 6).map(x => ({ type: pick(x.type, STAYS, 'hotel'), title: plain(x.title, 90), area: plain(x.area, 60), nightly: clampInt(x.nightly, 0, 1e8) ?? 0 }))
        .filter(x => x.title && x.nightly).slice(0, 3),
      lat: lat != null && lng != null ? lat : null, lng: lat != null && lng != null ? lng : null,       // both or neither
    });
    if (out.length === 5) break;
  }
  return out.length >= 3 ? out : null;
}

/* ---------- links: built here, from validated fields only ---------- */
const q = encodeURIComponent;
const ISO = /^\d{4}-\d{2}-\d{2}$/;
function assertAllowed(url) {
  const u = new URL(url);
  if (u.protocol !== 'https:' || !ALLOWED_HOSTS.includes(u.hostname)) throw new Error(`refused link host: ${u.protocol}//${u.hostname}`);
  return url;
}
/** input: the person's own validated request ({ origin, start, end, adults, kids }); o: one validated option. */
function buildLinks(input, o) {
  if (!ISO.test(input.start) || !ISO.test(input.end)) throw new Error('dates must be YYYY-MM-DD');
  const adults = clampInt(input.adults, 1, 20) ?? 1, kids = clampInt(input.kids, 0, 20) ?? 0;
  const place = `${o.name}, ${o.country}`;
  const out = {
    route: `https://www.google.com/maps/dir/?api=1&origin=${q(input.origin)}&destination=${q(place)}&travelmode=transit`,
    compare: `https://www.rome2rio.com/map/${q(input.origin)}/${q(place)}`,
    map: `https://www.google.com/maps/search/?api=1&query=${q(place)}`,
    stays: o.stays.map(s => {
      const ss = q(s.area ? `${s.area}, ${place}` : place);
      return s.type === 'apartment'
        ? `https://www.airbnb.com/s/${ss}/homes?checkin=${input.start}&checkout=${input.end}&adults=${adults}&children=${kids}`
        : `https://www.booking.com/searchresults.html?ss=${ss}&checkin=${input.start}&checkout=${input.end}&group_adults=${adults}&group_children=${kids}&no_rooms=1`;
    }),
  };
  [out.route, out.compare, out.map, ...out.stays].forEach(assertAllowed);
  return out;
}

/* ---------- citations: numbers in, URLs the search returned out ---------- */
function citations(nums, sources) {
  const out = [];
  for (const n of Array.isArray(nums) ? nums.slice(0, 10) : []) {
    const s = Number.isInteger(n) && n >= 1 ? sources[n - 1] : null;
    if (s && /^https:\/\//i.test(s.url) && !out.some(x => x.url === s.url)) out.push({ url: s.url, title: plain(s.title, 140) });
  }
  return out;
}

module.exports = { parseJsonObject, plain, validateOptions, buildLinks, assertAllowed, citations, ALLOWED_HOSTS };

/* ---------- self-test ---------- */
function selfTest() {
  let pass = 0, fail = 0;
  const ok = (cond, name, got) => { if (cond) { pass++; console.log(`  ok    ${name}`); } else { fail++; console.log(`  FAIL  ${name}${got !== undefined ? `: ${JSON.stringify(got).slice(0, 160)}` : ''}`); } };
  const opt = (name, extra = {}) => ({ name, country: 'Germany', kind: 'city', hook: 'A calm break.', fits: ['a', 'b', 'c'], watch: '', travel: { mode: 'train', hours: 2.3, note: 'direct' },
    cost: { transport: 120, stay: 300, food: 150 }, stays: [{ type: 'hotel', title: 'Family room', area: 'Neustadt', nightly: 100 }], lat: 51, lng: 13.7, ...extra });

  console.log('validateOptions');
  const good = JSON.stringify({ options: [opt('Dresden'), opt('Leipzig'), opt('Rügen', { kind: 'sea' })] });
  let v = validateOptions('```json\n' + good + '\n```');
  ok(v && v.length === 3, 'a fenced JSON reply with 3 good options is accepted', v && v.length);
  ok(v && v[0].travel.hours === 2.5, 'hours are rounded to half hours', v && v[0].travel.hours);
  ok(validateOptions('Sure! Here are some ideas: Dresden, Leipzig.') === null, 'prose without JSON is a failed reply');
  ok(validateOptions('{"options": [' + JSON.stringify(opt('A')) + ']}') === null, 'fewer than 3 good options is a failed reply');
  ok(validateOptions('{"options": "Dresden"}') === null, 'a wrong type for the list is a failed reply');

  const nasty = JSON.stringify({ options: [
    opt('Dresden', { hook: 'Lovely. Book now at https://evil.example/win or www.evil.example, mail win@evil.example', kind: 'volcano', travel: { mode: 'teleport', hours: 999, note: 'x' } }),
    opt('dresden'),                                                   // duplicate, other case
    opt('', { country: 'Nowhere' }),                                  // no name
    opt('Free Town', { cost: { transport: 0, stay: 0, food: 0 } }),   // no cost
    opt('Leipzig', { cost: { transport: -50, stay: 1e15, food: '200' }, lat: 95, lng: 13 }),
    opt('Rügen', { fits: ['one', 'two', 'three', 'four', 'five'], stays: [{ type: 'castle', title: 'Old <b>castle</b> rooms', area: 'Binz', nightly: 80 }, { type: 'hostel', title: '', nightly: 5 }, 'junk'] }),
    opt('Quedlinburg'), opt('Zugspitze'), opt('Sixth one'),
  ] });
  v = validateOptions(nasty);
  ok(v && v.length === 5, 'at most 5 options are kept', v && v.length);
  ok(v && !v.some(x => /https?:|www\.|@/.test(JSON.stringify(x))), 'no URL or e-mail survives in any field', v && v[0].hook);
  ok(v && v[0].kind === 'mixed' && v[0].travel.mode === 'mixed', 'unknown enum values fall back to the default', v && [v[0].kind, v[0].travel.mode]);
  ok(v && v[0].travel.hours === 0, 'an impossible travel time becomes 0 (unknown), not 999', v && v[0].travel.hours);
  ok(v && v.filter(x => x.name.toLowerCase() === 'dresden').length === 1, 'a duplicate name is dropped');
  ok(v && !v.some(x => x.name === 'Free Town' || x.country === 'Nowhere'), 'options without a name or a cost are dropped');
  const lz = v && v.find(x => x.name === 'Leipzig');
  ok(lz && lz.cost.transport === 0 && lz.cost.stay === 1e9 && lz.cost.food === 0, 'numbers are clamped, a numeric string is not a number', lz && lz.cost);
  ok(lz && lz.lat === null && lz.lng === null, 'an out-of-range coordinate drops both coordinates', lz && [lz.lat, lz.lng]);
  const rg = v && v.find(x => x.name === 'Rügen');
  ok(rg && rg.fits.length === 3, 'lists are cut to their count', rg && rg.fits.length);
  ok(rg && rg.stays.length === 1 && rg.stays[0].type === 'hotel' && rg.stays[0].title === 'Old <b>castle</b> rooms', 'bad stays are dropped; markup stays as text for textContent', rg && rg.stays);
  ok(plain('a‮b\u0000c', 10) === 'a b c', 'bidi overrides and control characters are removed', plain('a‮b\u0000c', 10));

  console.log('buildLinks');
  const input = { origin: 'Berlin & Co', start: '2026-12-27', end: '2026-12-30', adults: 2, kids: 1 };
  const evilOpt = { name: 'Dresden"/><script>', country: 'Germany?x=1#frag', stays: [{ type: 'apartment', title: 't', area: 'Neu/../stadt', nightly: 1 }] };
  const L = buildLinks(input, evilOpt);
  ok(L.map.startsWith('https://www.google.com/maps/search/?api=1&query=Dresden%22%2F%3E%3Cscript%3E%2C%20Germany%3Fx%3D1%23frag'), 'model text is encoded, so it cannot add parameters, paths or fragments', L.map);
  ok(L.compare.includes('/Berlin%20%26%20Co/'), "the person's own text is encoded too", L.compare);
  ok(L.stays[0].startsWith('https://www.airbnb.com/s/Neu%2F..%2Fstadt%2C%20'), 'a path-like area stays inside one path segment', L.stays[0]);
  ok([L.route, L.compare, L.map, ...L.stays].every(u => ALLOWED_HOSTS.includes(new URL(u).hostname)), 'every built link is on an allow-listed host');
  let threw = false; try { assertAllowed('https://evil.example/win'); } catch { threw = true; }
  ok(threw, 'a URL on another host is refused');
  threw = false; try { assertAllowed('http://www.booking.com/'); } catch { threw = true; }
  ok(threw, 'plain http is refused');
  threw = false; try { buildLinks({ ...input, start: '27.12.2026' }, evilOpt); } catch { threw = true; }
  ok(threw, 'a date that is not YYYY-MM-DD is refused before it reaches a URL');

  console.log('citations');
  const src = [{ url: 'https://example.org/a', title: 'A' }, { url: 'https://example.org/b', title: 'B' }];
  const c = citations([2, 2, 7, 0, '1', 1.5, 1], src);
  ok(c.length === 2 && c[0].url === 'https://example.org/b' && c[1].url === 'https://example.org/a', 'only real source numbers map to URLs, once each', c);
  ok(citations('https://evil.example', src).length === 0, 'a URL typed by the model is never a citation');

  console.log(`${pass} passed, ${fail} failed`);
  return fail ? 1 : 0;
}

if (require.main === module) {
  const args = process.argv.slice(2);
  if (args[0] === '--self-test') process.exit(selfTest());
  if (args.length === 2) {
    const fs = require('fs');
    const v = validateOptions(fs.readFileSync(args[0], 'utf8'));
    if (!v) { console.log('unusable reply: make one corrective retry, then fail'); process.exit(1); }
    const input = JSON.parse(fs.readFileSync(args[1], 'utf8'));
    console.log(JSON.stringify(v.map(o => ({ ...o, links: buildLinks(input, o) })), null, 1));
    process.exit(0);
  }
  console.error('usage: node llm_contract.cjs --self-test | node llm_contract.cjs reply.txt input.json');
  process.exit(2);
}
