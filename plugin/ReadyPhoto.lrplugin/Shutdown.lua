return {LrShutdownFunction=function(done)
    if _G.readyPhotoStop then pcall(_G.readyPhotoStop) end
    done()
end}
