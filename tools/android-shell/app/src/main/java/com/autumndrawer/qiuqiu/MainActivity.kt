package com.autumndrawer.qiuqiu

import android.annotation.SuppressLint
import android.app.DownloadManager
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.webkit.*
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import java.util.concurrent.TimeUnit
import java.io.File
import java.io.FileOutputStream

// 秋秋机的安卓壳。
// 跟 iOS 那个一个路子：壳里什么都不装，只开一个 WebView 去加载网站。
//   ① APK 就是个 zip，解压即得——真把网页那堆文件打包进来，等于明文发出去；
//   ② 离线靠站点自己的 Service Worker，本来就有，不用塞；
//   ③ 网站更新＝app 更新，不用重新发包。
// ⚠️这里指的是【公共版】。家里那份另有一个只给自己用的 iOS 壳，两边别搞混。
internal const val HOME = "https://autumn-drawer.pages.dev/"

class MainActivity : AppCompatActivity() {

  private lateinit var web: WebView
  private var filePick: ValueCallback<Array<Uri>>? = null

  // 导出用的暂存：base64 分片先落成临时文件，再交给系统的「保存到…」。
  //   ⚠️不敢整段过 JS 桥：一份几十 MB 的备份转成 base64 还要再涨三分之一，
  //   一次性塞进来就是一发 OOM，而按钮按了毫无反应——偏偏坏的是最要紧的那个按钮。
  private var outFile: File? = null
  private var outStream: FileOutputStream? = null
  private var outName = "export.json"
  private var outMime = "application/octet-stream"

  @SuppressLint("SetJavaScriptEnabled")
  override fun onPause() {
    super.onPause()
    // 把 cookie 真的写到盘上——不做这一步,进门的专属码会随着进程被杀一起没
    try { CookieManager.getInstance().flush() } catch (e: Exception) {}
  }

  override fun onCreate(saved: Bundle?) {
    super.onCreate(saved)
    web = WebView(this)
    setContentView(web)

    web.settings.apply {
      javaScriptEnabled = true
      domStorageEnabled = true              // localStorage：没有它整个存档都起不来
      databaseEnabled = true
      mediaPlaybackRequiresUserGesture = false   // 一起听、语音：不用先点一下才出声
      javaScriptCanOpenWindowsAutomatically = true
      loadWithOverviewMode = true
      useWideViewPort = true
      setSupportMultipleWindows(true)
      // 本机文件一律不给网页碰：站点是远程的，开了只多一个口子
      allowFileAccess = false
      allowContentAccess = false
      mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
      cacheMode = WebSettings.LOAD_DEFAULT
    }
    WebView.setWebContentsDebuggingEnabled(false)

    // 后台定期跑一轮「他攒够思念了吗」（她 2026-12-30：「就开着后台该来就来呗」）。
    // KEEP：已经排过就不重排，否则每次开 app 都把计时清零，等于永远不到点。
    // 15 分钟是系统允许的最短间隔，实际会被省电策略往后推，推不推得动看各家厂商。
    try {
      WorkManager.getInstance(applicationContext).enqueueUniquePeriodicWork(
        "qiuqiu-tick",
        ExistingPeriodicWorkPolicy.KEEP,
        PeriodicWorkRequestBuilder<TickWorker>(15, TimeUnit.MINUTES).build()
      )
    } catch (e: Exception) {}

    // 进门那张 cookie 必须活过「上划杀掉」(门在服务端 _middleware.js,每台设备输一次口令
    // 换一个专属码,存成 cookie)。安卓 WebView 只在正常关闭时才把 cookie 落盘,被杀就丢,
    // 于是她们每隔一阵就要重输一次口令。onPause 里显式 flush 一次,这个坑就没了。
    CookieManager.getInstance().setAcceptCookie(true)
    web.addJavascriptInterface(Bridge(), "QiuqiuShell")

    web.webViewClient = object : WebViewClient() {
      override fun shouldOverrideUrlLoading(v: WebView, req: WebResourceRequest): Boolean {
        val u = req.url ?: return false
        // 站内照常走；站外（别人贴的链接）交给系统浏览器，别把人困在壳里出不来
        if (u.host == Uri.parse(HOME).host) return false
        return try { startActivity(Intent(Intent.ACTION_VIEW, u)); true } catch (e: Exception) { true }
      }
      override fun onPageFinished(v: WebView, url: String) { installBlobHook(v) }
    }

    web.webChromeClient = object : WebChromeClient() {
      // 导入存档、选图：没有这一段，网页上所有的「选文件」按下去都没反应
      override fun onShowFileChooser(v: WebView, cb: ValueCallback<Array<Uri>>, p: FileChooserParams): Boolean {
        filePick?.onReceiveValue(null)
        filePick = cb
        return try { startActivityForResult(p.createIntent(), REQ_PICK); true }
        catch (e: Exception) { filePick = null; false }
      }
      // 真声通话要麦克风。只放行我们自己这个站，别的一概不给
      override fun onPermissionRequest(req: PermissionRequest) {
        if (req.origin?.host == Uri.parse(HOME).host) req.grant(req.resources) else req.deny()
      }
    }

    // 站点自己发的普通下载（http/https）交给系统下载器，通知栏里看得见
    web.setDownloadListener { url, _, disposition, mime, _ ->
      if (url.startsWith("blob:") || url.startsWith("data:")) return@setDownloadListener
      try {
        val name = URLUtil.guessFileName(url, disposition, mime)
        val r = DownloadManager.Request(Uri.parse(url))
          .setMimeType(mime)
          .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
          .setDestinationInExternalPublicDir(android.os.Environment.DIRECTORY_DOWNLOADS, name)
        (getSystemService(DOWNLOAD_SERVICE) as DownloadManager).enqueue(r)
      } catch (e: Exception) { toast("没存下来：" + (e.message ?: "")) }
    }

    // 返回键＝网页里后退；退无可退才真的退出
    onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
      override fun handleOnBackPressed() { if (web.canGoBack()) web.goBack() else finish() }
    })

    web.loadUrl(HOME)
  }

  // ── blob: 下载 ────────────────────────────────────────────────
  // ⚠️这一段是整个壳里最要紧的。网页版在安卓上走的是普通下载，而「导出全部数据」
  //   拿到的是一个 blob: 地址——原生 WebView 对 blob: 既不下载也不报错，静默吃掉。
  //   不接这一段的后果是：装了 APK 的人【导不出备份】，而 APK 一卸载数据就全没。
  // 做法：在页面里挂一个钩子，blob 自己读出来转成 base64 分片递给壳，壳落成临时文件，
  //   再弹系统的「保存到…」让她自己挑地方——她能看见存哪儿了，也不用任何存储权限。
  private fun installBlobHook(v: WebView) {
    v.evaluateJavascript(
      """
      (function () {
        if (window.__qqBlobHook) return; window.__qqBlobHook = 1;
        var CHUNK = 512 * 1024;
        function send(name, mime, b64) {
          QiuqiuShell.saveBegin(name || 'export', mime || 'application/octet-stream');
          for (var i = 0; i < b64.length; i += CHUNK) QiuqiuShell.saveChunk(b64.slice(i, i + CHUNK));
          QiuqiuShell.saveEnd();
        }
        function grab(url, name) {
          fetch(url).then(function (r) { return r.blob(); }).then(function (b) {
            var fr = new FileReader();
            fr.onload = function () {
              var s = String(fr.result || ''), c = s.indexOf(',');
              send(name, b.type, c >= 0 ? s.slice(c + 1) : '');
            };
            fr.readAsDataURL(b);
          }).catch(function (e) { QiuqiuShell.failed(String(e)); });
        }
        document.addEventListener('click', function (ev) {
          var a = ev.target && ev.target.closest && ev.target.closest('a[download]');
          if (!a || !a.href) return;
          if (a.href.indexOf('blob:') !== 0 && a.href.indexOf('data:') !== 0) return;
          ev.preventDefault(); ev.stopPropagation();
          grab(a.href, a.getAttribute('download'));
        }, true);
      })();
      """.trimIndent(), null
    )
  }

  inner class Bridge {
    @JavascriptInterface fun saveBegin(name: String, mime: String) {
      closeOut()
      outName = if (name.isBlank()) "export" else name
      outMime = if (mime.isBlank()) "application/octet-stream" else mime
      val f = File(cacheDir, "qq-export.bin")
      outFile = f
      outStream = FileOutputStream(f)
    }
    @JavascriptInterface fun saveChunk(b64: String) {
      try { outStream?.write(android.util.Base64.decode(b64, android.util.Base64.DEFAULT)) }
      catch (e: Exception) { closeOut(); runOnUiThread { toast("导出写到一半断了") } }
    }
    @JavascriptInterface fun saveEnd() {
      try { outStream?.flush(); outStream?.close() } catch (e: Exception) {}
      outStream = null
      runOnUiThread {
        try {
          startActivityForResult(
            Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
              .setType(outMime).putExtra(Intent.EXTRA_TITLE, outName), REQ_SAVE
          )
        } catch (e: Exception) { toast("打不开保存面板：" + (e.message ?: "")) }
      }
    }
    @JavascriptInterface fun failed(why: String) { runOnUiThread { toast("导出没成：$why") } }
  }

  private fun closeOut() { try { outStream?.close() } catch (e: Exception) {}; outStream = null }

  override fun onActivityResult(req: Int, res: Int, data: Intent?) {
    super.onActivityResult(req, res, data)
    if (req == REQ_PICK) {
      val cb = filePick; filePick = null
      cb?.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(res, data))
      return
    }
    if (req == REQ_SAVE) {
      val uri = data?.data
      if (res != RESULT_OK || uri == null) { toast("没存，文件还在手机里没丢"); return }
      try {
        contentResolver.openOutputStream(uri)?.use { out ->
          outFile?.inputStream()?.use { it.copyTo(out) }
        }
        toast("存好了")
      } catch (e: Exception) { toast("没写进去：" + (e.message ?: "")) }
      finally { outFile?.delete(); outFile = null }
    }
  }

  private fun toast(s: String) = android.widget.Toast.makeText(this, s, android.widget.Toast.LENGTH_LONG).show()

  companion object { private const val REQ_PICK = 1; private const val REQ_SAVE = 2 }
}
