// Makes the stand-in pictures (public/art/stand) for characters the armory hasn't drawn yet, mostly anyone under level 10.
// Blizzard has a plain black outline for each race and gender. This lights it from above in the site's gold, so it reads on
// a dark page, and cuts the same head-and-shoulders picture the Roster rows use. Only needs running again for a new race.
//   cd tools/thumbs && npm ci && cd ../.. && node tools/stand-in/make.mjs
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import { facePic } from "../thumbs/face.mjs";
const sharp = createRequire(new URL("../thumbs/make.mjs", import.meta.url))("sharp");

const OUT = new URL("../../public/art/stand/", import.meta.url), W = 1600, H = 1200;
mkdirSync(OUT, { recursive: true });
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
for (const race of ["orc", "troll", "tauren", "undead", "skyborne"]) for (const g of ["male", "female"]) {
  const r = await fetch(`https://render.worldofwarcraft.com/shadow/profile-raw/${race}-${g}.png`);
  if (!r.ok) throw new Error(`${race}-${g}: ${r.status}`);
  const src = Buffer.from(await r.arrayBuffer());
  const a = await sharp(src).resize(W, H).ensureAlpha().extractChannel(3).raw().toBuffer();
  const soft = async s => sharp(a, { raw: { width: W, height: H, channels: 1 } }).blur(s).extractChannel(0).raw().toBuffer();
  const near = await soft(5), wide = await soft(26), px = Buffer.alloc(W * H * 4);
  let top = H, foot = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (a[y * W + x] > 120) { if (y < top) top = y; foot = y; }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; if (!a[i]) continue;
    // Light falls from above, a little to the left: strongest where the outline ends just up there.
    const up = Math.max(0, y - 7) * W + Math.max(0, x - 4), far = Math.max(0, y - 26) * W + Math.max(0, x - 14), d = (y - top) / (foot - top);
    const rim = Math.min(1, Math.max(0, 1 - near[up] / 255) * 1.5) * (1 - d * .6), glow = Math.max(0, 1 - wide[far] / 255) * (1 - d * .6);
    let c = mix([58, 43, 40], [20, 14, 14], Math.min(1, d * 1.15));
    c = mix(c, [150, 108, 72], glow * .6); c = mix(c, [240, 204, 140], rim * .8);
    px.set([...c.map(Math.round), a[i]], i * 4);
  }
  const full = await sharp(px, { raw: { width: W, height: H, channels: 4 } }).png().toBuffer(), small = await sharp(full).resize(800, 600).png().toBuffer();
  const face = await facePic(full, small, race, g); if (!face) throw new Error("no face for " + race + "-" + g);
  writeFileSync(new URL(`${race}-${g}.webp`, OUT), await sharp(small).webp({ quality: 80, alphaQuality: 90 }).toBuffer());
  writeFileSync(new URL(`${race}-${g}-face.webp`, OUT), face.pic);
}
