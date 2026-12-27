// Raid Helper gives each sign-up's Discord account number. The site only needs to know that it's the same person each
// time, so they're saved under a made-up ID instead: the same one every time, and impossible to work out without the
// secret key (serverKeys/discord, made by the server, which the rules let nobody read).
const RAW_UID = /^\d{5,25}$/;
const hideUid = (key, uid) => (RAW_UID.test(uid) ? "d" + crypto.createHmac("sha256", key).update(String(uid)).digest("hex").slice(0, 24) : String(uid || ""));
const hideSignups = (key, events) => (events || []).map(e => ({ ...e, signups: (e.signups || []).map(u => ({ ...u, uid: hideUid(key, u.uid) })) }));
// Officers' links from a Discord person to a character. One still under a number was saved most recently (by a page
// that was already open), so it wins over the same person's hidden one.
const hideLinks = (key, links) => { const l = Object.entries(links || {}), raw = l.filter(([k]) => RAW_UID.test(k));
  return raw.length ? Object.fromEntries([...l.filter(([k]) => !RAW_UID.test(k)), ...raw.map(([k, v]) => [hideUid(key, k), v])]) : null; };
// People tagged in an event's description come through as their account number too.
const noTags = t => String(t || "").replace(/<@!?\d+>/g, "").replace(/ {2,}/g, " ").trim();

// ---------- Raid bot for the guild Discord ----------
// Works entirely inside Discord, so the Guild Master can run raid nights without ever opening the website:
//   /raidplan new | edit | cancel   plan a raid night, change it or call it off; /raidplan post puts one already
//                                   planned on the website into this channel (people with Manage Events by default;
//                                   the Guild Master can change who in Server Settings → Integrations)
//   Going / Maybe / Can't buttons    one post per raid night, edited in place as people answer
//   /raid next | signups | link      private answers (only the person who asked sees them)
// Nobody needs the website or a sign-in to answer. The first time someone taps Going, a private message offers
// class and role menu (optional, remembered after that). People who want to can link their site character with
// /raid link; then their taps also count as their site sign-up.
// The site reads the same data: raid nights planned in Discord are raidPlans/ like the site's, and Discord answers
// are in raidDiscord/<plan id> (names and roles only, readable on the site).
//
// No pings or mentions, ever (the Guild Master's rule, 11 Dec 2026): every message tells Discord not to notify
// anyone (allowed_mentions: none), and private replies are only seen by the person who tapped. There are no
// reminders or role pings; they were taken out so they can't be turned on by accident.
//
// Nothing here runs until RAIDBOT.on is true: while it's off, none of these functions are deployed and no bot
// token is asked for. To switch it on, see "Discord raid bot" in the README.
const RAIDBOT = {
  on: false,          // switched off 12 Dec 2026: the guild uses Raid Helper; the site reads its events (raidHelperSync)
  test: true,         // test mode: raid nights and answers go in test_raidPlans, test_raidDiscord and test_discordPosts,
                      // so nothing shows on the live site and site sign-ups aren't touched. Set false for the real guild.
  appId: "1580765749117583393",          // Discord Developer Portal → your app → General Information → Application ID
  publicKey: "214cd0c3b6430107519bb9576ad25afd77dc9f8ff173e56d6c86c78720f1071f",      // same page → Public Key
  channelId: "",      // optional: where raid nights planned on the website get posted. Ones planned with
                      // /raidplan new are posted in the channel the command was used in, so this can stay empty.
};
// Raid Helper (the guild's current sign-up bot): its events can show on the site's Raids page. Works on its own,
// with or without the raid bot. Needs the Discord server's ID here and a Raid Helper API key (a server admin types
// /apikey in Discord; saved with the "Set the server keys" button as RAIDHELPER_KEY). Empty: off.
const RAIDHELPER = { serverId: "363258337736785921", channels: ["wowf-signup", "wowf-raidchat", "wowf-logs"] };  // the guild's Discord server (12 Dec 2026)
// The bot token is a Firebase secret (never in the code): the "Set the server keys" button in GitHub Actions sets it.

const { onRequest, onCall, HttpsError } = require("firebase-functions/v2/https");
const { onDocumentWritten } = require("firebase-functions/v2/firestore");
const { onSchedule } = require("firebase-functions/v2/scheduler");
const { defineSecret } = require("firebase-functions/params");
const crypto = require("crypto");

// Collections the bot writes, kept apart in test mode.
const C = n => (RAIDBOT.test ? "test_" : "") + n;
// Same as RAIDS in public/index.html: name, size and the group we aim for.
const RAIDS = [["Barrow Deeps", 10, { Tank: 2, Healer: 3, DPS: 5 }], ["Hyjal Summit", 20, { Tank: 3, Healer: 5, DPS: 12 }],
  ["Onyxia's Lair", 40, { Tank: 5, Healer: 10, DPS: 25 }]];
const ROLES = ["Tank", "Healer", "DPS"];
const ROLE_ICON = { Tank: "🛡️", Healer: "✚", DPS: "⚔️" };
const raidKey = n => String(n).toLowerCase().replace(/[^a-z]/g, "");
const raidByKey = k => RAIDS.find(r => raidKey(r[0]) === k);
// Answers, as Raid Helper has them. Late counts as going; Bench means "take me if there's room"; maybe shows as Tentative.
const ANSWERS = { going: "Going", late: "Late", maybe: "Tentative", bench: "Bench", no: "Can't" };
const AMULET_ID = "16309";
// Onyxia attunement: the Drakefire Amulet, once the armory has seen it worn (same rule as the site).
const hasAmulet = m => Object.values(m.gear || {}).some(g => g && (String(g.id) === AMULET_ID || /drakefire amulet/i.test(g.name || ""))) ||
  !!(m.gearSeen && typeof m.gearSeen === "object" && m.gearSeen[AMULET_ID]) || (Array.isArray(m.journey) ? m.journey : []).some(j => j && /drakefire amulet/i.test(j.t || ""));
// A small mark after a name: their level while under 60, and for Onyxia ✓ (amulet seen) or ⚠ (not yet).
const readyTag = (m, raid) => !m ? "" : (+m.level || 0) < 60 ? ` (${m.level || "?"})` : /onyxia/.test(raid || "") ? (hasAmulet(m) ? " ✓" : " ⚠") : "";
// Class and role, picked once from a menu the first time someone taps Going (remembered after that).
// DPS also say melee or ranged (classes that can be either get both choices).
const CLASS_ROLES = { Warrior: ["Tank", "DPS"], Paladin: ["Tank", "Healer", "DPS"], Hunter: ["DPS"], Rogue: ["DPS"], Priest: ["Healer", "DPS"],
  Shaman: ["Healer", "DPS"], Mage: ["DPS"], Warlock: ["DPS"], Druid: ["Tank", "Healer", "DPS"] };
const REACHES = { Warrior: ["Melee"], Paladin: ["Melee"], Rogue: ["Melee"], Hunter: ["Ranged"], Mage: ["Ranged"], Warlock: ["Ranged"], Priest: ["Ranged"],
  Shaman: ["Melee", "Ranged"], Druid: ["Melee", "Ranged"] };
const REACH_ICON = { Melee: "🗡️", Ranged: "🏹" };
// [class, role, reach] for each menu choice: "Druid · Melee DPS", "Priest · Healer"...
const PICKS = Object.entries(CLASS_ROLES).flatMap(([c, rs]) => rs.flatMap(r => (r === "DPS" ? REACHES[c].map(x => [c, r, x]) : [[c, r, ""]])));
const pickOk = (c, r, x) => PICKS.some(p => p[0] === c && p[1] === r && p[2] === (x || ""));
// Time zones for /raidplan (the guild plays from Canada and both coasts of Australia). Each person's last pick is remembered.
const ZONES = [["Perth", "Australia/Perth"], ["Adelaide", "Australia/Adelaide"], ["Brisbane", "Australia/Brisbane"],
  ["Sydney / Melbourne", "Australia/Sydney"], ["Canada Pacific (Vancouver)", "America/Vancouver"], ["Canada Mountain (Edmonton)", "America/Edmonton"],
  ["Canada Central (Winnipeg)", "America/Winnipeg"], ["Canada Eastern (Toronto)", "America/Toronto"], ["Canada Atlantic (Halifax)", "America/Halifax"]];
// Raid nights count as coming up until six hours after they start (same as the site).
const LIVE_MS = 6 * 36e5;
// Discord commands: bump CMD_VERSION after changing them and the next tick registers them again.
const CMD_VERSION = 7;
const MANAGE_EVENTS = String(1n << 33n);
// Discord lists required options first, so on /raidplan new "repeat" sits right after date and time.
const repeatOpt = req => ({ type: 3, name: "repeat", description: "Just this once, or every week at the same time", required: req,
  choices: [{ name: "Just once", value: "once" }, { name: "Every week", value: "weekly" }] });
const whenOpts = req => [
  { type: 3, name: "date", description: "e.g. Sat, tomorrow, 13 Dec or 13/12", required: req },
  { type: 3, name: "time", description: "Start time, e.g. 7:30pm or 19:30", required: req },
  repeatOpt(req),
  { type: 3, name: "zone", description: "Your time zone (remembered after the first time)", choices: ZONES.map(([n, z]) => ({ name: n, value: z })) },
  { type: 3, name: "note", description: "Optional, e.g. Bring flasks", max_length: 200 }];
const nightOpt = { type: 3, name: "night", description: "Which raid night", required: true, autocomplete: true };
const COMMANDS = [{
  name: "raid", description: "Blood and Tears raid nights", type: 1, dm_permission: false,
  options: [
    { type: 1, name: "next", description: "Raid nights coming up, and your answer" },
    { type: 1, name: "signups", description: "Who's signed up for a raid on the guild site", options: [
      { type: 3, name: "raid", description: "Which raid", required: true, choices: RAIDS.map(([n]) => ({ name: n, value: raidKey(n) })) }] },
    { type: 1, name: "link", description: "Optional: link your Discord to your character on the guild site", options: [
      { type: 3, name: "character", description: "Your character (start typing its name)", autocomplete: true }] },
    { type: 1, name: "unlink", description: "Stop showing as your linked character" },
  ],
}, {
  name: "char", description: "Show a guildie's character card", type: 1, dm_permission: false,
  options: [{ type: 3, name: "name", description: "Character (start typing)", required: true, autocomplete: true },
    { type: 5, name: "share", description: "Show it in the channel (no pings) instead of just to you" }],
}, {
  name: "raidplan", description: "Plan, change or call off a raid night", type: 1, dm_permission: false, default_member_permissions: MANAGE_EVENTS,
  options: [
    { type: 1, name: "new", description: "Plan a raid night and post it here", options: [
      { type: 3, name: "raid", description: "Which raid", required: true, choices: RAIDS.map(([n]) => ({ name: n, value: raidKey(n) })) }, ...whenOpts(true)] },
    { type: 1, name: "edit", description: "Change a raid night's day, time, repeat or note", options: [nightOpt, ...whenOpts(false)] },
    { type: 1, name: "cancel", description: "Call off a raid night", options: [nightOpt,
      { type: 5, name: "stop_repeating", description: "For a weekly raid: stop it for good, not just this week" }] },
    { type: 1, name: "groups", description: "Balanced groups of 5 from who's going", options: [nightOpt,
      { type: 5, name: "share", description: "Post the groups in the channel (no pings) instead of just showing you" }] },
    { type: 1, name: "post", description: "Post a raid night already planned on the guild site, here", options: [nightOpt] },
  ],
}];

// Stop names and notes turning into Discord formatting or pings.
const clean = s => String(s || "").replace(/([\\*_~`|>#\[\]()])/g, "\\$1").replace(/@/g, "@\u200b");
const nameOf = m => (m ? ((m.first ? `${m.first} ${m.last || ""}`.trim() : m.char) || "Someone") : "Someone");
// Names compared loosely: "Drekka" matches "Drekka Stormcall" (first word), case and accents ignored.
const nkey = s => String(s || "").toLowerCase().normalize("NFD").replace(/[^a-z]/g, "");
const nameKeys = m => [...new Set([m.first, m.char, nameOf(m), String(m.char || "").split(" ")[0]].map(nkey).filter(Boolean))];
const cut = (s, n) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
const userOf = i => (i.member && i.member.user) || i.user || {};
const dname = i => { const u = userOf(i); return String((i.member && i.member.nick) || u.global_name || u.username || "Someone").slice(0, 40); };
// Discord answers are kept under a scrambled key, so the site never sees Discord account numbers. Anyone can work this
// one out from a number they already have, so the rules keep raidDiscord closed. Use hideUid before opening it again.
const keyFor = uid => crypto.createHash("sha256").update("bt-raid:" + uid).digest("hex").slice(0, 20);

// ---------- Days and times ----------
// Minutes a zone is ahead of UTC at a moment.
function zoneOffset(t, tz) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" })
    .formatToParts(new Date(t)).map(x => [x.type, x.value]));
  return Math.round((Date.UTC(+p.year, p.month - 1, +p.day, +p.hour % 24, +p.minute) - Math.floor(t / 6e4) * 6e4) / 6e4);
}
// A wall-clock time in a zone, as a moment.
function zonedTime(y, mo, d, hh, mm, tz) {
  const guess = Date.UTC(y, mo - 1, d, hh, mm);
  let t = guess - zoneOffset(guess, tz) * 6e4;
  const again = guess - zoneOffset(t, tz) * 6e4; if (again !== t) t = again;
  return t;
}
// The date and clock in a zone for a moment: [year, month, day, weekday 0 Sun, hour, minute].
function zoneParts(t, tz) {
  const d = new Date(t + zoneOffset(t, tz) * 6e4);
  return [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), d.getUTCDay(), d.getUTCHours(), d.getUTCMinutes()];
}
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
// "Sat", "tomorrow", "13 Dec", "Dec 13", "13/12", "2026-12-13" → [y, m, d] in that zone, or null.
function parseDate(s, tz, now = Date.now()) {
  s = String(s || "").trim().toLowerCase().replace(/,/g, " ").replace(/\s+/g, " ");
  const [ty, tm, td, tw] = zoneParts(now, tz), day = n => { const x = new Date(Date.UTC(ty, tm - 1, td + n)); return [x.getUTCFullYear(), x.getUTCMonth() + 1, x.getUTCDate()]; };
  if (/^(today|tonight)$/.test(s)) return day(0);
  if (/^(tomorrow|tmrw|tmr)$/.test(s)) return day(1);
  const wd = DAYS.findIndex(d => s.replace(/^(this|next) /, "").startsWith(d));
  if (wd >= 0 && /^((this|next) )?[a-z]+$/.test(s)) return day(((wd - tw + 7) % 7) + (s.startsWith("next ") && wd === tw ? 7 : 0));
  let y = null, m = null, d = null, x;
  if ((x = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/))) [y, m, d] = [+x[1], +x[2], +x[3]];
  else if ((x = s.match(/^(\d{1,2})[\/.](\d{1,2})(?:[\/.](\d{2,4}))?$/))) [d, m, y] = [+x[1], +x[2], x[3] ? (+x[3] < 100 ? 2000 + +x[3] : +x[3]) : null];
  else if ((x = s.match(/^(?:[a-z]+ )?(\d{1,2})(?:st|nd|rd|th)? ([a-z]{3,})(?: (\d{4}))?$/))) [d, m, y] = [+x[1], MONTHS.indexOf(x[2].slice(0, 3)) + 1, x[3] ? +x[3] : null];
  else if ((x = s.match(/^(?:[a-z]+ )?([a-z]{3,}) (\d{1,2})(?:st|nd|rd|th)?(?: (\d{4}))?$/))) [m, d, y] = [MONTHS.indexOf(x[1].slice(0, 3)) + 1, +x[2], x[3] ? +x[3] : null];
  else return null;
  if (!(m >= 1 && m <= 12 && d >= 1 && d <= 31)) return null;
  if (!y) { y = ty; if (Date.UTC(y, m - 1, d) < Date.UTC(ty, tm - 1, td) - 7 * 864e5) y++; }
  const check = new Date(Date.UTC(y, m - 1, d)); if (check.getUTCDate() !== d) return null;
  return [y, m, d];
}
// "7:30pm", "7pm", "19:30", "1930", "noon" → [hour, minute], or null.
function parseTime(s) {
  s = String(s || "").trim().toLowerCase().replace(/\s+/g, "").replace(/\./g, ":");
  if (s === "noon" || s === "midday") return [12, 0];
  if (s === "midnight") return [0, 0];
  const x = s.match(/^(\d{1,2})(?::?(\d{2}))?(am|pm|a|p)?$/); if (!x) return null;
  let h = +x[1]; const mm = x[2] ? +x[2] : 0, ap = x[3] ? x[3][0] : "";
  if (mm > 59 || h > 23 || (ap && (h < 1 || h > 12))) return null;
  if (ap === "p" && h < 12) h += 12; if (ap === "a" && h === 12) h = 0;
  return [h, mm];
}
const zoneName = tz => (ZONES.find(z => z[1] === tz) || ["Perth"])[0];
// "Onyxia's Lair · Sun 13 Dec, 10:00 am Perth", plus how many are going and the note when given (for pickers).
function nightLabel(p, tz, going, withNote) {
  const R = raidByKey(p.raid), t = Date.parse(p.at);
  const when = new Date(t).toLocaleString("en-AU", { timeZone: tz, weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).replace(/^(\w+),/, "$1");
  return cut([`${R ? R[0] : p.raid} · ${when} ${zoneName(tz)}`, going != null ? `${going} going` : "", withNote && p.note ? p.note : ""].filter(Boolean).join(" · "), 100);
}
const jump = (i, post) => (post && post.msg && i.guild_id ? ` https://discord.com/channels/${i.guild_id}/${post.ch}/${post.msg}` : "");

// ---------- Checking a request really came from Discord ----------
// Discord signs every interaction with the app's key (Ed25519). Node can check that itself, so no extra packages.
const ED_PREFIX = Buffer.from("302a300506032b6570032100", "hex"); // DER wrapper for a raw 32-byte Ed25519 public key
function verified(publicKeyHex, sigHex, timestamp, rawBody) {
  try {
    if (!/^[0-9a-f]{64}$/i.test(publicKeyHex || "") || !/^[0-9a-f]{128}$/i.test(sigHex || "") || !timestamp) return false;
    const key = crypto.createPublicKey({ key: Buffer.concat([ED_PREFIX, Buffer.from(publicKeyHex, "hex")]), format: "der", type: "spki" });
    return crypto.verify(null, Buffer.concat([Buffer.from(String(timestamp)), Buffer.from(rawBody || "")]), key, Buffer.from(sigHex, "hex"));
  } catch (e) { return false; }
}

// ---------- The raid night post ----------
// Who's in: Going and Late, by role, first come first served up to the raid's group (want); anyone past a role's limit
// goes to the bench automatically, alongside those who picked Bench.
function lineUp(plan, who) {
  const R = raidByKey(plan.raid), want = R ? R[2] : null;
  const ins = [...who.going, ...who.late].sort((a, b) => a.at.localeCompare(b.at));
  const byRole = { Tank: [], Healer: [], DPS: [] }, noRole = [], full = [];
  for (const x of ins) { if (!ROLES.includes(x.role)) { noRole.push(x); continue; } (want && byRole[x.role].length >= want[x.role] ? full : byRole[x.role]).push(x); }
  return { R, want, byRole, noRole, full, bench: [...who.bench, ...full.map(x => ({ ...x, full: true }))].sort((a, b) => a.at.localeCompare(b.at)) };
}
// Balanced groups of 5 from who's in: tanks spread first, then healers, then melee, ranged and the rest, each going to
// the group with the fewest of that kind (then the fewest people). A starting point for the raid leader, not a rule.
function groupsText(plan, L) {
  const R = raidByKey(plan.raid), ppl = [...L.byRole.Tank, ...L.byRole.Healer, ...L.byRole.DPS.filter(x => x.reach === "Melee"),
    ...L.byRole.DPS.filter(x => x.reach === "Ranged"), ...L.byRole.DPS.filter(x => !REACH_ICON[x.reach]), ...L.noRole];
  if (!ppl.length) return "Nobody's going yet, so there are no groups to make.";
  const kind = x => (x.role === "DPS" ? x.reach || "DPS" : x.role || "?"), n = Math.ceil(ppl.length / 5), groups = Array.from({ length: n }, () => []);
  for (const x of ppl) {
    const open = groups.filter(g => g.length < 5), score = g => g.filter(y => kind(y) === kind(x)).length * 10 + g.length;
    open.sort((a, b) => score(a) - score(b))[0].push(x);
  }
  const tag = x => (x.role === "DPS" ? (x.reach ? x.reach.toLowerCase() : "DPS") : x.role ? x.role.toLowerCase() : "no role");
  return [`**Groups for ${R ? R[0] : "the raid"}** (${ppl.length} going; benched people left out)`,
    ...groups.map((g, j) => `**${j + 1}.** ` + g.map(x => `${clean(x.name)} (${x.cls ? x.cls + " " : ""}${tag(x)})`).join(", "))].join("\n").slice(0, 1990);
}
// who: { going, late, maybe, bench, no: [{name, role, cls, reach, tag, at}] }; role and cls may be "" if not picked.
function postBody(plan, who, site, state) {
  const R = raidByKey(plan.raid) || [plan.raid || "Raid night", 0, null];
  const t = Math.floor(Date.parse(plan.at) / 1000), L = lineUp(plan, who), want = L.want;
  const done = state === "done", cancelled = state === "cancelled";
  const nm = x => clean(x.name) + (x.tag || "") + (who.late.includes(x) ? " ⏰" : "");
  const list = (l, n, f = nm) => (l.length ? cut(l.map(f).join(", "), n) : "—");
  // Within a role, people are grouped by class: "**Priest** Mogra, Vexa". DPS: melee first, then ranged.
  const byClass = l => {
    if (!l.length) return "—";
    const g = new Map(); for (const x of l) { const c = CLASS_ROLES[x.cls] ? x.cls : "", k = (x.role === "DPS" && REACH_ICON[x.reach] ? x.reach : "") + "|" + c; g.set(k, [...(g.get(k) || []), x]); }
    const order = k => ({ Melee: 0, Ranged: 1 }[k.split("|")[0]] ?? 2);
    return cut([...g].sort((a, b) => order(a[0]) - order(b[0]) || (a[0].split("|")[1] ? 0 : 1) - (b[0].split("|")[1] ? 0 : 1) || b[1].length - a[1].length)
      .map(([k, xs]) => { const [rc, c] = k.split("|"); return (rc ? REACH_ICON[rc] + " " : "") + (c ? `**${c}** ` : "") + xs.map(nm).join(", "); }).join("\n"), 1000);
  };
  const reachCount = ["Melee", "Ranged"].map(x => [x, L.byRole.DPS.filter(p => p.reach === x).length]).filter(x => x[1]);
  const fields = ROLES.map(r => ({
    name: `${ROLE_ICON[r]} ${r === "DPS" ? "DPS" : r + "s"} ${L.byRole[r].length}${want ? " / " + want[r] : ""}` +
      (r === "DPS" && reachCount.length ? ` (${reachCount.map(([x, n]) => n + " " + x.toLowerCase()).join(", ")})` : ""),
    value: byClass(L.byRole[r]), inline: true,
  }));
  if (L.noRole.length) fields.push({ name: `Going, no role picked ${L.noRole.length}`, value: list(L.noRole, 1000), inline: false });
  if (L.bench.length) fields.push({ name: `🪑 Bench ${L.bench.length}`, value: list(L.bench, 1000, x => nm(x) + (x.full ? ` (${x.role === "DPS" ? "DPS" : x.role.toLowerCase()}s full)` : "")), inline: false });
  if (who.maybe.length) fields.push({ name: `Tentative ${who.maybe.length}`, value: list(who.maybe, 1000), inline: false });
  if (who.no.length) fields.push({ name: `Can't ${who.no.length}`, value: list(who.no, 1000), inline: false });
  const inCount = ROLES.reduce((n, r) => n + L.byRole[r].length, 0) + L.noRole.length, lateIn = who.late.filter(x => !L.full.includes(x)).length;
  const short = want ? ROLES.filter(r => L.byRole[r].length < want[r]).map(r => { const n = want[r] - L.byRole[r].length; return `${n} ${r === "DPS" ? "DPS" : r.toLowerCase() + (n === 1 ? "" : "s")}`; }) : [];
  const lines = [`<t:${t}:F> · <t:${t}:R>`];
  if (plan.note) lines.push(clean(cut(String(plan.note), 300)));
  lines.push("", `**${inCount} going**${R[1] ? " of " + R[1] : ""}${lateIn ? ` (${lateIn} late)` : ""} · ${who.maybe.length} tentative · ${L.bench.length} bench · ${who.no.length} can't`);
  if (!done && !cancelled && short.length) lines.push(`Still need ${short.join(", ")}`);
  const day = new Date(Date.parse(plan.at)).toLocaleDateString("en-AU", { timeZone: "Australia/Perth", weekday: "short", day: "numeric", month: "short" }).replace(",", "");
  const title = `${R[0]} · ${day}`;
  const legend = /onyxia/.test(plan.raid || "") ? " ✓ attuned · ⚠ no amulet seen yet · (52) level." : " (52) level ·";
  const embed = {
    title: cancelled ? `~~${title}~~ (called off)` : title + (done ? " (finished)" : ""),
    description: lines.join("\n"),
    color: cancelled ? 0x555555 : 0xb8282a,
    fields: cancelled ? [] : fields,
    footer: { text: done || cancelled ? "Blood and Tears" : `Tap to answer, and again to change it. ⏰ late ·${legend}${plan.by ? " Planned by " + plan.by + "." : ""}${plan.repeat ? " Repeats weekly." : ""}` },
  };
  if (!RAIDBOT.test) embed.url = `${site}/#raids/night/${plan.id}`;
  const buttons = done || cancelled ? [] : [{ type: 1, components: [
    { type: 2, style: 3, label: "Going", custom_id: `rsvp:${plan.id}:going` },
    { type: 2, style: 1, label: "Late", custom_id: `rsvp:${plan.id}:late` },
    { type: 2, style: 2, label: "Tentative", custom_id: `rsvp:${plan.id}:maybe` },
    { type: 2, style: 2, label: "Bench", custom_id: `rsvp:${plan.id}:bench` },
    { type: 2, style: 4, label: "Can't", custom_id: `rsvp:${plan.id}:no` },
  ] }];
  return { embeds: [embed], components: buttons, allowed_mentions: { parse: [] } };
}
// The private class and role menu (one pick).
const picker = (planId, cur) => [{ type: 1, components: [{ type: 3, custom_id: `pick:${planId}`, placeholder: "Your class and role",
  options: PICKS.map(([c, r, x]) => ({ label: `${c} · ${x ? x + " " : ""}${r}`, value: `${c}|${r}|${x}`, default: !!cur && cur.cls === c && cur.role === r && (cur.reach || "") === x })) }] }];

// /char: a character card from the roster (armory data): level, race, class, spec, role, professions, best gear,
// Onyxia attunement and a link to their page on the site.
const Q_NAME = ["Poor", "Common", "Uncommon", "Rare", "Epic", "Legendary"];
function charCard(m, site) {
  const gear = Object.values(m.gear || {}).filter(g => g && g.name).sort((a, b) => (b.q || 0) - (a.q || 0) || (b.il || 0) - (a.il || 0)).slice(0, 4);
  const profs = Object.entries(m.profs || {}).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`);
  const a = m.armory || {}, url = `${site}/#char/members/${m.id}`;
  const fields = [];
  if (profs.length) fields.push({ name: "Professions", value: cut(profs.join(" · "), 1000), inline: false });
  if (gear.length) fields.push({ name: "Best gear", value: cut(gear.map(g => `${clean(g.name)} (${Q_NAME[g.q] || "Item"}${g.il ? ", " + g.il : ""})`).join("\n"), 1000), inline: false });
  if ((+m.level || 0) >= 60) fields.push({ name: "Onyxia", value: hasAmulet(m) ? "✓ Amulet seen" : "⚠ No amulet seen yet", inline: true });
  if (a.hk) fields.push({ name: "Honourable kills", value: String(a.hk), inline: true });
  return {
    title: nameOf(m), url, color: 0xb8282a,
    description: [`Level ${m.level || "?"} ${[m.race, m.cls].filter(Boolean).join(" ")}`, [m.spec, m.role].filter(Boolean).join(" · ")].filter(Boolean).join("\n"),
    fields, ...(/^https:\/\/render\.worldofwarcraft\.com\//.test(a.avatar || "") ? { thumbnail: { url: a.avatar } } : {}),
    footer: { text: "From the armory · Blood and Tears" },
  };
}

module.exports = function raidbot({ db, REGION, SITE, logger }) {
  const out = { postBody, verified, parseDate, parseTime, zonedTime, groupsText, lineUp, charCard, RAIDBOT, COMMANDS };
  if (/^\d{5,25}$/.test(RAIDHELPER.serverId)) {
    const RH_KEY = defineSecret("RAIDHELPER_KEY");
    // Every 30 minutes: copy Raid Helper events into guild/raidhelper (upcoming, with every sign-up) and
    // guild/raidhelperPast (the last 90 days, for attendance and raid recaps). Read-only: nothing is ever posted.
    const discordKey = async () => { const ref = db().doc("serverKeys/discord");
      return db().runTransaction(async t => { let key = (await t.get(ref)).get("key"); if (!key) { key = crypto.randomBytes(32).toString("hex"); t.set(ref, { key, at: new Date().toISOString() }); } return key; }); };
    // Swaps any account numbers already saved (sign-ups and officers' links, all at once so they keep matching).
    const hideSaved = key => db().runTransaction(async t => {
      const evs = ["guild/raidhelper", "guild/raidhelperPast"].map(p => db().doc(p)), lref = db().doc("guild/discordLinks");
      const [up, past, ln] = await t.getAll(...evs, lref);
      for (const d of [up, past]) if ((d.get("events") || []).some(e => (e.signups || []).some(u => RAW_UID.test(u.uid)))) t.update(d.ref, { events: hideSignups(key, d.get("events")) });
      const links = hideLinks(key, ln.get("links")); if (links) t.update(lref, { links });
    });
    out.raidHelperSync = onSchedule({ schedule: "every 30 minutes", timeZone: "Australia/Perth", region: REGION, timeoutSeconds: 60, secrets: [RH_KEY] }, async () => {
      // First, so it happens even when Raid Helper can't be reached.
      const idKey = await discordKey(); await hideSaved(idKey);
      const now = Math.floor(Date.now() / 1000), headers = { authorization: RH_KEY.value().trim(), IncludeSignUps: "true", Page: "1", StartTimeFilter: String(now - 90 * 86400), "user-agent": "BloodAndTearsGuildSite/1.0" };
      let res = null;
      for (const v of ["v3", "v4"]) { res = await fetch(`https://raid-helper.dev/api/${v}/servers/${RAIDHELPER.serverId}/events`, { headers }); if (res.ok) break; }
      if (!res.ok) { logger.error(`Raid Helper said ${res.status}`, (await res.text()).slice(0, 300)); return; }
      const j = await res.json().catch(() => ({}));
      const got = (Array.isArray(j.postedEvents) ? j.postedEvents : Array.isArray(j.events) ? j.events : Array.isArray(j) ? j : []).filter(e => e && +e.startTime);
      // Only the WoW Forever channels count (Clark, 12 Dec 2026). If Raid Helper doesn't say the channel's name,
      // the channel ids seen in those channels are remembered from the last good run.
      const chName = e => String(e.channelName || (e.channel && e.channel.name) || "").toLowerCase().replace(/^#/, "");
      const okName = n => RAIDHELPER.channels.includes(n);
      const seenIds = new Set(((await db().doc("guild/raidhelper").get()).get("channelIds")) || []);
      for (const e of got) if (okName(chName(e)) && e.channelId) seenIds.add(String(e.channelId));
      const named = got.some(e => chName(e));
      if (!named) logger.warn("Raid Helper gave no channel names; keeping every event");
      const inWowf = got.filter(e => !named || okName(chName(e)) || seenIds.has(String(e.channelId || "")));
      // The same raid posted in two of those channels shows once: same title and start, keep the one with most sign-ups.
      const key = e => String(e.title || "").toLowerCase().replace(/[^a-z0-9]/g, "") + "@" + Math.round(+e.startTime / 1800);
      const best = new Map();
      for (const e of inWowf) { const k = key(e), o = best.get(k), n = x => (Array.isArray(x.signUps) ? x.signUps.length : 0); if (!o || n(e) > n(o)) best.set(k, e); }
      const all = [...best.values()];
      const one = e => ({ id: String(e.id || ""), title: String(e.title || "Raid").slice(0, 100), start: +e.startTime || 0, leader: String(e.leaderName || "").slice(0, 40),
        channel: String(e.channelId || ""), chName: chName(e).slice(0, 40), desc: noTags(e.description).slice(0, 300),
        signups: (Array.isArray(e.signUps) ? e.signUps : []).filter(u => u && u.name).slice(0, 80).map(u => ({ name: String(u.name).slice(0, 40), uid: hideUid(idKey, String(u.userId || "").slice(0, 25)),
          cls: String(u.className || "").slice(0, 20), spec: String(u.specName || "").slice(0, 30), status: String(u.status || "").slice(0, 20), pos: +u.position || 0, at: +u.entryTime || 0 })) });
      const upcoming = all.filter(e => +e.startTime > now - 6 * 3600).sort((a, b) => a.startTime - b.startTime).slice(0, 15).map(one);
      const past = all.filter(e => +e.startTime <= now - 3600).sort((a, b) => b.startTime - a.startTime).slice(0, 40).map(one);
      await db().doc("guild/raidhelper").set({ server: RAIDHELPER.serverId, events: upcoming, channelIds: [...seenIds].slice(0, 20), at: new Date().toISOString() });
      await db().doc("guild/raidhelperPast").set({ server: RAIDHELPER.serverId, events: past, at: new Date().toISOString() });
    });
  }
  if (!RAIDBOT.on) return out;
  const TOKEN = defineSecret("DISCORD_BOT_TOKEN");
  const nowIso = () => new Date().toISOString();

  // Discord's REST API, as the bot. Waits and tries once more if Discord says slow down.
  async function api(method, path, body) {
    // Never notify anyone, whatever the message says.
    if (body && !Array.isArray(body)) body = { ...body, allowed_mentions: { parse: [] } };
    for (let i = 0; i < 2; i++) {
      const res = await fetch("https://discord.com/api/v10" + path, { method,
        headers: { authorization: "Bot " + TOKEN.value().trim(), "content-type": "application/json", "user-agent": "DiscordBot (bloodandtears.web.app, 1)" },
        body: body ? JSON.stringify(body) : undefined });
      if (res.status === 429 && i === 0) { const j = await res.json().catch(() => ({})); await new Promise(r => setTimeout(r, Math.min(5000, (j.retry_after || 1) * 1000))); continue; }
      if (res.status === 204) return {};
      if (!res.ok) { logger.error(`Discord said ${res.status} for ${method} ${path}`, await res.text()); return null; }
      return res.json().catch(() => ({}));
    }
    return null;
  }

  // Everyone who answered a raid night: site answers (raiders/<id>.rsvp, with the character and role they signed up
  // with) and Discord answers (raidDiscord/<plan id>.answers). One answer per person: a Discord answer from someone
  // linked to a character (m), or whose Discord name is that character's name, and a site answer for the same
  // character count once, the newer one winning. Each entry carries key ("m:<member id>" when known) and a ready tag.
  async function answersFor(plan) {
    const best = new Map(), put = (key, x) => { const o = best.get(key); if (o && x.at < o.at) return;
      best.set(key, o && !x.role ? { ...x, name: o.name, cls: o.cls, role: o.role, reach: o.reach, tag: o.tag } : { ...x, tag: x.tag || (o && o.tag) || "" }); };
    const siteKeys = new Map();
    { // Site answers are only read here, so test mode can show them too.
      const raiders = (await db().collection("raiders").get()).docs.map(d => ({ id: d.id, ...d.data() }));
      const picked = raiders.filter(r => r.rsvp && ANSWERS[r.rsvp[plan.id]]);
      const paths = picked.map(r => { const s = r.raids && r.raids[plan.raid]; return /^(members|alts)\/[\w-]+$/.test(String(s && s.c || "")) ? s.c : `members/${r.id}`; });
      const docs = paths.length ? await db().getAll(...paths.map(p => db().doc(p))) : [];
      picked.forEach((r, i) => {
        const m = docs[i] && docs[i].exists ? docs[i].data() : null; if (!m) return;
        const s = r.raids && r.raids[plan.raid], key = "m:" + r.id;
        for (const n of nameKeys(m)) if (!siteKeys.has(n)) siteKeys.set(n, key);
        put(key, { v: r.rsvp[plan.id], name: nameOf(m), cls: m.cls || "", role: ROLES.includes(s && s.role) ? s.role : ROLES.includes(m.role) ? m.role : "DPS", reach: (s && s.reach) || "", tag: readyTag(m, plan.raid), at: String(r.at || "") });
      });
    }
    const dc = ((await db().doc(`${C("raidDiscord")}/${plan.id}`).get()).data() || {}).answers || {};
    const mids = [...new Set(Object.values(dc).filter(a => a && a.m).map(a => String(a.m)))].filter(id => /^[\w-]+$/.test(id));
    const mdocs = mids.length ? await db().getAll(...mids.map(id => db().doc(`members/${id}`))) : [];
    const mOf = Object.fromEntries(mdocs.filter(d => d.exists).map(d => [d.id, d.data()]));
    // A name only stands in for a link when nobody is linked to that character.
    const linked = new Set(mids.map(id => "m:" + id));
    for (const [k, a] of Object.entries(dc)) if (a && ANSWERS[a.v]) {
      const byName = siteKeys.get(nkey(a.name));
      put(a.m ? "m:" + a.m : byName && !linked.has(byName) ? byName : "d:" + k,
        { v: a.v, name: a.name, cls: a.cls || "", role: a.role || "", reach: a.reach || "", tag: a.m ? readyTag(mOf[a.m], plan.raid) : "", at: String(a.at || "") });
    }
    const who = { going: [], late: [], maybe: [], bench: [], no: [] };
    for (const [key, x] of best) who[x.v].push({ ...x, key });
    for (const k of Object.keys(who)) who[k].sort((a, b) => a.at.localeCompare(b.at));
    return who;
  }
  async function loadPlan(planId) {
    const s = await db().doc(`${C("raidPlans")}/${planId}`).get();
    return s.exists ? { id: planId, ...s.data() } : null;
  }
  const isLive = p => !!p && Date.parse(p.at) > Date.now() - LIVE_MS;
  const upcoming = async (coll = C("raidPlans")) => (await db().collection(coll).get()).docs.map(d => ({ id: d.id, ...d.data() })).filter(isLive).sort((a, b) => (a.at < b.at ? -1 : 1));
  // Discord accounts linked to a roster character (kept apart in test mode). Linking only changes how someone shows
  // (as their character) and stops them counting twice; their Discord answers still live in raidDiscord.
  const linkOf = async uid => (!uid ? null : (await db().doc(`${C("discordLinks")}/${uid}`).get()).data() || null);
  // A roster character whose name matches this Discord name (exactly one), and isn't linked to someone else already.
  async function nameMatch(name, uid) {
    const k = nkey(name); if (k.length < 3) return null;
    const hit = (await db().collection("members").get()).docs.filter(d => nameKeys(d.data()).includes(k));
    if (hit.length !== 1) return null;
    const taken = (await db().collection(C("discordLinks")).where("m", "==", hit[0].id).get()).docs.some(d => d.id !== uid);
    return taken ? null : { id: hit[0].id, ...hit[0].data() };
  }

  // Post or update the Discord message for one raid night. state: "live", "done" or "cancelled".
  // channel: where to post a new one (the channel /raidplan new was used in), else RAIDBOT.channelId.
  async function refresh(planId, state, channel) {
    const pref = db().doc(`${C("discordPosts")}/${planId}`), post = (await pref.get()).data() || null;
    const live = await loadPlan(planId);
    const plan0 = live || (post && post.plan ? { id: planId, ...post.plan } : null);
    if (!plan0) return null;
    const plan = { ...plan0, repeat: !!(post && post.repeat) };
    if (!state) state = !live ? "cancelled" : isLive(live) ? "live" : "done";
    const body = postBody(plan, await answersFor(plan), SITE, state);
    const keep = { state, plan: { raid: plan.raid, at: plan.at, note: plan.note || "", by: plan.by || "" }, at: nowIso() };
    if (post && post.msg) {
      await api("PATCH", `/channels/${post.ch}/messages/${post.msg}`, body);
      await pref.set(keep, { merge: true });
      return post;
    }
    const ch = channel || RAIDBOT.channelId;
    if (state !== "live" || !ch) return null;
    const msg = await api("POST", `/channels/${ch}/messages`, body);
    if (!(msg && msg.id)) return null;
    await pref.set({ msg: msg.id, ch, ...keep }, { merge: true });
    return { msg: msg.id, ch };
  }

  // A Discord answer lives in raidDiscord/<plan id>, under a scrambled key. Returns their previous answer.
  async function saveDiscordAnswer(planId, uid, patch) {
    const ref = db().doc(`${C("raidDiscord")}/${planId}`), k = keyFor(uid);
    return db().runTransaction(async tx => {
      const d = (await tx.get(ref)).data() || {}, answers = { ...(d.answers || {}) }, cur = answers[k] || {};
      const next = { ...cur, ...patch };
      if (patch.role === undefined) { next.role = cur.role || ""; next.cls = cur.cls || ""; next.reach = cur.reach || ""; }
      next.at = cur.v === next.v && cur.at ? cur.at : nowIso();
      answers[k] = next;
      tx.set(ref, { answers, at: nowIso() });
      return cur;
    });
  }
  const say = (res, content, extra = {}) => res.json({ type: 4, data: { content, flags: 64, allowed_mentions: { parse: [] }, ...extra } });
  const update = (res, data) => res.json({ type: 7, data: { allowed_mentions: { parse: [] }, ...data } });
  const prefsOf = async uid => (uid ? (await db().doc(`discordPrefs/${uid}`).get()).data() || {} : {});
  const setPrefs = (uid, p) => db().doc(`discordPrefs/${uid}`).set(p, { merge: true });
  const gone = "That raid night has finished or been called off.";

  // How a linked person shows: their character's name and class, with the role they picked (else their site role).
  const asChar = m => ({ m: m.id, name: nameOf(m), cls: CLASS_ROLES[m.cls] ? m.cls : "" });
  const memberOf = async id => { const d = await db().doc(`members/${id}`).get(); return d.exists ? { id, ...d.data() } : null; };
  const linkRow = (planId, m) => ({ type: 1, components: [
    { type: 2, style: 3, label: `That's me (${cut(nameOf(m), 40)})`, custom_id: `link:${planId}:yes:${m.id}` },
    { type: 2, style: 2, label: "Not me", custom_id: `link:${planId}:no` }] });

  // A tap on Going, Maybe or Can't under a post. The post updates straight away. A first Going also gets a private
  // message: "Is this you?" when their Discord name matches a roster character, and the optional class menu.
  async function onAnswer(i, res, planId, v) {
    const uid = userOf(i).id, plan = await loadPlan(planId);
    if (!isLive(plan)) { say(res, gone); return; }
    const link = await linkOf(uid), prefs = await prefsOf(uid);
    const m = link ? await memberOf(link.m) : null;
    const remembered = ROLES.includes(prefs.role) ? { role: prefs.role, cls: CLASS_ROLES[prefs.cls] ? prefs.cls : "", reach: prefs.reach || "" } : null;
    const who = m ? { ...asChar(m), ...(remembered ? { role: remembered.role, reach: remembered.reach } : {}) } : { name: dname(i), ...(remembered || {}) };
    if (m && !who.role) who.role = ROLES.includes(m.role) ? m.role : "DPS";
    const isIn = v === "going" || v === "late";
    const cur = await saveDiscordAnswer(planId, uid, { v, ...(isIn || v === "bench" ? who : { name: who.name, ...(m ? { m: m.id } : {}) }) });
    if (isIn && (!who.role || cur.v === v)) {
      const cand = !m && !prefs.notMe ? await nameMatch(dname(i), uid) : null;
      await refresh(planId);
      const rows = [...(cand ? [linkRow(planId, cand)] : []), ...picker(planId, cur.role ? cur : remembered)];
      say(res, cand ? `You're going. Are you **${clean(nameOf(cand))}** on the guild site? Linking shows you as them here and on the site, so you're never counted twice. (Optional.)\nYour role:`
        : cur.v === v ? "You're going. Changing role?" : "You're going. Pick your class and role (optional, and remembered for next time). On the guild site under another name? /raid link connects you.", { components: rows });
      return;
    }
    update(res, postBody(plan, await answersFor(plan), SITE, "live"));
  }
  // A pick from that private class and role menu.
  async function onPick(i, res, planId, value) {
    const [cls, role, reach = ""] = String(value || "").split("|");
    if (!pickOk(cls, role, reach)) { update(res, { content: "That menu's out of date. Tap Going again.", components: [] }); return; }
    const uid = userOf(i).id, plan = await loadPlan(planId);
    if (!isLive(plan)) { update(res, { content: gone, components: [] }); return; }
    await setPrefs(uid, { role, cls, reach });
    const link = await linkOf(uid), m = link ? await memberOf(link.m) : null;
    const prev = (((await db().doc(`${C("raidDiscord")}/${planId}`).get()).data() || {}).answers || {})[keyFor(uid)] || {};
    await saveDiscordAnswer(planId, uid, { v: ["late", "bench"].includes(prev.v) ? prev.v : "going", ...(m ? asChar(m) : { name: dname(i), cls }), role, reach });
    await refresh(planId);
    update(res, { content: `Going as ${m ? clean(nameOf(m)) + ", " : ""}${cls} ${reach ? reach.toLowerCase() + " " : ""}${role}. Tap Going on the post again to change it.`, components: [] });
  }
  // "That's me" / "Not me" on the private message.
  async function onLink(i, res, planId, yes, id) {
    const uid = userOf(i).id;
    const tail = planId === "-" ? [] : picker(planId), ask = planId === "-" ? "" : " Your role:";
    if (!yes) { await setPrefs(uid, { notMe: true }); update(res, { content: "No problem, you'll show by your Discord name." + ask, components: tail }); return; }
    const m = await nameMatch(dname(i), uid);
    if (!m || m.id !== id) { update(res, { content: "That character can't be linked from here. Use /raid link instead.", components: [] }); return; }
    await linkTo(uid, m);
    update(res, { content: `Linked to **${clean(nameOf(m))}**. You'll show as them here and on the guild site.${ask}`, components: tail });
  }
  // Link a Discord account to a character, and switch their answers on raid nights still to come over to it.
  async function linkTo(uid, m) {
    await db().doc(`${C("discordLinks")}/${uid}`).set({ m: m.id, at: nowIso() });
    const k = keyFor(uid);
    for (const plan of await upcoming()) {
      const ref = db().doc(`${C("raidDiscord")}/${plan.id}`), d = (await ref.get()).data();
      const a = d && d.answers && d.answers[k]; if (!a) continue;
      await ref.set({ answers: { ...d.answers, [k]: { ...a, ...asChar(m), cls: a.cls || asChar(m).cls } }, at: nowIso() });
      await refresh(plan.id).catch(() => {});
    }
  }

  // /raidplan new | edit | cancel. Discord only shows it to people with Manage Events (or whoever the Guild Master
  // picks in Server Settings → Integrations).
  async function onPlan(i, res, sub, opt) {
    const uid = userOf(i).id, prefs = await prefsOf(uid);
    const tz = ZONES.some(z => z[1] === opt("zone")) ? opt("zone") : prefs.zone || "Australia/Perth";
    if (opt("zone")) await setPrefs(uid, { zone: tz });
    const badDate = () => say(res, `I couldn't read the date "${clean(opt("date"))}". Try Sat, tomorrow, 13 Dec or 13/12.`);
    const badTime = () => say(res, `I couldn't read the time "${clean(opt("time"))}". Try 7:30pm or 19:30.`);
    if (sub === "post") {
      // A raid night planned on the website: post it here, with everyone who's already answered on the site.
      const id = String(opt("night") || "").replace(/[^\w-]/g, "").slice(0, 40) || "-";
      const s = await db().doc(`raidPlans/${id}`).get(), p = s.exists ? { id, ...s.data() } : null;
      if (!isLive(p)) { say(res, "I can't find that raid night on the site. Pick one from the list."); return; }
      const { id: _id, ...data } = p;
      if (RAIDBOT.test) await db().doc(`${C("raidPlans")}/${id}`).set(data); // test mode works on a copy
      await db().doc(`${C("discordPosts")}/${id}`).delete(); // posting again moves it here
      const posted = await refresh(id, "live", i.channel_id || (i.channel && i.channel.id));
      say(res, posted ? `Posted ${nightLabel(p, tz)}, with the answers already given on the site.${jump(i, posted)}` : "I couldn't post in this channel. Check the bot can see it and send messages here.");
      return;
    }
    if (sub === "groups") {
      const p = await loadPlan(String(opt("night") || "").replace(/[^\w-]/g, "").slice(0, 40) || "-");
      if (!p) { say(res, "I can't find that raid night. Pick one from the list."); return; }
      const L = lineUp(p, await answersFor(p)), txt = groupsText(p, L);
      if (!opt("share")) { say(res, txt); return; }
      const ch = i.channel_id || (i.channel && i.channel.id), msg = await api("POST", `/channels/${ch}/messages`, { content: txt });
      say(res, msg ? "Posted the groups in this channel." : "I couldn't post here. Check the bot can send messages in this channel.");
      return;
    }
    if (sub === "cancel" || sub === "edit") {
      const p = await loadPlan(String(opt("night") || "").replace(/[^\w-]/g, "").slice(0, 40) || "-");
      if (!isLive(p)) { say(res, "I can't find that raid night. Pick one from the list."); return; }
      if (sub === "cancel") {
        const pref = db().doc(`${C("discordPosts")}/${p.id}`), pd = (await pref.get()).data() || {};
        if (opt("stop_repeating")) await pref.set({ repeat: false }, { merge: true });
        await db().doc(`${C("raidPlans")}/${p.id}`).delete();
        const post = await refresh(p.id, "cancelled");
        const more = pd.repeat ? (opt("stop_repeating") ? " It won't repeat any more." : " It still repeats: next week's gets posted as normal (use stop_repeating to end it).") : "";
        say(res, `Called off: ${nightLabel(p, tz)}. The post now says so.${more}${jump(i, post)}`);
        return;
      }
      const [y, mo, d, , hh, mm] = zoneParts(Date.parse(p.at), tz);
      const date = opt("date") ? parseDate(opt("date"), tz) : [y, mo, d], time = opt("time") ? parseTime(opt("time")) : [hh, mm];
      if (!date) { badDate(); return; }
      if (!time) { badTime(); return; }
      const at = zonedTime(date[0], date[1], date[2], time[0], time[1], tz);
      if (at < Date.now()) { say(res, "That time has already gone."); return; }
      const next = { raid: p.raid, at: new Date(at).toISOString(), note: opt("note") != null ? String(opt("note")).slice(0, 200) : p.note || "", by: p.by || "", made: p.made || nowIso() };
      if (opt("repeat")) await db().doc(`${C("discordPosts")}/${p.id}`).set({ repeat: opt("repeat") === "weekly" }, { merge: true });
      await db().doc(`${C("raidPlans")}/${p.id}`).set(next);
      const post = await refresh(p.id);
      say(res, `Changed: ${nightLabel({ ...next, id: p.id }, tz)} (<t:${Math.floor(at / 1000)}:F> in your own time).${jump(i, post)}`);
      return;
    }
    const R = raidByKey(opt("raid")); if (!R) { say(res, "Pick a raid."); return; }
    const date = parseDate(opt("date"), tz), time = parseTime(opt("time"));
    if (!date) { badDate(); return; }
    if (!time) { badTime(); return; }
    const at = zonedTime(date[0], date[1], date[2], time[0], time[1], tz);
    if (at < Date.now()) { say(res, "That time has already gone."); return; }
    // Same raid at the same time already planned (a double tap, or made twice): point to it instead of making another.
    const twin = (await upcoming()).find(x => x.raid === raidKey(R[0]) && Math.abs(Date.parse(x.at) - at) < 60 * 60 * 1000);
    if (twin) { say(res, `${nightLabel(twin, tz)} is already planned. Use /raidplan edit to change it, or /raidplan post to post it here again.`); return; }
    const ref = db().collection(C("raidPlans")).doc();
    const plan = { raid: raidKey(R[0]), at: new Date(at).toISOString(), note: String(opt("note") || "").slice(0, 200), by: dname(i).slice(0, 60), made: nowIso() };
    // Post first, then save, so the save's own trigger finds the post and only edits it.
    await db().doc(`${C("discordPosts")}/${ref.id}`).set({ state: "new", at: nowIso(), repeat: opt("repeat") === "weekly", tz });
    await ref.set(plan);
    const posted = await refresh(ref.id, "live", i.channel_id || (i.channel && i.channel.id));
    if (!posted) { await ref.delete(); await db().doc(`${C("discordPosts")}/${ref.id}`).delete(); say(res, "I couldn't post in this channel. Check the bot can see it and send messages here, then try again."); return; }
    say(res, `Posted ${nightLabel({ ...plan, id: ref.id }, tz)} (<t:${Math.floor(at / 1000)}:F> in your own time).${opt("repeat") === "weekly" ? " Repeats every week." : ""} Wrong? Use /raidplan edit.${jump(i, posted)}`);
  }

  out.raidbotInteractions = onRequest({ region: REGION, maxInstances: 2, timeoutSeconds: 10, memory: "256MiB", secrets: [TOKEN] }, async (req, res) => {
    if (req.method !== "POST" || !verified(RAIDBOT.publicKey, req.get("x-signature-ed25519"), req.get("x-signature-timestamp"), req.rawBody)) {
      res.status(401).send("Bad signature"); return;
    }
    const i = req.body || {}, uid = userOf(i).id;
    if (i.type === 1) { res.json({ type: 1 }); return; }
    try {
      const sub = ((i.data && i.data.options) || [])[0] || {}, opt = k => ((sub.options || []).find(o => o.name === k) || {}).value;
      // Autocomplete for "night": raid nights coming up, in the person's own zone.
      // Autocomplete for /raid link's "character": roster names matching what's typed.
      if (i.type === 4 && i.data && (i.data.name === "raid" || i.data.name === "char")) {
        const q = nkey(((i.data.options || []).flatMap(o => o.options ? o.options : [o]).find(o => o.focused) || {}).value);
        const choices = (await db().collection("members").get()).docs.map(d => ({ id: d.id, ...d.data() }))
          .filter(m => !q || nameKeys(m).some(k => k.includes(q))).map(m => ({ name: cut(`${nameOf(m)} · ${m.level || "?"} ${m.cls || ""}`.trim(), 100), value: m.id }))
          .sort((a, b) => a.name.localeCompare(b.name)).slice(0, 25);
        res.json({ type: 8, data: { choices } }); return;
      }
      if (i.type === 4) {
        const tz = (await prefsOf(uid)).zone || "Australia/Perth", q = String(((sub.options || []).find(o => o.focused) || {}).value || "").toLowerCase();
        const plans = (await upcoming(sub.name === "post" ? "raidPlans" : C("raidPlans"))).slice(0, 25);
        const counts = await Promise.all(plans.map(async p => { const w = await answersFor(p); return w.going.length + w.late.length; }));
        const choices = plans.map((p, j) => ({ name: nightLabel(p, tz, counts[j], true), value: p.id })).filter(c => c.name.toLowerCase().includes(q));
        res.json({ type: 8, data: { choices } }); return;
      }
      if (i.type === 3) {
        const [kind, planId, v, extra] = String(i.data && i.data.custom_id || "").split(":");
        if (!/^[\w-]{1,40}$/.test(planId || "")) { say(res, "That button's out of date."); return; }
        if (kind === "rsvp" && ANSWERS[v]) { await onAnswer(i, res, planId, v); return; }
        if (kind === "link") { await onLink(i, res, planId, v === "yes", extra); return; }
        if (kind === "pick") { await onPick(i, res, planId, ((i.data && i.data.values) || [])[0]); return; }
        say(res, "That button's out of date."); return;
      }
      if (i.type === 2 && i.data && i.data.name === "char") {
        const o = k => ((i.data.options || []).find(x => x.name === k) || {}).value;
        const m = await memberOf(String(o("name") || "").replace(/[^\w-]/g, "").slice(0, 60) || "-");
        if (!m) { say(res, "I can't find that character. Start typing its name and pick it from the list."); return; }
        const data = { embeds: [charCard(m, SITE)], allowed_mentions: { parse: [] }, ...(o("share") ? {} : { flags: 64 }) };
        res.json({ type: 4, data }); return;
      }
      if (i.type === 2 && i.data && i.data.name === "raidplan") { await onPlan(i, res, sub.name, opt); return; }
      if (i.type === 2 && i.data && i.data.name === "raid") {
        const link = await linkOf(uid);
        if (sub.name === "link" && opt("character")) {
          // Picked from the roster list: link straight away, unless someone else already has that character.
          const m = await memberOf(String(opt("character")).replace(/[^\w-]/g, "").slice(0, 60) || "-");
          if (!m) { say(res, "I can't find that character. Start typing its name and pick it from the list."); return; }
          const taken = (await db().collection(C("discordLinks")).where("m", "==", m.id).get()).docs.some(d => d.id !== uid);
          if (taken) { say(res, `**${clean(nameOf(m))}** is already linked to someone else's Discord. If that's wrong, ask an officer.`); return; }
          await linkTo(uid, m);
          await setPrefs(uid, { notMe: false });
          say(res, `Linked to **${clean(nameOf(m))}**. You'll show as them here and on the guild site. /raid unlink undoes it.`);
          return;
        }
        if (sub.name === "link") {
          const cur = link ? await memberOf(link.m) : null, cand = await nameMatch(dname(i), uid);
          const lead = cur ? `You're linked to **${clean(nameOf(cur))}**.` : "Optional: link your Discord to your character, so you show as them and are never counted twice.";
          if (cur && (!cand || cand.id === cur.id)) { say(res, `${lead} Use /raid unlink to stop showing as them.`); return; }
          if (cand && (!cur || cand.id !== cur.id)) { say(res, `${lead} Is your character **${clean(nameOf(cand))}**?`, { components: [linkRow("-", cand)] }); return; }
          say(res, `${lead} Your Discord name doesn't match a character, so type **/raid link** again and pick yours from the **character** list.`);
          return;
        }
        if (sub.name === "unlink") {
          await db().doc(`${C("discordLinks")}/${uid}`).delete();
          await setPrefs(uid, { notMe: true });
          say(res, "Unlinked. You'll show by your Discord name from your next tap.");
          return;
        }
        if (sub.name === "next") {
          const plans = (await upcoming()).slice(0, 5);
          if (!plans.length) { say(res, "No raid nights planned yet."); return; }
          const mine = link && !RAIDBOT.test ? ((await db().doc(`raiders/${link.m}`).get()).data() || {}).rsvp || {} : {};
          const dcs = await db().getAll(...plans.map(p => db().doc(`${C("raidDiscord")}/${p.id}`))), k = keyFor(uid);
          const posts = await db().getAll(...plans.map(p => db().doc(`${C("discordPosts")}/${p.id}`)));
          say(res, plans.map((p, j) => { const R = raidByKey(p.raid), u = Math.floor(Date.parse(p.at) / 1000);
            const a = ((((dcs[j] && dcs[j].exists ? dcs[j].data() : {}) || {}).answers || {})[k] || {}).v || mine[p.id];
            return `**${R ? R[0] : "Raid night"}** · <t:${u}:F> (<t:${u}:R>)${a ? " · you: " + ANSWERS[a] : ""}${jump(i, posts[j] && posts[j].exists ? posts[j].data() : null)}`; }).join("\n"));
          return;
        }
        if (sub.name === "signups") {
          const k = opt("raid"), R = raidByKey(k); if (!R) { say(res, "Pick a raid."); return; }
          const raiders = (await db().collection("raiders").get()).docs.map(d => d.data()).filter(r => r.raids && r.raids[k]).sort((a, b) => String(a.raids[k].at || "").localeCompare(String(b.raids[k].at || "")));
          const paths = raiders.map(r => r.raids[k].c).filter(p => /^(members|alts)\/[\w-]+$/.test(String(p || "")));
          const docs = paths.length ? await db().getAll(...paths.map(p => db().doc(p))) : [];
          const ppl = docs.map((d, j) => d.exists ? { name: nameOf(d.data()), role: ROLES.includes(raiders[j].raids[k].role) ? raiders[j].raids[k].role : "DPS" } : null).filter(Boolean);
          const inn = ppl.slice(0, R[1]), bench = ppl.slice(R[1]);
          const txt = [`**${R[0]}**: ${inn.length} of ${R[1]} signed up on the guild site`, ...ROLES.map(r => { const l = inn.filter(x => x.role === r);
            return `${ROLE_ICON[r]} ${r === "DPS" ? "DPS" : r + "s"} ${l.length}/${R[2][r]}: ${l.length ? clean(l.map(x => x.name).join(", ")) : "nobody yet"}`; })];
          if (bench.length) txt.push(`Standby: ${clean(bench.map(x => x.name).join(", "))}`);
          say(res, cut(txt.join("\n"), 1900));
          return;
        }
      }
      say(res, "I don't know that one yet.");
    } catch (e) {
      logger.error("raid bot", e);
      say(res, "Something went wrong. Try again in a moment.");
    }
  });

  // Optional linking: the site sends the one-time code from /raid link here, with the character this device has claimed.
  out.linkDiscord = onCall({ region: REGION, maxInstances: 2 }, async req => {
    if (RAIDBOT.test) throw new HttpsError("failed-precondition", "Linking is off while the bot is in test mode.");
    if (!req.auth) throw new HttpsError("unauthenticated", "Sign-in didn't work. Reload and try again.");
    const token = String(req.data && req.data.token || ""), id = String(req.data && req.data.id || "");
    if (!/^[\w-]{10,40}$/.test(token) || !/^[\w-]{1,60}$/.test(id)) throw new HttpsError("invalid-argument", "That link doesn't look right.");
    const pref = db().doc(`discordPending/${token}`), p = (await pref.get()).data();
    if (!p || Date.now() - Date.parse(p.at) > 864e5) throw new HttpsError("not-found", "That link has run out. Use /raid link in Discord again for a new one.");
    const m = (await db().doc(`members/${id}`).get()).data();
    if (!m || !(Array.isArray(m.owners) && m.owners.includes(req.auth.uid))) throw new HttpsError("permission-denied", "Pick your own character first (This is me on its page).");
    await pref.delete();
    await linkTo(p.d, { id, ...m });
    return { name: nameOf(m) };
  });

  // A raid night planned, changed or removed on the site. (/raidplan updates its own posts, so test mode doesn't need this.)
  if (!RAIDBOT.test) out.raidbotPlan = onDocumentWritten({ document: `${C("raidPlans")}/{id}`, region: REGION, secrets: [TOKEN] }, async e => {
    const post = (await db().doc(`${C("discordPosts")}/${e.params.id}`).get()).data();
    if (post && post.state === "new") return; // /raidplan new is posting it right now
    await refresh(e.params.id);
  });
  // Someone answered or changed their sign-up on the site: update the posts that changed.
  if (!RAIDBOT.test) out.raidbotAnswer = onDocumentWritten({ document: "raiders/{id}", region: REGION, secrets: [TOKEN] }, async e => {
    const b = (e.data.before && e.data.before.data()) || {}, a = (e.data.after && e.data.after.data()) || {};
    const ids = new Set();
    for (const k of new Set([...Object.keys(b.rsvp || {}), ...Object.keys(a.rsvp || {})])) if ((b.rsvp || {})[k] !== (a.rsvp || {})[k]) ids.add(k);
    // A new character or role for a raid shows on every post they've answered.
    if (JSON.stringify(b.raids || {}) !== JSON.stringify(a.raids || {})) for (const k of Object.keys(a.rsvp || {})) ids.add(k);
    for (const id of ids) {
      const post = (await db().doc(`discordPosts/${id}`).get()).data();
      if (post && post.msg && post.state === "live") await refresh(id).catch(err => logger.warn("raid bot refresh", err.message));
    }
  });

  // Every 15 minutes: register the slash commands when they change, close finished raid nights and tidy old link codes.
  out.raidbotTick = onSchedule({ schedule: "every 15 minutes", timeZone: "Australia/Perth", region: REGION, timeoutSeconds: 120, secrets: [TOKEN] }, async () => {
    const sref = db().doc("discordPrefs/_bot"), st = (await sref.get()).data() || {};
    if (st.cmd !== CMD_VERSION && RAIDBOT.appId) {
      if (await api("PUT", `/applications/${RAIDBOT.appId}/commands`, COMMANDS)) await sref.set({ cmd: CMD_VERSION }, { merge: true });
    }
    const now = Date.now();
    for (const d of (await db().collection(C("discordPosts")).where("state", "==", "live").get()).docs) {
      const p = d.data(), t = Date.parse(p.plan && p.plan.at);
      if (p.msg && !isNaN(t) && t < now - LIVE_MS) await refresh(d.id, "done");
    }
    for (const d of (await db().collection("discordPending").get()).docs) if (now - Date.parse(d.data().at) > 864e5) await d.ref.delete();
    // Weekly raids: once one starts (or its time passes after being called off), next week's is planned and posted
    // in the same channel, at the same time on the planner's clock.
    for (const d of (await db().collection(C("discordPosts")).where("repeat", "==", true).get()).docs) {
      const p = d.data(), t = Date.parse(p.plan && p.plan.at);
      if (p.nextMade || isNaN(t) || t > now || !p.ch) continue;
      const tz = p.tz || "Australia/Perth", [y, mo, dd, , hh, mm] = zoneParts(t, tz);
      let at = zonedTime(y, mo, dd + 7, hh, mm, tz); while (at < now) at += 7 * 864e5; // catch up if it was missed
      await d.ref.set({ nextMade: true }, { merge: true });
      const ref = db().collection(C("raidPlans")).doc();
      await db().doc(`${C("discordPosts")}/${ref.id}`).set({ state: "new", at: nowIso(), repeat: true, tz });
      await ref.set({ raid: p.plan.raid, at: new Date(at).toISOString(), note: p.plan.note || "", by: p.plan.by || "", made: nowIso() });
      await refresh(ref.id, "live", p.ch);
    }
    // Attendance: when a raid night ends, note who was in (Going or Late, not benched), for character pages.
    for (const pd of (await db().collection(C("raidPlans")).get()).docs) {
      const p = { id: pd.id, ...pd.data() }, t = Date.parse(p.at);
      if (isNaN(t) || t > now - LIVE_MS || now - t > 30 * 864e5) continue;
      const aref = db().doc(`${C("raidAttendance")}/${p.id}`);
      if ((await aref.get()).exists) continue;
      const L = lineUp(p, await answersFor(p)), ins = [...ROLES.flatMap(r => L.byRole[r]), ...L.noRole];
      await aref.set({ raid: p.raid, at: p.at, ids: ins.filter(x => x.key.startsWith("m:")).map(x => x.key.slice(2)), names: ins.map(x => x.name).slice(0, 60), made: nowIso() });
    }
  });

  return out;
};
