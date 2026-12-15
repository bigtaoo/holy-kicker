import UIKit
import AVFoundation
import Capacitor
import StoreKit
import WebKit

// The root view controller: Capacitor's web view plus `window.HKNative`, the bridge the game reads
// through client/src/platform/ios/bridge.ts (contract in docs/ios.md). It is no Capacitor plugin
// (the only ones are SystemBars and the hot-update plugin, capacitor.config.ts): one
// WKScriptMessageHandler named "hk" and one script injected at document start, as in D:\funny's
// NWBridgeViewController. SceneDelegate makes this the window's root.
//
// Calls from JS are messages `{ op, ... }`. Answers are pushed back into the page rather than
// settled by id: Game Center's, AdMob's and the store's states go to `HKNative._gameCenter`,
// `_adState`, `_store`, `_notify` and `_otherAudio` whenever they change and when the page asks (a reloaded page asks again);
// an ad's progress goes to `_adEvent`, how a buy or a restore went to `_storeResult`. Every member
// the page reads is feature-detected there, so a newer web bundle on an older shell falls back to
// the browser's behaviour.
final class HKBridgeViewController: CAPBridgeViewController, WKScriptMessageHandler {

    static let handlerName = "hk"
    /// Raised whenever the contract gains calls (HKNative.v in bridge.ts).
    static let bridgeVersion = 8

    private let keyStore = KeyStore()
    private let gameCenter = GameCenter()
    private let adMob = AdMob()
    private let store = Store()
    private let notifications = Notifications()

    override func capacitorDidLoad() {
        guard let webView = webView else { return }
        let ucc = webView.configuration.userContentController
        ucc.add(self, name: Self.handlerName)
        ucc.addUserScript(WKUserScript(source: bridgeScript(), injectionTime: .atDocumentStart, forMainFrameOnly: true))
        webView.scrollView.bounces = false
        gameCenter.presenter = self
        gameCenter.onChange = { [weak self] state in self?.push("_gameCenter", state.json) }
        gameCenter.start()
        adMob.presenter = self
        adMob.onChange = { [weak self] state in self?.push("_adState", state.json) }
        adMob.onEvent = { [weak self] kind, event, ok in
            self?.push("_adEvent", ["kind": kind.rawValue, "event": event, "ok": ok])
        }
        store.onChange = { [weak self] state in self?.push("_store", state.json) }
        store.onResult = { [weak self] op, outcome in self?.push("_storeResult", ["op": op, "outcome": outcome]) }
        store.start()
        notifications.onChange = { [weak self] status in self?.push("_notify", ["status": status.rawValue]) }
        notifications.start()
        // the player's own music (docs/audio.md): whether another app plays audio that does not mix,
        // pushed when that changes and whenever the app comes to the front, because the hint's
        // notification only reaches an app in the foreground
        let center = NotificationCenter.default
        center.addObserver(forName: AVAudioSession.silenceSecondaryAudioHintNotification, object: nil, queue: .main) { [weak self] _ in
            self?.pushOtherAudio()
        }
        center.addObserver(forName: UIApplication.didBecomeActiveNotification, object: nil, queue: .main) { [weak self] _ in
            self?.pushOtherAudio()
        }
        #if DEBUG
        // Safari's Web Inspector, for the day a Mac is at hand (release builds stay closed)
        if #available(iOS 16.4, *) { webView.isInspectable = true }
        #endif
    }

    private var adsStarted = false

    // Google's consent form needs a presenter that is in the window, so ads start here, once
    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        guard !adsStarted else { return }
        adsStarted = true
        adMob.start()
    }

    // A drag on the stick that reaches the bottom edge must not send the game home: the first
    // swipe there only shows the home indicator, which stays hidden while playing (that one is
    // SystemBars' `hidden` in capacitor.config.ts; Capacitor's own extension answers it).
    override var preferredScreenEdgesDeferringSystemGestures: UIRectEdge { .bottom }

    // MARK: WKScriptMessageHandler

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.name == Self.handlerName, let body = message.body as? [String: Any] else { return }
        switch body["op"] as? String {
        case "save":
            guard let key = body["key"] as? String, let value = body["value"] as? String else { return }
            keyStore.set(key, value)
        case "openUrl":
            // only web pages (the privacy policy); never our own scheme or another app's
            guard let text = body["url"] as? String, let url = URL(string: text),
                  url.scheme == "https" || url.scheme == "http" else { return }
            UIApplication.shared.open(url)
        case "gameCenter":
            if let state = gameCenter.state { push("_gameCenter", state.json) }
        case "gameCenterSignIn":
            gameCenter.signIn()
        case "gameCenterIdentity":
            gameCenter.identity { [weak self] answer in self?.push("_gameCenterIdentity", answer) }
        case "gameCenterReport":
            gameCenter.report(scores: GameCenter.scores(body["scores"]), achievements: GameCenter.percents(body["achievements"]))
        case "askReview":
            askReview()
        case "adState":
            push("_adState", adMob.state.json)
        case "showAd":
            guard let kind = (body["kind"] as? String).flatMap(AdMob.Kind.init(rawValue:)) else { return }
            adMob.show(kind)
        case "adPrivacy":
            adMob.showPrivacyOptions()
        case "store":
            if let state = store.state { push("_store", state.json) }
        case "buy":
            guard let id = body["id"] as? String else { return }
            store.buy(id)
        case "restore":
            store.restore()
        case "notifyState":
            if let status = notifications.status { push("_notify", ["status": status.rawValue]) }
        case "notifyAsk":
            notifications.ask()
        case "notifySchedule":
            guard let id = body["id"] as? String, let at = body["at"] as? Double,
                  let title = body["title"] as? String, let text = body["body"] as? String else { return }
            notifications.schedule(id: id, at: at, title: title, body: text)
        case "otherAudio":
            pushOtherAudio()
        case "notifyCancel":
            guard let id = body["id"] as? String else { return }
            notifications.cancel(id: id)
        default:
            return
        }
    }

    /// Apple's rating prompt (bridge v8): the system decides whether it shows (three times a year at
    /// most) and the page only asks after a chapter's first clear (gameServices.ts).
    private func askReview() {
        guard let scene = view.window?.windowScene else { return }
        if #available(iOS 16.0, *) {
            AppStore.requestReview(in: scene)
        } else {
            SKStoreReviewController.requestReview(in: scene)
        }
    }

    private func pushOtherAudio() {
        push("_otherAudio", ["playing": AVAudioSession.sharedInstance().secondaryAudioShouldBeSilencedHint])
    }

    /// Hands a state or an event to the page: `HKNative[receiver](value)` in the injected script.
    private func push(_ receiver: String, _ value: [String: Any]) {
        guard let data = try? JSONSerialization.data(withJSONObject: value),
              let json = String(data: data, encoding: .utf8) else { return }
        webView?.evaluateJavaScript("window.HKNative && window.HKNative.\(receiver) && window.HKNative.\(receiver)(\(json))")
    }

    // MARK: The injected script

    private func bridgeScript() -> String {
        let config: [String: Any] = [
            "v": Self.bridgeVersion,
            "saved": keyStore.all(),
            "languages": Locale.preferredLanguages,
            "device": Self.deviceLine(),
        ]
        let json = (try? JSONSerialization.data(withJSONObject: config)).flatMap { String(data: $0, encoding: .utf8) } ?? "{}"
        return """
        (function(){
          if (window.HKNative) return;
          var c = \(json);
          function post(m){ try { window.webkit.messageHandlers.\(Self.handlerName).postMessage(m); } catch (e) {} }
          // a value the shell pushes, kept for late readers, and who to tell
          function feed(){
            var last = null, cbs = [];
            return {
              get: function(){ return last; },
              on: function(cb){ cbs.push(cb); },
              push: function(v){ last = v; for (var i = 0; i < cbs.length; i++) { try { cbs[i](v); } catch (e) {} } }
            };
          }
          var gc = feed(), gcId = feed(), ad = feed(), adEvent = feed(), store = feed(), storeResult = feed(), notify = feed(), other = feed();
          window.HKNative = {
            v: c.v, saved: c.saved || {}, languages: c.languages || [], device: c.device || '',
            save: function(k, v){ post({ op: 'save', key: String(k), value: String(v) }); },
            openUrl: function(u){ post({ op: 'openUrl', url: String(u) }); },
            gameCenter: gc.get,
            onGameCenter: gc.on,
            gameCenterSignIn: function(){ post({ op: 'gameCenterSignIn' }); },
            gameCenterIdentity: function(){ post({ op: 'gameCenterIdentity' }); },
            gameCenterReport: function(scores, achievements){ post({ op: 'gameCenterReport', scores: scores || {}, achievements: achievements || {} }); },
            askReview: function(){ post({ op: 'askReview' }); },
            onGameCenterIdentity: gcId.on,
            adState: ad.get,
            onAdState: ad.on,
            onAdEvent: adEvent.on,
            showAd: function(kind){ post({ op: 'showAd', kind: String(kind) }); },
            adPrivacy: function(){ post({ op: 'adPrivacy' }); },
            store: store.get,
            onStore: store.on,
            onStoreResult: storeResult.on,
            buy: function(id){ post({ op: 'buy', id: String(id) }); },
            restore: function(){ post({ op: 'restore' }); },
            notify: notify.get,
            onNotify: notify.on,
            notifyAsk: function(){ post({ op: 'notifyAsk' }); },
            notifySchedule: function(id, at, title, body){ post({ op: 'notifySchedule', id: String(id), at: Number(at), title: String(title), body: String(body) }); },
            notifyCancel: function(id){ post({ op: 'notifyCancel', id: String(id) }); },
            otherAudio: other.get,
            onOtherAudio: other.on,
            _gameCenter: gc.push,
            _gameCenterIdentity: gcId.push,
            _adState: ad.push,
            _adEvent: adEvent.push,
            _store: store.push,
            _storeResult: storeResult.push,
            _notify: notify.push,
            _otherAudio: other.push
          };
          post({ op: 'gameCenter' });
          post({ op: 'adState' });
          post({ op: 'store' });
          post({ op: 'notifyState' });
          post({ op: 'otherAudio' });
        })();
        """
    }

    /// The model identifier and system for problem reports, e.g. "iPhone15,2 iOS 18.1".
    private static func deviceLine() -> String {
        var info = utsname()
        uname(&info)
        let model = withUnsafeBytes(of: info.machine) { raw in
            String(decoding: raw.prefix(while: { $0 != 0 }), as: UTF8.self)
        }
        return "\(model) iOS \(UIDevice.current.systemVersion)"
    }
}
