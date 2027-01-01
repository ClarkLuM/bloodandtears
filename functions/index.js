// Posts guild activity to Discord through a channel webhook.
// Each channel has its own webhook, stored as a Firebase secret (never in the site's files):
//   DISCORD_WEBHOOK         #guild-feed  (new guildies, big moments, and the daily "Today in Blood and Tears")
//   DISCORD_WEBHOOK_LFG     #lfg
//   DISCORD_WEBHOOK_EVENTS  #events
// Forum channels get one post per group or event; plain text channels get normal messages.
const { onDocumentCreated, onDocumentUpdated } = require("firebase-functions/v2/firestore");
const { defineSecret } = require("firebase-functions/params");
const { setGlobalOptions } = require("firebase-functions/v2");
const { onSchedule } = require("firebase-functions/v2/scheduler");
const logger = require("firebase-functions/logger");

// Must match your Firestore database location (Firestore Database page in the Firebase console).
const REGION = "australia-southeast1";
const SITE = "https://bloodandtears.web.app";

setGlobalOptions({ region: REGION, maxInstances: 2 });
// Discord posts and the daily digest are switched off for now (the code is kept). The old slash commands were removed (Nov 2026).
// Set this to true, set the Discord secrets (see README), and deploy to turn them back on.
// The site's "On Discord" box doesn't use any of this, so it keeps working either way.
const DISCORD_ON = false;
// While it's off the Discord secrets aren't even declared, so deploys never ask for them.
const dcSecret = name => DISCORD_ON ? defineSecret(name) : { value: () => "" };
const WEBHOOK = dcSecret("DISCORD_WEBHOOK");
const HOOKS = { feed: WEBHOOK, lfg: dcSecret("DISCORD_WEBHOOK_LFG"), events: dcSecret("DISCORD_WEBHOOK_EVENTS") };
const ALL_SECRETS = DISCORD_ON ? Object.values(HOOKS) : [];
const GOLD = 0xb8282a; // guild red (name kept so the posts code doesn't change)

const KIND = { dungeon: "Dungeon", bg: "Battleground", prof: "Profession", level: "Level", item: "Item", other: "Goal" };
// Stop names and goals from turning into Discord formatting or pings.
const clean = s => String(s || "").replace(/([\\*_~`|>#\[\]()])/g, "\\$1").replace(/@/g, "@\u200b").slice(0, 200);
const nameOf = m => clean(m ? ((m.first ? `${m.first} ${m.last || ""}`.trim() : m.char) || "Someone") : "Someone");
const itemText = (name, url) => /^https:\/\/([a-z]+\.)?wowhead\.com\//i.test(url || "") ? `[${clean(name)}](${url})` : clean(name);

// Posts an embed to a channel. thread: a forum post title (new post), or {id} to reply inside an existing post.
// Returns the Discord message, so a forum post's id can be saved for later replies.
async function post(embed, channel = "feed", thread) {
  if (!DISCORD_ON) return null;
  let url = "";
  try { url = HOOKS[channel].value(); } catch (e) {}
  if (!url) { try { url = WEBHOOK.value(); } catch (e) {} }
  // Tidy up a pasted link: stray spaces, quotes or a line break would make it unusable.
  url = String(url || "").trim().replace(/^["'<]+|["'>]+$/g, "").trim();
  if (!url) { logger.warn(`No webhook set for ${channel}`); return null; }
  if (!/^https:\/\/(\w+\.)?discord(app)?\.com\/api\/webhooks\/\d+\/[\w-]+/.test(url)) {
    logger.error(`The ${channel} webhook isn't a Discord webhook link. It starts with "${url.slice(0, 24)}". Set it again with firebase functions:secrets:set.`);
    return null;
  }
  logger.info(`Posting to ${channel}`, { usingFallback: (() => { try { return !HOOKS[channel].value(); } catch (e) { return true; } })() });
  const send = async useThread => {
    const u = new URL(url); u.searchParams.set("wait", "true");
    if (useThread && thread && thread.id) u.searchParams.set("thread_id", thread.id);
    const body = { username: "Blood and Tears", allowed_mentions: { parse: [] }, embeds: [{ color: GOLD, ...embed }] };
    if (useThread && typeof thread === "string") body.thread_name = thread.slice(0, 100);
    return fetch(u, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  };
  let res = await send(true);
  // A plain text channel rejects forum titles, and a deleted forum post rejects replies: send it as a normal message instead.
  if (!res.ok && thread && res.status === 400) res = await send(false);
  if (!res.ok) { logger.error(`Discord said ${res.status} for ${channel}`, await res.text()); return null; }
  const msg = await res.json().catch(() => null);
  // Logged so it's easy to check each webhook goes where you expect: firebase functions:log
  logger.info(`Posted to ${channel}`, { channel, discordChannel: msg && msg.channel_id, webhookName: msg && msg.author && msg.author.username });
  return msg;
}
const opts = path => ({ document: path, secrets: ALL_SECRETS });
// firebase-admin is only loaded when a function actually runs, so deploys start up quickly.
let _db;
const db = () => {
  if (!_db) {
    // Firebase's own library can register a helper app first, so check for the default app by name.
    const { initializeApp, getApps } = require("firebase-admin/app");
    if (!getApps().some(a => a.name === "[DEFAULT]")) initializeApp();
    _db = require("firebase-admin/firestore").getFirestore();
  }
  return _db;
};

// Someone adds a main character.
exports.newMember = onDocumentCreated(opts("members/{id}"), async e => {
  const m = e.data && e.data.data(); if (!m) return;
  if (m.quiet) return; // the first import of the whole guild roster
  await post({ title: m.fromGuild ? `${nameOf(m)} joined the guild` : `${nameOf(m)} joined the roster`, url: `${SITE}/#char/members/${e.params.id}`,
    description: [[m.race, m.cls].filter(Boolean).join(" "), m.role, `Level ${m.level || 1}`].filter(Boolean).map(clean).join(" · ") });
});

// Two characters can't have the same name. If a rename lands on one that's already on the roster, the old name goes back.
const plainChar = m => String((m && ((m.first ? `${m.first} ${m.last || ""}` : m.char) || "")) || "").toLowerCase().replace(/\s+/g, " ").trim();
async function nameTaken(e, before, after) {
  const now = plainChar(after), was = plainChar(before);
  if (!now || !was || now === was) return false;
  const all = await db().collection("members").select("first", "last", "char").get();
  const others = new Set(all.docs.filter(x => x.id !== e.params.id).map(x => plainChar(x.data())));
  if (!others.has(now) || others.has(was)) return false;
  await e.data.after.ref.update({ first: before.first || "", last: before.last || "", char: before.char || "" });
  logger.info("Put a name back: another character already has it", { id: e.params.id });
  return true;
}

// New Looking for Group goals and level milestones, for mains and alts.
async function charChanged(e, coll) {
  const before = e.data.before.data() || {}, after = e.data.after.data() || {};
  // An officer linking a new device (or claiming their character) needs their officer powers on it too.
  if (coll === "members" && JSON.stringify(before.owners || []) !== JSON.stringify(after.owners || [])) await updateOfficers().catch(err => logger.warn("officers", err.message));
  if (coll === "members" && await nameTaken(e, before, after)) return;
  const link = `${SITE}/#char/${coll}/${e.params.id}`;
  const who = nameOf(after);
  const was = new Set((before.goals || []).filter(g => g && g.lfg && !g.done).map(g => g.id || g.t));
  for (const g of (after.goals || [])) {
    if (!g || !g.lfg || g.done || was.has(g.id || g.t)) continue;
    const what = g.kind === "item" ? itemText(g.t, g.url) : clean(g.t);
    await post({ title: `${who} wants a group`, url: `${SITE}/#lfg`,
      description: `**${KIND[g.kind] || "Goal"}:** ${what}${g.range ? ` · levels ${clean(g.range)}` : ""}` +
        (Date.parse(g.when || "") ? `\n**When:** <t:${Math.floor(Date.parse(g.when) / 1000)}:F>` : "") + (g.note ? `\n> ${clean(g.note).slice(0, 140)}` : "") +
        `\nJoin on the site or whisper ${who} in game.` },
      "lfg", `${String(g.t || "Group").slice(0, 60)}${g.range ? " (" + g.range + ")" : ""} · ${nameOf(after).replace(/\\/g, "")}`);
  }
  const a = +before.level || 0, b = +after.level || 0;
  if (a && b > a && (b === 60 || Math.floor(b / 10) > Math.floor(a / 10))) {
    // First Blood: first main in the guild to reach this milestone.
    let first = "";
    if (coll === "members") {
      const m = Math.floor(b / 10) * 10;
      const others = await db().collection("members").where("level", ">=", m).get();
      if (others.docs.every(x => x.id === e.params.id)) first = m;
    }
    if (b === 60 || first) await post({ title: b === 60 ? `${who} hit level 60!` : `${who} reached level ${b}`, url: link,
      description: [b === 60 ? "Achievement: **Max Level**" : "", first ? `Achievement: **First Blood**, first in the guild to ${first}` : ""].filter(Boolean).join("\n") || undefined });
    else await toDigest(`**${who}** reached level ${b}`);
  }
  // Artisan: a profession reaching 300.
  const CLASS_ONLY = ["Lockpicking", "Comprehension"];
  for (const [p, v] of Object.entries(after.profs || {})) {
    if (CLASS_ONLY.includes(p) || +v < 300 || +((before.profs || {})[p] || 0) >= 300) continue;
    await post({ title: `${who} maxed ${clean(p)}`, description: `Achievement: **Artisan**, ${clean(p)} reached 300.`, url: link });
  }
  // The rest comes from the armory. A character's first sync is skipped, so it doesn't post everything they already had.
  const bA = before.armory || {}, aA = after.armory || {};
  const firstSync = !bA.at && !!aA.at;
  if (firstSync) return;
  // Rare, epic or legendary items that weren't equipped before (from the armory or picked on the site).
  const seen = gearSeenOf(before);
  const fresh = Object.values(after.gear || {}).filter(g => g && +g.q >= 3 && !seen.has(String(g.id)))
    .filter((g, i, l) => l.findIndex(x => String(x.id) === String(g.id)) === i).sort((x, y) => y.q - x.q);
  const blues = fresh.filter(g => +g.q === 3), big = fresh.filter(g => +g.q >= 4);
  for (const g of blues) await toDigest(`**${who}** equipped ${itemText(g.name, `https://www.wowhead.com/forever/item=${encodeURIComponent(g.id)}`)}`);
  if (big.length) {
    const fresh = big;
    await post({ title: `${who} equipped ${fresh.length === 1 ? (fresh[0].q >= 4 ? "something epic" : "something shiny") : fresh.length + " new items"}`, url: link,
      color: Q_COLOR[fresh[0].q] || GOLD,
      description: fresh.slice(0, 8).map(g => `**${Q_LABEL[g.q] || "Rare"}:** ${itemText(g.name, `https://www.wowhead.com/forever/item=${encodeURIComponent(g.id)}`)}`).join("\n") });
  }
  // Training a new profession rank (the armory's skill cap goes up).
  const bM = bA.profMax, aM = aA.profMax || {};
  if (bM) for (const [p, cap] of Object.entries(aM)) {
    if (!bM[p] || +cap <= +bM[p] || !RANK_BY_MAX[cap]) continue;
    await toDigest(`**${who}** trained ${RANK_BY_MAX[cap]} ${clean(p)}`);
  }
  // PvP: a new rank, or an honourable kill milestone.
  if (bA.rank !== undefined && +aA.rank > +bA.rank)
    await post({ title: `${who} reached PvP rank ${+aA.rank}${PVP_RANKS[+aA.rank] ? ": " + PVP_RANKS[+aA.rank] : ""}`, url: link, color: 0x8c1d1d,
      description: `${(+aA.hk || 0).toLocaleString("en-AU")} honourable kills so far.` });
  if (bA.hk !== undefined) {
    const hit = HK_MILESTONES.filter(n => +bA.hk < n && +aA.hk >= n).pop();
    if (hit) await toDigest(`**${who}** reached ${hit.toLocaleString("en-AU")} honourable kills`);
  }
}
const Q_LABEL = ["Poor", "Common", "Uncommon", "Rare", "Epic", "Legendary", "Artifact", "Heirloom"];
const Q_COLOR = { 3: 0x0070dd, 4: 0xa335ee, 5: 0xff8000, 6: 0xe6cc80 };
const HK_MILESTONES = [100, 250, 500, 1000, 2500, 5000, 10000, 25000];
exports.memberChanged = onDocumentUpdated(opts("members/{id}"), e => charChanged(e, "members"));
exports.altChanged = onDocumentUpdated(opts("alts/{id}"), e => charChanged(e, "alts"));

// Smaller news (level milestones, blue items, profession ranks, kill milestones) is saved up and posted once a day,
// so #guild-feed isn't flooded. Big moments still post straight away.
async function toDigest(line) {
  if (!DISCORD_ON) return;
  const { FieldValue } = require("firebase-admin/firestore");
  await db().doc("guild/digest").set({ lines: FieldValue.arrayUnion(String(line).slice(0, 300)) }, { merge: true });
}
exports.dailyDigest = onSchedule({ schedule: "0 21 * * *", timeZone: "Australia/Perth", secrets: ALL_SECRETS }, async () => {
  const ref = db().doc("guild/digest"), lines = ((await ref.get()).data() || {}).lines || [];
  if (!lines.length) return;
  let text = "", shown = 0;
  for (const l of lines) { if ((text + l).length > 3800) break; text += "• " + l + "\n"; shown++; }
  if (lines.length > shown) text += `…and ${lines.length - shown} more on the site.`;
  await post({ title: "Today in Blood and Tears", url: SITE, description: text.trim() });
  await ref.set({ lines: [], at: new Date().toISOString() });
});
const { onCall, onRequest, HttpsError } = require("firebase-functions/v2/https");

// ---------- Armory sync ----------
// The WoW Forever armory page for a character (worldofwarcraft.blizzard.com/en-us/forever/us/armory/character/<name>)
// includes a short summary like "Clark ❮Guild❯ - 10 Troll Rogue, 1 ilvl". We read the level from that.
// Levels only ever go up from here: if the armory is behind the site, nothing changes.
const ARMORY = "https://worldofwarcraft.blizzard.com/en-us/forever/us/armory/character/";
const decode = s => String(s).replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (m, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
// Each armory page carries the full character as JSON (characterProfileInitialState): level, spec, professions and gear.
// If that's ever missing, fall back to the short summary in the page's description.
const GEAR_SLOT = { HEAD: "Head", NECK: "Neck", SHOULDER: "Shoulder", BACK: "Back", CHEST: "Chest", SHIRT: "Shirt", TABARD: "Tabard", WRIST: "Wrist",
  HANDS: "Hands", WAIST: "Waist", LEGS: "Legs", FEET: "Feet", FINGER_1: "Finger 1", FINGER_2: "Finger 2", TRINKET_1: "Trinket 1", TRINKET_2: "Trinket 2",
  MAIN_HAND: "Main hand", OFF_HAND: "Off hand", RANGED: "Ranged" };
const INV_TEXT = { HEAD: "Head", NECK: "Neck", SHOULDER: "Shoulder", CLOAK: "Back", CHEST: "Chest", ROBE: "Chest", BODY: "Shirt", TABARD: "Tabard", WRIST: "Wrist",
  HAND: "Hands", WAIST: "Waist", LEGS: "Legs", FEET: "Feet", FINGER: "Finger", TRINKET: "Trinket", WEAPON: "One-Hand", TWOHWEAPON: "Two-Hand",
  WEAPONMAINHAND: "Main Hand", WEAPONOFFHAND: "Off Hand", SHIELD: "Off Hand", HOLDABLE: "Held In Off-hand", RANGED: "Ranged", RANGEDRIGHT: "Ranged", THROWN: "Thrown", RELIC: "Relic" };
const Q_NUM = { POOR: 0, COMMON: 1, UNCOMMON: 2, RARE: 3, EPIC: 4, LEGENDARY: 5, ARTIFACT: 6, HEIRLOOM: 7 };
// Rare-or-better items a character has ever had on: gearSeen ({ "<item id>": first seen }), plus what they're wearing
// and any "Equipped" lines in their journey (for characters from before gearSeen existed).
function gearSeenOf(d) {
  d = d || {};
  const s = new Set(Object.keys(d.gearSeen && typeof d.gearSeen === "object" ? d.gearSeen : {}));
  for (const g of Object.values(d.gear || {})) if (g && g.id) s.add(String(g.id));
  for (const j of Array.isArray(d.journey) ? d.journey : []) if (j && j.item && j.item.id && /^Equipped /.test(String(j.t || ""))) s.add(String(j.item.id));
  return s;
}
function gearSeenMap(d, gear, now) {
  const m = { ...(d.gearSeen && typeof d.gearSeen === "object" ? d.gearSeen : {}) };
  for (const id of gearSeenOf(d)) if (!m[id]) m[id] = now;
  for (const g of Object.values(gear || {})) if (g && g.id && +g.q >= 3 && !m[String(g.id)]) m[String(g.id)] = now;
  // Keep it small: the newest 400 is plenty.
  const keys = Object.keys(m);
  if (keys.length > 400) for (const k of keys.sort((a, b) => String(m[a]).localeCompare(String(m[b]))).slice(0, keys.length - 400)) delete m[k];
  return m;
}
// When each level was first reached, kept for good as lvlog { "<level>": iso } (the journey only keeps its last 40 lines,
// so a long levelling history falls off it). The levelling chart on the character page draws from both.
const LV_RE = /^Reached level (\d+)/;
const lvFromJourney = j => (Array.isArray(j) ? j : []).filter(x => x && LV_RE.test(x.t || "") && x.at).map(x => [+LV_RE.exec(x.t)[1], x.at]);
function withLv(old, entries) {
  const o = { ...(old && typeof old === "object" ? old : {}) }; let ch = false;
  for (const [l, at] of entries) { const k = String(Math.floor(+l)); if (!(+k >= 2 && +k <= 60) || typeof at !== "string" || !at) continue;
    if (!o[k] || at < o[k]) { o[k] = at; ch = true; } }
  return ch ? o : null;
}
const { saveLook, forgetLooks } = require("./looks");
// Only Blizzard's own image server is trusted for pictures and icons.
const pic = u => typeof u === "string" && /^https:\/\/render\.worldofwarcraft\.com\/[\w\/.-]+$/.test(u) ? u : "";
// Older picture addresses are /character/<n>/<id>, without the realm that newer ones have (/character/6801/<n>/<id>).
// Realms share those numbers, so someone on another realm can end up drawn over one of ours: Dae Lop, a Troll, turned into
// an elf eight days after they last played. A picture made over a day after the armory last heard from them isn't theirs.
// "": not theirs (the site shows its stand-in for their race). undefined: couldn't check, so keep what was saved.
const OLD_PIC = /^https:\/\/render\.worldofwarcraft\.com\/[\w-]+\/character\/\d+\/\d+-[\w-]+\.(png|jpg)$/;
async function ownPic(url, updated) {
  const seen = Date.parse(updated || "");
  if (!OLD_PIC.test(url || "") || !seen) return url;
  try {
    const r = await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(8000) }), made = Date.parse(r.headers.get("last-modified") || "");
    return !r.ok || !made ? undefined : made - seen > 864e5 ? "" : url;
  } catch (e) { return undefined; }
}
// Stats the armory lists that don't exist in this version of the game.
const SKIP_STATS = ["haste", "mastery", "leech", "versatility", "avoidance", "bonus-armor", "movement-speed", "item-level", "speed", "lifesteal"];
const r2 = v => Math.round((+v || 0) * 100) / 100;
async function armoryOf(fullName) {
  const slug = String(fullName || "").trim().toLowerCase().replace(/\s+/g, "-");
  if (!slug) return null;
  const res = await fetch(ARMORY + encodeURIComponent(slug), { headers: { "user-agent": "Mozilla/5.0 (compatible; BloodAndTearsGuildSite/1.0)", "accept-language": "en-US" } });
  if (!res.ok) { logger.info("armory: no page", { slug, status: res.status }); return null; }
  const html = await res.text();
  const out = { url: ARMORY + slug };
  const k = html.indexOf("var characterProfileInitialState = ");
  if (k >= 0) {
    try {
      const start = k + "var characterProfileInitialState = ".length, end = html.indexOf("</script>", start);
      const c = (JSON.parse(html.slice(start, end).trim().replace(/;\s*$/, "")) || {}).character || {};
      if (c.level) {
        out.full = true;
        out.level = +c.level; out.guild = (c.guild && c.guild.name) || ""; out.guildSlug = (c.guild && c.guild.slug) || ""; out.ilvl = +c.averageItemLevel || 0;
        out.first = String(c.name || "").slice(0, 20); out.last = String(c.surname || "").slice(0, 20);
        out.cls = c.class && c.class.name || ""; out.race = c.race && c.race.name || "";
        // The spec is the tree with the most points. Blizzard's "active" flag can follow the tree last spent in, so a
        // Combat rogue with a few points in Assassination showed as Assassination. Ties go to the active one.
        const trees = (c.specs || []).filter(x => x && +x.spentPoints > 0), top = Math.max(0, ...trees.map(x => +x.spentPoints));
        const sp = trees.filter(x => +x.spentPoints === top).sort((a, b) => !!b.active - !!a.active)[0] || (c.specs || []).find(x => x.active) || null;
        out.spec = sp ? sp.name : "";
        // Pictures: the full transparent render, the square portrait and the race background the armory shows behind it.
        const md = c.media || {};
        out.render = pic(md["main-raw"] && md["main-raw"].url) || pic(md["main-sd-raw"] && md["main-sd-raw"].url);
        out.avatar = pic(c.avatar && c.avatar.url) || pic(md.avatar && md.avatar.url);
        out.bg = pic(c.render && c.render.background && c.render.background.url);
        // Blizzard's generic race and class pictures, used when the character's own picture is missing.
        out.fallbackFg = pic(c.render && c.render.foregroundFallback && c.render.foregroundFallback.url);
        out.fallbackBg = pic(c.render && c.render.staticFallback && c.render.staticFallback.url);
        out.gender = c.gender && c.gender.name || "";
        // When the armory last heard from the game, which is usually when they last logged out.
        out.updated = c.lastUpdatedTimestamp && c.lastUpdatedTimestamp.iso8601 || "";
        [out.render, out.avatar] = await Promise.all([ownPic(out.render, out.updated), ownPic(out.avatar, out.updated)]);
        // Talents: every tree with points in it, and each talent's rank and description.
        out.talents = (c.specs || []).filter(t => t && +t.spentPoints > 0).slice(0, 3).map(t => ({
          name: String(t.name || "").slice(0, 40), points: +t.spentPoints || 0, active: !!t.active, icon: pic(t.icon && t.icon.url),
          talents: (t.talents || []).slice(0, 40).map(x => ({ id: +x.id || 0, name: String(x.name || "").slice(0, 60), rank: +x.rank || 1,
            icon: pic(x.icon && x.icon.url), desc: String(x.description || "").slice(0, 300) })) }));
        // Stats, as the character panel shows them. Damage is a [min, max] pair.
        const st = {};
        for (const g of ((c.stats || {}).groups || [])) for (const x of (g.stats || [])) {
          if (!x || !x.slug || x.slug in st || SKIP_STATS.includes(x.slug)) continue;
          const v = x.value || {};
          if (v.type === "RANGE") st[x.slug] = [r2(v.min && v.min.value), r2(v.max && v.max.value)];
          else if (typeof v.value === "number") st[x.slug] = r2(v.value);
        }
        out.stats = Object.keys(st).length ? st : null;
        // PvP: lifetime honourable kills and rank.
        if (c.pvp) { out.hk = +(c.pvp.honorableKills && c.pvp.honorableKills.value) || 0; out.rank = +(c.pvp.rank && c.pvp.rank.value) || 0; }
        const pr = {}, prMax = {}; let hasProfs = false;
        for (const grp of ["primaries", "secondaries"]) for (const x of ((c.professions || {})[grp] || [])) {
          hasProfs = true; if (!x.name) continue;
          pr[x.name] = Math.min(300, Math.max(0, ...(x.tiers || []).map(t => +t.skillPoints || 0)));
          // The skill cap shows which rank they've trained: 75 Apprentice, 150 Journeyman, 225 Expert, 300 Artisan.
          prMax[x.name] = Math.min(300, Math.max(0, ...(x.tiers || []).map(t => +t.maxSkillPoints || 0)));
        }
        out.profs = hasProfs ? pr : null; out.profMax = hasProfs ? prMax : null;
        const gear = {};
        for (const g of Object.values(c.gear || {})) {
          const slot = g && g.slot && GEAR_SLOT[g.slot.type]; if (!slot || !g.id) continue;
          const icon = ((g.media && g.media.content && g.media.content.assets) || []).find(a => a.key === "icon");
          gear[slot] = { id: String(g.id), name: String(g.name || "").slice(0, 120), q: Q_NUM[g.quality && g.quality.type] ?? 1, il: +(g.level && g.level.value) || 0, icon: "", iconUrl: pic(icon && icon.value),
            slot: INV_TEXT[g.inventory_type && g.inventory_type.type] || "" };
        }
        out.gear = Object.keys(gear).length ? gear : null;
        return out;
      }
    } catch (e) { logger.warn("armory: couldn't read the character data", { slug, err: e.message }); }
  }
  const m = /<meta[^>]+(?:property|name)=["'](?:og:)?description["'][^>]*content=["']([^"']*)["']/i.exec(html) || /<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["'](?:og:)?description["']/i.exec(html);
  if (!m) { logger.warn("armory: no summary on page", { slug }); return null; }
  const text = decode(m[1]);
  const lv = /-\s*(\d{1,2})\s+([A-Za-z][A-Za-z']*)/.exec(text), guild = /❮([^❯]+)❯/.exec(text), ilvl = /(\d+)\s*ilvl/i.exec(text);
  if (!lv) { logger.warn("armory: couldn't read level", { slug, text }); return null; }
  return { ...out, level: +lv[1], race: lv[2], guild: guild ? guild[1].trim() : "", ilvl: ilvl ? +ilvl[1] : 0 };
}
const RANK_OF = sk => sk <= 75 ? "Apprentice" : sk <= 150 ? "Journeyman" : sk <= 225 ? "Expert" : "Artisan";
const RANK_BY_MAX = { 75: "Apprentice", 150: "Journeyman", 225: "Expert", 300: "Artisan" };
const PVP_RANKS = ["", "Scout", "Grunt", "Sergeant", "Senior Sergeant", "First Sergeant", "Stone Guard", "Blood Guard", "Legionnaire", "Centurion",
  "Champion", "Lieutenant General", "General", "Warlord", "High Warlord"];
const pvpRankName = n => PVP_RANKS[n] ? `Rank ${n}: ${PVP_RANKS[n]}` : `Rank ${n}`;
// Tank and healer specs. Anything else leaves the role alone (low-level talents often don't match how someone plays).
const roleFromSpec = (cls, spec) => spec === "Protection" && (cls === "Warrior" || cls === "Paladin") ? "Tank"
  : /^(Holy|Discipline|Restoration)$/.test(spec || "") ? "Healer" : "";
const roleFromRoster = r => { const t = String(r || "").toUpperCase(); return /TANK/.test(t) ? "Tank" : /HEAL/.test(t) ? "Healer" : /DAMAGE|DPS/.test(t) ? "DPS" : ""; };
const sameMap = (x, y) => { const k = o => JSON.stringify(Object.keys(o || {}).sort().map(n => [n, o[n]])); return k(x) === k(y); };
// Monday of this week in Perth, for "honourable kills this week".
const weekKey = () => { const d = new Date(Date.now() + 8 * 36e5); d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7); return d.toISOString().slice(0, 10); };
async function syncChar(coll, id, data) {
  const a = await armoryOf(data.first ? `${data.first} ${data.last || ""}` : data.char);
  const now = new Date().toISOString();
  if (!a) return { found: false };
  const lv = Math.max(1, Math.min(60, a.level || 1));
  // Start from what was saved last time, so a page that only had the short summary doesn't wipe talents, stats and so on.
  const prevA = data.armory || {};
  const A = { ...prevA, at: now, url: a.url, level: lv };
  for (const key of ["guild", "guildSlug", "ilvl", "spec", "updated", "render", "avatar", "bg", "fallbackFg", "fallbackBg", "gender", "talents", "stats", "profMax"])
    if (a[key] !== undefined && a[key] !== null && (a[key] !== "" || a.full)) A[key] = a[key];
  if (a.hk !== undefined) {
    A.hk = a.hk; A.rank = a.rank;
    const wk = weekKey();
    A.hkWeek = prevA.hkWeek && prevA.hkWeek.wk === wk ? prevA.hkWeek : { wk, base: prevA.hk !== undefined ? Math.min(+prevA.hk, a.hk) : a.hk };
  }
  // Their picture today, kept for Then and Now if they look different. Never holds up the rest.
  try { const look = await saveLook(db(), id, { render: a.render, seen: prevA.look, gear: a.gear || data.gear, level: lv, data }); if (look) A.look = look; }
  catch (e) { logger.warn("look not saved", id, e.message); }
  const patch = { armory: A };
  const journey = [...(Array.isArray(data.journey) ? data.journey : [])]; let changed = false; const what = [];
  const old = +data.level || 1;
  if (lv > old) { patch.level = lv; journey.unshift({ t: "Reached level " + lv, at: now, from: old }); changed = true; what.push(`level ${old} → ${lv}`); }
  if (a.cls && !data.cls) { patch.cls = a.cls; changed = true; what.push("class"); }
  if (a.race && !data.race) { patch.race = a.race; changed = true; what.push("race"); }
  if (a.spec && a.spec !== data.spec) { patch.spec = a.spec; changed = true; what.push("spec"); }
  // Role from a tank or healer spec, unless someone has picked their role by hand on the site.
  const specRole = roleFromSpec(a.cls || data.cls, a.spec);
  if (specRole && !data.roleEditedAt && specRole !== data.role && data.role2 !== specRole) { patch.role = specRole; changed = true; what.push("role"); }
  // Professions and gear always come from the armory (the site doesn't edit them by hand any more).
  if (a.profs) {
    const next = {};
    for (const [p, v] of Object.entries(a.profs)) {
      next[p] = v; const was = +((data.profs || {})[p] || 0);
      if (a.profMax) {
        // Training a new rank shows up as a higher skill cap. Only counted once we know the old cap.
        const capWas = prevA.profMax && prevA.profMax[p], cap = a.profMax[p];
        if (capWas && cap > capWas && RANK_BY_MAX[cap]) journey.unshift({ t: `Trained ${RANK_BY_MAX[cap]} ${p}`, at: now });
      } else if (was && v > was && RANK_OF(v) !== RANK_OF(was)) journey.unshift({ t: `${p} reached ${RANK_OF(v)}`, at: now });
      // Skill milestones for the feed ("Reached 225 Blacksmithing"). Not for a profession that's brand new to them.
      const hitSk = NOT_PROFS.includes(p) || !was ? 0 : SKILL_MILESTONES.filter(n => was < n && +v >= n).pop();
      if (hitSk) { journey.unshift({ t: `Reached ${hitSk} ${p}`, at: now }); changed = true; }
    }
    if (!sameMap(next, data.profs)) { patch.profs = next; changed = true; what.push("professions"); }
  }
  if (a.gear) {
    const strip = g => JSON.stringify(Object.keys(g || {}).sort().map(k => [k, String(g[k].id)]));
    if (strip(a.gear) !== strip(data.gear)) {
      const prev = data.gear || {};
      // Only items they've never had on before count as new: swapping a weapon out for a fishing pole and back,
      // or moving a ring to the other finger, isn't loot. gearSeen keeps every rare-or-better item id they've worn.
      const seen = gearSeenOf(data);
      for (const [slot, g] of Object.entries(a.gear)) if (g.q >= 3 && !seen.has(String(g.id))) { seen.add(String(g.id)); journey.unshift({ t: "Equipped " + g.name, at: now, item: { id: g.id, q: g.q } }); }
      patch.gearSeen = gearSeenMap(data, a.gear, now);
      patch.gear = a.gear; changed = true; what.push("gear");
    } else if (Object.entries(a.gear).some(([k, g]) => g.il && !(data.gear && data.gear[k] && data.gear[k].il))) {
      patch.gear = a.gear; changed = true; // same items, now with their item levels (for the gear score)
    }
  }
  // Honourable kill milestones for the feed. Not on the first sync, so nobody gets news for kills they already had.
  if (a.hk !== undefined && prevA.at && prevA.hk !== undefined) {
    const hitHk = HK_MILESTONES.filter(n => +prevA.hk < n && +a.hk >= n).pop();
    if (hitHk) { journey.unshift({ t: `Reached ${hitHk} honourable kills`, at: now }); changed = true; what.push("honourable kills"); }
  }
  if (a.rank && prevA.rank !== undefined && a.rank > +prevA.rank) { journey.unshift({ t: "Reached PvP " + pvpRankName(a.rank), at: now }); changed = true; what.push("PvP rank"); }
  if (changed) { patch.updatedAt = now; patch.journey = journey.slice(0, 40); }
  { const lvl = withLv(data.lvlog, lvFromJourney(journey)); if (lvl) patch.lvlog = lvl; }
  // What the last sync that changed something changed, so the character page can say so.
  if (what.length) A.change = { at: now, what: what.slice(0, 8) };
  await db().doc(`${coll}/${id}`).update(patch);
  return { found: true, level: lv, from: old, raised: lv > old, changed: what, updated: a.updated || "" };
}
// Looks up a name for the Add Character form, without saving anything.
exports.armoryLookup = onCall({ region: REGION, maxInstances: 2 }, async req => {
  if (!req.auth) throw new HttpsError("unauthenticated", "Open the site first.");
  const name = String((req.data && req.data.name) || "").replace(/[^\p{L}' -]/gu, "").replace(/\s+/g, " ").trim().slice(0, 41);
  if (!name) return { found: false };
  const a = await armoryOf(name).catch(e => { logger.warn("armory lookup failed", e.message); return null; });
  if (!a) return { found: false };
  return { found: true, first: a.first || "", last: a.last || "", level: Math.max(1, Math.min(60, a.level || 1)), cls: a.cls || "", race: a.race || "",
    spec: a.spec || "", profs: a.profs || {}, guild: a.guild || "", avatar: a.avatar || "" };
});
// "Copy for Discord" draws the card into an image in the browser. Blizzard's picture server doesn't let other sites read
// a character's own picture that way (it only allows the generic race pictures), so the card image showed the black
// stand-in. This hands the browser a copy of the picture instead. Only Blizzard's render server, only images, kept small.
const picCache = new Map();
exports.cardPicture = onCall({ region: REGION, maxInstances: 2, timeoutSeconds: 30, memory: "256MiB" }, async req => {
  if (!req.auth) throw new HttpsError("unauthenticated", "Open the site first.");
  const url = pic(String((req.data && req.data.url) || "").split("?")[0]);
  if (!url) throw new HttpsError("invalid-argument", "Not a character picture.");
  if (picCache.has(url)) return { data: picCache.get(url) };
  const res = await fetch(url, { headers: { "user-agent": "Mozilla/5.0 (compatible; BloodAndTearsGuildSite/1.0)" } });
  const type = res.headers.get("content-type") || "";
  if (!res.ok || !/^image\/(png|jpeg|webp)$/.test(type)) throw new HttpsError("not-found", "No picture there.");
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > 4e6) throw new HttpsError("failed-precondition", "That picture is too big.");
  const data = "data:" + type + ";base64," + buf.toString("base64");
  picCache.set(url, data);
  while (picCache.size > 24) picCache.delete(picCache.keys().next().value);
  return { data };
});
// Uploading by itself: a small helper on a scribe's computer sends the notes file after they play, and fetches the
// site's latest data for the addon. It proves who it is with an upload key: made on the site by an officer or scribe
// (scribeKey), shown once inside the helper they download, and kept here only as a fingerprint (scribeKeys/<uid>.hash),
// in a collection the site itself can't read. Making a new key replaces the old one.
const crypto = require("crypto");
const keyHash = k => crypto.createHash("sha256").update(String(k)).digest("hex");
exports.scribeKey = onCall({ region: REGION, maxInstances: 2 }, async req => {
  if (!req.auth) throw new HttpsError("unauthenticated", "Open the site first.");
  if (!(await canScribe(req.auth.uid))) throw new HttpsError("permission-denied", "Only officers and guild scribes can set up automatic uploads.");
  const key = crypto.randomBytes(24).toString("base64url");
  await db().collection("scribeKeys").doc(req.auth.uid).set({ hash: keyHash(key), at: new Date().toISOString() });
  return { key };
});
// What the helper calls: POST the notes file as the body (or nothing, just to fetch the site data), with the key in
// the x-scribe-key header. It answers with what the upload did and the site's latest data for SiteData.lua.
let scribeTurn = Promise.resolve();
exports.scribeAuto = onRequest({ region: REGION, maxInstances: 1, timeoutSeconds: 120, memory: "512MiB" }, async (req, res) => {
  res.set("Cache-Control", "no-store");
  if (req.method !== "POST") { res.status(405).json({ error: "Use POST." }); return; }
  const key = String(req.get("x-scribe-key") || "");
  if (key.length < 20) { res.status(401).json({ error: "No upload key." }); return; }
  const q = await db().collection("scribeKeys").where("hash", "==", keyHash(key)).limit(1).get();
  if (q.empty) { res.status(401).json({ error: "That upload key isn't known any more. Download a new helper from the site." }); return; }
  const uid = q.docs[0].id;
  if (!(await canScribe(uid))) { res.status(403).json({ error: "This key's owner isn't an officer or guild scribe any more." }); return; }
  // Each helper checks in at least hourly; the site shows when it was last heard from (guild/helpers, by uid).
  const now = new Date().toISOString();
  await db().doc("guild/helpers").set({ [uid]: { seen: now } }, { merge: true });
  const text = req.rawBody ? req.rawBody.toString("utf8") : "";
  let result = null, report = null;
  if (text.trim()) {
    // One at a time: each upload adds to what's there, so two at once could lose one's notes.
    const turn = scribeTurn; let done; scribeTurn = new Promise(r => { done = r; });
    await turn;
    try { result = await scribeUploadAs(uid, text); report = { at: now, ok: true, text: uploadSummary(result) }; }
    catch (e) {
      // A problem with the file itself (wrong file, another guild's) goes back to the addon as a report, so the scribe
      // sees it in game. Anything else (the server having a bad moment) is an error, and the helper tries again later.
      if (!(e instanceof HttpsError && ["invalid-argument", "failed-precondition"].includes(e.code))) { res.status(400).json({ error: e.message || "Upload failed." }); return; }
      report = { at: now, ok: false, text: short(e.message || "The site couldn't read the notes file.", 200) };
    } finally { done(); }
    if (report.ok) await q.docs[0].ref.set({ used: now }, { merge: true });
    await db().doc("guild/helpers").set({ [uid]: { seen: now, ...(report.ok ? { up: now } : {}), report } }, { merge: true });
  } else report = ((((await db().doc("guild/helpers").get()).data() || {})[uid]) || {}).report || null;
  // The site data, plus this scribe's own last upload report on the end (Scribe 0.19.0 shows it on its Scribe tab).
  // The report's time goes into siteAt, so the helper writes SiteData.lua again whenever there's a new report.
  const sd = (await db().doc("guild/sitedata").get()).data() || {};
  let siteData = sd.text || "", siteAt = sd.at || "";
  if (siteData && report && report.at) {
    siteData += `BloodAndTearsSiteData.upload = {t=${Math.floor(Date.parse(report.at) / 1000) || 0},ok=${report.ok ? "true" : "false"},text=${luaStr(report.text)}}\n`;
    siteAt += "|" + report.at;
  }
  res.json({ ok: true, result, ...(report && !report.ok ? { error: report.text } : {}), siteData, siteAt });
});
// One line on what an upload added, for the addon: "47 guildies matched. New: 3 level-ups, 2 dungeon runs."
function uploadSummary(r) {
  const a = (r && r.added) || {}, bits = [], n = (x, one, many) => { if (x > 0) bits.push(x + " " + (x === 1 ? one : many)); };
  n((r && r.levelled || []).length, "level-up", "level-ups"); n(a.runs, "dungeon run", "dungeon runs"); n(a.kills, "boss kill", "boss kills");
  n(a.loot, "drop", "drops"); n(a.events, "join or leave", "joins and leaves"); n(r && r.recipeChars, "recipe list", "recipe lists");
  return ((r && r.matched) || 0) + " guildies matched. " + (bits.length ? "New: " + bits.join(", ") + "." : "Nothing new since the last upload.");
}
// The site keeps a copy of its "Download for the addon" file here (refreshed when an officer or scribe has the site
// open), so the helper can bring it to the addon without anyone pressing the button.
exports.saveSiteData = onCall({ region: REGION, maxInstances: 2 }, async req => {
  if (!req.auth) throw new HttpsError("unauthenticated", "Open the site first.");
  if (!(await canScribe(req.auth.uid))) throw new HttpsError("permission-denied", "Only officers and guild scribes.");
  const text = String((req.data && req.data.text) || "");
  if (!/^-- Blood and Tears: a snapshot of the guild site/.test(text) || text.length > 400000) throw new HttpsError("invalid-argument", "That isn't the site's addon file.");
  const extra = cleanExtra(req.data && req.data.extra);
  await db().doc("guild/sitedata").set({ text, at: new Date().toISOString(), ...(extra ? { extra } : {}) });
  return { ok: true };
});
// The parts of the addon's site data only the browser works out (passports, titles, card of the week, the news),
// kept so the server can rebuild the rest (levels, professions, recipes, alts, who's in the guild) every hour.
function cleanExtra(x) {
  if (!x || typeof x !== "object") return null;
  const strs = (a, n, len) => (Array.isArray(a) ? a : []).slice(0, n).map(v => short(v, len)).filter(Boolean);
  const chars = {};
  for (const [name, c] of Object.entries(x.chars || {}).slice(0, 1500)) if (c && typeof c === "object") chars[short(name, 60)] = { dungeons: strs(c.dungeons, 60, 60), titles: strs(c.titles, 30, 60) };
  const news = (Array.isArray(x.news) ? x.news : []).slice(0, 12).filter(n => n && +n.t > 0 && n.text).map(n => ({ t: +n.t, tag: short(n.tag, 30), text: short(n.text, 200) }));
  return { cow: short(x.cow, 60), chars, news, raidsOpen: +x.raidsOpen > 0 ? +x.raidsOpen : 0 };
}
const luaStr = v => '"' + String(v ?? "").replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/[\r\n]+/g, " ") + '"';
const SITE_CLASS_SKILLS = new Set(["Lockpicking", "Comprehension"]);
// The addon's site data (SiteData.lua), the same file as the site's "Download for the addon". Built in the browser
// by addonFile() too; keep the two the same shape.
function siteDataText({ at, cow, rows, news, raidsOpen, raids }) {
  const t = Math.floor(Date.parse(at) / 1000) || 0, now = Date.now();
  // Firsts stay news for a week, everything else for three days (FIRST_DAYS and NEWS_DAYS on the site).
  const fresh = (news || []).filter(n => now - n.t < (/first/i.test(n.tag) ? 7 : 3) * 864e5).slice(0, 8);
  return "-- Blood and Tears: a snapshot of the guild site for the Scribe addon. Save it as SiteData.lua in\n-- World of Warcraft\\_forever_\\Interface\\AddOns\\BloodAndTearsScribe, replacing the one there, then /reload.\n" +
    "BloodAndTearsSiteData = {\n at=" + luaStr(at) + ",\n t=" + t + ",\n cotw=" + luaStr(cow) + ",\n raidsOpen=" + (Math.floor((+raidsOpen || 0) / 1000)) + ",\n news={\n" +
    fresh.map(n => "  {t=" + Math.floor(n.t / 1000) + ",tag=" + luaStr(n.tag) + ",text=" + luaStr(n.text) + "},").join("\n") + "\n },\n raids={\n" +
    (raids || []).map(e => "  {t=" + e.t + ",title=" + luaStr(e.title) + ",who={" + e.who.map(w => "{" + w.map(luaStr).join(",") + "}").join(",") + "}},").join("\n") + "\n },\n chars={\n" + rows.join("\n") + "\n },\n}\n";
}
// The next three raid nights for the addon (Scribe 0.24.0 shows the first at the top of its window), from the Raid
// Helper events: the time, the title, and who signed up as [name, role, answer]. Discord names an officer linked to a
// character, or that match exactly one, show as the character. The browser does the same in addonFile() with
// rhAnswers(); keep the answers and roles the same.
const RH_ANSWER = { absence: "no", absent: "no", declined: "no", bench: "bench", late: "late", tentative: "maybe" };
const RH_ROLES = { tank: "Tank", tanks: "Tank", healer: "Healer", healers: "Healer", melee: "DPS", ranged: "DPS", dps: "DPS" };
const RH_CLASSES = new Set(["warrior", "paladin", "hunter", "rogue", "priest", "shaman", "mage", "warlock", "druid"]);
function addonRaids(events, links, people, now) {
  const dc = s => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const byId = new Map(people.map(m => [m.id, m]));
  const match = u => {
    const l = u.uid && links[u.uid];
    if (l === "none") return null;
    if (l && byId.has(l)) return byId.get(l);
    const key = dc(u.name); if (key.length < 3) return null;
    const hit = people.filter(m => [plainName(m), plainName(m).split(" ")[0]].some(n => dc(n) === key));
    return hit.length === 1 ? hit[0] : null;
  };
  const role = (u, m) => {
    const c = String(u.cls || "").toLowerCase(), sp = String(u.spec || "").toLowerCase();
    if (RH_ROLES[c]) return RH_ROLES[c];
    if (/protection|guardian|bear|tank/.test(sp)) return "Tank";
    if (/holy|discipline|restoration|resto|heal/.test(sp)) return "Healer";
    if (sp || RH_CLASSES.has(c)) return "DPS";
    return m && ["Tank", "Healer", "DPS"].includes(m.role) ? m.role : "DPS";
  };
  return (Array.isArray(events) ? events : []).filter(e => e && +e.start > now / 1000 - 3 * 3600).sort((a, b) => a.start - b.start).slice(0, 3)
    .map(e => ({ t: Math.floor(+e.start), title: short(e.title || "Raid", 60), who: (e.signups || []).filter(u => u && u.name).slice(0, 80).map(u => {
      const m = match(u);
      return [short(m ? plainName(m) : u.name, 40), role(u, m), RH_ANSWER[String(u.cls || "").toLowerCase()] || (/queue|bench/i.test(u.status || "") ? "bench" : "going")];
    }) }));
}
// Every hour (after the armory sync) and after each scribe upload: rebuild the addon's site data from what the server
// holds, so the helper on scribes' computers brings fresh levels, professions and recipes without anyone having the
// site open. Waits until a browser has sent the parts only it works out (extra).
async function buildSiteData() {
  const ref = db().doc("guild/sitedata"), cur = (await ref.get()).data() || {}, ex = cur.extra;
  if (!ex || typeof ex !== "object") return null;
  const roster = ((await db().doc("guild/roster").get()).data() || {}).members;
  const inGuild = Array.isArray(roster) ? new Set(roster.map(x => keyOf(x && x.name))) : null;
  const members = (await db().collection("members").get()).docs.map(d => ({ id: d.id, ...d.data() }));
  const alts = (await db().collection("alts").get()).docs.map(d => ({ id: d.id, ...d.data(), isAlt: true }));
  const byId = new Map(members.map(m => [m.id, m])), chars = ex.chars || {};
  const rows = [...members, ...alts].filter(m => !inGuild || inGuild.has(keyOf(plainName(m)))).map(m => {
    const name = plainName(m), main = m.isAlt ? byId.get(m.owner) : null, c = chars[name] || {};
    const profs = Object.entries(m.profs || {}).filter(([p, v]) => !SITE_CLASS_SKILLS.has(p) && +v > 0).map(([p, v]) => "[" + luaStr(p) + "]=" + (+v | 0)).join(",");
    const rec = Object.entries(m.recipes || {}).map(([p, v]) => "[" + luaStr(p) + "]={" + (Array.isArray(v && v.list) ? v.list : []).slice(0, 800).map(luaStr).join(",") + "}").join(",");
    return "  [" + luaStr(name) + "]={lv=" + (+m.level || 1) + ",cls=" + luaStr(String(m.cls || "").toUpperCase().replace(/\s+/g, "")) + (main ? ",main=" + luaStr(plainName(main)) : "") +
      ",dungeons={" + (c.dungeons || []).map(luaStr).join(",") + "},profs={" + profs + "},titles={" + (c.titles || []).map(luaStr).join(",") + "}" + (rec ? ",recipes={" + rec + "}" : "") + "},";
  });
  const rh = (await db().doc("guild/raidhelper").get()).data() || {}, links = ((await db().doc("guild/discordLinks").get()).data() || {}).links || {};
  const at = new Date().toISOString(), raids = addonRaids(rh.events, links, [...members, ...alts], Date.now());
  const text = siteDataText({ at, cow: ex.cow, rows, news: ex.news, raidsOpen: ex.raidsOpen, raids });
  if (text.length > 900000) { logger.warn("site data too big", text.length); return null; }
  await ref.set({ text, at, by: "server" }, { merge: true });
  return at;
}
// Check every character (mains and alts) against the armory, then note when it finished in guild/armory.
// Officers can fix anyone's character, remove leavers and edit the guild basics.
// Add officers by character name here. Each name is tied to the first character on the site with that name,
// so someone making a new character with the same name doesn't become an officer.
const OFFICER_NAMES = ["Clark Clark"];
async function updateOfficers() {
  const ref = db().doc("guild/officers"), prev = (await ref.get()).data() || {};
  const pinned = { ...(prev.pinned || {}) };
  const docs = (await db().collection("members").get()).docs.map(d => ({ id: d.id, ...d.data() }));
  for (const n of OFFICER_NAMES.map(keyOf)) {
    if (pinned[n] && docs.some(d => d.id === pinned[n])) continue;
    // If the character it was tied to has gone (two entries merged, say), only one that's already on an officer's device can
    // take its place. Otherwise anyone could rename theirs to match.
    const known = d => !pinned[n] || (d.owners || []).some(u => (prev.uids || []).includes(u));
    const match = docs.filter(d => keyOf(d.first ? `${d.first} ${d.last || ""}` : d.char) === n && known(d)).sort((a, b) => String(a.createdAt || "").localeCompare(String(b.createdAt || "")))[0];
    if (match) pinned[n] = match.id;
  }
  // Plus anyone an officer made an officer on the site (guild/officerPicks).
  const pk = (await db().doc("guild/officerPicks").get()).data() || {};
  const picks = (pk.ids || []).filter(id => docs.some(d => d.id === id));
  const ids = [...new Set([...Object.values(pinned), ...picks])], uids = [...new Set(docs.filter(d => ids.includes(d.id)).flatMap(d => d.owners || []))].sort();
  // Guild scribes: guildies an officer has trusted to upload the scribe file, and nothing else (guild/officerPicks.scribes).
  const scribes = (pk.scribes || []).filter(id => docs.some(d => d.id === id)).sort();
  const scribeUids = [...new Set(docs.filter(d => scribes.includes(d.id)).flatMap(d => d.owners || []))].sort();
  if (JSON.stringify([prev.members, prev.uids, prev.scribes || [], prev.scribeUids || []]) === JSON.stringify([ids.slice().sort(), uids, scribes, scribeUids])) return;
  await ref.set({ pinned, members: ids.slice().sort(), uids, scribes, scribeUids, at: new Date().toISOString() });
}
// "Make officer" / "Remove officer" on the site. Only officers can use it, and only on claimed characters,
// so nobody becomes an officer just by claiming an unclaimed one. Names in OFFICER_NAMES can't be removed here.
/* ---------- Item lookup: Wowhead IDs and qualities for WoW Forever's own items ---------- */
// The site shows items like in-game links. Classic items have their Wowhead IDs built into the page; items WoW Forever
// added don't, so the page sends their names here. Each one is looked up once on Wowhead's WoW Forever database and
// saved in guild/itemIds as items[name in lower case] = [id, quality] (or [0, 0, when] if Wowhead has no exact match,
// which is tried again after a week). A result only counts when Wowhead's own tooltip data has exactly that name, so an
// item can never pick up the wrong link. Only this function writes guild/itemIds (see firestore.rules).
const WH_SEARCH = "https://www.wowhead.com/forever/search?q=";
const WH_TIP = "https://nether.wowhead.com/forever/tooltip/item/";
const WH_HEADERS = { "user-agent": "Mozilla/5.0 (compatible; BloodAndTearsGuildSite/1.0)", "accept-language": "en-US" };
const itemKey = n => String(n || "").replace(/[\u0000-\u001f]/g, "").replace(/\s+/g, " ").trim().slice(0, 80);
async function whTooltip(id) {
  const r = await fetch(WH_TIP + id, { headers: WH_HEADERS });
  if (!r.ok) return null;
  const j = await r.json().catch(() => null);
  return j && typeof j.name === "string" ? j : null;
}
async function whFind(name) {
  // A search for an exact item name usually goes straight to the item's page; otherwise its results link to the items.
  const r = await fetch(WH_SEARCH + encodeURIComponent(name), { headers: WH_HEADERS, redirect: "follow" });
  const ids = [];
  const direct = /\/item=(\d+)/.exec(r.url || "");
  if (direct) ids.push(direct[1]);
  if (r.ok) { const html = await r.text(); for (const m of html.matchAll(/item=(\d+)/g)) if (!ids.includes(m[1])) ids.push(m[1]); }
  for (const id of ids.slice(0, 8)) {
    const t = await whTooltip(id).catch(() => null);
    if (t && t.name.trim().toLowerCase() === name.toLowerCase()) return [+id, Math.max(0, Math.min(6, +t.quality || 0))];
  }
  return null;
}
exports.itemLookup = onCall({ region: REGION, maxInstances: 2, timeoutSeconds: 120 }, async req => {
  if (!req.auth) throw new HttpsError("unauthenticated", "Open the site first.");
  // Enchants are spells, not items, so they're never looked up.
  const names = [...new Set((Array.isArray(req.data && req.data.names) ? req.data.names : []).map(itemKey)
    .filter(n => n.length > 1 && !/^enchant /i.test(n)))].slice(0, 25);
  if (!names.length) return { found: {} };
  const ref = db().doc("guild/itemIds"), snap = await ref.get(), have = (snap.exists && snap.data().items) || {};
  if (Object.keys(have).length > 6000) return { found: {} };  // a ceiling, so junk names can't grow the list forever
  const now = Date.now(), WEEK = 7 * 864e5;
  const todo = names.filter(n => { const v = have[n.toLowerCase()]; return !v || (!v[0] && now - (+v[2] || 0) > WEEK); });
  const found = {};
  for (let i = 0; i < todo.length; i += 4) await Promise.all(todo.slice(i, i + 4).map(async n => {
    try { const hit = await whFind(n); found[n.toLowerCase()] = hit || [0, 0, now]; }
    catch (e) { logger.warn("item lookup failed", n, e.message); }  // not saved, so it's tried again next time
  }));
  if (Object.keys(found).length) {
    const { FieldPath } = require("firebase-admin/firestore");
    if (!snap.exists) await ref.set({ items: {} });
    const args = [];
    for (const [k, v] of Object.entries(found)) args.push(new FieldPath("items", k), v);
    await ref.update(...args);
  }
  return { found };
});

// Opting out: a player (or an officer for them) takes a character off the site for good. Its page is deleted,
// it's added to guild/optout (officers only can read it) so the roster sync never adds it back, and its name and
// numbers come out of the Hall of Firsts, Records snapshots and saved weekly recaps. "Let back in" removes the name
// from the list; the next sync then adds the character back fresh. Cards already posted in Discord can't be recalled.
exports.optOut = onCall({ region: REGION, maxInstances: 2, timeoutSeconds: 60 }, async req => {
  if (!req.auth) throw new HttpsError("unauthenticated", "Open the site first.");
  const off = (await db().doc("guild/officers").get()).data() || {}, officer = (off.uids || []).includes(req.auth.uid);
  const ref = db().doc("guild/optout"), list = ((await ref.get()).data() || {}).names || {}, now = new Date().toISOString();
  if (req.data && req.data.undo) {
    if (!officer) throw new HttpsError("permission-denied", "Only officers can do that.");
    const key = keyOf(req.data.undo);
    if (!list[key]) throw new HttpsError("not-found", "That name isn't on the opt-out list.");
    delete list[key]; await ref.set({ names: list, at: now });
    // Let the roster sync add them again.
    const rref = db().doc("guild/roster"), r = (await rref.get()).data() || {};
    if (Array.isArray(r.added)) await rref.set({ ...r, added: r.added.filter(k => k !== key) });
    return { ok: true };
  }
  const id = String((req.data && req.data.id) || "").slice(0, 60), snap = await db().doc(`members/${id}`).get();
  if (!snap.exists) throw new HttpsError("not-found", "Character not found.");
  const c = snap.data(), owner = Array.isArray(c.owners) && c.owners.includes(req.auth.uid);
  if (!officer && !owner) throw new HttpsError("permission-denied", "Only officers, or the player who claimed this character, can do that.");
  const name = plainName(c), key = keyOf(name);
  list[key] = { at: now, name: name.slice(0, 41) };
  await ref.set({ names: list, at: now });
  await db().doc(`members/${id}`).delete();
  await forgetLooks(db(), id);
  // Hall of Firsts: the moment stays, the name goes.
  const fref = db().doc("guild/firsts"), f = (await fref.get()).data() || {}, fl = { ...(f.list || {}) };
  for (const [k, v] of Object.entries(fl)) if (v && v.id === id) fl[k] = { at: v.at, name: "A former guildie", cls: "" };
  if (f.list) await fref.set({ ...f, list: fl });
  // Records snapshots and saved recaps.
  const rref = db().doc("guild/records"), rec = (await rref.get()).data();
  if (rec && rec.days) { for (const day of Object.values(rec.days)) if (day) delete day[id]; await rref.set(rec); }
  const cref = db().doc("guild/recaps"), cap = (await cref.get()).data();
  if (cap) {
    if (cap.open && cap.open.rows) delete cap.open.rows[id];
    for (const w of Object.values(cap.weeks || {})) for (const k of ["lev", "kw", "loot", "firsts"]) if (Array.isArray(w[k])) w[k] = w[k].filter(x => (k === "firsts" ? x[1] : x[0]) !== name);
    await cref.set(cap);
  }
  // Title reigns and the title news.
  const tref = db().doc("guild/titles"), tt = (await tref.get()).data();
  if (tt) {
    for (const [k, v] of Object.entries(tt.holders || {})) if (v && v.id === id) delete tt.holders[k];
    tt.log = (tt.log || []).filter(x => !(x.to && x.to.id === id) && !(x.from && x.from.name === name));
    await tref.set(tt);
  }
  // And the scribe's notes on them.
  const scref = db().doc("guild/scribe"), sc = (await scref.get()).data();
  if (sc) { for (const k of ["members", "days"]) if (sc[k]) delete sc[k][id];
    for (const r of Object.values(sc.raids || {})) if (Array.isArray(r.ids)) r.ids = r.ids.filter(x => x !== id);
    sc.events = (sc.events || []).filter(e => e.id !== id && keyOf(e.name) !== key); await scref.set(sc); }
  // And their streak.
  const sref = db().doc("guild/streaks"), ss = (await sref.get()).data();
  if (ss && ss.rows && ss.rows[id]) { delete ss.rows[id]; await sref.set(ss); }
  // Off the saved guild list too.
  const gref = db().doc("guild/roster"), g = (await gref.get()).data();
  if (g && Array.isArray(g.members)) await gref.set({ ...g, members: g.members.filter(x => keyOf(x.name) !== key) });
  logger.info("opted out", { by: officer ? "officer" : "owner" });
  return { ok: true };
});
// Privacy clean-up (officers): finds, and on request removes, data the site no longer uses: old fields on characters
// from removed features (notes, availability, time zone, wishlist, Discord link and so on), records in collections the
// site no longer reads (old groups, trades, events), and device codes more than a day old. Check first, then run.
const OLD_FIELDS = ["notes", "tz", "avail", "wishlist", "crafts", "shots", "showoff", "pic", "discordId", "link"];
const KEEP_COLLECTIONS = ["members", "alts", "links", "guild", "views", "feedback", "raiders", "looks", "lookPics", "raidPlans", "raidDiscord", "scribeKeys", "discordPosts", "discordLinks", "discordPending", "discordPrefs", "serverKeys",
  "test_raidPlans", "test_raidDiscord", "test_discordPosts", "test_discordLinks", "raidAttendance", "test_raidAttendance"];
exports.privacyCleanup = onCall({ region: REGION, maxInstances: 1, timeoutSeconds: 300 }, async req => {
  if (!req.auth) throw new HttpsError("unauthenticated", "Open the site first.");
  const off = (await db().doc("guild/officers").get()).data() || {};
  if (!(off.uids || []).includes(req.auth.uid)) throw new HttpsError("permission-denied", "Only officers can do that.");
  const run = !!(req.data && req.data.run), { FieldValue } = require("firebase-admin/firestore");
  const fields = {}, collections = {}; let links = 0;
  for (const coll of ["members", "alts"]) for (const d of (await db().collection(coll).get()).docs) {
    const data = d.data() || {}, old = OLD_FIELDS.filter(k => k in data);
    for (const k of old) fields[k] = (fields[k] || 0) + 1;
    if (run && old.length) await db().doc(`${coll}/${d.id}`).update(Object.fromEntries(old.map(k => [k, FieldValue.delete()])));
  }
  for (const c of await db().listCollections()) {
    if (KEEP_COLLECTIONS.includes(c.id)) continue;
    const docs = (await c.get()).docs; if (!docs.length) continue;
    collections[c.id] = docs.length;
    if (run) for (const d of docs) await d.ref.delete();
  }
  const dayAgo = new Date(Date.now() - 864e5).toISOString();
  for (const d of (await db().collection("links").get()).docs) {
    let at = (d.data() || {}).at; if (at && at.toDate) at = at.toDate().toISOString(); if (at && String(at) < dayAgo) { links++; if (run) await d.ref.delete(); }
  }
  logger.info("privacy clean-up", { run, fields, collections, links });
  return { run, fields, collections, links };
});
exports.setOfficer = onCall({ region: REGION, maxInstances: 2 }, async req => {
  if (!req.auth) throw new HttpsError("unauthenticated", "Open the site first.");
  const off = (await db().doc("guild/officers").get()).data() || {};
  if (!(off.uids || []).includes(req.auth.uid)) throw new HttpsError("permission-denied", "Only officers can do that.");
  const id = String((req.data && req.data.id) || "").slice(0, 60), on = !!(req.data && req.data.on);
  const snap = await db().doc(`members/${id}`).get();
  if (!snap.exists) throw new HttpsError("not-found", "Character not found.");
  const c = snap.data();
  if (on && !(Array.isArray(c.owners) && c.owners.length)) throw new HttpsError("failed-precondition", "They need to claim their character first.");
  if (!on && Object.values(off.pinned || {}).includes(id)) throw new HttpsError("failed-precondition", "This officer is set in the site's code (OFFICER_NAMES), so they can't be removed here.");
  const ref = db().doc("guild/officerPicks"), cur = ((await ref.get()).data() || {}).ids || [];
  await ref.set({ ids: on ? [...new Set([...cur, id])] : cur.filter(x => x !== id), at: new Date().toISOString() }, { merge: true });  // merge keeps the scribe list
  await updateOfficers();
  return { ok: true };
});
// "Make guild scribe" / "Remove guild scribe" on the site: lets a guildie who runs the addon upload its file, without
// being an officer. Only officers can use it, and only on claimed characters (the upload is tied to who claimed it).
exports.setScribe = onCall({ region: REGION, maxInstances: 2 }, async req => {
  if (!req.auth) throw new HttpsError("unauthenticated", "Open the site first.");
  const off = (await db().doc("guild/officers").get()).data() || {};
  if (!(off.uids || []).includes(req.auth.uid)) throw new HttpsError("permission-denied", "Only officers can do that.");
  const id = String((req.data && req.data.id) || "").slice(0, 60), on = !!(req.data && req.data.on);
  const snap = await db().doc(`members/${id}`).get();
  if (!snap.exists) throw new HttpsError("not-found", "Character not found.");
  const c = snap.data();
  if (on && !(Array.isArray(c.owners) && c.owners.length)) throw new HttpsError("failed-precondition", "They need to claim their character first.");
  const ref = db().doc("guild/officerPicks"), cur = ((await ref.get()).data() || {}).scribes || [];
  await ref.set({ scribes: on ? [...new Set([...cur, id])] : cur.filter(x => x !== id), at: new Date().toISOString() }, { merge: true });
  await updateOfficers();
  await setScribeAsk(id, null);   // answered, either way
  return { ok: true };
});
// "Ask to upload" on the Join with the Scribe page (#scribe): a guildie with the addon asks to become a guild scribe,
// for a character they've claimed. Officers see it behind the key in the header and answer with setScribe above.
// Kept in guild/scribeAsks as { asks: { <character id>: when } }; only the server writes it. Asking again changes nothing.
async function setScribeAsk(id, at) {
  const ref = db().doc("guild/scribeAsks");
  await db().runTransaction(async t => { const asks = { ...(((await t.get(ref)).data() || {}).asks || {}) };
    if (at ? asks[id] : !asks[id]) return;
    if (at) asks[id] = at; else delete asks[id];
    t.set(ref, { asks }); });
}
exports.askScribe = onCall({ region: REGION, maxInstances: 2 }, async req => {
  if (!req.auth) throw new HttpsError("unauthenticated", "Open the site first.");
  const id = String((req.data && req.data.id) || "").slice(0, 60);
  if (!id || id.includes("/")) throw new HttpsError("invalid-argument", "Pick a character first.");
  const c = (await db().doc(`members/${id}`).get()).data();
  if (!c || !(Array.isArray(c.owners) && c.owners.includes(req.auth.uid))) throw new HttpsError("permission-denied", "Claim your character first.");
  if (await canScribe(req.auth.uid)) return { ok: true, already: true };
  await setScribeAsk(id, req.data && req.data.cancel ? null : new Date().toISOString());
  return { ok: true };
});
// The guild's member list, from the same request the armory's guild page makes.
// Blizzard can change this request when they update their site; if that happens it logs a warning and everything else carries on.
const GUILD_SLUG = "blood-and-tears";
const ROSTER_QUERY = { operationName: "GetGuildRoster", variables: { guild: { nameSlug: GUILD_SLUG, region: "us" }, showMessageOfTheDay: false, showRoles: false },
  extensions: { persistedQuery: { version: 1, sha256Hash: "5f32b85faa248d321a08645d470fb38b82be64b9abd8b5b5fd2816620546794b" } } };
const keyOf = s => String(s || "").trim().toLowerCase().replace(/\s+/g, " ");
async function guildRoster() {
  // Ask for roles too (the guild page's "Role Breakdown"); if Blizzard refuses that, ask the original way.
  return (await guildRosterOnce(true).catch(() => null)) || guildRosterOnce(false);
}
async function guildRosterOnce(showRoles) {
  const res = await fetch("https://worldofwarcraft.blizzard.com/en-us/graphql", { method: "POST",
    headers: { "content-type": "application/json", accept: "application/json", "user-agent": "Mozilla/5.0 (compatible; BloodAndTearsGuildSite/1.0)",
      origin: "https://worldofwarcraft.blizzard.com", referer: `https://worldofwarcraft.blizzard.com/en-us/forever/us/armory/guild/${GUILD_SLUG}` },
    body: JSON.stringify({ ...ROSTER_QUERY, variables: { ...ROSTER_QUERY.variables, showRoles } }) });
  const j = await res.json().catch(() => null);
  const list = j && j.data && j.data.Guild && j.data.Guild.roster;
  if (!res.ok || !Array.isArray(list)) { logger.warn("guild roster: no list", { status: res.status, errors: j && j.errors }); return null; }
  const roleOf = c => { const sp = c.spec || {}; return roleFromRoster(sp.role && (sp.role.enum || sp.role.type || sp.role.name) || sp.role || c.role) || roleFromSpec(c.class && c.class.name, sp.name); };
  return list.filter(x => x && x.character && x.character.name).map(x => ({ c: x.character, rank: x.rank })).map(({ c, rank }) => ({
    first: String(c.name).slice(0, 20), last: String(c.surname || "").slice(0, 20), level: Math.max(1, Math.min(60, +c.level || 1)),
    cls: c.class && c.class.name || "", race: c.race && c.race.name || "", gender: c.gender && c.gender.name || "", rank: +(rank && rank.rankId), role: roleOf(c), spec: c.spec && c.spec.name || "", onArmory: !!c.url }));
}
// Adds guildies who aren't on the site yet (anyone can then claim theirs with "I'm already on here"),
// and raises levels from the roster, which updates sooner than character pages.
async function syncRoster() {
  const roster = await guildRoster().catch(e => { logger.warn("guild roster failed", e.message); return null; });
  if (!roster) return null;
  const ref = db().doc("guild/roster"), prev = (await ref.get()).data() || {};
  const firstImport = !prev.at, added = new Set(prev.added || []);
  // Characters whose players opted out: never added, never updated, and left off the saved guild list.
  const out = new Set(Object.keys(((await db().doc("guild/optout").get()).data() || {}).names || {}));
  const chars = [];
  for (const coll of ["members", "alts"]) for (const d of (await db().collection(coll).get()).docs) chars.push({ coll, id: d.id, data: d.data() });
  const byName = new Map(chars.map(c => [keyOf(c.data.first ? `${c.data.first} ${c.data.last || ""}` : c.data.char), c]));
  const now = new Date().toISOString(); let newOnes = 0, raised = 0;
  for (const g of roster) {
    const key = keyOf(`${g.first} ${g.last}`), have = byName.get(key);
    if (out.has(key)) continue;
    if (have) {
      const d = have.data, old = +d.level || 1, patch = {};
      if (g.level > old) { patch.level = g.level; patch.journey = [{ t: "Reached level " + g.level, at: now, from: old }, ...(Array.isArray(d.journey) ? d.journey : [])].slice(0, 40); raised++;
        const lvl = withLv(d.lvlog, [[g.level, now]]); if (lvl) patch.lvlog = lvl; }
      if (g.cls && !d.cls) patch.cls = g.cls;
      if (g.role && !d.roleEditedAt && g.role !== d.role && g.role !== d.role2 && g.role !== "DPS") patch.role = g.role;
      if (g.race && !d.race) patch.race = g.race;
      if (Object.keys(patch).length) { patch.updatedAt = now; await db().doc(`${have.coll}/${have.id}`).update(patch); }
    } else if (!added.has(key)) {
      // Never re-added once removed from the site.
      added.add(key); newOnes++;
      await db().collection("members").add({ first: g.first, last: g.last, char: `${g.first} ${g.last}`.trim(), level: g.level, cls: g.cls, race: g.race, ...(g.gender ? { gender: g.gender } : {}),
        role: g.role || (g.cls === "Priest" ? "Healer" : "DPS"), profs: {}, journey: [], fromGuild: true, ...(firstImport ? { quiet: true } : {}), createdAt: now, updatedAt: now });
    }
  }
  const members = roster.filter(g => !out.has(keyOf(`${g.first} ${g.last}`))).map(g => ({ name: `${g.first} ${g.last}`.trim(), level: g.level, cls: g.cls, rank: g.rank }));
  await ref.set({ at: now, members, added: [...added].slice(-500) });
  return { members: roster.length, added: newOnes, raised };
}
// Alts were dropped: every character is now its own entry. This moves any old alts over, once,
// giving them the same devices as the main they were filed under (so the same person can still edit them).
async function moveAlts() {
  const snap = await db().collection("alts").get();
  for (const d of snap.docs) {
    const { owner, ...rest } = d.data(), main = owner ? (await db().doc(`members/${owner}`).get()).data() || {} : {};
    const owners = Array.isArray(main.owners) && main.owners.length ? { owners: main.owners } : {};
    // Never over the top of a character that's already there.
    const to = db().doc(`members/${d.id}`);
    if ((await to.get()).exists) { logger.warn("alt not moved, that ID is taken", d.id); continue; }
    await to.create({ ...rest, ...owners, quiet: true, updatedAt: new Date().toISOString() });
    await db().doc(`alts/${d.id}`).delete();
  }
  return snap.docs.length;
}
// ---------- Hall of Firsts ----------
// The guild's firsts: first to each level milestone, first blue and purple item, first PvP rank, first 100 honourable
// kills and first 300 in a profession. They're kept in guild/firsts, so they stay put even after a character's journey
// (only its last 40 entries) has moved on, and each run only ever keeps the earliest.
// Levels use the "Reached level" history. Someone who was already past a milestone when the site first saw them counts
// from when they were added, marked "by" that date; if several were added together, whoever was furthest ahead wins.
// The rest is "first seen with it", so it's as exact as the hourly check.
const FIRST_LEVELS = [10, 20, 30, 40, 50, 60];
const SKILL_MILESTONES = [75, 150, 225, 300];
const NOT_PROFS = ["Lockpicking", "Comprehension"];
const lvOfText = t => +String(t || "").replace(/\D/g, "");
const plainName = d => (d.first ? `${d.first} ${d.last || ""}`.trim() : String(d.char || "")) || "Someone";
// Guild milestones: the whole guild's totals passing round numbers. They're the same totals as the tiles on the roster
// (levels gained, blue and epic items on right now, honourable kills, level 60s), so keep the two matching (guildNums
// in public/index.html). Kept in guild/firsts as `milestones` ({levels500: {at}}), with when each was first passed.
// The first time they're counted, any already passed are marked "by", so the site doesn't celebrate old news.
const MILESTONES = { levels: [100, 250, 500, 1000, 1500, 2000, 3000], blues: [10, 25, 50, 100, 200], epics: [1, 10, 25, 50],
  hk: [1000, 5000, 10000, 25000, 50000], sixty: [1, 5, 10, 20] };
async function updateFirsts() {
  const ref = db().doc("guild/firsts"), cur = (await ref.get()).data() || {};
  const firstRun = !cur.list, list = { ...(cur.list || {}) }, start = { ...(cur.start || {}) }, now = new Date().toISOString();
  const byAt = (a, b) => String(a.at).localeCompare(String(b.at));
  const cands = {}, add = (k, e, rank) => (cands[k] = cands[k] || []).push({ ...e, rank });
  const tot = { levels: 0, blues: 0, epics: 0, hk: 0, sixty: 0 };
  const snap = await db().collection("members").get(), bases = {};
  for (const doc of snap.docs) {
    const d = doc.data() || {}, id = doc.id, lv = +d.level || 1, j = Array.isArray(d.journey) ? d.journey : [];
    tot.levels += Math.max(0, lv - 1); if (lv >= 60) tot.sixty++;
    for (const g of Object.values(d.gear || {})) if (g && g.id) { if (+g.q === 3) tot.blues++; else if (+g.q >= 4) tot.epics++; }
    const base = bases[id] = { id, name: plainName(d).slice(0, 41), cls: String(d.cls || "").slice(0, 12) };
    const ups = j.filter(x => x && /^Reached level \d+/.test(x.t || "") && x.at)
      .map(x => ({ to: lvOfText(x.t), from: x.from != null ? +x.from : lvOfText(x.t) - 1, at: x.at })).sort(byAt);
    // The level the site first saw them at: worked out once, while their history is still complete, then kept.
    // A full history (40 entries) may have lost its oldest lines, so that counts from level 1 (no "by" claims).
    if (start[id] == null) start[id] = j.length >= 40 ? 1 : ups.length ? Math.max(1, ups[0].from) : lv;
    for (const n of FIRST_LEVELS) {
      const hit = ups.find(u => u.from < n && u.to >= n);
      if (hit) add("lv" + n, { ...base, at: hit.at, by: false }, hit.to);
      else if (start[id] >= n && d.createdAt) add("lv" + n, { ...base, at: d.createdAt, by: true }, start[id]);
    }
    // Blue (rare) and purple (epic) items: the "Equipped" history, or what they had on when the site first looked.
    const eq = j.filter(x => x && /^Equipped /.test(x.t || "") && x.item && x.at).sort(byAt);
    for (const [k, q] of [["blue", 3], ["epic", 4]]) {
      const e = eq.find(x => +x.item.q >= q);
      const worn = Object.values(d.gear || {}).filter(g => g && g.id && +g.q >= q).sort((a, b) => +b.q - +a.q)[0];
      if (e) add(k, { ...base, at: e.at, by: false, item: { id: String(e.item.id), q: +e.item.q, name: String(e.t).slice(9, 129) } }, +e.item.q);
      else if (worn) add(k, { ...base, at: now, by: true, item: { id: String(worn.id), q: +worn.q, name: String(worn.name || "").slice(0, 120) } }, +worn.q);
    }
    const a = d.armory || {}, rank = +a.rank || 0, hk = +a.hk || 0;
    tot.hk += hk;
    const pvp = j.filter(x => x && /^Reached PvP /.test(x.t || "") && x.at).sort(byAt)[0];
    if (pvp) add("pvp", { ...base, at: pvp.at, by: false, note: String(pvp.t).slice(11, 60) }, rank);
    else if (rank >= 1) add("pvp", { ...base, at: now, by: firstRun, note: pvpRankName(rank) }, rank);
    if (hk >= 100) add("hk100", { ...base, at: now, by: firstRun }, hk);
    const top = Object.entries(d.profs || {}).filter(([p]) => !NOT_PROFS.includes(p)).sort((x, y) => (+y[1] || 0) - (+x[1] || 0))[0];
    if (top && +top[1] >= 300) add("prof300", { ...base, at: now, by: firstRun, note: String(top[0]).slice(0, 30) }, +top[1]);
  }
  // Blue and epic items the guild scribe saw someone loot count too, from the moment they looted it (the armory only
  // knows once it's worn and they've logged out, which can be hours later, or never for an item they don't wear).
  const sloot = ((await db().doc("guild/scribe").get()).data() || {}).loot;
  for (const x of Array.isArray(sloot) ? sloot : []) {
    const base = x && bases[x.id], it = x && x.item; if (!base || !it || !x.at) continue;
    for (const [k, q] of [["blue", 3], ["epic", 4]]) if (+it.q >= q)
      add(k, { ...base, at: x.at, by: false, item: { id: String(it.id), q: +it.q, name: String(it.name || "").slice(0, 120) } }, +it.q);
  }
  let changed = firstRun || Object.keys(start).length !== Object.keys(cur.start || {}).length;
  for (const [k, arr] of Object.entries(cands)) {
    arr.sort((x, y) => byAt(x, y) || y.rank - x.rank || x.name.localeCompare(y.name));
    const { rank, ...best } = arr[0], old = list[k];
    if (!old || String(best.at) < String(old.at)) { list[k] = best; changed = true; }
  }
  const ms = { ...(cur.milestones || {}) }, firstMs = !cur.milestones;
  if (firstMs) changed = true;
  for (const [k, steps] of Object.entries(MILESTONES)) for (const n of steps)
    if (tot[k] >= n && !ms[k + n]) { ms[k + n] = firstMs ? { at: now, by: true } : { at: now }; changed = true; }
  if (changed) await ref.set({ list, start, milestones: ms, at: now });
  return list;
}
// Records "This week": once a day, each character's level, honourable kills, loot points and profession skills,
// so the site can show who moved up. guild/records = { days: { "2026-11-12": { <id>: [level, hk, loot, {prof: skill}] } } },
// the last 10 days only (about 5 KB a day for 50 characters).
const perthDay = () => new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 10);
async function saveRecordsDay() {
  const ref = db().doc("guild/records"), cur = (await ref.get()).data() || {}, key = perthDay();
  const days = { ...(cur.days || {}) };
  if (days[key]) return;
  const row = {};
  for (const doc of (await db().collection("members").get()).docs) {
    const d = doc.data() || {}, a = d.armory || {};
    const loot = Object.values(d.gear || {}).reduce((t, g) => t + (g && g.id ? Math.max(0, +g.q - 1) : 0), 0);
    const profs = {};
    for (const [p, v] of Object.entries(d.profs || {})) if (!NOT_PROFS.includes(p) && +v > 0) profs[p] = +v;
    row[doc.id] = [+d.level || 1, +a.hk || 0, loot, profs];
  }
  days[key] = row;
  for (const k of Object.keys(days).sort().slice(0, -10)) delete days[k];
  await ref.set({ days, at: new Date().toISOString() });
}
// Weekly recaps, kept so the site can make the recap picture for any past week. guild/recaps holds
// open: the snapshot taken at the start of this week { wk, at, rows: { <id>: [level, hk, name, cls] } }, and
// weeks: { "2026-11-09": recap } for finished weeks (the last 52). When the week turns over, the open week is
// compared with now and saved. A week that started before this existed is marked partial (it starts at open.at).
async function saveWeekRecap() {
  const ref = db().doc("guild/recaps"), cur = (await ref.get()).data() || {}, wk = weekKey(), now = new Date().toISOString();
  const docs = (await db().collection("members").get()).docs.map(x => ({ id: x.id, d: x.data() || {} }));
  const rowsNow = {};
  for (const { id, d } of docs) rowsNow[id] = [+d.level || 1, +((d.armory || {}).hk) || 0, plainName(d).slice(0, 41), String(d.cls || "").slice(0, 12)];
  const open = cur.open, weeks = { ...(cur.weeks || {}) };
  if (open && open.wk === wk) return;
  if (open && open.rows) {
    const from = open.at, inWeek = t => t && t >= from && t < now;
    const lev = [], kw = [];
    let levels = 0, hk = 0, blues = 0, epics = 0;
    for (const { id, d } of docs) {
      for (const g of Object.values(d.gear || {})) if (g && g.id) { if (+g.q === 3) blues++; else if (+g.q >= 4) epics++; }
      const a = open.rows[id]; if (!a) continue;
      const b = rowsNow[id], dl = Math.max(0, b[0] - a[0]), dk = Math.max(0, b[1] - a[1]);
      levels += dl; hk += dk;
      if (dl) lev.push([b[2], b[3], dl]); if (dk) kw.push([b[2], b[3], dk]);
    }
    const loot = docs.flatMap(({ d }) => (Array.isArray(d.journey) ? d.journey : [])
      .filter(j => j && /^Equipped /.test(j.t || "") && j.item && +j.item.q >= 3 && inWeek(j.at))
      .map(j => [plainName(d).slice(0, 41), String(d.cls || "").slice(0, 12), String(j.t).slice(9, 129), +j.item.q, String(j.item.id || ""), j.at]))
      .sort((x, y) => y[3] - x[3] || String(y[5]).localeCompare(String(x[5]))).slice(0, 5);
    const fl = ((await db().doc("guild/firsts").get()).data() || {}).list || {};
    const firsts = Object.entries(fl).filter(([, f]) => f && !f.by && inWeek(f.at)).map(([k, f]) => [k, f.name || "", f.cls || "", f.at, f.item || null]).slice(0, 6);
    const top = l => l.sort((x, y) => y[2] - x[2]).slice(0, 5);
    weeks[open.wk] = { from, to: now, partial: !open.full, totals: { levels, hk, blues, epics }, lev: top(lev), kw: top(kw), loot, firsts };
    for (const k of Object.keys(weeks).sort().slice(0, -52)) delete weeks[k];
  }
  // A week opened by the first run after the week turned over counts as the full week.
  await ref.set({ open: { wk, at: now, full: !!open, rows: rowsNow }, weeks, at: now });
}
// Title reigns: who is alone at the top of the boards the server can work out from what it already reads
// (honourable kills, gear score and each profession), and since when.
// guild/titles = { holders: { <key>: { id, name, cls, since } }, log: [ { at, k, to: { id, name, cls }, from: { name, cls } | null } ] }
// (the last 60 changes). Keys are "hk", "gear" and "p:<Profession>". The site shows "3 weeks running" from `since`
// and the changes in the Guild Feed. A tie means nobody holds the title, the same rule the site uses.
// Gear score, for Best Dressed: every slot's item level, weighted by quality (a rare beats a green of the same level,
// an epic beats a rare), with a two-hander counting for both hands. Shirt and tabard don't count. Items saved before
// item levels were kept use the character's average item level, or their level. Keep in step with gearScore in
// public/index.html.
const GS_QUAL = { 0: 0.5, 1: 1, 2: 1.15, 3: 1.3, 4: 1.5, 5: 1.75, 6: 1.75, 7: 1.3 };
function gearScore(d) {
  const a = d.armory || {}, fb = +a.ilvl || +d.level || 1;
  let t = 0;
  for (const [slot, g] of Object.entries(d.gear || {})) {
    if (!g || !g.id || slot === "Shirt" || slot === "Tabard") continue;
    const v = (+g.il || fb) * (GS_QUAL[+g.q] ?? 1);
    t += slot === "Main hand" && g.slot === "Two-Hand" ? v * 2 : v;
  }
  return Math.round(t);
}
const TITLE_PROFS = ["Alchemy", "Blacksmithing", "Enchanting", "Engineering", "Herbalism", "Leatherworking", "Mining", "Skinning", "Tailoring", "Cooking", "First Aid", "Fishing"];
async function saveTitles() {
  const ref = db().doc("guild/titles"), cur = (await ref.get()).data() || {}, now = new Date().toISOString();
  const roster = ((await db().doc("guild/roster").get()).data() || {}).members;
  const inGuild = Array.isArray(roster) && roster.length ? new Set(roster.map(x => keyOf(x && x.name))) : null;
  const ms = [];
  for (const doc of (await db().collection("members").get()).docs) {
    const d = doc.data() || {}, name = plainName(d);
    if (inGuild && !inGuild.has(keyOf(name))) continue; // people who have left don't hold titles
    ms.push({ id: doc.id, name: name.slice(0, 41), cls: String(d.cls || "").slice(0, 12), hk: +((d.armory || {}).hk) || 0,
      gear: gearScore(d), profs: d.profs || {} });
  }
  const boards = [["hk", m => m.hk], ["gear", m => m.gear], ...TITLE_PROFS.map(p => ["p:" + p, m => +m.profs[p] || 0])];
  const old = cur.holders || {}, holders = {}, log = Array.isArray(cur.log) ? cur.log.slice() : [], first = !cur.holders;
  for (const [k, get] of boards) {
    const rows = ms.map(m => [m, get(m)]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]);
    const lead = rows.length > 1 && rows[0][1] > rows[1][1] ? rows[0][0] : null;
    if (!lead) continue;
    const was = old[k];
    if (was && was.id === lead.id) holders[k] = { ...was, name: lead.name, cls: lead.cls };
    else {
      holders[k] = { id: lead.id, name: lead.name, cls: lead.cls, since: now };
      // The very first run just notes who holds what; it isn't news.
      if (!first) log.push({ at: now, k, to: { id: lead.id, name: lead.name, cls: lead.cls }, from: was ? { name: was.name, cls: was.cls } : null });
    }
  }
  if (!first && JSON.stringify(holders) === JSON.stringify(old)) return;
  await ref.set({ holders, log: log.slice(-60), at: now });
}
// Streaks: how many days in a row each character has been seen in game. The armory says when a character last logged out;
// when that lands on a new day (Perth time), their streak grows by one if the last day counted was the day before, or
// starts again at 1. guild/streaks = { rows: { <id>: { n, last: "2026-11-13" } } }. The site shows it while `last` is today or yesterday.
async function saveStreaks() {
  const ref = db().doc("guild/streaks"), cur = (await ref.get()).data() || {}, rows = { ...(cur.rows || {}) };
  const dayOf = iso => { const t = Date.parse(iso || ""); return t ? new Date(t + 8 * 36e5).toISOString().slice(0, 10) : ""; };
  const next = d => new Date(Date.parse(d + "T00:00:00Z") + 864e5).toISOString().slice(0, 10);
  const prev = d => new Date(Date.parse(d + "T00:00:00Z") - 864e5).toISOString().slice(0, 10);
  const docs = (await db().collection("members").get()).docs;
  let changed = false; const ids = new Set();
  // The first time only: work out streaks so far from what the site already knows. A day counts when the armory showed
  // something new that day (a level, an item, a skill-up, a kill milestone) or the daily snapshot changed across it.
  // It can only undercount: a day spent playing with nothing new to show isn't seen.
  // One allowance, for characters added in launch week (5 to 11 November): if the run of days is unbroken as far back as
  // their history goes, and that history either starts within a day of when they were added or has been cut off at its
  // 40-line limit, the streak is counted from the day they were added. That's an inference, not a record.
  const LOOK_BACK = 2, LAUNCH_DAY = "2026-11-05", LAUNCH_END = "2026-11-12";
  if ((+cur.backfill || 0) < LOOK_BACK) {
    const days = ((await db().doc("guild/records").get()).data() || {}).days || {}, keys = Object.keys(days).sort();
    const game = /^(Reached |Equipped |Got |Trained )| reached (Apprentice|Journeyman|Expert|Artisan)$/;
    for (const doc of docs) {
      const d = doc.data() || {}, on = new Set();
      for (const j of Array.isArray(d.journey) ? d.journey : []) if (j && game.test(String(j.t || ""))) { const k = dayOf(j.at); if (k) on.add(k); }
      // Each snapshot is taken early in its day, so a change between two of them happened on the earlier day.
      for (let i = 0; i + 1 < keys.length; i++) {
        const a = days[keys[i]][doc.id], b = days[keys[i + 1]][doc.id];
        if (a && b && next(keys[i]) === keys[i + 1] && JSON.stringify(a) !== JSON.stringify(b)) on.add(keys[i]);
      }
      const seen = dayOf((d.armory || {}).updated); if (seen) on.add(seen);
      if (!on.size) continue;
      const sorted = [...on].sort(), last = sorted.pop(), first = sorted[0] || last; let n = 1, k = prev(last);
      while (on.has(k)) { n++; k = prev(k); }
      const start = next(k), made = dayOf(d.createdAt), from = made && made < LAUNCH_DAY ? LAUNCH_DAY : made;
      const full = (Array.isArray(d.journey) ? d.journey : []).length >= 40;
      if (from && from < LAUNCH_END && start === first && from < start && (full || next(from) === start))
        n += Math.round((Date.parse(start + "T00:00:00Z") - Date.parse(from + "T00:00:00Z")) / 864e5);
      const was = rows[doc.id];
      if (!was || was.last < last || (was.last === last && (+was.n || 0) < n)) { rows[doc.id] = { n, last }; changed = true; }
    }
    changed = true;
  }
  for (const doc of docs) {
    ids.add(doc.id);
    const day = dayOf(((doc.data() || {}).armory || {}).updated), was = rows[doc.id];
    if (!day || (was && was.last >= day)) continue;
    rows[doc.id] = { n: was && next(was.last) === day ? (+was.n || 0) + 1 : 1, last: day }; changed = true;
  }
  // Days the guild scribe saw each character online. Together with the run already counted, this fills days the
  // armory missed (no logout, or nothing new to show), so streaks are exact for anyone the scribe has seen.
  const sdays = ((await db().doc("guild/scribe").get()).data() || {}).days || {};
  for (const [id, list] of Object.entries(sdays)) {
    if (!ids.has(id) || !Array.isArray(list) || !list.length) continue;
    const was = rows[id], on = new Set(list);
    if (was && was.last) { let k = was.last; for (let j = 0; j < (+was.n || 0); j++) { on.add(k); k = prev(k); } }
    const last = [...on].sort().pop(); let n = 1, k = prev(last);
    while (on.has(k)) { n++; k = prev(k); }
    if (!was || was.last < last || (was.last === last && (+was.n || 0) < n)) { rows[id] = { n, last }; changed = true; }
  }
  for (const id of Object.keys(rows)) if (!ids.has(id)) { delete rows[id]; changed = true; }
  if (changed) await ref.set({ rows, backfilled: true, backfill: LOOK_BACK, at: new Date().toISOString() });
}
/* ---------- The guild scribe (an in-game addon's saved file, uploaded by an officer) ---------- */
// The addon (addon/BloodAndTearsScribe) reads the in-game guild list while someone plays and the game saves what it noted
// to a .lua file. An officer uploads that file; this reads it (as data: it is never run), matches names to characters
// on the site and keeps what the site uses in guild/scribe:
//   members { <id>: { last, zone, gone } }   days { <id>: ["2026-11-13", ...] }   hours { "2026-11-13 21": <online> }
//   raids { "<day> <zone>": { day, zone, ids: [...] } }   events [ { at, what, id?, name } ]   at, by, up
// The days feed the streaks. Recipes from the uploader's own characters go on those characters as `recipes`.
function parseLuaSaved(text) {
  let i = 0; const s = String(text || "");
  const ws = () => { for (;;) {
    while (i < s.length && /\s/.test(s[i])) i++;
    if (s.startsWith("--[[", i)) { const e = s.indexOf("]]", i); i = e < 0 ? s.length : e + 2; continue; }
    if (s.startsWith("--", i)) { while (i < s.length && s[i] !== "\n") i++; continue; }
    break; } };
  const fail = m => { throw new Error(m + " near character " + i); };
  const str = () => { const q = s[i++]; let o = "";
    while (i < s.length && s[i] !== q) { let c = s[i++];
      if (c === "\\") { c = s[i++]; const map = { n: "\n", t: "\t", r: "\r", "\\": "\\", '"': '"', "'": "'", "\n": "\n" };
        if (/[0-9]/.test(c)) { let d = c; while (d.length < 3 && /[0-9]/.test(s[i])) d += s[i++]; c = String.fromCharCode(+d); } else c = map[c] ?? c; }
      o += c; if (o.length > 5000) fail("string too long"); }
    i++; return o; };
  let depth = 0, count = 0;
  const val = () => { ws(); const c = s[i];
    if (c === "{") { if (++depth > 12) fail("too deeply nested"); i++; const obj = {}, arr = []; let isArr = true, n = 1;
      for (;;) { ws(); if (s[i] === "}") { i++; break; }
        if (++count > 200000) fail("too big");
        let key;
        if (s[i] === "[") { i++; ws(); key = s[i] === '"' || s[i] === "'" ? str() : num(); ws(); if (s[i++] !== "]") fail("expected ]"); ws(); if (s[i++] !== "=") fail("expected ="); isArr = false; }
        else if (/[A-Za-z_]/.test(s[i])) { const st = i; while (/[\w]/.test(s[i])) i++; const id = s.slice(st, i); ws();
          if (s[i] === "=") { i++; key = id; isArr = false; } else { i = st; key = n++; } }
        else key = n++;
        const v = val(); if (typeof key === "number" && isArr) arr.push(v); obj[key] = v;
        ws(); if (s[i] === "," || s[i] === ";") i++; }
      depth--; return isArr && arr.length ? arr : obj; }
    if (c === '"' || c === "'") return str();
    if (s.startsWith("true", i)) { i += 4; return true; }
    if (s.startsWith("false", i)) { i += 5; return false; }
    if (s.startsWith("nil", i)) { i += 3; return null; }
    return num(); };
  const num = () => { const m = /^-?(0x[0-9a-fA-F]+|\d+\.?\d*(e[-+]?\d+)?|\.\d+)/.exec(s.slice(i, i + 40)); if (!m) fail("unexpected text"); i += m[0].length; return Number(m[0]); };
  const out = {};
  for (;;) { ws(); if (i >= s.length) break;
    const st = i; while (/[\w]/.test(s[i])) i++; const name = s.slice(st, i); if (!name) fail("expected a name"); ws();
    if (s[i++] !== "=") fail("expected ="); out[name] = val(); }
  return out;
}
const isDay = d => /^\d{4}-\d{2}-\d{2}$/.test(d), isHour = h => /^\d{4}-\d{2}-\d{2} \d{2}$/.test(h);
const short = (v, n) => String(v ?? "").slice(0, n);
exports.scribeUpload = onCall({ region: REGION, maxInstances: 1, timeoutSeconds: 120 }, async req => {
  if (!req.auth) throw new HttpsError("unauthenticated", "Open the site first.");
  return scribeUploadAs(req.auth.uid, String((req.data && req.data.text) || ""));
});
// Who may upload: officers and the guild scribes the officers picked.
async function canScribe(uid) {
  const off = (await db().doc("guild/officers").get()).data() || {};
  return (off.uids || []).includes(uid) || (off.scribeUids || []).includes(uid);
}
// The upload itself, shared by the site's upload button (scribeUpload) and the helper on a scribe's computer (scribeAuto).
// The scribe's loot notes, oldest first: the newest 200 ordinary drops and the newest 400 rare or better. Good gear is kept
// longer because the site uses the note to show when it was looted, even if it's only put on weeks later.
function keepLoot(list) {
  const good = x => +x.item.q >= 3, keep = new Set([...list.filter(good).slice(-400), ...list.filter(x => !good(x)).slice(-200)]);
  return list.filter(x => keep.has(x));
}
async function scribeUploadAs(uid, text) {
  if (!(await canScribe(uid))) throw new HttpsError("permission-denied", "Only officers and guild scribes can upload the scribe file.");
  if (!text || text.length > 3e6) throw new HttpsError("invalid-argument", "That file is empty or too big.");
  if (/SlashCmdList|local ADDON|CreateFrame\(/.test(text) || !/^\s*BloodAndTearsScribeDB\s*=\s*\{/m.test(text)) throw new HttpsError("invalid-argument", /SlashCmdList|local ADDON|CreateFrame\(/.test(text)
    ? "That's the addon itself, not its notes. Upload the one in WTF\\Account\\<account>\\SavedVariables instead." : "That isn't the scribe file. Look in WTF\\Account\\<account>\\SavedVariables.");
  let sv; try { sv = parseLuaSaved(text).BloodAndTearsScribeDB; } catch (e) { throw new HttpsError("invalid-argument", "That doesn't look like the scribe file: " + e.message); }
  if (!sv || typeof sv !== "object" || !sv.members) throw new HttpsError("invalid-argument", "That doesn't look like the scribe file (BloodAndTearsScribe.lua).");
  // Only Blood and Tears' notes. The addon writes its guild next to the list it reads, so a file without one is refused too.
  if (!sv.guild) throw new HttpsError("failed-precondition", "That file doesn't say which guild it's from. Play on your Blood and Tears character for a few minutes, log out and try again.");
  if (keyOf(sv.guild).replace(/ /g, "-") !== GUILD_SLUG) throw new HttpsError("failed-precondition", `That file is from ${short(sv.guild, 40)}, not Blood and Tears.`);
  // Match the addon's character names to the site's characters. Opted-out names are skipped.
  const opt = ((await db().doc("guild/optout").get()).data() || {}).names || {};
  const byName = new Map(), docs = [], dataOf = new Map();
  for (const coll of ["members", "alts"]) for (const d of (await db().collection(coll).get()).docs) {
    const k = keyOf(plainName(d.data() || {})); if (!byName.has(k)) byName.set(k, { coll, id: d.id }); docs.push(d); dataOf.set(coll + "/" + d.id, d.data() || {}); }
  const ref = db().doc("guild/scribe"), cur = (await ref.get()).data() || {};
  const members = { ...(cur.members || {}) }, days = { ...(cur.days || {}) }, hours = { ...(cur.hours || {}) }, raids = { ...(cur.raids || {}) };
  const iso = t => (+t > 1e9 ? new Date(+t * 1000).toISOString() : "");
  // Several scribes upload, and someone can come back after weeks away: an older file never overwrites newer notes.
  const fileAt = iso(sv.at), stale = !!(cur.at && fileAt && fileAt < cur.at);
  let matched = 0; const unknown = [], levelled = [], upNow = new Date().toISOString();
  for (const [name, m] of Object.entries(sv.members || {})) {
    const k = keyOf(name); if (opt[k]) continue;
    const hit = byName.get(k); if (!hit) { if (m && !m.gone) unknown.push(short(name, 40)); continue; }
    if (!m || typeof m !== "object") continue;
    matched++;
    const was = members[hit.id] || {}, last = iso(m.last);
    members[hit.id] = { last: last && (!was.last || last > was.last) ? last : (was.last || ""), zone: m.zone && !(was.zone && was.last && last < was.last) ? short(m.zone, 60) : (was.zone || ""), gone: stale && was.last ? !!was.gone : !!m.gone };
    const set = new Set([...(days[hit.id] || []), ...Object.keys(m.days || {}).filter(isDay)]);
    days[hit.id] = [...set].sort().slice(-60);
    // Levels: the scribe often sees a ding before the armory does (the armory only updates after a logout). When its
    // level is higher than the site's, add "Reached level N" to the character's history, timed from when the scribe
    // first saw each new level (or this upload, if it didn't note a time). The armory only ever raises a level, so it
    // won't log the same ding again when it catches up. The Hall of Firsts reads this history.
    const d = dataOf.get(hit.coll + "/" + hit.id), have = Math.max(1, Math.min(60, +(d && d.level) || 1)), lv = Math.max(1, Math.min(60, Math.floor(+m.level || 0)));
    // The addon's own record of when it saw each level (it keeps them all), into the lasting level log.
    if (d && m.ups && typeof m.ups === "object") {
      const ups = Object.entries(m.ups).map(([l, t]) => { let at = iso(t); if (at && at > upNow) at = upNow; if (at && d.createdAt && at < d.createdAt) at = d.createdAt; return [+l, at]; })
        .filter(([l]) => +l <= lv);
      const lvl = withLv(d.lvlog, ups); if (lvl) { await db().doc(`${hit.coll}/${hit.id}`).set({ lvlog: lvl }, { merge: true }); d.lvlog = lvl; }
    }
    if (d && lv > have) {
      const journey = Array.isArray(d.journey) ? d.journey.slice() : [], upTimes = m.ups && typeof m.ups === "object" ? m.ups : {};
      const has = new Set(journey.map(j => j && j.t));
      for (let l = have + 1; l <= lv; l++) { const t = "Reached level " + l; if (has.has(t)) continue;
        // A time from the scribe, kept between when the site first had the character and now.
        let at = iso(upTimes[l]) || upNow; if (at > upNow) at = upNow; if (d.createdAt && at < d.createdAt) at = d.createdAt;
        journey.push({ t, at, from: l - 1, via: "scribe" }); }
      journey.sort((a, b) => String(b.at || "").localeCompare(String(a.at || "")));
      await db().doc(`${hit.coll}/${hit.id}`).set({ level: lv, journey: journey.slice(0, 40), ...(withLv(d.lvlog, lvFromJourney(journey)) ? { lvlog: withLv(d.lvlog, lvFromJourney(journey)) } : {}) }, { merge: true });
      levelled.push(short(name, 40) + " " + have + " → " + lv);
    }
  }
  const hourCut = new Date(Date.now() + 8 * 36e5 - 42 * 864e5).toISOString().slice(0, 13).replace("T", " ");
  for (const [h, n] of Object.entries(sv.hours || {})) if (isHour(h) && +n >= 0 && +n < 1000 && h >= hourCut) hours[h] = Math.max(+hours[h] || 0, +n);
  for (const h of Object.keys(hours)) if (h < hourCut) delete hours[h];
  // Names from the group and loot messages: in Forever the game often gives only the first part of a two-part name
  // ("Fashion" for Fashion Cop), so match it to the one guild list name that starts with it.
  const guildList = Object.keys(sv.members || {});
  const who = n => { if (!n || opt[keyOf(n)]) return null; const hit = byName.get(keyOf(n)); if (hit) return hit;
    const full = guildList.filter(x => keyOf(x).startsWith(keyOf(n) + " ")); return full.length === 1 && !opt[keyOf(full[0])] ? byName.get(keyOf(full[0])) || null : null; };
  const idsOf = w => [...new Set(Object.keys(w || {}).map(who).filter(Boolean).map(x => x.id))];
  for (const [key, r] of Object.entries(sv.raids || {})) {
    if (!r || !isDay(r.day)) continue;
    const ids = idsOf(r.who);
    const k = short(r.day + " " + short(r.zone, 60), 80), old = raids[k];
    raids[k] = { day: r.day, zone: short(r.zone, 60) || "Raid", ids: [...new Set([...((old && old.ids) || []), ...ids])] };
  }
  for (const k of Object.keys(raids).sort().slice(0, -60)) delete raids[k];
  // Dungeon runs (who was in the group inside a dungeon, per dungeon per day), boss kills and good loot inside
  // dungeons and raids. The site turns them into Dungeon Passport stamps, feed lines and loot.
  const runs = { ...(cur.runs || {}) }, added = { runs: 0, kills: 0, loot: 0, events: 0 };
  for (const r of Object.values(sv.runs || {})) {
    if (!r || !isDay(r.day) || !r.zone) continue;
    const ids = idsOf(r.who); if (!ids.length) continue;
    const k = short(r.day + " " + short(r.zone, 60), 80), old = runs[k];
    if (!old) added.runs++;
    runs[k] = { day: r.day, zone: short(r.zone, 60), ids: [...new Set([...((old && old.ids) || []), ...ids])] };
  }
  for (const k of Object.keys(runs).sort().slice(0, -200)) delete runs[k];
  // Timed dungeon runs (scribe 0.22.0): from going in to the last boss, for Records' Fastest clears. Runs first seen
  // after a login inside the dungeon ("late") have no real start, so they're left out. Two scribes timing the same run
  // keep the one with more bosses (then the quicker).
  const clears = Array.isArray(cur.clears) ? cur.clears.slice() : [];
  for (const c of Array.isArray(sv.clears) ? sv.clears : Object.values(sv.clears || {})) {
    if (!c || c.late || !c.zone || !(+c.t0 > 1e9) || !(+c.t1 > +c.t0)) continue;
    const secs = Math.round(+c.t1 - +c.t0), n = Math.max(0, Math.min(40, Math.floor(+c.n || 0)));
    if (secs < 60 || secs > 6 * 3600 || !n) continue;
    const ids = idsOf(c.who); if (!ids.length) continue;
    const zone = short(c.zone, 60), at = iso(c.t0), same = clears.findIndex(x => x.zone === zone && Math.abs(Date.parse(x.at) - Date.parse(at)) < 9e5);
    const row = { at, zone, secs, n, ids };
    if (same < 0) clears.push(row);
    else { const o = clears[same]; row.ids = [...new Set([...(o.ids || []), ...ids])];
      if (n > o.n || (n === o.n && secs < o.secs)) clears[same] = row; else clears[same] = { ...o, ids: row.ids }; }
  }
  clears.sort((a, b) => (a.at < b.at ? -1 : 1));
  // Time in each zone (scribe 0.7+): minutes per guildie per zone per day, for the Records map. Stored by character id;
  // guildies the site doesn't know are added up under "_". The addon keeps adding to today's numbers, so re-uploads take
  // the larger figure instead of adding. Days over two months old are folded into zonesOld (all-time totals); uploads
  // only touch the last 45 days, so a folded day is never counted twice.
  const zones = { ...(cur.zones || {}) }, zonesOld = { ...(cur.zonesOld || {}) };
  const dayAgo = n => new Date(Date.now() + 8 * 36e5 - n * 864e5).toISOString().slice(0, 10);
  const zoneTake = dayAgo(45), zoneFold = dayAgo(60);
  let zoneDays = 0;
  for (const [day, zs] of Object.entries(sv.zones || {})) {
    if (!isDay(day) || day < zoneTake || !zs || typeof zs !== "object") continue;
    const into = { ...(zones[day] || {}) }; let any = false;
    for (const [zone, ppl] of Object.entries(zs).slice(0, 200)) {
      const zn = short(zone, 60); if (!zn || !ppl || typeof ppl !== "object") continue;
      const got = {};
      for (const [n, mins] of Object.entries(ppl)) {
        const v = Math.min(1440, +mins || 0); if (!(v > 0) || opt[keyOf(n)]) continue;
        const hit = who(n), k = hit ? hit.id : "_"; got[k] = (got[k] || 0) + v;
      }
      if (!Object.keys(got).length) continue;
      const was = { ...(into[zn] || {}) };
      for (const [k, v] of Object.entries(got)) was[k] = Math.round(Math.max(+was[k] || 0, v) * 10) / 10;
      into[zn] = was; any = true;
    }
    if (any) { zones[day] = into; zoneDays++; }
  }
  for (const day of Object.keys(zones)) if (day < zoneFold) {
    for (const [zone, ppl] of Object.entries(zones[day] || {})) { const o = { ...(zonesOld[zone] || {}) };
      for (const [k, v] of Object.entries(ppl || {})) o[k] = Math.round(((+o[k] || 0) + (+v || 0)) * 10) / 10; zonesOld[zone] = o; }
    delete zones[day];
  }
  // Two scribes in the same group note the same kill, drop or join a second or so apart, so close matches count once.
  const near = (a, b, secs) => Math.abs(Date.parse(a) - Date.parse(b)) <= secs * 1000;
  const kills = Array.isArray(cur.kills) ? cur.kills.slice() : [], seenK = new Set(kills.map(x => x.at + "|" + x.boss));
  for (const x of Array.isArray(sv.kills) ? sv.kills : Object.values(sv.kills || {})) {
    if (!x || !x.boss) continue; const at = iso(x.t), boss = short(x.boss, 60), sig = at + "|" + boss;
    if (!at || seenK.has(sig)) continue; seenK.add(sig);
    const ids = idsOf(x.who), same = kills.find(k => k.boss === boss && near(k.at, at, 120) && k.ids.some(i => ids.includes(i)));
    if (same) { same.ids = [...new Set([...same.ids, ...ids])]; continue; }
    if (ids.length) { kills.push({ at, boss, zone: short(x.zone, 60), ids }); added.kills++; }
  }
  kills.sort((a, b) => (a.at < b.at ? -1 : 1));
  let newGood = false;
  const loot = Array.isArray(cur.loot) ? cur.loot.slice() : [], seenL = new Set(loot.map(x => x.at + "|" + x.id + "|" + x.item.id));
  const oldLoot = loot.slice();
  for (const x of Array.isArray(sv.loot) ? sv.loot : Object.values(sv.loot || {})) {
    if (!x || !x.name || !(+x.id > 0) || !(+x.q >= 2)) continue;
    const hit = who(x.who), at = iso(x.t); if (!hit || !at) continue;
    const sig = at + "|" + hit.id + "|" + String(x.id); if (seenL.has(sig)) continue; seenL.add(sig);
    if (oldLoot.some(o => o.id === hit.id && o.item.id === String(+x.id) && near(o.at, at, 10))) continue;
    added.loot++;
    loot.push({ at, id: hit.id, item: { id: String(+x.id), q: Math.min(7, +x.q), name: short(x.name, 120) }, zone: short(x.zone, 60) });
    if (+x.q >= 3) newGood = true;
  }
  loot.sort((a, b) => (a.at < b.at ? -1 : 1));
  // Joins and leaves for the feed, without repeats.
  const events = Array.isArray(cur.events) ? cur.events.slice() : [], seenE = new Set(events.map(e => e.at + "|" + e.what + "|" + keyOf(e.name)));
  for (const e of Array.isArray(sv.events) ? sv.events : []) {
    if (!e || !["joined", "left", "removed"].includes(e.what) || !e.who || opt[keyOf(e.who)]) continue;
    const at = iso(e.t), sig = at + "|" + e.what + "|" + keyOf(e.who); if (!at || seenE.has(sig)) continue; seenE.add(sig);
    if (events.some(o => o.what === e.what && keyOf(o.name) === keyOf(e.who) && near(o.at, at, 300))) continue;
    const hit = byName.get(keyOf(e.who));
    events.push({ at, what: e.what, name: short(e.who, 40), ...(hit ? { id: hit.id } : {}) }); added.events++;
  }
  events.sort((a, b) => (a.at < b.at ? -1 : 1));
  // Recipes: the uploader's own characters, plus guildies whose own scribes shared theirs over the addon channel (0.10.0).
  // Several scribes can carry the same list, so a list only replaces the one on the site when it was read more recently.
  let recipeChars = 0;
  // In Forever the game's own "who am I" gives only the first part of a two-part name ("Baz" for Baz Zil), so match on
  // that when it points to exactly one character in the scribe's guild list.
  const listed = Object.keys(sv.members || {});
  const ownChar = name => { if (byName.get(keyOf(name))) return byName.get(keyOf(name));
    const full = listed.filter(n => keyOf(n).startsWith(keyOf(name) + " ")); return full.length === 1 ? byName.get(keyOf(full[0])) : null; };
  for (const [name, profs] of Object.entries(sv.recipes || {})) {
    const hit = ownChar(name); if (!hit || opt[keyOf(name)] || !profs || typeof profs !== "object") continue;
    const rec = {};
    const have = ((await db().doc(`${hit.coll}/${hit.id}`).get()).data() || {}).recipes || {};
    for (const [p, v] of Object.entries(profs)) {
      const list = Array.isArray(v && v.list) ? v.list : [], at = iso(v && v.at) || new Date().toISOString(), k = short(p, 40);
      if (list.length && !(have[k] && have[k].at && have[k].at > at)) rec[k] = { at, list: list.map(x => short(x, 80)).slice(0, 800) };
    }
    if (Object.keys(rec).length) { await db().doc(`${hit.coll}/${hit.id}`).set({ recipes: rec }, { merge: true }); recipeChars++; }
  }
  // Dungeons players marked as done on the addon's Dungeons tab (Scribe 0.10.4), per character: they stamp the
  // passport on the site. A character in this file replaces its own list (so an unmark sticks); others are kept.
  const stamps = { ...(cur.stamps || {}) };
  for (const [name, ds] of Object.entries(sv.stamps || {})) {
    const hit = ownChar(name); if (!hit || opt[keyOf(name)] || !ds || typeof ds !== "object") continue;
    const o = {};
    for (const [d, t] of Object.entries(ds)) { const at = iso(t); if (at && Object.keys(o).length < 60) o[short(d, 60)] = at; }
    stamps[hit.id] = o;
  }
  // Time played at each level (scribe 0.22.0), per character, for level pace on character pages. Opted-out names skipped.
  let playedChars = 0;
  for (const [name, p] of Object.entries(sv.played || {})) {
    const hit = ownChar(name); if (!hit || opt[keyOf(name)] || !p || typeof p !== "object") continue;
    const d = dataOf.get(hit.coll + "/" + hit.id) || {}, have = d.played && typeof d.played === "object" ? d.played : {}, out = { ...have };
    for (const [l, t] of Object.entries(p)) { const lv = Math.floor(+l), v = Math.floor(+t); if (lv >= 1 && lv <= 60 && v >= 0 && v < 1e8) out[lv] = v; }
    if (JSON.stringify(out) !== JSON.stringify(have)) { await db().doc(`${hit.coll}/${hit.id}`).set({ played: out }, { merge: true }); playedChars++; }
  }
  await ref.set({ clears: clears.slice(-300), stamps, members, days, hours, raids, runs, zones, zonesOld, kills: kills.slice(-300), loot: keepLoot(loot), events: events.slice(-200), at: stale ? cur.at : fileAt || new Date().toISOString(), by: short((sv.by && listed.filter(n => keyOf(n).startsWith(keyOf(sv.by) + " ")).length === 1 ? listed.find(n => keyOf(n).startsWith(keyOf(sv.by) + " ")) : sv.by), 40), up: new Date().toISOString() });
  await saveStreaks().catch(err => logger.warn("streaks", err.message));
  if (levelled.length || newGood) await updateFirsts().catch(err => logger.warn("firsts", err.message));
  // New levels and recipe lists reach the addon's site data straight away, not at the next hourly rebuild.
  if (levelled.length || recipeChars) await buildSiteData().catch(err => logger.warn("site data", err.message));
  return { matched, added, unknown: unknown.slice(0, 20), unknownN: unknown.length, raids: Object.keys(sv.raids || {}).length, recipeChars, levelled: levelled.slice(0, 20),
    runs: Object.keys(sv.runs || {}).length, zoneDays, kills: (Array.isArray(sv.kills) ? sv.kills : Object.values(sv.kills || {})).length };
}
async function syncAll() {
  let n = 0, changed = 0; const missing = [];
  await moveAlts().catch(err => logger.warn("moving alts", err.message));
  const roster = await syncRoster();
  await updateOfficers().catch(err => logger.warn("officers", err.message));
  for (const coll of ["members", "alts"]) {
    const snap = await db().collection(coll).get();
    for (const d of snap.docs) {
      try { const r = await syncChar(coll, d.id, d.data()); n++; if (r && (r.changed || []).length) changed++; if (r && !r.found) missing.push(plainName(d.data()).slice(0, 41)); }
      catch (e) { logger.warn("armory sync failed", d.id, e.message); }
      await new Promise(r => setTimeout(r, 400)); // be gentle with Blizzard's site
    }
  }
  await updateFirsts().catch(err => logger.warn("firsts", err.message));
  await saveRecordsDay().catch(err => logger.warn("records", err.message));
  await saveWeekRecap().catch(err => logger.warn("recaps", err.message));
  await saveTitles().catch(err => logger.warn("titles", err.message));
  await saveStreaks().catch(err => logger.warn("streaks", err.message));
  await buildSiteData().catch(err => logger.warn("site data", err.message));
  const now = new Date().toISOString(), prev = (await db().doc("guild/armory").get()).data() || {};
  // Remember when the guild list was last read, and say so if it couldn't be (Blizzard may have changed their site).
  // missing: characters the armory had no page for this time (new, under level 10, or renamed), so the roster can say so.
  await db().doc("guild/armory").set({ at: now, checked: n, changed, missing: missing.slice(0, 20), missingN: missing.length, roster: roster ? { ...roster, at: now } : { ...(prev.roster || {}), error: now } });
  return { checked: n, changed, roster };
}
// Every hour, check everyone.
exports.armorySyncAll = onSchedule({ schedule: "every 1 hours", timeZone: "Australia/Perth", region: REGION, timeoutSeconds: 540, memory: "512MiB" }, syncAll);
// "Sync" buttons: one character ({coll, id}) or everyone ({all: true}). Anyone on the site can use them,
// with a short cooldown so the button can't hammer Blizzard's site.
exports.armorySync = onCall({ region: REGION, maxInstances: 2, timeoutSeconds: 300, memory: "512MiB" }, async req => {
  if (!req.auth) throw new HttpsError("unauthenticated", "Open the site first.");
  const now = Date.now();
  if (req.data && req.data.all) {
    // Moving old alts over is quick, so it happens even when the armory check is on cooldown.
    const moved = await moveAlts().catch(err => { logger.warn("moving alts", err.message); return 0; });
    const last = (await db().doc("guild/armory").get()).data();
    if (last && last.at && now - Date.parse(last.at) < 10 * 60 * 1000) return { all: true, skipped: true, at: last.at, moved };
    await db().doc("guild/armory").set({ at: new Date().toISOString(), running: true }, { merge: true });
    return { all: true, ...(await syncAll()) };
  }
  const coll = req.data && req.data.coll === "alts" ? "alts" : "members", id = String((req.data && req.data.id) || "").slice(0, 60);
  const snap = await db().doc(`${coll}/${id}`).get();
  if (!snap.exists) throw new HttpsError("not-found", "Character not found.");
  const d = snap.data();
  if (d.armory && d.armory.at && now - Date.parse(d.armory.at) < 60 * 1000) return { found: true, level: d.level, changed: [], recent: true };
  const r = await syncChar(coll, id, d);
  await updateFirsts().catch(err => logger.warn("firsts", err.message));
  return r;
});

// While Discord is off, these aren't deployed at all, so deploys don't need the Discord secrets.
if (!DISCORD_ON) for (const k of ["newMember", "memberChanged", "altChanged", "dailyDigest"]) delete exports[k];

// The Discord raid bot (functions/raidbot.js). Switched off with RAIDBOT.on there; while it's off none of it is deployed.
const raidbot = require("./raidbot")({ db, REGION, SITE, logger });
for (const k of ["raidbotInteractions", "linkDiscord", "raidbotPlan", "raidbotAnswer", "raidbotTick", "raidHelperSync"]) if (raidbot[k]) exports[k] = raidbot[k];

// Warcraft Logs (functions/wcl.js): boss damage, healing and deaths for the site. Off until WCL.on there.
const wclMod = require("./wcl")({ db, REGION, logger });
if (wclMod.wclSync) exports.wclSync = wclMod.wclSync;

// Character link previews for Discord (functions/card.js): bloodandtears.web.app/c/<name> and its card picture.
exports.charCard = require("./card")({ db, REGION, SITE, logger, onRequest, keyOf, plainName, gearScore, SITE_CLASS_SKILLS, pvpRankName }).charCard;

// Guild summary (bloodandtears.web.app/guild): a plain page with no JavaScript, so AI chats and other simple readers
// can see the guild. The main site builds itself with JavaScript and reads the database after a silent sign-in,
// which a plain fetch can't do. Only the public basics go here: names, levels, classes, races, roles, specs, guild
// ranks, professions, title holders, and Hall of Firsts. Nothing about devices, owners, feedback,
// site use, Discord, recipes, gear or notes. Opted-out characters are already deleted, so they never show.
// Cached for 10 minutes at the edge, so readers rarely start the function.
exports.guildSummary = onRequest({ region: REGION, maxInstances: 1, timeoutSeconds: 30, memory: "256MiB" }, async (req, res) => {
  if (req.method !== "GET" && req.method !== "HEAD") { res.status(405).send("Use GET."); return; }
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const day = s => (s ? String(s).slice(0, 10) : "");
  const [mSnap, aSnap, rosterD, firstsD, titlesD] = await Promise.all([
    db().collection("members").get(), db().collection("alts").get(),
    db().doc("guild/roster").get(), db().doc("guild/firsts").get(), db().doc("guild/titles").get()]);
  const roster = (rosterD.data() || {}).members, inGuild = Array.isArray(roster) && roster.length ? new Map(roster.map(x => [keyOf(x && x.name), x])) : null;
  const mains = mSnap.docs.map(d => ({ id: d.id, ...d.data() })), byId = new Map(mains.map(m => [m.id, m]));
  const alts = aSnap.docs.map(d => ({ id: d.id, ...d.data(), isAlt: true }));
  const all = [...mains, ...alts];
  const rows = all.filter(m => !inGuild || inGuild.has(keyOf(plainName(m))))
    .sort((a, b) => (+b.level || 0) - (+a.level || 0) || plainName(a).localeCompare(plainName(b)));
  // One character's page: ?c=<name>, e.g. ?c=clark-clark.
  const slug = s => keyOf(s).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const want = String((req.query && req.query.c) || "").slice(0, 60);
  if (want) {
    const m = rows.find(x => slug(plainName(x)) === slug(want));
    res.set("Cache-Control", "public, max-age=300, s-maxage=600"); res.set("X-Robots-Tag", "noindex");
    if (!m) { res.status(404).set("Content-Type", "text/html; charset=utf-8").send(`<!DOCTYPE html><p>No guildie called ${esc(want)}. <a href="?">Back to the guild</a></p>`); return; }
    res.set("Content-Type", "text/html; charset=utf-8");
    res.send(characterPage(m, { esc, day, byId, alts: m.isAlt ? [] : alts.filter(a => a.owner === m.id), slug, rank: inGuild && (inGuild.get(keyOf(plainName(m))) || {}).rank }));
    return;
  }
  const profsOf = m => Object.entries(m.profs || {}).filter(([p, v]) => !SITE_CLASS_SKILLS.has(p) && +v > 0)
    .sort((x, y) => +y[1] - +x[1]).map(([p, v]) => `${p} ${+v | 0}`).join(", ");
  const html = [];
  html.push(`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">`,
    `<meta name="robots" content="noindex"><title>Blood and Tears guild summary</title>`,
    `<style>body{font:15px/1.45 system-ui,sans-serif;max-width:1000px;margin:1rem auto;padding:0 1rem;background:#140608;color:#eee}a{color:#e8b86b}table{border-collapse:collapse;width:100%;margin:.5rem 0 1.5rem}th,td{text-align:left;padding:.25rem .5rem;border-bottom:1px solid #4a1a1f;vertical-align:top}th{color:#e8b86b}</style></head><body>`,
    `<h1>Blood and Tears</h1>`,
    `<p>A Horde guild on WoW Forever. This is a plain summary of the guild website <a href="${SITE}">${SITE.replace("https://", "")}</a>, updated from the armory every hour. Generated ${esc(new Date().toISOString().slice(0, 16).replace("T", " "))} UTC. Click a name for that character's gear, talents, stats and professions.</p>`);
  const sixty = rows.filter(m => +m.level >= 60).length;
  html.push(`<h2>Roster (${rows.length} characters, ${mains.filter(m => rows.includes(m)).length} mains, ${sixty} at level 60)</h2>`,
    `<table><thead><tr><th>Name</th><th>Level</th><th>Class</th><th>Race</th><th>Role</th><th>Guild rank</th><th>Professions</th><th>Alt of</th></tr></thead><tbody>`);
  for (const m of rows) {
    const g = inGuild && inGuild.get(keyOf(plainName(m))), main = m.isAlt ? byId.get(m.owner) : null;
    const role = [m.spec, m.role, m.role2].filter(Boolean).join(" / ");
    html.push(`<tr><td><a href="?c=${slug(plainName(m))}">${esc(plainName(m))}</a></td><td>${+m.level || 1}</td><td>${esc(m.cls)}</td><td>${esc(m.race)}</td><td>${esc(role)}</td><td>${esc(g && g.rank)}</td><td>${esc(profsOf(m))}</td><td>${esc(main ? plainName(main) : "")}</td></tr>`);
  }
  html.push(`</tbody></table>`);
  const TITLE_NAME = { hk: "Most honourable kills", gear: "Best gear" };
  const holders = Object.entries((titlesD.data() || {}).holders || {});
  if (holders.length) {
    html.push(`<h2>Title holders</h2><table><thead><tr><th>Title</th><th>Holder</th><th>Since</th></tr></thead><tbody>`);
    for (const [k, v] of holders) html.push(`<tr><td>${esc(TITLE_NAME[k] || (k.startsWith("p:") ? "Top " + k.slice(2) : k))}</td><td>${esc(v.name)} (${esc(v.cls)})</td><td>${esc(day(v.since))}</td></tr>`);
    html.push(`</tbody></table>`);
  }
  const FIRST_NAME = { lv10: "First to level 10", lv20: "First to 20", lv30: "First to 30", lv40: "First to 40", lv50: "First to 50", lv60: "First to 60",
    blue: "First blue item", epic: "First epic item", pvp: "First PvP rank", hk100: "First to 100 honourable kills", prof300: "First profession at 300" };
  const firsts = Object.entries((firstsD.data() || {}).list || {}).filter(([, v]) => v && v.name);
  if (firsts.length) {
    html.push(`<h2>Hall of Firsts</h2><table><thead><tr><th>First</th><th>Who</th><th>When</th><th>Detail</th></tr></thead><tbody>`);
    for (const [k, v] of firsts.sort((a, b) => String(a[1].at).localeCompare(String(b[1].at))))
      html.push(`<tr><td>${esc(FIRST_NAME[k] || k)}</td><td>${esc(v.name)}${v.cls ? " (" + esc(v.cls) + ")" : ""}</td><td>${v.by ? "by " : ""}${esc(day(v.at))}</td><td>${esc((v.item && v.item.name) || v.note || "")}</td></tr>`);
    html.push(`</tbody></table>`);
  }
  html.push(`</body></html>`);
  res.set("Cache-Control", "public, max-age=300, s-maxage=600");
  res.set("Content-Type", "text/html; charset=utf-8");
  res.set("X-Robots-Tag", "noindex");
  res.send(html.join("\n"));
});

// A character's page for the guild summary: gear, talents, stats, professions, PvP and level pace, all from the armory.
const GEAR_ORDER = ["Head", "Neck", "Shoulder", "Back", "Chest", "Shirt", "Tabard", "Wrist", "Hands", "Waist", "Legs", "Feet", "Finger 1", "Finger 2",
  "Trinket 1", "Trinket 2", "Main hand", "Off hand", "Ranged"];
const Q_NAME = ["Poor", "Common", "Uncommon", "Rare", "Epic", "Legendary", "Artifact", "Heirloom"];
function characterPage(m, { esc, day, byId, alts, slug, rank }) {
  const a = m.armory || {}, name = plainName(m), main = m.isAlt ? byId.get(m.owner) : null, h = [];
  const hms = t => { t = +t || 0; const d = Math.floor(t / 86400), hr = Math.floor(t % 86400 / 3600), mi = Math.floor(t % 3600 / 60); return (d ? d + "d " : "") + hr + "h " + mi + "m"; };
  h.push(`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">`,
    `<meta name="robots" content="noindex"><title>${esc(name)}: Blood and Tears</title>`,
    `<style>body{font:15px/1.45 system-ui,sans-serif;max-width:1000px;margin:1rem auto;padding:0 1rem;background:#140608;color:#eee}a{color:#e8b86b}table{border-collapse:collapse;width:100%;margin:.5rem 0 1.5rem}th,td{text-align:left;padding:.25rem .5rem;border-bottom:1px solid #4a1a1f;vertical-align:top}th{color:#e8b86b}</style></head><body>`,
    `<p><a href="?">← Blood and Tears guild summary</a></p>`,
    `<h1>${esc(name)}</h1>`,
    `<p>Level ${+m.level || 1} ${esc(m.race || "")} ${esc(m.cls || "")}${m.spec ? ", " + esc(m.spec) + " spec" : ""}. Role: ${esc([m.role, m.role2].filter(Boolean).join(" / "))}.`,
    `${rank ? " Guild rank: " + esc(rank) + "." : ""}${a.ilvl ? " Average item level " + (+a.ilvl) + "." : ""}${a.gender ? " " + esc(a.gender) + "." : ""}`,
    `${main ? ` Alt of <a href="?c=${slug(plainName(main))}">${esc(plainName(main))}</a>.` : ""}`,
    `${alts.length ? " Alts: " + alts.map(x => `<a href="?c=${slug(plainName(x))}">${esc(plainName(x))}</a> (${+x.level || 1} ${esc(x.cls || "")})`).join(", ") + "." : ""}</p>`,
    `<p>Armory data checked ${esc(day(a.at))}${a.updated ? ", last logged out " + esc(day(a.updated)) : ""}.${a.url && /^https:\/\//.test(a.url) ? ` <a href="${esc(a.url)}">Armory page</a>.` : ""}</p>`);
  const gear = m.gear || {}, slots = [...GEAR_ORDER.filter(k => gear[k]), ...Object.keys(gear).filter(k => !GEAR_ORDER.includes(k))];
  if (slots.length) {
    h.push(`<h2>Gear</h2><table><thead><tr><th>Slot</th><th>Item</th><th>Quality</th><th>Item level</th></tr></thead><tbody>`);
    for (const k of slots) { const g = gear[k] || {};
      h.push(`<tr><td>${esc(k)}</td><td>${/^\d+$/.test(String(g.id || "")) ? `<a href="https://www.wowhead.com/forever/item=${g.id}">${esc(g.name || "Item " + g.id)}</a>` : esc(g.name)}</td><td>${esc(Q_NAME[+g.q] || "")}</td><td>${+g.il || ""}</td></tr>`); }
    h.push(`</tbody></table>`);
  } else h.push(`<h2>Gear</h2><p>The armory hasn't shown this character's gear yet.</p>`);
  const trees = Array.isArray(a.talents) ? a.talents : [];
  if (trees.length) {
    h.push(`<h2>Talents (${trees.map(t => `${esc(t.name)} ${+t.points || 0}`).join(" / ")})</h2>`);
    for (const t of trees) {
      h.push(`<h3>${esc(t.name)}: ${+t.points || 0} points${t.active ? " (active)" : ""}</h3><table><thead><tr><th>Talent</th><th>Rank</th><th>What it does</th></tr></thead><tbody>`);
      for (const x of t.talents || []) h.push(`<tr><td>${esc(x.name)}</td><td>${+x.rank || 1}</td><td>${esc(x.desc)}</td></tr>`);
      h.push(`</tbody></table>`);
    }
  }
  const st = a.stats && typeof a.stats === "object" ? Object.entries(a.stats) : [];
  if (st.length) {
    h.push(`<h2>Stats</h2><table><tbody>`);
    for (const [k, v] of st) h.push(`<tr><td>${esc(k.replace(/-/g, " "))}</td><td>${esc(Array.isArray(v) ? v.join(" – ") : v)}</td></tr>`);
    h.push(`</tbody></table>`);
  }
  const profs = Object.entries(m.profs || {}).filter(([p, v]) => !SITE_CLASS_SKILLS.has(p) && +v > 0);
  if (profs.length) {
    h.push(`<h2>Professions</h2><table><thead><tr><th>Profession</th><th>Skill</th><th>Trained to</th></tr></thead><tbody>`);
    for (const [p, v] of profs.sort((x, y) => +y[1] - +x[1])) { const mx = +((a.profMax || {})[p]) || 0;
      h.push(`<tr><td>${esc(p)}</td><td>${+v | 0}</td><td>${mx ? mx + " (" + (RANK_BY_MAX[mx] || "") + ")" : ""}</td></tr>`); }
    h.push(`</tbody></table>`);
  }
  if (a.hk !== undefined) h.push(`<h2>PvP</h2><p>${+a.hk || 0} lifetime honourable kills.${+a.rank ? " " + esc(pvpRankName(+a.rank)) + "." : ""}</p>`);
  const played = m.played && typeof m.played === "object" ? Object.entries(m.played).map(([l, t]) => [+l, +t]).filter(x => x[0] > 0).sort((x, y) => x[0] - y[0]) : [];
  if (played.length) {
    h.push(`<h2>Time played on reaching each level</h2><table><thead><tr><th>Level</th><th>/played</th></tr></thead><tbody>`);
    for (const [l, t] of played) h.push(`<tr><td>${l}</td><td>${hms(t)}</td></tr>`);
    h.push(`</tbody></table>`);
  }
  h.push(`</body></html>`);
  return h.join("\n");
}
