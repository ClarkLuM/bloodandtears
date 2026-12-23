-- Blood and Tears Scribe: who can make an item, looking for group, and the next raid night (0.24.0).
local _, NS = ...
local k = NS and NS.k
if not k then return end
local ui, DB, now, nameIn, guildie, DIM, Item = k.ui, k.db, k.now, k.nameIn, k.guildie, k.DIM, k.Item
local function plain(v) return v ~= nil and not (issecretvalue and issecretvalue(v)) end
local function isOn(name) for _, o in ipairs(ui.online()) do if o.name == name then return true end end return false end

---------------------------------------------------------------- who can make this
-- From the recipe lists scribes share and the ones on the site. Built the first time an item is hovered, and again
-- (at most once a minute) after new recipes come in.
local makers, builtAt, builtFor
ui.recipesNew = 0
local function build()
  makers = {}
  local db, seen = DB(), {}
  local function add(who, list)
    local m, name = guildie(who)
    if not m or m.gone or type(list) ~= "table" then return end
    for _, recipe in ipairs(list) do
      local id = db.itemIds[recipe] or (Item.ids and Item.ids[recipe])
      local by = { recipe }                              -- the recipe's name, for the scroll that teaches it
      if type(id) == "number" and id > 0 then by[2] = id end   -- enchants have no item (their ids are negative)
      for _, key in ipairs(by) do
        local mark = key .. "|" .. name
        if not seen[mark] then
          seen[mark] = true
          makers[key] = makers[key] or {}
          table.insert(makers[key], { name = name, class = m.class })
        end
      end
    end
  end
  for who, profs in pairs(db.recipes) do for _, r in pairs(profs) do add(who, r.list) end end
  local sd = ui.siteData()
  for who, c in pairs(sd and type(sd.chars) == "table" and sd.chars or {}) do
    if type(c.recipes) == "table" then for _, list in pairs(c.recipes) do add(who, list) end end
  end
  builtAt, builtFor = now(), ui.recipesNew
end
-- The other guildies who can make an item: { name, class, on }, the ones online first.
ui.makersOf = function(id, itemName)
  if not makers or (builtFor ~= ui.recipesNew and now() - builtAt > 60) then build() end
  local taught = type(itemName) == "string" and itemName:match("^%a+: (.+)$")   -- "Pattern: Mooncloth Bag"
  local out = {}
  for _, m in ipairs(makers[id] or taught and makers[taught] or {}) do
    if not ui.isMe(m.name) then out[#out + 1] = { name = m.name, class = m.class, on = isOn(m.name) } end   -- you know what you can make
  end
  table.sort(out, function(a, b) if a.on ~= b.on then return a.on end return a.name < b.name end)
  return out, not makers[id] and taught ~= nil
end
local SHOW = 4
local function addMakers(tip, id)
  local db = DB()
  if not db or db.ui.makers == false or not id then return end
  local name = Item.name(id)
  local list, taught = ui.makersOf(id, name)
  if #list == 0 then return end
  local bits = {}
  for i, m in ipairs(list) do
    if i > SHOW then bits[#bits + 1] = DIM .. "+" .. (#list - SHOW) .. " more|r"; break end
    bits[#bits + 1] = m.on and (nameIn(m.name, m.class) .. DIM .. " (online)|r") or (DIM .. m.name .. "|r")
  end
  tip:AddLine((taught and "Known by " or "Made by ") .. table.concat(bits, ", "), 1, 0.82, 0, true)
end
local function hook()
  if ui.tipHooked then return end
  if TooltipDataProcessor and TooltipDataProcessor.AddTooltipPostCall and Enum and Enum.TooltipDataType then
    ui.tipHooked = true
    TooltipDataProcessor.AddTooltipPostCall(Enum.TooltipDataType.Item, function(tip, data)
      if tip ~= GameTooltip and tip ~= ItemRefTooltip then return end
      local id = data and data.id
      if plain(id) then pcall(addMakers, tip, id) end
    end)
  end
end

---------------------------------------------------------------- looking for group
-- A tick on the Today tab, which asks what for: a dungeon around your level, or anything. Other scribes see "LFG BRD"
-- beside your name. It isn't saved: it goes when you log out, when you untick it, or when your group is full.
-- Dungeons as on the site: name, short name, and the levels it's for.
local DUNGEONS = {
  { "Ragefire Chasm", "RFC", 13, 18 }, { "Hall of Thanes", "HoT", 13, 20 }, { "Ruins of Lordaeron", "RoL", 15, 22 },
  { "Wailing Caverns", "WC", 15, 24 }, { "The Deadmines", "DM", 17, 26 }, { "Shadowfang Keep", "SFK", 20, 30 },
  { "Blackfathom Deeps", "BFD", 24, 32 }, { "The Stockade", "Stocks", 25, 29 }, { "Excavation Site", "EXC", 26, 33 },
  { "City of Dalaran", "DAL", 28, 35 }, { "Razorfen Kraul", "RFK", 29, 38 }, { "Gnomeregan", "Gnomer", 29, 38 },
  { "Scarlet Monastery", "SM", 30, 46 }, { "The Drowned City", "DRC", 35, 42 }, { "Razorfen Downs", "RFD", 37, 46 },
  { "Krol'Dok Stronghold", "KDS", 40, 47 }, { "Uldaman", "ULD", 41, 51 }, { "Zul'Farrak", "ZF", 44, 54 },
  { "Maraudon", "MAR", 46, 55 }, { "Alcaz Island Prison", "AIP", 48, 55 }, { "Sunken Temple", "ST", 50, 60 },
  { "Blackrock Depths", "BRD", 52, 60 }, { "Dire Maul", "DM", 54, 60 }, { "Lower Blackrock Spire", "LBRS", 55, 60 },
  { "Upper Blackrock Spire", "UBRS", 55, 60 }, { "Blackmaw Hold", "BMH", 55, 60 }, { "Shaper's Terrace", "SHT", 58, 60 },
  { "Stratholme", "Strat", 58, 60 }, { "Scholomance", "Scholo", 58, 60 },
}
local SHORT = {}
for _, d in ipairs(DUNGEONS) do SHORT[d[1]] = d[2] end
SHORT["Dire Maul"] = "Dire Maul"   -- "DM" is the Deadmines
local LFG_EVERY, LFG_STALE = 240, 600
local lfg = {}       -- full name = { when they last said so, the dungeon or nil }
ui.myLfg = false     -- and ui.myLfgFor, the dungeon, or nil for anything
local lfgSent = 0
ui.isLfg = function(name) return lfg[name] ~= nil and now() - lfg[name][1] <= LFG_STALE end
ui.lfgFor = function(name) return ui.isLfg(name) and lfg[name][2] or nil end
ui.lfgShort = function(what) return what and SHORT[what] or nil end
local function sayLfg() lfgSent = now(); ui.sendSpot(ui.myLfg and ("Q~1" .. (ui.myLfgFor and "~" .. ui.myLfgFor or "")) or "Q~0") end
ui.setLfg = function(on, what)
  on = on and true or false
  if not on then what = nil end
  if on == ui.myLfg and what == ui.myLfgFor then return end
  ui.myLfg, ui.myLfgFor = on, what; sayLfg(); k.refresh()
end
ui.heardLfg = function(from, msg)
  local _, name = guildie(from)
  if not name then return end
  local was, what = ui.isLfg(name), ui.lfgFor(name)
  local on, dungeon = msg:match("^Q~(%d)~?(.*)$")
  lfg[name] = on == "1" and { now(), SHORT[dungeon] and dungeon or nil } or nil
  if was ~= ui.isLfg(name) or what ~= ui.lfgFor(name) then k.refresh() end
end
-- The list that opens from the tick, a plain menu like the game's own: anything, or a dungeon around your level.
ui.lfgChoices = function()
  local lv, out = UnitLevel and UnitLevel("player") or 60, {}
  for _, d in ipairs(DUNGEONS) do if lv >= d[3] and lv <= d[4] then out[#out + 1] = d end end
  return out
end
ui.pickLfg = function(anchor)
  local m = ui.lfgPick
  if m and m:IsShown() then m:Hide(); return end
  if not m then
    m = CreateFrame("Frame", "BloodAndTearsScribeLfg", k.win, BackdropTemplateMixin and "BackdropTemplate" or nil); ui.lfgPick = m
    m:SetFrameStrata("TOOLTIP"); m:EnableMouse(true); m:SetClampedToScreen(true)
    if m.SetBackdrop then
      m:SetBackdrop({ bgFile = "Interface\\Tooltips\\UI-Tooltip-Background", edgeFile = "Interface\\Tooltips\\UI-Tooltip-Border",
        tile = true, tileSize = 16, edgeSize = 16, insets = { left = 4, right = 4, top = 4, bottom = 4 } })
      m:SetBackdropColor(0.06, 0.07, 0.08, 0.97); m:SetBackdropBorderColor(0.6, 0.6, 0.6, 1)
    end
    m.title = k.text(m, "GameFontNormalSmall"); m.title:SetPoint("TOPLEFT", 12, -10); m.title:SetText("What for?")
    m.b = {}
    if UISpecialFrames then table.insert(UISpecialFrames, "BloodAndTearsScribeLfg") end
    k.win:HookScript("OnHide", function() m:Hide() end)
  end
  local list = ui.lfgChoices(); table.insert(list, 1, { "Anything" })
  for i = 1, math.max(#list, #m.b) do
    local b, d = m.b[i], list[i]
    if not b then
      b = CreateFrame("Button", nil, m); m.b[i] = b
      b:SetSize(192, 20); b:SetPoint("TOPLEFT", 4, -26 - (i - 1) * 20)
      b.hl = b:CreateTexture(nil, "HIGHLIGHT"); b.hl:SetAllPoints(); b.hl:SetColorTexture(1, 0.82, 0, 0.15)
      b.name = k.text(b, "GameFontHighlightSmall"); b.name:SetPoint("LEFT", 8, 0)
      b.lv = k.text(b, "GameFontDisableSmall", "RIGHT"); b.lv:SetPoint("RIGHT", -8, 0)
      b:SetScript("OnClick", function(self) m:Hide(); ui.setLfg(true, self.what) end)
    end
    b:SetShown(d ~= nil)
    if d then b.name:SetText(d[1]); b.lv:SetText(d[3] and (d[3] .. " to " .. d[4]) or ""); b.what = d[3] and d[1] or nil end
  end
  m:SetSize(200, 34 + #list * 20)
  m:ClearAllPoints(); m:SetPoint("TOPRIGHT", anchor, "BOTTOMRIGHT", 90, -2)
  m:Show()
end
C_Timer.NewTicker(30, function() if ui.myLfg and now() - lfgSent >= LFG_EVERY then sayLfg() end end)

---------------------------------------------------------------- the next raid night
-- From the guild's Raid Helper sign-ups, which the site reads and puts in SiteData.lua: raids = { { t, title,
-- who = { { name, role, answer }, ... } }, ... }. Without the site's file, another scribe passes on the counts.
local ROLES = { { "Tank", "tank", "tanks" }, { "Healer", "healer", "healers" }, { "DPS", "DPS", "DPS" } }
local function counts(r)
  if r.n then return r.n end
  local n = { Tank = 0, Healer = 0, DPS = 0, going = 0, maybe = 0 }
  for _, w in ipairs(r.who or {}) do
    if w[3] == "going" or w[3] == "late" then n.going = n.going + 1; if n[w[2]] then n[w[2]] = n[w[2]] + 1 end
    elseif w[3] == "maybe" then n.maybe = n.maybe + 1 end
  end
  return n
end
ui.raidCounts = counts
ui.nextRaid = function()
  local best
  local function look(r) if type(r) == "table" and tonumber(r.t) and r.t > now() - 3 * 3600 and (not best or r.t < best.t or (r.t == best.t and r.who)) then best = r end end
  local sd = ui.siteData()
  for _, r in ipairs(sd and type(sd.raids) == "table" and sd.raids or {}) do look(r) end
  if not best then local db = DB(); look(db and db.raidNews) end
  return best
end
-- "tonight 7:30pm", "Sat 7:30pm" or "2 Jan 7:30pm", in this computer's time.
ui.whenText = function(t)
  local h = tonumber(date("%H", t))
  local clock = ((h % 12 == 0) and 12 or h % 12) .. ":" .. date("%M", t) .. (h < 12 and "am" or "pm")
  if t <= now() then return "started " .. clock end
  local days = math.floor((t - now()) / 86400)
  if date("%Y%j", t) == date("%Y%j", now()) then return (h >= 17 and "tonight " or "today ") .. clock end
  if days < 6 then return date("%a", t) .. " " .. clock end
  return tonumber(date("%d", t)) .. " " .. date("%b", t) .. " " .. clock
end
local function mine(r)
  local db = DB()
  for _, w in ipairs(r.who or {}) do
    local one = tostring(w[1])
    if ui.isMe(one) or (db and db.mine[one:match("^(%S+)") or one] and guildie(one)) then return w[3] end
  end
end
local ANSWER = { going = "You're going", late = "You're coming late", maybe = "You're a maybe", bench = "You're on the bench", no = "You said you can't" }
-- The two banner lines for a raid, and its hover lines.
ui.raidLines = function(r)
  local n, bits = counts(r), {}
  for _, x in ipairs(ROLES) do if n[x[1]] > 0 then bits[#bits + 1] = n[x[1]] .. " " .. (n[x[1]] == 1 and x[2] or x[3]) end end
  local line = n.going .. " going" .. (#bits > 0 and (" (" .. table.concat(bits, ", ") .. ")") or "") .. (n.maybe > 0 and (", " .. n.maybe .. " maybe") or "")
  local me = r.who and mine(r)
  if r.who then line = line .. "  " .. (me and (((me == "going" or me == "late") and "|cff33ff33" or DIM) .. ANSWER[me] .. "|r") or (DIM .. "You haven't signed up|r")) end
  local tip = { "|cffffd100" .. r.title .. "|r", (ui.whenText(r.t):gsub("^%l", string.upper)) }
  local missing, unknown = ui.raidMissing(r)
  if missing then
    local short, on, off = {}, {}, {}
    for i, m in ipairs(missing) do
      if i <= 3 then short[i] = nameIn(m.name:match("^%S+"), m.class) end
      table.insert(m.on and on or off, nameIn(m.name, m.class))
    end
    line = #missing > 0 and ("|cffff8040" .. #missing .. " missing|r  " .. table.concat(short, ", ") .. (#missing > 3 and ("  " .. DIM .. "+" .. (#missing - 3) .. "|r") or ""))
      or #unknown > 0 and (n.going .. " going, " .. #unknown .. " can't be checked") or "|cff33ff33Everyone who signed up is here|r"
    if #on > 0 then tip[#tip + 1] = "|cffff8040Missing, online|r  " .. table.concat(on, ", ") end
    if #off > 0 then tip[#tip + 1] = "|cffff8040Missing, offline|r  " .. table.concat(off, ", ") end
    if #unknown > 0 then tip[#tip + 1] = DIM .. "Not matched to a character  " .. table.concat(unknown, ", ") .. "|r" end
  end
  local sd = ui.siteData()
  for _, x in ipairs(ROLES) do
    local names = {}
    for _, w in ipairs(r.who or {}) do
      if w[2] == x[1] and (w[3] == "going" or w[3] == "late") then
        local c = sd and sd.chars and sd.chars[w[1]]
        names[#names + 1] = nameIn(w[1], c and c.cls) .. (w[3] == "late" and (DIM .. " (late)|r") or "")
      end
    end
    if #names > 0 then tip[#tip + 1] = "|cffffd100" .. x[3]:gsub("^%l", string.upper) .. "|r  " .. table.concat(names, ", ") end
  end
  local other = {}
  for _, w in ipairs(r.who or {}) do if w[3] == "maybe" or w[3] == "bench" then other[#other + 1] = w[1] .. (w[3] == "bench" and " (bench)" or "") end end
  if #other > 0 then tip[#tip + 1] = DIM .. "Maybe  " .. table.concat(other, ", ") .. "|r" end
  if r.who and not me and r.t > now() then tip[#tip + 1] = DIM .. "Sign up in the guild's Discord.|r" end
  return r.title .. ", " .. ui.whenText(r.t), line, tip
end
-- On the night, in a raid group: the sign-ups who aren't in it yet, and the names no character is known for. From half
-- an hour before the start to three hours after. Someone who came on an alt counts as there.
ui.raidMissing = function(r)
  if not (r and r.who and IsInRaid and IsInRaid()) or now() < r.t - 1800 or now() > r.t + 3 * 3600 then return nil end
  local sd = ui.siteData()
  local chars = sd and type(sd.chars) == "table" and sd.chars or {}
  local function person(name) return chars[name] and chars[name].main or name end
  local there, out, unknown = {}, {}, {}
  for name in pairs(ui.grouped()) do there[person(name)] = true end
  for _, w in ipairs(r.who) do
    if (w[3] == "going" or w[3] == "late") and not ui.isMe(w[1]) and not there[person(w[1])] then
      if chars[w[1]] then out[#out + 1] = { name = w[1], class = chars[w[1]].cls, on = isOn(w[1]) } else unknown[#unknown + 1] = w[1] end
    end
  end
  table.sort(out, function(a, b) if a.on ~= b.on then return a.on end return a.name < b.name end)
  return out, unknown
end
-- Passed on to scribes without the site's file: the time, the title and the numbers.
ui.raidMsg = function()
  local sd, r = ui.siteData(), ui.nextRaid()
  if not (sd and r and r.who and tonumber(sd.t)) then return nil end
  local n = counts(r)
  return ("E~%d~%d~%s~%d~%d~%d~%d~%d"):format(sd.t, r.t, tostring(r.title):gsub("[~%^|\r\n]", ""):sub(1, 60), n.going, n.Tank, n.Healer, n.DPS, n.maybe)
end
ui.heardRaid = function(f)
  local db, v = DB(), {}
  for i = 2, 9 do if i ~= 4 then v[i] = tonumber(f[i]); if not v[i] or v[i] < 0 then return end end end
  if v[2] > now() + 600 or v[3] > now() + 90 * 86400 or not f[4] or f[4] == "" or v[5] > 99 then return end
  local cur = db.raidNews
  if type(cur) == "table" and (tonumber(cur.at) or 0) >= v[2] then return end
  db.raidNews = { at = v[2], t = v[3], title = f[4]:gsub("|", ""):sub(1, 60), n = { going = v[5], Tank = v[6], Healer = v[7], DPS = v[8], maybe = v[9] } }
  k.refresh()
end

local f = CreateFrame("Frame")
f:RegisterEvent("PLAYER_LOGIN"); f:RegisterEvent("GROUP_ROSTER_UPDATE")
f:SetScript("OnEvent", function(_, event)
  if event == "PLAYER_LOGIN" then pcall(hook)
  else
    if ui.myLfg and GetNumGroupMembers and (GetNumGroupMembers() or 0) >= 5 then pcall(ui.setLfg, false) end
    if IsInRaid and IsInRaid() and k.win:IsShown() then k.refresh() end   -- who's missing has changed
  end
end)
