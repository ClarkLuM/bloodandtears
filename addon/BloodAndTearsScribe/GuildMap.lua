-- Blood and Tears Scribe: guildies on the world map (0.24.0).
-- Two things are drawn. The guild list says which zone everyone online is in, so on a continent map (or all of Azeroth) they get a dot in
-- that zone or at their dungeon's entrance, and on a zone map a line by the scribe's button says who else is there: that needs
-- nothing from them.
-- A guildie who runs the scribe and shares where they are is a dot in the right spot instead.
-- Sharing goes to the guild only and stops inside dungeons, raids and battlegrounds. Everything here is on until it's
-- turned off: "Guildies on the world map" in Settings (mapOn) switches off all of it, sharing included.
local _, NS = ...
local k = NS and NS.k
if not k then return end
local ui, DB, now, nameIn, guildie, DIM = k.ui, k.db, k.now, k.nameIn, k.guildie, k.DIM

local MOVING, STILL, STALE = 5, 60, 150   -- seconds between messages while moving, while standing still, and until a dot goes
local spots = {}                          -- full name = { map, x, y, t }: where sharers last said they were (not saved)
local draw = function() end               -- redraws the map; set once the map exists

-- The game can hand addons values they may not read; those count as "unknown".
local function plain(v) return v ~= nil and not (issecretvalue and issecretvalue(v)) end
local function mapInfo(id)
  local ok, i = pcall(C_Map.GetMapInfo, id)
  return ok and type(i) == "table" and plain(i.mapType) and i or nil
end

---------------------------------------------------------------- sending where you are
-- Your zone's map and your place on it (0 to 1), or nil where the scribe doesn't share.
local function whereAmI()
  if IsInInstance and IsInInstance() then return nil end
  local id = C_Map.GetBestMapForUnit("player")
  if not plain(id) then return nil end
  local i = mapInfo(id)
  while i and i.mapType > 3 and plain(i.parentMapID) and i.parentMapID > 0 do id = i.parentMapID; i = mapInfo(id) end   -- a cave: use its zone
  if not i or i.mapType ~= 3 then return nil end
  local p = C_Map.GetPlayerMapPosition(id, "player")
  if not p then return nil end
  local x, y = p:GetXY()
  if not (plain(x) and plain(y)) or (x == 0 and y == 0) then return nil end
  return id, x, y
end
local last   -- what was last sent: { map, x, y, t }, or nil when the others think you aren't sharing
local function tick()
  local db = DB()
  if not db then return end
  local id, x, y
  if db.ui.mapOn and db.ui.mapShare then
    local ok, a, b, c = pcall(whereAmI)
    if ok then id, x, y = a, b, c end
  end
  if not id then
    if last then last = nil; ui.sendSpot("W~0") end   -- turned off, or gone into an instance: take the dot away
    return
  end
  local t = now()
  local moved = not last or last[1] ~= id or math.abs(last[2] - x) + math.abs(last[3] - y) > 0.004
  if moved or t - last[4] >= STILL then
    last = { id, x, y, t }
    ui.sendSpot(("W~%d~%d~%d"):format(id, math.floor(x * 1000 + 0.5), math.floor(y * 1000 + 0.5)))
  end
end
C_Timer.NewTicker(MOVING, function() pcall(tick) end)

ui.heardSpot = function(from, msg)
  local _, name = guildie(from)
  if not name then return end
  local id, x, y = msg:match("^W~(%d+)~(%d+)~(%d+)$")
  id, x, y = tonumber(id), tonumber(x), tonumber(y)
  if id and id > 0 and id < 1e6 and x <= 1000 and y <= 1000 then spots[name] = { id, x / 1000, y / 1000, now() }
  else spots[name] = nil end
  draw()
end

---------------------------------------------------------------- where things go on the map that's open
-- The whole of Azeroth. Addons place things there with fixed numbers per continent (width, height, left and top in the
-- game's world yards, the ones the HereBeDragons library uses for the classic world), because the game's own answer for
-- this map can be missing or off. Its answer is used where it roughly agrees.
local AZEROTH = 947
local WORLDS = { [0] = { 44688.53, 29795.11, 32601.04, 9894.93 }, [1] = { 44878.66, 29916.10, 8723.96, 14824.53 } }
local function onAzeroth(id, x, y)
  if not (C_Map.GetWorldPosFromMapPos and CreateVector2D) then return nil end
  local ok, ax, ay = pcall(function()
    local world, pos = C_Map.GetWorldPosFromMapPos(id, CreateVector2D(x, y))
    local w = plain(world) and WORLDS[world]
    if not w or not pos then return nil end
    local north, west = pos:GetXY()
    if not (plain(north) and plain(west)) then return nil end
    local fx, fy = (w[3] - west) / w[1], (w[4] - north) / w[2]
    local ok2, _, p = pcall(C_Map.GetMapPosFromWorldPos, world, pos, AZEROTH)
    if ok2 and p then
      local gx, gy = p:GetXY()
      if plain(gx) and plain(gy) and math.abs(gx - fx) < 0.05 and math.abs(gy - fy) < 0.05 then return gx, gy end
    end
    return fx, fy
  end)
  if ok and ax and ax >= 0 and ax <= 1 and ay >= 0 and ay <= 1 then return ax, ay end
end
-- A place on one map as a place on another (a zone's spot on its continent, or on the whole of Azeroth).
local function onMap(id, x, y, shown)
  if id == shown then return x, y end
  if shown == AZEROTH then return onAzeroth(id, x, y) end
  if not (C_Map.GetWorldPosFromMapPos and C_Map.GetMapPosFromWorldPos and CreateVector2D) then return nil end
  local ok, rx, ry = pcall(function()
    local world, pos = C_Map.GetWorldPosFromMapPos(id, CreateVector2D(x, y))
    if not world or not pos then return nil end
    local _, p = C_Map.GetMapPosFromWorldPos(world, pos, shown)
    if p then return p:GetXY() end
  end)
  if ok and plain(rx) and plain(ry) and rx >= 0 and rx <= 1 and ry >= 0 and ry <= 1 then return rx, ry end
end
-- The middle of each zone on a continent map or on Azeroth, by zone name (the guild list only gives names).
local middles = {}
local function zoneMiddles(cont)
  if middles[cont] then return middles[cont] end
  local out, any = {}, false
  local ok, kids = pcall(C_Map.GetMapChildrenInfo, cont, 3, true)
  for _, z in ipairs(ok and kids or {}) do
    local ok2, l, r, t, b = pcall(C_Map.GetMapRectOnMap, z.mapID, cont)
    if cont == AZEROTH then
      local x, y = onAzeroth(z.mapID, 0.5, 0.5)
      if x and z.name then out[z.name] = { x, y }; any = true end
    elseif ok2 and l and r and t and b and z.name then out[z.name] = { (l + r) / 2, (t + b) / 2 }; any = true end
  end
  if any then middles[cont] = out end
  return out
end
-- Opens the world map on a zone, by name (from the Today tab). The game doesn't let addons do this in a fight.
ui.openZone = function(name)
  if InCombatLockdown() then return end
  local ok, kids = pcall(C_Map.GetMapChildrenInfo, AZEROTH, 3, true)
  for _, z in ipairs(ok and kids or {}) do
    if z.name == name then
      if OpenWorldMap then OpenWorldMap(z.mapID)
      elseif WorldMapFrame then if not WorldMapFrame:IsShown() then ToggleWorldMap() end; WorldMapFrame:SetMapID(z.mapID) end
      return
    end
  end
end
-- Your own group is left out: the game already draws them.
local function grouped()
  local out = {}
  local function add(unit)
    local a, b = UnitName(unit)
    if plain(a) and a then out[a] = true; if plain(b) and b and b ~= "" then out[a .. " " .. b] = true end end
  end
  if IsInRaid and IsInRaid() then for i = 1, 40 do add("raid" .. i) end else for i = 1, 4 do add("party" .. i) end end
  return out
end
ui.grouped = grouped
-- Where each dungeon and raid is entered: the zone, and the spot on its map (none: the middle of the zone will do).
local ENTRANCE = {
  ["Ragefire Chasm"] = { "Orgrimmar", 0.52, 0.49 }, ["Hall of Thanes"] = { "Ironforge", 0.43, 0.51 },
  ["Ruins of Lordaeron"] = { "Tirisfal Glades", 0.62, 0.65 }, ["Wailing Caverns"] = { "The Barrens", 0.455, 0.355 },
  ["The Deadmines"] = { "Westfall", 0.424, 0.704 }, ["Shadowfang Keep"] = { "Silverpine Forest", 0.426, 0.666 },
  ["Blackfathom Deeps"] = { "Ashenvale", 0.134, 0.128 }, ["The Stockade"] = { "Stormwind City", 0.41, 0.57 },
  ["Excavation Site"] = { "Wetlands", 0.34, 0.51 }, ["City of Dalaran"] = { "Alterac Mountains", 0.19, 0.77 },
  ["Razorfen Kraul"] = { "The Barrens", 0.426, 0.885 }, ["Razorfen Downs"] = { "The Barrens", 0.50, 0.92 },
  ["Gnomeregan"] = { "Dun Morogh", 0.305, 0.363 }, ["Scarlet Monastery"] = { "Tirisfal Glades", 0.835, 0.32 },
  ["The Drowned City"] = { "Stranglethorn Vale" }, ["Krol'Dok Stronghold"] = { "Riverglades" },
  ["Uldaman"] = { "Badlands", 0.426, 0.108 }, ["Zul'Farrak"] = { "Tanaris", 0.395, 0.213 },
  ["Maraudon"] = { "Desolace", 0.295, 0.578 }, ["Alcaz Island Prison"] = { "Dustwallow Marsh", 0.77, 0.17 },
  ["Sunken Temple"] = { "Swamp of Sorrows", 0.696, 0.532 }, ["The Temple of Atal'Hakkar"] = { "Swamp of Sorrows", 0.696, 0.532 },
  ["Blackrock Mountain"] = { "Searing Gorge", 0.352, 0.842 }, ["Blackrock Depths"] = { "Searing Gorge", 0.352, 0.842 },
  ["Blackrock Spire"] = { "Searing Gorge", 0.352, 0.842 }, ["Lower Blackrock Spire"] = { "Searing Gorge", 0.352, 0.842 },
  ["Upper Blackrock Spire"] = { "Searing Gorge", 0.352, 0.842 }, ["Molten Core"] = { "Searing Gorge", 0.352, 0.842 },
  ["Blackwing Lair"] = { "Searing Gorge", 0.352, 0.842 }, ["Blackmaw Hold"] = { "Azshara" }, ["Shaper's Terrace"] = { "Un'Goro Crater" },
  ["Dire Maul"] = { "Feralas", 0.589, 0.415 }, ["Stratholme"] = { "Eastern Plaguelands", 0.309, 0.152 },
  ["Scholomance"] = { "Western Plaguelands", 0.698, 0.76 }, ["Onyxia's Lair"] = { "Dustwallow Marsh", 0.52, 0.76 },
  ["Zul'Gurub"] = { "Stranglethorn Vale", 0.54, 0.17 },
}
local function entrance(zone) return ENTRANCE[zone] or ENTRANCE[zone:match("^(.-):") or ""] end   -- "Dire Maul: East" too
local zoneIds
local function zoneId(name)
  if not zoneIds then
    local ok, kids = pcall(C_Map.GetMapChildrenInfo, AZEROTH, 3, true)
    local ids = {}
    for _, z in ipairs(ok and kids or {}) do if z.name then ids[z.name] = z.mapID end end
    if not next(ids) then return nil end
    zoneIds = ids
  end
  return zoneIds[name]
end
-- What to draw on a map w by h pixels big on screen: dots { o, x, y, about } for one guildie, badges { x, y, who } for
-- several, and who's in this zone somewhere. Everyone gets a dot of their own if there's room. A number stands for
-- people in the same dungeon, spots that would cover each other, and more guildies in a zone than fit as dots.
local COVER, APART, MOST = 5, 8, 7   -- pixels: spots closer than this become one number; room each dot gets; dots per zone
ui.mapPlan = function(shown, w, h)
  local dots, badges, here = {}, {}, {}
  local db, i = DB(), mapInfo(shown)
  if not db or not db.ui.mapOn or db.ui.mapShow == false or not i or (i.mapType < 2 and shown ~= AZEROTH) then return dots, badges, here end
  w, h = w or 1002, h or 668
  local mates, t, inside, by, order, put = grouped(), now(), {}, {}, {}, {}
  local mid = (i.mapType == 2 or shown == AZEROTH) and zoneMiddles(shown) or nil
  local function near(x, y, px)
    for _, p in ipairs(put) do if ((p.x - x) * w) ^ 2 + ((p.y - y) * h) ^ 2 < px * px then return p end end
  end
  local function place(x, y, who, about)
    local p = near(x, y, COVER)
    if p then for _, o in ipairs(who) do p.who[#p.who + 1] = o end
    else put[#put + 1] = { x = x, y = y, who = who, about = about } end
  end
  local function group(set, key, o)
    if not set[key] then set[key] = {}; order[#order + 1] = { set, key } end
    table.insert(set[key], o)
  end
  for _, o in ipairs(ui.online()) do
    if not ui.isMe(o.name) and not mates[o.name] then
      local s, x, y = spots[o.name], nil, nil
      if s and t - s[4] <= STALE then x, y = onMap(s[1], s[2], s[3], shown) end
      if x then place(x, y, { o })
      elseif o.zone and entrance(o.zone) then group(inside, o.zone, o)
      elseif mid and o.zone and mid[o.zone] then group(by, o.zone, o)
      elseif not mid and o.zone and o.zone == i.name then here[#here + 1] = o end
    end
  end
  table.sort(order, function(a, b) return a[2] < b[2] end)   -- so dots don't swap places from one draw to the next
  for _, g in ipairs(order) do
    if g[1] == inside then
      local e = entrance(g[2])
      local id, x, y = zoneId(e[1]), nil, nil
      if id then x, y = onMap(id, e[2] or 0.5, e[3] or 0.5, shown) end
      if x then place(x, y, inside[g[2]], "In ") end
    end
  end
  for _, g in ipairs(order) do
    if g[1] == by then
      local who, m = by[g[2]], mid[g[2]]
      if #who > MOST then place(m[1], m[2], who, "Somewhere in ")
      else
        -- Only the zone is known, so these can move over: the middle first, then a ring around it.
        table.sort(who, function(a, b) return a.name < b.name end)
        for _, o in ipairs(who) do
          local fx, fy
          for step = 0, 6 do
            local a = step * math.pi / 3
            local x, y = m[1] + (step > 0 and math.cos(a) * (APART + 0.5) / w or 0), m[2] + (step > 0 and math.sin(a) * (APART + 0.5) / h or 0)
            if not near(x, y, APART) then fx, fy = x, y; break end
          end
          if fx then put[#put + 1] = { x = fx, y = fy, who = { o }, about = "Somewhere in " }
          else local p = near(m[1], m[2], APART * 2); if p then p.who[#p.who + 1] = o end end
        end
      end
    end
  end
  for _, p in ipairs(put) do
    if #p.who == 1 then dots[#dots + 1] = { o = p.who[1], x = p.x, y = p.y, about = p.about } else badges[#badges + 1] = p end
  end
  return dots, badges, here
end

---------------------------------------------------------------- drawing
local CIRCLE, WHITE = "Interface\\CharacterFrame\\TempPortraitAlphaMask", "Interface\\Buttons\\WHITE8X8"
local function round(t, f)
  if not (f.CreateMaskTexture and t.AddMaskTexture) then return end
  local ok, m = pcall(f.CreateMaskTexture, f)
  if not ok or not m then return end
  m:SetTexture(CIRCLE, "CLAMPTOBLACKADDITIVE", "CLAMPTOBLACKADDITIVE"); m:SetAllPoints(t); t:AddMaskTexture(m)
end
local function disc(f, layer, inset, r, g, b, a)
  local t = f:CreateTexture(nil, layer); t:SetPoint("TOPLEFT", inset, -inset); t:SetPoint("BOTTOMRIGHT", -inset, inset)
  t:SetTexture(WHITE); t:SetVertexColor(r, g, b, a or 1); round(t, f)
  return t
end
local function line(o) return nameIn(o.name, o.class) .. "  " .. DIM .. (o.level or "") .. "|r" end

local function setup()
  local map = WorldMapFrame
  local canvas = map and map.ScrollContainer and map.ScrollContainer.Child
  if not canvas or map.btsGuild then return end
  map.btsGuild = true
  local holder = map.ScrollContainer
  local tip = CreateFrame("GameTooltip", "BloodAndTearsScribeMapTip", UIParent, "GameTooltipTemplate")
  local pins, used = {}, 0
  local function pin(size, rim)
    used = used + 1
    local p = pins[used]
    if not p then
      p = CreateFrame("Frame", nil, canvas); p:SetFrameStrata("HIGH"); p:EnableMouse(true)
      p.ring = disc(p, "BACKGROUND", 0, 1, 1, 1)
      p.back = disc(p, "BORDER", 2, 0.08, 0.06, 0.05)
      p.n = p:CreateFontString(nil, "OVERLAY", "GameFontNormalSmall"); p.n:SetPoint("CENTER", 0, 0)
      p:SetScript("OnEnter", function(self)
        tip:SetOwner(self, "ANCHOR_RIGHT")
        for j, l in ipairs(self.lines) do if j == 1 then tip:SetText(l, 1, 0.82, 0) else tip:AddLine(l, 1, 1, 1) end end
        tip:Show()
      end)
      p:SetScript("OnLeave", function() tip:Hide() end)
      pins[used] = p
    end
    p:SetSize(size, size); p.back:SetPoint("TOPLEFT", rim, -rim); p.back:SetPoint("BOTTOMRIGHT", -rim, rim)
    local room = math.max(0, (16 - size) / 2); p:SetHitRectInsets(-room, -room, -room, -room)   -- small to look at, easy to hover
    return p
  end
  local function put(p, x, y)
    local scale = 1 / math.max(canvas:GetScale() or 1, 0.01)   -- the same size however far you zoom in
    p:SetScale(scale); p:ClearAllPoints()
    p:SetPoint("CENTER", canvas, "TOPLEFT", x * canvas:GetWidth() / scale, -y * canvas:GetHeight() / scale)
    p:Show()
  end
  -- The line on a zone map, next to the scribe's button (the bottom-left corner has the game's coordinates), for guildies who are somewhere in this zone but don't share a spot.
  local note = CreateFrame("Frame", nil, holder); note:SetFrameStrata("HIGH"); note:SetFrameLevel((holder:GetFrameLevel() or 1) + 50)
  note:EnableMouse(true); note:Hide()
  local bg = note:CreateTexture(nil, "BACKGROUND"); bg:SetAllPoints(); bg:SetColorTexture(0, 0, 0, 0.6)
  note.t = note:CreateFontString(nil, "OVERLAY", "GameFontHighlightSmall"); note.t:SetPoint("LEFT", 8, 0)
  note:SetScript("OnEnter", function(self)
    tip:SetOwner(self, "ANCHOR_TOPLEFT"); tip:SetText("Somewhere in this zone", 1, 0.82, 0)
    for _, o in ipairs(self.who) do tip:AddLine(line(o), 1, 1, 1) end
    tip:Show()
  end)
  note:SetScript("OnLeave", function() tip:Hide() end)

  local function redraw()
    for i = 1, #pins do pins[i]:Hide() end
    used = 0; note:Hide()
    if not map:IsShown() then return end
    local shown = map:GetMapID()
    if not shown then return end
    local zoom = canvas:GetScale() or 1
    local dots, badges, here = ui.mapPlan(shown, canvas:GetWidth() * zoom, canvas:GetHeight() * zoom)
    for _, d in ipairs(dots) do
      local p, o = pin(7, 1), d.o   -- a plain dot in the class colour, like the game's own for a group
      local c = RAID_CLASS_COLORS and RAID_CLASS_COLORS[o.class] or { r = 1, g = 0.82, b = 0 }
      p.ring:SetVertexColor(0, 0, 0, 0.8); p.back:SetVertexColor(c.r, c.g, c.b, 1); p.n:Hide()
      p.lines = { line(o), DIM .. (d.about or "") .. (o.zone or "") .. "|r" }
      put(p, d.x, d.y)
    end
    for _, b in ipairs(badges) do
      local p, zone = pin(14, 1.5), b.who[1].zone
      for _, o in ipairs(b.who) do if o.zone ~= zone then zone = nil; break end end
      p.ring:SetVertexColor(1, 0.82, 0, 1); p.back:SetVertexColor(0.08, 0.06, 0.05, 1); p.n:SetText(#b.who); p.n:Show()
      p.lines = { zone or (#b.who .. " guildies here") }
      for i, o in ipairs(b.who) do
        if i > 15 then p.lines[#p.lines + 1] = DIM .. "and " .. (#b.who - 15) .. " more|r"; break end
        p.lines[#p.lines + 1] = line(o) .. (zone and "" or "  " .. DIM .. (o.zone or "") .. "|r")
      end
      put(p, b.x, b.y)
    end
    if #here > 0 then
      note.who = here
      note.t:SetText(#here == 1 and (nameIn(here[1].name, here[1].class) .. " is in this zone") or (#here .. " guildies are in this zone"))
      note:SetSize(note.t:GetStringWidth() + 16, 20); note:Show()
    end
  end
  draw = function() if map:IsShown() then pcall(redraw) end end
  ui.drawMap = redraw

  -- The button on the map: click shows or hides guildies, right-click shares where you are.
  local b = CreateFrame("Button", nil, holder); b:SetSize(28, 28); b:SetPoint("BOTTOMRIGHT", holder, "BOTTOMRIGHT", -6, 78)
  note:SetPoint("RIGHT", b, "LEFT", -6, 0)
  b:SetFrameStrata("HIGH"); b:SetFrameLevel((holder:GetFrameLevel() or 1) + 50)
  b.ring = disc(b, "BACKGROUND", 0, 0.85, 0.66, 0.3)
  b.icon = b:CreateTexture(nil, "ARTWORK"); b.icon:SetPoint("TOPLEFT", 3, -3); b.icon:SetPoint("BOTTOMRIGHT", -3, 3)
  b.icon:SetTexture("Interface\\AddOns\\BloodAndTearsScribe\\logo"); round(b.icon, b)
  local hl = disc(b, "HIGHLIGHT", 0, 1, 1, 1, 0.15)
  local function paint()
    local db = DB(); if not db then return end
    b:SetShown(db.ui.mapOn)
    local on = db.ui.mapShow ~= false
    b.icon:SetDesaturated(not on); b.icon:SetAlpha(on and 1 or 0.45)
    if db.ui.mapShare then b.ring:SetVertexColor(0.85, 0.66, 0.3, 1) else b.ring:SetVertexColor(0.45, 0.45, 0.45, 1) end   -- gold rim: you're sharing
  end
  local function help(self)
    local db = DB(); if not db then return end
    GameTooltip:SetOwner(self, "ANCHOR_LEFT")
    GameTooltip:SetText("Guildies on the map")
    GameTooltip:AddLine(db.ui.mapShow ~= false and "Click: hide them" or "Click: show them", 1, 1, 1)
    GameTooltip:AddLine(db.ui.mapShare and "Right-click: stop sharing where you are" or "Right-click: share where you are", 1, 1, 1)
    GameTooltip:AddLine(db.ui.mapShare and "Guildies with the scribe see your spot, except in dungeons, raids and battlegrounds."
      or "Guildies only see which zone you're in.", 0.6, 0.6, 0.6, true)
    GameTooltip:AddLine("Turn all of this off in the scribe's settings.", 0.6, 0.6, 0.6)
    GameTooltip:Show()
  end
  b:RegisterForClicks("LeftButtonUp", "RightButtonUp")
  b:SetScript("OnClick", function(self, button)
    local db = DB(); if not db then return end
    if button == "RightButton" then db.ui.mapShare = not db.ui.mapShare else db.ui.mapShow = db.ui.mapShow == false end
    ui.mapChanged(); help(self)
  end)
  b:SetScript("OnEnter", help)
  b:SetScript("OnLeave", function() GameTooltip:Hide() end)
  ui.mapPaint = paint; ui.mapButton = b

  if map.OnMapChanged then hooksecurefunc(map, "OnMapChanged", draw) end
  map:HookScript("OnShow", function() paint(); draw() end)
  -- Zooming changes how big the dots must be drawn, and an old dot has to go by itself.
  local since, was, full = 0, nil, 0
  CreateFrame("Frame", nil, map):SetScript("OnUpdate", function(_, dt)
    since = since + (dt or 0); full = full + (dt or 0)
    if since < 0.1 then return end
    since = 0
    local s = canvas:GetScale()
    if s ~= was or full > 5 then was = s; full = 0; draw() end
  end)
  paint()
end
-- Called when either switch changes, on the map or on the options page.
ui.mapChanged = function()
  pcall(tick)
  if ui.mapPaint then ui.mapPaint() end
  draw()
  if ui.setWin and ui.setWin:IsShown() and ui.fillSettings then ui.fillSettings() end
end
local f = CreateFrame("Frame")
f:RegisterEvent("PLAYER_LOGIN"); f:RegisterEvent("ADDON_LOADED"); f:RegisterEvent("PLAYER_ENTERING_WORLD")
f:SetScript("OnEvent", function(_, event, name)
  if event == "PLAYER_ENTERING_WORLD" then pcall(tick)
  elseif event == "PLAYER_LOGIN" or name == "Blizzard_WorldMap" then pcall(setup) end
end)
