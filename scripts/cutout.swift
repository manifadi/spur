// Freistellen mit Apples Vision (macOS 14+), ohne Download, ohne Dienst.
// Aufruf: swift scripts/cutout.swift <eingabe.png> <ausgabe.png>
import Foundation
import Vision
import CoreImage
import AppKit

let args = CommandLine.arguments
guard args.count == 3 else {
  FileHandle.standardError.write("Aufruf: swift cutout.swift <in> <out>\n".data(using: .utf8)!)
  exit(1)
}
let input = URL(fileURLWithPath: args[1])
let output = URL(fileURLWithPath: args[2])

guard let ci = CIImage(contentsOf: input) else { print("Bild nicht lesbar"); exit(1) }
let handler = VNImageRequestHandler(ciImage: ci)
let request = VNGenerateForegroundInstanceMaskRequest()
try handler.perform([request])
guard let result = request.results?.first else { print("Keine Figur gefunden"); exit(2) }

let buffer = try result.generateMaskedImage(
  ofInstances: result.allInstances, from: handler, croppedToInstancesExtent: false)
let masked = CIImage(cvPixelBuffer: buffer)
let ctx = CIContext()
guard let cg = ctx.createCGImage(masked, from: masked.extent) else { exit(3) }
let rep = NSBitmapImageRep(cgImage: cg)
try rep.representation(using: .png, properties: [:])!.write(to: output)
print("ok \(cg.width)x\(cg.height)")
