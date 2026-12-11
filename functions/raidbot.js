// ---------- Raid bot for the guild Discord ----------
// Puts each raid night an officer plans on the site into a Discord channel, with Going / Maybe / Can't buttons.
// A tap in Discord saves the same answer the site's buttons save (raiders/<id>.rsvp), and the post keeps itself up
// to date with who's going, by role. A few slash commands (/raid next, /raid signups, /raid link) answer privately.
//
// Nothing here runs until RAIDBOT.on is true: while it's off, none of these functions are even deployed, and the
// bot token isn't asked for. To switch it on, see "Discord raid bot" in the README.
//
// Low noise on purpose: one post per raid night, edited in place as people answer. Nothing pings anyone unless an
// officer turns it on below (pingRoleId with pingOnNew, or reminders).
const RAIDBOT = {
  on: false,          // the master switch
  appId: "",          // Discord Developer Portal → your app → General Information → Application ID
  publicKey: "",      // same page → Public Key
  channelId: "",      // the raid channel: right-click it in Discord → Copy Channel ID (needs Developer Mode)
  // Optional extras, all off. Each one adds messages or pings, so only turn on what the guild asks for.
  pingRoleId: "",     // a role such as @Raider to ping (right-click the role → Copy Role ID). Empty: never ping a role.
  pingOnNew: false,   // ping that role when a new raid night is posted
  reminders: false,   // a short reminder under the post a day before and an hour before (pings only people who said Going or Maybe)
};
// The bot token is a Firebase secret (never in the code): the "Set the Discord bot token" button in GitHub Actions sets it.

const { onRequest, onCall, HttpsError } = require("firebase-functions/v2/https");
const { onDocumentWritten } = require("firebase-functions/v2/firestore");
const { onSchedule } = require("firebase-functions/v2/scheduler");
const { defineSecret } = require("firebase-functions/params");
const crypto = require("crypto");

// Same as RAIDS in public/index.html: name, size and the group we aim for.
const RAIDS = [["Barrow Deeps", 10, { Tank: 2, Healer: 3, DPS: 5 }], ["Hyjal Summit", 20, { Tank: 3, Healer: 5, DPS: 12 }],
  ["Onyxia's Lair", 40, { Tank: 5, Healer: 10, DPS: 25 }]];
const ROLES = ["Tank", "Healer", "DPS"];
const ROLE_ICON = { Tank: "🛡️", Healer: "✚", DPS: "⚔️" };
const raidKey = n => String(n).toLowerCase().replace(/[^a-z]/g, "");
const raidByKey = k => RAIDS.find(r => raidKey(r[0]) === k);
const ANSWERS = { going: "Going", maybe: "Maybe", no: "Can't" };
// Raid nights count as coming up until six hours after they start (same as the site).
const LIVE_MS = 6 * 36e5;
// Discord commands: bump CMD_VERSION after changing them and the next tick registers them again.
const CMD_VERSION = 1;
const COMMANDS = [{
  name: "raid", description: "Blood and Tears raid nights", type: 1, dm_permission: false,
  options: [
    { type: 1, name: "next", description: "Raid nights coming up, and your answer" },
    { type: 1, name: "signups", description: "Who's signed up for a raid", options: [
      { type: 3, name: "raid", description: "Which raid", required: true, choices: RAIDS.map(([n]) => ({ name: n, value: raidKey(n) })) }] },
    { type: 1, name: "link", description: "Link your Discord to your character on the site" },
  ],
}];

// Stop names and notes turning into Discord formatting or pings.
const clean = s => String(s || "").replace(/([\\*_~`|>#\[\]()])/g, "\\$1").replace(/@/g, "@\u200b");
const nameOf = m => (m ? ((m.first ? `${m.first} ${m.last || ""}`.trim() : m.char) || "Someone") : "Someone");
const cut = (s, n) => (s.length > n ? s.slice(0, n - 1) + "…" : s);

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
// who: { going: [{name, cls, role}], maybe: [...], no: [...] }
function postBody(plan, who, site, state) {
  const R = raidByKey(plan.raid) || [plan.raid || "Raid night", 0, null];
  const t = Math.floor(Date.parse(plan.at) / 1000), want = R[2];
  const done = state === "done", cancelled = state === "cancelled";
  const byRole = r => who.going.filter(x => x.role === r);
  const list = (l, n) => (l.length ? cut(l.map(x => clean(x.name)).join(", "), n) : "—");
  const fields = ROLES.map(r => ({
    name: `${ROLE_ICON[r]} ${r === "DPS" ? "DPS" : r + "s"} ${byRole(r).length}${want ? " / " + want[r] : ""}`,
    value: list(byRole(r), 1000), inline: true,
  }));
  if (who.maybe.length) fields.push({ name: `Maybe ${who.maybe.length}`, value: list(who.maybe, 1000), inline: false });
  const short = want ? ROLES.filter(r => byRole(r).length < want[r]).map(r => `${want[r] - byRole(r).length} ${r === "DPS" ? "DPS" : r.toLowerCase() + (want[r] - byRole(r).length === 1 ? "" : "s")}`) : [];
  const lines = [`<t:${t}:F> · <t:${t}:R>`];
  if (plan.note) lines.push(clean(cut(String(plan.note), 300)));
  lines.push("", `**${who.going.length} going**${R[1] ? " of " + R[1] : ""} · ${who.maybe.length} maybe · ${who.no.length} can't`);
  if (!done && !cancelled && short.length) lines.push(`Still need ${short.join(", ")}`);
  const embed = {
    title: cancelled ? `~~${R[0]}~~ (called off)` : R[0] + (done ? " (finished)" : ""),
    url: `${site}/#raids/night/${plan.id}`,
    description: lines.join("\n"),
    color: cancelled ? 0x555555 : 0xb8282a,
    fields: cancelled ? [] : fields,
    footer: { text: done || cancelled ? "Blood and Tears" : "Tap to answer. It saves on the site too, and you can change it any time." },
  };
  const buttons = done || cancelled ? [] : [{ type: 1, components: [
    { type: 2, style: 3, label: "Going", custom_id: `rsvp:${plan.id}:going` },
    { type: 2, style: 2, label: "Maybe", custom_id: `rsvp:${plan.id}:maybe` },
    { type: 2, style: 4, label: "Can't", custom_id: `rsvp:${plan.id}:no` },
    { type: 2, style: 5, label: "Open on the site", url: `${site}/#raids/night/${plan.id}` },
  ] }];
  return { embeds: [embed], components: buttons, allowed_mentions: { parse: [] } };
}

module.exports = function raidbot({ db, REGION, SITE, logger }) {
  const out = { postBody, verified, RAIDBOT, COMMANDS };
  if (!RAIDBOT.on) return out;
  const TOKEN = defineSecret("DISCORD_BOT_TOKEN");

  // Discord's REST API, as the bot. Waits and tries once more if Discord says slow down.
  async function api(method, path, body) {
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

  // Who answered a raid night, with the character and role they're bringing (their sign-up for that raid, else their main).
  async function answersFor(plan) {
    const raiders = (await db().collection("raiders").get()).docs.map(d => ({ id: d.id, ...d.data() }));
    const picked = raiders.filter(r => r.rsvp && ANSWERS[r.rsvp[plan.id]]);
    const paths = picked.map(r => { const s = r.raids && r.raids[plan.raid]; return /^(members|alts)\/[\w-]+$/.test(String(s && s.c || "")) ? s.c : `members/${r.id}`; });
    const docs = paths.length ? await db().getAll(...paths.map(p => db().doc(p))) : [];
    const who = { going: [], maybe: [], no: [] };
    picked.forEach((r, i) => {
      const m = docs[i] && docs[i].exists ? docs[i].data() : null; if (!m) return;
      const s = r.raids && r.raids[plan.raid];
      who[r.rsvp[plan.id]].push({ name: nameOf(m), cls: m.cls, role: ROLES.includes(s && s.role) ? s.role : ROLES.includes(m.role) ? m.role : "DPS", raider: r.id });
    });
    return who;
  }

  // Post or update the Discord message for one raid night. state: "live", "done" or "cancelled".
  async function refresh(planId, state) {
    const pref = db().doc(`discordPosts/${planId}`), post = (await pref.get()).data() || null;
    const snap = await db().doc(`raidPlans/${planId}`).get();
    const plan = snap.exists ? { id: planId, ...snap.data() } : post && post.plan ? { id: planId, ...post.plan } : null;
    if (!plan) return;
    if (!state) state = !snap.exists ? "cancelled" : Date.parse(plan.at) < Date.now() - LIVE_MS ? "done" : "live";
    const body = postBody(plan, await answersFor(plan), SITE, state);
    if (post && post.msg) {
      await api("PATCH", `/channels/${post.ch}/messages/${post.msg}`, body);
      await pref.set({ state, plan: { raid: plan.raid, at: plan.at, note: plan.note || "" }, at: new Date().toISOString() }, { merge: true });
      return;
    }
    if (state !== "live" || !RAIDBOT.channelId) return;
    const ping = RAIDBOT.pingOnNew && /^\d+$/.test(RAIDBOT.pingRoleId);
    const msg = await api("POST", `/channels/${RAIDBOT.channelId}/messages`, { ...body,
      ...(ping ? { content: `<@&${RAIDBOT.pingRoleId}> new raid night`, allowed_mentions: { roles: [RAIDBOT.pingRoleId] } } : {}) });
    if (msg && msg.id) await pref.set({ msg: msg.id, ch: RAIDBOT.channelId, state, plan: { raid: plan.raid, at: plan.at, note: plan.note || "" }, at: new Date().toISOString() });
  }

  // Save an answer exactly as the site does. Going also signs them up for that raid if they weren't already.
  async function applyAnswer(raiderId, planId, v) {
    const plan = (await db().doc(`raidPlans/${planId}`).get()).data();
    if (!plan || Date.parse(plan.at) < Date.now() - LIVE_MS) return { gone: true };
    const ref = db().doc(`raiders/${raiderId}`);
    return db().runTransaction(async tx => {
      const r = (await tx.get(ref)).data() || {}, raids = { ...(r.raids || {}) };
      let joined = null;
      if (v === "going" && !raids[plan.raid] && raidByKey(plan.raid)) {
        const m = (await tx.get(db().doc(`members/${raiderId}`))).data();
        if (m) { const role = ROLES.includes(m.role) ? m.role : "DPS"; raids[plan.raid] = { c: `members/${raiderId}`, role, at: new Date().toISOString() }; joined = { name: nameOf(m), role }; }
      }
      const rsvp = { ...(r.rsvp || {}), [planId]: v };
      tx.set(ref, { raids, times: Array.isArray(r.times) ? r.times : [], rsvp, at: new Date().toISOString() });
      return { plan, joined };
    });
  }

  const reply = (res, content, extra = {}) => res.json({ type: 4, data: { content, flags: 64, allowed_mentions: { parse: [] }, ...extra } });
  // A one-time link that ties this Discord account to whichever character the site says is theirs.
  async function linkButton(discordId, planId, v) {
    const token = crypto.randomBytes(12).toString("base64url");
    await db().doc(`discordPending/${token}`).set({ d: discordId, plan: planId || "", v: v || "", at: new Date().toISOString() });
    return [{ type: 1, components: [{ type: 2, style: 5, label: "Link my character", url: `${SITE}/#discord/${token}` }] }];
  }

  out.raidbotInteractions = onRequest({ region: REGION, maxInstances: 2, timeoutSeconds: 10, memory: "256MiB", secrets: [TOKEN] }, async (req, res) => {
    if (req.method !== "POST" || !verified(RAIDBOT.publicKey, req.get("x-signature-ed25519"), req.get("x-signature-timestamp"), req.rawBody)) {
      res.status(401).send("Bad signature"); return;
    }
    const i = req.body || {}, user = (i.member && i.member.user) || i.user || {};
    if (i.type === 1) { res.json({ type: 1 }); return; }
    try {
      const link = user.id ? (await db().doc(`discordLinks/${user.id}`).get()).data() : null;
      if (i.type === 3) {
        const [kind, planId, v] = String(i.data && i.data.custom_id || "").split(":");
        if (kind !== "rsvp" || !ANSWERS[v] || !/^[\w-]{1,40}$/.test(planId || "")) { reply(res, "That button's out of date."); return; }
        if (!link) { reply(res, "First time? Link your Discord to your character on the site once, and your answer is saved straight after.", { components: await linkButton(user.id, planId, v) }); return; }
        const r = await applyAnswer(link.m, planId, v);
        if (r.gone) { reply(res, "That raid night has finished or been called off."); return; }
        const R = raidByKey(r.plan.raid);
        reply(res, `${ANSWERS[v]}: saved for ${R ? R[0] : "the raid night"}.` + (r.joined ? ` You're signed up as ${r.joined.name} (${r.joined.role}); change it on the site.` : ""));
        return;
      }
      if (i.type === 2 && i.data && i.data.name === "raid") {
        const sub = (i.data.options || [])[0] || {}, opt = k => ((sub.options || []).find(o => o.name === k) || {}).value;
        if (sub.name === "link") { reply(res, link ? "You're linked already. Do it again to switch to another character." : "Tap to link your Discord to your character on the site.", { components: await linkButton(user.id) }); return; }
        if (sub.name === "next") {
          const now = Date.now(), plans = (await db().collection("raidPlans").get()).docs.map(d => ({ id: d.id, ...d.data() }))
            .filter(p => Date.parse(p.at) > now - LIVE_MS).sort((a, b) => (a.at < b.at ? -1 : 1)).slice(0, 5);
          if (!plans.length) { reply(res, `No raid nights planned yet. Best times so far: ${SITE}/#raids/times`); return; }
          const mine = link ? (await db().doc(`raiders/${link.m}`).get()).data() || {} : {};
          reply(res, plans.map(p => { const R = raidByKey(p.raid), u = Math.floor(Date.parse(p.at) / 1000), a = mine.rsvp && mine.rsvp[p.id];
            return `**${R ? R[0] : "Raid night"}** · <t:${u}:F> (<t:${u}:R>)${a ? " · you: " + ANSWERS[a] : ""}`; }).join("\n"));
          return;
        }
        if (sub.name === "signups") {
          const k = opt("raid"), R = raidByKey(k); if (!R) { reply(res, "Pick a raid."); return; }
          const raiders = (await db().collection("raiders").get()).docs.map(d => d.data()).filter(r => r.raids && r.raids[k]).sort((a, b) => String(a.raids[k].at || "").localeCompare(String(b.raids[k].at || "")));
          const paths = raiders.map(r => r.raids[k].c).filter(p => /^(members|alts)\/[\w-]+$/.test(String(p || "")));
          const docs = paths.length ? await db().getAll(...paths.map(p => db().doc(p))) : [];
          const ppl = docs.map((d, j) => d.exists ? { name: nameOf(d.data()), role: ROLES.includes(raiders[j].raids[k].role) ? raiders[j].raids[k].role : "DPS" } : null).filter(Boolean);
          const inn = ppl.slice(0, R[1]), bench = ppl.slice(R[1]);
          const txt = [`**${R[0]}**: ${inn.length} of ${R[1]} signed up`, ...ROLES.map(r => { const l = inn.filter(x => x.role === r);
            return `${ROLE_ICON[r]} ${r === "DPS" ? "DPS" : r + "s"} ${l.length}/${R[2][r]}: ${l.length ? clean(l.map(x => x.name).join(", ")) : "nobody yet"}`; })];
          if (bench.length) txt.push(`Standby: ${clean(bench.map(x => x.name).join(", "))}`);
          txt.push(`Sign up: ${SITE}/#raids/signup`);
          reply(res, cut(txt.join("\n"), 1900));
          return;
        }
      }
      reply(res, "I don't know that one yet.");
    } catch (e) {
      logger.error("raid bot", e);
      reply(res, "Something went wrong. Try again, or answer on the site.");
    }
  });

  // The site sends the one-time code from a Link button here, with the character this device has claimed.
  out.linkDiscord = onCall({ region: REGION, maxInstances: 2 }, async req => {
    if (!req.auth) throw new HttpsError("unauthenticated", "Sign-in didn't work. Reload and try again.");
    const token = String(req.data && req.data.token || ""), id = String(req.data && req.data.id || "");
    if (!/^[\w-]{10,40}$/.test(token) || !/^[\w-]{1,60}$/.test(id)) throw new HttpsError("invalid-argument", "That link doesn't look right.");
    const pref = db().doc(`discordPending/${token}`), p = (await pref.get()).data();
    if (!p || Date.now() - Date.parse(p.at) > 864e5) throw new HttpsError("not-found", "That link has run out. Tap the button in Discord again for a new one.");
    const m = (await db().doc(`members/${id}`).get()).data();
    if (!m || !(Array.isArray(m.owners) && m.owners.includes(req.auth.uid))) throw new HttpsError("permission-denied", "Pick your own character first (This is me on its page).");
    await db().doc(`discordLinks/${p.d}`).set({ m: id, at: new Date().toISOString() });
    await pref.delete();
    let answered = null;
    if (p.plan && ANSWERS[p.v]) { const r = await applyAnswer(id, p.plan, p.v); if (!r.gone) answered = ANSWERS[p.v]; }
    return { name: nameOf(m), answered };
  });

  // A raid night planned, changed or removed on the site.
  out.raidbotPlan = onDocumentWritten({ document: "raidPlans/{id}", region: REGION, secrets: [TOKEN] }, async e => {
    await refresh(e.params.id);
  });
  // Someone answered or changed their sign-up (on the site or in Discord): update the posts that changed.
  out.raidbotAnswer = onDocumentWritten({ document: "raiders/{id}", region: REGION, secrets: [TOKEN] }, async e => {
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

  // Every 15 minutes: register the slash commands when they change, close finished raid nights, tidy old links,
  // and (only if switched on) the reminders.
  out.raidbotTick = onSchedule({ schedule: "every 15 minutes", timeZone: "Australia/Perth", region: REGION, timeoutSeconds: 120, secrets: [TOKEN] }, async () => {
    const sref = db().doc("discordPosts/_bot"), st = (await sref.get()).data() || {};
    if (st.cmd !== CMD_VERSION && RAIDBOT.appId) {
      if (await api("PUT", `/applications/${RAIDBOT.appId}/commands`, COMMANDS)) await sref.set({ cmd: CMD_VERSION }, { merge: true });
    }
    const now = Date.now();
    for (const d of (await db().collection("discordPosts").where("state", "==", "live").get()).docs) {
      const p = d.data(), t = Date.parse(p.plan && p.plan.at);
      if (!p.msg || isNaN(t)) continue;
      if (t < now - LIVE_MS) { await refresh(d.id, "done"); continue; }
      if (!RAIDBOT.reminders) continue;
      const left = t - now, due = left <= 36e5 && left > -9e5 && !p.r1 ? "r1" : left <= 864e5 && left > 36e5 && !p.r24 ? "r24" : null;
      if (!due) continue;
      // Only people who said Going or Maybe and have linked their Discord get pinged.
      const plan = { id: d.id, ...p.plan }, who = await answersFor(plan), want = new Set([...who.going, ...who.maybe].map(x => x.raider));
      const links = (await db().collection("discordLinks").get()).docs.filter(l => want.has(l.data().m)).map(l => l.id).slice(0, 50);
      const R = raidByKey(plan.raid), u = Math.floor(t / 1000);
      await api("POST", `/channels/${p.ch}/messages`, {
        content: `**${R ? R[0] : "Raid night"}** <t:${u}:R> · ${who.going.length} going, ${who.maybe.length} maybe.${links.length ? "\n" + links.map(id => `<@${id}>`).join(" ") : ""}`,
        message_reference: { message_id: p.msg, fail_if_not_exists: false }, allowed_mentions: { users: links } });
      await d.ref.set({ [due]: true, ...(due === "r1" ? { r24: true } : {}) }, { merge: true });
    }
    // Link codes nobody used.
    for (const d of (await db().collection("discordPending").get()).docs) if (now - Date.parse(d.data().at) > 864e5) await d.ref.delete();
  });

  return out;
};
