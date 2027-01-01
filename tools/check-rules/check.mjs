// Checks firestore.rules on a test database on this computer (never the real one): what a guildie, an officer and a
// stranger can and can't do. Run it after changing the rules: cd tools/check-rules && npm install && npm test
// Needs Java. RULES=<path> checks a different rules file.
import { readFileSync } from "node:fs";
import { initializeTestEnvironment } from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc, updateDoc, deleteDoc, deleteField, writeBatch, serverTimestamp, Timestamp, collection, getDocs } from "firebase/firestore";

const env = await initializeTestEnvironment({ projectId: "demo-bt",
  firestore: { host: "127.0.0.1", port: 8787, rules: readFileSync(process.env.RULES || new URL("../../firestore.rules", import.meta.url), "utf8") } });
const now = () => new Date().toISOString();
const base = (name, x = {}) => ({ char: name, first: name.split(" ")[0], last: name.split(" ")[1] || "", level: 60, role: "DPS", cls: "Rogue", race: "Troll", profs: { Alchemy: 300 },
  gear: { Head: { id: "1", name: "Hat", q: 3, il: 60 } }, journey: [{ t: "Reached level 60", at: "2026-12-01T00:00:00Z", from: 59 }], armory: { at: now(), hk: 5 }, fromGuild: true, createdAt: "2026-11-10T00:00:00Z", updatedAt: now(), ...x });
const seed = () => env.withSecurityRulesDisabled(async c => {
  const d = c.firestore(), put = (p, v) => setDoc(doc(d, p), v);
  await Promise.all([put("members/boss", base("Clark Clark", { owners: ["officer"] })), put("members/mine", base("My Guy", { owners: ["guildie"] })),
    put("members/theirs", base("Other Guy", { owners: ["other"] })), put("members/free", base("Free Guy")), put("members/new", base("New Guy", { armory: null, level: 5, owners: ["guildie"] })),
    put("members/bossfree", base("Freed Officer")), put("members/scribefree", base("Freed Scribe")),
    put("guild/officers", { uids: ["officer"], members: ["boss", "bossfree"], scribes: ["scribefree"], scribeUids: [] }), put("guild/optout", { names: {} }),
    put("links/FRESH2", { member: "mine", at: Timestamp.now() }), put("links/STALE2", { member: "mine", at: Timestamp.fromMillis(Date.now() - 25 * 36e5) }),
    put("links/OLDSTR", { member: "mine", at: "2026-12-01T00:00:00Z" })]);
});
const as = uid => env.authenticatedContext(uid).firestore();
const results = [];
async function check(what, want, fn) {
  await env.clearFirestore(); await seed();
  let ok = true, why = ""; try { await fn(); } catch (e) { ok = false; why = String(e.message).split("\n")[0]; }
  results.push([ok === want, `${want ? "can" : "can't"} ${what}`, ok === want ? "" : why || "it was allowed"]);
}
const can = (w, f) => check(w, true, f), cant = (w, f) => check(w, false, f);
const m = (uid, id) => doc(as(uid), "members", id);
const link = (uid, code, burn = true, id = "mine") => { const d = as(uid), b = writeBatch(d);
  b.update(doc(d, "members", id), { owners: ["guildie", uid], link: code }); if (burn) b.delete(doc(d, "links", code)); return b.commit(); };

// Everyday use
await can("read the roster", () => getDocs(collection(as("new"), "members")));
await can("claim an unclaimed character", () => updateDoc(m("new", "free"), { owners: ["new"], updatedAt: now() }));
await can("undo a claim (Not me)", async () => { await updateDoc(m("new", "free"), { owners: ["new"], updatedAt: now() }); await updateDoc(m("new", "free"), { owners: deleteField(), updatedAt: now() }); });
await can("give a second character every device", async () => { await updateDoc(m("guildie", "free"), { owners: ["guildie"], updatedAt: now() }); await updateDoc(m("guildie", "free"), { owners: ["guildie", "phone"], updatedAt: now() }); });
await can("edit their own page", () => updateDoc(m("guildie", "mine"), { flavour: "hi", titlePick: "hk", banner: "onyxia", cleared: { "Ragefire Chasm": now() }, clearedWith: { "Ragefire Chasm": ["theirs"] }, notWith: {}, titlesEver: { hk: now() }, visitedAt: now(), main: true, updatedAt: now() }));
await can("save the Edit character form", () => updateDoc(m("guildie", "mine"), { first: "My", last: "Guy", char: "My Guy", role: "Tank", role2: "DPS", joined: "2026-11-10", roleEditedAt: now(), updatedAt: now() }));
await can("rename their character", () => updateDoc(m("guildie", "mine"), { first: "My", last: "Gal", char: "My Gal", updatedAt: now() }));
await can("take a line out of their journey", () => updateDoc(m("guildie", "mine"), { journey: [], updatedAt: now() }));
await can("set their level before the armory knows them", () => updateDoc(m("guildie", "new"), { level: 8, race: "Orc", cls: "Hunter", journey: [{ t: "Reached level 8", at: now(), from: 5 }], updatedAt: now() }));
await can("clear an old saved name", async () => { await env.withSecurityRulesDisabled(c => updateDoc(doc(c.firestore(), "members/mine"), { player: "x" })); await updateDoc(m("guildie", "mine"), { player: deleteField() }); });
await can("make a device code", () => setDoc(doc(as("guildie"), "links", "ABC234"), { member: "mine", at: serverTimestamp() }));
await can("use a device code", () => link("phone", "FRESH2"));
await can("ask to add a device, then cancel", async () => { await updateDoc(m("phone", "mine"), { ownerReq: { uid: "phone", at: now() } }); await updateDoc(m("phone", "mine"), { ownerReq: deleteField() }); });
await can("approve a device", async () => { await updateDoc(m("phone", "mine"), { ownerReq: { uid: "phone", at: now() } }); await updateDoc(m("guildie", "mine"), { owners: ["guildie", "phone"], ownerReq: deleteField(), updatedAt: now() }); });
await can("answer for a raid", () => setDoc(doc(as("guildie"), "raiders", "mine"), { rsvp: { x: "yes" }, at: now() }));
await can("send feedback", () => setDoc(doc(as("new"), "feedback", "f1"), { text: "hi", page: "roster", at: now() }));
await can("change anyone's page as an officer", () => updateDoc(m("officer", "theirs"), { level: 59, profs: {}, gear: {}, goals: [], owners: deleteField(), updatedAt: now() }));
await can("remove a character as an officer", () => deleteDoc(m("officer", "theirs")));
await can("add a character as an officer", () => setDoc(m("officer", "added"), { char: "New Add", first: "New", last: "Add", level: 5, role: "DPS", race: "Orc", cls: "Mage", journey: [], createdAt: now(), updatedAt: now(), joined: "" }));

// What nobody but the right person should manage
await cant("edit someone else's page", () => updateDoc(m("guildie", "theirs"), { flavour: "x" }));
await cant("claim a claimed character", () => updateDoc(m("new", "theirs"), { owners: ["new"] }));
await cant("change other things while claiming", () => updateDoc(m("new", "free"), { owners: ["new"], level: 1, updatedAt: now() }));
await cant("claim an officer's freed character", () => updateDoc(m("new", "bossfree"), { owners: ["new"], updatedAt: now() }));
await cant("claim a scribe's freed character", () => updateDoc(m("new", "scribefree"), { owners: ["new"], updatedAt: now() }));
await cant("file an alt under someone else's ID", () => setDoc(doc(as("guildie"), "alts", "boss"), { char: "X", level: 1, role: "DPS", owner: "mine" }));
await cant("set gear, professions or level by hand", () => updateDoc(m("guildie", "mine"), { gear: { Head: { id: "2", name: "Fake", q: 5, il: 999 } } }));
await cant("set a level the armory keeps", () => updateDoc(m("guildie", "mine"), { level: 12 }));
await cant("change when they were added", () => updateDoc(m("guildie", "mine"), { createdAt: "2020-01-01T00:00:00Z" }));
await cant("add made-up fields", () => updateDoc(m("guildie", "mine"), { junk: "x".repeat(5000) }));
await cant("change armory data", () => updateDoc(m("guildie", "mine"), { armory: { hk: 9e9 } }));
await cant("use a code and leave it lying around", () => link("phone", "FRESH2", false));
await cant("use a code twice", async () => { await link("phone", "FRESH2"); const d = as("thief"); await updateDoc(doc(d, "members/mine"), { owners: ["guildie", "phone", "thief"], link: "FRESH2" }); });
await cant("use a day-old code", () => link("phone", "STALE2"));
await cant("use an old-style code", () => link("phone", "OLDSTR"));
await cant("use a code on another character", () => { const d = as("phone"), b = writeBatch(d); b.update(doc(d, "members/theirs"), { owners: ["other", "phone"], link: "FRESH2" }); b.delete(doc(d, "links/FRESH2")); return b.commit(); });
await cant("make a code for someone else", () => setDoc(doc(as("guildie"), "links", "ABC234"), { member: "theirs", at: serverTimestamp() }));
await cant("make a code dated in the future", () => setDoc(doc(as("guildie"), "links", "ABC234"), { member: "mine", at: Timestamp.fromMillis(Date.now() + 9e9) }));
await cant("list the codes", () => getDocs(collection(as("new"), "links")));
await cant("remove a character they've just claimed", async () => { await updateDoc(m("new", "free"), { owners: ["new"], updatedAt: now() }); await deleteDoc(m("new", "free")); });
await cant("make themselves an officer", () => setDoc(doc(as("guildie"), "guild", "officers"), { uids: ["guildie"] }));
await cant("read the opt-out list", () => getDoc(doc(as("guildie"), "guild", "optout")));
await cant("read feedback", () => getDocs(collection(as("guildie"), "feedback")));
await cant("read the server's own keys, even as an officer", () => getDoc(doc(as("officer"), "serverKeys", "discord")));
await cant("read old Discord bot answers", () => getDocs(collection(as("guildie"), "test_raidDiscord")));
await can("link a Discord person as an officer", () => setDoc(doc(as("officer"), "guild", "discordLinks"), { links: { dabc123: "mine" } }, { merge: true }));
await can("add a missing parse as an officer", () => setDoc(doc(as("officer"), "guild", "rhArt"), { parses: { abc123: { "Two Words": { 4: 81 } } } }, { merge: true }));
await cant("add a missing parse as a guildie", () => setDoc(doc(as("guildie"), "guild", "rhArt"), { parses: { abc123: { "Two Words": { 4: 99 } } } }, { merge: true }));
await cant("read upload keys", () => getDocs(collection(as("officer"), "scribeKeys")));
await cant("read anything without the site's sign-in", () => getDocs(collection(env.unauthenticatedContext().firestore(), "members")));

// Nothing a player saves can be huge, or the wrong kind of thing: everyone's browser loads it
const big = "x".repeat(5000), line = (t, x = {}) => ({ t, at: now(), ...x });
const mine = d => () => updateDoc(m("guildie", "mine"), { ...d, updatedAt: now() });
await cant("save a huge journey line", mine({ journey: [line(big)] }));
await cant("hide something huge in a journey line's item", mine({ journey: [line("Equipped X", { item: { id: big, q: 3 } })] }));
await cant("add several journey lines at once", mine({ journey: [line("a"), line("b"), line("c")] }));
await can("put a journey line back", async () => { const l = line("Equipped Hat", { item: { id: "7515", q: 3 } }), old = { t: "Reached level 60", at: "2026-12-01T00:00:00Z", from: 59 };
  await env.withSecurityRulesDisabled(c => updateDoc(doc(c.firestore(), "members/mine"), { journey: [l, old] })); await mine({ journey: [old] })(); await mine({ journey: [l, old] })(); });
await can("keep a long old journey while editing", async () => { const old = Array.from({ length: 39 }, (_, i) => line("Equipped Thing " + i, { item: { id: String(i), q: 3 } }));
  await env.withSecurityRulesDisabled(c => updateDoc(doc(c.firestore(), "members/new"), { journey: old })); await updateDoc(m("guildie", "new"), { first: "New", last: "Guy", char: "New Guy", role: "DPS", joined: "", race: "Orc", cls: "Hunter", level: 9, journey: [line("Reached level 9", { from: 5 }), ...old], updatedAt: now() }); });
await cant("save a huge joined date", mine({ joined: big }));
await cant("save a joined date that isn't text", mine({ joined: [1, 2] }));
await cant("save a class that isn't text", () => updateDoc(m("guildie", "new"), { cls: { a: 1 }, updatedAt: now() }));
await cant("save huge stamps", mine({ cleared: { "Ragefire Chasm": big } }));
await cant("save huge titles", mine({ titlesEver: { hk: big } }));
await cant("save a huge crew list", mine({ clearedWith: { "Ragefire Chasm": [big] } }));
await cant("bring back the old player field", mine({ player: big }));
const crew = Object.fromEntries(Array.from({ length: 33 }, (_, i) => ["Scarlet Monastery: Dungeon " + i, ["EPnipmDFoiOjAQwy7QG" + i, "ZycGRYk3OeDG2QNe45t" + i, "LuPM3JFcR3rT9dPRctN" + i]]));
await can("stamp a dungeon with a full passport", async () => { const cleared = Object.fromEntries(Object.keys(crew).map(k => [k, now()]));
  await env.withSecurityRulesDisabled(c => updateDoc(doc(c.firestore(), "members/mine"), { cleared, clearedWith: crew })); await mine({ cleared: { ...cleared, Stratholme: now() } })(); await mine({ clearedWith: { ...crew, Stratholme: Array.from({ length: 9 }, (_, i) => "kWrkAfoDsmDN3ShcXFX" + i) } })();
  const less = { ...crew }; delete less["Scarlet Monastery: Dungeon 0"]; await mine({ cleared, clearedWith: less })(); await mine({ notWith: { Stratholme: ["theirs"] } })(); });
await can("sign up for raids", () => setDoc(doc(as("guildie"), "raiders", "mine"), { raids: { barrowdeeps: { c: "members/mine", role: "DPS", role2: "Tank", reach: "Melee", at: now() }, onyxiaslair: { c: "members/mine", role: "DPS", at: now() }, hyjalsummit: { c: "members/mine", role: "DPS", at: now() } }, times: ["0-19", "6-20"], rsvp: { x: "going" }, at: now() }));
await cant("save a huge raid answer", () => setDoc(doc(as("guildie"), "raiders", "mine"), { rsvp: { x: big }, at: now() }));
await cant("save a huge raid sign-up", () => setDoc(doc(as("guildie"), "raiders", "mine"), { raids: { x: { c: big } }, at: now() }));
await cant("save huge raid times", () => setDoc(doc(as("guildie"), "raiders", "mine"), { times: [big], at: now() }));

// Then and now: everyone sees the saved pictures, only the server makes or removes them
for (const c of ["looks", "lookPics"]) {
  await can(`see ${c}`, () => getDoc(doc(as("guildie"), c, "mine")));
  await cant(`see ${c} without the site`, () => getDoc(doc(env.unauthenticatedContext().firestore(), c, "mine")));
  await cant(`write ${c}, even as an officer`, () => setDoc(doc(as("officer"), c, "mine"), { list: [] }));
}

const bad = results.filter(r => !r[0]);
for (const [ok, what, why] of results) console.log(ok ? "ok  " : "FAIL", what, why ? `(${why})` : "");
console.log(bad.length ? `${bad.length} of ${results.length} failed` : `All ${results.length} fine`);
await env.cleanup(); process.exit(bad.length ? 1 : 0);
