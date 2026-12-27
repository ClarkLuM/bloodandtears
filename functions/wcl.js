// ---------- Warcraft Logs ----------
// Every hour: find the guild's newest Warcraft Logs reports and copy each boss fight's damage, healing and deaths
// into guild/wcl for the site (raid pages, character pages, Records). Read-only: nothing is ever posted anywhere.
//
// Uses the free Warcraft Logs API (v2, a "client" made at https://www.warcraftlogs.com/api/clients/). The Client ID
// and Client Secret go in the repo's GitHub secrets as WCL_CLIENT_ID and WCL_CLIENT_SECRET, then GitHub, Actions,
// "Set the server keys" copies them into Firebase. Nothing here is deployed until WCL.on is true, so the server can
// be deployed before the keys exist.
//
// Finding the guild: the first report Clark shared (seed) names its guild, or if it wasn't logged under the guild,
// the person who uploaded it. Every report from that guild (or uploader) is picked up from then on.
const WCL = {
  on: true,                       // switched on 13 Dec 2026; needs WCL_CLIENT_ID and WCL_CLIENT_SECRET saved first (README "Warcraft Logs")
  seed: "nZBYPaQmjkWLTrzx",       // the guild's first raid log (Barrow Deeps, 13 Dec 2026)
  // WoW Forever's own Warcraft Logs is forever.warcraftlogs.com (found 27 Dec 2026). titan answered too, but left
  // players out of the parses. forever only answers a client that has been opted in at forever.warcraftlogs.com/profile
  // (it says 401 until then), so the others are still asked after it.
  hosts: ["https://forever.warcraftlogs.com", "https://titan.warcraftlogs.com", "https://www.warcraftlogs.com"],
  keep: 15,                       // reports kept on the site, newest first
};

const { onSchedule } = require("firebase-functions/v2/scheduler");
const { defineSecret } = require("firebase-functions/params");

module.exports = function wcl({ db, REGION, logger }) {
  const out = { WCL };
  if (!WCL.on) return out;
  const ID = defineSecret("WCL_CLIENT_ID"), SECRET = defineSecret("WCL_CLIENT_SECRET");

  async function token() {
    const res = await fetch("https://www.warcraftlogs.com/oauth/token", {
      method: "POST",
      headers: { authorization: "Basic " + Buffer.from(ID.value().trim() + ":" + SECRET.value().trim()).toString("base64"), "content-type": "application/x-www-form-urlencoded" },
      body: "grant_type=client_credentials",
    });
    if (!res.ok) throw new Error(`Warcraft Logs sign-in said ${res.status}: ${(await res.text()).slice(0, 200)}`);
    return (await res.json()).access_token;
  }
  // One GraphQL question. Tries each host until one answers without errors.
  let host = null, hostNote = "";
  async function ask(tok, query, variables) {
    const tries = host ? [host] : WCL.hosts;
    let last = "";
    for (const h of tries) {
      const res = await fetch(h + "/api/v2/client", { method: "POST", headers: { authorization: "Bearer " + tok, "content-type": "application/json" }, body: JSON.stringify({ query, variables }) });
      const j = await res.json().catch(() => null);
      if (res.ok && j && j.data && !j.errors) { host = h; return j.data; }
      last = `${h} said ${res.status} ${JSON.stringify(j && (j.errors || j.error || j) || "").slice(0, 300)}`;
      // Why the first address wouldn't answer is kept on guild/wcl, so a missing opt-in can be seen.
      if (!host && h === WCL.hosts[0]) hostNote = last;
    }
    throw new Error(last);
  }

  // Bump when readReport stores something new, so reports already saved are read once more.
  const READ_V = 5;
  const PLAYER = new Set(["Warrior", "Rogue", "Paladin", "Hunter", "Mage", "Warlock", "Priest", "Druid", "Shaman"]);
  // A table's players: [name, class, total], biggest first, pets folded into their owner by Warcraft Logs already.
  const rows = t => ((t && t.data && t.data.entries) || []).filter(e => e && e.name && PLAYER.has(e.type))
    // The spec (from the icon, "Priest-Holy") helps the site work out who's who when the log hides names.
    .map(e => [String(e.name).slice(0, 30), e.type, Math.round(+e.total || 0), String(e.icon || "").split("-")[1] || ""]).filter(e => e[2] > 0).sort((a, b) => b[2] - a[2]).slice(0, 40);

  async function readReport(tok, code) {
    const d = await ask(tok, `query($c:String!){reportData{report(code:$c){code title startTime endTime zone{name encounters{name}}
      fights(killType:Encounters){id encounterID name kill startTime endTime fightPercentage}}}}`, { c: code });
    const r = d.reportData.report;
    const fights = (r.fights || []).filter(f => f.encounterID);
    const one = { v: READ_V, code: r.code, title: String(r.title || "").slice(0, 100), start: +r.startTime, end: +r.endTime, zone: r.zone ? String(r.zone.name || "") : "", lookedUp: true, bosses: ((r.zone && r.zone.encounters) || []).map(e => String(e.name || "").slice(0, 60)).filter(Boolean), host, fights: [], readAt: Date.now() };
    if (!fights.length) return one;
    // Damage, healing and deaths for every pull, wipes too (the site shows a wipe's numbers when you tap it), in one question.
    const parts = fights.map(f => `d${f.id}:table(dataType:DamageDone,fightIDs:[${f.id}]) h${f.id}:table(dataType:Healing,fightIDs:[${f.id}]) x${f.id}:table(dataType:Deaths,fightIDs:[${f.id}])`).join(" ");
    const t = (await ask(tok, `query($c:String!){reportData{report(code:$c){${parts}}}}`, { c: code })).reportData.report;
    // Parses: each player's Warcraft Logs ranking (0 to 100) on each kill, damage for DPS and tanks, healing for healers.
    // Asked on its own, so a log that isn't ranked still shows everything else.
    const parse = {}, rankIds = {};
    const kills = fights.filter(f => f.kill).map(f => f.id);
    // What Warcraft Logs said about parses is kept on the report (rankNote), so a log without them can be explained
    // without the server logs (20 Dec 2026). If asking for every kill at once fails, each kill is asked on its own.
    // If the plain ask comes back empty (the Hyjal pug log, 20 Dec 2026, though WCL's own page showed parses), a few
    // other ways of asking are tried, and what each one returned is kept on the report as rankNote.
    const notes = [];
    const pct = c => [c.rankPercent, c.historicalPercent, c.todayPercent, c.bracketPercent].find(v => v != null && !isNaN(+v));
    // Players are found anywhere inside each fight's answer (any object with a name and a percent), since the shape
    // isn't the same for every raid: the Hyjal log answered with fights but no roles/characters the old way could read.
    const walk = (o, f, d) => { if (!o || typeof o !== "object" || d > 6) return; if (Array.isArray(o)) { for (const x of o) walk(x, f, d + 1); return; }
      if (typeof o.name === "string" && pct(o) != null) f(o); else for (const k in o) if (k !== "encounter") walk(o[k], f, d + 1); };
    const takeRanks = rk => { let n = 0; for (const fi of (rk && rk.data) || []) {
      const p = parse[fi.fightID] = parse[fi.fightID] || {};
      walk(fi, c => { p[String(c.name).slice(0, 30)] = Math.floor(+pct(c)); if (+c.id > 0) rankIds[c.name] = +c.id; n++; }, 0);
    } return n; };
    // What one fight's answer holds after the fight details, to see where the players are when none are found.
    const shape = rk => { const f = ((rk && rk.data) || [])[0] || {}; const { fightID, partition, zone, encounter, difficulty, size, kill, duration, ...rest } = f; return JSON.stringify(rest).slice(0, 400); };
    const ways = ["", "compare:Parses"];
    const askRanks = (ids, way) => ask(tok, `query($c:String!){reportData{report(code:$c){rankings(fightIDs:[${ids.join(",")}]${way ? "," + way : ""})}}}`, { c: code }).then(d => d.reportData.report.rankings);
    if (kills.length) for (const way of ways) {
      try {
        const rk = await askRanks(kills, way), n = takeRanks(rk);
        notes.push(`${way || "plain"}: ${n} parses, ${((rk && rk.data) || []).length} fights` + (n ? "" : `, said ${shape(rk)}`));
        if (n) break;
      } catch (e) {
        notes.push(`${way || "plain"}: error ${String(e && e.message || e).slice(0, 120)}`);
        let n = 0; for (const id of kills) try { n += takeRanks(await askRanks([id], way)); } catch (e2) { /* this kill isn't ranked */ }
        if (n) { notes.push(`${way || "plain"} kill by kill: ${n} parses`); break; }
      }
    }
    // Warcraft Logs can leave one player out while ranking everyone beside them (Fathersdayis Onsunday, 27 Dec 2026,
    // though its own page shows their parse). Whoever dealt damage or healed in a ranked kill but has no parse is
    // looked up on their own, filling gaps only, and what came back is kept in rankNote. Asking for the log's rankings
    // in other ways (metric, timeframe, compare) was tried on 27 Dec 2026 and left them out every time.
    const played = {};
    for (const id of kills) { played[id] = new Map();
      for (const [k, i] of [["d", 0], ["h", 1]]) for (const [n, , v] of rows(t[k + id])) { const o = played[id].get(n) || [0, 0]; o[i] += v; played[id].set(n, o); } }
    const gaps = () => kills.flatMap(id => parse[id] && Object.keys(parse[id]).length ? [...played[id]].filter(([n]) => parse[id][n] == null).map(([n, [d, h]]) => ({ id, n, heals: h > d })) : []);
    const gapNotes = [];
    // How it files them (which "realm", which region) is copied from
    // someone in the same log who does have a parse, then the character's own list of kills on each boss is searched
    // for this log. That also tells hidden rankings apart from a character it can't find.
    const still = [...new Map(gaps().map(g => [g.n, g])).values()].slice(0, 3);
    if (still.length) try {
      const near = Object.values(rankIds)[0];
      if (!near) throw new Error("nobody ranked to compare with");
      const ex = (await ask(tok, `query($i:Int){characterData{character(id:$i){name hidden server{slug region{slug}}}}}`, { i: near })).characterData.character;
      const sv = ex && ex.server, v = { s: sv && sv.slug, r: sv && sv.region && sv.region.slug };
      gapNotes.push(`compared with ${ex ? ex.name + " on " + v.r + "/" + v.s : "nobody (id " + near + " not found)"}`);
      for (const { n, heals } of still) {
        const c = (await ask(tok, `query($n:String,$s:String,$r:String){characterData{character(name:$n,serverSlug:$s,serverRegion:$r){id hidden}}}`, { n, ...v })).characterData.character;
        if (!c || c.hidden) { gapNotes.push(`${n}: ${c ? "rankings hidden" : "no such character"}`); continue; }
        const ids = [...new Set(gaps().filter(g => g.n === n).map(g => g.id))], bosses = [...new Set(ids.map(id => fights.find(f => f.id === id).encounterID))];
        const er = (await ask(tok, `query($i:Int){characterData{character(id:$i){${bosses.map(b => `e${b}:encounterRankings(encounterID:${b},metric:${heals ? "hps" : "dps"})`).join(" ")}}}}`, { i: c.id })).characterData.character;
        let k = 0, all = 0; for (const b of bosses) for (const x of (er["e" + b] && er["e" + b].ranks) || []) { all++;
          const id = x.report && x.report.code === code && +x.report.fightID;
          if (ids.includes(id) && pct(x) != null && parse[id][n] == null) { parse[id][n] = Math.floor(+pct(x)); k++; } }
        gapNotes.push(`${n}: found (id ${c.id}), ${all} ranked kills, ${k} from this log` + (k ? "" : `, said ${JSON.stringify(er).slice(0, 250)}`));
      }
    } catch (e) { gapNotes.push(`lookup: error ${String(e && e.message || e).slice(0, 200)}`); if (/ said 429 /.test(String(e))) one.lookedUp = false; /* over the hourly limit: next hour */ }
    const ranked = Object.values(parse).filter(p => Object.keys(p).length).length;
    one.rankNote = kills.length ? (ranked ? `${ranked} of ${kills.length} kills ranked. ` : "No parses. ") + notes.join(" | ").slice(0, 900) + (gapNotes.length ? " Left out: " + gapNotes.join(" | ").slice(0, 1500) : "") : "";
    one.fights = fights.map(f => ({ id: f.id, boss: String(f.name || "").slice(0, 60), kill: !!f.kill, ms: Math.max(0, f.endTime - f.startTime), pct: f.kill ? 0 : Math.round((+f.fightPercentage || 0) * 10) / 10,
      // Wipes keep fewer rows, so a long night of pulls still fits in the one saved document.
      dmg: rows(t["d" + f.id]).slice(0, f.kill ? 40 : 15), heal: rows(t["h" + f.id]).slice(0, f.kill ? 40 : 15),
      // Deaths in the order they happened, so the first name is the first to die.
      dead: (((t["x" + f.id] || {}).data || {}).entries || []).filter(e => e && e.name && PLAYER.has(e.type)).sort((a, b) => (+a.timestamp || 0) - (+b.timestamp || 0)).map(e => String(e.name).slice(0, 30)),
      parse: Object.entries(parse[f.id] || {}) }));
    return one;
  }

  out.wclSync = onSchedule({ schedule: "every 1 hours", timeZone: "Australia/Perth", region: REGION, timeoutSeconds: 120, secrets: [ID, SECRET] }, async () => {
    const ref = db().doc("guild/wcl");
    // Anything that goes wrong is saved on guild/wcl too, so officers can see it on Records without the console.
    try { await sync(ref); }
    catch (e) { logger.error("Warcraft Logs", String(e).slice(0, 500)); await ref.set({ error: String(e && e.message || e).slice(0, 500), errorAt: new Date().toISOString() }, { merge: true }); }
  });
  async function sync(ref) {
    host = null; hostNote = "";   // the server can stay awake between checks: always try the first address again
    const tok = await token();
    const old = (await ref.get()).data() || {};
    // Whose reports to look for: the guild the seed report was logged under, else whoever uploaded it.
    let who = old.who;
    if (!who) {
      const s = (await ask(tok, `query($c:String!){reportData{report(code:$c){guild{id name} owner{id name}}}}`, { c: WCL.seed })).reportData.report;
      who = s.guild ? { guild: s.guild.id, name: s.guild.name } : { user: s.owner.id, name: s.owner.name };
    }
    const by = who.guild ? `guildID:${+who.guild}` : `userID:${+who.user}`;
    const list = (await ask(tok, `{reportData{reports(${by},limit:${WCL.keep}){data{code startTime endTime}}}}`)).reportData.reports.data || [];
    // The listing can leave out logs that aren't public, so the first log and every log already saved are always
    // checked too: a log only leaves the site if Warcraft Logs says it's gone, never because a listing skipped it.
    // Logs officers added by hand on the Raids page (guild/rhArt.logs), for raids someone else uploaded, like a pug
    // night (19 Dec 2026). A new one counts as newest until it's read, so it isn't cut off by the keep limit.
    const addedAt = ((await db().doc("guild/rhArt").get()).data() || {}).logs || {};
    const added = Object.keys(addedAt).filter(c => /^[A-Za-z0-9]{8,40}$/.test(c));
    for (const c of [WCL.seed, ...(old.reports || []).map(r => r.code), ...added]) if (!list.some(r => r.code === c)) {
      const o = (old.reports || []).find(r => r.code === c);
      list.push({ code: c, startTime: o ? o.start : Date.now(), endTime: o ? o.end : 0 });
    }
    list.sort((a, b) => (+b.startTime || 0) - (+a.startTime || 0));
    // Only reports that are new, or still changing (live logging, or finished in the last six hours), are read again.
    const have = new Map((old.reports || []).map(r => [r.code, r]));
    const reports = [];
    for (const r of list.slice(0, WCL.keep)) {
      const o = have.get(r.code);
      // Warcraft Logs can take a while to rank a log (or rank it only once it's public), so a log with kills but no
      // parses yet keeps being checked for three days (19 Dec 2026, the Hyjal pug had none on the night).
      const noParses = o && (o.fights || []).some(f => f.kill) && !(o.fights || []).some(f => f.kill && (f.parse || []).length);
      // An officer pasting a log again on the Raids page asks for it to be read again (23 Dec 2026).
      const askedAgain = o && addedAt[r.code] && Date.parse(addedAt[r.code]) > (o.readAt || 0);
      // A log read from another address is read once more as soon as WoW Forever's own one answers.
      const better = o && host === WCL.hosts[0] && o.host !== host;
      // Logs that left someone out before the server could look players up one by one are read once more for it. Only
      // those: reading every log at once ran into Warcraft Logs' hourly limit (27 Dec 2026).
      const lookUp = o && !o.lookedUp && / Left out: /.test(o.rankNote || "");
      if (o && !better && !lookUp && o.v === READ_V && o.end === +r.endTime && Date.now() - o.end > 6 * 3600e3 && !(noParses && Date.now() - o.end < 72 * 3600e3) && !askedAgain) { reports.push(o); continue; }
      try {
        const one = await readReport(tok, r.code);
        // Reading a log again never loses parses it already had (it may have gone private since).
        for (const f of one.fights) if (f.kill && !f.parse.length) f.parse = ((((o && o.fights) || []).find(x => x.id === f.id)) || {}).parse || [];
        reports.push(one);
      } catch (e) { logger.error(`Warcraft Logs report ${r.code}`, String(e).slice(0, 400)); if (o) reports.push(o); }
    }
    reports.sort((a, b) => b.start - a.start);
    if (!reports.length && (old.reports || []).length) throw new Error("Warcraft Logs gave back no logs this time; keeping the ones already saved");
    await ref.set({ who, host, hostNote, reports, found: list.length, at: new Date().toISOString(), error: null });
    logger.info(`Warcraft Logs: ${reports.length} reports for ${who.name}`);
  }
  return out;
};
