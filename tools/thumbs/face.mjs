// Cuts a small head-and-shoulders picture out of an armory picture, for the Roster rows.
// Everyone of one race and gender stands in the same pose, so faces.json holds where the face is for each one, measured
// by hand in an 800x600 picture: x, y, the size of the head, and the outline of the body. The outline is there because
// Blizzard sometimes draws a character as another race: if a different outline fits clearly better, that one is used.
import sharp from "sharp";
import { readFileSync } from "node:fs";

const FACES = JSON.parse(readFileSync(new URL("./faces.json", import.meta.url), "utf8"));
const GW = 40, GH = 47;                                                       // the outline's grid
const BOX = { left: 200, top: 90, width: 400, height: 470 };                  // the part of the picture it covers

const outline = async small => (await sharp(await sharp(small).ensureAlpha().extractChannel(3).extract(BOX).png().toBuffer())
  .resize(GW, GH, { fit: "fill" }).extractChannel(0).raw().toBuffer()).map(v => (v > 110 ? 1 : 0));
const pack = o => { let s = ""; for (let i = 0; i < o.length; i += 4) s += (o[i] * 8 + (o[i + 1] || 0) * 4 + (o[i + 2] || 0) * 2 + (o[i + 3] || 0)).toString(16); return s; };
const unpack = s => [...s].flatMap(c => { const n = parseInt(c, 16); return [n >> 3 & 1, n >> 2 & 1, n >> 1 & 1, n & 1]; });
const alike = (a, b) => { let both = 0, any = 0; for (let i = 0; i < a.length; i++) { both += a[i] & b[i]; any += a[i] | b[i]; } return any ? both / any : 0; };
export { outline, pack };

const key = (race, gender) => {
  const r = String(race || "").toLowerCase().replace(/[^a-z]/g, "").replace(/^windshaper/, "");
  return r + (String(gender || "male").toLowerCase() === "female" ? "-f" : "-m");
};

// The face for this picture, or null if nothing fits (the site then shows their square portrait).
export async function findFace(small, race, gender) {
  const o = await outline(small), own = key(race, gender);
  const scored = FACES.map(f => ({ f, s: alike(o, unpack(f.outline)) })).sort((a, b) => b.s - a.s);
  const mine = scored.find(x => x.f.id === own), best = scored[0];
  const pick = mine && best.s < mine.s + 0.12 ? mine : best;
  return pick && pick.s >= 0.35 ? pick.f : null;
}

// Returns { pic, crop }: a 320x240 WebP with the face in the middle, and which part of the 800-wide picture it is (left, top, width), or null. "full" is the armory's own picture, "small" the 800-wide copy.
export async function facePic(full, small, race, gender) {
  const f = await findFace(small, race, gender);
  if (!f) return null;
  // The top of their hat, hair or horns, straight above the face.
  const px = await sharp(small).ensureAlpha().extractChannel(3).raw().toBuffer(), r = Math.round(f.head * 0.55);
  let top = f.y;
  for (let y = Math.max(0, f.y - f.head * 2); y < f.y; y++) {
    let n = 0; for (let x = f.x - r; x <= f.x + r; x++) if (px[Math.round(y) * 800 + x] > 120) n++;
    if (n >= 4) { top = y; break; }
  }
  // Smaller heads are zoomed in more, but not all the way, so a Tauren still looks bigger than a Troll. A tall hat moves
  // the face down first, then zooms out a little.
  const over = f.y - top;
  let h = 132 * Math.pow(f.head / 55, 0.7);
  h = Math.min(h * 1.35, Math.max(h, over / 0.53));
  const down = Math.min(0.58, Math.max(0.42, over / h + 0.05)), w = h * 4 / 3;
  const { width } = await sharp(full).metadata(), k = width / 800;
  const box = { left: Math.round((f.x - w / 2) * k), top: Math.max(0, Math.round((f.y - h * down) * k)), width: Math.round(w * k), height: Math.round(h * k) };
  const pic = await sharp(full).ensureAlpha().extract(box).resize(320, 240, { fit: "fill" }).webp({ quality: 80, alphaQuality: 90 }).toBuffer();
  return { pic, crop: [box.left, box.top, box.width].map(n => Math.round(n / k * 10) / 10) };
}
