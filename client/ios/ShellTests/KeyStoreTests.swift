import XCTest
@testable import Shell

/// The save's copy in UserDefaults (KeyStore.swift): what is set comes back whole at the next launch.
final class KeyStoreTests: XCTestCase {
    private let key = "hk.kv"

    override func setUp() {
        super.setUp()
        UserDefaults.standard.removeObject(forKey: key)
    }

    override func tearDown() {
        UserDefaults.standard.removeObject(forKey: key)
        super.tearDown()
    }

    func testEmptyAtFirst() {
        XCTAssertEqual(KeyStore().all(), [:])
    }

    func testSetValuesComeBack() {
        let store = KeyStore()
        store.set("hk:save", "{\"v\":8}")
        store.set("hk:lang", "zh")
        XCTAssertEqual(store.all(), ["hk:save": "{\"v\":8}", "hk:lang": "zh"])
        // another instance (the next launch) reads the same defaults
        XCTAssertEqual(KeyStore().all()["hk:lang"], "zh")
    }

    func testSetOverwritesOneKeyOnly() {
        let store = KeyStore()
        store.set("a", "1")
        store.set("b", "2")
        store.set("a", "3")
        XCTAssertEqual(store.all(), ["a": "3", "b": "2"])
    }

    func testEmptyAndUnicodeValuesSurvive() {
        let store = KeyStore()
        store.set("empty", "")
        store.set("name", "功德 ✨")
        XCTAssertEqual(store.all(), ["empty": "", "name": "功德 ✨"])
    }

    func testSomethingElseUnderTheKeyReadsAsEmpty() {
        // a value of another shape (an older build, a hand edit) is not a crash
        UserDefaults.standard.set(["a": 1], forKey: key)
        XCTAssertEqual(KeyStore().all(), [:])
        KeyStore().set("a", "x")
        XCTAssertEqual(KeyStore().all(), ["a": "x"])
    }
}
