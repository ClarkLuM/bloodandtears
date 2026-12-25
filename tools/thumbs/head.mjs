// Where the head is in an armory picture, as [across, down] from 0 to 1. The Roster uses it to line everyone's face up
// in their row, since a Tauren's head sits much higher in the picture than a Troll's. Null if there's no clear head.
import sharp from "sharp";

export async function headAt(input) {
  const W = 80, H = 60;
  const px = await sharp(input).ensureAlpha().resize(W, H, { fit: "fill" }).extractChannel(3).raw().toBuffer();
  // The first line from the top with something solid near the middle (weapons and wings held out to the side don't count).
  for (let y = 0; y < H; y++) {
    let n = 0, sum = 0;
    for (let x = 28; x < 52; x++) if (px[y * W + x] > 120) { n++; sum += x; }
    if (n >= 4) return [+(sum / n / W).toFixed(3), +(y / H).toFixed(3)];
  }
  return null;
}
