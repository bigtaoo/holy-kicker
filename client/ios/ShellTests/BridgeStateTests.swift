import XCTest
@testable import Shell

/// What each service hands the page (the `json` of its state) and how they start: the page reads
/// these field names (client/src/platform/ios/), so a rename here is a broken bridge.
final class BridgeStateTests: XCTestCase {

    // MARK: Store (the ad-free card)

    func testStoreSellsOneAdFreeProduct() {
        // the id is the app's own (build/setIosApp.mjs writes it), so only its shape is fixed
        XCTAssertEqual(Store.productIds.count, 1)
        XCTAssertTrue(Store.productIds[0].hasSuffix(".adfree"))
    }

    func testStoreStateStartsEmptyAndPayable() {
        let state = Store.State()
        XCTAssertEqual(state.prices, [:])
        XCTAssertEqual(state.owned, [])
        XCTAssertTrue(state.canPay)
        let json = state.json
        XCTAssertEqual((json["products"] as? [[String: String]])?.count, 0)
        XCTAssertEqual(json["owned"] as? [String], [])
        XCTAssertEqual(json["canPay"] as? Bool, true)
    }

    func testStoreStateJsonIsSortedAndComplete() {
        let state = Store.State(prices: ["z.adfree": "€2.99", "a.adfree": "$1.99"], owned: ["z.adfree", "a.adfree"], canPay: false)
        let json = state.json
        XCTAssertEqual(json["products"] as? [[String: String]], [["id": "a.adfree", "price": "$1.99"], ["id": "z.adfree", "price": "€2.99"]])
        XCTAssertEqual(json["owned"] as? [String], ["a.adfree", "z.adfree"])
        XCTAssertEqual(json["canPay"] as? Bool, false)
        XCTAssertTrue(JSONSerialization.isValidJSONObject(json))
    }

    func testStoreStateEquality() {
        // publish() skips an unchanged state, so equality is what keeps the page from being told twice
        XCTAssertEqual(Store.State(prices: ["a": "1"]), Store.State(prices: ["a": "1"]))
        XCTAssertNotEqual(Store.State(owned: ["a"]), Store.State())
        XCTAssertNotEqual(Store.State(canPay: false), Store.State())
    }

    func testFreshStoreHasNoState() {
        XCTAssertNil(Store().state)
    }

    // MARK: Game Center

    func testGameCenterStateJson() {
        let signedIn = GameCenter.State(alias: "Kicker", canSignIn: false).json
        XCTAssertEqual(signedIn["alias"] as? String, "Kicker")
        XCTAssertEqual(signedIn["canSignIn"] as? Bool, false)
        XCTAssertTrue(JSONSerialization.isValidJSONObject(signedIn))

        // no player: the alias is JSON null, not a missing key
        let out = GameCenter.State(alias: nil, canSignIn: true).json
        XCTAssertTrue(out["alias"] is NSNull)
        XCTAssertEqual(out["canSignIn"] as? Bool, true)
        XCTAssertTrue(JSONSerialization.isValidJSONObject(out))
    }

    func testGameCenterSignInWithNothingKnownTellsNobody() {
        let center = GameCenter()
        XCTAssertNil(center.state)
        var told = 0
        center.onChange = { _ in told += 1 }
        center.signIn()
        XCTAssertEqual(told, 0)
    }

    func testGameCenterReportKeepsOnlyNumbers() {
        // what the page sends with gameCenterReport (gameServices.ts): numbers by id, the rest dropped
        let raw: [String: Any] = ["hk.kills": 1234, "hk.arena": -3, "bad": "7", "hk.stars": 12.9]
        XCTAssertEqual(GameCenter.scores(raw), ["hk.kills": 1234, "hk.arena": 0, "hk.stars": 12])
        XCTAssertEqual(GameCenter.percents(["hk.clear1": 100, "hk.clear5": 140, "hk.runs100": 37]),
                       ["hk.clear1": 100, "hk.clear5": 100, "hk.runs100": 37])
        XCTAssertEqual(GameCenter.scores(nil), [:])
        XCTAssertEqual(GameCenter.percents("nope"), [:])
    }

    // MARK: Notifications

    func testNotificationStatusNames() {
        // the page's names for the three answers
        XCTAssertEqual(Notifications.Status.unknown.rawValue, "unknown")
        XCTAssertEqual(Notifications.Status.on.rawValue, "on")
        XCTAssertEqual(Notifications.Status.off.rawValue, "off")
        XCTAssertEqual(Notifications.Status(rawValue: "on"), .on)
        XCTAssertNil(Notifications.Status(rawValue: "denied"))
    }
}
