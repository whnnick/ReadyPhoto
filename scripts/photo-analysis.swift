import Foundation
import Vision
import ImageIO
import UniformTypeIdentifiers

// Decode supplied bytes only, never resolve source paths or sidecars.
let data = FileHandle.standardInput.readDataToEndOfFile()
guard CommandLine.arguments.count == 2, data.count <= (["inspect","thumbnail"].contains(CommandLine.arguments[1]) ? 67_108_864 : 1_048_576) else { exit(1) }
switch CommandLine.arguments[1] {
case "inspect", "thumbnail":
    let ext = ProcessInfo.processInfo.environment["RP_IMAGE_TYPE"] ?? ""
    guard let hint = UTType(filenameExtension: ext),
          let source = CGImageSourceCreateWithData(data as CFData, [kCGImageSourceTypeIdentifierHint:hint.identifier] as CFDictionary),
          CGImageSourceGetStatus(source) == .statusComplete,
          let typeName = CGImageSourceGetType(source), let type = UTType(typeName as String),
          let props = CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as? [String:Any],
          let w = props["PixelWidth"] as? Int, let h = props["PixelHeight"] as? Int,
          w > 0, h > 0, w <= 64000000 / h else { exit(1) }
    let raw = type.conforms(to: .rawImage)
    guard raw || type.conforms(to: .heic) || type.conforms(to: .heif) else { exit(1) }
    let rotate = (props["Orientation"] as? Int ?? 1) >= 5
    var gain = CGImageSourceCopyAuxiliaryDataInfoAtIndex(source, 0, kCGImageAuxiliaryDataTypeHDRGainMap) != nil
    if #available(macOS 15, *) {
        gain = gain || CGImageSourceCopyAuxiliaryDataInfoAtIndex(source, 0, kCGImageAuxiliaryDataTypeISOGainMap) != nil
    }
    let options: [CFString:Any] = [kCGImageSourceCreateThumbnailFromImageAlways:true,
                                   kCGImageSourceCreateThumbnailWithTransform:true,
                                   kCGImageSourceThumbnailMaxPixelSize:1024]
    guard let image = CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary),
          CGImageSourceGetStatusAtIndex(source, 0) == .statusComplete else { exit(1) }
    if CommandLine.arguments[1] == "thumbnail" {
        let bytes = NSMutableData()
        guard let target = CGImageDestinationCreateWithData(bytes, UTType.jpeg.identifier as CFString, 1, nil) else { exit(1) }
        CGImageDestinationAddImage(target, image, nil)
        guard CGImageDestinationFinalize(target) else { exit(1) }
        FileHandle.standardOutput.write(bytes as Data)
    } else {
        var info: [String:Any] = ["width":rotate ? h : w, "height":rotate ? w : h, "raw":raw,
            "extension":type.preferredFilenameExtension ?? "", "gainMap":gain, "depth":props["Depth"] as? Int ?? 0]
        if ext == "cr3" || ext == "raf" {
            guard let tiff = props["{TIFF}"] as? [String:Any], let exif = props["{Exif}"] as? [String:Any],
                  let make = tiff["Make"] as? String, let model = tiff["Model"] as? String,
                  let date = exif["DateTimeOriginal"] as? String else { exit(1) }
            var capture: [String:Any] = ["Make":make.trimmingCharacters(in:.whitespaces),
                "Model":model.trimmingCharacters(in:.whitespaces), "DateTimeOriginal":date]
            for key in ["OffsetTimeOriginal","ExposureTime","FNumber","FocalLength"] { capture[key] = exif[key] }
            capture["SubSecTimeOriginal"] = exif["SubsecTimeOriginal"]
            capture["ISO"] = (exif["ISOSpeedRatings"] as? [NSNumber])?.first ?? exif["ISOSpeed"]
            info["capture"] = capture
        }
        FileHandle.standardOutput.write(try JSONSerialization.data(withJSONObject:info))
    }
case "subject":
    let request = VNClassifyImageRequest()
    try VNImageRequestHandler(data: data).perform([request])
    let labels = (request.results ?? []).filter { $0.confidence >= 0.5 }.prefix(6).map { $0.identifier }
    FileHandle.standardOutput.write(try JSONSerialization.data(withJSONObject: labels))
case "xmp", "tone":
    guard let xml = String(data: data, encoding: .utf8), !xml.contains("<!DOCTYPE"),
          !xml.contains("<!ENTITY"), !xml.utf8.contains(0) else { exit(1) }
    let doc = try XMLDocument(xmlString: xml, options: [.nodeLoadExternalEntitiesNever])
    let rdf = "http://www.w3.org/1999/02/22-rdf-syntax-ns#"
    let crs = "http://ns.adobe.com/camera-raw-settings/1.0/"
    let nodes = try doc.nodes(forXPath: "//*[local-name()='Description']").filter {
        $0.uri == rdf && ($0.parent?.localName == "RDF" || $0.parent?.kind == .document)
    }
    guard !nodes.isEmpty, nodes.count <= 32 else { exit(1) }
    let fields = ["Exposure2012":"exposure", "Contrast2012":"contrast", "Highlights2012":"highlights",
                  "Shadows2012":"shadows", "Whites2012":"whites", "Blacks2012":"blacks"]
    let ignored: Set<String> = ["Name","Description","Group","Copyright","ContactInfo","UUID","Version",
        "PresetType","ProcessVersion","HasSettings","Cluster","ShortName","SortName"]
    var values = [String:Any]()
    var seen = Set<String>()
    let entries = nodes.compactMap { $0 as? XMLElement }.flatMap { ($0.attributes ?? []) + ($0.children ?? []) }
    for node in entries where node.uri == crs {
        guard let key = node.localName, seen.insert(key).inserted else { exit(1) }
        if key == "CameraModelRestriction" && node.stringValue == "" { continue }
        if ignored.contains(key) || key.hasPrefix("Supports") { continue }
        if ["ConvertToGrayscale","AutoLateralCA","HasCrop"].contains(key), let flag = node.stringValue?.lowercased(),
           ["true","false"].contains(flag), node.kind == .attribute || node.children?.allSatisfy({$0.kind == .text}) == true {
            values[key] = flag == "true" ? 1 : 0
        } else if let scalar = Double(node.stringValue ?? ""), scalar.isFinite,
           node.kind == .attribute || node.children?.allSatisfy({$0.kind == .text}) == true {
            values[key] = scalar
        } else if key.hasPrefix("ToneCurvePV2012"), let seq = node.children?.first(where: {$0.localName == "Seq" && $0.uri == rdf}) {
            var points = [Int]()
            for li in seq.children ?? [] where li.kind == .element {
                guard li.localName == "li", li.uri == rdf, let text = li.stringValue else { exit(1) }
                let pair = text.components(separatedBy: ",").compactMap { Int($0.trimmingCharacters(in: .whitespacesAndNewlines)) }
                guard pair.count == 2, text.components(separatedBy:",").count == 2 else { exit(1) }
                points += pair
            }
            values[key] = points
        } else if key == "WhiteBalance", node.stringValue == "Custom",
                  node.kind == .attribute || node.children?.allSatisfy({$0.kind == .text}) == true {
            values[key] = "Custom"
        } else if key == "ToneCurveName2012" && node.stringValue == "Custom" {
            continue
        } else {
            values[key] = NSNull()
        }
    }
    if let hasCrop = values["HasCrop"] as? Int {
        let coords = ["CropLeft","CropTop","CropRight","CropBottom"]
        if (hasCrop == 1 && coords.allSatisfy({ values[$0] is Double })) ||
           (hasCrop == 0 && coords.allSatisfy({ values[$0] == nil }) && values["CropAngle"] == nil) {
            values.removeValue(forKey:"HasCrop")
        }
    }
    if values["WhiteBalance"] as? String == "Custom" {
        let raw = values["Temperature"] is Double && values["Tint"] is Double
        let rendered = values["IncrementalTemperature"] is Double && values["IncrementalTint"] is Double
        if raw != rendered { values.removeValue(forKey: "WhiteBalance") }
        else { values["WhiteBalance"] = NSNull() }
    }
    if CommandLine.arguments[1] == "tone" {
        var settings = [String:Any]()
        for (key,name) in fields where values[key] is Double { settings[name] = values[key] }
        values = settings
    }
    guard !values.isEmpty else { exit(1) }
    FileHandle.standardOutput.write(try JSONSerialization.data(withJSONObject: values))
default:
    exit(1)
}
