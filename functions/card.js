// Character link previews for Discord (Clark, 14 Dec 2026).
// The site lives on one page and finds characters after the # in its address, which Discord never sees. So the
// character page's "Copy link" gives bloodandtears.web.app/c/<name> instead. Hosting sends /c/ here (firebase.json):
//   /c/<name>      a tiny page with the preview tags (title, line, picture) that sends people on to the real page
//   /c/<name>.png  the preview picture: their trading card, drawn from an SVG with resvg (no browser needed)
// Only the public basics the /guild summary already shows: name, level, race, class, spec, guild rank, gear score,
// item level, honourable kills and professions. Former guildies and opted-out characters aren't found.
const fs = require("fs");
const path = require("path");

const CLASSES = { Warrior: "#C69B6D", Paladin: "#F48CBA", Hunter: "#AAD372", Rogue: "#FFF468", Priest: "#FFFFFF", Shaman: "#0070DD", Mage: "#3FC7EB", Warlock: "#8788EE", Druid: "#FF7C0A" };
const FONT_DIR = path.join(__dirname, "assets", "fonts");
const LOGO = fs.readFileSync(path.join(__dirname, "assets", "logo.svg"), "utf8");
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const blizzPic = u => typeof u === "string" && /^https:\/\/render\.worldofwarcraft\.com\/[\w\/.-]+\.(png|jpg)$/.test(u) && !/\/shadow\//.test(u) ? u : "";

module.exports = ({ db, REGION, SITE, logger, onRequest, keyOf, plainName, gearScore, SITE_CLASS_SKILLS, pvpRankName }) => {
  const slug = s => keyOf(s).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

  // The character for a /c/ name, with their guild rank, or null.
  async function find(want) {
    const [mSnap, aSnap, rosterD] = await Promise.all([db().collection("members").get(), db().collection("alts").get(), db().doc("guild/roster").get()]);
    const roster = (rosterD.data() || {}).members, inGuild = Array.isArray(roster) && roster.length ? new Map(roster.map(x => [keyOf(x && x.name), x])) : null;
    const all = [...mSnap.docs.map(d => ({ id: d.id, coll: "members", ...d.data() })), ...aSnap.docs.map(d => ({ id: d.id, coll: "alts", ...d.data() }))];
    const m = all.find(x => slug(plainName(x)) === want && (!inGuild || inGuild.has(keyOf(plainName(x)))));
    if (!m) return null;
    const g = inGuild && inGuild.get(keyOf(plainName(m)));
    // Blizzard only gives rank numbers; 0 is always the guild master.
    return { m, rank: g && g.rank === 0 ? "Guild Master" : null };
  }

  // The short line under the name: "Level 60 Troll Rogue · Combat".
  const lineOf = m => [`Level ${+m.level || 1} ${[m.race, m.cls].filter(Boolean).join(" ")}`.trim(), m.spec].filter(Boolean).join(" · ");
  // Up to four numbers for the card, best first.
  function statsOf(m) {
    const a = m.armory || {}, out = [], gs = gearScore(m);
    if (gs) out.push([gs.toLocaleString("en-AU"), "gear score"]);
    if (+a.ilvl) out.push([String(Math.round(+a.ilvl)), "item level"]);
    if (+a.hk) out.push([(+a.hk).toLocaleString("en-AU"), "honour kills"]);
    const profs = Object.entries(m.profs || {}).filter(([p, v]) => !SITE_CLASS_SKILLS.has(p) && +v > 0).sort((x, y) => +y[1] - +x[1]);
    for (const [p, v] of profs.slice(0, 4 - out.length)) out.push([String(+v | 0), p]);
    return out.slice(0, 4);
  }

  async function fetchPic(u) {
    if (!blizzPic(u)) return null;
    try {
      const res = await fetch(u, { headers: { "user-agent": "Mozilla/5.0 (compatible; BloodAndTearsGuildSite/1.0)" }, signal: AbortSignal.timeout(6000) });
      if (!res.ok) return null;
      const buf = Buffer.from(await res.arrayBuffer());
      return `data:${u.endsWith(".jpg") ? "image/jpeg" : "image/png"};base64,${buf.toString("base64")}`;
    } catch (e) { return null; }
  }

  // The card as an SVG, 1200 x 630 (the size Discord shows large).
  async function cardSvg(m, rank) {
    const W = 1200, H = 630, P = 470, cc = CLASSES[m.cls] || "#bfaea9", a = m.armory || {};
    const [bg, ren] = await Promise.all([fetchPic(a.bg), fetchPic(a.render)]);
    const name = plainName(m), stats = statsOf(m), big = Math.round(Math.min(80, (W - P - 120) / (name.length * 0.5)));
    const s = [];
    s.push(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`,
      `<defs><linearGradient id="bgG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2a0d10"/><stop offset="1" stop-color="#120708"/></linearGradient>`,
      `<radialGradient id="glow" cx=".5" cy=".55" r=".6"><stop offset="0" stop-color="${cc}" stop-opacity=".45"/><stop offset="1" stop-color="${cc}" stop-opacity="0"/></radialGradient>`,
      `<linearGradient id="fade" x1="0" y1="0" x2="1" y2="0"><stop offset=".7" stop-color="#1a0a0c" stop-opacity="0"/><stop offset="1" stop-color="#1a0a0c" stop-opacity="1"/></linearGradient>`,
      `<linearGradient id="foot" x1="0" y1="0" x2="0" y2="1"><stop offset=".72" stop-color="#120708" stop-opacity="0"/><stop offset="1" stop-color="#120708" stop-opacity=".95"/></linearGradient>`,
      `<clipPath id="pane"><rect x="0" y="0" width="${P}" height="${H}"/></clipPath></defs>`,
      `<rect width="${W}" height="${H}" fill="url(#bgG)"/>`,
      `<g clip-path="url(#pane)"><rect width="${P}" height="${H}" fill="#0f0a09"/>`);
    // Their picture on their backdrop, scaled and placed like the site's gear picture (renders are 1600 x 1200).
    if (bg) s.push(`<image href="${bg}" x="${(P - 840) / 2}" y="0" width="840" height="${H}" preserveAspectRatio="xMidYMid slice" opacity=".55"/>`);
    s.push(`<rect width="${P}" height="${H}" fill="url(#glow)"/>`);
    if (ren) { const k = Math.max(P / 1600, H / 1200) * 1.25, w = 1600 * k, h = 1200 * k; s.push(`<image href="${ren}" x="${((P - w) / 2).toFixed(1)}" y="${((H - h) * 0.35).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}"/>`); }
    else s.push(`<text x="${P / 2}" y="${H / 2 + 60}" text-anchor="middle" font-family="Marcellus" font-size="220" fill="${cc}" fill-opacity=".85">${esc(name.slice(0, 1).toUpperCase())}</text>`);
    s.push(`<rect width="${P}" height="${H}" fill="url(#fade)"/><rect width="${P}" height="${H}" fill="url(#foot)"/></g>`,
      `<line x1="${P}" y1="40" x2="${P}" y2="${H - 40}" stroke="${cc}" stroke-opacity=".5" stroke-width="2"/>`);
    // Right side: guild, name in class colour, what they are, rank, then the numbers.
    const X = P + 60;
    s.push(`<text x="${X}" y="96" font-family="Figtree" font-weight="700" font-size="22" letter-spacing="5" fill="#d4a65c">BLOOD AND TEARS</text>`,
      `<text x="${X}" y="${110 + big}" font-family="Marcellus" font-size="${big}" fill="${cc}">${esc(name)}</text>`,
      `<text x="${X}" y="${168 + big}" font-family="Figtree" font-weight="600" font-size="30" fill="#efe6e2">${esc(lineOf(m))}</text>`);
    let y = 168 + big;
    const sub = [rank, +a.rank ? pvpRankName(+a.rank) : ""].filter(Boolean).join(" · ");
    if (sub) { y += 44; s.push(`<text x="${X}" y="${y}" font-family="Figtree" font-size="24" fill="#bfaea9">${esc(sub)}</text>`); }
    if (stats.length) {
      const top = Math.max(y + 50, 330), tw = Math.min(240, (W - X - 60 - (stats.length - 1) * 16) / stats.length);
      stats.forEach(([v, l], i) => {
        const tx = X + i * (tw + 16);
        s.push(`<rect x="${tx}" y="${top}" width="${tw}" height="120" rx="14" fill="#ffffff" fill-opacity=".04" stroke="#d4a65c" stroke-opacity=".35"/>`,
          `<text x="${tx + tw / 2}" y="${top + 62}" text-anchor="middle" font-family="Figtree" font-weight="700" font-size="${v.length > 5 ? 36 : 44}" fill="#e8c987">${esc(v)}</text>`,
          `<text x="${tx + tw / 2}" y="${top + 96}" text-anchor="middle" font-family="Figtree" font-size="20" fill="#bfaea9">${esc(l.length > 14 ? l.slice(0, 13) + "…" : l)}</text>`);
      });
    }
    // Footer: the guild's logo and the site's address.
    const logo = LOGO.replace("<svg ", `<svg x="${X}" y="${H - 96}" width="52" height="52" `);
    s.push(logo, `<text x="${X + 66}" y="${H - 62}" font-family="Marcellus" font-size="28" fill="#e8c987">Blood and Tears</text>`,
      `<text x="${W - 60}" y="${H - 62}" text-anchor="end" font-family="Figtree" font-size="20" fill="#8b7b79">bloodandtears.web.app</text>`,
      `<rect x="6" y="6" width="${W - 12}" height="${H - 12}" rx="22" fill="none" stroke="#d4a65c" stroke-opacity=".7" stroke-width="3"/>`, `</svg>`);
    return s.join("");
  }

  let Resvg = null;
  async function cardPng(m, rank) {
    if (!Resvg) Resvg = require("@resvg/resvg-js").Resvg;
    const svg = await cardSvg(m, rank);
    const r = new Resvg(svg, { fitTo: { mode: "width", value: 1200 }, font: { loadSystemFonts: false, fontDirs: [FONT_DIR], defaultFontFamily: "Figtree" } });
    return r.render().asPng();
  }

  // The little page Discord reads. People who open it go straight on to the character's page on the site. That's done with
  // a script, not a refresh tag, so link-preview readers (which run no scripts) stay here and read the tags.
  function page(m, rank, want) {
    const name = plainName(m), url = `${SITE}/c/${want}`, to = `${SITE}/#char/${m.coll}/${encodeURIComponent(m.id)}`;
    const desc = [lineOf(m), rank, statsOf(m).slice(0, 2).map(([v, l]) => `${v} ${l}`).join(", ")].filter(Boolean).join(" · ");
    const v = Math.floor((Date.parse((m.armory || {}).updated || (m.armory || {}).at || "") || 0) / 1000) || "";
    return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(name)} · Blood and Tears</title>
<meta name="robots" content="noindex">
<meta name="theme-color" content="${CLASSES[m.cls] || "#d4a65c"}">
<meta property="og:type" content="profile">
<meta property="og:site_name" content="Blood and Tears">
<meta property="og:title" content="${esc(name)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(`${SITE}/c/${want}.png${v ? "?v=" + v : ""}`)}">
<meta property="og:image:type" content="image/png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(name)}'s Blood and Tears card">
<meta name="twitter:card" content="summary_large_image">
<link rel="canonical" href="${esc(url)}">
<style>body{background:#140608;color:#eee;font:16px system-ui,sans-serif;display:grid;place-items:center;min-height:90vh}a{color:#e8b86b}</style>
</head><body><p>Opening <a href="${esc(to)}">${esc(name)}'s page</a>…</p><script>location.replace(${JSON.stringify(to)})</script></body></html>`;
  }

  const charCard = onRequest({ region: REGION, maxInstances: 2, timeoutSeconds: 30, memory: "512MiB" }, async (req, res) => {
    if (req.method !== "GET" && req.method !== "HEAD") { res.status(405).send("Use GET."); return; }
    const mt = String(req.path || "").match(/^\/c\/([a-z0-9-]{1,60})(\.png)?\/?$/);
    res.set("X-Robots-Tag", "noindex");
    if (!mt) { res.redirect(302, SITE + "/"); return; }
    const want = mt[1], png = !!mt[2];
    const hit = await find(want).catch(e => { logger.warn("card", e.message); return null; });
    if (!hit) {
      if (png) { res.redirect(302, SITE + "/og-gingerbread.png"); return; }
      res.set("Cache-Control", "public, max-age=60, s-maxage=300"); res.redirect(302, SITE + "/"); return;
    }
    if (png) {
      try {
        const buf = await cardPng(hit.m, hit.rank);
        res.set("Cache-Control", "public, max-age=3600, s-maxage=21600").set("Content-Type", "image/png").send(buf);
      } catch (e) { logger.warn("card picture", e.message); res.redirect(302, SITE + "/og-gingerbread.png"); }
      return;
    }
    res.set("Cache-Control", "public, max-age=300, s-maxage=1800").set("Content-Type", "text/html; charset=utf-8").send(page(hit.m, hit.rank, want));
  });

  return { charCard, cardSvg, cardPng, page, slug };
};
