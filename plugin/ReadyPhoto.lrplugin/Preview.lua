local Export = import "LrExportSession"
local Digest = import "LrDigest"
local Path = import "LrPathUtils"
local Files = import "LrFileUtils"

return function(editor, command, folder, valid, full)
    local hdr=full and command:sub(-4)==" hdr"
    if hdr then command=command:sub(1,-5) end
    local id, revision = command:match("^preview (%d+) (%x+)$")
    if full then
        local op
        op, id, revision = command:match("^export (%x+) (%d+) (%x+)$")
        if not op or #op ~= 32 then return "UNAVAILABLE" end
    end
    local function current()
        local text, s = editor.selection()
        if not s then return nil, text end
        if s.id ~= id then return nil, "TARGET_CHANGED" end
        if s.revision ~= revision then return nil, "STALE_REVISION" end
        if hdr and s.settings.HDREditMode~=1 then return nil, "UNSUPPORTED_HDR" end
        if full and s.photo.localIdentifier == s.master.localIdentifier then return nil, "UNAVAILABLE" end
        if full and editor.deliverable and not editor.deliverable(s) then return nil, "READ_ONLY_TARGET" end
        if editor.supported then
            local problem = editor.supported(s)
            if problem then return nil, problem end
        end
        if not editor.eligible(s) or not valid() then return nil, "UNAVAILABLE" end
        local d=s.settings or {}
        local cropped=full and ((d.CropLeft or 0)~=0 or (d.CropTop or 0)~=0 or (d.CropRight or 1)~=1
            or (d.CropBottom or 1)~=1 or (d.CropAngle or 0)~=0)
        return s.photo,nil,editor.geometry and editor.geometry(s),cropped
    end
    local photo, reason = current()
    if not photo then return reason end
    if Files.exists(folder) ~= "directory" then return "RENDER_FAILED" end
    local session = Export {
        photosToExport = {photo},
        exportSettings = {
            LR_export_destinationType = "specificFolder", LR_export_destinationPathPrefix = folder,
            LR_export_useSubfolder = false, LR_collisionHandling = "skip", LR_renamingTokensOn = false,
            LR_format = "JPEG", LR_enableHDRDisplay = hdr or false, LR_jpeg_quality = full and 1 or 0.93, LR_export_colorSpace = "sRGB",
            LR_size_doConstrain = not full, LR_size_resizeType = "longEdge", LR_size_units = "pixels",
            LR_size_maxWidth = 1024, LR_size_maxHeight = 1024, LR_size_doNotEnlarge = true,
            LR_export_metadata_exportOption = full and "all" or "copyrightOnly", LR_removeLocationMetadata = true,
            LR_useWatermark = false, LR_outputSharpeningOn = false,
            LR_reimportExportedPhoto = false, LR_export_postProcessing = "doNothing",
        },
    }
    for _, rendition in session:renditions {stopIfCanceled = true} do
        local ok, path = rendition:waitForRender()
        if not ok or Path.parent(path) ~= folder or not valid() then return "RENDER_FAILED" end
        local file = assert(io.open(path, "rb"))
        local limit = full and 33554432 or 4194304
        local data = file:read(limit + 1)
        file:close()
        if not data or #data > limit then return "RENDER_FAILED" end
        local hash = string.lower(Digest.SHA256.digest(data))
        local after, failure, geometry, cropped = current()
        if not after then return failure end
        if full and cropped then
            local size=after:getRawMetadata("croppedDimensions")
            if not size or not size.width or not size.height then return "VERIFY_FAILED" end
            hash=hash.." CROP "..tostring(size.width).." "..tostring(size.height)
        end
        return (full and "EXPORT " or "PREVIEW ") .. id .. " " .. revision .. " " .. hash .. (not full and geometry and (" " .. geometry) or "")
    end
    return "RENDER_FAILED"
end
