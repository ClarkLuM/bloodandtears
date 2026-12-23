-- This addon is split over several files, loaded in the order the .toc lists them:
--   SiteData.lua         what the site last sent (written by the site's "Download for the addon" button)
--   RecipeData.lua       every recipe, what it makes and needs (written by tools/recipes/addon_data.py)
--   BloodAndTearsScribe.lua  this file: the notes, sharing, the window and its main tabs
--   Pages.lua            the Loot tab, the Alts page and the right-click menu, built from the parts this file lends out
-- Item lookups: newer clients moved these into C_Item, so never call a missing one.
local Item = {}
do
  local function call(fn, ...)
    if not fn then return end
    local ok, a, b, c = pcall(fn, ...)
    if ok then return a, b, c end
  end
  local info = function(x) return call(GetItemInfo or (C_Item and C_Item.GetItemInfo), x) end
  function Item.link(x) local _, l = info(x); return type(l) == "string" and l or nil end
  function Item.name(x) return (info(x)) end
  function Item.quality(x) local _, _, q = info(x); return q end
  function Item.icon(id)
    if id < 0 then return (call(GetSpellTexture or (C_Spell and C_Spell.GetSpellTexture), -id)) end
    local t = call(GetItemIcon or (C_Item and C_Item.GetItemIconByID), id)
    if t then return t end
    local fn = GetItemInfoInstant or (C_Item and C_Item.GetItemInfoInstant)
    if fn then local ok, _, _, _, _, ic = pcall(fn, id); if ok then return ic end end
  end
  -- The site's recipe data (the block at the end of this file), read once when first asked for.
  local byName, lists
  local function build()
    byName, lists = {}, {}
    for prof, str in pairs(Item.rec or {}) do
      local l = {}; lists[prof] = l
      for row in str:gmatch("[^\n]+") do
        local name, skill, src, reag = row:match("^(.-)~(%d+)~(%a?)~(.*)$")
        if name then
          local e = { name = name, prof = prof, skill = tonumber(skill) or 0, src = src, reag = {} }
          for id, q in reag:gmatch("(%d+):(%d+)") do e.reag[#e.reag + 1] = { tonumber(id), tonumber(q) } end
          l[#l + 1] = e
          if not byName[name] then byName[name] = e end
        end
      end
    end
  end
  -- The data itself comes from RecipeData.lua (loaded first).
  do local _, ns = ...; if ns then Item.ids, Item.rec, Item.rn, Item.where = ns.ids or {}, ns.rec or {}, ns.rn or {}, ns.where or {} end end
  function Item.info(name) if not byName then build() end return name and byName[name] or nil end
  function Item.list(prof) if not byName then build() end return lists[prof] end
  function Item.reagName(id) return (Item.rn and Item.rn[id]) or ("item " .. id) end
  Item.SRC = { T = "from a trainer", R = "from a recipe (vendor, drop or quest)", A = "known automatically" }
  -- Where to get a recipe, from the site's data: "Sold by X (Zone)", "Drops from Y", "Quest: Z"... (nil if unknown)
  function Item.whereText(e) return e and Item.where and Item.where[e.prof .. "|" .. e.name] or nil end
  -- Adds what a recipe needs to the tooltip being shown.
  function Item.tipRecipe(name)
    local e = Item.info(name)
    if not e then return end
    GameTooltip:AddLine(" ")
    GameTooltip:AddLine(e.prof .. " " .. e.skill .. (Item.SRC[e.src] and (", " .. Item.SRC[e.src]) or ""), 1, 0.82, 0)
    local where = Item.whereText(e)
    if where and e.src == "R" then GameTooltip:AddLine("Recipe: " .. where, 0.70, 0.85, 1, true) end
    for _, r in ipairs(e.reag) do GameTooltip:AddLine(r[2] .. " x " .. Item.reagName(r[1]), 1, 1, 1) end
  end
end

-- Blood and Tears Scribe
-- While you play, this reads the in-game guild list every five minutes and notes, for each member: their level (and when
-- it went up), rank,
-- when they were last online, which days they were on, and the last zone they were seen in. It adds up how long
-- guildies spend in each zone (for the site's zone map). It also notes how many
-- guildies are online each hour, joins and leaves, who was in your group inside a dungeon or raid, every boss your
-- group kills there and the good loot it gets, and the
-- recipes your own characters know (when you open a profession window).
--
-- Everything is kept in BloodAndTearsScribeDB. The game saves it to
--   World of Warcraft\_forever_\WTF\Account\<ACCOUNT>\SavedVariables\BloodAndTearsScribe.lua
-- when you log out or type /reload. Upload THAT file on the site (Roster > Details > Upload the scribe file),
-- not this one: this is the addon itself. The notes file starts with "BloodAndTearsScribeDB = {".
-- From 0.10.0 copies of the addon in the guild share their notes with each other over the game's hidden addon channel
-- (never outside the game; the Scribe tab can turn it off): hours online, zone time, dungeon runs and boss kills,
-- last-seen times, and each player's own professions and recipes. So one upload carries what every scribe saw.
-- It keeps out of your chat: a small window (the addons menu by the minimap) shows who's online and where, today's
-- runs, drops and dings, the site's news, your recipes and what's in the notes file. Settings are on Options > AddOns.

local ADDON, NS = ...
NS = NS or {}
local VERSION = 7
local DAYS_KEPT = 60          -- days of "seen" days kept per member
local HOURS_KEPT = 42         -- days of hourly online counts kept
local EVENTS_KEPT = 200       -- joins and leaves
local RAIDS_KEPT = 60
local RUNS_KEPT = 120         -- dungeon runs (who was in your group inside a dungeon, per dungeon per day)
local KILLS_KEPT = 300        -- boss kills in dungeons and raids
local CLEARS_KEPT = 200       -- timed dungeon runs (entering to the last boss), for the site's Fastest clears
local LOOT_KEPT = 300         -- uncommon-or-better loot your group received inside dungeons and raids
local ZONE_DAYS_KEPT = 42    -- days of minutes-per-zone kept
local PERTH = 8 * 3600        -- the guild's day runs on Perth time

local f = CreateFrame("Frame")
local db
local refresh = function() end   -- redraws the window; set further down, once the window exists
local ui = {}   -- the window, the addons menu entry and the session summary fill this in below
local shareRecipes = function() end   -- sends a freshly read recipe list to other scribes; set with the sharing below

local function now() return (GetServerTime and GetServerTime()) or time() end
local function dayOf(t) return date("!%Y-%m-%d", t + PERTH) end
local function hourOf(t) return date("!%Y-%m-%d %H", t + PERTH) end
local function short(n) return n and (Ambiguate and Ambiguate(n, "none") or n:gsub("%-.*$", "")) end
-- The scribe only notes and shares while this character is in Blood and Tears (0.23.0), the same name check the site
-- does on upload. On a character in another guild (or none) it rests: nothing is noted, sent or taken in, so another
-- guild's members can never get into the notes or reach other scribes.
local function inOurGuild()
  if not IsInGuild() then return false end
  local g = GetGuildInfo("player")
  return type(g) == "string" and (g:lower():gsub("^%s+", ""):gsub("%s+$", ""):gsub("%s+", " ")) == "blood and tears"
end
local GUILD_ONLY = { GUILD_ROSTER_UPDATE = true, GROUP_ROSTER_UPDATE = true, ZONE_CHANGED_NEW_AREA = true, PLAYER_ENTERING_WORLD = true,
  ENCOUNTER_END = true, CHAT_MSG_LOOT = true, CHAT_MSG_SYSTEM = true, CHAT_MSG_ADDON = true }

local function init()
  BloodAndTearsScribeDB = BloodAndTearsScribeDB or {}
  db = BloodAndTearsScribeDB
  db.v = VERSION
  db.members = db.members or {}
  db.events = db.events or {}
  db.raids = db.raids or {}
  db.hours = db.hours or {}
  db.recipes = db.recipes or {}
  db.runs = db.runs or {}
  db.kills = db.kills or {}
  db.loot = db.loot or {}
  db.lastHours = db.lastHours or {}
  db.zones = db.zones or {}
  db.zoneSeen = db.zoneSeen or {}
  db.ui = db.ui or {}
  db.joined = db.joined or {}   -- when the scribe saw each guildie join (for "a month in the guild")
  db.profs = db.profs or {}     -- professions and skill each scribe shares for its own character
  db.stamps = db.stamps or {}   -- dungeons a player marked as done on the Dungeons tab, per character
  db.mine = db.mine or {}       -- this account's characters that have logged in with the scribe (for alts and mains)
  db.itemIds = db.itemIds or {} -- what each recipe makes, by item id (for item tooltips in the recipe search)
  db.clears = db.clears or {}   -- timed dungeon runs: when the group went in, the last boss kill, which bosses (0.22.0)
  db.played = db.played or {}   -- per character, time played (seconds) when it reached each level (0.22.0)
  if db.ui.pip == nil then db.ui.pip = true end
  if db.ui.share == nil then db.ui.share = true end
  if db.ui.makers == nil then db.ui.makers = true end        -- who can make an item, on its tooltip (0.24.0)
  if db.ui.mapOn == nil then db.ui.mapOn = true end          -- everything the scribe does on the world map (0.24.0)
  if db.ui.mapShow == nil then db.ui.mapShow = true end      -- the map button's own show or hide
  if db.ui.mapShare == nil then db.ui.mapShare = true end    -- your own spot on theirs
  if db.ui.summary == nil then db.ui.summary = true end
  db.quiet = nil
  -- The site's file (SiteData.lua) is replaced by every addon update, so keep a copy in the saved notes (0.23.0).
  local file = BloodAndTearsSiteData
  if type(file) == "table" and tonumber(file.t) and (type(db.site) ~= "table" or tonumber(file.t) > (tonumber(db.site.t) or 0)) then db.site = file end
end
-- What the site last sent: the newest of the file, the saved copy, and the news another scribe passed on (0.23.0).
-- Shared news only carries the news and the raid countdown; everything else comes from this player's own copy.
local function siteData()
  if not db then return type(BloodAndTearsSiteData) == "table" and BloodAndTearsSiteData or nil end
  local file = type(BloodAndTearsSiteData) == "table" and BloodAndTearsSiteData or nil
  local base = file
  if type(db.site) == "table" and (not file or (tonumber(db.site.t) or 0) > (tonumber(file.t) or 0)) then base = db.site end
  local sn = db.siteNews
  if type(sn) == "table" and (tonumber(sn.t) or 0) > (base and tonumber(base.t) or 0) then
    return setmetatable({ t = sn.t, news = sn.news, raidsOpen = sn.raidsOpen, fromScribe = sn.from }, { __index = base or {} })
  end
  return base
end

-- Who's online right now, from the latest guild list read (not saved).
local onlineNow = {}
local notes = {}   -- guild list public notes, for "alt of X" (not saved)

local function note(who, what)
  local e = { t = now(), who = who, what = what }
  table.insert(db.events, e)
  while #db.events > EVENTS_KEPT do table.remove(db.events, 1) end
end

local function prune()
  local dayCut, hourCut = dayOf(now() - DAYS_KEPT * 86400), hourOf(now() - HOURS_KEPT * 86400)
  local upCut = now() - DAYS_KEPT * 86400
  for _, m in pairs(db.members) do
    if m.days then for d in pairs(m.days) do if d < dayCut then m.days[d] = nil end end end
    if m.ups then for l, t in pairs(m.ups) do if t < upCut then m.ups[l] = nil end end end
  end
  for h in pairs(db.hours) do if h < hourCut then db.hours[h] = nil end end
  for h in pairs(db.lastHours) do if h < hourCut then db.lastHours[h] = nil end end
  local zoneCut = dayOf(now() - ZONE_DAYS_KEPT * 86400)
  for d in pairs(db.zones) do if d < zoneCut then db.zones[d] = nil end end
  local keys = {}
  for k in pairs(db.raids) do keys[#keys + 1] = k end
  table.sort(keys)
  for i = 1, #keys - RAIDS_KEPT do db.raids[keys[i]] = nil end
  local rk = {}
  for k in pairs(db.runs) do rk[#rk + 1] = k end
  table.sort(rk)
  for i = 1, #rk - RUNS_KEPT do db.runs[rk[i]] = nil end
  while #db.kills > KILLS_KEPT do table.remove(db.kills, 1) end
  while #db.clears > CLEARS_KEPT do table.remove(db.clears, 1) end
  while #db.loot > LOOT_KEPT do table.remove(db.loot, 1) end
end

-- The game only lists offline guildies when "Show Offline Members" is ticked in the guild window. Without it the
-- list holds just the people online, so their levels were the only ones noted and everyone else looked "gone".
-- So the scribe ticks it while it reads, then puts your setting back straight after.
local showOffline = GetGuildRosterShowOffline or (C_GuildInfo and C_GuildInfo.GetShowOffline)
local setShowOffline = SetGuildRosterShowOffline or (C_GuildInfo and C_GuildInfo.SetShowOffline)
local putBack = false

local function askRoster()
  if not inOurGuild() then return end
  if showOffline and setShowOffline and not showOffline() then putBack = true; setShowOffline(true) end
  if C_GuildInfo and C_GuildInfo.GuildRoster then C_GuildInfo.GuildRoster() elseif GuildRoster then GuildRoster() end
end

local function readRoster()
  if not db or not inOurGuild() then return end
  local n = GetNumGuildMembers() or 0
  if n == 0 then return end
  -- A list without the offline guildies is only half the picture: note the people online, but don't mark anyone gone.
  local full_list = not showOffline or showOffline()
  local t = now()
  db.guild = GetGuildInfo("player")
  db.realm = GetRealmName()
  db.by = UnitName("player")
  db.at = t
  local today, present, online = dayOf(t), {}, 0
  wipe(onlineNow)
  for i = 1, n do
    local full, rankName, _, level, _, zone, pubNote, _, isOnline, _, classFile = GetGuildRosterInfo(i)
    if full then
      notes[short(full)] = pubNote
      local name = short(full)
      present[name] = true
      local m = db.members[name]
      if not m then
        m = { days = {} }
        db.members[name] = m
      end
      m.days = m.days or {}
      -- Level-ups: when the list first shows a higher level, note the time against each new level, so the site can
      -- date the ding (to within the five-minute read while you're online; otherwise the first read that sees it).
      if type(level) == "number" and type(m.level) == "number" and level > m.level then
        m.ups = m.ups or {}
        for l = m.level + 1, level do m.ups[l] = m.ups[l] or t end
      end
      m.level, m.class, m.rank = level, classFile, rankName
      m.gone = nil
      if isOnline then
        online = online + 1
        onlineNow[#onlineNow + 1] = { name = name, class = classFile, level = level, zone = zone }
        m.last = t
        m.zone = zone
        m.days[today] = true
        -- Time in each zone: the minutes since this guildie was last seen online, counted against the zone they're in now.
        -- The first sighting of a session counts as one five-minute read; a long gap (the scribe was offline) counts the same.
        if zone and zone ~= "" then
          local since = db.zoneSeen[name] and (t - db.zoneSeen[name]) or 300
          if since > 600 or since < 0 then since = 300 end
          local zd = db.zones[today] or {}
          db.zones[today] = zd
          zd[zone] = zd[zone] or {}
          zd[zone][name] = math.floor(((zd[zone][name] or 0) + since / 60) * 10 + 0.5) / 10
        end
        db.zoneSeen[name] = t
      else
        db.zoneSeen[name] = nil
      end
      if not isOnline and GetGuildRosterLastOnline then
        local y, mo, d, h = GetGuildRosterLastOnline(i)
        if y then
          local last = t - (((y or 0) * 365 + (mo or 0) * 30 + (d or 0)) * 86400 + (h or 0) * 3600)
          -- The game only gives whole hours, so keep whichever is more recent.
          if not m.last or last > m.last + 3600 then m.last = last end
          if (y or 0) == 0 and (mo or 0) == 0 and (d or 0) == 0 then m.days[dayOf(last)] = true end
          -- Backfill for "When the Guild Plays": the hour each offline guildie was last on counts as an hour someone
          -- played, even if nobody running the scribe was online then. Only each person's latest session is known.
          if (y or 0) == 0 and (mo or 0) == 0 and (d or 0) < HOURS_KEPT then
            local hk = hourOf(last)
            db.lastHours[hk] = db.lastHours[hk] or {}
            db.lastHours[hk][name] = true
          end
        end
      end
    end
  end
  -- Anyone no longer on the list is kept but marked as gone, so the site can tell leavers from quiet players.
  if full_list then for name, m in pairs(db.members) do if not present[name] then m.gone = true end end end
  if putBack and full_list and setShowOffline then putBack = false; C_Timer.After(0, function() setShowOffline(false) end) end
  local hk = hourOf(t)
  if (db.hours[hk] or 0) < online then db.hours[hk] = online end
  for h, names in pairs(db.lastHours) do
    local n = 0
    for _ in pairs(names) do n = n + 1 end
    if h ~= hk and (db.hours[h] or 0) < n then db.hours[h] = n end
  end
  prune()
  refresh()
end

-- Raid nights: who was in the raid group inside a raid, once per raid per day.
-- The raid's own name comes from the instance (0.22.1): some raids report the outdoor zone they sit in
-- (Winterspring, Mount Hyjal) as the zone text, which made one raid night look like three.
local function readRaid()
  if not db or not IsInRaid or not IsInRaid() then return end
  local instanceName, instanceType = GetInstanceInfo()
  if instanceType ~= "raid" then return end
  local zone = (instanceName and instanceName ~= "" and instanceName) or GetRealZoneText() or "Raid"
  local key = dayOf(now()) .. " " .. zone
  local r = db.raids[key] or { zone = zone, day = dayOf(now()), who = {} }
  for i = 1, (GetNumGroupMembers and GetNumGroupMembers() or 0) do
    local name = GetRaidRosterInfo(i)
    if name then r.who[short(name)] = true end
  end
  db.raids[key] = r
end

-- Turns the game's own message (in whatever language it's running) into a pattern to read names and items from.
local function pattern(s)
  if type(s) ~= "string" then return nil end
  -- "%1$s" (numbered) becomes "%s"; every magic character, "%" included, is escaped; then "%s" and "%d" become captures.
  local p = s:gsub("%%%%", "\1"):gsub("%%%d+%$", "%%"):gsub("[%^%$%(%)%.%[%]%*%+%-%?%%]", "%%%0"):gsub("%%%%s", "(.+)"):gsub("%%%%d", "(%%d+)")
  p = "^" .. p:gsub("\1", "%%%%") .. "$"
  if not pcall(string.match, "", p) then return nil end
  return p
end

-- Dungeons: who was in your group inside a dungeon (once per dungeon per day), every boss your group kills, and the
-- uncommon-or-better loot your group gets there. The site turns these into Dungeon Passport stamps for everyone who
-- was there, a line in the Guild Feed for each kill, and loot lines. Only your own group is visible to the addon.
local function groupNames()
  local out, me = {}, UnitName("player")
  if me then out[short(me)] = true end
  if IsInRaid and IsInRaid() then
    for i = 1, (GetNumGroupMembers and GetNumGroupMembers() or 0) do local n = GetRaidRosterInfo(i); if n then out[short(n)] = true end end
  else
    for i = 1, 4 do local n = UnitName("party" .. i); if n then out[short(n)] = true end end
  end
  return out
end
local function inInstance()
  local name, instanceType = GetInstanceInfo()
  if instanceType == "party" or instanceType == "raid" then return name, instanceType end
end
-- Run timing (0.22.0): a timed run starts when the group goes into a dungeon and ends at the last boss it kills there.
-- Going out and back in (a corpse run) keeps the same run. Killing a boss that this run already killed means the
-- dungeon was reset, so a new run starts from when you last went in. A run first seen after a login or /reload inside
-- the dungeon is marked "late": its start isn't known, so the site leaves it off the Fastest clears.
local inside, wentIn, loginAt = nil, 0, 0
local function clearFor(zone)
  local c = db.clears[#db.clears]
  if c and c.zone == zone and now() - (c.t1 or c.t0) < 7200 then return c end
end
local function newClear(zone, t0)
  local c = { zone = zone, t0 = t0, n = 0, b = {}, who = {} }
  if now() - loginAt < 20 and t0 >= loginAt then c.late = true end
  table.insert(db.clears, c)
  return c
end
local function timeRun(zone)
  if inside ~= zone then inside = zone; wentIn = now() end
  local c = clearFor(zone) or newClear(zone, now())
  for n in pairs(groupNames()) do c.who[n] = true end
end
local function timeKill(zone, boss)
  local c = clearFor(zone) or newClear(zone, wentIn > 0 and wentIn or now())
  if c.b[boss] then c = newClear(zone, wentIn > 0 and wentIn or now()) end
  c.b[boss] = true; c.n = c.n + 1; c.t1 = now()
  for n in pairs(groupNames()) do c.who[n] = true end
end
local function readRun()
  if not db then return end
  local zone, kind = inInstance()
  if kind ~= "party" or not zone then inside = nil return end
  pcall(timeRun, zone)
  local key = dayOf(now()) .. " " .. zone
  local r = db.runs[key] or { zone = zone, day = dayOf(now()), who = {} }
  for n in pairs(groupNames()) do r.who[n] = true end
  db.runs[key] = r
end
-- Nothing goes to chat any more: what the scribe notes shows in its window.
local TAG = "|cffe0a862Blood and Tears Scribe|r: "
-- A group member's guild list entry. In Forever a name can have two parts and the group shows only the first.
local function guildie(name)
  if not name or not db then return nil end
  if db.members[name] then return db.members[name], name end
  for full, m in pairs(db.members) do if full:sub(1, #name + 1) == name .. " " then return m, full end end
end
local function guildiesIn(who)
  local n = 0
  for name in pairs(who) do if guildie(name) then n = n + 1 end end
  return n
end
local function bossKilled(boss, success)
  if not db or success ~= 1 or not boss then return end
  local zone = inInstance() or GetRealZoneText()
  local who = groupNames()
  table.insert(db.kills, { t = now(), zone = zone, boss = boss, who = who })
  readRun()
  local _, kind = inInstance()
  if kind == "party" and zone then pcall(timeKill, zone, boss) end
  prune()
  refresh()
end
local QCOL = { ["9d9d9d"] = 0, ffffff = 1, ["1eff00"] = 2, ["0070dd"] = 3, a335ee = 4, ff8000 = 5, e6cc80 = 6 }
local LOOT_OTHER, LOOT_OTHER_N = pattern(LOOT_ITEM), pattern(LOOT_ITEM_MULTIPLE)
local LOOT_ME, LOOT_ME_N = pattern(LOOT_ITEM_SELF), pattern(LOOT_ITEM_SELF_MULTIPLE)
local function lootSeen(msg)
  if not db or not msg then return end
  local zone = inInstance()
  if not zone then return end
  local who, link
  if LOOT_ME_N then link = msg:match(LOOT_ME_N) end
  if not link and LOOT_ME then link = msg:match(LOOT_ME) end
  if link then who = UnitName("player")
  else
    if LOOT_OTHER_N then who, link = msg:match(LOOT_OTHER_N) end
    if not link and LOOT_OTHER then who, link = msg:match(LOOT_OTHER) end
  end
  if not who or not link then return end
  -- Only guildies' loot: pugs in the group are left out (here, in the window and on the site).
  if who ~= UnitName("player") and not guildie(short(who)) then return end
  local id = tonumber(link:match("item:(%d+)"))
  local name = link:match("%[(.-)%]")
  local col = link:match("|c%x%x(%x%x%x%x%x%x)")
  local q = col and QCOL[col:lower()]
  if not q then q = Item.quality(link) end
  if not id or not name or not q or q < 2 then return end
  table.insert(db.loot, { t = now(), who = short(who), id = id, q = q, name = name, zone = zone })
  prune()
  refresh()
end

-- "X has joined the guild." and friends, using the game's own wording so it works in any language.
local JOIN, LEAVE, REMOVED = pattern(ERR_GUILD_JOIN_S), pattern(ERR_GUILD_LEAVE_S), pattern(ERR_GUILD_REMOVE_SS)
local LEARNED = pattern(ERR_LEARN_RECIPE_S)
local readRecipes, readCraft -- below
local function system(msg)
  if not db or not msg then return end
  -- "You have learned how to create a new item: X": the Recipes tab asks for X's profession (only that one) to be
  -- read again. If the profession window is open it's simply read again a moment later, so nothing is asked.
  local recipe = LEARNED and msg:match(LEARNED)
  if recipe then
    recipe = recipe:gsub("%.$", "")
    local e = Item.info(recipe)
    local me = UnitName("player") or "?"
    if e and e.prof then
      db.ui.learnedBy = db.ui.learnedBy or {}
      db.ui.learnedBy[me] = db.ui.learnedBy[me] or {}
      db.ui.learnedBy[me][e.prof] = now()
    end
    C_Timer.After(1, function()
      if (TradeSkillFrame and TradeSkillFrame:IsShown()) or (ProfessionsFrame and ProfessionsFrame:IsShown()) then pcall(readRecipes) end
      if CraftFrame and CraftFrame:IsShown() then pcall(readCraft) end
      refresh()
    end)
    refresh()
    return
  end
  local who, what
  if JOIN then who = msg:match(JOIN); what = "joined" end
  if not who and LEAVE then who = msg:match(LEAVE); what = "left" end
  if not who and REMOVED then who = msg:match(REMOVED); what = "removed" end
  if not who then return end
  note(short(who), what)
  if what == "joined" then db.joined[short(who)] = now() end
  refresh()
  askRoster()
end

-- Your own level-ups, timed exactly (the game says when you ding). In Forever the game's "who am I" gives only the
-- first part of a two-part name, so match it to the one guild list name that starts with it.
local function myEntry()
  local me = UnitName("player")
  if not me or not db then return nil end
  if db.members[me] then return db.members[me] end
  local found
  for name, m in pairs(db.members) do
    if name:sub(1, #me + 1) == me .. " " then if found then return nil end found = m end
  end
  return found
end
-- Time played at each level (0.22.0), for the site's level pace. The game's "time played" answer gives the total and
-- the time at this level, so total minus that is when this level was reached. Asked quietly at login and after each
-- ding: the usual "Total time played" lines are kept out of chat when the scribe asked.
local quietPlayed = false
local function askPlayed()
  if not RequestTimePlayed then return end
  quietPlayed = true
  C_Timer.After(6, function() quietPlayed = false end)
  pcall(RequestTimePlayed)
end
if type(ChatFrame_DisplayTimePlayed) == "function" then
  local orig = ChatFrame_DisplayTimePlayed
  ChatFrame_DisplayTimePlayed = function(...) if quietPlayed then quietPlayed = false return end return orig(...) end
end
local function timePlayed(total, thisLevel)
  local me, lv = UnitName("player"), UnitLevel("player")
  if not db or not me or type(total) ~= "number" or type(thisLevel) ~= "number" or not lv or lv < 1 then return end
  local p = db.played[me] or {}; db.played[me] = p
  p[lv] = math.max(0, math.floor(total - thisLevel))
  if lv == 1 then p[1] = 0 end
end
local function levelUp(newLevel)
  local m = myEntry()
  if not m or type(newLevel) ~= "number" then return end
  m.ups = m.ups or {}
  m.ups[newLevel] = now()
  m.level = newLevel
  C_Timer.After(3, askPlayed)
  refresh()
end

-- Your own characters' recipes, read when you open a profession window. Tries the newer and the older game functions.
-- The item a recipe makes, from its link, so the recipe search can show the item's tooltip.
local function noteItem(name, link)
  local id = link and tonumber(link:match("item:(%d+)"))
  if name and id then db.itemIds[name] = id end
end
readRecipes = function()
  if not db then return end
  local me, prof, names = UnitName("player"), nil, {}
  if C_TradeSkillUI and C_TradeSkillUI.GetAllRecipeIDs then
    if C_TradeSkillUI.IsTradeSkillLinked and C_TradeSkillUI.IsTradeSkillLinked() then return end
    if C_TradeSkillUI.IsTradeSkillGuild and C_TradeSkillUI.IsTradeSkillGuild() then return end
    local ok, info = pcall(C_TradeSkillUI.GetBaseProfessionInfo)
    prof = ok and info and info.professionName or nil
    if not prof and C_TradeSkillUI.GetTradeSkillLine then local ok2, _, name = pcall(C_TradeSkillUI.GetTradeSkillLine); prof = ok2 and name or nil end
    for _, id in ipairs(C_TradeSkillUI.GetAllRecipeIDs() or {}) do
      local r = C_TradeSkillUI.GetRecipeInfo(id)
      if r and r.learned and r.name then
        names[#names + 1] = r.name
        if C_TradeSkillUI.GetRecipeItemLink then local ok3, l = pcall(C_TradeSkillUI.GetRecipeItemLink, id); if ok3 then noteItem(r.name, l) end end
      end
    end
  elseif GetTradeSkillLine and GetNumTradeSkills then
    prof = GetTradeSkillLine()
    for i = 1, GetNumTradeSkills() do
      local name, kind = GetTradeSkillInfo(i)
      if name and kind ~= "header" then
        names[#names + 1] = name
        if GetTradeSkillItemLink then local ok3, l = pcall(GetTradeSkillItemLink, i); if ok3 then noteItem(name, l) end end
      end
    end
  end
  if not prof or prof == "" or prof == "UNKNOWN" or #names == 0 then return end
  table.sort(names)
  db.recipes[me] = db.recipes[me] or {}
  db.recipes[me][prof] = { at = now(), list = names }
  shareRecipes(me, prof)
  ui.recipesNew = (ui.recipesNew or 0) + 1
  refresh()
end
-- Enchanting (and Beast Training) use the older Craft window, which the trade skill functions don't see.
readCraft = function()
  if not db or not GetNumCrafts then return end
  local me, names = UnitName("player"), {}
  local prof = (GetCraftDisplaySkillLine and GetCraftDisplaySkillLine()) or (GetCraftName and GetCraftName())
  if not prof or prof == "" or prof == "UNKNOWN" or prof == "Beast Training" then return end
  for i = 1, GetNumCrafts() do
    local name, _, kind = GetCraftInfo(i)
    if name and kind ~= "header" then
      names[#names + 1] = name
      if GetCraftItemLink then local ok3, l = pcall(GetCraftItemLink, i); if ok3 then noteItem(name, l) end end
    end
  end
  if #names == 0 then return end
  table.sort(names)
  db.recipes[me] = db.recipes[me] or {}
  db.recipes[me][prof] = { at = now(), list = names }
  shareRecipes(me, prof)
  ui.recipesNew = (ui.recipesNew or 0) + 1
  refresh()
end

ui.siteData = siteData
f:SetScript("OnEvent", function(_, event, ...)
  -- Never pop a Lua error at the player: anything that goes wrong is kept (the last 10) in the saved notes instead.
  local ok, err = pcall(function(a1, a2, a3, a4, a5)
  if GUILD_ONLY[event] and not inOurGuild() then
    if event == "PLAYER_ENTERING_WORLD" and (a1 or a2) then loginAt = now() end
    return
  end
  if event == "ADDON_LOADED" and a1 == ADDON then
    init()
  elseif event == "PLAYER_LOGIN" then
    askRoster()
    -- The guild list only refreshes when asked: ask every five minutes.
    C_Timer.NewTicker(300, askRoster)
    loginAt = now()
    C_Timer.After(12, askPlayed)
    if ui.login then pcall(ui.login) end
  elseif event == "GUILD_ROSTER_UPDATE" then
    readRoster()
    -- Drop pugs' loot noted by older versions, once the guild list is known.
    if next(db.members) then
      local mine = short(UnitName("player"))
      for i = #db.loot, 1, -1 do local w = db.loot[i].who; if w ~= mine and not guildie(w) then table.remove(db.loot, i) end end
    end
  elseif event == "GROUP_ROSTER_UPDATE" or event == "ZONE_CHANGED_NEW_AREA" or event == "PLAYER_ENTERING_WORLD" then
    if event == "PLAYER_ENTERING_WORLD" and (a1 or a2) then loginAt = now() end
    readRaid()
    pcall(readRun)
  elseif event == "ENCOUNTER_END" then
    pcall(bossKilled, a2, a5)
  elseif event == "CHAT_MSG_LOOT" then
    pcall(lootSeen, a1)
  elseif event == "CHAT_MSG_SYSTEM" then
    system(a1)
  elseif event == "TRADE_SKILL_SHOW" or event == "TRADE_SKILL_LIST_UPDATE" or event == "TRADE_SKILL_UPDATE" then
    readRecipes()
  elseif event == "CRAFT_SHOW" or event == "CRAFT_UPDATE" then
    pcall(readCraft)
  elseif event == "SKILL_LINES_CHANGED" then
    if ui.skills then pcall(ui.skills) end
  elseif event == "PLAYER_REGEN_DISABLED" then
    if ui.combat then ui.combat() end
  elseif event == "PLAYER_REGEN_ENABLED" then
    askRoster()
    refresh()
  elseif event == "PLAYER_LEVEL_UP" then
    levelUp(a1)
    if not myEntry() then C_Timer.After(3, askPlayed) end
  elseif event == "TIME_PLAYED_MSG" then
    timePlayed(a1, a2)
  elseif event == "CHAT_MSG_ADDON" then
    if ui.addonMsg then pcall(ui.addonMsg, a1, a2, a3, a4) end
  end
  end, ...)
  if not ok and db then
    db.errs = db.errs or {}
    table.insert(db.errs, date("%Y-%m-%d %H:%M ") .. tostring(event) .. ": " .. tostring(err))
    while #db.errs > 10 do table.remove(db.errs, 1) end
  end
end)
for _, e in ipairs({ "ADDON_LOADED", "PLAYER_LOGIN", "GUILD_ROSTER_UPDATE", "GROUP_ROSTER_UPDATE", "ZONE_CHANGED_NEW_AREA",
  "CHAT_MSG_SYSTEM", "TRADE_SKILL_SHOW", "TRADE_SKILL_LIST_UPDATE", "TRADE_SKILL_UPDATE", "PLAYER_REGEN_ENABLED", "PLAYER_REGEN_DISABLED", "PLAYER_LEVEL_UP", "PLAYER_ENTERING_WORLD", "ENCOUNTER_END", "CHAT_MSG_LOOT",
  "CRAFT_SHOW", "CRAFT_UPDATE", "SKILL_LINES_CHANGED", "TIME_PLAYED_MSG",
  "CHAT_MSG_ADDON" }) do
  pcall(f.RegisterEvent, f, e)
end


---------------------------------------------------------------------------------------------------------------------
-- The window: the addons menu by the minimap opens it, with its tabs. Built in code with the game's own
-- fonts and plain coloured textures, so it needs no other files except the gingerbread logo (logo.tga).
---------------------------------------------------------------------------------------------------------------------
local LOGO = "Interface\\AddOns\\" .. (ADDON or "BloodAndTearsScribe") .. "\\logo"
local GOLD, DIM, INK = "|cffffd100", "|cff999999", "|cffffffff"   -- the game's own gold, grey and white (like Clark's Simple addons)
local QHEX = { [0] = "|cff9d9d9d", "|cffffffff", "|cff1eff00", "|cff0070dd", "|cffa335ee", "|cffff8000", "|cffe6cc80" }
local W = 480
local COL = W - 36   -- the column every row, heading, button and tile starts and ends on; text sits 8 inside it
-- Small pictures inside text (the game's fonts have no symbols): a sword for a run, a bag for a drop, light for a ding.
local IC_RUN, IC_LOOT, IC_DING = "|TInterface\\Icons\\INV_Sword_04:12:12|t", "|TInterface\\Icons\\INV_Misc_Bag_08:12:12|t", "|TInterface\\Icons\\Spell_Holy_InnerFire:12:12|t"
local IC_JOIN, IC_LEAVE, IC_ANNIV = "|TInterface\\Icons\\INV_Misc_Note_01:12:12|t", "|TInterface\\Icons\\Ability_Rogue_Sprint:12:12|t", "|TInterface\\Icons\\INV_Misc_Gift_01:12:12|t"
-- A class's icon (from the game's own sheet of class icons), or a dot in the class colour if the game has none.
local function dot(cls, size)
  local tc = cls and CLASS_ICON_TCOORDS and CLASS_ICON_TCOORDS[cls]
  if tc then
    size = size or 13
    return ("|TInterface\\GLUES\\CHARACTERCREATE\\UI-CHARACTERCREATE-CLASSES:%d:%d:0:0:256:256:%d:%d:%d:%d|t"):format(size, size, tc[1] * 256 + 4, tc[2] * 256 - 4, tc[3] * 256 + 4, tc[4] * 256 - 4)
  end
  local c = cls and RAID_CLASS_COLORS and RAID_CLASS_COLORS[cls]
  local r, g, b = c and c.r or 0.9, c and c.g or 0.85, c and c.b or 0.8
  return ("|TInterface\\Buttons\\WHITE8X8:7:7:0:0:8:8:0:8:0:8:%d:%d:%d|t"):format(r * 255, g * 255, b * 255)
end

-- A profession's icon, for in front of its name.
ui.PROF_ICONS = { Alchemy = "Trade_Alchemy", Blacksmithing = "Trade_BlackSmithing", Cooking = "INV_Misc_Food_15", Enchanting = "Trade_Engraving",
  Engineering = "Trade_Engineering", ["First Aid"] = "Spell_Holy_SealOfSacrifice", Fishing = "Trade_Fishing", Herbalism = "Trade_Herbalism",
  Leatherworking = "Trade_LeatherWorking", Mining = "Trade_Mining", Smelting = "Trade_Mining", Skinning = "INV_Misc_Pelt_Wolf_01", Tailoring = "Trade_Tailoring" }
ui.profIcon = function(name, size)
  local i = name and ui.PROF_ICONS[name]
  if not i then return "" end
  size = size or 14
  return "|TInterface\\Icons\\" .. i .. ":" .. size .. ":" .. size .. ":0:0:64:64:5:59:5:59|t "
end
local function classHex(cls)
  local c = cls and RAID_CLASS_COLORS and RAID_CLASS_COLORS[cls]
  if c then return c.colorStr and ("|c" .. c.colorStr) or ("|cff%02x%02x%02x"):format(c.r * 255, c.g * 255, c.b * 255) end
  return INK
end
local function first(n) return (n or ""):match("^(%S+)") or n end
local function nameIn(name, cls) return classHex(cls) .. (name or "?") .. "|r" end
-- Names on screen are full: the game's "who am I" and group lists give only the first part of a two-part name, so
-- look the rest up in the guild list.
local function fullName(n) local _, full = guildie(n); return full or n end
local function memberName(n) local m, full = guildie(n); return nameIn(full or n, m and m.class) end
-- Whose alt a character is: one of your own characters (you pick your main on the Scribe tab), what another scribe
-- shared for theirs, or a guild note that says "alt" and names a guildie. Returns the main's full name, or nil.
-- The site's snapshot (SiteData.lua, from the site's "Download for the addon"): passports, professions, recipes, alts.
local function site() local sd = siteData(); return sd and type(sd.chars) == "table" and sd or nil end
local function siteChar(name)
  local sd = site(); if not sd or not name then return nil end
  if sd.chars[name] then return sd.chars[name], name end
  for full, c in pairs(sd.chars) do if full:sub(1, #name + 1) == name .. " " then return c, full end end
end
local function myMain()
  if db.ui.main and db.mine[db.ui.main] then return db.ui.main end
  local best
  for n, c in pairs(db.mine) do if not best or (c.lv or 0) > (db.mine[best].lv or 0) then best = n end end
  return best
end
local function mainOf(name)
  local short1 = first(name)
  if db.mine[short1] then local mn = myMain(); if mn and mn ~= short1 then return fullName(mn) end return nil end
  local sc = siteChar(name)
  if sc and sc.main and sc.main ~= "" then return sc.main end
  local p = db.profs[short1] or db.profs[name]
  if p and p.main and p.main ~= "" and p.main ~= short1 then return fullName(p.main) end
  local note = notes[name] or notes[short1]
  if note and note:lower():find("alt") then
    for full in pairs(db.members) do
      local f1 = first(full)
      if f1 ~= short1 and #f1 > 2 and note:lower():find(f1:lower(), 1, true) then return full end
    end
  end
  return nil
end
local function owns(n) return n:sub(-1) == "s" and (n .. "'") or (n .. "'s") end
local function altTag(name) local mn = mainOf(name); return mn and (DIM .. "  " .. owns(mn) .. " alt|r") or "" end
local function itemText(l)
  local n = "[" .. (l.name or "?") .. "]"
  return (QHEX[l.q or 2] or QHEX[2]) .. (l.id and ("|Hitem:" .. l.id .. "|h" .. n .. "|h") or n) .. "|r"
end
local function clock(t) local h, mi = tonumber(date("!%H", t + PERTH)), date("!%M", t + PERTH); return ((h % 12 == 0) and 12 or h % 12) .. ":" .. mi .. (h < 12 and "am" or "pm") end
local function hrs(min) if min < 60 then return math.floor(min + 0.5) .. "m" elseif min < 600 then return (math.floor(min / 6 + 0.5) / 10) .. "h" else return math.floor(min / 60 + 0.5) .. "h" end end

-- Today's notes, newest first: dungeon runs (bosses grouped per dungeon), good drops, and guildies' level-ups.
local function todayFeed(since)
  local out, today = {}, dayOf(now())
  local runs = {}
  for _, k in ipairs(db.kills) do
    if dayOf(k.t) == today and (not since or k.t > since) then
      local r = runs[k.zone or "?"]
      if not r then r = { kind = "run", zone = k.zone or "?", t = k.t, n = 0, who = {} }; runs[r.zone] = r; out[#out + 1] = r end
      r.n = r.n + 1; if k.t > r.t then r.t = k.t end
      for n in pairs(k.who or {}) do r.who[n] = true end
    end
  end
  for _, l in ipairs(db.loot) do
    if dayOf(l.t) == today and (l.q or 0) >= 3 and (not since or l.t > since) and (l.who == short(UnitName("player")) or guildie(l.who)) then out[#out + 1] = { kind = "loot", t = l.t, l = l } end
  end
  for name, m in pairs(db.members) do
    for lv, t in pairs(m.ups or {}) do
      if dayOf(t) == today and (not since or t > since) and lv == m.level then out[#out + 1] = { kind = "ding", t = t, name = name, class = m.class, level = lv } end
    end
  end
  -- Joins and leaves from the guild's own messages, and month-in-the-guild milestones for anyone the scribe saw join.
  for _, e in ipairs(db.events) do
    if dayOf(e.t) == today and (not since or e.t > since) then out[#out + 1] = { kind = e.what == "joined" and "join" or "leave", t = e.t, name = e.who, what = e.what } end
  end
  local y, mo, d = today:match("^(%d+)-(%d+)-(%d+)$")
  for name, jt in pairs(db.joined) do
    local jy, jm, jd = dayOf(jt):match("^(%d+)-(%d+)-(%d+)$")
    local months = (tonumber(y) - tonumber(jy)) * 12 + (tonumber(mo) - tonumber(jm))
    if jd == d and months > 0 and (not since or since < now() - 86400 + 1) then
      local m = db.members[name]
      if m and not m.gone then out[#out + 1] = { kind = "anniv", t = now() - 1, name = name, class = m.class, months = months } end
    end
  end
  table.sort(out, function(a, b) return a.t > b.t end)
  return out
end

-- Minutes per zone over the last n days, biggest first.
local function zoneTotals(days)
  local cut, tot, list, ppl = dayOf(now() - (days - 1) * 86400), {}, {}, {}
  for d, zs in pairs(db.zones) do
    if d >= cut then for zone, who in pairs(zs) do for name, mins in pairs(who) do tot[zone] = (tot[zone] or 0) + mins; ppl[zone] = ppl[zone] or {}; ppl[zone][name] = true end end end
  end
  for zone, m in pairs(tot) do local n = 0; for _ in pairs(ppl[zone]) do n = n + 1 end; list[#list + 1] = { zone, m, n } end
  table.sort(list, function(a, b) return a[2] > b[2] end)
  return list
end

-- Average guildies online by weekday (Monday first) and hour, Perth time, from the hourly counts.
-------------------------------------------------------------------- frame helpers
local function tex(parent, layer, r, g, b, a)
  local t = parent:CreateTexture(nil, layer or "ARTWORK")
  t:SetColorTexture(r, g, b, a or 1)
  return t
end
local function text(parent, font, justify)
  local fs = parent:CreateFontString(nil, "OVERLAY", font or "GameFontHighlightSmall")
  fs:SetJustifyH(justify or "LEFT")
  if fs.SetWordWrap then fs:SetWordWrap(false) end
  -- Easier to read over a see-through panel: a soft shadow under every line, and the site's ink colours instead of the
  -- game's dim grey and bright white.
  fs:SetShadowColor(0, 0, 0, 0.9); fs:SetShadowOffset(1, -1)
  if font == "GameFontDisableSmall" then fs:SetTextColor(0.6, 0.6, 0.6) end   -- one grey everywhere, the same as DIM
  return fs
end
local function panel(name, w, h)
  -- The game's own window frame (title bar, close button, inset), the same as Clark's Simple addons.
  local ok, fr = pcall(CreateFrame, "Frame", name, UIParent, "BasicFrameTemplateWithInset")
  if not (ok and fr) then
    fr = CreateFrame("Frame", name, UIParent, BackdropTemplateMixin and "BackdropTemplate" or nil)
    if fr.SetBackdrop then
      fr:SetBackdrop({ bgFile = "Interface\\Tooltips\\UI-Tooltip-Background", edgeFile = "Interface\\Tooltips\\UI-Tooltip-Border", edgeSize = 14,
        insets = { left = 3, right = 3, top = 3, bottom = 3 } })
      fr:SetBackdropColor(0.06, 0.07, 0.08, 0.95)
    end
    local x = CreateFrame("Button", nil, fr, "UIPanelCloseButton"); x:SetPoint("TOPRIGHT", -2, -2)
  end
  fr:SetSize(w, h)
  fr:SetFrameStrata("DIALOG"); fr:SetToplevel(true)
  local hasTitle = type(rawget(fr, "TitleText") or fr.TitleText) == "table"
  fr.title = hasTitle and fr.TitleText or fr:CreateFontString(nil, "OVERLAY", "GameFontNormal")
  if not hasTitle then fr.title:SetPoint("TOP", 0, -8) end
  -- Older code sets a subtitle; the game's frame has no room for one.
  fr.sub = fr:CreateFontString(nil, "OVERLAY", "GameFontDisableSmall"); fr.sub:Hide()
  fr:EnableMouse(true); fr:SetMovable(true); fr:SetClampedToScreen(true)
  fr:RegisterForDrag("LeftButton")
  fr:SetScript("OnDragStart", function(self) if not (db and db.ui.lock) then self:StartMoving() end end)
  fr:SetScript("OnDragStop", function(self) self:StopMovingOrSizing() end)
  fr:Hide()
  if UISpecialFrames then table.insert(UISpecialFrames, name) end   -- Escape closes it
  return fr
end
-- A small window that opens over the main one (settings, while you were away, the session summary): a layer above it,
-- so the main window's text can't show through, and a solid background.
ui.popup = function(fr)
  fr:SetFrameStrata("FULLSCREEN_DIALOG"); fr:SetToplevel(true)
end
-- The three-bar grip in a window's bottom-right corner, the same as Clark's Simple addons: drag it for any size, click
-- it for the next size (80, 100, 125, 150%), right-click for normal; Ctrl + mouse wheel over the window works too. The
-- top-left corner stays put. The size is kept in db.ui[key].
ui.grip = function(fr, key, after)
  local MIN, MAX, STEPS = 0.7, 1.5, { 0.8, 1, 1.25, 1.5 }
  local function setScale(sc)
    sc = math.max(MIN, math.min(MAX, sc))
    local left, top, old = fr:GetLeft(), fr:GetTop(), fr:GetScale()
    fr:SetScale(sc)
    if left and top then fr:ClearAllPoints(); fr:SetPoint("TOPLEFT", UIParent, "BOTTOMLEFT", left * old / sc, top * old / sc) end
    if db then db.ui[key] = sc end
    if after then after() end
  end
  fr:HookScript("OnShow", function() local sc = db and tonumber(db.ui[key]); if sc and sc >= MIN and sc <= MAX and math.abs(sc - fr:GetScale()) > 0.001 then fr:SetScale(sc) end end)
  local g = CreateFrame("Button", nil, fr)
  g:SetSize(16, 16); g:SetPoint("BOTTOMRIGHT", -5, 5); g:SetFrameLevel((fr:GetFrameLevel() or 1) + 30)
  if g.CreateLine then
    for _, len in ipairs({ 14, 9, 4 }) do
      local line = g:CreateLine(nil, "OVERLAY")
      if not line then break end
      line:SetThickness(1.5); line:SetColorTexture(1, 0.82, 0, 0.8)
      line:SetStartPoint("BOTTOMRIGHT", -1, 1 + len); line:SetEndPoint("BOTTOMRIGHT", -1 - len, 1)
    end
  end
  g:SetNormalTexture("Interface\\ChatFrame\\UI-ChatIM-SizeGrabber-Up")
  g:SetHighlightTexture("Interface\\ChatFrame\\UI-ChatIM-SizeGrabber-Highlight")
  g:SetPushedTexture("Interface\\ChatFrame\\UI-ChatIM-SizeGrabber-Down")
  g:SetScript("OnMouseDown", function(self, button)
    if button ~= "LeftButton" then return end
    self.startX, self.startScale = GetCursorPosition(), fr:GetScale()
    self:SetScript("OnUpdate", function()
      local cx = GetCursorPosition()
      local width = fr:GetWidth() * self.startScale * UIParent:GetEffectiveScale()
      setScale(self.startScale * (1 + (cx - self.startX) / width))
    end)
  end)
  g:SetScript("OnMouseUp", function(self, button)
    self:SetScript("OnUpdate", nil)
    if button ~= "LeftButton" then return end
    local cx = GetCursorPosition()
    if math.abs(cx - (self.startX or cx)) < 3 then
      setScale(self.startScale or 1)
      local cur, nextStep = fr:GetScale(), STEPS[1]
      for _, st in ipairs(STEPS) do if st > cur + 0.01 then nextStep = st; break end end
      setScale(nextStep)
    end
  end)
  g:SetScript("OnEnter", function(self)
    GameTooltip:SetOwner(self, "ANCHOR_RIGHT")
    GameTooltip:SetText("Window size")
    GameTooltip:AddLine("Click: next size (80%, 100%, 125%, 150%)", 0.8, 0.8, 0.8, true)
    GameTooltip:AddLine("Drag: any size. Ctrl + mouse wheel works too.", 0.8, 0.8, 0.8, true)
    GameTooltip:AddLine("Right-click: normal size", 0.8, 0.8, 0.8, true)
    GameTooltip:Show()
  end)
  g:SetScript("OnLeave", function() GameTooltip:Hide() end)
  g:RegisterForClicks("RightButtonUp")
  g:SetScript("OnClick", function() setScale(1) end)
  fr:EnableMouseWheel(true)
  fr:SetScript("OnMouseWheel", function(_, d) if IsControlKeyDown() then setScale(fr:GetScale() + d * 0.05) end end)
  return g
end
-- A pool of one-line rows: a small mark on the left, the text, and a right-hand note (a time, a zone, a number).
local ROW = 22
local function rows(parent, n, top)
  local list = {}
  for i = 1, n do
    local r = CreateFrame("Frame", nil, parent)
    r:SetSize(COL, ROW)
    r:SetPoint("TOPLEFT", 14, top - (i - 1) * ROW)
    r.sep = tex(r, "BACKGROUND", 1, 1, 1, i % 2 == 1 and 0.055 or 0.02); r.sep:SetAllPoints()   -- every second row a shade lighter
    r.mark = text(r, "GameFontNormalSmall"); r.mark:SetPoint("LEFT", 6, 0); r.mark:SetWidth(18)
    r.right = text(r, "GameFontDisableSmall", "RIGHT"); r.right:SetPoint("RIGHT", -8, 0)
    r.main = text(r, "GameFontHighlightSmall"); r.main:SetPoint("LEFT", 30, 0); r.main:SetPoint("RIGHT", r.right, "LEFT", -6, 0)
    r.bar = tex(r, "BACKGROUND", 0.10, 0.06, 0.05, 1); r.bar:SetPoint("BOTTOMLEFT", 16, -1); r.bar:SetPoint("BOTTOMRIGHT", 0, -1); r.bar:SetHeight(3)
    r.fill = tex(r, "ARTWORK", 1, 0.82, 0, 0.8); r.fill:SetPoint("TOPLEFT", r.bar); r.fill:SetPoint("BOTTOMLEFT", r.bar); r.fill:SetWidth(1)
    r.bar:Hide(); r.fill:Hide()
    -- A row can carry a few lines to show on hover (the grouped level-ups).
    r:EnableMouse(true)
    -- A loot row carries its item: hover for the item's own tooltip, shift-click to put its link in chat.
    r:SetScript("OnEnter", function(self)
      if self.item then
        GameTooltip:SetOwner(self, "ANCHOR_RIGHT")
        if not pcall(GameTooltip.SetHyperlink, GameTooltip, "item:" .. self.item) then GameTooltip:AddLine(self.itemName or "", 1, 1, 1) end
        GameTooltip:AddLine("Shift-click to link it in chat", 0.6, 0.6, 0.6)
        GameTooltip:Show()
        return
      end
      -- A line too long for the window shows in full on hover.
      local tip = self.tip or (self.main.IsTruncated and self.main:IsTruncated() and { self.main:GetText() })
      if not tip then return end
      GameTooltip:SetOwner(self, "ANCHOR_RIGHT")
      for _, l in ipairs(tip) do GameTooltip:AddLine(l, 1, 1, 1) end
      GameTooltip:Show()
    end)
    r:SetScript("OnLeave", function() GameTooltip:Hide() end)
    r:SetScript("OnMouseUp", function(self, button)
      if button == "RightButton" and self.who and ui.menu then ui.menu(self.who); return end
      if not (self.item and IsModifiedClick and IsModifiedClick("CHATLINK") and ChatEdit_InsertLink) then return end
      local l = Item.link(self.item)
      if l then ChatEdit_InsertLink(l) end
    end)
    list[i] = r
  end
  return list
end
local function setRow(r, mark, main, right, pct, tip)
  r.tip = tip; r.item = nil; r.itemName = nil; r.who = nil
  r.mark:SetText(mark or ""); r.main:SetText(main or ""); r.right:SetText(right or "")
  if pct then r.bar:Show(); r.fill:Show(); r.sep:Hide(); r.fill:SetWidth(math.max(1, (COL - 16) * math.min(1, pct))) else r.bar:Hide(); r.fill:Hide(); r.sep:Show() end
  r:Show()
end

-- The game's own red buttons, made easier to read: a smaller label in light text (gold for the chosen one, which also
-- stays lit), with a shadow. Pass a frame made with UIPanelButtonTemplate.
local function wowButton(b, w, h, label)
  b:SetSize(w, h)
  b:SetText(label)
  -- The game's own button look; small buttons get the small font so their labels fit.
  local fs = b.GetFontString and b:GetFontString()
  if fs and h <= 22 then fs:SetFontObject("GameFontNormalSmall") end
  b.setOn = function(self, on)
    if on then self:LockHighlight() else self:UnlockHighlight() end
    local f = self:GetFontString()
    if f then if on then f:SetTextColor(1, 1, 1) else f:SetTextColor(1, 0.82, 0) end end
  end
  return b
end

-------------------------------------------------------------------- the main window
-- A one-line foot note at the bottom of a tab; with lines, hovering it shows them (for help you only need once).
ui.foot = function(parent, lines)
  local fs = text(parent, "GameFontDisableSmall"); fs:SetPoint("BOTTOMLEFT", 14, 10); fs:SetWidth(W - 44); fs:SetHeight(14)
  if lines then
    local f = CreateFrame("Frame", nil, parent); f:SetPoint("BOTTOMLEFT", 14, 8); f:SetSize(W - 44, 18); f:EnableMouse(true)
    f:SetScript("OnEnter", function(self)
      GameTooltip:SetOwner(self, "ANCHOR_TOPLEFT")
      for i, l in ipairs(lines) do if i == 1 then GameTooltip:AddLine(l, 1, 0.82, 0) else GameTooltip:AddLine(l, 1, 1, 1, true) end end
      GameTooltip:Show()
    end)
    f:SetScript("OnLeave", function() GameTooltip:Hide() end)
  end
  return fs
end
local win = panel("BloodAndTearsScribeWindow", W, 524)
win:SetPoint("CENTER", 0, 60)
if win.SetClampRectInsets then win:SetClampRectInsets(-10, 0, 10, 0) end   -- the emblem sticks out: keep it on screen too
win.title:SetText("Blood and Tears Scribe")
ui.ver = (GetAddOnMetadata or (C_AddOns and C_AddOns.GetAddOnMetadata) or function() return "" end)(ADDON, "Version") or ""
win.sub:SetText("Guild scribe " .. ui.ver)
ui.grip(win, "scale", function() if ui.onScale then ui.onScale() end end)
local pages, tabs, current = {}, {}, "today"
local function page(key)
  local p = CreateFrame("Frame", nil, win); p:SetPoint("TOPLEFT", 4, -112); p:SetPoint("BOTTOMRIGHT", -4, 4); p:Hide()
  pages[key] = p; return p
end
-- A section heading in the game's gold with a faint gold line after it (as in Clark's Simple Gathering).
local function label(p, s, y)
  local l = p:CreateFontString(nil, "OVERLAY", "GameFontNormal"); l:SetPoint("TOPLEFT", 14, y); l:SetText(s)
  local line = p:CreateTexture(nil, "ARTWORK"); line:SetColorTexture(1, 0.82, 0, 0.25); line:SetHeight(1)
  line:SetPoint("LEFT", l, "RIGHT", 8, 0); line:SetPoint("RIGHT", p, "RIGHT", -14, 0)
  l.line = line
  return l
end
-- The top of the window, the same on every tab: the guild's emblem, the raid countdown and the newest guild news
-- (filled in by Pages.lua; hover for all the news).
do
  local e = CreateFrame("Frame", nil, win); e:SetSize(62, 62); e:SetPoint("TOPLEFT", -10, 10); e:SetFrameLevel((win:GetFrameLevel() or 1) + 20)
  local function disc(layer, inset)
    local t = e:CreateTexture(nil, layer); t:SetPoint("TOPLEFT", inset, -inset); t:SetPoint("BOTTOMRIGHT", -inset, inset)
    if e.CreateMaskTexture and t.AddMaskTexture then
      local ok, m = pcall(e.CreateMaskTexture, e)
      if ok and m then m:SetTexture("Interface\\CharacterFrame\\TempPortraitAlphaMask", "CLAMPTOBLACKADDITIVE", "CLAMPTOBLACKADDITIVE"); m:SetAllPoints(t); t:AddMaskTexture(m) end
    end
    return t
  end
  local rim, ring, pic = disc("BACKGROUND", 0), disc("BORDER", 2), disc("ARTWORK", 5)
  for t, c in pairs({ [rim] = { 0.10, 0.09, 0.07 }, [ring] = { 0.63, 0.52, 0.25 } }) do t:SetTexture("Interface\\Buttons\\WHITE8X8"); t:SetVertexColor(c[1], c[2], c[3], 1) end
  pic:SetTexture(LOGO)
  local h = CreateFrame("Frame", nil, win); h:SetPoint("TOPLEFT", 60, -30); h:SetSize(W - 78, 44); h:EnableMouse(true)
  h.top = text(h, "GameFontNormal"); h.top:SetPoint("TOPLEFT", 0, 0)
  h.news = text(h, "GameFontHighlightSmall"); h.raid = text(h, "GameFontHighlightSmall"); h.raid:SetPoint("TOPLEFT", h.top, "BOTTOMLEFT", 0, -4); h.raid:SetWidth(W - 78)
  h.news:SetWidth(W - 78)
  -- With a raid coming up: its name and time, who's going, then one line of news. Without one: two lines of news.
  h.set = function(self, top, raid, news)
    self.top:SetText(top); self.raid:SetText(raid or ""); self.raid:SetShown(raid ~= nil)
    self.news:ClearAllPoints(); self.news:SetPoint("TOPLEFT", raid and self.raid or self.top, "BOTTOMLEFT", 0, -4)
    self.news:SetWordWrap(not raid); if self.news.SetMaxLines then self.news:SetMaxLines(raid and 1 or 2) end
    self.news:SetText(news)
  end
  h:SetScript("OnEnter", function(self)
    if not self.tip then return end
    GameTooltip:SetOwner(self, "ANCHOR_BOTTOMLEFT")
    for _, l in ipairs(self.tip) do GameTooltip:AddLine(l, 1, 1, 1, true) end
    GameTooltip:Show()
  end)
  h:SetScript("OnLeave", function() GameTooltip:Hide() end)
  ui.head = h
end

-- Today: where everyone is, a card per place (the guild window already lists people one by one), then what happened.
local pToday = page("today")
local onlineLabel = label(pToday, "Online now", -5)
local CARD, CARDS, CW = 40, 8, (COL - 6) / 2   -- two across, four down
ui.cards = {}
for i = 1, CARDS do
  local c = CreateFrame("Button", nil, pToday); c:SetSize(CW, CARD - 4); c:SetPoint("TOPLEFT", 14 + ((i - 1) % 2) * (CW + 6), -26 - math.floor((i - 1) / 2) * CARD)
  tex(c, "BACKGROUND", 1, 1, 1, 0.05):SetAllPoints()
  c.here = tex(c, "BORDER", 1, 0.82, 0, 0.10); c.here:SetAllPoints()   -- the place you're in is lit gold
  local hl = tex(c, "HIGHLIGHT", 1, 1, 1, 0.05); hl:SetAllPoints()
  c.place = text(c, "GameFontNormalSmall"); c.place:SetPoint("TOPLEFT", 8, -5)
  c.n = text(c, "GameFontDisableSmall", "RIGHT"); c.n:SetPoint("TOPRIGHT", -8, -5)
  c.names = text(c, "GameFontHighlightSmall"); c.names:SetPoint("TOPLEFT", 8, -20); c.names:SetWidth(CW - 16)
  c:RegisterForClicks("LeftButtonUp", "RightButtonUp")
  c:SetScript("OnClick", function(self, button)
    if button == "RightButton" then if #self.who == 1 and ui.menu then ui.menu(self.who[1].name) end return end
    if ui.openZone then ui.openZone(self.zone) end
  end)
  c:SetScript("OnEnter", function(self)
    GameTooltip:SetOwner(self, "ANCHOR_RIGHT")
    GameTooltip:AddLine(self.zone, 1, 0.82, 0)
    for j, o in ipairs(self.who) do
      if j > 20 then GameTooltip:AddLine("and " .. (#self.who - 20) .. " more", 0.6, 0.6, 0.6); break end
      GameTooltip:AddLine(dot(o.class) .. " " .. nameIn(o.name, o.class) .. "  " .. DIM .. (o.level or "") .. "|r" .. altTag(o.name) .. (ui.isLfg(o.name) and "  |cff33ff33looking for group|r" or ""), 1, 1, 1)
    end
    GameTooltip:AddLine("Click: open the map there", 0.6, 0.6, 0.6)
    if #self.who == 1 then GameTooltip:AddLine("Right-click: whisper or invite", 0.6, 0.6, 0.6) end
    GameTooltip:Show()
  end)
  c:SetScript("OnLeave", function() GameTooltip:Hide() end)
  -- Clicking a name opens its menu, on clients that can put links in a window's text.
  if c.SetHyperlinksEnabled then
    pcall(function()
      c:SetHyperlinksEnabled(true)
      c:SetScript("OnHyperlinkClick", function(_, link) local n = link:match("^btscribe:(.+)$"); if n and ui.menu then ui.menu(n) end end)
    end)
  end
  c.zone, c.who = "", {}
  c:Hide(); ui.cards[i] = c
end
do
  local c = CreateFrame("CheckButton", nil, pToday, "UICheckButtonTemplate"); c:SetSize(22, 22); c:SetPoint("TOPRIGHT", -112, 0)
  local l = text(c, "GameFontHighlightSmall"); l:SetPoint("LEFT", c, "RIGHT", 2, 0); l:SetText("Looking for group")
  onlineLabel.line:SetPoint("RIGHT", pToday, "RIGHT", -142, 0)   -- stops short of the tick
  c:SetScript("OnClick", function(self) ui.setLfg(self:GetChecked()) end)
  c:SetScript("OnEnter", function(self)
    GameTooltip:SetOwner(self, "ANCHOR_TOP"); GameTooltip:AddLine("Looking for group", 1, 0.82, 0)
    GameTooltip:AddLine("Guildies with the scribe see LFG beside your name. It turns off when you log out or your group is full.", 1, 1, 1, true)
    GameTooltip:Show()
  end)
  c:SetScript("OnLeave", function() GameTooltip:Hide() end)
  ui.lfgTick = c
end
ui.quiet = text(pToday, "GameFontDisableSmall"); ui.quiet:SetPoint("TOPLEFT", 22, -32)
local todayLabel = label(pToday, "Today", -198)
local feedRows = rows(pToday, 7, -218)
-- What happened today sits right under the places, however many there are.
ui.layToday = function(cards)
  local y = -26 - math.max(1, math.ceil(math.min(cards, CARDS) / 2)) * CARD - 12
  todayLabel:SetPoint("TOPLEFT", 14, y)
  for i, r in ipairs(feedRows) do r:SetPoint("TOPLEFT", 14, y - 20 - (i - 1) * ROW) end
end
local todayFoot = ui.foot(pToday)

-- Scribe
local pScribe = page("scribe")
label(pScribe, "In the notes file", -5)
local big = {}
for i, icon in ipairs({ "Interface\\Icons\\INV_Misc_PocketWatch_01", "Interface\\Icons\\INV_Sword_04", "Interface\\Icons\\INV_Misc_Bag_08" }) do
  -- A tile: icon, the number, and what it counts (as in Clark's Simple Gathering).
  local tw = (COL - 12) / 3
  local t = CreateFrame("Frame", nil, pScribe, BackdropTemplateMixin and "BackdropTemplate" or nil)
  t:SetSize(tw, 38); t:SetPoint("TOPLEFT", 14 + (i - 1) * (tw + 6), -28)
  if t.SetBackdrop then
    t:SetBackdrop({ bgFile = "Interface\\Buttons\\WHITE8X8", edgeFile = "Interface\\Buttons\\WHITE8X8", edgeSize = 1 })
    t:SetBackdropColor(0, 0, 0, 0.35); t:SetBackdropBorderColor(1, 0.82, 0, 0.18)
  end
  local ic = t:CreateTexture(nil, "ARTWORK"); ic:SetSize(24, 24); ic:SetPoint("LEFT", 6, 0); ic:SetTexture(icon); ic:SetTexCoord(0.08, 0.92, 0.08, 0.92)
  local n = text(t, "GameFontHighlight"); n:SetPoint("TOPLEFT", ic, "TOPRIGHT", 6, 1); n:SetPoint("RIGHT", t, "RIGHT", -4, 0)
  local l = text(t, "GameFontDisableSmall"); l:SetPoint("BOTTOMLEFT", ic, "BOTTOMRIGHT", 6, -1); l:SetPoint("RIGHT", t, "RIGHT", -4, 0)
  big[i] = { n = n, l = l }
end
local scribeInfo = text(pScribe, "GameFontHighlightSmall"); scribeInfo:SetPoint("TOPLEFT", 14, -78); scribeInfo:SetWidth(COL)
if scribeInfo.SetWordWrap then scribeInfo:SetWordWrap(true) end
scribeInfo:SetJustifyV("TOP")
if scribeInfo.SetSpacing then scribeInfo:SetSpacing(3) end
-- No fixed heights below here: each section starts a set gap under the one above, however long that one's text is.
ui.under = function(head, above) head:ClearAllPoints(); head:SetPoint("TOPLEFT", above, "BOTTOMLEFT", 0, -18) end
ui.pScribe, ui.scribeInfo = pScribe, scribeInfo
-- Settings live on the game's Options > AddOns page (0.23.0), like Clark's Simple addons. The Settings button in the
-- header and Shift-click in the addons menu open it.
do
  local pg = CreateFrame("Frame"); pg:Hide(); pg.name = "Blood and Tears Scribe"
  local t = pg:CreateFontString(nil, "ARTWORK", "GameFontNormalLarge"); t:SetPoint("TOPLEFT", 16, -16); t:SetText("Blood and Tears Scribe")
  local s = pg:CreateFontString(nil, "ARTWORK", "GameFontHighlightSmall"); s:SetPoint("TOPLEFT", t, "BOTTOMLEFT", 0, -8)
  s:SetWidth(600); s:SetJustifyH("LEFT")
  s:SetText("Notes who's online and when for the Blood and Tears guild site, and shares the notes with other scribes in the guild.")
  local open = CreateFrame("Button", nil, pg, "UIPanelButtonTemplate"); open:SetSize(180, 24); open:SetPoint("TOPLEFT", s, "BOTTOMLEFT", 0, -12)
  open:SetText("Open scribe window")
  open:SetScript("OnClick", function()
    if SettingsPanel and SettingsPanel:IsShown() and HideUIPanel then HideUIPanel(SettingsPanel) end
    win:Show()
  end)
  if Settings and Settings.RegisterCanvasLayoutCategory then
    local cat = Settings.RegisterCanvasLayoutCategory(pg, pg.name); Settings.RegisterAddOnCategory(cat); pg.category = cat
  elseif InterfaceOptions_AddCategory then InterfaceOptions_AddCategory(pg) end
  ui.setWin = pg
  ui.setPage = CreateFrame("Frame", nil, pg); ui.setPage:SetSize(W, 282)
  ui.setPage:SetPoint("TOPLEFT", open, "BOTTOMLEFT", -16, 8)   -- under the button, however many lines the text above takes
  ui.openSettings = function()
    if SettingsPanel and SettingsPanel:IsShown() and HideUIPanel then HideUIPanel(SettingsPanel); return end
    if Settings and Settings.OpenToCategory and pg.category then
      pcall(Settings.OpenToCategory, pg.category.GetID and pg.category:GetID() or pg.category.ID or pg.name)
    elseif InterfaceOptionsFrame_OpenToCategory then InterfaceOptionsFrame_OpenToCategory(pg); InterfaceOptionsFrame_OpenToCategory(pg) end
  end
end
local checks = {}
local function check(key, s, y, after)
  local c = CreateFrame("CheckButton", nil, ui.setPage, "UICheckButtonTemplate")
  c:SetSize(24, 24); c:SetPoint("TOPLEFT", 10, y + 140)
  local l = text(ui.setPage, "GameFontHighlightSmall"); l:SetPoint("LEFT", c, "RIGHT", 2, 0); l:SetText(s)
  c:SetScript("OnClick", function(self) db.ui[key] = self:GetChecked() and true or false; if after then after() end end)
  checks[key] = c
end
local upload = ui.foot(pScribe, { "Getting the notes to the site", "1. Type /reload (or log out) to save the notes file.",
  "2. On the site: Roster, Details, then upload the file.",
  "The file is _forever_\\WTF\\Account\\(your account)\\SavedVariables\\BloodAndTearsScribe.lua" })
upload:SetText(GOLD .. "Getting the notes to the site|r  ·  hover for the steps")

-- Recipes: your professions, when each was last read, and a button that opens its window (the game only shares a
-- recipe list while that window is open, and only lets an addon open it from a click, through a secure button).
local pRecipes = page("recipes")
local recLabel = label(pRecipes, "Your professions", -5)
local CRAFTS = { Alchemy = "Alchemy", Blacksmithing = "Blacksmithing", Cooking = "Cooking", Enchanting = "Enchanting", Engineering = "Engineering",
  ["First Aid"] = "First Aid", Leatherworking = "Leatherworking", Tailoring = "Tailoring", Mining = "Smelting" }
local recRows = {}
-- The Read buttons cast a spell, which makes them (and anything they sit in) locked during combat: a window holding
-- them can't open, close or change tabs in a fight. So they live in a holder of their own that is laid over the
-- Recipes tab out of combat, and is unhooked and hidden the moment combat starts.
ui.readHold = CreateFrame("Frame", nil, UIParent)
-- A layer above the window (which rises within its own layer when clicked), and below the Settings window.
ui.readHold:SetSize(W - 8, 250); ui.readHold:SetFrameStrata("FULLSCREEN"); ui.readHold:SetFrameLevel(10); ui.readHold:Hide()
ui.readSync = function()
  if InCombatLockdown() then return end
  local h = ui.readHold
  h:ClearAllPoints()
  if win:IsShown() and current == "recipes" and not ui.readHide then
    h:SetScale(win:GetScale())
    h:SetPoint("TOPLEFT", pRecipes, "TOPLEFT"); h:SetPoint("TOPRIGHT", pRecipes, "TOPRIGHT")
    h:Show()
  else
    h:SetPoint("CENTER", UIParent, "CENTER"); h:Hide()
  end
end
ui.combat = function()
  local h = ui.readHold
  h:ClearAllPoints(); h:SetPoint("CENTER", UIParent, "CENTER"); h:Hide()
end
for i = 1, 5 do
  local r = CreateFrame("Frame", nil, pRecipes); r:SetSize(COL, 38); r:SetPoint("TOPLEFT", 14, -24 - (i - 1) * 38)
  tex(r, "BACKGROUND", 1, 1, 1, i % 2 == 1 and 0.055 or 0.02):SetAllPoints()
  r.icon = r:CreateTexture(nil, "ARTWORK"); r.icon:SetSize(26, 26); r.icon:SetPoint("LEFT", 8, 0); r.icon:SetTexCoord(0.08, 0.92, 0.08, 0.92)
  r.name = text(r, "GameFontHighlight"); r.name:SetPoint("TOPLEFT", r.icon, "TOPRIGHT", 8, 0)
  r.info = text(r, "GameFontDisableSmall"); r.info:SetPoint("TOPLEFT", r.name, "BOTTOMLEFT", 0, -3); r.info:SetWidth(COL - 42 - 92)
  local ok, b = pcall(CreateFrame, "Button", nil, ui.readHold, "SecureActionButtonTemplate,UIPanelButtonTemplate")
  if ok and b then
    wowButton(b, 76, 22, "Read"); b:SetPoint("TOPRIGHT", ui.readHold, "TOPRIGHT", -22, -32 - (i - 1) * 38)
    if b.RegisterForClicks then b:RegisterForClicks("AnyUp", "AnyDown") end
    b:SetAttribute("type", "spell")
    r.btn = b
  end
  r:Hide(); recRows[i] = r
end
local recEmpty = text(pRecipes, "GameFontDisableSmall"); recEmpty:SetPoint("TOPLEFT", 14, -34); recEmpty:SetWidth(COL)
local recFoot = ui.foot(pRecipes, { "How recipes get to the site", "1. Click Read: the profession's window opens and the scribe notes every recipe in it.",
  "2. Close the window. Do it once per profession, and again after learning new ones (this tab says when).",
  "3. Type /reload or log out to save, then upload the file on the site.",
  "The game only shares a recipe list while its window is open, so the scribe can't read them by itself." })
recFoot:SetText(GOLD .. "How recipes get to the site|r  ·  hover for the three steps")
local myProfs = {}
-- Your professions. Three places, because each can miss some: the skill list (it hides everything under a folded
-- header, like a collapsed "Professions" in the Skills tab), the spellbook (a profession's spell is only there if
-- you know it), and any profession the scribe has already read for this character. English clients.
local function knowsSpell(name)
  local ok, n = pcall(GetSpellInfo, name)
  if ok and n then return true end
  if C_Spell and C_Spell.GetSpellInfo then local ok2, i = pcall(C_Spell.GetSpellInfo, name); if ok2 and i then return true end end
  return false
end
local function readSkills()
  wipe(myProfs)
  local seen = {}
  local function add(name, rank, max) if CRAFTS[name] and not seen[name] then seen[name] = true; myProfs[#myProfs + 1] = { name = name, rank = rank, max = max } end end
  if GetNumSkillLines then
    for i = 1, GetNumSkillLines() do
      local name, header, _, rank, _, _, max = GetSkillLineInfo(i)
      if name and not header then add(name, rank, max) end
    end
  end
  for name, spell in pairs(CRAFTS) do if not seen[name] and knowsSpell(spell) then add(name) end end
  local me = UnitName("player")
  for name in pairs((db and me and db.recipes[me]) or {}) do add(name) end
  table.sort(myProfs, function(a, b) return a.name < b.name end)
  -- The buttons' spells can only be set out of combat.
  if not InCombatLockdown() then
    for i, r in ipairs(recRows) do local p = myProfs[i]; if r.btn then if p then r.btn:SetAttribute("spell", CRAFTS[p.name]); r.btn:Show() else r.btn:Hide() end end end
  end
end
ui.skills = function() readSkills(); refresh() end
-- Professions on this character that haven't been read, or have new recipes since they were.
local function needReading()
  local me = UnitName("player") or "?"
  local mine, n = (db and db.recipes[me]) or {}, 0
  local by = db and db.ui.learnedBy and db.ui.learnedBy[me] or {}
  for _, p in ipairs(myProfs) do
    local got = mine[p.name] or mine[CRAFTS[p.name]]
    local learned = by[p.name] or by[CRAFTS[p.name]]
    if not got or (learned and learned > got.at) then n = n + 1 end
  end
  return n
end
ui.needReading = needReading
local function ago(t)
  local d = now() - t
  if d < 3600 then return math.max(1, math.floor(d / 60)) .. "m ago" elseif d < 86400 then return math.floor(d / 3600) .. "h ago" end
  local n = math.floor(d / 86400); return n == 1 and "yesterday" or n .. " days ago"
end
local function fillRecipes()
  local me = UnitName("player") or "?"
  recLabel:SetText("Professions for " .. fullName(me))
  readSkills()
  local mine = db.recipes[me] or {}
  local by = db.ui.learnedBy and db.ui.learnedBy[me] or {}
  ui.readHide = false
  -- Mining's window is Smelting, but the game files its recipes under Mining.
  for i, r in ipairs(recRows) do
    local p = myProfs[i]
    if p then
      local got = mine[p.name] or mine[CRAFTS[p.name]]
      local learned = by[p.name] or by[CRAFTS[p.name]]
      r.icon:SetTexture("Interface\\Icons\\" .. (ui.PROF_ICONS[p.name] or "INV_Misc_QuestionMark"))
      r.name:SetText(p.name .. "  " .. DIM .. (p.rank or "") .. (p.max and ("/" .. p.max) or "") .. "|r")
      if not got then r.info:SetText(GOLD .. "Not read yet|r")
      elseif learned and learned > got.at then r.info:SetText(GOLD .. "New recipes learned since. Read it again.|r")
      else r.info:SetText(#got.list .. " recipes, read " .. ago(got.at)) end
      r.prof = p.name
      r:Show()
    else r:Hide() end
  end
  recEmpty:SetText(#myProfs == 0 and "No crafting professions on this character." or (InCombatLockdown() and (DIM .. "The Read buttons come back when you leave combat.|r") or ""))
end

local TABS = { { "today", "Today" }, { "recipes", "Recipes" }, { "scribe", "Scribe" } }
-- Everyone online but you, by place: { zone, who }. Your own place first, then the busiest.
ui.places = function()
  local by, list = {}, {}
  local mine = GetRealZoneText and GetRealZoneText() or ""
  for _, o in ipairs(onlineNow) do
    if not ui.isMe(o.name) then
      local z = o.zone and o.zone ~= "" and o.zone or "Somewhere"
      if not by[z] then by[z] = { zone = z, who = {}, here = z == mine }; list[#list + 1] = by[z] end
      table.insert(by[z].who, o)
    end
  end
  for _, p in ipairs(list) do table.sort(p.who, function(a, b) local x, y = ui.isLfg(a.name), ui.isLfg(b.name); if x ~= y then return x end; if a.level ~= b.level then return (tonumber(a.level) or 0) > (tonumber(b.level) or 0) end return a.name < b.name end) end
  table.sort(list, function(a, b)
    if a.here ~= b.here then return a.here end
    if #a.who ~= #b.who then return #a.who > #b.who end
    return a.zone < b.zone
  end)
  return list
end
do
  pToday:EnableMouseWheel(true)
  pToday:SetScript("OnMouseWheel", function(_, d)
    if IsControlKeyDown() then return end
    ui.onOff = math.max(0, (ui.onOff or 0) - d); refresh()
  end)
end
local function show(key)
  current = key
  if key ~= "settings" and key ~= "alts" then ui.back = key; if db then db.ui.tab = key end end
  for k, p in pairs(pages) do if k == key then p:Show() else p:Hide() end end
  local nr = ui.needReading and ui.needReading() or 0
  for _, t in ipairs(tabs) do
    -- A tab glows when it has something for you: professions to read, or what's new after an update.
    if t.setGlow then
      if t.key == "recipes" then t:setGlow(nr > 0 and key ~= "recipes") end
      if t.key == "scribe" then t:setGlow(ui.news and key ~= "scribe" and true or false) end
    end
    t:setOn(t.key == key)
  end
  if key == "scribe" and ui.news and db then ui.news = nil; db.ui.ver = ui.ver end
  refresh()
end
for i, t in ipairs(TABS) do
  local b = CreateFrame("Button", nil, win, "UIPanelButtonTemplate")
  local tw = (COL - 4 * #TABS - 84) / #TABS
  wowButton(b, tw, 24, t[2]); b:SetPoint("TOPLEFT", 18 + (i - 1) * (tw + 4), -80)
  b.key = t[1]
  b:SetScript("OnClick", function() show(t[1]) end)
  local g = b:CreateTexture(nil, "OVERLAY"); g:SetPoint("TOPLEFT", 3, -3); g:SetPoint("BOTTOMRIGHT", -3, 3); g:SetColorTexture(1, 0.78, 0.25, 0.30)
  if g.SetBlendMode then g:SetBlendMode("ADD") end
  g:Hide()
  local ag
  pcall(function()
    ag = g:CreateAnimationGroup(); ag:SetLooping("BOUNCE")
    local a = ag:CreateAnimation("Alpha"); a:SetFromAlpha(0.25); a:SetToAlpha(1); a:SetDuration(0.9)
  end)
  b.setGlow = function(_, on)
    if on then g:Show() else g:Hide() end
    if ag and ag.Play then pcall(on and ag.Play or ag.Stop, ag) end
  end
  tabs[i] = b
end
do
  local b = wowButton(CreateFrame("Button", nil, win, "UIPanelButtonTemplate"), 84, 24, "Settings"); b:SetPoint("TOPRIGHT", -18, -80)
  b:SetScript("OnClick", function() ui.openSettings() end)
end


-------------------------------------------------------------------- filling the tabs
local function fillToday()
  local places, n = ui.places(), 0
  ui.lfgTick:SetChecked(ui.myLfg)
  for _, p in ipairs(places) do n = n + #p.who end
  ui.onOff = math.max(0, math.min(ui.onOff or 0, math.ceil((#places - CARDS) / 2)))   -- in rows of two
  local off = ui.onOff * 2
  onlineLabel:SetText("Online now  ·  " .. n .. (#places > CARDS and (DIM .. "  ·  scroll for more|r") or ""))
  ui.layToday(#places)
  ui.quiet:SetText(n == 0 and "Nobody else is on right now." or "")
  for i, c in ipairs(ui.cards) do
    local p = places[i + off]
    if p then
      c.zone, c.who = p.zone, p.who
      c.place:SetText(p.zone); c.n:SetText(p.here and "with you" or #p.who > 1 and (#p.who .. " together") or "")
      if p.here then c.here:Show() else c.here:Hide() end
      -- As many names as fit, then how many more there are.
      local line = ""
      for j, o in ipairs(p.who) do
        local one = "|Hbtscribe:" .. o.name .. "|h" .. nameIn(#p.who > 1 and first(o.name) or o.name, o.class) .. "|h " .. DIM .. (o.level or "") .. "|r" .. (ui.isLfg(o.name) and " |cff33ff33LFG|r" or "")
        local longer = line == "" and one or (line .. "   " .. one)
        local left = #p.who - j
        c.names:SetWidth(0); c.names:SetText(longer .. (left > 0 and ("   " .. DIM .. "+" .. left .. "|r") or ""))
        if j > 1 and c.names:GetStringWidth() > CW - 18 then line = line .. "   " .. DIM .. "+" .. (left + 1) .. "|r"; break end
        line = longer
      end
      c.names:SetText(line); c.names:SetWidth(CW - 16)
      c:Show()
    else c:Hide() end
  end
  local feed = todayFeed()
  -- On busy days the level-ups would fill the list, so more than three become one line (hover it for everyone).
  local dings = {}
  for _, e in ipairs(feed) do if e.kind == "ding" then dings[#dings + 1] = e end end
  if #dings > 3 then
    local kept, put = {}, false
    for _, e in ipairs(feed) do
      if e.kind ~= "ding" then kept[#kept + 1] = e
      elseif not put then put = true; kept[#kept + 1] = { kind = "dings", t = e.t, list = dings } end
    end
    feed = kept
  end
  todayLabel:SetText("Today")
  for i, r in ipairs(feedRows) do
    local e = feed[i]
    if not e then r:Hide()
    elseif e.kind == "run" then
      local g = guildiesIn(e.who)
      setRow(r, IC_RUN, INK .. e.zone .. "|r" .. DIM .. "  ·  " .. e.n .. (e.n == 1 and " boss" or " bosses") .. (g > 1 and (", with " .. (g - 1) .. (g == 2 and " guildie" or " guildies")) or "") .. "|r", clock(e.t))
    elseif e.kind == "loot" then
      setRow(r, IC_LOOT, memberName(e.l.who) .. " looted " .. itemText(e.l), clock(e.t))
      r.item = e.l.id; r.itemName = e.l.name
    elseif e.kind == "ding" then
      setRow(r, IC_DING, nameIn(e.name, e.class) .. " reached level " .. e.level .. altTag(e.name), clock(e.t))
    elseif e.kind == "dings" then
      local tip, top = {}, {}
      for _, d in ipairs(e.list) do tip[#tip + 1] = nameIn(d.name, d.class) .. "  level " .. d.level .. "  " .. DIM .. clock(d.t) .. "|r"; if #top < 3 then top[#top + 1] = nameIn(first(d.name), d.class) end end
      setRow(r, IC_DING, #e.list .. " guildies levelled up today: " .. table.concat(top, ", ") .. DIM .. " and more|r", clock(e.t), nil, tip)
    elseif e.kind == "join" then
      setRow(r, IC_JOIN, INK .. e.name .. "|r joined the guild", clock(e.t))
    elseif e.kind == "leave" then
      setRow(r, IC_LEAVE, DIM .. e.name .. (e.what == "removed" and " was removed from the guild" or " left the guild") .. "|r", clock(e.t))
    else
      setRow(r, IC_ANNIV, nameIn(e.name, e.class) .. " has been in the guild " .. (e.months == 1 and "a month" or e.months % 12 == 0 and (e.months / 12 == 1 and "a year" or (e.months / 12) .. " years") or e.months .. " months"), "today")
    end
  end
  if #feed == 0 then setRow(feedRows[1], "", DIM .. "Nothing yet today. Runs, good drops and level-ups show here.|r", "") end
  local z = zoneTotals(1)[1]
  local nr = ui.needReading and ui.needReading() or 0
  todayFoot:SetText(nr > 0 and (GOLD .. nr .. (nr == 1 and " profession needs" or " professions need") .. " reading for the site: see the Recipes tab.|r")
    or (z and ("Busiest today: " .. z[1] .. ", " .. hrs(z[2]) .. " of guild time") or ""))
end
local MONTHS = { "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec" }
ui.dayName = function(d)   -- "2026-12-04" as "4 Dec"
  local m, day = d:match("^%d+%-(%d+)%-(%d+)$")
  return m and MONTHS[tonumber(m)] and (tonumber(day) .. " " .. MONTHS[tonumber(m)]) or d
end
local function fillScribe()
  local days, firstDay = {}, nil
  for k in pairs(db.hours) do local d = k:sub(1, 10); days[d] = true; if not firstDay or d < firstDay then firstDay = d end end
  local nd = 0; for _ in pairs(days) do nd = nd + 1 end
  local nr = 0; for _ in pairs(db.runs) do nr = nr + 1 end
  big[1].n:SetText(nd); big[1].l:SetText(nd == 1 and "day noted" or "days noted")
  big[2].n:SetText(nr); big[2].l:SetText(nr == 1 and "dungeon run" or "dungeon runs")
  local nl = 0; for _, l in ipairs(db.loot) do if l.who == short(UnitName("player")) or guildie(l.who) then nl = nl + 1 end end
  big[3].n:SetText(nl); big[3].l:SetText(nl == 1 and "good drop" or "good drops")
  local n = 0; for _, m in pairs(db.members) do if not m.gone then n = n + 1 end end
  local hs = ui.heard and ui.heard() or {}
  scribeInfo:SetText(n .. " guildies on the list, " .. #db.kills .. " boss kills noted" .. (firstDay and (", notes back to " .. ui.dayName(firstDay)) or "") .. ". "
    .. (not inOurGuild() and "This character isn't in Blood and Tears, so the scribe is resting: nothing is noted or shared."
      or not db.ui.share and "Sharing with other scribes is off." or #hs > 0 and ("Sharing with " .. table.concat(hs, ", ") .. ".") or "No other scribes heard from this session.")
    )
  if ui.fillUpload then pcall(ui.fillUpload) end
end
refresh = function()
  if not db then return end
  if not win:IsShown() then ui.readSync(); return end
  if ui.fillSite then pcall(ui.fillSite, ui.head) end
  if current == "today" then fillToday() elseif current == "recipes" then fillRecipes() else fillScribe() end
  if current == "today" then db.ui.seen = now() end
  ui.readSync()
end
win:SetScript("OnShow", function() show(current) end)
win:HookScript("OnHide", function() ui.readSync() end)

-------------------------------------------------------------------- the addons menu by the minimap
-- No minimap button: the scribe has an entry in the game's addons menu instead. Click opens the window, Shift-click
-- opens the settings.
ui.compartment = function()
  if not AddonCompartmentFrame or not AddonCompartmentFrame.RegisterAddon then return end
  for _, info in ipairs(AddonCompartmentFrame.registeredAddons or {}) do if info.text == "Blood and Tears Scribe" then return end end
  AddonCompartmentFrame:RegisterAddon({
    text = "Blood and Tears Scribe",
    icon = LOGO,
    notCheckable = true,
    func = function()
      if IsShiftKeyDown() then ui.openSettings()
      elseif win:IsShown() then win:Hide() else win:Show() end
    end,
    funcOnEnter = function(button)
      GameTooltip:SetOwner(button or UIParent, "ANCHOR_LEFT")
      GameTooltip:AddLine("Blood and Tears Scribe", 1, 0.82, 0)
      local on = 0; for _, o in ipairs(onlineNow) do if not ui.isMe(o.name) then on = on + 1 end end
      GameTooltip:AddLine(on .. (on == 1 and " guildie online" or " guildies online"), 1, 1, 1)
      local n = db and #todayFeed(db.ui.seen or 0) or 0
      if n > 0 then GameTooltip:AddLine(n .. (n == 1 and " new note today" or " new notes today"), 1, 1, 1) end
      local nr = ui.needReading and ui.needReading() or 0
      if nr > 0 then GameTooltip:AddLine(nr .. (nr == 1 and " profession to read (Recipes tab)" or " professions to read (Recipes tab)"), 1, 0.82, 0) end
      GameTooltip:AddLine(" ")
      GameTooltip:AddLine("Click: open the scribe", 0.8, 0.8, 0.8)
      GameTooltip:AddLine("Shift-click: settings", 0.8, 0.8, 0.8)
      GameTooltip:Show()
    end,
    funcOnLeave = function() GameTooltip:Hide() end,
  })
end

check("lock", "Lock the window in place", -164)
check("share", "Share notes with guildies who run the scribe too", -188)
check("makers", "Show which guildies can make an item, on its tooltip", -260)
check("mapOn", "Guildies on the world map", -212, function() ui.mapChanged() end)
check("mapShare", "Share where you are with guildies who run the scribe", -236, function() ui.mapChanged() end)
-- Your main, for "alt of" on your other characters (here, and for other scribes over the sharing).
local mainLabel = text(ui.setPage, "GameFontHighlightSmall"); mainLabel:SetPoint("TOPLEFT", 16, -158)
local mainBtn = wowButton(CreateFrame("Button", nil, ui.setPage, "UIPanelButtonTemplate"), 160, 22, "")
mainBtn:SetPoint("LEFT", mainLabel, "RIGHT", 8, 0)
local mainHint = text(ui.setPage, "GameFontDisableSmall"); mainHint:SetPoint("LEFT", mainBtn, "RIGHT", 8, 0); mainHint:SetText("Click for your next character")
mainBtn:SetScript("OnClick", function()
  local names = {}
  for n in pairs(db.mine) do names[#names + 1] = n end
  table.sort(names)
  if #names == 0 then return end
  local cur = myMain()
  for i, n in ipairs(names) do if n == cur then db.ui.main = names[i % #names + 1]; break end end
  if not db.ui.main or not db.mine[db.ui.main] then db.ui.main = names[1] end
  refresh()
end)
ui.mainBtn = function() local mn = myMain(); mainLabel:SetText("Your main:"); mainBtn:SetText(mn and fullName(mn) or "Log in on it once"); mainHint:SetShown(next(db.mine) ~= nil and next(db.mine, (next(db.mine))) ~= nil) end
-- Window size: drag the slider (or roll the mouse wheel over it); the window resizes when you let go.
do
  local p = ui.setPage
  local l = text(p, "GameFontHighlightSmall"); l:SetPoint("TOPLEFT", 16, -196)
  local sl = CreateFrame("Slider", nil, p)
  sl:SetOrientation("HORIZONTAL"); sl:SetSize(220, 16); sl:SetPoint("TOPLEFT", 16, -216)
  sl:SetMinMaxValues(70, 150); sl:SetValueStep(5)
  if sl.SetObeyStepOnDrag then sl:SetObeyStepOnDrag(true) end
  local track = tex(sl, "BACKGROUND", 0.25, 0.25, 0.25, 1); track:SetPoint("LEFT", 0, 0); track:SetPoint("RIGHT", 0, 0); track:SetHeight(4)
  sl:SetThumbTexture("Interface\\Buttons\\UI-SliderBar-Button-Horizontal")
  local hint = text(p, "GameFontDisableSmall"); hint:SetPoint("TOPLEFT", 16, -238); hint:SetText("70% to 150%. You can also drag the corner of the window.")
  local function pct() return math.max(70, math.min(150, math.floor((sl:GetValue() or 100) / 5 + 0.5) * 5)) end
  local dirty = false
  local function apply()
    dirty = false
    db.ui.scale = pct() / 100
    win:SetScale(db.ui.scale)
    ui.readSync()
  end
  sl:SetScript("OnValueChanged", function() l:SetText("Window size: " .. pct() .. "%"); if db and pct() / 100 ~= (db.ui.scale or 1) then dirty = true end end)
  -- Resizing while the thumb is held would move the slider under the cursor, so wait for the button to come up.
  sl:SetScript("OnUpdate", function() if dirty and not (IsMouseButtonDown and IsMouseButtonDown("LeftButton")) then apply() end end)
  sl:EnableMouseWheel(true)
  sl:SetScript("OnMouseWheel", function(_, d) sl:SetValue(pct() + (d > 0 and 5 or -5)) end)
  local reset = wowButton(CreateFrame("Button", nil, p, "UIPanelButtonTemplate"), 60, 22, "Reset"); reset:SetPoint("LEFT", sl, "RIGHT", 12, 0)
  reset:SetScript("OnClick", function() sl:SetValue(100) end)
  ui.fillSettings = function()
    for k, c in pairs(checks) do c:SetChecked(db.ui[k] and true or false) end
    -- Sharing your spot is part of the map, so it greys out with it.
    checks.mapShare:SetEnabled(db.ui.mapOn); checks.mapShare:SetAlpha(db.ui.mapOn and 1 or 0.4)
    sl:SetValue(math.floor((db.ui.scale or 1) * 100 + 0.5)); l:SetText("Window size: " .. pct() .. "%")
    if ui.mainBtn then ui.mainBtn() end
  end
  ui.setWin:HookScript("OnShow", function() if db then ui.fillSettings() end end)
  ui.onScale = function() if ui.setWin:IsShown() then sl:SetValue(math.floor((db.ui.scale or 1) * 100 + 0.5)) end; ui.readSync() end
  ui.applyScale = function() local sc = tonumber(db.ui.scale) or 1; if sc < 0.7 or sc > 1.5 then sc = 1 end; db.ui.scale = sc; win:SetScale(sc) end
end
-- What's new, on the Scribe tab. The tab says "(new)" after an update until it's been looked at.
do
  local head = label(pScribe, "What's new", 0); ui.newsHead = head
  local t = text(pScribe, "GameFontHighlightSmall"); t:SetPoint("TOPLEFT", head, "BOTTOMLEFT", 0, -6); t:SetWidth(COL)
  if t.SetWordWrap then t:SetWordWrap(true) end
  t:SetJustifyV("TOP")
  if t.SetSpacing then t:SetSpacing(3) end
  head:SetText("What's new in " .. ui.ver)
  t:SetText(GOLD .. "New layout|r  The next raid up top, and everyone online grouped by place. Click a place to open its map.\n"
    .. GOLD .. "Guildies on the map|r  See which zone everyone is in. Guildies who share where they are get a dot in the right spot. Yours is shared with the guild too, unless you turn it off: right-click the scribe's button on the map, or use Settings.\n"
    .. GOLD .. "Who can make it|r  Item tooltips name the guildies who can craft it.\n"
    .. GOLD .. "Looking for group|r  Tick it on Today and other scribes see LFG beside your name.")
end

-------------------------------------------------------------------- logging in
ui.login = function()
  local me = UnitName("player")
  if me then db.mine[me] = { lv = UnitLevel("player"), at = now(), class = select(2, UnitClass("player")) } end
  if ui.sharing then ui.sharing() end
  -- Back on the tab you left, at the size you chose; and note whether this is a new version.
  if db.ui.tab and pages[db.ui.tab] then current = db.ui.tab end
  ui.applyScale()
  ui.news = db.ui.ver ~= ui.ver
  readSkills()
  if ui.compartment then pcall(ui.compartment) end
end

-------------------------------------------------------------------- /scribe
-- No commands for players (0.23.0): everything is in the window and on Options > AddOns. "/scribe debug" is only for
-- checking a problem: it prints the version, the main settings and the last caught errors.
SLASH_BTSCRIBE1 = "/scribe"
SlashCmdList.BTSCRIBE = function(arg)
  local head = "|cffffd100Blood and Tears Scribe|r: "
  if not (arg or ""):lower():match("^%s*debug%s*$") then print(head .. "settings are in Options > AddOns > Blood and Tears Scribe"); return end
  if not db then print(head .. "not loaded yet"); return end
  print(head .. "v" .. tostring(ui.ver) .. " debug")
  local hs = ui.heard and ui.heard() or {}
  print(("  share=%s, lock=%s, scale=%s, heard=%s"):format(tostring(db.ui.share), tostring(db.ui.lock), tostring(db.ui.scale), #hs > 0 and table.concat(hs, ",") or "none"))
  local sd = ui.siteData and ui.siteData()
  print("  site data: " .. (sd and (date("%Y-%m-%d %H:%M", tonumber(sd.t) or 0) .. (sd.fromScribe and (" from " .. tostring(sd.fromScribe)) or "")) or "none"))
  local errs = db.errs or {}
  print(("  %d caught error%s"):format(#errs, #errs == 1 and "" or "s"))
  for i = math.max(1, #errs - 4), #errs do print("  |cffff8040" .. tostring(errs[i]) .. "|r") end
end
---------------------------------------------------------------------------------------------------------------------
-- Sharing between scribes. Every copy in the guild talks over the game's hidden addon channel (prefix BTScribe1), so
-- whatever one scribe saw reaches the others, and any one upload carries it all. Nothing leaves the game.
--   D  digest: for each of the last 14 days, a single number summing what this copy holds for it. Sent at login,
--      every 15 minutes, and in reply to someone else's. A copy that holds more for a day sends that day.
--   H  hours online, Z zone minutes, K boss kills, U dungeon runs, S last-seen times (one day's worth each).
--   P  the sender's own level and professions; R its own recipe lists (in pieces).
--   C  a timed dungeon run (0.22.0); L the sender's own time played at each level (0.22.0).
-- Everything merges by keeping the larger number (or the newer list), so the same thing heard twice counts once.
---------------------------------------------------------------------------------------------------------------------
local PREFIX, SYNC_DAYS = "BTScribe1", 14
local reg = (C_ChatInfo and C_ChatInfo.RegisterAddonMessagePrefix) or RegisterAddonMessagePrefix
local sendRaw = (C_ChatInfo and C_ChatInfo.SendAddonMessage) or SendAddonMessage
if reg then pcall(reg, PREFIX) end
-- A message's sender as the guild list spells them. Forever adds a "-" with no realm after some names.
local function sentBy(sender) local n = short(sender); return n and (n:gsub("%-$", "")) end
-- Is this name you? The game gives a two-part name in two pieces ("Clark", "Clark"); messages and the guild list join them.
ui.isMe = function(n)
  local a, b = UnitName("player")
  return n == a or (type(b) == "string" and b ~= "" and n == a .. " " .. b) or false
end
ui.online = function() return onlineNow end
-- Where you are goes straight out, not behind the notes in the queue: it's small, and old news within seconds.
ui.sendSpot = function(msg) if sendRaw and inOurGuild() then pcall(sendRaw, PREFIX, msg, "GUILD") end end
local heard = {}          -- who we've heard from this session, and when (for the Scribe tab)
local queue, qset = {}, {}
local function send(msg)
  if not (db and db.ui.share and sendRaw and inOurGuild()) then return end
  if #queue > 600 then return end
  queue[#queue + 1] = msg:sub(1, 250)
end
-- Out a few at a time, so it never adds lag or trips the game's limits.
C_Timer.NewTicker(0.35, function()
  if #queue == 0 then return end
  local m = table.remove(queue, 1)
  pcall(sendRaw, PREFIX, m, "GUILD")
end)
local function num(x, lo, hi) x = tonumber(x); if not x or x ~= x then return nil end if x < lo then x = lo end if x > hi then x = hi end return x end
local function clean(x, n) x = tostring(x or ""):gsub("[~%^|\r\n]", ""):sub(1, n or 60); return x end
local function syncDays()
  local out = {}
  for i = 0, SYNC_DAYS - 1 do out[#out + 1] = dayOf(now() - i * 86400) end
  return out
end
-- One number for everything this copy holds about a day: if it's bigger than someone else's, we know more.
local function daySum(d)
  local n = 0
  for h = 0, 23 do n = n + (db.hours[("%s %02d"):format(d, h)] or 0) end
  for _, who in pairs(db.zones[d] or {}) do for _, m in pairs(who) do n = n + m end end
  for _, k in ipairs(db.kills) do if dayOf(k.t) == d then n = n + 7 end end
  for _, r in pairs(db.runs) do if r.day == d then for _ in pairs(r.who or {}) do n = n + 3 end end end
  for _, c in ipairs(db.clears) do if c.t1 and dayOf(c.t0) == d then n = n + 5 * (c.n or 0) end end
  for _, m in pairs(db.members) do if m.last and dayOf(m.last) == d then n = n + 1 end end
  return math.floor(n + 0.5)
end
local lastDigest = 0
local function sendDigest(force)
  if not db or (not force and now() - lastDigest < 120) then return end
  lastDigest = now()
  local bits = {}
  for _, d in ipairs(syncDays()) do local n = daySum(d); if n > 0 then bits[#bits + 1] = d:gsub("-", "") .. ":" .. n end end
  send("D~1~" .. table.concat(bits, ","))
end
-- A list of "key:value" pairs in as few messages as fit.
local function sendList(head, items)
  local cur = {}
  local len = #head
  for _, it in ipairs(items) do
    if len + #it + 1 > 240 and #cur > 0 then send(head .. table.concat(cur, ",")); cur, len = {}, #head end
    cur[#cur + 1] = it; len = len + #it + 1
  end
  if #cur > 0 then send(head .. table.concat(cur, ",")) end
end
local sentDay = {}
local function sendDay(d)
  if sentDay[d] and now() - sentDay[d] < 120 then return end
  sentDay[d] = now()
  local hrs = {}
  for h = 0, 23 do local v = db.hours[("%s %02d"):format(d, h)]; if v then hrs[#hrs + 1] = ("%02d:%d"):format(h, v) end end
  if #hrs > 0 then send("H~" .. d .. "~" .. table.concat(hrs, ",")) end
  for zone, who in pairs(db.zones[d] or {}) do
    local items = {}
    for name, m in pairs(who) do items[#items + 1] = clean(name, 40) .. ":" .. m end
    sendList("Z~" .. d .. "~" .. clean(zone, 50) .. "~", items)
  end
  for _, k in ipairs(db.kills) do
    if dayOf(k.t) == d then
      local w = {}; for n in pairs(k.who or {}) do w[#w + 1] = clean(n, 30) end
      send("K~" .. k.t .. "~" .. clean(k.zone, 50) .. "~" .. clean(k.boss, 50) .. "~" .. table.concat(w, ","))
    end
  end
  for _, r in pairs(db.runs) do
    if r.day == d then local w = {}; for n in pairs(r.who or {}) do w[#w + 1] = clean(n, 30) end
      send("U~" .. d .. "~" .. clean(r.zone, 50) .. "~" .. table.concat(w, ",")) end
  end
  for _, c in ipairs(db.clears) do
    if c.t1 and dayOf(c.t0) == d then
      local w = {}
      for n in pairs(c.who or {}) do w[#w + 1] = clean(n, 30) end
      send("C~" .. c.t0 .. "~" .. c.t1 .. "~" .. clean(c.zone, 50) .. "~" .. (c.late and 1 or 0) .. "~" .. (c.n or 0) .. "~" .. table.concat(w, ","))
    end
  end
  local seen = {}
  for name, m in pairs(db.members) do if m.last and dayOf(m.last) == d then seen[#seen + 1] = clean(name, 40) .. ":" .. m.last end end
  sendList("S~", seen)
end
-- Your own character: level and professions (for other scribes' tooltips), and its recipe lists.
local function myProfLine()
  local me = UnitName("player")
  local ranks = {}
  if GetNumSkillLines then
    for i = 1, GetNumSkillLines() do
      local name, header, _, rank = GetSkillLineInfo(i)
      if name and not header and (CRAFTS[name] or name == "Herbalism" or name == "Skinning" or name == "Fishing") then ranks[#ranks + 1] = clean(name, 30) .. ":" .. (rank or 0) end
    end
  end
  local mn = myMain()
  return me and ("P~" .. clean(me, 40) .. "~" .. (UnitLevel("player") or 0) .. "~" .. table.concat(ranks, ",") .. "~" .. clean(mn and mn ~= me and mn or "", 40)) or nil
end
local function sendRecipes(me, prof)
  local r = db.recipes[me] and db.recipes[me][prof]
  if not r or not r.list then return end
  local parts, cur, len = {}, {}, 0
  for _, n in ipairs(r.list) do
    n = clean(n, 80)
    if len + #n + 1 > 190 and #cur > 0 then parts[#parts + 1] = table.concat(cur, "^"); cur, len = {}, 0 end
    cur[#cur + 1] = n; len = len + #n + 1
  end
  if #cur > 0 then parts[#parts + 1] = table.concat(cur, "^") end
  for i, part in ipairs(parts) do send("R~" .. clean(me, 40) .. "~" .. clean(prof, 30) .. "~" .. r.at .. "~" .. i .. "~" .. #parts .. "~" .. part) end
  local ids = {}
  for _, n in ipairs(r.list) do local id = db.itemIds[n]; if id then ids[#ids + 1] = id .. "=" .. clean(n, 80) end end
  local cur2, len2 = {}, 0
  for _, it in ipairs(ids) do
    if len2 + #it + 1 > 235 and #cur2 > 0 then send("I~" .. table.concat(cur2, "^")); cur2, len2 = {}, 0 end
    cur2[#cur2 + 1] = it; len2 = len2 + #it + 1
  end
  if #cur2 > 0 then send("I~" .. table.concat(cur2, "^")) end
end
-- The site's news and raid countdown (0.23.0), so guildies who never download the site's file still see them. Only
-- sent by a copy that has the site's file (or its saved copy), never passed on second-hand. "(you)" in the news is
-- the sender's own wording from the site, so it's taken out.
local function sendSiteNews()
  local file = type(BloodAndTearsSiteData) == "table" and BloodAndTearsSiteData or nil
  local sd = file
  if type(db.site) == "table" and (not file or (tonumber(db.site.t) or 0) > (tonumber(file.t) or 0)) then sd = db.site end
  local t = sd and tonumber(sd.t)
  if not t or t < 1e9 or now() - t > 3 * 86400 then return end
  local items = {}
  for _, n in ipairs(type(sd.news) == "table" and sd.news or {}) do
    if type(n) == "table" and n.text and n.text ~= "" and #items < 6 then
      items[#items + 1] = clean(n.tag, 20) .. "^" .. clean((tostring(n.text):gsub("%s*%(you%)", "")), 150)
    end
  end
  local raids = math.floor(tonumber(sd.raidsOpen) or 0)
  if #items == 0 then send("N~" .. t .. "~" .. raids .. "~1~1~"); return end
  for i, it in ipairs(items) do send("N~" .. t .. "~" .. raids .. "~" .. i .. "~" .. #items .. "~" .. it) end
end
local function sendMine()
  sendSiteNews()
  local raid = ui.raidMsg and ui.raidMsg(); if raid then send(raid) end
  if ui.myLfg then ui.sendSpot("Q~1") end
  local me = UnitName("player")
  local line = myProfLine(); if line then send(line) end
  local pl = me and db.played[me]
  if pl then local items = {}; for lv, t in pairs(pl) do items[#items + 1] = lv .. ":" .. t end
    if #items > 0 then sendList("L~" .. clean(me, 40) .. "~", items) end end
  for prof in pairs((me and db.recipes[me]) or {}) do sendRecipes(me, prof) end
end
-- A recipe list is only sent again when it changed.
shareRecipes = function(me, prof)
  local r = db.recipes[me] and db.recipes[me][prof]
  if not r then return end
  local sig = #r.list .. ":" .. (r.list[1] or "") .. (r.list[#r.list] or "")
  db.ui.recSent = db.ui.recSent or {}
  if db.ui.recSent[me .. "|" .. prof] == sig then return end
  db.ui.recSent[me .. "|" .. prof] = sig
  sendRecipes(me, prof)
end

local pieces = {}
local function addKill(t, zone, boss, who)
  for _, k in ipairs(db.kills) do
    if k.boss == boss and math.abs((k.t or 0) - t) < 300 then for n in pairs(who) do k.who = k.who or {}; k.who[n] = true end return end
  end
  table.insert(db.kills, { t = t, zone = zone, boss = boss, who = who })
  table.sort(db.kills, function(a, b) return a.t < b.t end)
end
ui.addonMsg = function(prefix, msg, channel, sender)
  if prefix ~= PREFIX or channel ~= "GUILD" or not db or type(msg) ~= "string" or not inOurGuild() then return end
  local from = sentBy(sender)
  if not from or ui.isMe(from) then return end
  if msg:sub(1, 2) == "W~" then if ui.heardSpot then ui.heardSpot(from, msg) end return end   -- where a guildie is (GuildMap.lua)
  if msg:sub(1, 2) == "Q~" then if ui.heardLfg then ui.heardLfg(from, msg) end return end   -- looking for group (Extras.lua)
  if not db.ui.share then return end
  local firstTime = not heard[from] or now() - heard[from] > 1800
  heard[from] = now()
  local f = {}
  for part in (msg .. "~"):gmatch("(.-)~") do f[#f + 1] = part end
  local kind = f[1]
  if kind == "D" then
    local theirs = {}
    for ymd, n in (f[3] or ""):gmatch("(%d+):(%d+)") do
      if #ymd == 8 then theirs[ymd:sub(1, 4) .. "-" .. ymd:sub(5, 6) .. "-" .. ymd:sub(7, 8)] = tonumber(n) end
    end
    for _, d in ipairs(syncDays()) do if daySum(d) > (theirs[d] or 0) then sendDay(d) end end
    sendDigest()
    if firstTime then sendMine() end
  elseif kind == "H" and f[2] and f[2]:match("^%d%d%d%d%-%d%d%-%d%d$") then
    for h, n in (f[3] or ""):gmatch("(%d%d):(%d+)") do
      local key, v = f[2] .. " " .. h, num(n, 0, 1000)
      if v and v > (db.hours[key] or 0) then db.hours[key] = v end
    end
  elseif kind == "Z" and f[2] and f[2]:match("^%d%d%d%d%-%d%d%-%d%d$") and f[3] and f[3] ~= "" then
    local zd = db.zones[f[2]] or {}; db.zones[f[2]] = zd
    local zone = clean(f[3], 50); zd[zone] = zd[zone] or {}
    for name, m in (f[4] or ""):gmatch("([^:,]+):([%d%.]+)") do
      local v = num(m, 0, 1440)
      if v and v > (zd[zone][name] or 0) then zd[zone][name] = v end
    end
  elseif kind == "K" then
    local t = num(f[2], 1e9, 4e9)
    if t and f[3] ~= "" and f[4] ~= "" then
      local who = {}; for n in (f[5] or ""):gmatch("[^,]+") do who[clean(n, 30)] = true end
      addKill(t, clean(f[3], 50), clean(f[4], 50), who)
    end
  elseif kind == "U" and f[2] and f[2]:match("^%d%d%d%d%-%d%d%-%d%d$") and f[3] ~= "" then
    local zone = clean(f[3], 50)
    local key = f[2] .. " " .. zone
    local r = db.runs[key] or { zone = zone, day = f[2], who = {} }
    for n in (f[4] or ""):gmatch("[^,]+") do r.who[clean(n, 30)] = true end
    db.runs[key] = r
  elseif kind == "S" then
    for name, t in (f[2] or ""):gmatch("([^:,]+):(%d+)") do
      local m, v = db.members[name], num(t, 1e9, now() + 600)
      if m and v and v > (m.last or 0) then m.last = v; m.days = m.days or {}; m.days[dayOf(v)] = true end
    end
  elseif kind == "C" then
    local t0, t1, zone = num(f[2], 1e9, 4e9), num(f[3], 1e9, 4e9), clean(f[4], 50)
    if not t0 or not t1 or t1 < t0 or zone == "" then return end
    local who, n = {}, num(f[6], 0, 40) or 0
    for x in (f[7] or ""):gmatch("[^,]+") do who[clean(x, 30)] = true end
    local same
    for _, c in ipairs(db.clears) do if c.zone == zone and math.abs(c.t0 - t0) < 900 then same = c break end end
    if same then
      for x in pairs(who) do same.who[x] = true end
      if n > (same.n or 0) or (n == (same.n or 0) and t1 - t0 < (same.t1 or t1) - same.t0 and f[5] ~= "1") then
        same.t0, same.t1, same.n, same.late = t0, t1, n, f[5] == "1" or nil
      end
    else
      table.insert(db.clears, { zone = zone, t0 = t0, t1 = t1, n = n, b = {}, who = who, late = f[5] == "1" or nil })
      table.sort(db.clears, function(a, c) return a.t0 < c.t0 end)
    end
  elseif kind == "L" and f[2] and f[2] ~= "" then
    local name = clean(f[2], 40)
    local p = db.played[name] or {}; db.played[name] = p
    for lv, t in (f[3] or ""):gmatch("(%d+):(%d+)") do
      local l, v = num(lv, 1, 60), num(t, 0, 1e8); if l and v and p[l] == nil then p[l] = v end
    end
  elseif kind == "P" and f[2] and f[2] ~= "" then
    local p = { lv = num(f[3], 1, 60), at = now(), ranks = {} }
    for name, r in (f[4] or ""):gmatch("([^:,]+):(%d+)") do p.ranks[clean(name, 30)] = num(r, 0, 300) end
    p.main = f[5] and clean(f[5], 40) or nil
    db.profs[clean(f[2], 40)] = p
  elseif kind == "N" then
    local t, raids, i, total = num(f[2], 1e9, now() + 600), num(f[3], 0, 4e9), num(f[4], 1, 6), num(f[5], 1, 6)
    if not t or not i or not total then return end
    local cur = siteData()
    if cur and (tonumber(cur.t) or 0) >= t then return end
    local key = "news|" .. t
    local b = pieces[key] or { n = 0, parts = {} }; pieces[key] = b
    if not b.parts[i] then b.parts[i] = f[6] or ""; b.n = b.n + 1 end
    if b.n >= total then
      local news = {}
      for j = 1, total do
        local tag, txt = (b.parts[j] or ""):match("^([^%^]*)%^(.+)$")
        if txt then news[#news + 1] = { tag = tag, text = txt } end
      end
      db.siteNews = { t = t, raidsOpen = raids > 0 and raids or nil, news = news, from = from }
      pieces[key] = nil
    end
  elseif kind == "E" then
    if ui.heardRaid then ui.heardRaid(f) end   -- the next raid night, from a scribe with the site's file
  elseif kind == "I" then
    for id, n in (f[2] or ""):gmatch("(%d+)=([^%^]+)") do
      local v = num(id, 1, 9999999); if v then db.itemIds[clean(n, 80)] = v end
    end
  elseif kind == "R" then
    local who, prof, at, i, total = clean(f[2], 40), clean(f[3], 30), num(f[4], 1e9, now() + 600), num(f[5], 1, 40), num(f[6], 1, 40)
    if who == "" or prof == "" or not at or not i or not total then return end
    local cur = db.recipes[who] and db.recipes[who][prof]
    if cur and (cur.at or 0) >= at then return end
    local key = who .. "|" .. prof .. "|" .. at
    local b = pieces[key] or { n = 0, parts = {} }; pieces[key] = b
    if not b.parts[i] then b.parts[i] = f[7] or ""; b.n = b.n + 1 end
    if b.n >= total then
      local list = {}
      for j = 1, total do for n in (b.parts[j] or ""):gmatch("[^%^]+") do if #list < 800 then list[#list + 1] = n end end end
      table.sort(list)
      db.recipes[who] = db.recipes[who] or {}
      db.recipes[who][prof] = { at = at, list = list, from = from }
      ui.recipesNew = (ui.recipesNew or 0) + 1
      pieces[key] = nil
    end
  end
  refresh()
end
ui.sharing = function()
  C_Timer.After(20, function() sendDigest(true) end)
  C_Timer.After(35, sendMine)
  C_Timer.NewTicker(900, function() sendDigest(true) end)
end
ui.heard = function()
  local list = {}
  for n, t in pairs(heard) do if now() - t < 3600 then list[#list + 1] = n end end
  table.sort(list)
  return list
end

-- What the other files (Pages.lua) may use from this one. db, refresh and the current tab change as the game runs, so
-- they're lent as functions that look them up when called.
NS.k = {
  ui = ui, win = win, W = W, PERTH = PERTH, GOLD = GOLD, DIM = DIM, INK = INK, IC_LOOT = IC_LOOT, Item = Item,
  page = page, label = label, rows = rows, setRow = setRow, text = text, tex = tex, wowButton = wowButton,
  itemText = itemText, memberName = memberName, guildie = guildie, short = short, nameIn = nameIn, fullName = fullName,
  dot = dot, now = now, panel = panel, clock = clock, altTag = altTag, first = first, check = check,
  show = function(key) return show(key) end, IC_RUN = IC_RUN, IC_DING = IC_DING, IC_JOIN = IC_JOIN, IC_LEAVE = IC_LEAVE,
  db = function() return db end, refresh = function() return refresh() end,
}
