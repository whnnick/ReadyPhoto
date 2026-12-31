import AppKit
import ApplicationServices

let cold = CommandLine.arguments.count == 3 && CommandLine.arguments[2] == "--cold"
guard cold || CommandLine.arguments.count == 2, AXIsProcessTrusted() else { exit(1) }
func value(_ element: AXUIElement, _ name: String) -> CFTypeRef? {
    var result: CFTypeRef?
    guard AXUIElementCopyAttributeValue(element, name as CFString, &result) == .success else { return nil }
    return result
}

func foregroundPID() -> pid_t? {
    guard let focused = value(AXUIElementCreateSystemWide(), kAXFocusedApplicationAttribute),
          CFGetTypeID(focused) == AXUIElementGetTypeID() else { return nil }
    var pid: pid_t = 0
    guard AXUIElementGetPid(focused as! AXUIElement, &pid) == .success else { return nil }
    return pid
}

let pending = NSHomeDirectory() + "/.readyphoto/trusted-request"
let start = ProcessInfo.processInfo.systemUptime
let deadline = start + 36
let request = cold ? try? Data(contentsOf: URL(fileURLWithPath: pending)) : nil
var checkedOpenFile = false

// Some cold launches expose no AX window until first activation. Require an
// open file on this exact Lightroom PID and an outstanding, unchanged request.
func catalogIsOpen(_ pid: pid_t, _ catalog: String) -> Bool {
    guard catalog.hasPrefix("/"), catalog.hasSuffix(".lrcat"),
          FileManager.default.fileExists(atPath: catalog + ".lock") else { return false }
    let check = Process()
    check.executableURL = URL(fileURLWithPath: "/usr/sbin/lsof")
    check.arguments = ["-nP", "-a", "-p", String(pid), "--", catalog]
    check.standardOutput = FileHandle.nullDevice
    check.standardError = FileHandle.nullDevice
    do { try check.run() } catch { return false }
    check.waitUntilExit()
    return check.terminationStatus == 0
}

func activateOnce(_ app: NSRunningApplication, _ host: AXUIElement) {
    guard let request, !request.isEmpty, !app.isActive, !app.isHidden, !app.isTerminated,
          let previous = foregroundPID() ?? NSWorkspace.shared.frontmostApplication?.processIdentifier,
          previous != app.processIdentifier,
          (try? Data(contentsOf: URL(fileURLWithPath: pending))) == request else { exit(0) }
    let prior = AXUIElementCreateApplication(previous)
    guard AXUIElementSetAttributeValue(host, kAXFrontmostAttribute as CFString, kCFBooleanTrue) == .success else { exit(2) }
    RunLoop.current.run(until: Date(timeIntervalSinceNow: 0.15))
    if (foregroundPID() ?? NSWorkspace.shared.frontmostApplication?.processIdentifier) == app.processIdentifier {
        AXUIElementSetAttributeValue(prior, kAXFrontmostAttribute as CFString, kCFBooleanTrue)
    }
    exit(0)
}

repeat {
    if cold {
        RunLoop.current.run(until: Date(timeIntervalSinceNow: 0.4))
        guard FileManager.default.fileExists(atPath: pending) else { exit(0) }
    }
    let apps = NSRunningApplication.runningApplications(withBundleIdentifier: "com.adobe.LightroomClassicCC7")
    guard apps.count == 1, let app = apps.first, !app.isHidden else { continue }
    // A host already brought forward during launch needs no second activation.
    if cold && app.isActive { exit(0) }
    let host = AXUIElementCreateApplication(app.processIdentifier)
    AXUIElementSetMessagingTimeout(host, 0.6)
    let prefix = (CommandLine.arguments[1] as NSString).lastPathComponent + " - Adobe Photoshop Lightroom Classic"
    guard let windows = value(host, kAXWindowsAttribute) as? [AXUIElement],
          !windows.contains(where: { value($0, kAXModalAttribute) as? Bool == true }) else { continue }
    if cold && windows.isEmpty && !checkedOpenFile && ProcessInfo.processInfo.systemUptime - start >= 18 {
        checkedOpenFile = true
        if catalogIsOpen(app.processIdentifier, CommandLine.arguments[1]),
           let current = value(host, kAXWindowsAttribute) as? [AXUIElement], current.isEmpty {
            activateOnce(app, host)
        }
    }
    let matches = windows.filter {
        (value($0, kAXTitleAttribute) as? String)?.hasPrefix(prefix) == true &&
        value($0, kAXSubroleAttribute) as? String == kAXStandardWindowSubrole
    }
    guard matches.count == 1, let window = matches.first,
          value(window, kAXMinimizedAttribute) as? Bool == false,
          let children = value(window, kAXChildrenAttribute) as? [AXUIElement],
          !children.contains(where: { value($0, kAXRoleAttribute) as? String == kAXSheetRole }) else { continue }
    if cold {
        // Lightroom can defer plug-in initialization until its first activation.
        guard let document = value(window, kAXDocumentAttribute) as? String,
              URL(string: document)?.path == CommandLine.arguments[1] else { continue }
        activateOnce(app, host)
    }
    guard AXUIElementSetAttributeValue(window, kAXMinimizedAttribute as CFString, kCFBooleanTrue) == .success else { exit(2) }
    exit(0)
} while cold && ProcessInfo.processInfo.systemUptime < deadline
