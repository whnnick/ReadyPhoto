local Path = import "LrPathUtils"
local Files = import "LrFileUtils"
local root = Path.child(Path.getStandardFilePath("home"), ".readyphoto")
local trust = Path.child(root, "trusted-project")
if _G.readyPhotoStop then _G.readyPhotoStop() end
Files.delete(trust)
Files.delete(Path.child(root, "trusted-request"))
import("LrDialogs").message("ReadyPhoto", Files.exists(trust) and "Could not remove project trust." or "Project trust removed.")
