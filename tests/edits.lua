-- A synchronous stand-in for the SDK. A patch only becomes visible after the gate exits.
local path = "/lab/a/sample.jpg"
local sources = { [path] = "a" }
local function clone(t)
    local out = {}
    for k,v in pairs(t) do out[k] = type(v) == "table" and clone(v) or v end
    return out
end
local defaults = { ProcessVersion="15.4", HDREditMode=0, Exposure2012=0, Contrast2012=0,
    Highlights2012=0, Shadows2012=0, Whites2012=0, Blacks2012=0, Curve={0,0,255,255} }
local queued, locked, writes, copies = nil, false, 0, 0
local function photo(id, master)
    local p = {localIdentifier=id, data=clone(defaults), raw={path=path, isVirtualCopy=master~=nil,
        masterPhoto=master, virtualCopies={}, uuid="uuid-"..id, fileFormat="JPG"}}
    function p:getRawMetadata(key) return self.raw[key] end
    function p:getDevelopSettings() return clone(self.data) end
    function p:checkPhotoAvailability() return not self.offline end
    function p:isAvailableForEditing() return not self.busy end
    function p:applyDevelopSettings(settings)
        assert(locked and self.localIdentifier > 2)
        writes = writes+1
        queued = function()
            for k,v in pairs(settings) do self.data[k] = v end
        end
    end
    if master then table.insert(master.raw.virtualCopies,p) end
    return p
end
local master = photo(1)
local source = photo(2,master)
source.data.Exposure2012 = 0.2
local active, extra, duringLock, afterWrite, badInheritance = source
local cat = {}
function cat:getTargetPhoto() return active end
function cat:getTargetPhotos() return {active, extra} end
function cat:createVirtualCopies()
    assert(not locked and not extra)
    copies = copies+1
    local p = photo(2+copies,master)
    if not badInheritance then p.data=clone(active.data) end
    active=p
    return {p}
end
function cat:withWriteAccessDo(_,fn)
    assert(not locked)
    locked=true
    if duringLock then duringLock() end
    fn()
    locked=false
    if queued then queued(); queued=nil end
    if afterWrite then afterWrite() end
    return "executed"
end
local session = newEditor(cat,sources,"session")
local function rev()
    return assert(session.selection():match(" (%x+)$"))
end
local seq = 0
local function doEdit(kind, id, revision, patch, valid)
    seq = seq+1
    local cmd = kind.." "..string.format("%032x",seq).." "..id.." "..revision..(patch or "")
    return session.perform(cmd,valid or function() return true end)
end
local set = " 50 x x x x x"
local sourceRev = rev()
assert(#sourceRev == 64)
assert(doEdit("apply",2,sourceRev,set)=="READ_ONLY_TARGET")
active = master
assert(doEdit("apply",1,rev(),set)=="READ_ONLY_TARGET")
assert(doEdit("copy",2,sourceRev)=="TARGET_CHANGED")
active = source
extra = master
assert(doEdit("copy",2,sourceRev)=="MULTIPLE 2")
extra = nil
source.offline = true
assert(doEdit("copy",2,sourceRev)=="UNAVAILABLE")
source.offline = false
source.busy = true
assert(doEdit("copy",2,sourceRev)=="UNAVAILABLE")
source.busy = false
for key,value in pairs({HDREditMode=1, ProcessVersion="other", MaskGroupBasedCorrections={{}}}) do
    local original=source.data[key]
    source.data[key]=value
    assert(doEdit("copy",2,rev())=="UNAVAILABLE")
    source.data[key]=original
end
source.data.Curve[2]=8
assert(doEdit("copy",2,sourceRev)=="STALE_REVISION")
source.data.Curve[2]=0
assert(doEdit("copy",2,sourceRev,nil,function() return false end)=="EXPIRED")
assert(writes==0 and copies==0)
assert(doEdit("copy",2,sourceRev):match("^CREATED 2 SINGLE a 3 1 "))
local work = active
local first = rev()
for _,bad in ipairs({" 501 x x x x x"," 50 x x x x -101"," x x x x x x"," 1.5 x x x x x"," 1 2 3 4 5 6 7"," 1 x x x x lua"}) do
    assert(doEdit("apply",3,first,bad)=="INVALID_SETTINGS")
end
source.data.Exposure2012=0.4
assert(doEdit("apply",3,first,set)=="STALE_REVISION")
source.data.Exposure2012=0.2
local live = true
duringLock=function() live=false end
assert(doEdit("apply",3,first,set,function() return live end)=="EXPIRED")
duringLock=function() active=source end
assert(doEdit("apply",3,first,set)=="TARGET_CHANGED")
active=work
duringLock=function() work.data.Contrast2012=8 end
assert(doEdit("apply",3,first,set)=="STALE_REVISION")
work.data.Contrast2012=0
duringLock=nil
assert(writes==0)
local ok=doEdit("apply",3,first,set)
assert(ok:match("^APPLIED 2 SINGLE a 3 1 0.5 "),ok)
assert(work.data.Exposure2012==0.5 and source.data.Exposure2012==0.2 and master.data.Exposure2012==0)
assert(first~=rev() and doEdit("apply",3,first,set)=="STALE_REVISION")
afterWrite=function() work.data.Curve[2]=5 end
assert(doEdit("apply",3,rev()," 75 x x x x x")=="VERIFY_FAILED")
assert(doEdit("apply",3,rev(),set)=="READ_ONLY_TARGET")
assert(writes==2)
active=source
badInheritance=true
assert(doEdit("copy",2,sourceRev)=="VERIFY_FAILED")
assert(doEdit("apply",4,rev(),set)=="READ_ONLY_TARGET")

-- Mask lab: no authority over sources, no silent changes to another group.
badInheritance=false
active=source
afterWrite=nil
local oldImport=import
local pending
import=function(name)
    if name=="LrTasks" then return {sleep=function() if pending then pending(); pending=nil end end} end
    return oldImport(name)
end
session=newEditor(cat,sources,"mask-session",true)
assert(doEdit("mask",2,rev()," radial -25")=="READ_ONLY_TARGET")
assert(doEdit("copy",2,rev()):match("^CREATED"))
local id=active.localIdentifier
local function mask(tail)
    return doEdit("mask",id,rev()," "..tail)
end
local function assignIds()
    for _,g in ipairs(active.data.MaskGroupBasedCorrections) do
        g.CorrectionReferenceX=0.5
        g.CorrectionReferenceY=g.CorrectionName=="RP linear" and 0.25 or 0.5
        g.CorrectionID=g.CorrectionID or "host-"..g.CorrectionSyncID
        for _,m in ipairs(g.CorrectionMasks) do m.MaskID=m.MaskID or "host-"..m.MaskSyncID end
    end
end
afterWrite=function() pending=assignIds end
assert(mask("radial -25"):match("^APPLIED"))
assert(mask("radial 25")=="INVALID_SETTINGS")
assert(mask("linear 75")=="INVALID_SETTINGS")
assert(mask("linear -25"):match("^APPLIED"))
assert(mask("combined -25"):match("^APPLIED"))
local groups=active.data.MaskGroupBasedCorrections
assert(#groups==3 and #groups[3].CorrectionMasks==2)
local firstId=groups[1].CorrectionSyncID:lower()
assert(mask(firstId.." 25"):match("^APPLIED"))
assert(active.data.MaskGroupBasedCorrections[1].LocalExposure2012==0.25)
assert(mask(string.rep("f",32).." 25")=="INVALID_SETTINGS")
afterWrite=function() active.data.MaskGroupBasedCorrections[2].CorrectionMasks[1].ZeroY=1 end
assert(mask(firstId.." -25")=="VERIFY_FAILED")
assert(mask(firstId.." -25")=="UNAVAILABLE")
active.data.MaskGroupBasedCorrections[2].CorrectionMasks[1].ZeroY=0.375
assert(mask(firstId.." -25")=="READ_ONLY_TARGET")
assert(not source.data.MaskGroupBasedCorrections)

-- Lightroom never supplied the generated IDs. Quarantine without retrying.
active=source
afterWrite=nil
assert(doEdit("copy",2,rev()):match("^CREATED"))
id=active.localIdentifier
local count=writes
assert(mask("combined -25")=="VERIFY_FAILED")
assert(writes==count+1 and session.read()=="UNAVAILABLE")
assignIds()
assert(mask("linear -25")=="READ_ONLY_TARGET")
assert(writes==count+1)
-- macOS sessions allow mask inheritance, never editing pre-existing virtual copies.
active=source
source.data.MaskGroupBasedCorrections={{CorrectionName="preserved"}}
session=newEditor(cat,sources,"mac",false,nil,"edit")
local saved=source.data.Exposure2012
local created=doEdit("copy",2,rev())
assert(created:match("^CREATED"),created)
local applied=doEdit("apply",active.localIdentifier,rev(),set)
assert(applied:match(" BEFORE ") and source.data.Exposure2012==saved,applied)
assert(active.data.MaskGroupBasedCorrections[1].CorrectionName=="preserved")

assert(session.read():match(" DETAIL WORK 1 OK PRO "))
local function gradient(tail) return doEdit("gradient",active.localIdentifier,rev()," "..tail) end
assert(gradient("linear 45 10 20 10 20")=="INVALID_SETTINGS")
assert(gradient("radial 45 80 10 10 50")=="INVALID_SETTINGS")
afterWrite=function()
    local group=active.data.MaskGroupBasedCorrections[2]
    group.CorrectionID,group.CorrectionReferenceX,group.CorrectionReferenceY="test",0.4,0.6
    group.CorrectionMasks[1].MaskID="shape"
end
assert(gradient("radial 45 20 30 60 90"):match("^APPLIED"))
afterWrite=nil
local localId=assert(session.read():match(" LOCAL radial (%x+) 45 PRO "))
assert(gradient(localId.." -35"):match("^APPLIED"))
assert(active.data.MaskGroupBasedCorrections[2].LocalExposure2012==-0.35)
assert(active.data.MaskGroupBasedCorrections[1].CorrectionName=="preserved")
active.data.MaskGroupBasedCorrections[2].CorrectionMasks[1].Top=0.1
assert(gradient(localId.." -55")=="INVALID_SETTINGS")
active=source
assert(session.read():match(" DETAIL SOURCE 1 OK PRO "))
source.data.CropTop=0.1
assert(doEdit("copy",2,rev())=="UNSUPPORTED_CROP")
source.data.CropTop=nil
source.data.HDREditMode=1
assert(doEdit("copy",2,rev())=="UNSUPPORTED_HDR")

-- Resume only a verified derivative explicitly selected for a new edit grant.
source.data.HDREditMode=0
local marks={}
local grant={selected=source.raw.uuid,
    load=function(k) return marks[k] end,
    save=function(k,value) marks[k]=value; return true end}
local function reopen(key)
    session=newEditor(cat,sources,key,false,nil,"edit",grant)
end
reopen("one")
assert(doEdit("copy",2,rev()):match("^CREATED"))
local work=active
assert(doEdit("apply",work.localIdentifier,rev(),set):match("^APPLIED"))
local past=rev()
reopen("wrong-selection")
assert(session.read():match(" DETAIL SOURCE "))
grant.selected=work.raw.uuid
reopen("two")
assert(session.read():match(" DETAIL WORK "))
assert(doEdit("apply",work.localIdentifier,past,set)=="STALE_REVISION")
assert(doEdit("apply",work.localIdentifier,rev()," 35 x x x x x"):match("^APPLIED"))
reopen("three")
assert(session.read():match(" DETAIL WORK "))
session=newEditor(cat,sources,"read",false,nil,"read",grant)
assert(session.read():match(" DETAIL SOURCE "))
source.data.Exposure2012=0.9
reopen("changed-source")
assert(session.read():match(" DETAIL SOURCE "))
source.data.Exposure2012=saved
work.data.Curve[1]=1
reopen("changed-work")
assert(session.read():match(" DETAIL SOURCE "))
assert(doEdit("apply",work.localIdentifier,rev(),set)=="READ_ONLY_TARGET")
