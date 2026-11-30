// swift-tools-version:6.0
// Lets `swift test` exercise the app's core logic (Runway/Core) without a simulator.
// The app itself is built from Runway.xcodeproj; open that in Xcode, not this package.
import PackageDescription

let package = Package(
    name: "RunwayCore",
    platforms: [.macOS(.v14), .iOS(.v18)],
    products: [.library(name: "RunwayCore", targets: ["RunwayCore"])],
    targets: [
        .target(name: "RunwayCore", path: "Runway/Core"),
        .testTarget(name: "RunwayCoreTests", dependencies: ["RunwayCore"], path: "Tests/RunwayCoreTests"),
    ],
    swiftLanguageModes: [.v5]
)
