// Raid Nights on the guild site: turns the live roster into cards, then starts the game.
// Everyone in the guild with a talent spec is a card. Someone who leaves, or is taken off the site, stops being one straight away.
// The pictures are the cut-outs made at each deploy (tools/thumbs); anyone without one yet gets their race's outline.
import { firebaseConfig } from "../firebase-config.js";
const V = "https://www.gstatic.com/firebasejs/10.12.2/firebase-", say = (t, again) => { const e = document.getElementById("wait"); if (!e) return; e.textContent = t; if (again) { const b = document.createElement("button"); b.className = "btn"; b.type = "button"; b.textContent = "Try again"; b.onclick = () => location.reload(); e.append(document.createElement("br"), b); } };
const plain = s => String(s || "").trim().toLowerCase().replace(/\s+/g, " "), nameOf = m => ((m.first ? `${m.first} ${m.last || ""}` : m.char) || "").trim();
const json = u => fetch(u).then(r => r.ok ? r.json() : {}).catch(() => ({}));
const kept = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } }, keep = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

// The three numbers on the back of a card, picked the way character pages pick theirs (statPicks in index.html).
const NAME = { strength: "Strength", agility: "Agility", stamina: "Stamina", intellect: "Intellect", spirit: "Spirit", "attack-power": "Attack Power", "spell-power": "Spell Power", "critical-strike": "Crit", "spell-crit": "Spell Crit", armor: "Armour", defense: "Defence", mana: "Mana" };
const MELEE = ["strength", "attack-power", "critical-strike"], AGI = ["agility", "attack-power", "critical-strike"], CASTER = ["intellect", "spell-power", "spell-crit"], HEAL = ["intellect", "spirit", "mana"], TANK = ["armor", "stamina", "defense"];
const PICKS = { Warrior: { DPS: MELEE, Tank: TANK }, Rogue: { DPS: AGI }, Hunter: { DPS: AGI }, Mage: { DPS: CASTER }, Warlock: { DPS: CASTER }, Priest: { DPS: ["intellect", "spell-power", "spirit"], Healer: HEAL }, Paladin: { DPS: MELEE, Tank: TANK, Healer: ["intellect", "spell-power", "mana"] }, Shaman: { DPS: AGI, Healer: HEAL }, Druid: { DPS: AGI, Tank: ["armor", "stamina", "agility"], Healer: HEAL } };
function stats(m) {
  const st = m.armory && m.armory.stats; if (!st || typeof st !== "object") return [];
  const ok = k => NAME[k] && typeof st[k] === "number" && st[k] > 0, out = ((PICKS[m.cls] || {})[m.role] || (PICKS[m.cls] || {}).DPS || MELEE).filter(ok);
  for (const k of ["stamina", "armor", "strength", "agility", "intellect", "spirit", "attack-power"]) if (out.length < 3 && !out.includes(k) && ok(k)) out.push(k);
  return out.slice(0, 3).map(k => [NAME[k], /crit/.test(k) ? Math.round(st[k] * 100) / 100 + "%" : Math.round(st[k]).toLocaleString("en-AU")]);
}
const STAND = new Set(["orc", "troll", "tauren", "undead", "skyborne"]);
function card(id, m, thumbs, extra) {
  const a = m.armory || {}, tr = (Array.isArray(a.talents) ? a.talents : []).filter(t => t && +t.points > 0), best = Math.max(0, ...tr.map(t => +t.points)), lead = tr.filter(t => +t.points === best);
  const k = `${m.cls}/${((lead.find(t => t.active) || lead[0] || {}).name) || m.spec || ""}`; if (!BT.SPEC[k]) return null;
  const t = thumbs["members/" + id] || {}, race = plain(m.race).replace(/[^a-z]/g, "").replace(/^windshaper/, ""), g = String(a.gender || m.gender || "male").toLowerCase() === "female" ? "female" : "male";
  const cut = a.render && /^[\w-]+\.webp$/.test(t.g || "") ? { pic: `../thumbs/${t.g}?v=${Math.floor((Date.parse(t.u) || 0) / 1000)}`, cx: +t.cx || 50 } : { pic: `b/stand-${STAND.has(race) ? race : "orc"}-${g}.webp`, cx: 50 };
  const x = extra[id] || {};
  return { id, n: nameOf(m), l: Math.max(1, Math.min(60, +m.level || 1)), k, r: m.race || "", t: x.t || null, p: tr.map(y => [y.name, +y.points]), st: stats(m), ps: Array.isArray(x.ps) ? x.ps : null, pr: Object.entries(m.profs || {}).filter(y => +y[1] > 0).sort((y, z) => z[1] - y[1]).slice(0, 5), ...cut };
}
// The game remembers people by their place in the list, so when someone joins or leaves, what's saved moves with them.
function moved(cards) {
  const old = kept("gc-ids", null), at = new Map(cards.map((c, i) => [c.id, i])); keep("gc-ids", cards.map(c => [c.id, c.k])); if (!old) return;
  const to = i => at.get((old[i] || [])[0]), team = kept("gc-team", null), run = kept("gc-run", null);
  if (Array.isArray(team)) { const t = team.map(to); if (t.some(i => i == null)) localStorage.removeItem("gc-team"); else keep("gc-team", t); }
  if (!run || !Array.isArray(run.team)) return;
  const gone = run.team.filter(i => to(i) == null), free = cards.map((c, i) => i).filter(i => !run.team.some(j => to(j) === i)), swap = new Map();
  for (const i of gone) { // someone in the middle of a raid left the guild: a card with the same job takes over, loot and all
    const k = (old[i] || [])[1], role = BT.SPEC[k] && BT.role(k), n = free.findIndex(j => !role || BT.role(cards[j].k) === role); swap.set(i, free.splice(Math.max(0, n), 1)[0]); }
  const go = i => to(i) ?? swap.get(+i), obj = o => Object.fromEntries(Object.entries(o || {}).map(([i, v]) => [go(i), v]).filter(x => x[0] != null));
  run.team = run.team.map(go); run.gear = obj(run.gear); if (run.big) run.big = obj(run.big); keep("gc-run", run);
}
// For the officers' Site Use numbers (Visits in Officer Tools, index.html): each device counts once a day for opening the game, and once
// a day for each step it gets to (practice, raid, boss, cleared). Nothing about who is kept. Previews don't count, and it never holds up the game.
function counter(F, db) {
  return step => { try {
    if (/--[a-z0-9-]+\.web\.app$/.test(location.hostname)) return;
    const d = new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 10), id = step ? "t-cardgame-" + step : "cardgame"; let seen = kept("gc-count", null);
    if (!seen || seen.d !== d || !Array.isArray(seen.k)) seen = { d, k: [] }; if (seen.k.includes(id)) return; seen.k.push(id); keep("gc-count", seen);
    F.setDoc(F.doc(db, "views", d + "_" + id), { n: F.increment(1) }, { merge: true }).catch(() => {});
  } catch (e) {} };
}
const slow = setTimeout(() => say("Still fetching the guild. This can take a little while on a slow connection."), 6000);
try {
  const [A, U, F, thumbs] = await Promise.all([import(V + "app.js"), import(V + "auth.js"), import(V + "firestore.js"), json("../thumbs/index.json")]);
  const app = A.initializeApp(firebaseConfig), auth = U.getAuth(app), db = F.initializeFirestore(app, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) });
  await new Promise((done, bad) => { let asked; U.onAuthStateChanged(auth, u => { if (u) return done(); if (!asked) { asked = 1; U.signInAnonymously(auth).catch(bad); } }); });
  const [people, list] = await Promise.all([F.getDocs(F.collection(db, "members")), F.getDoc(F.doc(db, "guild", "roster"))]);
  const names = list.exists() && Array.isArray(list.data().members) ? new Set(list.data().members.map(x => plain(x.name))) : null, extra = kept("gc-extra", {});
  const cards = people.docs.map(d => [d.id, d.data()]).filter(([, m]) => nameOf(m) && m.cls && (!names || names.has(plain(nameOf(m))))).map(([id, m]) => card(id, m, thumbs, extra)).filter(Boolean).sort((a, b) => a.id < b.id ? -1 : 1);
  clearTimeout(slow);
  if (cards.length < 3) say("The guild list isn't here yet. Check your internet, then try again.", true);
  else { moved(cards); window.CARDS = cards; const count = counter(F, db); window.RN = { site: true, count }; count(); const s = document.createElement("script"); s.src = "game.js"; s.onerror = () => say("Couldn't load the game.", true); document.body.append(s); }
} catch (e) { clearTimeout(slow); console.warn("Raid Nights", e); say("Couldn't fetch the guild. Check your internet, then try again.", true); }
