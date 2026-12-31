local Tasks = import "LrTasks"
local Files = import "LrFileUtils"
local Path = import "LrPathUtils"
local root = Path.child(Path.getStandardFilePath("home"), ".readyphoto")
local request = Path.child(root, "trusted-request")
local start = require "Probe"

Tasks.startAsyncTask(function()
    while _PLUGIN.enabled do
        if not _G.readyPhotoLabRunning and Files.exists(request) == "file"
            and Files.exists(Path.child(root, "trusted-project")) == "file" then
            Tasks.pcall(start, true, true, true, false, false, "project", true)
        end
        Tasks.sleep(1)
    end
end)
