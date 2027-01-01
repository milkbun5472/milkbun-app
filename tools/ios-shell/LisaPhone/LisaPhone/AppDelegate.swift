// Lisa-phone 原生壳 v1(2026-08-20,七天续签方案):WKWebView 全屏装载 GitHub Pages 正式站。
// 目的:摆脱 Safari PWA 的后台限制,让 app 有自己的进程与图标。
// ⚠️「推送仍走 Web Push(站内已有)」——原来这儿这么写,是错的(她 2026-09-09:「不知道为啥
//    现在我的 xcode 壳开不了锁屏通知」)。**WKWebView 根本不暴露 Notification API**:
//    站内 js/notify.js 第一句就是 "Notification" in window,在壳里恒为 false,
//    于是那个开关点了永远打不开。iOS 上的 Web 通知只在 Safari 和「添加到主屏」的 PWA 里有。
//    所以壳必须自己出这一层:下面 nativeNotify 这座桥 + UNUserNotificationCenter。
import UIKit
import WebKit
import AVFoundation
import UserNotifications
import BackgroundTasks
import Photos

@main
class AppDelegate: UIResponder, UIApplicationDelegate {
  static let bgTaskId = "com.lisa.xiaoshouji.tick"
  var window: UIWindow?

  // 每次退到后台都重排一次:BGAppRefreshTask 是一次性的,跑完不会自己续
  func applicationDidEnterBackground(_ application: UIApplication) {
    let req = BGAppRefreshTaskRequest(identifier: Self.bgTaskId)
    req.earliestBeginDate = Date(timeIntervalSinceNow: 15 * 60)
    try? BGTaskScheduler.shared.submit(req)
    Carrier.shared.appWentAway()
  }
  func applicationWillEnterForeground(_ application: UIApplication) { Carrier.shared.appCameBack() }
  func application(_ application: UIApplication,
                   didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
    // 后台也让「他攒够思念了」那一轮跑起来（她 2026-12-30：「就开着后台该来就来呗」）。
    // 站内那套判断每 45 秒跑一次,但原来【只在 app 打开时】——关掉就彻底不动,
    // 角色主动找你这件事等于只在你盯着屏幕时才成立。这儿给它一个后台窗口。
    // ⚠️苹果不保证节奏:系统自己挑时候,可能几小时才给一次,每次约 30 秒;
    //   用户上划杀掉 app 之后直到下次手动打开都不再调度。这是系统的规矩,改不了,
    //   所以设置里那句小字必须说实话,不许承诺「随时会收到」。
    BGTaskScheduler.shared.register(forTaskWithIdentifier: Self.bgTaskId, using: nil) { task in
      ShellViewController.current?.runBackgroundTick(task as! BGAppRefreshTask)
        ?? task.setTaskCompleted(success: false)
    }
    let w = UIWindow(frame: UIScreen.main.bounds)
    w.rootViewController = ShellViewController()
    w.makeKeyAndVisible()
    window = w
    return true
  }
}

class ShellViewController: UIViewController, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandlerWithReply {
  // AppDelegate 在后台窗口里要找得到这一个:壳只有一个页面,不做多实例
  static weak var current: ShellViewController?
  static func setAudioCategory() {
    try? AVAudioSession.sharedInstance().setCategory(.playAndRecord, options: [.mixWithOthers, .defaultToSpeaker, .allowBluetooth])
  }
  var webView: WKWebView!
  var themeObs: NSKeyValueObservation?
  let home = URL(string: "https://milkbun5472.github.io/milkbun-app/index.html")!

  // WKWebView 有自己的一层 HTTP 磁盘缓存，可能在 Service Worker 接手前就把旧 index.html 交回来。
  // 首页每次冷启动带一个只用于破缓存的时间戳；脚本本身仍用站内版本号缓存，既能更新也不重复囤积。
  private func homeRequest() -> URLRequest {
    var parts = URLComponents(url: home, resolvingAgainstBaseURL: false)!
    parts.queryItems = [URLQueryItem(name: "shell", value: String(Int(Date().timeIntervalSince1970)))]
    return URLRequest(url: parts.url!, cachePolicy: .reloadIgnoringLocalAndRemoteCacheData, timeoutInterval: 30)
  }

  // 真声通话:网页(正式站)请求麦克风时直接放行——系统级麦克风授权仍由 iOS 首次弹窗把关,
  // 这里只是免去 WKWebView 每次通话都再弹一层网页级询问。
  @available(iOS 15.0, *)
  func webView(_ webView: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin, initiatedByFrame frame: WKFrameInfo, type: WKMediaCaptureType, decisionHandler: @escaping (WKPermissionDecision) -> Void) {
    decisionHandler(.grant)
  }

  override func viewDidLoad() {
    super.viewDidLoad()
    Self.current = self
    // 静音保活的资格证:playback 类别 + mixWithOthers,不抢别的 app 的声音
    // 真声通话(2026-08-25)要录音:.playback 只出不进,换 .playAndRecord;
    // defaultToSpeaker=通话外放不憋听筒,mixWithOthers 保住静音保活不抢别家声音
    Self.setAudioCategory()
    let cfg = WKWebViewConfiguration()
    cfg.allowsInlineMediaPlayback = true
    cfg.mediaTypesRequiringUserActionForPlayback = []
    cfg.websiteDataStore = .default()   // localStorage/IndexedDB 持久化,和 Safari 分开的独立小家
    // 自拍双写保险仓：网页照常写 IndexedDB，同时把像素镜像到 App 的 Application Support。
    // iOS 偶发清掉 WKWebView 网站数据时，网页可通过同一 bridge 自动补回。
    cfg.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "nativeMedia")
    // 自定义图像站通常不开放 WebView CORS。只代发用户明确配置的 HTTPS 请求，
    // 让模型列表和图片 API 能像 curl 一样工作；API key 不再交给跨域浏览器请求。
    cfg.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "nativeHttp")
    // 网页的 <a download> 在 WKWebView 里常被静默吃掉。审计/备份等文本文件统一交给
    // 系统分享面板，用户可存到“文件”、隔空投送或发给其它 App。
    cfg.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "nativeExport")
    // 锁屏通知:壳里没有 Web Notification,这一层由原生出(见文件头那段)。
    cfg.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "nativeNotify")
    // 代理开机就挂上:原来只在网页第一次调桥时才挂,冷启动点通知进来那一下没人接。
    UNUserNotificationCenter.current().delegate = self
    if #available(iOS 16.4, *) { cfg.preferences.isElementFullscreenEnabled = true }
    webView = WKWebView(frame: .zero, configuration: cfg)
    webView.scrollView.contentInsetAdjustmentBehavior = .never
    // 全面屏铺满,env(safe-area-inset-*)在壳里本来就活;真凶是站内顶部垫片只认 standalone(书签)模式,
    // 这里把 navigator.standalone 报成 true,站就按 PWA 同一套排版走——壳与书签像素级一致(2026-08-20 三堂会审定案)
    let fakeStandalone = WKUserScript(source: "Object.defineProperty(navigator,'standalone',{get:function(){return true}});",
                                      injectionTime: .atDocumentStart, forMainFrameOnly: true)
    webView.configuration.userContentController.addUserScript(fakeStandalone)
    // 壳会什么，原样告诉网页（2026-10-05 补摄像头）：Info.plist 里有 NSCameraUsageDescription 才写 camera:true。
    // ⚠️没有这条声明的旧壳一申请镜头，iOS 会当场把 App 杀掉——所以网页只认这个牌子，不靠猜。
    let caps = WKUserScript(source: "window.__qqShellCaps={camera:true,carry:true,turns:true,probe:true};", injectionTime: .atDocumentStart, forMainFrameOnly: true)
    webView.configuration.userContentController.addUserScript(caps)
    // 电量（2026-12-27）：苹果的网页读不到，壳替它读。网页那头照标准的 navigator.getBattery 用，不用另写一套
    UIDevice.current.isBatteryMonitoringEnabled = true
    webView.configuration.userContentController.addUserScript(WKUserScript(source: Self.batteryJS, injectionTime: .atDocumentStart, forMainFrameOnly: true))
    for name in [UIDevice.batteryLevelDidChangeNotification, UIDevice.batteryStateDidChangeNotification, UIApplication.didBecomeActiveNotification] {
      NotificationCenter.default.addObserver(self, selector: #selector(pushBattery), name: name, object: nil)
    }
    webView.navigationDelegate = self
    webView.uiDelegate = self
    // （真声通话麦克风放行见下方 requestMediaCapturePermissionFor 代理方法）
    view.backgroundColor = UIColor(red: 0.925, green: 0.910, blue: 0.882, alpha: 1) // 站内米白,刘海区同色补齐
    webView.scrollView.bounces = false
    webView.allowsBackForwardNavigationGestures = true
    if #available(iOS 16.4, *) { webView.isInspectable = true } // 连 Mac Safari 可调试
    view.addSubview(webView)
    // 屏幕最底那条露出来的是这层 view：跟着网页报的 theme-color 换色（聊天页=输入栏底色）
    if #available(iOS 15.0, *) {
      themeObs = webView.observe(\.themeColor, options: [.new]) { [weak self] wv, _ in
        guard let c = wv.themeColor else { return }
        self?.view.backgroundColor = c
        wv.scrollView.backgroundColor = c
      }
    }
    webView.translatesAutoresizingMaskIntoConstraints = false
    NSLayoutConstraint.activate([
      webView.topAnchor.constraint(equalTo: view.topAnchor),
      // 底部铺满到物理屏底:站内 dock 自带留白,壳再让就成双重垫底(2026-08-20 她第二次抓包)
      webView.bottomAnchor.constraint(equalTo: view.bottomAnchor),
      webView.leadingAnchor.constraint(equalTo: view.leadingAnchor),
      webView.trailingAnchor.constraint(equalTo: view.trailingAnchor),
    ])
    webView.load(homeRequest())
  }

  // 第一次量到电量之前，getBattery 一直等着，不拿假数字回话
  static let batteryJS = """
  (function(){var L=[],ok,ready=new Promise(function(r){ok=r}),b={level:1,charging:false,
  addEventListener:function(n,f){L.push([n,f])},removeEventListener:function(n,f){L=L.filter(function(x){return x[0]!==n||x[1]!==f})}};
  window.__qqBattery=function(l,c){var a=b.level!==l,d=b.charging!==c;b.level=l;b.charging=c;ok(b);
  L.slice().forEach(function(x){if((x[0]==='levelchange'&&a)||(x[0]==='chargingchange'&&d)){try{x[1]({target:b})}catch(e){}}})};
  Object.defineProperty(navigator,'getBattery',{configurable:true,value:function(){return ready}})})();
  """

  @objc private func pushBattery() {
    let d = UIDevice.current
    guard d.batteryLevel >= 0 else { return }   // 模拟器、刚开始监听时是 -1
    let charging = d.batteryState == .charging || d.batteryState == .full
    webView?.evaluateJavaScript("window.__qqBattery&&window.__qqBattery(\(d.batteryLevel),\(charging))", completionHandler: nil)
  }

  func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) { pushBattery() }

  // 后台被 iOS 杀掉 WebView 内容进程 → 回前台自动复活,别让她对着白屏(2026-08-21 她抓的「几秒就重置」)
  func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { Carrier.shared.pageGone("网页被系统收走"); webView.reload() }

  // 断网/加载失败:给一句人话+三秒后自动重试,别白屏
  func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) { retrySoon() }
  func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) { retrySoon() }
  private func retrySoon() {
    webView.loadHTMLString("<meta name=viewport content='width=device-width,initial-scale=1'><body style='display:flex;align-items:center;justify-content:center;height:96vh;font-family:-apple-system;background:#ece8e1;color:#6b6257'>断网了,三秒后自己重试…</body>", baseURL: nil)
    DispatchQueue.main.asyncAfter(deadline: .now() + 3) { [weak self] in
      guard let self else { return }
      self.webView.load(self.homeRequest())
    }
  }
  // window.open / target=_blank 一律留在本窗
  func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
               for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
    if let url = navigationAction.request.url { webView.load(URLRequest(url: url)) }
    return nil
  }

  private func mediaDirectory(_ bucket: String) throws -> URL {
    guard bucket == "selfies" else { throw NSError(domain: "LisaPhoneMedia", code: 1) }
    let root = try FileManager.default.url(for: .applicationSupportDirectory,
                                           in: .userDomainMask,
                                           appropriateFor: nil,
                                           create: true)
      .appendingPathComponent("LisaPhoneMedia", isDirectory: true)
      .appendingPathComponent(bucket, isDirectory: true)
    try FileManager.default.createDirectory(at: root, withIntermediateDirectories: true)
    return root
  }

  private func safeMediaKey(_ value: String) -> String? {
    guard !value.isEmpty, value.count <= 180 else { return nil }
    let allowed = CharacterSet.alphanumerics.union(CharacterSet(charactersIn: "_-"))
    return value.unicodeScalars.allSatisfy { allowed.contains($0) } ? value : nil
  }

  private func mediaURLs(bucket: String, key: String) throws -> (URL, URL) {
    guard let safe = safeMediaKey(key) else { throw NSError(domain: "LisaPhoneMedia", code: 2) }
    let dir = try mediaDirectory(bucket)
    return (dir.appendingPathComponent(safe + ".bin"), dir.appendingPathComponent(safe + ".mime"))
  }

  func userContentController(_ userContentController: WKUserContentController,
                             didReceive message: WKScriptMessage,
                             replyHandler: @escaping (Any?, String?) -> Void) {
    if message.name == "nativeExport" {
      handleNativeExport(message.body, replyHandler: replyHandler)
      return
    }
    if message.name == "nativeHttp" {
      handleNativeHttp(message.body, replyHandler: replyHandler)
      return
    }
    if message.name == "nativeNotify" {
      handleNativeNotify(message.body, replyHandler: replyHandler)
      return
    }
    guard let body = message.body as? [String: Any],
          let action = body["action"] as? String,
          let bucket = body["bucket"] as? String else {
      replyHandler(nil, "bad_request"); return
    }
    do {
      switch action {
      case "put":
        guard let key = body["key"] as? String,
              let dataURL = body["dataUrl"] as? String,
              let comma = dataURL.firstIndex(of: ","),
              dataURL.hasPrefix("data:"),
              let data = Data(base64Encoded: String(dataURL[dataURL.index(after: comma)...]), options: .ignoreUnknownCharacters)
        else { throw NSError(domain: "LisaPhoneMedia", code: 3) }
        let header = String(dataURL[..<comma])
        let mime = header.dropFirst(5).split(separator: ";", maxSplits: 1).first.map(String.init) ?? "application/octet-stream"
        let (binURL, mimeURL) = try mediaURLs(bucket: bucket, key: key)
        try data.write(to: binURL, options: .atomic)
        try Data(mime.utf8).write(to: mimeURL, options: .atomic)
        replyHandler(true, nil)
      case "get":
        guard let key = body["key"] as? String else { throw NSError(domain: "LisaPhoneMedia", code: 4) }
        let (binURL, mimeURL) = try mediaURLs(bucket: bucket, key: key)
        guard FileManager.default.fileExists(atPath: binURL.path) else { replyHandler(nil, nil); return }
        let data = try Data(contentsOf: binURL)
        let mime = (try? String(contentsOf: mimeURL, encoding: .utf8)) ?? "image/jpeg"
        replyHandler("data:\(mime);base64,\(data.base64EncodedString())", nil)
      case "delete":
        guard let key = body["key"] as? String else { throw NSError(domain: "LisaPhoneMedia", code: 5) }
        let (binURL, mimeURL) = try mediaURLs(bucket: bucket, key: key)
        try? FileManager.default.removeItem(at: binURL)
        try? FileManager.default.removeItem(at: mimeURL)
        replyHandler(true, nil)
      case "keys":
        let dir = try mediaDirectory(bucket)
        let names = try FileManager.default.contentsOfDirectory(atPath: dir.path)
          .filter { $0.hasSuffix(".bin") }
          .map { String($0.dropLast(4)) }
          .sorted()
        replyHandler(names, nil)
      default:
        replyHandler(nil, "unknown_action")
      }
    } catch {
      replyHandler(nil, "native_media_error_\((error as NSError).code)")
    }
  }

  // 大文件导出走分片：一次 postMessage 塞几十 MB 会被 WK 消息通道噎死（她 9/3 丢档案发现的病根之一）。
  private var exportChunks: [String: [String]] = [:]

  private func handleNativeExport(_ rawBody: Any,
                                  replyHandler: @escaping (Any?, String?) -> Void) {
    if let body = rawBody as? [String: Any], let op = body["op"] as? String {
      switch op {
      case "begin":
        let id = UUID().uuidString
        exportChunks[id] = []
        replyHandler(["ok": true, "id": id], nil); return
      case "chunk":
        guard let id = body["id"] as? String, exportChunks[id] != nil,
              let part = body["text"] as? String else {
          replyHandler(["ok": false, "error": "bad_chunk"], nil); return
        }
        exportChunks[id]!.append(part)
        replyHandler(["ok": true, "n": exportChunks[id]!.count], nil); return
      case "end":
        guard let id = body["id"] as? String, let parts = exportChunks[id],
              let rawName = body["filename"] as? String, !rawName.isEmpty, rawName.count <= 180 else {
          replyHandler(["ok": false, "error": "bad_end"], nil); return
        }
        exportChunks[id] = nil
        presentExport(filename: rawName, text: parts.joined(), replyHandler: replyHandler); return
      case "abort":
        if let id = body["id"] as? String { exportChunks[id] = nil }
        replyHandler(["ok": true], nil); return
      // 直接存进相册（她 2026-12-16「苹果壳存图永远不行，都是只能存共享相册」）：
      //   网页的分享面板在壳里交出去的是一个文件链接，iOS 只给「共享相簿」「存到文件」，没有「存储图像」。
      //   这里拿到图的 base64，原样作为照片写进相册（动图照样是动图）；权限用 Info.plist 里那条「只往里存」。
      case "saveImage":
        guard let b64 = body["data"] as? String, let data = Data(base64Encoded: b64), !data.isEmpty else {
          replyHandler(["ok": false, "error": "bad_image"], nil); return
        }
        let write = {
          PHPhotoLibrary.shared().performChanges({
            PHAssetCreationRequest.forAsset().addResource(with: .photo, data: data, options: nil)
          }) { ok, err in
            DispatchQueue.main.async { replyHandler(ok ? ["ok": true] : ["ok": false, "error": err.map { "\(($0 as NSError).code)" } ?? "write_failed"], nil) }
          }
        }
        let status = PHPhotoLibrary.authorizationStatus(for: .addOnly)
        if status == .authorized || status == .limited { write(); return }
        if status == .notDetermined {
          PHPhotoLibrary.requestAuthorization(for: .addOnly) { st in
            if st == .authorized || st == .limited { write() }
            else { DispatchQueue.main.async { replyHandler(["ok": false, "error": "denied"], nil) } }
          }
          return
        }
        replyHandler(["ok": false, "error": "denied"], nil); return
      default:
        replyHandler(["ok": false, "error": "unknown_op"], nil); return
      }
    }
    guard let body = rawBody as? [String: Any],
          let rawName = body["filename"] as? String,
          let text = body["text"] as? String,
          !rawName.isEmpty, rawName.count <= 180 else {
      replyHandler(["ok": false, "error": "bad_export_request"], nil); return
    }
    presentExport(filename: rawName, text: text, replyHandler: replyHandler)
  }

  private func presentExport(filename rawName: String, text: String,
                             replyHandler: @escaping (Any?, String?) -> Void) {
    var filename = URL(fileURLWithPath: rawName).lastPathComponent
    filename = filename.replacingOccurrences(of: ":", with: "-")
    guard !filename.isEmpty else {
      replyHandler(["ok": false, "error": "bad_filename"], nil); return
    }
    do {
      let dir = FileManager.default.temporaryDirectory.appendingPathComponent("LisaPhoneExports", isDirectory: true)
      try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
      let url = dir.appendingPathComponent(filename)
      try Data(text.utf8).write(to: url, options: .atomic)
      DispatchQueue.main.async { [weak self] in
        guard let self else { replyHandler(["ok": false, "error": "view_closed"], nil); return }
        let sheet = UIActivityViewController(activityItems: [url], applicationActivities: nil)
        if let popover = sheet.popoverPresentationController {
          popover.sourceView = self.view
          popover.sourceRect = CGRect(x: self.view.bounds.midX, y: self.view.bounds.midY, width: 1, height: 1)
        }
        self.present(sheet, animated: true)
        replyHandler(["ok": true], nil)
      }
    } catch {
      replyHandler(["ok": false, "error": "export_write_failed"], nil)
    }
  }

  private func handleNativeHttp(_ rawBody: Any,
                                replyHandler: @escaping (Any?, String?) -> Void) {
    if let b = rawBody as? [String: Any] {
      if let n = b["carryTurns"] as? Int { Carrier.shared.pageTurns(n); replyHandler(["ok": true], nil); return }
      if b["carryProbe"] != nil { replyHandler(["why": Carrier.shared.probe()], nil); return }
      if b["carryLog"] != nil { replyHandler(["log": Carrier.shared.log()], nil); return }
    }
    guard let body = rawBody as? [String: Any],
          let urlText = body["url"] as? String,
          let url = URL(string: urlText),
          url.scheme?.lowercased() == "https",
          url.host != nil else {
      replyHandler(["error": "only_https_urls_are_allowed"], nil); return
    }
    var request = URLRequest(url: url)
    request.httpMethod = (body["method"] as? String) ?? "GET"
    // carry:等模型回话的那一枪,切出去也要接着收(见文件尾 Carrier)
    if body["carry"] as? Bool == true {
      for (name, value) in (body["headers"] as? [String: Any]) ?? [:] { request.setValue(String(describing: value), forHTTPHeaderField: name) }
      Carrier.shared.start(request, body: Data(((body["body"] as? String) ?? "").utf8),
                           timeout: ((body["timeoutMs"] as? NSNumber)?.doubleValue ?? 300000) / 1000,
                           fallback: body["fallback"] as? String, reply: { replyHandler($0, nil) })
      return
    }
    let timeoutMs = (body["timeoutMs"] as? NSNumber)?.doubleValue ?? 180000
    request.timeoutInterval = min(max(timeoutMs / 1000.0, 5), 300)
    if let headers = body["headers"] as? [String: Any] {
      for (name, value) in headers { request.setValue(String(describing: value), forHTTPHeaderField: name) }
    }
    if let text = body["body"] as? String, !text.isEmpty { request.httpBody = Data(text.utf8) }
    URLSession.shared.dataTask(with: request) { data, response, error in
      if let error {
        replyHandler(["error": error.localizedDescription], nil); return
      }
      guard let http = response as? HTTPURLResponse else {
        replyHandler(["error": "non_http_response"], nil); return
      }
      var headers: [String: String] = [:]
      for (key, value) in http.allHeaderFields { headers[String(describing: key)] = String(describing: value) }
      let text = data.flatMap { String(data: $0, encoding: .utf8) } ?? ""
      replyHandler(["status": http.statusCode, "headers": headers, "text": text], nil)
    }.resume()
  }

  // ── 锁屏通知(2026-09-09)──────────────────────────────────────────
  // 站内 js/notify.js 优先走这座桥;桥不在时才退回 Web Notification(Safari / 主屏 PWA)。
  // 三个 action,跟站内那三件事一一对应:
  //   status  → 现在是什么授权状态(granted/denied/default)
  //   permission → 弹系统授权框(必须由她点按钮触发,跟 Web 那边同一条规矩)
  //   show    → 真的弹一条。identifier 用站内那个 tag:同一个气泡重报会覆盖、不堆重复。
  // ⚠️一律不抛:壳里这一层坏了只是没有通知,绝不许连累网页。
  func handleNativeNotify(_ body: Any, replyHandler: @escaping (Any?, String?) -> Void) {
    guard let d = body as? [String: Any], let action = d["action"] as? String else {
      replyHandler(["ok": false], nil); return
    }
    let center = UNUserNotificationCenter.current()
    center.delegate = self
    switch action {
    case "status":
      center.getNotificationSettings { st in
        let s: String
        switch st.authorizationStatus {
        case .authorized, .provisional, .ephemeral: s = "granted"
        case .denied: s = "denied"
        default: s = "default"
        }
        DispatchQueue.main.async { replyHandler(["permission": s], nil) }
      }
    case "permission":
      center.requestAuthorization(options: [.alert, .sound, .badge]) { ok, _ in
        DispatchQueue.main.async { replyHandler(["permission": ok ? "granted" : "denied"], nil) }
      }
    case "show":
      Carrier.shared.pageSpoke()
      let c = UNMutableNotificationContent()
      c.title = (d["title"] as? String) ?? "秋秋\u{673A}"
      c.body = (d["body"] as? String) ?? ""
      c.sound = .default
      // 点开要落回她正在看的那个人/那个群:原样带回给 window.__openFromNotif
      c.userInfo = ["charId": (d["charId"] as? String) ?? "",
                    "groupId": (d["groupId"] as? String) ?? "",
                    "screen": (d["screen"] as? String) ?? "",
                    "roomId": (d["roomId"] as? String) ?? "main"]
      // 通知左边那张头像(她 2026-12-05:「公共版和家里壳系统通知能不能显示角色头像」)。
      // 网页那头已经把头像缩成 128 见方的 data: 递过来了(notify.js iconDataUrl),
      // 这儿只负责落成一个临时文件再挂上去——UNNotificationAttachment 只认文件地址,不认 data:。
      // 挂不上就算了:宁可没有头像,也不能让这条通知发不出去。
      if let icon = d["icon"] as? String, icon.hasPrefix("data:"),
         let comma = icon.firstIndex(of: ","),
         let bytes = Data(base64Encoded: String(icon[icon.index(after: comma)...]), options: .ignoreUnknownCharacters) {
        let ext = icon.contains("image/png") ? "png" : "jpg"
        let url = FileManager.default.temporaryDirectory
          .appendingPathComponent("notif-\(UUID().uuidString).\(ext)")
        if (try? bytes.write(to: url)) != nil,
           let att = try? UNNotificationAttachment(identifier: "avatar", url: url, options: [UNNotificationAttachmentOptionsTypeHintKey: ext == "png" ? "public.png" : "public.jpeg"]) {
          c.attachments = [att]
        }
      }
      // identifier 就是站内那个 tag:重报同一个气泡时系统会替换,不会堆一串
      let id = (d["tag"] as? String).flatMap { $0.isEmpty ? nil : $0 } ?? UUID().uuidString
      // ⚠️trigger 给 nil 是「立刻」。壳被切到后台之后网页还能跑一小会儿,
      //   这条就是在那一小会儿里发出去的——跟 Web 那条路的送达前提完全一样。
      // delay(秒):交给系统自己数。「测试通知」靠这个——网页里的 setTimeout
      //   一切后台就被冻住,永远走不到这儿;系统的计时器不会。
      let delay = (d["delay"] as? Double) ?? 0
      let trigger: UNNotificationTrigger? = delay > 0 ? UNTimeIntervalNotificationTrigger(timeInterval: delay, repeats: false) : nil
      center.add(UNNotificationRequest(identifier: id, content: c, trigger: trigger)) { err in
        DispatchQueue.main.async { replyHandler(["ok": err == nil], nil) }
      }
    // 到点才响的提醒(备忘录/日程),app 关着也会响——站内那条「开 app 才扫」做不到这个。
    // 形状是【多退少补】:网页递来「该响的全部」,这儿跟系统对账,名单里没有的撤掉。
    //   所以删提醒不留幽灵通知、改时间不会排两条,调用方不用自己记排过什么。
    // ⚠️只认带 prefix 的那些,聊天气泡那条路(identifier=tag)一个都不碰。
    // ⚠️用 UNCalendarNotificationTrigger 不用 TimeInterval:日历触发器认的是「几月几号几点」,
    //   手机关机、重启、跨时区都还在;按秒数倒数的那种重启之后就没了。
    case "schedule":
      let prefix = (d["prefix"] as? String) ?? "sched:"
      let items = (d["items"] as? [[String: Any]]) ?? []
      center.getPendingNotificationRequests { pending in
        let want = Set(items.compactMap { $0["id"] as? String })
        let stale = pending.map { $0.identifier }
          .filter { $0.hasPrefix(prefix) && !want.contains($0) }
        if !stale.isEmpty { center.removePendingNotificationRequests(withIdentifiers: stale) }
        let keep = Set(pending.map { $0.identifier })
        var added = 0
        for it in items {
          guard let id = it["id"] as? String, !keep.contains(id) else { continue }
          guard let ms = it["at"] as? Double, ms > 0 else { continue }
          let c = UNMutableNotificationContent()
          c.title = (it["title"] as? String) ?? "\u{79cb}\u{79cb}\u{673a}"
          c.body = (it["body"] as? String) ?? ""
          c.sound = .default
          c.userInfo = ["charId": (it["charId"] as? String) ?? "",
                        "groupId": "",
                        "screen": (it["screen"] as? String) ?? "",
                        "roomId": (it["roomId"] as? String) ?? "main"]
          let when = Date(timeIntervalSince1970: ms / 1000.0)
          let parts = Calendar.current.dateComponents([.year, .month, .day, .hour, .minute], from: when)
          let trig = UNCalendarNotificationTrigger(dateMatching: parts, repeats: false)
          center.add(UNNotificationRequest(identifier: id, content: c, trigger: trig), withCompletionHandler: nil)
          added += 1
        }
        DispatchQueue.main.async { replyHandler(["ok": true, "added": added, "removed": stale.count], nil) }
      }
    case "scheduled":
      let pfx = (d["prefix"] as? String) ?? "sched:"
      center.getPendingNotificationRequests { pending in
        let ids = pending.map { $0.identifier }.filter { $0.hasPrefix(pfx) }
        DispatchQueue.main.async { replyHandler(["ids": ids], nil) }
      }
    case "badge":
      // 桌面图标右上角那个数字（她 2026-10-19「app 外面也有红点」）：count=0 就是清掉。
      //   要先授权过通知（上面 permission 那一支本来就连 .badge 一起要了）。
      let n = max(0, (d["count"] as? Int) ?? Int((d["count"] as? Double) ?? 0))
      if #available(iOS 16.0, *) {
        center.setBadgeCount(n) { err in DispatchQueue.main.async { replyHandler(["ok": err == nil], nil) } }
      } else {
        DispatchQueue.main.async { UIApplication.shared.applicationIconBadgeNumber = n; replyHandler(["ok": true], nil) }
      }
    default:
      replyHandler(["ok": false], nil)
    }
  }

  // 系统给的那 30 秒:叫一下网页里那套「谁攒够思念了」的判断,发出来的那条
  // 因为页面此刻是隐藏的,会走 notify.js 弹成系统通知。
  // ⚠️这儿不自己判断谁想说话、也不自己调模型——那套判断只许有一份,在 js/app.js 里。
  //   壳只负责「把它叫醒」,所以站内怎么改都不用动壳。
  func runBackgroundTick(_ task: BGAppRefreshTask) {
    // 跑完先把下一次排上,不然这一次就是最后一次
    let next = BGAppRefreshTaskRequest(identifier: AppDelegate.bgTaskId)
    next.earliestBeginDate = Date(timeIntervalSinceNow: 15 * 60)
    try? BGTaskScheduler.shared.submit(next)

    var done = false
    let finish: (Bool) -> Void = { ok in
      guard !done else { return }
      done = true
      task.setTaskCompleted(success: ok)
    }
    task.expirationHandler = { finish(false) }

    guard let web = webView else { finish(false); return }
    web.evaluateJavaScript("(window.__bgTick && window.__bgTick()) ? 1 : 0") { r, _ in
      // 叫不动(网页没装好/被回收了)就直接收工,别空等 25 秒
      guard (r as? NSNumber)?.intValue == 1 else { finish(false); return }
      // tick 自己是立刻返回的,真正的活在它里面异步跑。给它一段时间把模型那一枪打完、
      // 把通知发出去,再交还控制权。苹果给的窗口本来就 30 秒上下,这儿留点余量。
      DispatchQueue.main.asyncAfter(deadline: .now() + 22) { finish(true) }
    }
  }

  override var prefersStatusBarHidden: Bool { false }
}

// 点开通知:把落点交回网页那一头,复用站内已经写好的 window.__openFromNotif
// (单聊/群聊/小房间怎么落全在那儿,壳这边不许自己再判一套)。
extension ShellViewController: UNUserNotificationCenterDelegate {
  // ⚠️她 2026-09-23:「收到了 iOS 问要不要允许发通知、接受了,但是发不出来」。
  //   病根:iOS 默认【App 在前台时不显示通知】,除非代理在这儿明说要显示。
  //   这个方法原来没写——点「测试通知」时人还在 App 里,系统收下了、然后一声不吭地吞了。
  //   聊天气泡那一路本来就只在切走之后才发(notify.js onlyWhenHidden),这里放行不会打扰她。
  func userNotificationCenter(_ center: UNUserNotificationCenter,
                              willPresent notification: UNNotification,
                              withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void) {
    completionHandler([.banner, .list, .sound])
  }
  func userNotificationCenter(_ center: UNUserNotificationCenter,
                              didReceive response: UNNotificationResponse,
                              withCompletionHandler completionHandler: @escaping () -> Void) {
    let info = response.notification.request.content.userInfo
    let esc: (Any?) -> String = { v in
      let s = (v as? String) ?? ""
      let data = try? JSONSerialization.data(withJSONObject: [s], options: [])
      let j = data.flatMap { String(data: $0, encoding: .utf8) } ?? "[\"\"]"
      return String(j.dropFirst().dropLast())   // 取出那一个带引号的字符串
    }
    let js = "if (window.__openFromNotif) window.__openFromNotif(" + esc(info["charId"]) + ","
      + esc(info["screen"]) + "," + esc(info["roomId"]) + "," + esc(info["groupId"]) + ");"
    // 网页可能还没装好(冷启动):失败就算了,站内还有 __pendingNotif 那条冷启动路兜着
    webView?.evaluateJavaScript(js, completionHandler: nil)
    completionHandler()
  }
}

// ── 切出去也接着收的那一枪(2027-01-01)──────────────────────────────
// 她:「我发了什么消息然后在等待 api 的时候我退出后台不会被杀」。
// 网页自己的 fetch 在 app 挂起那一刻就断了。这里由壳来发、壳来收;有枪在路上时切出去,
// 就放一段无声的音频让 app 一直醒着,收完、网页拆完气泡就停。整段回话交还网页,网页照常弹通知。
// ⚠️不许换成 background URLSession:它六十几秒没收到字节就自己把请求重发一遍
//   (2027-01-01 实测 150 秒的回话发了 3 次),按次计费的线路会多扣钱。
// 边界:收的是【整段】,没有逐字增量(通话那种边收边念的不走这儿);她上划杀掉 app 就没人接了。
final class Carrier: NSObject {
  static let shared = Carrier()
  private var tasks: [Int: URLSessionDataTask] = [:]   // 只在主线程动
  private var hold: UIBackgroundTaskIdentifier = .invalid
  private var player: AVAudioPlayer?
  private var clock: Timer?
  private var turns = 0
  private var began = Date.distantPast
  private var until = Date.distantPast
  private var pageHeld = Date.distantPast
  private var owed: String?
  private var spoke = false

  private let session: URLSession = {
    let c = URLSessionConfiguration.ephemeral
    c.timeoutIntervalForRequest = 900    // 思考型模型几分钟不吐一个字节很常见,真正的时限由下面那只钟数
    c.timeoutIntervalForResource = 900
    return URLSession(configuration: c, delegate: nil, delegateQueue: .main)
  }()

  func start(_ base: URLRequest, body: Data, timeout: Double, fallback: String?, reply: @escaping ([String: Any]) -> Void) {
    var req = base
    req.timeoutInterval = 900
    if !body.isEmpty { req.httpBody = body }
    var id = 0
    let task = session.dataTask(with: req) { [weak self] data, response, error in
      guard let self else { return }
      self.tasks[id] = nil
      let code = (response as? HTTPURLResponse)?.statusCode ?? 0
      self.landed(error.map { "断了 \(($0 as NSError).code)" } ?? "收到 \(code) \(data?.count ?? 0)字节", fallback: error == nil ? fallback : nil)
      if let error {
        let e = error as NSError
        reply(["error": e.localizedDescription, "timeout": e.code == NSURLErrorCancelled || e.code == NSURLErrorTimedOut])
        return
      }
      guard let http = response as? HTTPURLResponse else { reply(["error": "non_http_response"]); return }
      var headers: [String: String] = [:]
      for (k, v) in http.allHeaderFields { headers[String(describing: k)] = String(describing: v) }
      reply(["status": http.statusCode, "headers": headers, "text": String(decoding: data ?? Data(), as: UTF8.self)])
    }
    id = task.taskIdentifier
    tasks[id] = task
    task.resume()
    if UIApplication.shared.applicationState == .background { note("后台发出"); stayAwake() }
    DispatchQueue.main.asyncAfter(deadline: .now() + min(max(timeout, 5), 900)) { [weak self] in self?.tasks[id]?.cancel() }
  }

  // 切出去:不管有没有活都先看一会儿——请求可能还在网页那头备料,没出门
  func appWentAway() {
    note("切走 在途\(tasks.count) 未完\(turns)")
    if probing && !working { return }   // 试验时不帮忙撑,才看得出苹果那套自己行不行
    stayAwake()
  }
  // 回到前台就不用撑着了
  func appCameBack() {
    note("回来 在途\(tasks.count) 未完\(turns)\(clock == nil ? " 早已收工" : "")")
    letGo()
  }
  // 网页已经自己弹了那条带原话的,就不用兜底那句
  func pageSpoke() { spoke = true; if clock != nil { note("网页弹了通知") } }
  // 网页说还有几轮没写完
  func pageTurns(_ n: Int) {
    turns = n
    if UIApplication.shared.applicationState == .background { note("未完\(n)"); stayAwake() }
  }
  // 网页重新装过:它手上的活都没了
  func pageGone(_ why: String) { note(why); turns = 0 }

  // ── 切走之后这一段 ──
  // 每 5 秒看一眼:还有活(请求在途/网页说没写完)就接着撑,没活了再等 20 秒收尾(拆气泡、弹通知)
  private func stayAwake() {
    until = Date().addingTimeInterval(20)
    if clock == nil {
      began = Date()
      clock = Timer.scheduledTimer(withTimeInterval: 5, repeats: true) { [weak self] _ in self?.tick() }
    }
    if hold == .invalid {
      hold = UIApplication.shared.beginBackgroundTask(withName: "carry") { [weak self] in
        guard let self else { return }
        self.note("半分钟到头 无声\(self.player?.isPlaying == true ? "在放" : "没放")")
        let t = self.hold; self.hold = .invalid
        UIApplication.shared.endBackgroundTask(t)   // 后面靠那段无声音频
      }
    }
    holdPage()
    if working { playSilence() }
  }
  private var working: Bool { (!tasks.isEmpty || turns > 0) && Date().timeIntervalSince(began) < 900 }

  private func tick() {
    if working {
      until = Date().addingTimeInterval(20)
      playSilence()      // 来电、别的 app 抢了声音会把它停掉:停了就再放
      holdPage()
      return
    }
    if Date() < until { return }
    if let fallback = owed, !spoke {
      owed = nil
      let c = UNMutableNotificationContent()
      c.title = (Bundle.main.object(forInfoDictionaryKey: "CFBundleDisplayName") as? String) ?? ""
      c.body = fallback
      c.sound = .default
      note("兜底通知")
      until = Date().addingTimeInterval(3)
      UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: "carry-done", content: c, trigger: nil), withCompletionHandler: nil)
      return
    }
    note("收工")
    letGo()
  }

  // app 醒着不等于网页醒着:挂一段没跑完的 JS,系统才让网页进程一起跑
  private func holdPage() {
    if Date().timeIntervalSince(pageHeld) < 9 { return }
    pageHeld = Date()
    ShellViewController.current?.webView?.callAsyncJavaScript("await new Promise(r=>setTimeout(r,20000))", arguments: [:], in: nil, in: .page, completionHandler: nil)
  }

  private func playSilence() {
    if player?.isPlaying == true { return }
    // 正开着麦(语音通话)就别碰声音设置,录着音 app 本来就醒着
    if let w = ShellViewController.current?.webView, w.microphoneCaptureState != .none { return }
    let s = AVAudioSession.sharedInstance()
    do {
      // 只出不进、跟别家混着放:不打断她正听的歌,蓝牙耳机也不会被切成通话音质
      try s.setCategory(.playback, options: [.mixWithOthers])
      try s.setActive(true)
      let p = try player ?? AVAudioPlayer(data: Self.silence)
      p.numberOfLoops = -1
      player = p
      note(p.play() ? "无声开始" : "无声放不出")
    } catch { note("无声失败 \((error as NSError).code)") }
  }

  private func landed(_ what: String, fallback: String?) {
    guard UIApplication.shared.applicationState == .background else { return }
    note(what)
    spoke = false
    owed = fallback
    stayAwake()
  }

  private func letGo() {
    clock?.invalidate(); clock = nil
    owed = nil
    pageHeld = .distantPast
    if player != nil {
      player?.stop()
      player = nil
      ShellViewController.setAudioCategory()
    }
    let t = hold
    hold = .invalid
    if t != .invalid { UIApplication.shared.endBackgroundTask(t) }
  }

  // ── 试验:苹果的「继续处理任务」(iOS 26)能不能代替无声音频(2027-01-01)──
  // 公共版要过审,不想带无声音频。它的规矩:前台提交、一直报进度、系统挂一张进度卡、随时可能被收走;
  //   有人报告过锁屏会停。空跑 3 分钟,不调模型,只记它停没停、网通不通。正常那条路一点不受影响。
  // ⚠️每次用一个全新的 id、提交前现注册:论坛上通配符注册的收不到回调,同一个 id 注册两次系统会杀 app。
  private var probing = false
  func probe() -> String {
    guard #available(iOS 26.0, *) else { return "这台手机的系统是 iOS \(UIDevice.current.systemVersion)，要 iOS 26 才有" }
    if probing { return "正在试，等它跑完" }
    let id = (Bundle.main.bundleIdentifier ?? "") + ".carry." + UUID().uuidString
    let ok = BGTaskScheduler.shared.register(forTaskWithIdentifier: id, using: .main) { [weak self] t in
      if let t = t as? BGContinuedProcessingTask { self?.runProbe(t) } else { t.setTaskCompleted(success: false) }
    }
    guard ok else { note("试 注册不上"); return "系统没让注册" }
    let r = BGContinuedProcessingTaskRequest(identifier: id, title: "后台试验", subtitle: "三分钟后自己结束")
    r.strategy = .fail
    do { try BGTaskScheduler.shared.submit(r) }
    catch { note("试 提交失败 \((error as NSError).code)"); return "系统没接（\((error as NSError).code)）" }
    probing = true
    note("试 已提交 iOS\(UIDevice.current.systemVersion)")
    DispatchQueue.main.asyncAfter(deadline: .now() + 10) { [weak self] in
      guard let self, self.probing, self.probeClock == nil else { return }
      self.probing = false; self.note("试 十秒没开始")
      BGTaskScheduler.shared.cancel(taskRequestWithIdentifier: id)
    }
    return ""
  }
  private var probeClock: Timer?
  @available(iOS 26.0, *)
  private func runProbe(_ t: BGContinuedProcessingTask) {
    let t0 = Date(), total = 180.0
    var last = t0, said = 0, worst = 0.0
    note("试 开始")
    t.progress.totalUnitCount = Int64(total)
    let end: (Bool, String) -> Void = { [weak self] good, line in
      guard let self, self.probing else { return }
      self.probing = false
      self.probeClock?.invalidate(); self.probeClock = nil
      self.note("试 " + line)
      t.setTaskCompleted(success: good)
      let c = UNMutableNotificationContent()
      c.title = "后台试验"; c.body = line; c.sound = .default
      UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: "carry-probe", content: c, trigger: nil), withCompletionHandler: nil)
    }
    t.expirationHandler = { DispatchQueue.main.async { end(false, "第 \(Int(Date().timeIntervalSince(t0))) 秒被系统收走，最长停了 \(Int(worst)) 秒") } }
    probeClock = Timer.scheduledTimer(withTimeInterval: 1, repeats: true) { [weak self] _ in
      guard let self else { return }
      let now = Date(), gap = now.timeIntervalSince(last), gone = now.timeIntervalSince(t0)
      last = now
      if gap > 4 { worst = max(worst, gap); self.note("试 中间停了\(Int(gap))秒") }
      t.progress.completedUnitCount = Int64(min(gone, total))
      if Int(gone) / 30 > said {
        said = Int(gone) / 30
        let where_ = UIApplication.shared.applicationState == .background ? (UIApplication.shared.isProtectedDataAvailable ? "后台" : "锁屏") : "前台"
        let n = Int(gone)
        self.session.dataTask(with: URL(string: "https://www.apple.com/library/test/success.html")!) { _, r, _ in
          self.note("试 \(n)秒 \(where_) 网\((r as? HTTPURLResponse) == nil ? "不通" : "通")")
        }.resume()
      }
      if gone >= total { end(true, worst > 0 ? "跑完了，但中间最长停了 \(Int(worst)) 秒" : "3 分钟一直没停") }
    }
  }

  // 切走那段发生了什么,只记时间和状态,不记内容;设置里能复制出来
  private static let logKey = "carryLog"
  private func note(_ s: String) {
    let f = DateFormatter(); f.dateFormat = "MM-dd HH:mm:ss"
    var a = UserDefaults.standard.stringArray(forKey: Self.logKey) ?? []
    a.append(f.string(from: Date()) + " " + s)
    UserDefaults.standard.set(Array(a.suffix(120)), forKey: Self.logKey)
  }
  func log() -> String { (UserDefaults.standard.stringArray(forKey: Self.logKey) ?? []).joined(separator: "\n") }

  // 一秒钟的无声 wav(8kHz 单声道 16 位)
  private static let silence: Data = {
    let n: UInt32 = 16000
    var d = Data()
    func u32(_ v: UInt32) { withUnsafeBytes(of: v.littleEndian) { d.append(contentsOf: $0) } }
    func u16(_ v: UInt16) { withUnsafeBytes(of: v.littleEndian) { d.append(contentsOf: $0) } }
    d.append(contentsOf: Array("RIFF".utf8)); u32(36 + n); d.append(contentsOf: Array("WAVEfmt ".utf8))
    u32(16); u16(1); u16(1); u32(8000); u32(16000); u16(2); u16(16)
    d.append(contentsOf: Array("data".utf8)); u32(n); d.append(Data(count: Int(n)))
    return d
  }()
}
