// Small copies of every character's armory picture, for phones on mobile data.
// Blizzard only serves WoW Forever renders at full size (1600x1200 PNG, about 470 KB). This makes an 800-wide WebP of
// each (about 10 times smaller) into public/thumbs/, plus public/thumbs/index.json saying which armory picture and
// armory update each copy was made from, and which head-and-shoulders picture (p) goes in their Roster row and which part of the small copy that is (c, so their picture can glide to their page). The site only uses a copy while it still matches the character's armory;
// if they've changed gear since, it shows the full picture until the next deploy.
// Run by "Deploy the site" and "Preview the site" with the deploy key in GOOGLE_APPLICATION_CREDENTIALS
// (needs the Cloud Datastore Viewer role to read the character list). If anything fails, the site deploys without it.
import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import sharp from "sharp";
import { facePic } from "./face.mjs";
import { lineUp } from "./lineup.mjs";
import { nextRaids } from "./raids.mjs";
import { mkdir, writeFile } from "node:fs/promises";

const OUT = process.argv[2] || "../../public/thumbs";
const pic = u => typeof u === "string" && /^https:\/\/render\.worldofwarcraft\.com\/[\w\/.-]+$/.test(u) && !/\/shadow\//.test(u) ? u : "";
// What's behind them on their page (b), so a first visit can show it straight away: the banner they picked, or their class hall.
const CLASSES = ["warrior", "paladin", "hunter", "rogue", "priest", "shaman", "mage", "warlock", "druid"];
const backdrop = m => { const c = String(m.cls || "").toLowerCase(); return /^[a-z-]+$/.test(m.banner || "") ? "dungeons/" + m.banner : CLASSES.includes(c) ? "halls/class-" + c : undefined; };
initializeApp({ projectId: "loot-goblins-roster" });
const db = getFirestore();
await mkdir(OUT, { recursive: true });
// The next raids, for the picture at the top of Raids. Without them it loads a moment later, with the guild.
try { console.log("Raids coming up:", await nextRaids(db, `${OUT}/../index.html`)); } catch (e) { console.warn("no raids coming up", e.message); }
// Who's in the guild now, by the armory's list (the site goes by the same one). Without it, everyone counts.
const plain = s => String(s || "").trim().toLowerCase().replace(/\s+/g, " "), listed = ((await db.doc("guild/roster").get()).data() || {}).members;
const inGuild = Array.isArray(listed) ? new Set(listed.map(x => plain(x.name))) : null;
const isIn = m => !inGuild || inGuild.has(plain(m.first ? `${m.first} ${m.last || ""}` : m.char));
const jobs = [];
for (const coll of ["members", "alts"]) {
  const snap = await db.collection(coll).get();
  for (const d of snap.docs) { const m = d.data(), a = m.armory || {}, r = pic(a.render); if (r && a.updated) jobs.push({ coll, id: d.id, r, u: a.updated, race: m.race, gender: a.gender || m.gender, b: backdrop(m), top: coll === "members" && +m.level >= 60 && isIn(m) }); }
}
const index = {}, sixties = [];
async function middle(pic) { const { data, info } = await sharp(pic).extractChannel(3).raw().toBuffer({ resolveWithObject: true }); let n = 0, s = 0;
  for (let i = 0; i < data.length; i++) if (data[i] > 110) { n++; s += i % info.width; } return n ? Math.round(s / n / info.width * 100) : 50; }
let ok = 0, bytesIn = 0, bytesOut = 0;
async function one(j) {
  try {
    const res = await fetch(j.r, { headers: { "user-agent": "Mozilla/5.0 (compatible; BloodAndTearsGuildSite/1.0)" } });
    if (!res.ok) return;
    const buf = Buffer.from(await res.arrayBuffer());
    const small = await sharp(buf).resize({ width: 800 }).webp({ quality: 78, alphaQuality: 90 }).toBuffer();
    const f = `${j.coll}-${j.id}.webp`;
    await writeFile(`${OUT}/${f}`, small);
    let p, c; // without one, the Roster shows their square portrait
    try { const face = await facePic(buf, small, j.race, j.gender); if (face) { p = `${j.coll}-${j.id}-face.webp`; await writeFile(`${OUT}/${p}`, face.pic); c = face.crop; } }
    catch (e) { console.warn("no face picture", j.coll, j.id, e.message); }
    let g, cx; // their figure cut out close, for their card in Raid Nights, and where their middle is across it (percent)
    if (j.coll === "members") try {
      const cut = await sharp(buf).ensureAlpha().trim({ background: { r: 0, g: 0, b: 0, alpha: 0 }, threshold: 40 }).resize({ width: 560, height: 520, fit: "inside" }).webp({ quality: 86 }).toBuffer({ resolveWithObject: true });
      g = `${j.coll}-${j.id}-card.webp`; cx = await middle(cut.data); await writeFile(`${OUT}/${g}`, cut.data);
    } catch (e) { g = undefined; console.warn("no card picture", j.coll, j.id, e.message); }
    index[`${j.coll}/${j.id}`] = { f, r: j.r, u: j.u, p, c, b: j.b, g, cx };
    if (j.top) sixties.push({ id: j.id, u: String(j.u), small });
    ok++; bytesIn += buf.length; bytesOut += small.length;
  } catch (e) { console.warn("skipped", j.coll, j.id, e.message); }
}
const queue = [...jobs];
await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) await one(queue.shift()); }));
await writeFile(`${OUT}/index.json`, JSON.stringify(index));
// The Roster's opening picture. If it can't be made, the copy in the repo stays.
try {
  const made = await lineUp(sixties.sort((a, b) => b.u.localeCompare(a.u) || a.id.localeCompare(b.id)).map(x => x.small), `${OUT}/../art`);
  console.log(made ? `Line-up: ${sixties.length} level 60s, ${JSON.stringify(made)}` : "Line-up: too few level 60s, keeping the last one");
} catch (e) { console.warn("no line-up", e.message); }
console.log(`Thumbnails: ${ok} of ${jobs.length}, ${(bytesIn / 1e6).toFixed(1)} MB down to ${(bytesOut / 1e6).toFixed(1)} MB`);
