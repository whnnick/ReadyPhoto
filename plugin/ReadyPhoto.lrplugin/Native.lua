local C = import "LrDevelopController"
local View = import "LrApplicationView"
local Tasks = import "LrTasks"
local shapes = {circle="Circle", soapbubble="SoapBubble", blade="Blade", ring="Ring", anamorphic="Anamorphic"}
local tone = {"Exposure2012","Contrast2012","Shadows2012","Highlights2012","Whites2012","Blacks2012","Vibrance","Saturation"}
local wb = {"WhiteBalance","AutoWhiteVersion","Temperature","Tint","IncrementalTemperature","IncrementalTint"}

-- Bind each controller call to the same verified virtual copy. Only accept
-- observed companion fields, then Edits compares the entire settings digest.
return function(s, tail, guard, transition, digest)
    local key = tail:match("^ control ([a-z]+)$")
    local n, shape = tail:match("^ control blur (%d+) ([a-z]+)$")
    if shape and shapes[shape] then key="blur"
    elseif tail:match("^ control denoise %d+$") then key="denoise"; n=tail:match("(%d+)$")
    elseif key~="auto" and key~="wb" then return "INVALID_SETTINGS" end
    local amount=tonumber(n)
    if amount and (amount<1 or amount>100) then return "INVALID_SETTINGS" end
    local old=s.settings
    if old.HDREditMode~=0 or s.photo:needsUpdateAISettings()~=false then return "UNAVAILABLE" end
    if key=="denoise" then
        local format=s.photo:getRawMetadata("fileFormat")
        if (format~="RAW" and format~="DNG") or (old.FilterList and next(old.FilterList)) then return "UNAVAILABLE" end
    end
    if key=="blur" and ((old.LensBlur and next(old.LensBlur)) or (old.DepthMapInfo and next(old.DepthMapInfo))) then return "UNAVAILABLE" end
    local legacy={}
    local function active() return guard() and View.getCurrentModuleName()=="develop" end
    local function run()
        View.switchToModule("develop")
        Tasks.sleep(2.5)
        if not active() or digest(s.photo:getDevelopSettings())~=s.fingerprint then return "STALE_REVISION" end
        if key=="auto" then C.setAutoTone()
        elseif key=="wb" then C.setAutoWhiteBalance()
        elseif key=="denoise" then
            local state=C.getEnhancePanelState()
            if not state.denoiseEnabled or state.denoiseState or not active() then return "UNAVAILABLE" end
            C.setEnhance("denoise",true,amount)
        else
            C.setValue("LensBlurActive",1)
            for i=1,80 do
                Tasks.sleep(0.25)
                if not active() then return "TARGET_CHANGED" end
                if C.getValue("LensBlurActive")==true and C.getValue("LensBlurAmount") then break end
            end
            if C.getValue("LensBlurActive")~=true or not active() then return "VERIFY_FAILED" end
            C.setLensBlurBokeh(shapes[shape])
            Tasks.sleep(0.4)
            if not active() then return "TARGET_CHANGED" end
            C.setValue("LensBlurAmount",amount)
        end
        local previous
        for i=1,32 do
            Tasks.sleep(0.4)
            if not active() then return "TARGET_CHANGED" end
            local d=s.photo:getDevelopSettings()
            local ready=s.photo:needsUpdateAISettings()==false
            if key=="denoise" then
                local state=C.getEnhancePanelState()
                ready=ready and state.denoiseState and state.denoiseAmount==amount and not state.enhanceNeedsUpdate
                    and d.FilterList and d.FilterList.Filters and next(d.FilterList.Filters)
            elseif key=="blur" then
                ready=ready and d.DepthMapInfo and d.LensBlur and d.LensBlur.Active and d.LensBlur.BlurAmount==amount
                    and C.getSelectedLensBlurBokeh()==shapes[shape] and C.getValue("LensBlurAmount")==amount
            elseif key=="wb" then ready=ready and d.WhiteBalance=="Auto" end
            local hash=ready and digest(d)
            if hash and previous==hash and hash~=s.fingerprint then
                local fields=key=="auto" and tone or key=="wb" and wb or key=="blur" and {"LensBlur","DepthMapInfo"} or {"FilterList"}
                for _,k in ipairs(fields) do if d[k]~=nil then old[k]=d[k] end end
                if key=="denoise" and d.ColorNoiseReduction==0 then old.ColorNoiseReduction=0 end
                if key=="auto" then
                    for _,k in ipairs({"Contrast","Shadows","Exposure","Brightness"}) do if d[k]==nil then legacy[k]=old[k]; old[k]=nil end end
                end
                if hash~=digest(old) then return "VERIFY_FAILED" end
                for k,v in pairs(legacy) do old[k]=v end
                return
            end
            previous=hash
        end
        return "VERIFY_FAILED"
    end
    transition(true)
    local ok,result=Tasks.pcall(run)
    local restored=Tasks.pcall(function()
        if active() then View.switchToModule("library"); Tasks.sleep(0.8) end
    end)
    transition(false)
    if not ok or not restored then return "UNKNOWN" end
    if result then return result end
    if View.getCurrentModuleName()~="library" or not guard() then return "TARGET_CHANGED" end
    -- Classic 16 may restore PV 1 defaults for previously zeroed, inactive
    -- fields when returning from Auto Tone. Permit only this exact transition.
    if key=="auto" then
        local current=s.photo:getDevelopSettings()
        for k,v in pairs({Contrast=25,Shadows=5,Exposure=0,Brightness=50}) do
            if legacy[k]==0 and current[k]==v then old[k]=v end
        end
    end
end
