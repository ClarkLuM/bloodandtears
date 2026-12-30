// The raids coming up, written into the page itself (window.btNext in index.html), so the Raids page can load the next
// raid's picture straight away. Just when each starts and which raid it is. If a raid is posted or moved after the
// deploy, the page finds out a moment later the usual way.
import { readFile, writeFile } from "node:fs/promises";

// The same guesses as rhPick and rhGuess on the page: an officer's pick first, then the title. Anything else gets no early picture.
const NAMES = [["Onyxia's Lair", /\bony|onyxia/i], ["Barrow Deeps", /barrow|\bbd\b/i], ["Hyjal Summit", /hyjal|\bhs\b/i]];
export const raidOf = (e, art) => {
  const title = String(e.title || ""), key = title.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 60);
  const pick = (art.ids || {})[e.id] || (art.titles || {})[key];
  return pick ? (NAMES.find(([n]) => n === pick) || [""])[0] : (NAMES.find(([, re]) => re.test(title)) || [""])[0];
};
export const upcoming = (events, art, now = Date.now()) => (events || []).filter(e => e && e.start * 1000 > now - 3 * 36e5)
  .sort((a, b) => a.start - b.start).slice(0, 12).map(e => [Number(e.start), raidOf(e, art || {})]);
export async function nextRaids(db, page) {
  const [events, art] = await Promise.all(["raidhelper", "rhArt"].map(async d => (await db.doc("guild/" + d).get()).data() || {}));
  const list = upcoming(events.events, art), html = await readFile(page, "utf8"), spot = "window.btNext=[];";
  if (!html.includes(spot)) throw new Error("no place for it in the page");
  await writeFile(page, html.replace(spot, () => "window.btNext=" + JSON.stringify(list).replace(/</g, "\\u003c") + ";"));
  return list.length;
}
