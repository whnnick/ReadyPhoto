local App = import "LrApplication"
local Path = import "LrPathUtils"
local Files = import "LrFileUtils"
local Dialogs = import "LrDialogs"
local Tasks = import "LrTasks"
local Digest = import "LrDigest"

local function read(path, limit)
    local f = io.open(path, "rb")
    if not f then return end
    local data = f:read(limit + 1)
    f:close()
    if data and #data <= limit then return data end
end

-- A proposal alone cannot grant access. Check explicit consent or the pinned local project.
return function(root, build, now, allowed, automatic)
    local request = Path.child(root, automatic and "trusted-request" or "project-request")
    local raw = read(request, automatic and 34000 or 18000) or ""
    local version, deadline, list = raw:match("^([^\n]+)\n(%d+)\n(.+)$")
    local changed = "Project request expired or changed. Check the catalog before trying again."
    local trustId
    if automatic then
        if not version then return nil, changed end
        version, trustId = version:match("^([^@]+)@([a-f0-9]+)$")
        if not trustId or #trustId ~= 64 then return nil, changed end
    end
    if version ~= build then return nil, changed end
    local entries, names, folder, seen = {}, {}, nil, {}
    for path, hash in (list .. "\n"):gmatch("(/[^%c]+)\n([a-f0-9]+)\n") do
        local parent = path:match("^(.+)/[^/]+$")
        local types={jpg=true,jpeg=true,heic=automatic,heif=automatic,nef=automatic,dng=automatic,
            arw=automatic,cr2=automatic,cr3=automatic,orf=automatic,raf=automatic,rw2=automatic}
        if #entries >= (automatic and 16 or 8) or #hash ~= 64 or not types[path:lower():match("%.(%w+)$")] or not parent
            or (folder and folder ~= parent) or seen[path] then return nil, changed end
        folder, seen[path] = parent, true
        entries[#entries+1] = {path=path,hash=hash}
        names[#names+1] = path
    end
    local lines = {}
    for _, item in ipairs(entries) do
        lines[#lines+1] = item.path .. "\n" .. item.hash
    end
    if #entries == 0 or table.concat(lines, "\n") ~= list then return nil, changed end
    local path, hash = entries[1].path, entries[1].hash
    local catalog = App.activeCatalog()
    local expected = catalog:getPath()
    local continuing
    local function trusted()
        if not automatic then return true end
        local data = read(Path.child(root, "trusted-project"), 8192)
        return data and string.lower(Digest.SHA256.digest(data)) == trustId
    end
    local function valid()
        if not trusted() then return false end
        if continuing then return continuing() and App.activeCatalog():getPath() == expected end
        local left = tonumber(deadline) - now()
        return left > 0 and left <= 300000 and allowed() and App.activeCatalog():getPath() == expected
            and read(request, automatic and 34000 or 18000) == raw
    end
    local function matches()
        if not valid() then return false end
        local bytes = read(path, 67108864)
        return bytes and string.lower(Digest.SHA256.digest(bytes)) == hash and valid()
    end
    if not valid() then return nil, changed end
    local decision = automatic and "ok" or Dialogs.confirm(#entries == 1 and "ReadyPhoto: allow this project JPEG?" or "ReadyPhoto: allow " .. #entries .. " project JPEGs?",
        "Catalog: " .. expected .. "\nFile: " .. table.concat(names, "\n") ..
        "\nImport missing files in place as selected. Allow copy edits, gradients, previews and exports beside each file. 30 min idle.",
        "Allow", "Cancel")
    if decision ~= "ok" then
        if valid() then Files.delete(request) end
        return nil, "Project request cancelled."
    end
    local function selectEntry(index)
        path, hash = entries[index].path, entries[index].hash
        if automatic then
            -- Fixed local verifier. Quote every argument, including the package location.
            local function quote(value)
                return "'" .. value:gsub("'", "'\\''") .. "'"
            end
            local exe = Path.child(Path.parent(_PLUGIN.path), "readyphoto")
            local cmd = table.concat({quote(exe), "--verify-project", quote(folder), quote(expected),
                quote(path), quote(hash), quote(trustId)}, " ")
            if not valid() or Tasks.execute(cmd) ~= 0 then return nil, changed end
        end
        if not matches() then return nil, changed end
        local photo = catalog:findPhotoByPath(path)
        if not photo then
            local result = catalog:withWriteAccessDo("ReadyPhoto: import project photo", function()
                if not catalog:findPhotoByPath(path) and matches() then catalog:addPhoto(path) end
            end, {timeout=2})
            if result ~= "executed" or not valid() then return nil, changed end
            photo = catalog:findPhotoByPath(path)
        end
        if not photo or photo:getRawMetadata("path") ~= path or photo:getRawMetadata("isVirtualCopy") ~= false
            or not photo:checkPhotoAvailability() or not matches() then return nil, changed end
        catalog:setActiveSources(catalog.kAllPhotos)
        for i = 1, 10 do
            if not valid() then return nil, changed end
            catalog:setSelectedPhotos(photo, {})
            Tasks.sleep(0.1)
            local active = catalog:getTargetPhoto()
            if active and active.localIdentifier == photo.localIdentifier and #catalog:getTargetPhotos() == 1
                and matches() then
                if index == 1 then
                    Files.delete(request)
                    if Files.exists(request) then return nil, changed end
                end
                local result = {trustId=trustId, path=path, hash=hash, id=photo.localIdentifier, catalog=expected, index=index, total=#entries}
                if index < #entries then
                    result.advance = function(guard)
                        continuing = guard
                        return selectEntry(index+1)
                    end
                end
                return result
            end
        end
        return nil, "Could not select the project master. Check Library filters and the catalog before retrying."
    end
    return selectEntry(1)
end
