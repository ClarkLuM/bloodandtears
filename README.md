# Blood and Tears guild site

The site for the Blood and Tears guild (Horde, WoW Forever), at https://bloodandtears.web.app. Almost everything fills itself in from the WoW Forever armory every hour. Nobody has to keep it up to date by hand.

This file describes the site as it is today. The older, dated notes on how each part was built are in `docs/HISTORY.md`. The look and feel is described in `DESIGN.md`.

## The pages

| Page | What's on it |
|---|---|
| **Roster** | Everyone in the guild. Search, Filters (with quick chips for Level 60, Seen this week, Mine and Near my level at the top, folded away until opened; whatever's on shows as removable chips), sort and three views (List, By class, Cards), with All, Tanks, Healers and DPS buttons over the list (counts include second roles). Each row shows the portrait, the name with at most one mark (You, a gold crown for the Guild Master, or Officer), the top title and class, the level, professions as icons with their skill, best loot and last seen (blank when unknown); characters not in the guild sit in their own group at the bottom. The search, sort and column titles stay at the top while scrolling on desktop. Streaks, statuses like On a tear and the rest are in the opened row, with their card beside them. The side column is Next Raid, Your Raid Night, the Guild Feed, one line for Character of the Day, and (officers) an Officer tools line that opens to the add buttons, the armory sync, About the Guild, Site Use and Site Health. Under 1200px it's one column: a slim Next Raid bar, the list, then the rest. Best loot is the rarest item they're wearing; between items of the same quality, the higher item level wins, then the better stats (both read from Wowhead's tooltip data and kept on the device for 30 days). The totals (characters, PvP kills, level 60s) are one line under the guild's name. |
| **Character page** | Portrait, name and titles, a strip of headline numbers, then gear and stats, the Dungeon Passport, professions (with what they can make: tap a recipe for its reagents and where to get it; a dot shows whether it still gives them skill-ups), their trading card, talents and their Journey. |
| **Dungeons** | The dungeons grouped like the game's Spelunker achievements (Novice, Experienced, Master), with the two Alliance-side ones (Hall of Thanes, The Stockade) folded away at the bottom. For each: how many are the right level, how many have been, and how many still need it. Each dungeon is a card with its level range on a track and a dot for everyone in the guild near those levels (lit if they fit, ringed if it's you). A gold edge and "You need this" mark the ones your character is the right level for and hasn't done, and the achievement card shows how many of the group you've stamped. Open one for the names and what drops. |
| **Raids** (`#raids`, from the switch on Dungeons) | A countdown to opening day beside readiness tiles for Barrow Deeps, Hyjal Summit and Onyxia's Lair (roles filled against the group each raid wants); **Raid Nights Coming Up** (officers plan a raid night in their own time; everyone sees it in theirs; everyone answers Going, Maybe or Can't; hidden for non-officers while none are planned); **Raid Sign-ups** (tap I'm in per raid with a role and an optional backup role; class, spec and level come from the roster; headcount against the raid's group, melee or ranged from class and spec, class mix, standby past the raid's size; officers can take someone off); **Best Raid Times** (tap the hours that suit you, shown in your own time zone and saved as Perth hours; 3pm to midnight or all 24 hours; top three slots, with a dot where the guild scribe sees the guild online anyway). Each has Copy for Discord; `#raids/signup`, `#raids/times` and `#raids/night/<id>` links scroll to their part. Stored in `raiders/` (one doc per player, named after a claimed character) and `raidPlans/`; **Who's Ready**, one table with the level 60s and a "Nearly there" group for 50 to 59; **Raid Loot**, boss by boss with who has each drop, which shows once a raid's loot is added to `dungeon-loot.json` under the raid's name; and Raid Nights from the guild scribe. |
| **Cards** | Everyone's trading card in sets by metal, a new one every ten levels (Plain, Copper at 10, Bronze 20, Iron 30, Silver 40, Thorium 50, Gold foil 60), with search and sort, and Card of the Week. On a computer a card tips toward the pointer and catches the light. "Open page" under a card shows on hover, keyboard focus, or once the card is flipped. |
| **Professions** | **Who Has What** (one table: a row per profession, everyone in skill order with medals for the top three and the wooden spoon for the lowest), and **Who Can Make It?**: search any crafted item to see who's skilled enough. **Reagents and recipe** on a result opens its reagents, where the recipe comes from and its skill-up colours (from `public/recipe-info.json`, loaded on first open). |
| **Records** | **This Week** (Moves, Level race or Gear race, the Hall of Firsts and Honour, on a switch) beside **Leaderboards** (kills, level, dungeons and gear on one card with a switch, top five and the wooden spoon, the title holder above), then the **Hall of Titles** full width with every title, held or up for grabs (tap one for how it's won, the reign and who's next), and links to Activity and the profession leaderboards. |
| **Activity** (`#activity`) | **Where the Guild Plays**, a map shaded by guild hours in each zone: the whole world laid out like the game's (Kalimdor, the Eastern Kingdoms, Zephras Isle and the Maelstrom between) or one continent at a time, which phones open on (This week, 4 weeks or All time, or one day of the last seven, with a play button that steps through the week; tap a zone for who was there; Busiest zones beside it), with **Dungeons and raids** under it: a faint diamond at every entrance (gold once guildies have been in; one inside a capital is a badge on the city's dot) and a list with level ranges and who went (wings and Blackrock Mountain's instances count together by entrance; pins are in `tools/maps/geo.py`, and any dungeon whose entrance isn't placed is listed without a pin), and **When the Guild Plays**, the hour grid. Both come from the guild scribe. |
| **Guild History** (`#history`) | The Last Seven Days (the recap's numbers, the top levellers and how much happened), then everything the feed has seen, one fold per day, with a character search and a Show menu (Levels, Loot, Titles and firsts, Joins and leaves, Professions, PvP, Dungeons). The weekly recap picture is there for any week. |

Other things worth knowing about:

- **Titles and stamps** are earned automatically. Whoever is alone at the top of a Records board holds its title (Most Wanted, Master Miner and so on), and cards earn stamps for things like level 60, an epic, a PvP rank or a full set of dungeons.
- **Card frames.** A title holder's card gets a frame for the kind of title: Warlord (most kills), Delver (dungeons), Royal (best dressed), Amethyst (epics), Lightning (levels this week), Oak (longest on the site), Wild (a gathering profession), Forge (a crafting profession), Hearth (Cooking, First Aid, Fishing) and Champion (top of a class, in the class colour). The colours are in `FRAMES` in `public/index.html`.
- **Reigns.** The server notes who holds Most Wanted, Best Dressed and each profession title, and since when (`guild/titles`, checked every hour). The site shows "3 weeks running" in the Hall of Titles, beside the title on the character page and on the card's label. The other titles (dungeons, epics, speed, longest on the site, top of a class) aren't tracked, so they show no reign.
- **Title news.** When one of those titles changes hands, the Guild Feed says so: "Mogra took Chief Engineer from Clark".
- **First edition.** Cards for characters who were on the site in launch week (5 to 11 November) carry "1st ed". It can't be earned later.
- **Status badges.** A roster row can show one small tag: Fresh blood (joined this week), On a tear (levels this week for where they started it: 6 under level 20, 4 from 20, 3 from 40, 2 from 50; only the top three get it, `TEAR_MAX` in `public/index.html`) or Missing in action (not seen for three weeks). Never more than one.
- **Streaks.** The server counts how many days in a row each character has been seen in game (`guild/streaks`, from the armory's last-logout time). From two days (`STREAK_MIN` in `public/index.html`), a flame and the number show beside "Last seen" on the roster, beside the name on their page, and as a stamp on their card. It goes when they miss a day. The first run looks back once and works out streaks so far from each character's dated history (levels, loot, skill-ups) and the daily snapshots; that can only undercount, since a day with nothing new to show isn't seen. One allowance for characters added in launch week: if their run is unbroken as far back as their history goes, and that history starts within a day of when they were added or has hit its 40-line limit, the streak counts from the day they were added.
- **Guild Master.** The character at the top rank on the guild's armory list gets a crown and "Guild Master" over a gold name on their card.
- **PvP rank stripes.** A card shows its PvP rank under the level badge: ranks 1 to 5 are bronze chevrons (one per rank), 6 to 10 are silver chevrons over a bar, and 11 to 14 are gold, two chevrons under one to four stars. It follows whatever rank the armory shows.
- **Choose your title.** With more than one title, the owner picks which one their card wears (its ribbon and frame) from the frame swatches under the card on their page.
- **Celebrations.** When your character levels up, your card flips over with the new level. Guild milestones (such as 1,000 honourable kills) get a small toast.
- **Since You Were Last Here** sums up what happened since this device last had the site open.
- **What's new** (the sparkle button in the header) lists the latest changes to the site, newest first, with a dot when there's something you haven't seen. Add a line to `WHATS_NEW` in `public/index.html` with each update.
- **Levelling timeline** on each character page: their level over time from the site's level-up history, their best week, levels a week, and a guildie to compare with.
- **Anniversaries**: a month, three months, six months and a year in the guild show in Guild History with a cake by the name on the day; the guild's birthday (`GUILD_BORN`, 4 Nov) gets a banner on the Roster.
- **Search** (the header button, or press `/` anywhere) finds characters, zones and capitals (with this week's guild hours), dungeons and raids, recipes, dungeon drops and pages, and goes straight there: a zone opens the Activity map with it picked, a recipe opens Who Can Make It with it filled in, a drop opens its dungeon with What Drops open.
- **Smooth to use:** the banner and empty rows show at once while the roster loads, with the crest turning in the header, pictures that fade in once, Back returning to the same spot on the page, and things sliding open when tapped (all motion is switched off for anyone who's asked their device for less).
- **Faster loading.** Deploys cut the page's script into a shared file and one per page (`tools/minify/split.mjs`; the source stays in `public/index.html`). It works out what goes where by itself, and stops the deploy with a message if something can't be split. A function that opens a pop-up can be added to its `POPUPS` list. Styling nobody can see is left out too (`tools/minify/css.mjs`), and class halls and race backdrops come from the site's own small copies (`public/art/halls/`). A first visit's quick copy of the guild only has the fields listed in `btAsk`: add new character fields there. First visits draw the guild before Firebase arrives: `doc`, `updateDoc` and friends are stand-ins that wait for it, so use them as normal.
- **A secret.** Tap the crest beside a page title (Dungeons, Raids, Professions, Records or Activity) five times quickly, or type `zugzug` on a keyboard or into any search box (header Search included), and OrcTok (called BloodTok in the code history) opens: a made-up short-video feed of guild-flavoured stories read aloud word by word, with real guildies' names, over a grunt running through a red canyon. Swipe up for the next. It's all in `public/ui-extras.js` (a dull name on purpose); the page only shares names, classes and levels with it (`window.btPeople`). Deploys pack that file (`tools/minify/pack.mjs`) so it can't be read or searched in the browser's inspector, and if the inspector is open (docked) or the trigger is faked from the console, the phone opens with a cracked screen and plays nothing. Don't list it in What's new.
- **Winter Veil.** A countdown strip runs from 1 December to Boxing Day.
- **Character of the Day** picks from characters at level 10 or more with a real armory picture, seen in game in the last three days (it widens if nobody fits). Recent level-ups and new gear make a pick likelier.
- **On Discord** names only who's in a voice channel (by channel) and who's playing World of Warcraft, then "+N others online". Officers can leave names off it (bots, say) under **Leave off the Discord box** in Guild Basics.
- **Up for grabs:** while nobody has an epic or a level 60, those totals say so and open the Hall of Firsts.
- **Claim Your Character** goes for good on a device once it claims, or once "Not now" is pressed.
- **Today, Weekly recap and Guild level** were removed (Nov 2026): nobody used them. The gold ring round the logo and the ember glow on page headings they had unlocked stay on for good. Old `#today`, `#recap` and `#guild` links open the Roster; the server still saves finished weeks in `guild/recaps`.
- **Guild news** runs along the top of every page: guild firsts from the last week, and epics, 50s and 60s, titles and milestones from the last three days.
- **The guild's first epic and first 60** get a gold spot on the Roster for a week (with an × to hide it) and a gold ribbon on their character page for good.
- **Best Dressed** goes by gear score: each slot's item level weighted by quality (green ×1.15, blue ×1.3, epic ×1.5), a two-hander counting twice. `gearScore` in both `public/index.html` and `functions/index.js`.
- **Talents** show as the full WoW Forever trees, one at a time with tabs, or all three side by side.
- **Levelling chart** draws from `lvlog`, a lasting record of when each level was reached; levels from before it was kept show dashed.
- **Endgame.** Once half the guild is level 60, the roster's "Level race" becomes a "Gear race".

## Where the data comes from

- **The armory sync** (`armorySyncAll`, every hour) reads the guild's member list and each character's armory page: level, class, race, spec, professions, gear, talents, stats, honourable kills, PvP rank, pictures and last seen. **Sync now** and **Sync everyone** do the same on demand.
- The armory only updates when a character logs out, and characters under level 10 aren't on it. The site shows this as "Up to date", "Data from …" or a dash, with the reason behind **Details**.
- **Only two things are entered by hand:** passport stamps (also added automatically from dungeon-only loot) and each card's flavour text. Officers also fill in About the Guild.
- **Worked out in the browser, never stored:** Records, titles, stamps and "who can make it".
- **Saved by the server:** a 10-day snapshot for This Week (`guild/records`), finished weekly recaps (`guild/recaps`), the Hall of Firsts and guild milestones (`guild/firsts`), who holds which title and since when (`guild/titles`), and each character's streak of days seen in game (`guild/streaks`).

## Who can do what

- **No sign-in screen.** Each browser gets an anonymous ID. Anyone with the link can read the site.
- **Claiming** links a character to a device, so that device can stamp its passport and write its flavour text. **Use on another device** gives a one-time code for a second device, good for a day. Players can change their role, stamps, flavour text, title and banner; gear, professions and (once the armory has found them) level only come from the server.
- **Officers** can edit or remove anything (players take their own character off with **Take off the site**, which an officer can undo), free up wrong claims (not an officer's or scribe's: take the role off first), merge duplicates, add characters by hand and set the guild basics. To make someone an officer, add their character name to `OFFICER_NAMES` in `functions/index.js` and deploy.
- **If every officer is locked out,** open `guild/officers` in the Firebase console (Firestore) and set `pinned` to the right character ID, or have that character's `owners` list the new device.
- **After changing `firestore.rules`,** run `cd tools/check-rules && npm install && npm test`. It checks what players, officers and strangers can do on a test database on your computer.
- **Only officers add characters by hand.** Everyone else arrives from the guild list within the hour.

## Privacy

- The site keeps armory data only: character names, never real names or emails.
- It asks search engines not to list it (`robots.txt`, a `noindex` tag and header).
- **Guild summary** at `/guild` (`guildSummary` in `functions/index.js`): a plain page with no JavaScript so Claude chats can read the guild when given the link. Only Claude-User may fetch it (`robots.txt`); search engines still can't. It shows names, levels, classes, races, roles, guild ranks, professions, title holders, Hall of Firsts and fastest clears, and each character (`?c=clark-clark`) gets gear, talents, stats, professions, PvP and level pace from the armory. Nothing about devices, owners, feedback, site use or Discord.
- **Opting out:** More → Take off the site on a character page (the owner or an officer). The character is deleted and never added back. Officers can let them back in from the roster's "N opted out" button.
- **Privacy and opting out** in the footer explains all this to guildies. Officers also get **Check for old data** there, which finds and removes leftovers from features that were cut.
- **App Check** switches on when a reCAPTCHA Enterprise key is put in `APP_CHECK_SITE_KEY` in `public/firebase-config.js`. Turn on enforcement in the Firebase console only after the key is live.

## Files

| File | What it does |
|---|---|
| `public/index.html` | The whole site: layout, styles and code |
| `public/firebase-config.js` | The Firebase project's config and the App Check key |
| `public/bis.json` | The Best in Slot lists on character pages, from WoWSims (built by `tools/bis/build.py`, MIT licence in `tools/bis/WOWSIMS-LICENSE`) |
| `public/recipes.json`, `public/recipe-info.json` | The recipe list for Who Can Make It?, and each recipe's reagents and source (built by `tools/recipes/build.py`) |
| `public/talent-trees.json` | The WoW Forever talent tree layouts the character page draws (built by `tools/talents/build.py` from Wowhead's talent calculator data saved in `tools/talents/`) |
| `public/spellbook.json` | Every class ability and rank by level for the character page's Spellbook (built by `tools/spellbook/build.py` from Wowhead's WoW Forever ability data and spell tooltips saved in `tools/spellbook/`) |
| `public/thumbs/` | Small copies of each character's armory picture (about 50 KB instead of 470 KB), made by `tools/thumbs` during each site deploy and never kept in the repo. The site uses a copy only while it still matches the character's armory; otherwise it shows the full picture. Needs the deploy account to have Cloud Datastore Viewer in Google Cloud IAM; without it the deploy carries on with full pictures |
| `tools/check/` | The safety check both site deploys run before publishing: opens every page with made-up test data (`fake.js` stands in for Firebase) on a computer and a phone, dark and light, and stops the deploy on a script error, unclosed styles, sideways scrolling on phones or a broken news ticker. Run it yourself with `cd tools/check && npm ci && npx playwright install chromium && node check.mjs` |
| `public/dungeon-loot.json` | Dungeon drops for What Drops, passport stamps from loot and item links (built by `tools/dungeon-loot/build.py`; the page loads it separately so it opens faster) |
| `manifest.webmanifest`, `icon*`, `logo.svg`, `og-gingerbread.png` | The home-screen icon and the link preview |
| `public/robots.txt` | Keeps the site out of search engines; lets Claude chats read `/guild` only |
| `functions/index.js` | The server: armory sync, Hall of Firsts, snapshots, opt-out, item lookups, officers |
| `firestore.rules` | Who can read and change what |
| `firebase.json`, `.firebaserc` | What gets deployed and where, plus the security headers |
| `addon/BloodAndTearsScribe` | The guild scribe addon for WoW Forever |
| `tools/` | Scripts that rebuild the dungeon loot list, recipe list, item IDs and the icon |
| `DESIGN.md`, `PRODUCT.md` | The design system and what the site is for |
| `docs/HISTORY.md` | The build diary |

## Deploying

One-time setup: install the Firebase CLI (`npm install -g firebase-tools`, needs Node.js), run `firebase login`, and `cd functions && npm install`.

- **Only the page changed** (anything in `public/`): `firebase deploy --only hosting`
- **Server or rules changed too:** `FUNCTIONS_DISCOVERY_TIMEOUT=60 firebase deploy`. If it asks about deleting `itemSearch`, answer `y`; for `itemLookup`, answer `n`.

The Firebase project is `loot-goblins-roster`, the Hosting site is `bloodandtears`, and everything runs in `australia-southeast1`.

## Jobs in the Firebase and Google Cloud consoles

These aren't in the code:

- **Budget alert** (Google Cloud Billing → Budgets & alerts). It emails you; it doesn't stop charges.
- **Backups** (Firestore → Disaster recovery), if you want them.
- **App Check** registration and enforcement (see Privacy).
- **Anonymous sign-in** must stay on (Authentication → Sign-in method), and `bloodandtears.web.app` must be an authorised domain.

## Changing common things

- **A dungeon's loot:** edit its file in `tools/dungeon-loot/lists/`, then run `python3 tools/dungeon-loot/build.py` (it writes `public/dungeon-loot.json`). Wowhead IDs for WoW Forever's own drops are in `tools/item-ids/forever-loot.txt`. Recipe vendors are in `tools/recipes/vendors.json`.
- **A dungeon's level range:** `DUNGEONS` in `public/index.html`.
- **Best in Slot lists:** download the latest WoWSims with `git clone --depth 1 https://github.com/wowsims/forever /tmp/wowsims`, then run `python3 tools/bis/build.py /tmp/wowsims` (add `--report` to see every tie and next best). Which list each spec uses is at the top of that file, and so are the guild's own swaps (`OURS`), which are kept every time.
- **A recipe:** edit the profession's file in `tools/recipes/lists/`, then run `python3 tools/recipes/build.py`. Wowhead IDs come from `tools/item-ids/ids.json` (classic items) and `tools/item-ids/forever-crafted.txt` (WoW Forever's own new items, from Wowhead's Forever profession pages). Enchants link to Wowhead's spell pages, with spell IDs from `tools/item-ids/forever-enchants.txt`. Learn levels, reagents, skill-up colours and recipe sources come from `tools/recipes/wowhead-forever.json`, saved from Wowhead's WoW Forever profession and recipe pages; `build.py` writes them to `public/recipe-info.json`. A recipe with neither shows as plain text.
- **The icon or logo:** edit and run `python3 tools/icon/make_icon.py`.
- **The raids list:** `RAIDS` in `public/index.html`.
- **Guild milestones:** `MILESTONES` in `functions/index.js` and `MS_STEPS` in `public/index.html` must match.
- **New styles:** sizes are in rem. If you add any in px, run `python3 tools/scale/to_rem.py`.

## The guild scribe (in-game addon)

`addon/BloodAndTearsScribe` is a small WoW Forever addon (interface 16001). While whoever runs it plays, it reads the in-game guild list every five minutes and notes:

- when each guildie was last online (the guild list gives this for everyone, online or not), which days they were on, and the last zone they were seen in
- how many guildies are online each hour
- joins and leaves
- who was in the raid group inside a raid
- the recipes the uploader's own characters know (read when a profession window is opened)

It sends nothing anywhere. From version 0.8.0 it keeps out of your chat and shows what it notes in a small window instead (see below). Versions 0.5.0 to 0.7.0 put a line in chat for each boss kill and rare drop; those lines are gone.

Version 0.2.0 (15 Nov 2026) reads offline guildies too. The game's guild list only includes them when "Show Offline Members" is ticked, so the scribe ticks it while it reads and puts the setting back straight after; a list read without them no longer marks the offline guildies as gone. Version 0.3.0 also notes when each guildie's level goes up (to within its five-minute read while the uploader is online; your own characters exactly, when you ding). On upload, any character the scribe has at a higher level than the site gets "Reached level N" added to their history, timed from when the scribe saw it (or the upload, if it has no time), and the Hall of Firsts is worked out again straight away. The armory only ever raises a level, so it doesn't log the same ding twice when it catches up.

Version 0.4.0 also notes dungeon runs (who was in your group inside a dungeon, per dungeon per day), every boss your group kills in a dungeon or raid, and the uncommon-or-better loot your group gets there. On the site these stamp the Dungeon Passport of everyone who was there (a kill or an item settles which wing for dungeons the game names as one, like Scarlet Monastery), add one Guild Feed line per group per dungeon per day naming the bosses, and add loot lines (skipped when the armory already logged the same item). It only sees the group of whoever runs it.

Version 0.6.0 backfills **When the Guild Plays**: the guild list says how long ago each offline guildie was last on (to the hour), so that hour counts as an hour someone played, even if nobody running the scribe was online then. Only each person's latest session is known, so it fills gaps rather than the whole map.

Version 0.7.0 adds up **time in each zone**: at each read, every guildie online has the minutes since they were last seen added to the zone they're in now (a first sighting, or a gap while the scribe was offline, counts as one five-minute read), per day, kept for 42 days. `/scribe` names today's busiest zones. On upload the server stores minutes per character per zone per day in `guild/scribe.zones` (guildies the site doesn't know are summed under `_`), taking the larger figure on a re-upload so nothing is counted twice, and folds days over two months old into `zonesOld` for the all-time view.

Version 0.8.0 adds **a window and a session summary**, all drawn by the addon itself with the game's fonts and a gingerbread logo (`logo.tga`, 64×64):

- A **minimap button** opened the window, with a red pip counting today's new notes (replaced in 0.19.0 by an entry in the game's addons menu). `/scribe` also opens it; Escape closes it; it can be dragged and locked.
- **Today:** guildies online now (class colour, level, zone, from the latest guild list read), today's notes newest first (each dungeon with its boss count and how many guildies were with you, every rare-or-better drop, and guildies' dings from the guild list), and the busiest zone today.
- **This week:** the five busiest zones over seven days with bars, a weekday-by-hour chart in the site's five shades, and the busiest hour. It works from this scribe's own notes, so it's a small view of what the Activity page shows in full.
Version 0.10.3 tidies the window: the game's own buttons with smaller light labels (the chosen tab lit, gold label), text shadows and the site's ink colours over a 90% panel, sentence-case headings, the close button inside a dark header with the site's red line, taller list rows with faint dividers.

Version 0.22.0 (3 Dec 2026) times dungeon runs and notes time played per level. A run starts when the group goes into a dungeon and ends at the last boss it kills there; a corpse run keeps the same run, and killing a boss the run already killed (a reset) starts a new one from when you last went in. Runs first seen after a login or /reload inside the dungeon are marked `late` and left off the site. The scribe also asks the game for /played quietly at login and after each ding (the chat lines are hidden) and keeps the time played when each level was reached (`played`, per character). Both are shared with other scribes (`C` and `L` messages). On upload the server keeps the runs in `guild/scribe.clears` and each character's `played`; Records shows **Speed Records** (fastest clear of each dungeon among runs with the most bosses, and quickest to 60) and character pages show **Time played per level** under Levelling.

Version 0.21.0 gives the scribe the same look as Clark's Simple addons: the game's own window frame (`BasicFrameTemplateWithInset`, title in the title bar, no logo or crimson header), the game's own buttons, gold section headings with a faint line, white and grey text, and the Scribe tab's numbers as small tiles with icons. The guild logo stays on the addons-menu entry and the site news line.

Version 0.20.0 slims the window down to three tabs: **Today**, **Recipes** (your professions and their Read buttons only) and **Scribe**, plus the Settings window. Clark cut the Week, Dungeons and Loot tabs, the Alts page, the logout session summary, the "While you were away" panel, and the recipe search, Missing list and alt-click lookup, since the site does all of these. Everything the scribe notes and shares is unchanged, and dungeon marks already in the notes still go up with each upload (new ones are made on the site's passport). The older version notes below describe those features as they were built.

Version 0.19.0 brings the site and the addon closer, and matches Clark's other addons:

- **From the site:** the top line of the Today tab shows the newest guild news (firsts for a week, other headlines for three days, the same as the site's news strip; hover for all of them) and the raid countdown. They come in `SiteData.lua` as `news` and `raidsOpen`.
- **Upload check:** the Scribe tab says when this scribe's notes last reached the site and what they added ("47 guildies matched. New: 3 level-ups, 2 dungeon runs"), or why the site turned the file down. The automatic upload helper brings this back as `BloodAndTearsSiteData.upload` on the end of `SiteData.lua` (see Automatic scribe upload). Uploads through the site's button don't get one.
- **Addons menu:** no minimap button; the scribe has an entry in the game's addons menu by the minimap (click opens the window, Shift-click the settings, the tooltip counts new notes and professions to read).
- **Settings** are in a small window of their own (the Settings button, Shift-click in the addons menu, or `/scribe settings`).
- **Resize grip:** every scribe window has the three-bar grip in its bottom-right corner (drag, click for 80/100/125/150%, right-click for normal, Ctrl + mouse wheel), its size kept in `db.ui`.

Version 0.24.0 rearranges the window: the next raid and its sign-ups up top, and everyone online grouped by place. `GuildMap.lua` draws guildies who run the scribe on the world map (hidden guild messages `W~map~x~y`, `W~0~1` inside a dungeon or raid, `W~0` to stop; not saved or uploaded). It's on by default and one setting switches off all of it, sharing your spot included. `Extras.lua` has "Made by" on item tooltips, looking for group (`Q~1`, `Q~1~dungeon`, `Q~0`), who is missing on raid night and the raid card (`E~`). The raid card needs `raids` in `SiteData.lua`, which `addonRaids()` in `functions/index.js` and `addonFile()` in the page write.

Version 0.16.0 splits the addon into files (listed in the .toc, loaded in order): `SiteData.lua` (from the site), `RecipeData.lua` (written by `tools/recipes/addon_data.py`), `BloodAndTearsScribe.lua` (notes, sharing, window, main tabs) and `Pages.lua` (Loot, Alts, the right-click menu), which builds from the parts the main file lends out as `NS.k`. New features go in their own files the same way, which keeps the main file clear of Lua's limit of 200 names per file. A new file needs a full game restart once.

Version 0.14.0 adds an **Alts** page (button in the header): each of your characters' level, professions, gold and time played, kept in the notes file as `alts` (the site ignores it and it isn't shared between scribes). The Loot tab gains a search box and a quality drop-down. Since 0.13.1 the window works in combat (the secure Read buttons sit in their own holder, unhooked on `PLAYER_REGEN_DISABLED`), and tabs glow instead of changing their labels.

Version 0.13.0 is a quality-of-life round. A **Loot** tab lists every good drop guildies got (with the boss, when a kill was noted just before), and every item in the window shows its tooltip and links to chat with shift-click. In **Recipes**, tooltips list what a recipe needs (skill, source, reagents), crafters who are online come first with a green dot, **Missing** on a profession lists what you can't make yet (learnable ones first), long lists scroll, and alt-clicking any item in the game searches for who can make it. The **Online** list can be sorted (zone, level, name, class) and scrolled, and right-clicking a guildie offers Whisper and Invite. **Settings** moved to their own page (button in the header) with a window size slider (70% to 150%); the Scribe tab shows **What's new** and says "(new)" after an update. The window reopens on the tab you left. Since 0.11.3 only guildies' loot is noted, and since 0.11.4 errors are kept in the saved notes (`errs`, the last 10) instead of popping up. The recipe data at the end of the Lua file is written by `python3 tools/recipes/addon_data.py` (run it after `build.py` when recipes change).

Version 0.11.0 brings **the site into the addon** and drops the guild lines on player tooltips (too much clutter). On the site, Roster, Details, **Download for the addon** saves `SiteData.lua`: a snapshot of everyone on the site (level, class, main for alts, dungeon passport, professions, titles, recipes) as `BloodAndTearsSiteData`. Put it in the addon's folder, replacing the empty one the addon ships with (the game only notices new files at start-up, so the empty one has to be there already), and `/reload`. The addon then counts passport stamps as "Been" on the Dungeons tab, searches the site's recipes too in "Who can make it?", and takes alts' mains from the site first. The Scribe tab says how old the site data is. It's a snapshot: download it again to refresh it. When copying a new addon version over, keep your `SiteData.lua` (or download it again).

Version 0.10.5: the recipe search shows each result's icon, its item tooltip on hover, and shift-click puts its link in chat. The scribe notes what each recipe makes (item id from the profession window, in `db.itemIds`) and shares the ids with other scribes (`I` messages, which older copies ignore).

Version 0.10.4 adds:

- **Who can make it?** A search box on the Recipes tab looks through every recipe list in the notes (your characters', and guildies' whose scribes shared theirs) and lists each match with who can make it and in which profession.
- **Dungeon marks reach the site:** the marks from the Dungeons tab (`db.stamps`, per character) go up with the upload; `scribeUpload` keeps them in `guild/scribe.stamps` (character id to dungeon to date; a character in the file replaces its own list, so unmarking sticks) and the passport counts them like the scribe's other stamps.
- **Level-ups grouped:** more than three on Today become one line ("8 guildies levelled up today: ..."), with everyone on hover.
- **Alts linked to mains:** the addon remembers this account's characters (`db.mine`); you pick your main on the Scribe tab (it starts as your highest level). Other scribes learn it through the shared `P` message (a fifth field older copies ignore). For guildies without the addon, a guild note that says "alt" and names a guildie counts. Tooltips and Today's online list and dings say "Clark Clark's alt" (a guild note like "Clark's alt" works too).

Version 0.10.0 adds **sharing between scribes**, guild info on tooltips, a Dungeons tab, and joins, leaves and month milestones on Today:

- **Sharing:** copies of the addon in the guild talk over the game's hidden addon channel (prefix `BTScribe1`, guild only, nothing leaves the game). Each sends a digest of the last 14 days (one number per day summing what it holds) at login, every 15 minutes and in reply to another's; a copy that holds more for a day sends that day: hours online (`H`), zone minutes (`Z`), boss kills (`K`), dungeon runs (`U`) and last-seen times (`S`). Each player's copy also sends its own level and profession skills (`P`, kept in `db.profs`, used by tooltips) and its recipe lists in pieces (`R`, only when a list changes). Everything merges by keeping the larger number or the newer list, so the same thing heard twice counts once, and the hours chart and heat map fill in whenever any scribe was online. Messages go out at about three a second. The Scribe tab shows who it's sharing with and has a tick box to turn sharing off (`db.ui.share`).
- **The server** already took recipes for any guild character in the file; from 0.10.0 a list only replaces the site's one when it was read more recently (several scribes can carry the same list).
- **Tooltips** (removed in 0.11.0): hovering a guildie added a "Blood and Tears" section: how long they've been in the guild (if the scribe saw them join), levels this week, days on in the last 14, dungeons this week and the last one, and their professions (shared ones with skill, or recipe lists the file holds).
- **Dungeons tab:** the dungeons whose range includes your level (the site's list and ranges), "You haven't been" or "Been" from the dungeon runs and boss kills the scribe saw you in (0.10.1: or because you clicked the dungeon to mark it done, kept per character in `db.stamps`, since the notes only reach back to when the scribe started), with buttons to browse every dungeon by the site's achievement groups (Novice, Experienced, Master; scroll for more) and a count of how many you've done, the guildies online now in range, and how many more were on in the last two weeks.
- **Today** adds joins and leaves (from the guild's messages) and "has been in the guild a month / N months / a year" for anyone the scribe saw join (`db.joined`).

Version 0.9.0 adds the Recipes tab:

- **Recipes:** your character's crafting professions (from the skill list), each with its skill, how many recipes the scribe has and when it last read them, flagged **Not read yet** or **learned something new since** (from the game's "You have learned how to create" message). Each has a **Read** button, a secure button that opens that profession's window (Mining opens Smelting), because the game only shares a recipe list while the window is open and only lets an addon open it from a click. The tab spells out the steps (Read, close, `/reload`, upload), its name shows how many need reading, and so do the Today tab and the minimap tooltip. Enchanting's recipes are read from the older Craft window too (they weren't before).
- **Scribe:** what's in the notes file (days of hours, dungeon runs, good drops, boss kills, how far back), how to upload, and settings: the pip, the session summary, locking the window, hiding the button. Settings live in `BloodAndTearsScribeDB.ui`, which the server ignores.
- **Session summary:** shown when the logout countdown starts (or any time with `/scribe summary`): levels gained, time played, bosses, your good drops, the zones you spent time in (counted each minute), the dungeons and bosses, and the guildies you grouped with and for how long. "Keep playing" cancels the logout.

The data the site uploads is unchanged, so 0.8.0 needs no server or site change.

**The zone maps** (`public/azeroth.json`) are our own drawing, not Blizzard's map art: each coastline and zone border is a list of points placed by hand against a grid laid over the in-game world map, in `tools/maps/geo.py`, and `python tools/maps/build.py` turns them into rugged SVG paths (the wobble is generated, the same on both sides of a shared border). It includes WoW Forever's zones (Mount Hyjal, Shen'dralas, Moonglade on the north coast, Riverglades, and Zephras Isle on the world view) and shows Quel'Thalas and Gilneas as closed. To move a border, edit the points in `geo.py` and run the build again. Zone names from the game are matched loosely (case, "The", punctuation), with a few aliases (Stormwind City counts as Elwynn Forest, Ironforge as Dun Morogh); anything not on the map, such as dungeons, is listed under it.

**Install:** copy the `BloodAndTearsScribe` folder into the game's `Interface\AddOns` folder (or install it from CurseForge), then tick it in the in-game AddOns list.

**Upload:** the game saves the notes when you log out or type `/reload`, to `WTF\Account\<ACCOUNT>\SavedVariables\BloodAndTearsScribe.lua` in the game folder. It has the same name as the addon's own file, so check it starts with `BloodAndTearsScribeDB = {`. On the site, open Roster, then Details next to "Up to date", and choose **Upload the scribe file** (officers and guild scribes). It's a plain file picker. (A "remember this file" picker was tried and dropped: Chrome refuses files under Program Files, where WoW usually lives.) Windows' picker normally reopens in the folder you used last.

**Guild scribes:** an officer can let a guildie who runs the addon upload its file without making them an officer: open their character page, More, **Make guild scribe**. They need to have claimed the character. The server keeps the list in `guild/officerPicks.scribes` and the scribes' device IDs in `guild/officers.scribeUids` (worked out the same way as officers'), and `scribeUpload` accepts either list. Uploads from several scribes merge, keeping the larger figure. The server (`scribeUpload`) reads the file as data, matches names to characters, skips anyone who opted out, and keeps what it uses in `guild/scribe`. Every few days is plenty: the guild list reports last-online times back from the moment of upload.

**Join with the Scribe** (`#scribe`, linked from the footer, your own character's More menu and the Roster's Details): the steps for guildies, starting from [the addon on CurseForge](https://www.curseforge.com/wow/addons/blood-and-tears-scribe). Installing it is enough, because Scribes share their notes in game. Someone who also wants to upload taps **Ask to upload** (`askScribe`, only for a character they've claimed; waiting asks are in `guild/scribeAsks`, written by the server only) and an officer answers behind the key in the header (`setScribe`). With several people uploading, the server refuses a file that doesn't name the guild, counts the same kill, drop or join noted a moment apart once, and never lets an older file overwrite newer notes.

**Where it shows:** exact streaks and "last seen" (the later of the armory and the scribe), "Last seen … in <zone>" in an opened roster row, joins and leaves in the Guild Feed, **When the Guild Plays** and **Where the Guild Plays** on Activity (the hour grid after three days of notes; the zone map once there's zone time), **Raid Nights** on Raids, and "knows it" in Who Can Make It? for recipes the scribe has seen.

## Discord raid bot (built, switched off)

`functions/raidbot.js`. While `RAIDBOT.on` is `false` nothing of it is deployed and it asks for no token. With `test: true` (the default) it keeps everything in `test_raidPlans`, `test_raidDiscord` and `test_discordPosts`, so a test server never shows on the live site or touches real sign-ups.

**Works entirely in Discord** (the Guild Master wants it lightweight, like Raid Helper, with no website needed):
- `/raidplan new` (raid, date like `Sat`, `13 Dec` or `13/12`, time like `7:30pm`, time zone, note) posts the raid night in that channel. `/raidplan edit` and `/raidplan cancel` pick a night from a list. `/raidplan post` puts a raid night already planned on the website into the channel, with its site answers (in test mode it posts a copy). Only people with **Manage Events** see `/raidplan`; the Guild Master can change that in Server Settings → Integrations.
- The post has **Going / Maybe / Can't** buttons and edits itself: Tanks, Healers and DPS with counts against the raid's size, grouped by class, then Maybe and Can't. Called-off and finished nights lose their buttons.
- The first Going opens a private class-and-role menu (optional; remembered after that). DPS pick melee or ranged (Druids and Shamans get both choices), and the DPS column groups melee first, then ranged, with the split in its heading. Tapping Going again changes it.
- `/raid next` and `/raid signups` answer privately.
- The site reads the same data: raid nights are `raidPlans/`, Discord answers `raidDiscord/<plan id>` (name, class, role, under a scrambled key; readable on the site).
- **One answer per person.** A site answer and a Discord answer for the same character count once (the newer wins, keeping the older one's role if the newer has none). Same character means linked, or a Discord name that matches one roster character nobody is linked to.
- **Linking (optional, no website needed):** when someone's Discord name matches one roster character, their first Going asks "Are you Clark Clark?" with That's me / Not me. `/raid link character:` links to any roster character picked from a list (for names that don't match), unless someone else already has it; `/raid unlink` undoes it. (The site's `#discord/<code>` page and `linkDiscord` are kept but no longer offered.) Linked people show as their character on the post and the site. Links are in `discordLinks/` (`test_discordLinks` in test mode), server-only.

**Round 2 (12 Dec 2026):**
- Answers are **Going / Late / Tentative / Bench / Can't**. Late counts as going (⏰ on the post, "late" on the site). Bench has its own list.
- **Role limits:** once a role is full for the raid's size, later Going answers for it show under Bench "(tanks full)" until a spot frees up.
- **Weekly raids:** `/raidplan new` asks **repeat: Just once / Every week** (right after date and time; `/raidplan edit` can change it). Every week makes next week's night (and post) once this one starts. `/raidplan cancel stop_repeating:True` stops it.
- `/raidplan groups` gives a balanced groups-of-5 list (private, or `share:True` to post it).
- `/char name:` shows a character card (level, class, gear, professions), privately unless `share:True`.
- Names on the post carry ✓ (ready), a level under 60, or ⚠ (Onyxia, no Drakefire Amulet seen).
- **Attendance:** when a night starts, everyone Going or Late is saved in `raidAttendance/<plan id>`; character pages show "Raid nights: N signed up".
- **Warcraft Logs:** `wclSync` (functions/wcl.js, every hour) finds the guild's newest Warcraft Logs reports (starting from the first one shared, `WCL.seed`) and copies each boss pull into `guild/wcl`: kill or wipe, time, everyone's damage and healing on kills, deaths on every pull, and the raid's boss list. The site shows it as **From the Logs** on a Raid Helper raid's page, **Raid logs** on character pages (best per boss), a **Raid Logs** card on Records (Damage, Healing, Deaths) with three titles (Bloodletter, Lifebinder, Floor Inspector), and Raid Firsts says how many bosses are down ("Cleared" only once every boss in the logs' list is dead). Off until `WCL.on` is true. When Warcraft Logs leaves a guildie's parse out, an officer can type it in with **Add missing parses** under From the Logs on the raid's page; it's saved in `guild/rhArt.parses`, which the hourly check never touches, and a real parse always wins. To switch it on: 1) make a client at https://www.warcraftlogs.com/api/clients/ (redirect URL https://bloodandtears.web.app, not public); 2) save its Client ID and Secret as repo secrets `WCL_CLIENT_ID` and `WCL_CLIENT_SECRET`; 3) run **Set the server keys**; 4) set `WCL.on: true`, push, **Deploy the server**.
- **Raid Helper events on the Raids page:** `raidHelperSync` copies upcoming Raid Helper events into `guild/raidhelper` every 30 minutes. It only exists once `RAIDHELPER.serverId` is set. To switch it on (try it in a test server first): 1) add Raid Helper to the server; 2) the server owner or an admin types `/apikey` there and copies the key; 3) save it as repo secret `RAIDHELPER_KEY`, then run **Set the server keys**; 4) put the server's ID in `RAIDHELPER.serverId` in `raidbot.js`, push, **Deploy the server**.

**No pings or mentions:** the Guild Master asked for a sign-up post only (11 Dec 2026), so there are no reminders or role pings, and every message the bot sends tells Discord not to notify anyone. Private replies are seen only by the person who tapped. Don't add pings back without asking him.

**Switching it on** (anyone can make the bot; only the invite needs Manage Server on the server it joins):
1. discord.com/developers/applications → New Application. From General Information copy the **Application ID** and **Public Key** into `RAIDBOT` in `raidbot.js`, and set `on: true`.
2. Bot → Reset Token → copy it. GitHub repo → Settings → Secrets and variables → Actions → New repository secret `DISCORD_BOT_TOKEN`. Then Actions → **Set the server keys** → Run workflow.
3. Actions → **Deploy the server** (functions and rules), then **Deploy the site**.
4. Developer Portal → General Information → **Interactions Endpoint URL**: `https://australia-southeast1-loot-goblins-roster.cloudfunctions.net/raidbotInteractions` → Save.
5. Invite: `https://discord.com/oauth2/authorize?client_id=<APP ID>&scope=bot+applications.commands&permissions=84992` (View Channels, Send Messages, Embed Links, Read Message History), opened by someone with Manage Server on that server. The commands show up within 15 minutes.
6. For the real guild: `test: false`, push, Deploy the server.

Costs: one more scheduled job (every 15 minutes) and a few function calls per tap, inside the free allowance. The first tap after a quiet spell can take a couple of seconds while the function wakes. For now the guild uses Raid Helper; this is Clark's experiment.

## Switched off or removed

- **Discord posting** (webhooks and the daily digest) is switched off with `DISCORD_ON = false` in `functions/index.js`. The code is still there and does nothing. `docs/HISTORY.md` has the steps to turn it back on.
- **Removed:** the empty offline worker (`sw.js`; the page now lets go of old copies), group posts, events, trade orders, wishlists, notes, hand-edited gear and professions, achievements, the Discord slash commands, Rivals, and the card games (Card Duels, Draft Duel, Guess the Guildie; old links open Cards). Old data from these can be cleared with **Check for old data**.

## The design system drives the colours

Every colour on the site comes from the design system in `opendesigner/` (OpenDesigner). The site loads `public/ds-tokens.css`, and the short names in `index.html` (`--raised`, `--accent`, `--ginger`…) are aliases for its tokens, switching with the theme on their own. To change a colour: `python3 <opendesigner>/scripts/engine.py set overrides.dark:color.surface.raised '"#..."' --why "..."` (and `light:` for the light theme), then `engine.py build`, then `sh tools/ds-tokens.sh`, then deploy. Site-only colours (gold, ginger, trim, item qualities) are `color.site.*` tokens.

## Automatic deploys (GitHub Actions)

- **Preview:** every push to `main` that touches `public/` or `firebase.json` builds a private preview copy of the site (Firebase Hosting channel `preview`, kept 30 days). The link is in the run summary under Actions, "Preview the site".
- **Live:** Actions, "Deploy the site", Run workflow. It publishes `public/` from `main`. Nothing goes live without pressing it.
- **Server code** (functions and Firestore rules): GitHub, Actions, **Deploy the server**, Run workflow. It uses the same deploy key as the site. That key's account (`github-action-…@loot-goblins-roster.iam.gserviceaccount.com`) needs these roles, added once in Google Cloud console, IAM, pencil on that account, Add another role: Cloud Functions Admin, Cloud Run Admin, Service Account User, Cloud Scheduler Admin, Artifact Registry Administrator, Firebase Rules Admin, Firebase Extensions Viewer and Service Usage Consumer (plus Cloud Datastore Viewer, which the site deploy uses for the small character pictures). A failed run names the permission it was missing. The old way still works: `firebase deploy --only functions` from a copy outside OneDrive.
- **One-time setup:** in the project folder run `firebase init hosting:github` and give it `ClarkLuM/bloodandtears`. Answer No to its build script and its own workflows; it only needs to make the service account and the `FIREBASE_SERVICE_ACCOUNT_LOOT_GOBLINS_ROSTER` secret these workflows use.

## Automatic scribe upload

Officers and guild scribes can press "Set up automatic upload" on the Roster (Details). It makes a personal upload key (`scribeKey`; only its SHA-256 is kept, in `scribeKeys/<uid>`) and downloads `BloodAndTears-AutoUpload.cmd`, built from `public/scribe-helper.txt`. Double-clicked on Windows, it finds the WoW Forever folder, copies itself to `%LOCALAPPDATA%\BloodAndTears` and adds a scheduled task ("Blood and Tears scribe upload") that runs hidden every 15 minutes: it posts the notes file to `scribeAuto` when it has changed, and writes the site's latest addon data (kept in `guild/sitedata`) to `SiteData.lua`. Double-click it again to remove it. A new key switches the old one off.

The addon data stays fresh by itself. When an officer or scribe has the site open, it sends the file (`saveSiteData`, at most every 30 minutes) along with the parts only the browser works out: passports, titles, card of the week and the news (kept as `extra`). The server rebuilds the file from those parts and its own levels, professions, recipes, alts and guild list every hour after the armory sync (`buildSiteData`), and straight after an upload that brings new levels or recipe lists. Passports, titles and news still move only when someone has the site open.

Each upload's report (`uploadSummary`) is kept per helper in `guild/helpers` and added to the end of the file the helper fetches, with its time in `siteAt`, so the helper writes `SiteData.lua` again whenever there's a new report. A file the site turns down (the wrong file, another guild's) comes back as a report the addon shows, rather than an error the helper retries every 15 minutes.
