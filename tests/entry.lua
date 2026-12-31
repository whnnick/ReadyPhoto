-- Exercise the real menu entry with deterministic host callbacks and no disk access.
return function(startPlugin, request, frames, expectedReplies, abandon, expectedStatus)
    local root = "/lab/.readyphoto-m0"
    local active, handlers, sockets, replies = true, {}, {}, {}
    local current = request
    local context = {}
    function context:addCleanupHandler(fn) table.insert(handlers, 1, fn) end
    local catalog = { getPath = function()
        return active and (root .. "/test/ReadyPhoto-M0.lrcat") or "another.lrcat"
    end }
    local host = {
        LrApplication = {
            activeCatalog = function() return catalog end,
            versionTable = function() return {major=16, minor=0, revision=0} end,
        },
        LrDate = { currentTime = function() return 800000000.0 end },
        LrPathUtils = {
            getStandardFilePath = function(k) assert(k == "home"); return "/lab" end,
            child = function(dir, name) return dir .. "/" .. name end,
        },
        LrTasks = {
            pcall = function(fn) fn(); return true end,
            startAsyncTask = function(fn) fn() end,
            sleep = function()
                if not active then return end
                if #replies == 0 then
                    sockets.send.onConnected()
                elseif abandon then
                    assert(current ~= '', 'lost request still blocking')
                    current = ''
                elseif #frames > 0 then
                    local chunks = table.remove(frames, 1)
                    for _, chunk in ipairs(chunks) do sockets.receive.onMessage(nil, chunk) end
                else
                    active = false
                end
            end,
        },
        LrFunctionContext = { callWithContext = function(_, fn)
            fn(context)
            for _, handler in ipairs(handlers) do handler() end
            active = false
        end },
        LrSocket = { bind = function(params)
            assert(params.port == 0 and params.functionContext == context)
            sockets[params.mode] = params
            params.onConnecting(nil, params.mode == "receive" and 4000 or 4001)
            return {
                send = function(_, msg) table.insert(replies, msg) end,
                close = function() sockets[params.mode] = nil end,
            }
        end },
    }
    import = function(name) return assert(host[name]) end
    require = function(name) assert(name == "Protocol"); return protocol end
    io.open = function(path, mode)
        if mode == "rb" then
            assert(path == root .. "/request")
            return {read = function() return current end, close = function() end}
        end
        assert(mode == "wb" and path == root .. "/" .. request:sub(1, 32) .. ".ports")
        return {write = function() end, close = function() end}
    end
    startPlugin()
    assert(not next(sockets) and not _G.readyPhotoLabRunning)
    assert(#replies == expectedReplies, "expected " .. expectedReplies .. " frames, got " .. #replies)
    if expectedReplies == 2 then
        assert(replies[2]:match("^" .. (expectedStatus or "16%.0%.0") .. " %x+\n$"))
    end
end
