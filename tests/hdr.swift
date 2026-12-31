import CoreImage
import Foundation

let ctx = CIContext()
let space = CGColorSpace(name: CGColorSpace.extendedLinearSRGB)!
let srgb = CGColorSpace(name: CGColorSpace.sRGB)!
func chart(_ hdr: Bool) -> CIImage {
  var pixels = [Float]()
  for y in 0..<800 {
    for x in 0..<1200 {
      let v: Float = [0.04, 0.12, 0.25, 0.5, 0.75, 0.96][x / 200]
      let f: Float = hdr ? [1, 1, 1, 1, 2, 4][x / 200] : 1
      pixels.append(contentsOf: [
        v * f, y < 600 ? v * f : v * f * 0.6, y < 600 ? v * f : v * f * 0.3, 1,
      ])
    }
  }
  return CIImage(
    bitmapData: pixels.withUnsafeBytes { Data($0) }, bytesPerRow: 1200 * 16,
    size: CGSize(width: 1200, height: 800), format: .RGBAf, colorSpace: space)
}
let lab = FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent(".readyphoto-m0")
let source = lab.appendingPathComponent("test/range")
let output = lab.appendingPathComponent("range-check")
precondition(CommandLine.arguments.count == 2)
if CommandLine.arguments[1] == "make" {
  try FileManager.default.createDirectory(at: source, withIntermediateDirectories: false)
  let standard = chart(false)
  let high = chart(true)
  for hdr in [false, true] {
    let url = source.appendingPathComponent(hdr ? "hdr.jpg" : "sdr.jpg")
    precondition(!FileManager.default.fileExists(atPath: url.path))
    try ctx.writeJPEGRepresentation(
      of: standard, to: url, colorSpace: srgb, options: hdr ? [.hdrImage: high] : [:])
  }
} else {
  precondition(CommandLine.arguments[1] == "check")
  func read(_ name: String, _ width: Int, _ expand: Bool) -> [Float] {
    let url =
      (name == "sdr" || name == "hdr")
      ? source.appendingPathComponent(name + ".jpg")
      : output.appendingPathComponent(name + "/hdr.jpg")
    let ci = CIImage(contentsOf: url, options: [.expandToHDR: expand])!
    let w = Int(ci.extent.width)
    let h = Int(ci.extent.height)
    precondition(w == width && h == width * 2 / 3)
    var a = [Float](repeating: 0, count: w * h * 4)
    ctx.render(
      ci, toBitmap: &a, rowBytes: w * 16, bounds: ci.extent, format: .RGBAf, colorSpace: space)
    let values = (0..<6).map { a[4 * (h / 2 * w + (2 * $0 + 1) * w / 12)] }
    print(name, expand, values)
    return values
  }
  func compare(_ a: [Float], _ b: [Float]) {
    for (x, y) in zip(a, b) { precondition(abs(x - y) < 0.04) }
  }
  let reference: [Float] = [0.04, 0.12, 0.25, 0.5, 1.5, 3.84]
  compare(read("hdr", 1200, true), reference)
  compare(read("sdr", 1200, true), [0.04, 0.12, 0.25, 0.5, 0.75, 0.96])
  compare(read("full", 1200, true), reference)
  compare(read("before", 600, true), reference)
  compare(read("after", 600, true), reference.map { $0 / 2 })
  for (sdr, hdr, width) in [("fallback", "full", 1200), ("preview", "after", 600)] {
    let base = read(sdr, width, true)
    precondition(base.allSatisfy { $0 >= 0 && $0 <= 1 } && base.last! > 0.5)
    compare(base, read(hdr, width, false))
  }
}
