local App = import "LrApplication"
local Path = import "LrPathUtils"
local Tasks = import "LrTasks"
local Socket = import "LrSocket"
local Date = import "LrDate"
local Context = import "LrFunctionContext"
local protocol = require "Protocol"
local lab = Path.child(Path.getStandardFilePath("home"), ".readyphoto-m0")
local labCatalog = Path.child(Path.child(lab, "test"), "ReadyPhoto-M0.lrcat")
local function now()
    return (Date.currentTime() + 978307200) * 1000
end
local function read(root)
    local f = io.open(Path.child(root, "request"), "rb")
    if not f then return "" end
    local data = f:read(256)
    f:close()
    return data or ""
end
local function version()
    local v = App.versionTable()
    return string.format("%d.%d.%d", v.major, v.minor, v.revision or 0)
end

local fixtures = {}
for _, name in ipairs({ "a", "b" }) do
    local folder = Path.child(Path.child(lab, "test"), name)
    fixtures[Path.child(folder, "sample.jpg")] = name
end

local function run(root, sources, context, probe, editor, writes, previews, exporting, masks, ai, activity, advance)
    local rx, tx, ready, failed
    -- Read frames have 97 bytes. Commands add a marker and a padded 176-byte command.
    -- The final LF may be stripped or delivered in a separate callback.
    local frame, size = "", 97
    local function fail() failed = true end
    local incoming = Socket.bind {
        functionContext = context, plugin = _PLUGIN, mode = "receive", port = 0,
        onConnecting = function(_, port) rx = port end,
        onError = fail,
        onClosed = fail,
        onMessage = function(_, message)
            if failed or type(message) ~= "string" then return fail() end
            if #frame == 0 and message:sub(1, 1) == "!" then size = 275 end
            if #frame + #message > size + 1 then return fail() end
            frame = frame .. message
            local lf = frame:find("\n", 1, true)
            if lf and lf ~= size + 1 then fail() end
        end,
    }
    context:addCleanupHandler(function() incoming:close() end)
    local outgoing = Socket.bind {
        functionContext = context, plugin = _PLUGIN, mode = "send", port = 0,
        onConnecting = function(_, port) tx = port end,
        onConnected = function() ready = true end,
        onError = fail,
        onClosed = fail,
    }
    context:addCleanupHandler(function() outgoing:close() end)
    while not (rx and tx) and not failed and probe.valid() do Tasks.sleep(0.02) end
    if failed or not probe.valid() then return end
    local data = probe.publish(rx, tx)
    local f = io.open(Path.child(root, probe.id .. ".ports"), "wb")
    if not f then return end
    f:write(data)
    f:close()
    while not ready and not failed and probe.valid() do Tasks.sleep(0.02) end
    if failed or #frame > 0 or not probe.valid() then return end
    outgoing:send(probe.hello())
    while #frame < size and not failed and probe.valid() do Tasks.sleep(0.02) end
    if failed or #frame < size then return end
    local function status()
        return version() .. (editor and writes and " EDIT" or "") .. (editor and previews and " PREVIEW" or "") .. (editor and exporting and " EXPORT" or "") .. (editor and masks and " MASK" or "") .. (editor and ai and " AI" or "")
    end
    local function selection()
        if activity then activity() end
        local ok, result = Tasks.pcall(function()
            if editor then return editor.read() end
            local inspect = require "Selection"
            return inspect(App.activeCatalog(), sources)
        end)
        if activity and ok and result:match("^SINGLE ") then activity(true) end
        return ok and result or "UNAVAILABLE"
    end
    local function edit(command)
        if activity then activity() end
        local ok, result = Tasks.pcall(function()
            local function valid() return not failed and probe.valid() end
            if command == "next photo" and advance then return advance(valid) end
            if command:sub(1, 8) == "preview " then
                if not previews then return "PREVIEW_DISABLED" end
                local render = require "Preview"
                return render(editor, command, Path.child(root, "preview-" .. probe.id), valid)
            end
            if command:sub(1, 7) == "export " then
                if not exporting then return "EXPORT_DISABLED" end
                local render = require "Preview"
                return render(editor, command, Path.child(root, "export-" .. probe.id), valid, true)
            end
            if not writes and not masks and not ai then return "EDIT_DISABLED" end
            return editor.perform(command, valid, Path.child(root, "settings-" .. probe.id))
        end)
        if activity and ok and (result:match("^CREATED ") or result:match("^APPLIED ")
            or result:match("^PREVIEW ") or result:match("^EXPORT ")) then activity(true) end
        return ok and result or (command:sub(1, 8) == "preview " and "RENDER_FAILED" or "UNKNOWN")
    end
    local reply = probe.answer(frame, status, selection, editor and edit)
    if reply then
        outgoing:send(reply)
        Tasks.sleep(0.1)
    end
end

return function(writes, previews, exporting, masks, ai, mode, automatic)
    local root, expected, sources = lab, labCatalog, fixtures
    local grant
    if mode then
        root = Path.child(Path.getStandardFilePath("home"), ".readyphoto")
        expected = App.activeCatalog():getPath()
    end
    -- Develop sliders can lead the catalog readback. Retire the whole write
    -- session on a module change, including any in-flight authorization.
    local view = (mode or writes or previews or exporting) and import "LrApplicationView"
    local stopped, developing = false, false
    local function allowed()
        if not stopped then
            stopped = (grant and not grant.valid()) or App.activeCatalog():getPath() ~= expected
                or (view and view.getCurrentModuleName() ~= "library"
                    and not (developing and view.getCurrentModuleName() == "develop"))
        end
        return not stopped
    end
    if _G.readyPhotoLabRunning or not allowed() then return end
    _G.readyPhotoLabRunning = true
    _G.readyPhotoStop = function()
        stopped = true
        if grant then grant.close() end
    end
    Tasks.startAsyncTask(function()
        Tasks.pcall(function()
            local idle = 30 * 60 * 1000
            local stop, last, editor = now() + (mode and idle or 600000)
            local busy = false
            local function activity(success)
                -- Called only after authentication. Status polling cannot keep a grant alive.
                if not success then busy = true; return end
                local deadline = now() + idle
                if allowed() and grant.renew(deadline) then stop = deadline end
            end
            local advance
            if mode then
                local open = require "Session"
                local dialogs = import "LrDialogs"
                if automatic then dialogs = { message = function() end } end
                local reason, project
                local build = "1.3.0"
                if mode == "project" then
                    if version() ~= "16.0.0" then dialogs.message("ReadyPhoto", "Unsupported Lightroom version."); return end
                    local confirm = require "Project"
                    local ok
                    ok, project, reason = Tasks.pcall(confirm, root, build, now, allowed, automatic)
                    if not ok then dialogs.message("ReadyPhoto", "Check the catalog. Project import outcome unknown."); return end
                    if not project or not allowed() then dialogs.message("ReadyPhoto", reason or "Session changed."); return end
                    stop = now() + idle
                end
                grant, reason = open(root, mode, stop, version(), build, project)
                if not grant then dialogs.message("ReadyPhoto", reason); return end
                expected, sources = grant.expected, grant.sources
                if project and project.advance then
                    advance = function(valid)
                        if not project.advance or not valid() then return "UNKNOWN" end
                        local ok, nextPhoto = Tasks.pcall(project.advance, valid)
                        if not ok or not nextPhoto or not valid() then
                            stopped = true
                            return "UNKNOWN"
                        end
                        local deadline = now() + idle
                        local nextGrant = open(root, mode, deadline, version(), build, nextPhoto)
                        if not nextGrant then stopped = true; return "UNKNOWN" end
                        project, grant, stop = nextPhoto, nextGrant, deadline
                        sources, editor = grant.sources, nil
                        return "ADVANCED"
                    end
                end
            end
            while now() < stop and allowed() do
                if automatic and import("LrFileUtils").exists(Path.child(root, "trusted-request")) then break end
                local request = read(root)
                local raw = request
                if grant then
                    if request:sub(-65) == " " .. grant.scope then raw = request:sub(1, -66)
                    else raw = "" end
                end
                local probe = protocol(raw, now, function()
                    return (busy or now() < stop) and allowed() and read(root) == request
                end, grant and grant.trustId ~= nil)
                if probe and probe.id ~= last then
                    last = probe.id
                    if view and not editor and version() == "16.0.0" then
                        local newEditor = require "Edits"
                        editor = newEditor(App.activeCatalog(), sources, probe.id, masks,
                            (ai or (mode and writes)) and function(active) developing = active end, mode, grant)
                    end
                    Context.callWithContext("ReadyPhoto lab", function(context) run(root, sources, context, probe, editor, writes, previews, exporting, masks, ai, grant and activity, advance) end)
                    busy = false
                end
                Tasks.sleep(0.1)
            end
        end)
        if automatic and not grant then
            Tasks.pcall(function() import("LrFileUtils").delete(Path.child(root, "trusted-request")) end)
        end
        if grant then Tasks.pcall(grant.close) end
        _G.readyPhotoStop = nil
        _G.readyPhotoLabRunning = nil
    end)
end
