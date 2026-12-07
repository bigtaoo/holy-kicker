// swift-tools-version:5.9
// The shell's unit tests (docs/ios.md "Shell tests"): the bridge's pure parts (the key store, the
// state each service hands the page) compiled on their own from App/App and tested in the iOS
// simulator by `xcodebuild test` in this folder. Only CI runs it (ios-app.yml, job compile): Swift
// does not build on Windows. The app itself is the Xcode project in App/ (CocoaPods); this
// package is not part of it, and Capacitor only looks for App/CapApp-SPM, so it never sees this file.
import PackageDescription

let package = Package(
    name: "Shell",
    platforms: [.iOS(.v15)],
    targets: [
        // the files with no Capacitor or Google SDK in them; the rest of App/App stays out
        .target(
            name: "Shell",
            path: "App/App",
            exclude: [
                "AdMob.swift", "AppDelegate.swift", "HKBridgeViewController.swift", "SceneDelegate.swift",
                "Info.plist", "App.entitlements", "PrivacyInfo.xcprivacy", "Assets.xcassets",
                "Base.lproj", "zh-Hans.lproj",
            ],
            sources: ["KeyStore.swift", "Store.swift", "GameCenter.swift", "Notifications.swift"]
        ),
        .testTarget(name: "ShellTests", dependencies: ["Shell"], path: "ShellTests"),
    ]
)
