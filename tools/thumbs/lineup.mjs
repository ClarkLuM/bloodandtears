// The Roster's opening picture (Clark's pick, 26 Dec 2026): the guild's level 60s lined up in front of the burning Horde
// battlefield. Made fresh at each deploy from the character pictures, so new 60s and new gear join in. If it can't be made,
// the site uses the copy kept in the repo (public/art/lineup.webp and lineup-sm.webp).
// The background is part of the picture, so the page has a single file to load: keep it light, it's the first thing
// a phone draws (aim for 90 KB on computers and 35 KB on phones). Beside each picture goes a small see-through one of the
// same size with the people cut out of it (lineup-gap.webp, lineup-sm-gap.webp). The page uses it to keep the drifting
// embers behind everyone.
import sharp from "sharp";
import { writeFile } from "node:fs/promises";

const MOST = 24, FEWEST = 5; // more than this and nobody's face is readable; fewer looks empty
const BACK = new URL("../../public/art/halls/race-orc.webp", import.meta.url).pathname;

// Where someone is in their picture (in 1600-wide units), the middle and width of their shoulders, and spots over their
// face. The same measuring as guildPhotoFig() on the page, which explains the numbers.
async function figure(buf) {
  const w = 400, H = 300, U = 4, d = await sharp(buf).ensureAlpha().resize(w, H, { fit: "fill" }).extractChannel(3).raw().toBuffer();
  const col = new Array(w).fill(0); let x0 = w, x1 = -1, y0 = H, y1 = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < w; x++) { const a = d[y * w + x]; if (a > 60) { col[x] += a; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }
  if (x1 < 0) return null;
  const pk = Math.max(...col), on = col.flatMap((v, i) => (v > pk * .45 ? [i] : [])), a = on[0], b = on[on.length - 1];
  const f = { buf, x: x0 * U, y: y0 * U, w: (x1 - x0 + 1) * U, h: (y1 - y0 + 1) * U, c: ((a + b) / 2 - x0) * U, s: Math.max(60, (b - a) * U) };
  f.at = (X, Y) => { const i = Math.round(X / U) + x0, j = Math.round(Y / U) + y0; return X >= 0 && Y >= 0 && i <= x1 && j <= y1 && d[j * w + i] > 90; };
  let fx = f.c, fy = 20, fb = 115, hw = 50;
  if (f.h > 690 && f.s > 350) { fx = f.c - 36; fy = 125; fb = 265; hw = 62; }
  else if (f.h > 740) { fy = 75; fb = 235; hw = 56; }
  else if (f.h > 640 && f.s > 290) { fx = f.c - 8; fy = 40; fb = 175; hw = 56; }
  else if (f.s > 350) { fy = 60; fb = 170; hw = 52; }
  else { let n = 0, t = 0; for (let j = y0 + 4; j < y0 + 18; j++) for (let i = x0; i <= x1; i++) if (d[j * w + i] > 90) { n++; t += i - x0; } if (n) fx = t / n * U; }
  f.face = []; for (let i = 0; i < 7; i++) for (let j = 0; j < 9; j++) f.face.push([fx - hw + hw * 2 * i / 6, fy + (fb - fy) * j / 8]);
  return f;
}

// Rows of people on a sheet pw wide, shuffled until the faces show. The same people always give the same picture.
const S = .86, UP = 190, FOOT = 1000;
function arrange(plan, pw) {
  const rows = plan.map(l => l.map((f, j) => ({ f, dx: 0, z: -Math.abs(j - (l.length - 1) / 2) }))), R = rows.length;
  let sd = 11; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, ri = n => Math.floor(rnd() * n);
  const place = () => rows.map((l, r) => {
    const n = l.length, ks = S * (1 - .035 * r), mid = (n - 1) / 2, pos = [0];
    for (let j = 1; j < n; j++) pos.push(pos[j - 1] + (l[j - 1].f.s + l[j].f.s) / 2 + 60);
    const k = pos[n - 1] ? Math.min((pw - 300) / pos[n - 1], ks * .86) : 0;
    return l.map((e, j) => ({ f: e.f, z: e.z, r, ks, x: pw / 2 + (pos[j] - pos[n - 1] / 2) * k - e.f.c * ks + e.dx, y: FOOT - UP * r - e.f.h * ks + (mid ? ((j - mid) / mid) ** 2 * (r ? 26 : -13) : 0) })).sort((a, b) => a.z - b.z);
  }).reverse().flat();
  const cost = () => {
    const p = place(); let t = 0;
    p.forEach((A, a) => {
      let hid = 0;
      for (const [fx, fy] of A.f.face) {
        const X = A.x + fx * A.ks, Y = A.y + fy * A.ks;
        if (X < 12 || X > pw - 12 || p.slice(a + 1).some(B => B.f.at((X - B.x) / B.ks, (Y - B.y) / B.ks))) hid++;
      }
      hid /= A.f.face.length; t += hid * hid * 10 + hid;
    });
    for (const l of rows) for (const e of l) t += Math.abs(e.dx) / 2500;
    return t;
  };
  let best = cost();
  for (let it = 0; it < 4000 && best > .05; it++) {
    const r = ri(R), l = rows[r], j = ri(l.length), kind = ri(5); let undo;
    const swap = (q, k) => { const a = l[j].f, b = q[k].f; l[j].f = b; q[k].f = a; undo = () => { q[k].f = b; l[j].f = a; }; };
    if (kind === 0) swap(l, ri(l.length));
    else if (kind === 1 && R > 1) { const q = rows[r ? r - 1 : 1], k = ri(q.length); if (Math.abs(l[j].f.h - q[k].f.h) > 70) continue; swap(q, k); }
    else if (kind === 2) { const z = l[j].z; l[j].z = rnd() * 12 - 10; undo = () => { l[j].z = z; }; }
    else { const d = l[j].dx; l[j].dx = Math.max(-55, Math.min(55, d + rnd() * 60 - 30)); undo = () => { l[j].dx = d; }; }
    const c = cost(); if (c <= best) best = c; else undo();
  }
  return place();
}

// One person cut out, brightened (the armory's pictures are dark), with the fire's light on their right and a soft shadow.
async function cut(p, k) {
  const m = await sharp(p.f.buf).metadata(), u = m.width / 1600, w = Math.max(1, Math.round(p.f.w * p.ks * k)), h = Math.max(1, Math.round(p.f.h * p.ks * k));
  const left = Math.round(p.f.x * u), top = Math.round(p.f.y * u);
  const { data } = await sharp(p.f.buf).ensureAlpha().extract({ left, top, width: Math.min(m.width - left, Math.round(p.f.w * u)), height: Math.min(m.height - top, Math.round(p.f.h * u)) })
    .resize(w, h, { fit: "fill" }).raw().toBuffer({ resolveWithObject: true });
  const lift = p.r ? 1.3 : 1.5, back = p.r ? .28 : 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, warm = Math.max(0, x / w - .7) / .3 * .35;
    [[255, 60], [140, 14], [50, 6]].forEach(([fire, dusk], c) => { let v = Math.min(255, data[i + c] * lift); v += (fire - v) * warm; data[i + c] = v + (dusk - v) * back; });
  }
  const pad = 24, edge = await sharp(data, { raw: { width: w, height: h, channels: 4 } }).extractChannel(3).linear(.6, 0)
    .extend({ top: pad, bottom: pad, left: pad, right: pad, background: "#000" }).extractChannel(0).blur(5).png({ compressionLevel: 1 }).toBuffer();
  const a = await sharp(await sharp(edge).blur(5).png({ compressionLevel: 1 }).toBuffer()).blur(5).extractChannel(0).raw().toBuffer(); // one big blur stops short and leaves a rim
  const shade = Buffer.alloc(a.length * 4); for (let i = 0; i < a.length; i++) shade[i * 4 + 3] = a[i];
  return { w: w + pad * 2, h: h + pad * 2, pad, layers: [{ raw: { width: w + pad * 2, height: h + pad * 2, channels: 4 }, data: shade }, { raw: { width: w, height: h, channels: 4 }, data, inset: pad }] };
}

// Everything except the people: solid where the battlefield shows, see-through where someone stands.
async function gap(people, W, H) {
  const all = await sharp({ create: { width: W, height: H, channels: 4, background: "#0000" } }).composite(people).png().toBuffer();
  const a = await sharp(all).extractChannel(3).raw().toBuffer(), px = Buffer.alloc(W * H * 4);
  for (let i = 0; i < a.length; i++) px[i * 4 + 3] = 255 - Math.min(255, Math.round(a[i] / 16) * 32); // few steps keep the file small
  return sharp(px, { raw: { width: W, height: H, channels: 4 } }).webp({ quality: 1, alphaQuality: 100, effort: 6 }).toBuffer();
}

// A layer cut to the part that's on the sheet (sharp won't take one that hangs over the edge).
async function clip(data, raw, x, y, W, H) {
  const l = Math.max(0, -x), t = Math.max(0, -y), w = Math.min(raw.width - l, W - Math.max(0, x)), h = Math.min(raw.height - t, H - Math.max(0, y));
  if (w < 1 || h < 1) return null;
  return { input: await sharp(data, { raw }).extract({ left: l, top: t, width: w, height: h }).png({ compressionLevel: 1 }).toBuffer(), left: Math.max(0, x), top: Math.max(0, y) };
}

const SHAPES = [
  // The group stands on the right, clear of the guild's name. bg: [width, left, top] of the battlefield behind them.
  { file: "lineup.webp", W: 1440, H: 500, sheet: 1900, box: [390, 60, 1070, 440], bg: [1560, 120, 340], quality: 76 },
  // Phones: across the whole width, with room for the name above. The numbers sit over their legs.
  { file: "lineup-sm.webp", W: 720, H: 560, sheet: 1420, box: [-14, 170, 748, 390], bg: [1240, 480, 230], quality: 50 },
];

// pics: the characters' pictures (WebP or PNG, 4:3), most recently seen first. Returns the sizes made, or null if there are too few.
export async function lineUp(pics, out) {
  const figs = (await Promise.all(pics.slice(0, MOST).map(figure))).filter(Boolean).sort((a, b) => a.h - b.h);
  if (figs.length < FEWEST) return null;
  const R = figs.length < 8 ? 1 : figs.length < 17 ? 2 : 3, sizes = {}, files = []; let i = 0;
  // Shortest in front, and the tallest in the middle of each row.
  const plan = Array.from({ length: R }, (_, r) => { const l = [], n = Math.ceil((figs.length - i) / (R - r)); figs.slice(i, i += n).reverse().forEach((f, k) => (k % 2 ? l.push(f) : l.unshift(f))); return l; });
  for (const { file, W, H, sheet, box: [bx, by, bw, bh], bg, quality } of SHAPES) {
    const pw = sheet * Math.max(1, plan[0].length / 7), ps = arrange(plan, pw), top = Math.min(...ps.map(p => p.y));
    const k = Math.min(bw / pw, bh / (UP * (R - 1) + 480)), ox = bx + (bw - pw * k) / 2, layers = [], people = [];
    for (const p of ps) {
      const c = await cut(p, k), x = Math.round(ox + p.x * k) - c.pad, y = Math.round(by + (p.y - top) * k) - c.pad;
      for (const l of c.layers) { const g = await clip(l.data, l.raw, x + (l.inset || 0), y + (l.inset || 0), W, H); if (g) { layers.push(g); if (l.inset) people.push(g); } }
    }
    const back = await sharp(BACK).resize({ width: bg[0] }).extract({ left: bg[1], top: bg[2], width: Math.min(W, bg[0] - bg[1]), height: H }).png().toBuffer();
    const pic = await sharp(await sharp(back).resize(W, H, { fit: "cover" }).composite(layers).png().toBuffer()).webp({ quality, effort: 6, smartSubsample: false }).toBuffer();
    files.push([file, pic], [file.replace(".webp", "-gap.webp"), await gap(people, W, H)]);
  }
  // Saved together at the end, so a picture never ends up with someone else's outline.
  for (const [file, b] of files) { await writeFile(`${out}/${file}`, b); sizes[file] = b.length; }
  return sizes;
}
