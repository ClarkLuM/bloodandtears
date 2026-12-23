-- Blood and Tears Scribe: guildies on the world map (0.24.0).
-- Guildies who run the scribe and share where they are get a dot in their spot, in their class colour. Everyone else is
-- left out (Clark, 23 Dec 2026: the guild list only gives a zone, and rough dots got in the way). In a dungeon or raid
-- the scribe only says "inside"; they're drawn at the entrance of the place the guild list says they're in.
-- Sharing goes to the guild only, and never your spot inside dungeons, raids and battlegrounds. Everything here is on until it's
-- turned off: "Guildies with the scribe on the world map" in Settings (mapOn) switches off all of it, sharing included.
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
local last   -- what was last sent: { map, x, y, t } (map 0: inside an instance), or nil when the others think you aren't sharing
local function tick()
  local db = DB()
  if not db then return end
  local id, x, y
  if db.ui.mapOn and db.ui.mapShare then
    if IsInInstance and IsInInstance() then id, x, y = 0, 0, 0
    else
      local ok, a, b, c = pcall(whereAmI)
      if ok then id, x, y = a, b, c end
    end
  end
  if not id then
    if last then last = nil; ui.sendSpot("W~0") end   -- turned off, or nowhere on the map: take the dot away
    return
  end
  local t = now()
  local moved = not last or last[1] ~= id or math.abs(last[2] - x) + math.abs(last[3] - y) > 0.004
  if moved or t - last[4] >= STILL then
    last = { id, x, y, t }
    ui.sendSpot(id == 0 and "W~0~1" or ("W~%d~%d~%d"):format(id, math.floor(x * 1000 + 0.5), math.floor(y * 1000 + 0.5)))
  end
end
C_Timer.NewTicker(MOVING, function() pcall(tick) end)

ui.heardSpot = function(from, msg)
  local _, name = guildie(from)
  if not name then return end
  local id, x, y = msg:match("^W~(%d+)~(%d+)~(%d+)$")
  id, x, y = tonumber(id), tonumber(x), tonumber(y)
  if id and id > 0 and id < 1e6 and x <= 1000 and y <= 1000 then spots[name] = { id, x / 1000, y / 1000, now() }
  elseif msg == "W~0~1" then spots[name] = { 0, 0, 0, now() }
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
-- What to draw on a map w by h pixels big on screen: dots { o, x, y, inside } for one guildie, badges { x, y, who } for
-- several in the same dungeon or so close together that their dots would cover each other.
local COVER = 7   -- pixels: spots closer than this become one number
ui.mapPlan = function(shown, w, h)
  local dots, badges, put = {}, {}, {}
  local db, i = DB(), mapInfo(shown)
  if not db or not db.ui.mapOn or db.ui.mapShow == false or not i or (i.mapType < 2 and shown ~= AZEROTH) then return dots, badges end
  w, h = w or 1002, h or 668
  local mates, t = grouped(), now()
  for _, o in ipairs(ui.online()) do
    local s, x, y = spots[o.name], nil, nil
    if s and t - s[4] <= STALE and not ui.isMe(o.name) and not mates[o.name] then
      local e = s[1] == 0 and o.zone and entrance(o.zone)
      if s[1] ~= 0 then x, y = onMap(s[1], s[2], s[3], shown)
      elseif e then
        local id = zoneId(e[1])
        if id then x, y = onMap(id, e[2] or 0.5, e[3] or 0.5, shown) end
      end
      if x then
        local near
        for _, p in ipairs(put) do if ((p.x - x) * w) ^ 2 + ((p.y - y) * h) ^ 2 < COVER * COVER then near = p; break end end
        if near then table.insert(near.who, o) else put[#put + 1] = { x = x, y = y, who = { o }, inside = s[1] == 0 } end
      end
    end
  end
  for _, p in ipairs(put) do
    if #p.who == 1 then dots[#dots + 1] = { o = p.who[1], x = p.x, y = p.y, inside = p.inside } else badges[#badges + 1] = p end
  end
  return dots, badges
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
  -- The size the game draws your group's dots at on this map, so guildies match them.
  local function groupDot()
    for dp in pairs(type(map.dataProviders) == "table" and map.dataProviders or {}) do
      local sizes = type(dp) == "table" and dp.unitPinSizes
      local n = type(sizes) == "table" and tonumber(sizes.party)
      if n then return math.max(8, math.min(20, n)) end
    end
    return 11
  end
  local function pin(size, rim)
    used = used + 1
    local p = pins[used]
    if not p then
      p = CreateFrame("Frame", nil, canvas); p:SetFrameStrata("HIGH"); p:EnableMouse(true)
      p.ring = disc(p, "BACKGROUND", 0, 1, 1, 1)
      p.rim = disc(p, "BORDER", 1.5, 1, 1, 1)
      p.gap = disc(p, "ARTWORK", 2.5, 0, 0, 0)
      p.back = disc(p, "OVERLAY", 2, 0.08, 0.06, 0.05)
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
  local function redraw()
    for i = 1, #pins do pins[i]:Hide() end
    used = 0
    if not map:IsShown() then return end
    local shown = map:GetMapID()
    if not shown then return end
    local zoom = canvas:GetScale() or 1
    local dots, badges = ui.mapPlan(shown, canvas:GetWidth() * zoom, canvas:GetHeight() * zoom)
    local size = groupDot()
    for _, d in ipairs(dots) do
      local p, o = pin(size + 2, 3.25), d.o   -- in the class colour like the game's own for your group, with a white ring to tell them apart
      local c = RAID_CLASS_COLORS and RAID_CLASS_COLORS[o.class] or { r = 1, g = 0.82, b = 0 }
      p.ring:SetVertexColor(0, 0, 0, 1); p.rim:Show(); p.gap:Show();   -- black on both sides of the ring, so yellow shows on a yellow map
      p.back:SetVertexColor(c.r, c.g, c.b, 1); p.n:Hide()
      p.lines = { line(o), DIM .. (d.inside and "In " or "") .. (o.zone or "") .. "|r" }
      put(p, d.x, d.y)
    end
    for _, b in ipairs(badges) do
      local p, zone = pin(size + 5, 1.5), b.who[1].zone
      for _, o in ipairs(b.who) do if o.zone ~= zone then zone = nil; break end end
      p.ring:SetVertexColor(1, 0.82, 0, 1); p.rim:Hide(); p.gap:Hide(); p.back:SetVertexColor(0.08, 0.06, 0.05, 1); p.n:SetText(#b.who); p.n:Show()
      p.lines = { zone or (#b.who .. " guildies here") }
      for i, o in ipairs(b.who) do
        if i > 15 then p.lines[#p.lines + 1] = DIM .. "and " .. (#b.who - 15) .. " more|r"; break end
        p.lines[#p.lines + 1] = line(o) .. (zone and "" or "  " .. DIM .. (o.zone or "") .. "|r")
      end
      put(p, b.x, b.y)
    end
  end
  draw = function() if map:IsShown() then pcall(redraw) end end
  ui.drawMap = redraw

  -- The button on the map: click shows or hides guildies, right-click shares where you are.
  local b = CreateFrame("Button", nil, holder); b:SetSize(28, 28); b:SetPoint("BOTTOMRIGHT", holder, "BOTTOMRIGHT", -6, 78)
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
    GameTooltip:AddLine(db.ui.mapShare and "Shows guildies who run the scribe and share. They see you too; in a dungeon or raid, only its entrance."
      or "You aren't on their maps. Guildies with the scribe who share show on yours.", 0.6, 0.6, 0.6, true)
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
