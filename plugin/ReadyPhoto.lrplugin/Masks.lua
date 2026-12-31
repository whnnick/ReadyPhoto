local Digest = import "LrDigest"
local function shape(kind, id, value, points)
    local function part(radial, index)
        local m = {
            What = radial and "Mask/CircularGradient" or "Mask/Gradient",
            MaskActive = true, MaskInverted = false, MaskBlendMode = 0, MaskValue = 1,
            MaskName = radial and "R" or "L", MaskSyncID = string.upper(Digest.SHA256.digest(id .. index):sub(1, 32)),
        }
        if radial then
            m.Top, m.Bottom, m.Left, m.Right = 0.25, 0.75, 0.25, 0.75
            if points then m.Left, m.Top, m.Right, m.Bottom = points[1], points[2], points[3], points[4] end
            m.Angle, m.Flipped, m.Version, m.Feather, m.Roundness, m.Midpoint = 0, true, 2, 50, 0, 50
        else
            m.FullX, m.FullY, m.ZeroX, m.ZeroY = 0.5, 0.125, 0.5, 0.375
            if points then
                local n = index == 2 and 4 or 0
                m.FullX, m.FullY, m.ZeroX, m.ZeroY = points[n+1], points[n+2], points[n+3], points[n+4]
            end
        end
        return m
    end
    local parts = {part(kind ~= "linear", 1)}
    if kind == "combined" then parts[2] = part(false, 2) end
    return {
        What = "Correction", CorrectionActive = true, CorrectionAmount = 1,
        CorrectionName = "RP " .. kind, CorrectionSyncID = id, CorrectionMasks = parts,
        LocalExposure2012 = value, LocalCurveRefineSaturation = 100,
    }
end

-- Accept only the exact three lab geometries. Lightroom supplies local IDs
-- and reference points on first application. All later checks include them.
local function complete(expected, group, custom)
    if not group or not group.CorrectionID or not group.CorrectionMasks
        or not group.CorrectionReferenceX or not group.CorrectionReferenceY then return false end
    expected.CorrectionID = group.CorrectionID
    expected.CorrectionReferenceX = custom and group.CorrectionReferenceX or 0.5
    expected.CorrectionReferenceY = custom and group.CorrectionReferenceY or expected.CorrectionName == "RP linear" and 0.25 or 0.5
    for i, part in ipairs(expected.CorrectionMasks) do
        local actual = group.CorrectionMasks[i]
        if not actual or not actual.MaskID then return false end
        part.MaskID = actual.MaskID
    end
    return true
end

local function describe(groups, digest)
    local summary, seen = {"MASKS"}, {}
    for i, group in ipairs(groups or {}) do
        local kind = ({["RP radial"]="radial", ["RP linear"]="linear", ["RP combined"]="combined"})[group.CorrectionName]
        local id, value = group.CorrectionSyncID, group.LocalExposure2012
        if not kind or seen[kind] or type(id) ~= "string" or #id ~= 32 or not id:match("^%x+$")
            or seen[id:lower()] or (value ~= -0.25 and value ~= 0.25) then return end
        local expected = shape(kind, id, value)
        if not complete(expected, group) or digest(expected) ~= digest(group) then return end
        seen[id:lower()], seen[kind] = i, i
        summary[#summary+1] = kind .. " " .. id:lower() .. " " .. tostring(value)
    end
    return table.concat(summary, " "), seen
end

local function patch(settings, op, tail, digest)
    local key, level = tail:match("^ ([a-z0-9]+) (%-?25)$")
    if not key then return end
    local groups = settings.MaskGroupBasedCorrections or {}
    local _, seen = describe(groups, digest)
    if not seen then return end
    local value, added = tonumber(level)/100
    if key == "radial" or key == "linear" or key == "combined" then
        if seen[key] or seen[op] then return end
        added = #groups + 1
        groups[added] = shape(key, op:upper(), value)
    else
        if #key ~= 32 or not seen[key] then return end
        groups[seen[key]].LocalExposure2012 = value
    end
    return {MaskGroupBasedCorrections=groups}, added
end

-- Never infer ownership from a display name. Only masks created on this
-- working copy during this grant have an editable ID.
local function gradient(settings, op, tail, managed, digest)
    local key, level, coords = tail:match("^ ([a-z0-9]+) (%-?%d+)(.*)$")
    local ev = tonumber(level)
    if not ev or ev == 0 or math.abs(ev) > 200 then return end
    local groups = settings.MaskGroupBasedCorrections or {}
    local positions = {}
    for i, group in ipairs(groups) do
        local id = string.lower(group.CorrectionSyncID or "")
        if id == op or positions[id] then return end
        positions[id] = i
    end
    if managed[key] then
        local group = groups[positions[key]]
        if coords ~= "" or not group or digest(group) ~= managed[key].hash then return end
        group.LocalExposure2012 = ev / 100
        return {MaskGroupBasedCorrections=groups}, nil, key, managed[key].kind
    end
    if key ~= "linear" and key ~= "radial" and key ~= "combined" then return end
    local count = 0
    for _ in pairs(managed) do count = count + 1 end
    if count >= 24 then return end
    local geometry,feather,angle=coords:match("^(.*) f (%d+) (%-?%d+)$")
    if geometry then
        feather,angle=tonumber(feather),tonumber(angle)
        if key~="radial" or feather>100 or math.abs(angle)>90 then return end
        coords=geometry
    end
    local p = {}
    for token in coords:gmatch("%S+") do
        if not token:match("^%d+$") or tonumber(token) > 100 then return end
        p[#p+1] = tonumber(token)/100
    end
    local n = #p
    if n ~= (key == "combined" and 8 or 4) then return end
    if key ~= "linear" and (p[1] >= p[3] or p[2] >= p[4]) then return end
    if key ~= "radial" and p[n-3] == p[n-1] and p[n-2] == p[n] then return end
    groups[#groups+1] = shape(key, op:upper(), ev/100, p)
    if geometry then
        local tool=groups[#groups].CorrectionMasks[1]
        tool.Feather,tool.Angle=feather,angle
    end
    return {MaskGroupBasedCorrections=groups}, #groups, op, key
end

return {describe=describe, patch=patch, complete=complete, gradient=gradient}
