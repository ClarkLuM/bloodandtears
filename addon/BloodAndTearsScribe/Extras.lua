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
-- The guildies who can make an item: { name, class, on }, the ones online first.
ui.makersOf = function(id, itemName)
  if not makers or (builtFor ~= ui.recipesNew and now() - builtAt > 60) then build() end
  local taught = type(itemName) == "string" and itemName:match("^%a+: (.+)$")   -- "Pattern: Mooncloth Bag"
  local out = {}
  for _, m in ipairs(makers[id] or taught and makers[taught] or {}) do out[#out + 1] = { name = m.name, class = m.class, on = isOn(m.name) } end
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
    bits[#bits + 1] = ui.isMe(m.name) and "you" or m.on and (nameIn(m.name, m.class) .. DIM .. " (online)|r") or (DIM .. m.name .. "|r")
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
-- A tick on the Today tab. Other scribes see "LFG" beside your name. It isn't saved: it goes when you log out, when
-- you untick it, or when your group is full.
local LFG_EVERY, LFG_STALE = 240, 600
local lfg = {}       -- full name = when they last said so
ui.myLfg = false
local lfgSent = 0
ui.isLfg = function(name) return lfg[name] ~= nil and now() - lfg[name] <= LFG_STALE end
local function sayLfg() lfgSent = now(); ui.sendSpot(ui.myLfg and "Q~1" or "Q~0") end
ui.setLfg = function(on)
  on = on and true or false
  if on == ui.myLfg then return end
  ui.myLfg = on; sayLfg(); k.refresh()
end
ui.heardLfg = function(from, msg)
  local _, name = guildie(from)
  if not name then return end
  local was = ui.isLfg(name)
  lfg[name] = msg == "Q~1" and now() or nil
  if was ~= ui.isLfg(name) then k.refresh() end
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
  local tip = { "|cffffd100" .. r.title .. "|r", ui.whenText(r.t) }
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
  if r.who then tip[#tip + 1] = DIM .. "Sign up in the guild's Discord.|r" end
  return r.title .. ", " .. ui.whenText(r.t), line, tip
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
  elseif ui.myLfg and GetNumGroupMembers and (GetNumGroupMembers() or 0) >= 5 then pcall(ui.setLfg, false) end
end)
