package com.autumndrawer.qiuqiu

import android.content.Context
import android.os.Handler
import android.os.Looper
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext
import kotlin.coroutines.resume

// app 关着的时候也让「他攒够思念了」那一轮跑起来（她 2026-12-30：「就开着后台该来就来呗」）。
//
// 站内那套判断每 45 秒跑一次，但原来【只在 app 打开时】——关掉就彻底不动。
// 这儿在后台开一个看不见的 WebView，把同一个页面装起来，叫一下 window.__bgTick()。
// ⚠️壳不判断「谁想说话」，一个字都不写——那套判断只许有一份，在 js/app.js 里。
//    站内怎么改都不用动壳，改了壳反而会变成两处各长各的。
//
// 跟 iOS 那边的差别：安卓这条稳得多。系统允许最短 15 分钟一次、app 关着照样跑、
// 不依赖 Google 服务（国内手机也行）。代价是每轮要把页面整个装一遍，比 iOS 费电费流量。
class TickWorker(ctx: Context, params: WorkerParameters) : CoroutineWorker(ctx, params) {

  override suspend fun doWork(): Result = withContext(Dispatchers.Main) {
    suspendCancellableCoroutine { cont ->
      // ⚠️别用 v.postDelayed：这个 WebView 从来没挂进界面，View 的 postDelayed 会把任务
      //    排进 mRunQueue，等 attach 到窗口才跑——而它永远不会 attach，于是回调永远不来。
      //    用主线程 Handler，跟 View 挂没挂上无关。
      val hand = Handler(Looper.getMainLooper())
      var web: WebView? = null
      var finished = false
      val finish = {
        if (!finished) {
          finished = true
          try { web?.destroy() } catch (e: Exception) {}
          if (cont.isActive) cont.resume(Result.success())
        }
      }

      try {
        val w = WebView(applicationContext)
        web = w
        w.settings.javaScriptEnabled = true
        w.settings.domStorageEnabled = true
        w.settings.databaseEnabled = true
        w.settings.mediaPlaybackRequiresUserGesture = true
        w.webViewClient = object : WebViewClient() {
          override fun onPageFinished(v: WebView, url: String) {
            // 页面装完 ≠ app 跑起来了：站内还要灌文字库、挂组件，__bgTick 才会出现。
            // 给它 12 秒，然后叫；叫不动（还在门外、没装好）就直接收工，不空等。
            hand.postDelayed({
              if (finished) return@postDelayed
              v.evaluateJavascript("(window.__bgTick && window.__bgTick()) ? 1 : 0") { r ->
                if (r?.trim() != "1") { finish(); return@evaluateJavascript }
                // tick 自己立刻返回，真正的活在里面异步跑。留一段时间把模型那一枪打完、
                // 通知发出去，再拆掉这个 WebView。
                hand.postDelayed({ finish() }, 40000)
              }
            }, 12000)
          }
        }
        w.loadUrl(HOME)
        // 兜底：装不上、没网、卡住，90 秒无论如何收工，别让 Worker 一直挂着
        hand.postDelayed({ finish() }, 90000)
      } catch (e: Exception) {
        finish()
      }

      cont.invokeOnCancellation { finish() }
    }
  }
}
