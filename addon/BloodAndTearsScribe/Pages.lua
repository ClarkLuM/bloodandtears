-- Blood and Tears Scribe: the right-click menu on guildies, and what comes from the site (news and the upload check).
-- Built from the parts BloodAndTearsScribe.lua lends out (NS.k), so this file adds no names to that one.
local _, NS = ...
local k = NS and NS.k
if not k then return end
local ui, win, W, PERTH, GOLD, DIM, INK, IC_LOOT = k.ui, k.win, k.W, k.PERTH, k.GOLD, k.DIM, k.INK, k.IC_LOOT
local page, label, rows, setRow, text, tex, wowButton = k.page, k.label, k.rows, k.setRow, k.text, k.tex, k.wowButton
local itemText, memberName, guildie, short, nameIn, fullName, dot, now = k.itemText, k.memberName, k.guildie, k.short, k.nameIn, k.fullName, k.dot, k.now
local DB, refresh = k.db, k.refresh

-- Right-click a guildie in the Online list: whisper or invite.
do
  local m = CreateFrame("Frame", "BloodAndTearsScribeMenu", UIParent, BackdropTemplateMixin and "BackdropTemplate" or nil)
  m:SetSize(124, 108); m:SetFrameStrata("TOOLTIP"); m:EnableMouse(true); m:SetClampedToScreen(true); m:Hide()
  if m.SetBackdrop then
    m:SetBackdrop({ bgFile = "Interface\\Tooltips\\UI-Tooltip-Background", edgeFile = "Interface\\Tooltips\\UI-Tooltip-Border",
      tile = true, tileSize = 16, edgeSize = 16, insets = { left = 4, right = 4, top = 4, bottom = 4 } })
    m:SetBackdropColor(0.06, 0.07, 0.08, 0.97); m:SetBackdropBorderColor(0.6, 0.6, 0.6, 1)
  end
  local title = text(m, "GameFontNormalSmall", "CENTER"); title:SetPoint("TOP", 0, -9); title:SetWidth(108)
  local function item(s, y, fn)
    local b = wowButton(CreateFrame("Button", nil, m, "UIPanelButtonTemplate"), 104, 22, s); b:SetPoint("TOP", 0, y)
    b:SetScript("OnClick", function() m:Hide(); if fn and m.who then pcall(fn, m.who) end end)
  end
  item("Whisper", -26, function(n) if ChatFrame_SendTell then ChatFrame_SendTell(n) end end)
  item("Invite", -51, function(n) local f = (C_PartyInfo and C_PartyInfo.InviteUnit) or InviteUnit; if f then f(n) end end)
  item("Close", -76)
  if UISpecialFrames then table.insert(UISpecialFrames, "BloodAndTearsScribeMenu") end
  win:HookScript("OnHide", function() m:Hide() end)
  ui.menu = function(who)
    m.who = who; title:SetText(who)
    local x, y = GetCursorPosition()
    local sc = UIParent:GetEffectiveScale()
    m:ClearAllPoints(); m:SetPoint("TOPLEFT", UIParent, "BOTTOMLEFT", x / sc + 4, y / sc + 4)
    m:Show()
  end
end

-- From the site (SiteData.lua, which the automatic upload helper keeps fresh): the top of the window shows the
-- raid countdown and the newest guild news (hover for all of it), and the Scribe tab says when this scribe's notes last
-- reached the site and what they added.
do
  local function site() return ui.siteData and ui.siteData() or nil end
  local function ago(t)
    local s = now() - t
    if s < 3600 then local m = math.max(1, math.floor(s / 60)); return m .. (m == 1 and " minute ago" or " minutes ago") end
    if s < 172800 then local h = math.floor(s / 3600); return h .. (h == 1 and " hour ago" or " hours ago") end
    return math.floor(s / 86400) .. " days ago"
  end
  local function raidLine(sd)
    local t = tonumber(sd.raidsOpen); if not t or t <= 0 then return nil end
    local s = t - now()
    if s <= 0 then return s > -7 * 86400 and "Raids are open" or nil end
    local d = math.ceil(s / 86400)
    return d <= 1 and "Raids open tomorrow" or ("Raids open in " .. d .. " days")
  end
  ui.fillSite = function(r)
    local sd = site()
    local news = {}
    for _, n in ipairs(sd and type(sd.news) == "table" and sd.news or {}) do if type(n) == "table" and n.text and n.text ~= "" then news[#news + 1] = n end end
    local raid = sd and raidLine(sd)
    local tip = { GOLD .. "From the site|r" }
    if raid then tip[#tip + 1] = raid end
    for _, n in ipairs(news) do tip[#tip + 1] = DIM .. (n.tag or "") .. "|r  " .. n.text end
    if not sd then
      local nr = ui.nextRaid()
      local top, line, more
      if nr then top, line, more = ui.raidLines(nr) end
      r:set(top or "Guild news", line, DIM .. "No site data yet. The site's automatic upload brings it.|r"); r.tip = more
      return
    end
    local top = news[1]
    local main = top and (INK .. top.text .. "|r") or (DIM .. "No guild news in the last few days.|r")
    local nr = ui.nextRaid()
    if nr then
      local head, line, more = ui.raidLines(nr)
      if #news > 0 then more[#more + 1] = " "; for i, l in ipairs(tip) do if i == 1 or l ~= raid then more[#more + 1] = l end end end
      r:set(head, line, main); r.tip = more
    else r:set(raid or "Guild news", nil, main); r.tip = #tip > 1 and tip or nil end
  end
  -- The upload report, under the notes file numbers on the Scribe tab.
  local p = ui.pScribe
  local head = label(p, "Site upload", 0); ui.under(head, ui.scribeInfo)
  local line = text(p, "GameFontHighlightSmall"); line:SetPoint("TOPLEFT", head, "BOTTOMLEFT", 0, -6); line:SetWidth(W - 36)
  if line.SetWordWrap then line:SetWordWrap(true) end
  line:SetJustifyV("TOP")
  if line.SetSpacing then line:SetSpacing(3) end
  ui.under(ui.newsHead, line)
  ui.fillUpload = function()
    local sd = site()
    local up = sd and type(sd.upload) == "table" and sd.upload or nil
    local siteAt = sd and tonumber(sd.t)
    local dataLine = sd and ("Site data from " .. (siteAt and siteAt > 0 and ago(siteAt) or tostring(sd.at or "?"):sub(1, 10)) .. ".") or "No site data yet."
    if up and tonumber(up.t) then
      if up.ok then
        line:SetText(GOLD .. "Uploaded " .. ago(tonumber(up.t)) .. ".|r " .. tostring(up.text or "") .. "  " .. DIM .. dataLine .. "|r")
      else
        line:SetText("|cffff5555Upload turned down " .. ago(tonumber(up.t)) .. ":|r " .. tostring(up.text or "") .. "  " .. DIM .. dataLine .. "|r")
      end
    else
      line:SetText(DIM .. "No upload report yet. The site's automatic upload helper sends one after each upload. " .. dataLine .. "|r")
    end
  end
end
