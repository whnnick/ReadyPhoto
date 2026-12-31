local colors = {"Red","Orange","Yellow","Green","Aqua","Blue","Purple","Magenta"}
local channels = {"HueAdjustment","SaturationAdjustment","LuminanceAdjustment"}
local looks = {
    portrait={Texture=-8,Clarity2012=-4,Vibrance=10},
    landscape={Texture=12,Clarity2012=8,Vibrance=18},
    soft={Texture=-5,Clarity2012=-10,Vibrance=-4},
}
local limits={}
local sliders={"LocalTexture","LocalClarity2012","LocalSaturation","LocalContrast2012","LocalHighlights2012","LocalShadows2012","LocalWhites2012","LocalBlacks2012"}
local function describe(d)
    local curve = d.ToneCurvePV2012 or {}
    local n = #curve <= 64 and #curve or 0
    local result = {"PRO",d.HDREditMode or 0,d.Texture or 0,d.Clarity2012 or 0,d.Vibrance or 0,n}
    for i=1,n do result[#result+1] = curve[i] end
    for _, color in ipairs(colors) do
        for _, field in ipairs(channels) do result[#result+1] = d[field..color] or 0 end
    end
    local names,details = {},{}
    for i,g in ipairs(d.MaskGroupBasedCorrections or {}) do
        if i>64 then break end
        local row={i}
        local changed=false
        for _,field in ipairs(sliders) do
            local value=g[field] or 0
            if value~=0 then changed=true end
            row[#row+1]=string.format("%.0f",value*100)
        end
        if changed then details[#details+1]=table.concat(row," ") end
        local label = g.CorrectionName or ""
        names[i] = #label>36 and "x" or "n"..label:gsub(".",function(c) return string.format("%02x",string.byte(c)) end)
        local tools = g.CorrectionMasks or {}
        local first = tools[1] and tools[1].What
        local kind = #tools>1 and 3 or first=="Mask/CircularGradient" and 1 or first=="Mask/Gradient" and 2 or first=="Mask/Image" and 4 or 0
        result[#result+1] = kind
        result[#result+1] = tostring(g.LocalExposure2012 or 0):gsub(",",".")
    end
    if #names>0 then result[#result+1]="NAMES "..table.concat(names," ") end
    if #details>0 then result[#result+1]="SLIDERS "..table.concat(details," ") end
    local panel={}
    for key in pairs(limits) do
        local v=d[key]
        if type(v)=="boolean" then v=v and 1 or 0 end
        if type(v)=="number" and not key:find("Adjustment") and not key:find("^GrayMixer") then
            panel[#panel+1]=key.." "..tostring(v):gsub(",",".")
        end
    end
    table.sort(panel)
    if #panel>0 then result[#result+1]="PANEL "..table.concat(panel," ") end
    return table.concat(result," ")
end
local function patch(d,tail)
    if tail==" hdr" then return {HDREditMode=1} end
    local name = tail:match("^ preset ([a-z]+)$")
    if name then return looks[name] end
    local index,ev=tail:match("^ mask (%d+) (%-?%d+)$")
    local position,hex=tail:match("^ rename (%d+) (%x+)$")
    if not hex and not index then hex,ev=tail:match("^ named (%x+) (%-?%d+)$") end
    local groups=d.MaskGroupBasedCorrections
    local group,values=tail:match("^ detail (%d+) ([x%d %-]+)$")
    local offset=0
    if not group then
        group,values=tail:match("^ light (%d+) ([x%d %-]+)$")
        offset=4
    end
    if group then
        local g=groups and groups[tonumber(group)]
        if not g or not g.CorrectionActive or not g.CorrectionID or tonumber(group)>64 then return end
        local count,changed=0,false
        for token in values:gmatch("%S+") do
            count=count+1
            if count>4 then return end
            if token~="x" then
                local n=tonumber(token)
                if not n or math.abs(n)>100 then return end
                if n==0 then g[sliders[count+offset]]=nil else g[sliders[count+offset]]=n/100 end
                changed=true
            end
        end
        if count==4 and changed then return {MaskGroupBasedCorrections=groups} end
        return
    end
    local label
    if hex then
        if #hex>36 or #hex%2~=0 then return end
        label=hex:gsub("..",function(pair) return string.char(tonumber(pair,16)) end)
        if label:find("%c") or label:find("^%s") or label:find("%s$") then return end
        for i,item in ipairs(groups or {}) do
            if item.CorrectionName==label then
                if index or position then return end
                index=i
            end
        end
        if position then index=position end
    end
    if index then
        local g=groups and groups[tonumber(index)]
        if not g or not g.CorrectionActive or not g.CorrectionID or tonumber(index)>64 or (ev and math.abs(tonumber(ev))>200) then return end
        if position then g.CorrectionName=label else g.LocalExposure2012=tonumber(ev)/100 end
        return {MaskGroupBasedCorrections=groups}
    end
    local color,h,s,l=tail:match("^ hsl ([a-z]+) (%-?%d+) (%-?%d+) (%-?%d+)$")
    if color then
        for _,c in ipairs(colors) do
            if c:lower()==color then
                local result={}
                for i,v in ipairs({h,s,l}) do
                    if math.abs(tonumber(v))>100 then return end
                    result[channels[i]..c]=tonumber(v)
                end
                return result
            end
        end
    end
    local a,b,c,e,f=tail:match("^ curve (%d+) (%d+) (%d+) (%d+) (%d+)$")
    if a then
        local points={0,0,64,0,128,0,192,0,255,0}
        for i,v in ipairs({a,b,c,e,f}) do
            if tonumber(v)>255 then return end
            points[i*2]=tonumber(v)
        end
        return {ToneCurvePV2012=points,ToneCurveName2012="Custom"}
    end
end

local function collect(catalog,photo,key,valid)
    if #key>24 then return false end
    local name="ReadyPhoto "..key
    local collection
    catalog:withWriteAccessDo("ReadyPhoto collection",function()
        if valid() then collection=catalog:createCollection(name,nil,true) end
    end,{timeout=1})
    if not collection or collection:getName()~=name then return false end
    local ok=catalog:withWriteAccessDo("ReadyPhoto add copy",function()
        if valid() then collection:addPhotos({photo}) end
    end,{timeout=1})
    if ok~="executed" or not valid() then return false end
    for _,v in ipairs(collection:getPhotos()) do
        if v.localIdentifier==photo.localIdentifier then return true end
    end
    return false
end
-- Read a bounded numeric patch only after authentication. Never evaluate XMP as code.
local function allow(low,high,names)
    for name in names:gmatch("%S+") do limits[name]={low,high} end
end
allow(-100,100,'Contrast2012 Highlights2012 Shadows2012 Whites2012 Blacks2012 Texture Clarity2012 Dehaze Vibrance Saturation ParametricShadows ParametricDarks ParametricLights ParametricHighlights SplitToningBalance ColorGradeShadowLum ColorGradeMidtoneLum ColorGradeHighlightLum ColorGradeGlobalLum PostCropVignetteAmount PostCropVignetteRoundness ShadowTint RedHue RedSaturation GreenHue GreenSaturation BlueHue BlueSaturation')
allow(0,100,'SharpenDetail SharpenEdgeMasking LuminanceSmoothing LuminanceNoiseReductionDetail LuminanceNoiseReductionContrast ColorNoiseReduction ColorNoiseReductionDetail ColorNoiseReductionSmoothness GrainAmount GrainSize GrainFrequency PostCropVignetteMidpoint PostCropVignetteFeather PostCropVignetteHighlightContrast SplitToningShadowSaturation SplitToningHighlightSaturation ColorGradeMidtoneSat ColorGradeGlobalSat ColorGradeBlending')
allow(0,360,'SplitToningShadowHue SplitToningHighlightHue ColorGradeMidtoneHue ColorGradeGlobalHue')
allow(2000,50000,'Temperature')
allow(-150,150,'Tint')
allow(-100,100,'IncrementalTemperature IncrementalTint LensManualDistortionAmount PerspectiveHorizontal PerspectiveVertical PerspectiveAspect PerspectiveX PerspectiveY')
allow(-10,10,'PerspectiveRotate')
allow(50,150,'PerspectiveScale')
allow(0,1,'AutoLateralCA CropLeft CropRight CropTop CropBottom')
allow(-45,45,'CropAngle')
allow(0,100,'Glow GlowRange GlowSpread GlowDirectionalSoftness')
allow(-100,100,'GlowWarmth')
allow(0,180,'GlowDirection')
allow(1,2,'GlowStyle')
allow(0,100,'CurveRefineSaturation')
allow(0,150,'Sharpness')
allow(0,1,'ConvertToGrayscale')
allow(0,20,'DefringePurpleAmount DefringeGreenAmount')
allow(0,100,'DefringePurpleHueLo DefringePurpleHueHi DefringeGreenHueLo DefringeGreenHueHi')
allow(1,99,'ParametricShadowSplit ParametricMidtoneSplit ParametricHighlightSplit')
allow(-100,100,'VignetteAmount')
allow(0,100,'VignetteMidpoint')
allow(0,2,'PostCropVignetteStyle')
allow(0.5,3,'SharpenRadius')
allow(-5,5,'Exposure2012')
for _,color in ipairs(colors) do
    for _,field in ipairs(channels) do limits[field..color]={-100,100} end
    limits["GrayMixer"..color]={-100,100}
end
local curves={ToneCurvePV2012=true,ToneCurvePV2012Red=true,ToneCurvePV2012Green=true,ToneCurvePV2012Blue=true}
local function preset(path,hash,current)
    if not path or #hash~=40 then return end
    local file=io.open(path,"rb")
    if not file then return end
    local text=file:read(8193)
    file:close()
    if not text or #text>8192 or string.lower(import("LrDigest").SHA256.digest(text)):sub(1,40)~=hash then return end
    local result={}
    for line in text:gmatch("[^\n]+") do
        local key,values=line:match("^(%w+) ([%d. %-]+)$")
        if not key or result[key] then return end
        if curves[key] then
            local points={}
            for value in values:gmatch("%S+") do
                local n=tonumber(value)
                if not n or n<0 or n>255 or n%1~=0 or (#points>=2 and #points%2==0 and n<=points[#points-1]) then return end
                points[#points+1]=n
            end
            if #points<4 or #points>64 or #points%2~=0 then return end
            result[key]=points
            result.ToneCurveName2012="Custom"
        else
            local range=limits[key]
            local n=tonumber(values)
            if not range or not n or n<range[1] or n>range[2] then return end
            result[key]=n
        end
    end
    for _,color in ipairs({"Green","Purple"}) do
        local lo,hi=result["Defringe"..color.."HueLo"],result["Defringe"..color.."HueHi"]
        if (lo or hi) and not (lo and hi and lo<hi) then return end
    end
    local absolute=result.Temperature or result.Tint
    local relative=result.IncrementalTemperature or result.IncrementalTint
    if absolute or relative then
        if absolute and relative then return end
        if absolute and not (result.Temperature and result.Tint and current.Temperature) then return end
        if relative and not (result.IncrementalTemperature and result.IncrementalTint and current.IncrementalTemperature) then return end
        result.WhiteBalance="Custom"
    end
    local l,t,r,b=result.CropLeft,result.CropTop,result.CropRight,result.CropBottom
    if (l or t or r or b) and not (l and t and r and b and r-l>=0.05 and b-t>=0.05) then return end
    if result.ConvertToGrayscale then result.ConvertToGrayscale=result.ConvertToGrayscale==1 end
    local a,b,c=result.ParametricShadowSplit,result.ParametricMidtoneSplit,result.ParametricHighlightSplit
    if (a or b or c) and not (a and b and c and a<b and b<c) then return end
    if next(result) then return result end
end
return {preset=preset,describe=describe,patch=patch,collect=collect}
