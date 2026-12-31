local App = import "LrApplication"
local Digest = import "LrDigest"
local Path = import "LrPathUtils"
local Files = import "LrFileUtils"

-- Only issue a session for a verified selection in Library.
return function(root, mode, stop, host, build, project)
    local catalog = App.activeCatalog()
    local photo = catalog:getTargetPhoto()
    if not photo or #catalog:getTargetPhotos() ~= 1 then return nil, "Select exactly one photo." end
    if not photo:checkPhotoAvailability() then return nil, "The original is offline." end
    local path = photo:getRawMetadata("path")
    local expected = catalog:getPath()
    local format=photo:getRawMetadata("fileFormat")
    local native=project and project.trustId and ({RAW=true,DNG=true,HEIC=true,HEIF=true})[format]
    if (format ~= "JPG" and not native) or path:find("[\r\n]") or expected:find("[\r\n]") then
        return nil, "Select an online JPEG."
    end
    local file = io.open(path, "rb")
    if not file then return nil, "The original is unavailable." end
    local bytes = file:read(67108865)
    file:close()
    if not bytes or #bytes > (native and 67108864 or 33554432) then return nil, "File exceeds size limit." end
    if mode == "project" and (not project or path ~= project.path or expected ~= project.catalog
        or photo.localIdentifier ~= project.id or photo:getRawMetadata("isVirtualCopy") ~= false
        or string.lower(Digest.SHA256.digest(bytes)) ~= project.hash) then
        return nil, "Project photo changed."
    end
    if project and project.total and project.total > 1 then
        mode = "batch-" .. project.index .. "-" .. project.total
    end
    if project and project.trustId then mode = mode .. "@" .. project.trustId end
    local text = table.concat({build, host, mode, string.format("%.0f", stop), expected, path,
        string.lower(Digest.SHA256.digest(bytes))}, "\n")
    local original = text
    local manifest = Path.child(root, "session")
    if Files.exists(root) ~= "directory" then return nil, "Start the ReadyPhoto MCP server first." end
    if Files.exists(manifest) then Files.delete(manifest) end
    if Files.exists(manifest) then return nil, "Cannot replace previous session." end
    local out = io.open(manifest, "wb")
    if not out then return nil, "Cannot start session." end
    out:write(text)
    out:close()
    local function valid()
        local f = io.open(manifest, "rb")
        if not f then return false end
        local raw = f:read(8193)
        f:close()
        return raw == text
    end
    -- Keep the original grant identity fixed when advancing the idle deadline.
    local function renew(deadline)
        if not valid() then return false end
        local nextText = original .. "\n" .. string.format("%.0f", deadline)
        local f = io.open(manifest, "wb")
        if not f then return false end
        f:write(nextText)
        f:close()
        text = nextText
        return valid()
    end
    local function record(key)
        local identity = table.concat({expected, path, original:sub(-64), key}, "\n")
        return Path.child(root, "work-" .. string.lower(Digest.SHA256.digest(identity)))
    end
    local function load(key)
        local f = io.open(record(key), "rb")
        if not f then return end
        local value = f:read(96)
        f:close()
        return value
    end
    local function save(key, value)
        if not valid() then return false end
        local name = record(key)
        if Files.exists(name) then Files.delete(name) end
        if Files.exists(name) then return false end
        local f = io.open(name, "wb")
        if not f then return false end
        f:write(value)
        f:close()
        return load(key) == value
    end
    return {trustId=project and project.trustId, expected=expected, sources={[path]="a"}, valid=valid, scope=string.lower(Digest.SHA256.digest(original)),
        renew=renew, selected=photo:getRawMetadata("uuid"), load=load, save=save,
        close=function() if valid() then Files.delete(manifest) end end}
end
