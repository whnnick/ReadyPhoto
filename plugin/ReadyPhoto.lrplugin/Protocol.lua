local Digest = import "LrDigest"
local build = "1.3.0"

local function mac(key, data)
    local h = Digest.HMAC.init("SHA256", key)
    h:update(data)
    return string.lower(h:digest())
end

local function equal(a, b)
    if #a ~= #b then return false end
    local same = true
    for i = 1, #a do
        if a:byte(i) ~= b:byte(i) then same = false end
    end
    return same
end

return function(raw, now, allowed, trusted)
    local ai = raw:sub(-2) == " A"
    local preview = raw:sub(-2) == " P"
    local exporting = raw:sub(-2) == " E"
    if ai or preview or exporting then raw = raw:sub(1, -3) end
    local id, deadline, key = raw:match("^(%x+) (%d+) (%x+)$")
    if not id or #id ~= 32 or #key ~= 64 or #deadline ~= 13 then return end
    local function valid()
        local left = tonumber(deadline) - now()
        local limit = (ai or preview or exporting) and (trusted and 45000 or 31000) or (trusted and 20000 or 5000)
        return left > 0 and left <= limit and allowed()
    end
    if not valid() then return end
    local session, consumed
    local function publish(rx, tx)
        local ports = tostring(rx) .. " " .. tostring(tx)
        session = "RP1 " .. id .. " " .. deadline .. " " .. ports
        return ports .. " " .. mac(key, "ports " .. session)
    end
    local function hello()
        return mac(key, "ready " .. session .. " " .. build) .. "\n"
    end
    local function answer(frame, version, selection, edit)
        if not session or consumed or #frame > 276 or not valid() then return end
        local prefix, nonce, proof, body = frame:match("^(!?)(%x+) (%x+)([^\n]*)\n?$")
        if not nonce or #nonce ~= 32 or #proof ~= 64 then return end
        local suffix = " " .. session .. " " .. nonce
        local request, reader
        if prefix == "!" then
            if #body ~= 177 then return end
            local command = body:match("^ ([a-z0-9 -]+) *$")
            if not command then return end
            command = command:gsub(" +$", "")
            if ai ~= (command:sub(1, 3) == "ai ") then return end
            if preview ~= (command:sub(1, 8) == "preview ") then return end
            if exporting ~= (command:sub(1, 7) == "export ") then return end
            request = command .. suffix
            reader = function()
                if not edit then return "EDIT_DISABLED" end
                return edit(command)
            end
        else
            if ai or preview or exporting or body ~= "" then return end
            request, reader = "status" .. suffix, version
            if not equal(proof, mac(key, request)) then
                request, reader = "selection" .. suffix, selection
            end
        end
        if not reader or not equal(proof, mac(key, request)) then return end
        consumed = true
        local payload = reader()
        if not valid() then return end
        return payload .. " " .. mac(key, "reply " .. request .. " " .. build .. " " .. payload) .. "\n"
    end
    return { id = id, publish = publish, hello = hello, answer = answer, valid = valid }
end
