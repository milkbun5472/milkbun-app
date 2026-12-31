plugins {
  id("com.android.application")
  id("org.jetbrains.kotlin.android")
}

android {
  // ⚠️包名一旦上架就再也改不了（换名字＝另一个 app，老用户全部断档）。
  //   这个是先占位的，她回来确认了再定。
  namespace = "com.autumndrawer.qiuqiu"
  compileSdk = 35

  defaultConfig {
    applicationId = "com.autumndrawer.qiuqiu"
    minSdk = 26          // Android 8.0：再往下 WebView 太旧，站点的新写法撑不住
    targetSdk = 35
    versionCode = 1
    versionName = "1.0"
  }

  // 正式签名：钥匙和密码都只在这台机器上（~/.gradle/gradle.properties），不进仓库。
  // ⚠️这把钥匙丢了就永远发不了更新包——用户只能卸载重装，等于数据全没。
  //   配不齐就退回 debug 签名，让编译照常过（CI、别人 clone 下来都不至于卡死），
  //   但那种包只能自己试，不许发出去。
  val ksPath = (project.findProperty("QIUQIU_STORE_FILE") as String?)?.trim().orEmpty()
  val ksReady = ksPath.isNotEmpty() && file(ksPath).exists()
  if (ksReady) {
    signingConfigs.create("release") {
      storeFile = file(ksPath)
      storePassword = project.findProperty("QIUQIU_STORE_PASSWORD") as String?
      keyAlias = (project.findProperty("QIUQIU_KEY_ALIAS") as String?) ?: "qiuqiu"
      keyPassword = (project.findProperty("QIUQIU_KEY_PASSWORD") as String?)
        ?: (project.findProperty("QIUQIU_STORE_PASSWORD") as String?)
    }
  }

  buildTypes {
    release {
      // 壳里只有一个 Activity，没东西可混淆；关掉省得把 WebView 的接口名改坏
      isMinifyEnabled = false
      signingConfig = signingConfigs.getByName(if (ksReady) "release" else "debug")
    }
  }
  compileOptions {
    sourceCompatibility = JavaVersion.VERSION_17
    targetCompatibility = JavaVersion.VERSION_17
  }
  kotlinOptions { jvmTarget = "17" }
}

dependencies {
  implementation("androidx.appcompat:appcompat:1.7.0")
  // 后台定期把站内那一轮叫起来（见 TickWorker.kt）
  implementation("androidx.work:work-runtime-ktx:2.9.1")
}
