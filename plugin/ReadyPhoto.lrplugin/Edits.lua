local Digest = import "LrDigest"
local inspect = require "Selection"

-- Bind a revision to the actual SDK table, including nested curves and crop.
-- Only its digest leaves the plug-in. Unknown value types must fail closed.
local function encode(value)
    local kind = type(value)
    if kind == "number" then return string.format("%.17g", value) end
    if kind == "boolean" then return tostring(value) end
    if kind == "string" then return string.format("%q", value) end
    assert(kind == "table")
    local parts = {}
    for key, item in pairs(value) do
        parts[#parts + 1] = encode(key) .. "=" .. encode(item)
    end
    table.sort(parts)
    return "{" .. table.concat(parts, ",") .. "}"
end

local function digest(settings)
    return string.lower(Digest.SHA256.digest(encode(settings)))
end

local function clone(value)
    if type(value) ~= "table" then return value end
    local copy = {}
    for k,v in pairs(value) do copy[k] = clone(v) end
    return copy
end

local function patch(fields, tail)
    local result, count = {}, 0
    for token in tail:gmatch("%S+") do
        count = count + 1
        if count > #fields then return end
        if token ~= "x" then
            if not token:match("^%-?%d+$") then return end
            local n = tonumber(token)
            if math.abs(n) > (count == 1 and 500 or 100) then return end
            result[fields[count]] = count == 1 and n / 100 or n
        end
    end
    if count == #fields and next(result) then return result end
end

local function selected(catalog, s)
    local active = catalog:getTargetPhoto()
    if not active or active.localIdentifier ~= s.photo.localIdentifier then return false end
    local list = catalog:getTargetPhotos()
    return #list == 1 and list[1].localIdentifier == active.localIdentifier
end

local function eligible(s, masks, workspace)
    local format=s.photo:getRawMetadata("fileFormat")
    return s.source == "a" and (format=="JPG" or (workspace and ({RAW=true,DNG=true,HEIC=true,HEIF=true})[format]))
        and (s.settings.HDREditMode == 0 or (workspace and s.settings.HDREditMode == 1)) and s.settings.ProcessVersion == "15.4"
        and (not s.settings.MaskGroupBasedCorrections or workspace or (masks and masks.describe(s.settings.MaskGroupBasedCorrections, digest)))
        and s.photo:checkPhotoAvailability() and s.photo:isAvailableForEditing()
end

return function(catalog, sources, session, maskMode, transition, workspace, grant)
    local ai = transition and not workspace and require "AI"
    local masks = ai or (maskMode and require "Masks")
    local owned, seen = {}, {}
    local function selection()
        local text, s = inspect(catalog, sources)
        if not s then return text end
        s.uuid = s.photo:getRawMetadata("uuid")
        if type(s.uuid) ~= "string" or s.uuid == "" then return "UNAVAILABLE" end
        s.id = tostring(s.photo.localIdentifier)
        s.fingerprint = digest(s.settings)
        s.revision = digest({session, s.uuid, s.id, s.master.localIdentifier, s.source, s.fingerprint})
        return text .. " " .. s.revision, s
    end

    -- The marker contains only the immediate source ID and a digest. A copy name
    -- or a reused local ID is never enough to reclaim ownership in a new grant.
    local function receipt(s, record)
        local source = record.source
        return source.id .. " " .. digest({s.id, s.uuid, s.fingerprint, source.id, source.uuid,
            source.fingerprint, s.master.localIdentifier, s.master:getRawMetadata("uuid"), record.masterHash})
    end
    local function remember(s, record)
        if grant and not grant.save(s.uuid, receipt(s, record)) then return false end
        owned[s.uuid] = record
        return true
    end
    if grant and workspace == "edit" then
        local _, s = selection()
        if s and s.uuid == grant.selected and s.photo.localIdentifier ~= s.master.localIdentifier then
            local saved = grant.load(s.uuid)
            local id = saved and saved:match("^(%d+) ")
            if id and id ~= s.id then
                local source = s.master
                if tostring(source.localIdentifier) ~= id then
                    for _, candidate in ipairs(s.master:getRawMetadata("virtualCopies")) do
                        if tostring(candidate.localIdentifier) == id then source = candidate; break end
                    end
                end
                if tostring(source.localIdentifier) == id and source:getRawMetadata("path") == s.path then
                    local record = {id=s.id, masterHash=digest(s.master:getDevelopSettings()),
                        source={photo=source, master=s.master, id=id, uuid=source:getRawMetadata("uuid"),
                            fingerprint=digest(source:getDevelopSettings())}}
                    if receipt(s, record) == saved then owned[s.uuid] = record end
                end
            end
        end
    end

    local function supported(s)
        if not workspace then return end
        local d = s.settings
        if d.HDREditMode ~= 0 and not (grant and grant.trustId and d.HDREditMode == 1) then return "UNSUPPORTED_HDR" end
        if d.ProcessVersion ~= "15.4" then return "UNSUPPORTED_PROCESS" end
        if not (grant and grant.trustId and owned[s.uuid]) and ((d.CropLeft or 0) ~= 0 or (d.CropTop or 0) ~= 0 or (d.CropBottom or 1) ~= 1
            or (d.CropRight or 1) ~= 1 or (d.CropAngle or 0) ~= 0) then return "UNSUPPORTED_CROP" end
        if not s.photo:checkPhotoAvailability() then return "SOURCE_OFFLINE" end
        if not s.photo:isAvailableForEditing() then return "NEEDS_INTERACTION" end
    end
    local function versionKey(photo,s)
        return digest({s.revision,photo.localIdentifier,photo:getRawMetadata("uuid"),photo:getDevelopSettings()}):sub(1,32)
    end
    local function perform(command, valid, presetFile)
        local kind, op, id, revision, tail = command:match("^(%a+) (%x+) (%d+) (%x+)(.*)$")
        if not op or #op ~= 32 or #revision ~= 64 or not (kind == "copy" or (not masks and kind == "apply") or (maskMode and kind == "mask") or (workspace and workspace ~= "read" and (kind == "gradient" or kind == "creative")) or (transition and kind == "ai")) then
            return "INVALID_SETTINGS"
        end
        if seen[op] then return "OPERATION_CONFLICT" end
        seen[op] = true

        local function target()
            local text, s = selection()
            if not s then return nil, text end
            if s.id ~= id then return nil, "TARGET_CHANGED" end
            if s.revision ~= revision then return nil, "STALE_REVISION" end
            local problem = supported(s)
            if problem then return nil, problem end
            if not eligible(s, masks, workspace) then return nil, "UNAVAILABLE" end
            return s
        end
        local s, reason = target()
        if not s then return reason end
        if kind == "copy" then
            if tail ~= "" then
                local requested,key=tail:match("^ (%d+) (%x+)$")
                if not requested or not grant or not grant.trustId or s.photo.localIdentifier~=s.master.localIdentifier then return "INVALID_SETTINGS" end
                local candidate
                for _,v in ipairs(s.master:getRawMetadata("virtualCopies")) do
                    if tostring(v.localIdentifier)==requested then candidate=v; break end
                end
                if not candidate or candidate:getRawMetadata("path")~=s.path or versionKey(candidate,s)~=key
                    or not selected(catalog,s) or not valid() then return "STALE_REVISION" end
                catalog:setSelectedPhotos(candidate,{})
                import("LrTasks").sleep(0.15)
                local _,chosen=selection()
                if not chosen or chosen.id~=requested or chosen.master.localIdentifier~=s.master.localIdentifier
                    or chosen.path~=s.path or versionKey(chosen.photo,s)~=key then return "TARGET_CHANGED" end
                s,id,revision=chosen,chosen.id,chosen.revision
            end
            local previous = {}
            for _, photo in ipairs(s.master:getRawMetadata("virtualCopies")) do
                previous[photo.localIdentifier] = true
            end
            local masterHash = digest(s.master:getDevelopSettings())
            -- This SDK method acts on the selection and selects its result.
            local current, errorCode = target()
            if not current then return errorCode end
            if not selected(catalog, s) then return "TARGET_CHANGED" end
            if not valid() then return "EXPIRED" end
            local made = catalog:createVirtualCopies("ReadyPhoto " .. op)
            local text, copy = selection()
            if not made or #made ~= 1 or not copy or copy.photo.localIdentifier ~= made[1].localIdentifier
                or copy.photo.localIdentifier == copy.master.localIdentifier or previous[copy.photo.localIdentifier]
                or copy.uuid == s.uuid or copy.master.localIdentifier ~= s.master.localIdentifier
                or copy.path ~= s.path or copy.fingerprint ~= s.fingerprint
                or digest(s.photo:getDevelopSettings()) ~= s.fingerprint
                or digest(s.master:getDevelopSettings()) ~= masterHash then return "VERIFY_FAILED" end
            if not valid() then return "UNKNOWN" end
            if not remember(copy, {id=copy.id, source=s, masterHash=masterHash}) then return "VERIFY_FAILED" end
            return "CREATED " .. id .. " " .. text
        end

        local record = owned[s.uuid]
        if not record or record.id ~= id or s.photo.localIdentifier == s.master.localIdentifier
            or record.source.master.localIdentifier ~= s.master.localIdentifier then
            return "READ_ONLY_TARGET"
        end
        local function originalsMatch()
            return digest(record.source.photo:getDevelopSettings()) == record.source.fingerprint
                and digest(record.source.master:getDevelopSettings()) == record.masterHash
        end
        if kind == "ai" then
            local function guard()
                return valid() and selected(catalog, s) and originalsMatch()
            end
            if not guard() then return "STALE_REVISION" end
            local native=tail:match("^ control ")
            if native and not (workspace=="project" and grant and grant.trustId) then return "EDIT_DISABLED" end
            owned[s.uuid] = nil
            local performAction=native and require("Native") or require("AI").perform
            local status = performAction(s, tail, guard, transition, digest, workspace)
            if status then
                if native and status=="UNAVAILABLE" and guard() and digest(s.photo:getDevelopSettings())==s.fingerprint then
                    owned[s.uuid]=record
                end
                return status
            end
            local text, after = selection()
            if not after or after.uuid ~= s.uuid or after.id ~= id or after.path ~= s.path
                or not guard() or not eligible(after, ai, workspace) or after.fingerprint ~= digest(s.settings) then
                return "VERIFY_FAILED"
            end
            if not remember(after,record) then return "VERIFY_FAILED" end
            return "APPLIED " .. record.source.id .. " " .. text
        end
        local before = {}
        if workspace then
            for _, key in ipairs(s.fields) do before[#before+1] = tostring(s.settings[key]):gsub(",", ".") end
        end
        local changes, added, maskId, maskKind
        local custom = kind == "gradient" and require "Masks"
        local creative = kind == "creative" and require "Creative"
        if creative then
            local key=tail:match("^ collection ([a-z0-9-]+)$")
            if key then
                local ok=creative.collect(catalog,s.photo,key,function()
                    return valid() and selected(catalog,s) and originalsMatch() and digest(s.photo:getDevelopSettings())==s.fingerprint
                end)
                if not ok then return "VERIFY_FAILED" end
                local text,verified=selection()
                if not verified or verified.revision~=revision then return "VERIFY_FAILED" end
                return "APPLIED " .. record.source.id .. " " .. text
            end
            if tail==" hdr" and not (grant and grant.trustId) then return "UNSUPPORTED_HDR" end
            local hash=tail:match("^ xmp (%x+)$")
            if hash and grant and grant.trustId then
                changes=creative.preset(presetFile,hash,s.settings)
            else
                changes=creative.patch(s.settings,tail)
            end
        elseif custom then
            record.gradients = record.gradients or {}
            changes, added, maskId, maskKind = custom.gradient(s.settings, op, tail, record.gradients, digest)
        elseif masks then changes, added = masks.patch(s.settings, op, tail, digest)
        else changes = patch(s.fields, tail) end
        if not changes then return "INVALID_SETTINGS" end
        local failure, attempted
        local result = catalog:withWriteAccessDo("ReadyPhoto lab", function()
            local current
            current, failure = target()
            if not current then return end
            if current.uuid ~= s.uuid or not originalsMatch() then failure = "STALE_REVISION"; return end
            if not selected(catalog, s) then failure = "TARGET_CHANGED"; return end
            if not valid() then failure = "EXPIRED"; return end
            -- Quarantine on any exception, lost confirmation or unexpected difference.
            owned[s.uuid] = nil
            attempted = true
            current.photo:applyDevelopSettings(clone(changes), "ReadyPhoto lab")
        end, {timeout=1})
        if failure then return failure end
        if not attempted then return "UNAVAILABLE" end
        if result ~= "executed" then return "UNKNOWN" end

        -- Lightroom queues ordinary settings until after the write gate closes.
        local text, after = selection()
        for key, value in pairs(changes) do s.settings[key] = value end
        if masks or custom then
            -- The first read can echo submitted settings before Lightroom assigns IDs.
            local tasks = import "LrTasks"
            for i = 1, 120 do
                if not after or after.uuid ~= s.uuid or after.id ~= id then return "VERIFY_FAILED" end
                if not valid() then return "UNKNOWN" end
                tasks.sleep(0.05)
                text, after = selection()
                if not added then break end
                local actual = after and after.settings.MaskGroupBasedCorrections
                if actual and (custom or masks).complete(changes.MaskGroupBasedCorrections[added], actual[added], custom)
                    and after.fingerprint == digest(s.settings) then break end
                if i == 120 then return "VERIFY_FAILED" end
            end
        end
        if not after or after.uuid ~= s.uuid or after.id ~= id or after.path ~= s.path
            or after.fingerprint ~= digest(s.settings) or not originalsMatch() then return "VERIFY_FAILED" end
        if not valid() then return "UNKNOWN" end
        if custom then
            for _, group in ipairs(after.settings.MaskGroupBasedCorrections) do
                if string.lower(group.CorrectionSyncID or "") == maskId then
                    record.gradients[maskId] = {kind=maskKind, hash=digest(group)}
                end
            end
            if not record.gradients[maskId] then return "VERIFY_FAILED" end
        end
        if not remember(after, record) then return "VERIFY_FAILED" end
        return "APPLIED " .. record.source.id .. " " .. text ..
            (workspace and not custom and not creative and (" BEFORE " .. table.concat(before, " ")) or "")
    end
    local settled
    local function read()
        local text, s = selection()
        if workspace and grant and grant.trustId and s and settled~=s.uuid then
            local format=s.photo:getRawMetadata("fileFormat")
            if format=="RAW" or format=="DNG" then
                local tasks=import "LrTasks"
                for attempt=1,4 do
                    local prior=s
                    tasks.sleep(0.45)
                    text,s=selection()
                    if not s or s.uuid~=prior.uuid or not grant.valid() then return "SELECTION_CHANGED" end
                    if prior.revision==s.revision then break end
                    if attempt==4 then return "UNAVAILABLE" end
                end
            end
            settled=s.uuid
        end
        if workspace and s then
            local groups = s.settings.MaskGroupBasedCorrections or {}
            local role = owned[s.uuid] and "WORK" or "SOURCE"
            local localMasks = {}
            local managed = owned[s.uuid] and owned[s.uuid].gradients or {}
            for _, group in ipairs(groups) do
                local key = string.lower(group.CorrectionSyncID or "")
                if managed[key] and managed[key].hash == digest(group) then
                    localMasks[#localMasks+1] = managed[key].kind .. " " .. key .. " " .. string.format("%.0f", group.LocalExposure2012*100)
                end
            end
            local versions={}
            if grant and grant.trustId and s.photo.localIdentifier==s.master.localIdentifier then
                local copies=s.master:getRawMetadata("virtualCopies")
                for i=#copies,math.max(1,#copies-15),-1 do
                    local v=copies[i]
                    versions[#versions+1]=tostring(v.localIdentifier).." "..versionKey(v,s)
                end
            end
            return text .. " DETAIL " .. role .. " " .. tostring(#groups) .. " " .. (supported(s) or "OK")
                .. (#localMasks > 0 and " LOCAL " .. table.concat(localMasks," ") or "")
                .. " " .. require("Creative").describe(s.settings)
                .. (#versions>0 and " VERSIONS "..table.concat(versions," ") or "")
        end
        if not masks or not s then return text end
        local summary = masks.describe(s.settings.MaskGroupBasedCorrections, digest)
        if not summary then return "UNAVAILABLE" end
        return text .. " " .. summary
    end
    local function geometry(s)
        local settings={}
        for k,v in pairs(s.settings) do
            if k=="orientation" or k:match("^Crop") or k:match("^Perspective") or k:match("^Upright")
                or k:match("^LensProfile") or k:match("^Distortion") or k=="LensManualDistortionAmount" then settings[k]=v end
        end
        return digest(settings)
    end
    return {geometry=geometry,supported=supported, selection=selection, read=read, perform=perform, eligible=function(s) return eligible(s, masks, workspace) end,
        deliverable=function(s)
            local record = owned[s.uuid]
            return not workspace or (record and record.id == s.id and
                digest(record.source.photo:getDevelopSettings()) == record.source.fingerprint and
                digest(s.master:getDevelopSettings()) == record.masterHash)
        end}
end
