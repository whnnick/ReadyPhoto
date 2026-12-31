local C = import "LrDevelopController"
local View = import "LrApplicationView"
local Tasks = import "LrTasks"
local Masks = require "Masks"
local kinds = {subject=true, sky=true, background=true}

-- Observed on Classic 16.0, not a portable enumeration.
local function storedKind(tool)
    if tool.MaskSubType == 1 then return "subject" end
    if tool.MaskSubType == 2 then return "sky" end
    if tool.MaskSubType == 0 and tool.MaskSubCategoryID == 22 then return "background" end
end

local function controllerKind(tool)
    if tool.Subtype == "object" and tool.MaskSubCategoryID == 22 then return "background" end
    if kinds[tool.Subtype] then return tool.Subtype end
end

-- Only the three known lab gradients and at most one generated group.
-- Never reconstruct an AI mask from a settings table or its opaque digest.
local function describe(groups, digest)
    if not groups or (#groups ~= 3 and #groups ~= 4) then return end
    local text, seen = Masks.describe({groups[1], groups[2], groups[3]}, digest)
    if not text or not seen.radial or not seen.linear or not seen.combined then return end
    if #groups == 3 then return text end
    local g = groups[4]
    local id, tool = g.CorrectionSyncID, g.CorrectionMasks and g.CorrectionMasks[1]
    if not g.CorrectionActive or not g.CorrectionID or type(id) ~= "string" or #id ~= 32
        or not id:match("^%x+$") or seen[id:lower()] or not tool or #g.CorrectionMasks ~= 1
        or tool.What ~= "Mask/Image" or not tool.MaskID or not tool.MaskActive or tool.MaskInverted
        or not storedKind(tool) or not tool.MaskDigest or (g.LocalExposure2012 ~= 0 and g.LocalExposure2012 ~= -0.25) then return end
    return text .. " " .. storedKind(tool) .. " " .. id:lower() .. " " .. tostring(g.LocalExposure2012)
end

local function perform(s, tail, guard, transition, digest, workspace)
    local key = tail:match("^ ([a-z0-9]+)$")
    local groups = s.settings.MaskGroupBasedCorrections or {}
    if not workspace and not describe(groups, digest) then return "UNAVAILABLE" end
    if #groups>=64 then return "INVALID_SETTINGS" end
    local existing = not workspace and groups[4]
    local expected = existing and 4 or #groups+1
    if not key or (existing and key ~= existing.CorrectionSyncID:lower())
        or (not existing and not kinds[key]) then return "INVALID_SETTINGS" end
    local function active()
        return View.getCurrentModuleName() == "develop" and guard()
    end
    local function run()
        View.switchToModule("develop")
        Tasks.sleep(2.5)
        if not active() then return "TARGET_CHANGED" end
        C.goToMasking()
        Tasks.sleep(0.7)
        if not active() then return "TARGET_CHANGED" end
        local before = C.getAllMasks()
        if not before or #before ~= #groups then return "UNAVAILABLE" end
        local prior = {}
        for _,g in ipairs(groups) do prior[g.CorrectionID] = true end
        for _,g in ipairs(before) do if not prior[g.ID] then return "VERIFY_FAILED" end end
        if digest(s.photo:getDevelopSettings()) ~= s.fingerprint or not active() then return "STALE_REVISION" end
        if existing then
            C.selectMask(existing.CorrectionID)
        else
            C.createNewMask("aiSelection", key)
        end
        -- Some builds return no Lua values while segmentation is pending.
        for i = 1, 60 do
            Tasks.sleep(0.25)
            if not active() then return "TARGET_CHANGED" end
            local list, selected = C.getAllMasks(), C.getSelectedMask()
            if list and #list == expected and selected then
                for _,g in ipairs(list) do
                    local tool = g.Tools and g.Tools[1]
                    if g.ID == selected and tool and #g.Tools == 1 and tool.Type == "aiSelection"
                        and controllerKind(tool) and not g.Hidden and not tool.Hidden and not tool.Inverted then
                        if existing then
                            if controllerKind(tool) ~= storedKind(existing.CorrectionMasks[1])
                                or selected ~= existing.CorrectionID or tool.ID ~= existing.CorrectionMasks[1].MaskID
                                or digest(s.photo:getDevelopSettings()) ~= s.fingerprint then return "STALE_REVISION" end
                            if not active() or C.getSelectedMask() ~= selected then return "TARGET_CHANGED" end
                            C.setValue("local_Exposure", -1)
                            Tasks.sleep(0.7)
                            if not active() or C.getSelectedMask() ~= selected or C.getValue("local_Exposure") ~= -1 then
                                return "VERIFY_FAILED"
                            end
                            existing.LocalExposure2012 = -0.25
                        elseif prior[selected] or key ~= controllerKind(tool) then
                            return "VERIFY_FAILED"
                        end
                        return nil, selected, tool.ID
                    end
                end
            end
        end
        return "VERIFY_FAILED"
    end
    transition(true)
    local ok, failure, id, toolId = Tasks.pcall(run)
    local restored = Tasks.pcall(function()
        if active() then View.switchToModule("library"); Tasks.sleep(0.8) end
    end)
    transition(false)
    if not ok or not restored then return "UNKNOWN" end
    if failure then return failure end
    if not guard() or View.getCurrentModuleName() ~= "library" then return "TARGET_CHANGED" end
    local actual = s.photo:getDevelopSettings().MaskGroupBasedCorrections
    if workspace then
        local group=actual and actual[expected]
        local tool=group and group.CorrectionMasks and group.CorrectionMasks[1]
        if not tool or #actual~=expected or group.CorrectionID~=id or not group.CorrectionActive
            or #group.CorrectionMasks~=1 or tool.MaskID~=toolId or not tool.MaskDigest or tool.MaskInverted
            or not tool.MaskActive or storedKind(tool)~=key or s.photo:needsUpdateAISettings()~=false then
            return "VERIFY_FAILED"
        end
        groups[expected]=group
        s.settings.MaskGroupBasedCorrections=groups
        return
    end
    if not describe(actual, digest) or not actual[4] or actual[4].CorrectionID ~= id
        or actual[4].CorrectionMasks[1].MaskID ~= toolId or s.photo:needsUpdateAISettings() ~= false then
        return "VERIFY_FAILED"
    end
    if not existing then
        if storedKind(actual[4].CorrectionMasks[1]) ~= key or actual[4].LocalExposure2012 ~= 0 then return "VERIFY_FAILED" end
        groups[4] = actual[4]
    end
end

return {describe=describe, perform=perform}
