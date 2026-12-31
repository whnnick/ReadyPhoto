-- Manual Library menu probe. Install only in the disposable test plug-in.
local App = import "LrApplication"
local Path = import "LrPathUtils"
local Files = import "LrFileUtils"
local Tasks = import "LrTasks"
local Export = import "LrExportSession"
local root = Path.child(Path.getStandardFilePath("home"), ".readyphoto-m0")
local lab = Path.child(root, "test")
local expected = Path.child(lab, "ReadyPhoto-M0.lrcat")
local chart = Path.child(Path.child(lab, "range"), "hdr.jpg")

Tasks.startAsyncTask(function()
    local catalog = App.activeCatalog()
    local function guard(photo)
        assert(catalog:getPath() == expected and App.activeCatalog():getPath() == expected)
        assert(#catalog:getTargetPhotos() == 1 and catalog:getTargetPhoto().localIdentifier == photo.localIdentifier)
        assert(photo:getRawMetadata("path") == chart and photo:checkPhotoAvailability())
    end
    assert(catalog:getPath() == expected)
    local master = assert(catalog:getTargetPhoto())
    guard(master)
    assert(not master:getRawMetadata("isVirtualCopy"))
    local prior = {}
    for _, p in ipairs(catalog:getAllPhotos()) do prior[p.localIdentifier] = true end
    local out = Path.child(root, "range-check")
    if Files.exists(out) then return end
    assert(Files.createAllDirectories(out))
    local function log(text)
        local f = assert(io.open(Path.child(out, "result.txt"), "a"))
        f:write(text .. "\n")
        f:close()
    end
    local ok, err = Tasks.pcall(function()
        local function mode(name)
            local p = assert(catalog:findPhotoByPath(Path.child(Path.child(lab, "range"), name .. ".jpg")))
            log(name .. " initial mode " .. tostring(p:getDevelopSettings().HDREditMode))
        end
        mode("hdr")
        mode("sdr")
        guard(master)
        local made = catalog:createVirtualCopies("ReadyPhoto HDR lab")
        assert(#made == 1)
        local copy = made[1]
        local function check()
            guard(copy)
            assert(not prior[copy.localIdentifier] and copy:getRawMetadata("isVirtualCopy"))
            assert(copy:getRawMetadata("masterPhoto").localIdentifier == master.localIdentifier)
        end
        local function develop(ev)
            check()
            assert(catalog:withWriteAccessDo("ReadyPhoto HDR", function()
                check()
                copy:applyDevelopSettings({HDREditMode=1, Exposure2012=ev}, "ReadyPhoto HDR")
            end, {timeout=2}) == "executed")
            Tasks.sleep(1)
            check()
            local s = copy:getDevelopSettings()
            log("mode " .. tostring(s.HDREditMode) .. " exposure " .. tostring(s.Exposure2012))
            assert(s.HDREditMode == 1 and s.Exposure2012 == ev)
        end
        local function render(name, hdr, small)
            check()
            local folder = Path.child(out, name)
            assert(not Files.exists(folder) and Files.createAllDirectories(folder))
            local session = Export {
                photosToExport = {copy},
                exportSettings = {
                    LR_export_destinationType="specificFolder", LR_export_destinationPathPrefix=folder,
                    LR_export_useSubfolder=false, LR_collisionHandling="skip", LR_renamingTokensOn=false,
                    LR_format="JPEG", LR_jpeg_quality=1, LR_export_colorSpace="sRGB", LR_enableHDRDisplay=hdr,
                    LR_size_doConstrain=small, LR_size_resizeType="longEdge", LR_size_units="pixels",
                    LR_size_maxWidth=600, LR_size_maxHeight=600, LR_size_doNotEnlarge=true,
                    LR_useWatermark=false, LR_outputSharpeningOn=false, LR_reimportExportedPhoto=false,
                    LR_export_postProcessing="doNothing", LR_export_metadata_exportOption="copyrightOnly",
                },
            }
            for _, rendition in session:renditions {stopIfCanceled=true} do
                local success, path = rendition:waitForRender()
                assert(success and Path.parent(path) == folder)
                check()
                log(name .. " rendered")
                return
            end
            error("missing rendition")
        end
        develop(0)
        render("before", true, true)
        render("full", true, false)
        render("fallback", false, false)
        develop(-1)
        render("after", true, true)
        render("preview", false, true)
        log("done")
    end)
    if not ok then log("failed " .. tostring(err)) end
end)
