local fields = { "Exposure2012", "Contrast2012", "Highlights2012", "Shadows2012", "Whites2012", "Blacks2012" }

local function single(catalog)
    -- Without an active photo getTargetPhotos returns the entire filmstrip.
    local active = catalog:getTargetPhoto()
    if not active then return nil, "NO_SELECTION" end
    local list = catalog:getTargetPhotos()
    if #list > 1 then return nil, "MULTIPLE " .. #list end
    if not list[1] or list[1].localIdentifier ~= active.localIdentifier then
        return nil, "SELECTION_CHANGED"
    end
    return active
end

return function(catalog, sources)
    local photo, reason = single(catalog)
    if not photo then return reason end
    local path = photo:getRawMetadata("path")
    local source = sources[path]
    if not source then return "OUTSIDE_LAB" end
    local virtual = photo:getRawMetadata("isVirtualCopy")
    if type(virtual) ~= "boolean" then return "UNAVAILABLE" end
    local master = photo
    if virtual then
        master = photo:getRawMetadata("masterPhoto")
        if not master or master:getRawMetadata("path") ~= path or
            master.localIdentifier == photo.localIdentifier then return "UNAVAILABLE" end
    end
    local settings = photo:getDevelopSettings()
    local values = { "SINGLE", source, tostring(photo.localIdentifier), tostring(master.localIdentifier) }
    for _, key in ipairs(fields) do
        local value = settings and settings[key]
        if type(value) ~= "number" then return "UNAVAILABLE" end
        values[#values + 1] = tostring(value):gsub(",", ".")
    end
    local current = single(catalog)
    if not current or current.localIdentifier ~= photo.localIdentifier or
        current:getRawMetadata("path") ~= path then return "SELECTION_CHANGED" end
    return table.concat(values, " "), {
        photo=photo, master=master, settings=settings, source=source, path=path, fields=fields,
    }
end
