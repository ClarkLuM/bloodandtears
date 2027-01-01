// Then and now: a dated picture of each character, kept from here on.
// Blizzard only ever has today's picture, so once someone changes gear the old look is gone. The hourly armory check
// keeps a small copy (1600x1200 WebP, about 27 KB) whenever a character's picture is new and they're wearing something
// different, or have passed another ten levels. At most one a day each, so it stays well inside the free plan.
//   looks/<character id>                 { list: [{ d: "2026-12-02", lv, w }] }  oldest first. w: a short code for what they wore
//   lookPics/<character id>_<yyyy-mm-dd>  { img: the picture, at: when Blizzard made it }
// Only the server writes these. Opting out removes them (forgetLooks).
const crypto = require("crypto");
const UA = { "user-agent": "Mozilla/5.0 (compatible; BloodAndTearsGuildSite/1.0)" };
const MAX = 150; // pictures kept for each character; past that the most crowded dates are thinned out, never the first
const perthDay = iso => new Date(Date.parse(iso) + 8 * 36e5).toISOString().slice(0, 10);
const daysBetween = (a, b) => Math.abs(Date.parse(b) - Date.parse(a)) / 864e5;
// What shows in the picture: rings, necklaces and trinkets don't.
const worn = gear => crypto.createHash("sha1").update(JSON.stringify(Object.keys(gear || {}).filter(k => !/^(Neck|Finger|Trinket)/.test(k)).sort()
  .map(k => [k, String((gear[k] || {}).id || "")]))).digest("hex").slice(0, 8);
const levelOn = (lvlog, iso) => Math.max(0, ...Object.entries(lvlog || {}).filter(([, at]) => String(at) <= iso).map(([l]) => +l)) || null;
async function shrink(buf) {
  const sharp = require("sharp"); sharp.cache(false); sharp.concurrency(1);
  return sharp(buf).resize({ width: 1600, withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
}
// Do two pictures show the same look? Blizzard redraws people who haven't changed, and glows flicker, so a few pixels
// may differ: under 0.4% of the character. (Real changes in December started at about 0.5%.)
async function alike(a, b) {
  const sharp = require("sharp"), raw = x => sharp(x).resize(200, 150, { fit: "fill" }).ensureAlpha().flatten({ background: "#808080" }).raw().toBuffer();
  const [p, q] = await Promise.all([raw(a), raw(b)]); let seen = 0, off = 0;
  for (let i = 0; i < p.length; i += 3) {
    if (p[i] === 128 && p[i + 1] === 128 && q[i] === 128 && q[i + 1] === 128) continue;
    seen++; if (Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2]) > 90) off++;
  }
  return !seen || off / seen < .004;
}
async function getPic(url) {
  const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(15000) });
  if (!r.ok || !/^image\//.test(r.headers.get("content-type") || "")) return null;
  const buf = Buffer.from(await r.arrayBuffer());
  return buf.length > 2000 && buf.length < 4e6 ? { buf, at: r.headers.get("last-modified") } : null;
}

// ---- Looks from before this existed ----
// Early in December Blizzard moved everyone's picture to a new address with the realm in it, and the old addresses still
// hold whatever people wore on their last day before that. For two characters the old one shows somebody else.
const NOT_THEIRS = ["dT50U4mn0MxsPLbFTdr4", "h979Z76L9cL3MqMOhtgm"];
const MOVED = Date.parse("2026-12-04T00:00:00Z");
// Small copies made for test versions of the site in December. Those pages switch off 30 days after they were made.
const TESTS = ["char-pass-4yk6n048", "raid-polish-ush17sd5", "fresh-look-t0wau71c", "jamhoof-eo4x46ga"];
const testLists = new Map();
const testList = t => { if (!testLists.has(t)) testLists.set(t, fetch(`https://bloodandtears--${t}.web.app/thumbs/index.json`, { headers: UA, signal: AbortSignal.timeout(10000) })
  .then(r => r.ok ? r.json() : {}).catch(() => ({}))); return testLists.get(t); };
async function earlier(id, data, render) {
  const out = [], add = (buf, at) => { const d = perthDay(at); if (!out.some(x => x.d === d)) out.push({ d, at, buf, lv: levelOn(data.lvlog, at) }); };
  const old = String(render).replace(/\/character\/\d+\/(\d+)\/(\d+-)/, "/character/$1/$2");
  if (old !== render && !NOT_THEIRS.includes(id)) {
    const p = await getPic(old).catch(() => null), made = p && Date.parse(p.at || "");
    if (made && made < MOVED) add(p.buf, new Date(made).toISOString());
  }
  for (const t of TESTS) {
    const x = (await testList(t))["members/" + id];
    // Only pictures from an address with the realm in it are sure to be theirs.
    if (!x || !/\/character\/\d+\/\d+\/\d+-/.test(x.r || "") || !Date.parse(x.u || "") || !/^[\w-]+\.webp$/.test(x.f || "")) continue;
    const p = await getPic(`https://bloodandtears--${t}.web.app/thumbs/${x.f}`).catch(() => null);
    if (p) add(p.buf, new Date(x.u).toISOString());
  }
  // Where nothing changed from one to the next, the earlier date stands for both.
  out.sort((a, b) => a.d < b.d ? -1 : 1);
  const kept = [];
  for (const x of out) if (!kept.length || !await alike(kept[kept.length - 1].buf, x.buf)) kept.push(x);
  return kept;
}

// Which one to let go when there are too many: the one closest to its neighbours, never the first or the newest.
function crowded(list) {
  let best = 1, gap = Infinity;
  for (let i = 1; i < list.length - 1; i++) { const g = daysBetween(list[i - 1].d, list[i + 1].d); if (g < gap) { gap = g; best = i; } }
  return best;
}
// Called by the hourly check with what the armory just said. Gives back when the picture it looked at was made, to be
// remembered (armory.look), so nothing is fetched or read again until Blizzard makes a new one.
async function saveLook(db, id, { render, seen, gear, level, data }) {
  if (!render || /\/shadow\//.test(render)) return seen;
  const head = await fetch(render, { method: "HEAD", headers: UA, signal: AbortSignal.timeout(8000) });
  const made = Date.parse(head.headers.get("last-modified") || "");
  if (!head.ok || !made) return seen;
  const at = new Date(made).toISOString();
  if (at === seen) return seen;
  const ref = db.doc(`looks/${id}`), snap = await ref.get(), picRef = d => db.doc(`lookPics/${id}_${d}`);
  let list = snap.exists ? [...(snap.data().list || [])] : [];
  const batch = db.batch(), d = perthDay(at), w = worn(gear);
  let now = null;
  if (!snap.exists) {
    const before = (await earlier(id, data || {}, render)).filter(e => e.d < d);
    for (const e of before) { batch.set(picRef(e.d), { img: await shrink(e.buf), at: e.at }); list.push({ d: e.d, lv: e.lv, w: "" }); }
    // Still in the same clothes as in their latest older picture? Then that one already shows today's look.
    now = await getPic(render); if (!now) return seen;
    if (before.length && await alike(before[before.length - 1].buf, now.buf)) list[list.length - 1].w = w;
  }
  list.sort((a, b) => a.d < b.d ? -1 : 1);
  const last = list[list.length - 1], ten = l => Math.floor((+l || 0) / 10);
  const fresh = !last || last.w !== w || ten(level) > ten(last.lv);
  // The same outfit: only worth another copy if the last was a day or so ago, when the armory's gear can be ahead of its picture.
  if (fresh || daysBetween(last.d, d) <= 1) {
    const p = now || await getPic(render); if (!p) return seen;
    const day = fresh ? d : last.d;
    batch.set(picRef(day), { img: await shrink(p.buf), at });
    list = [...list.filter(x => x.d !== day), { d: day, lv: level, w }].sort((a, b) => a.d < b.d ? -1 : 1);
  }
  while (list.length > MAX) { const [x] = list.splice(crowded(list), 1); batch.delete(picRef(x.d)); }
  batch.set(ref, { list });
  await batch.commit();
  return at;
}
async function forgetLooks(db, id) {
  const ref = db.doc(`looks/${id}`), list = ((await ref.get()).data() || {}).list || [], batch = db.batch();
  for (const x of list) batch.delete(db.doc(`lookPics/${id}_${x.d}`));
  batch.delete(ref); await batch.commit();
}
module.exports = { saveLook, forgetLooks, worn, crowded };
