package hr.jony.castaway

import android.Manifest
import android.annotation.SuppressLint
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.graphics.Canvas
import android.graphics.Color
import android.location.LocationManager
import android.net.Uri
import android.os.BatteryManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.service.wallpaper.WallpaperService
import android.view.MotionEvent
import android.view.SurfaceHolder
import android.view.View
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import java.io.ByteArrayInputStream
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import kotlin.concurrent.thread
import kotlin.math.abs

private const val HOST = "appassets.androidplatform.net"
private const val FRAME_MS = 40L          // ~25 fps
private const val RENDER_SCALE = 0.75f    // 1.0 = najoštrije, 0.6 = štedljivije
private const val REFRESH_MS = 30 * 60 * 1000L

/** WebView koji nije u prozoru: ručno ga "pričvrstimo" da Chromium crta i izvršava JS. */
class WallWebView(c: Context) : WebView(c) {
    fun fakeAttach() {
        try {
            onAttachedToWindow()
            onWindowVisibilityChanged(View.VISIBLE)
        } catch (e: Throwable) {
        }
    }
}

class JonyWallpaperService : WallpaperService() {

    override fun onCreateEngine(): Engine = JonyEngine()

    private fun mime(path: String): String = when (path.substringAfterLast('.', "").lowercase()) {
        "html" -> "text/html"
        "js", "mjs" -> "text/javascript"
        "json" -> "application/json"
        "png" -> "image/png"
        "ico" -> "image/x-icon"
        "css" -> "text/css"
        else -> "application/octet-stream"
    }

    /** Poslužuje src/ iz assets kao https://appassets.androidplatform.net/ (ES moduli i fetch rade). */
    private fun serveAsset(u: Uri): WebResourceResponse? {
        if (u.host != HOST) return null
        var p = (u.path ?: "/").trimStart('/')
        if (p.isEmpty()) p = "wallpaper.html"
        val headers = mapOf("Access-Control-Allow-Origin" to "*", "Cache-Control" to "no-cache")
        return try {
            WebResourceResponse(mime(p), "utf-8", 200, "OK", headers, assets.open(p))
        } catch (e: IOException) {
            WebResourceResponse("text/plain", "utf-8", 404, "Not Found", headers, ByteArrayInputStream(ByteArray(0)))
        }
    }

    inner class JonyEngine : Engine() {
        private val handler = Handler(Looper.getMainLooper())
        private var web: WallWebView? = null
        private var visible = false
        private var sw = 0
        private var sh = 0
        private var rw = 0
        private var rh = 0
        private var lastRefresh = 0L
        private var batteryLevel = 100
        private var charging = false
        private var downX = 0f
        private var downY = 0f
        private var downT = 0L

        private val batteryReceiver = object : BroadcastReceiver() {
            override fun onReceive(context: Context, intent: Intent) {
                readBattery(intent)
                pushState()
            }
        }

        private val ticker = object : Runnable {
            override fun run() {
                if (!visible) return
                drawFrame()
                if (System.currentTimeMillis() - lastRefresh > REFRESH_MS) refreshData()
                handler.postDelayed(this, FRAME_MS)
            }
        }

        override fun onCreate(surfaceHolder: SurfaceHolder) {
            super.onCreate(surfaceHolder)
            setTouchEventsEnabled(true)
            val filter = IntentFilter(Intent.ACTION_BATTERY_CHANGED)
            val sticky = if (Build.VERSION.SDK_INT >= 33) {
                registerReceiver(batteryReceiver, filter, Context.RECEIVER_NOT_EXPORTED)
            } else {
                registerReceiver(batteryReceiver, filter)
            }
            if (sticky != null) readBattery(sticky)
            createWeb()
        }

        private fun readBattery(i: Intent) {
            val level = i.getIntExtra(BatteryManager.EXTRA_LEVEL, -1)
            val scale = i.getIntExtra(BatteryManager.EXTRA_SCALE, 100)
            if (level >= 0 && scale > 0) batteryLevel = level * 100 / scale
            val st = i.getIntExtra(BatteryManager.EXTRA_STATUS, -1)
            charging = st == BatteryManager.BATTERY_STATUS_CHARGING || st == BatteryManager.BATTERY_STATUS_FULL
        }

        @SuppressLint("SetJavaScriptEnabled")
        private fun createWeb() {
            val wv = WallWebView(applicationContext)
            wv.setBackgroundColor(Color.BLACK)
            wv.settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                allowFileAccess = false
                allowContentAccess = false
                mediaPlaybackRequiresUserGesture = true
                cacheMode = WebSettings.LOAD_DEFAULT
            }
            wv.webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                    serveAsset(request.url)

                override fun onPageFinished(view: WebView, url: String) {
                    pushState()
                    handler.postDelayed({ pushState() }, 2500)
                }
            }
            wv.loadUrl("https://$HOST/wallpaper.html")
            web = wv
        }

        override fun onSurfaceChanged(holder: SurfaceHolder, format: Int, width: Int, height: Int) {
            super.onSurfaceChanged(holder, format, width, height)
            sw = width
            sh = height
            rw = (width * RENDER_SCALE).toInt().coerceAtLeast(2)
            rh = (height * RENDER_SCALE).toInt().coerceAtLeast(2)
            web?.let {
                it.measure(
                    View.MeasureSpec.makeMeasureSpec(rw, View.MeasureSpec.EXACTLY),
                    View.MeasureSpec.makeMeasureSpec(rh, View.MeasureSpec.EXACTLY)
                )
                it.layout(0, 0, rw, rh)
                it.fakeAttach()
            }
        }

        override fun onVisibilityChanged(v: Boolean) {
            visible = v
            handler.removeCallbacks(ticker)
            if (v) {
                web?.onResume()
                web?.resumeTimers()
                pushState()
                handler.post(ticker)
            } else {
                web?.onPause()
                web?.pauseTimers()
            }
        }

        private var holdFired = false
        private val holdRunnable = Runnable {
            holdFired = true
            if (sw > 0 && sh > 0) web?.evaluateJavascript("window.JC&&JC.hold(${downX / sw},${downY / sh})", null)
        }

        override fun onTouchEvent(e: MotionEvent) {
            when (e.actionMasked) {
                MotionEvent.ACTION_DOWN -> {
                    downX = e.x; downY = e.y; downT = e.eventTime; holdFired = false
                    handler.postDelayed(holdRunnable, 650)
                }
                MotionEvent.ACTION_MOVE -> if (abs(e.x - downX) > 40 || abs(e.y - downY) > 40) handler.removeCallbacks(holdRunnable)
                MotionEvent.ACTION_CANCEL -> handler.removeCallbacks(holdRunnable)
                MotionEvent.ACTION_UP -> {
                    handler.removeCallbacks(holdRunnable)
                    if (!holdFired && sw > 0 && sh > 0 && abs(e.x - downX) < 40 && abs(e.y - downY) < 40 && e.eventTime - downT < 450) {
                        web?.evaluateJavascript("window.JC&&JC.tap(${e.x / sw},${e.y / sh})", null)
                    }
                }
            }
        }

        private fun drawFrame() {
            val wv = web ?: return
            if (rw <= 0 || sw <= 0) return
            val holder = surfaceHolder
            var c: Canvas? = null
            try {
                c = holder.lockCanvas()
                if (c != null) {
                    c.drawColor(Color.BLACK)
                    c.save()
                    c.scale(sw.toFloat() / rw, sh.toFloat() / rh)
                    wv.draw(c)
                    c.restore()
                }
            } catch (e: Exception) {
            } finally {
                if (c != null) try { holder.unlockCanvasAndPost(c) } catch (e: Exception) {}
            }
        }

        /** Šalje lokaciju, bateriju i zadnje vrijeme u JS. */
        private fun pushState() {
            val wv = web ?: return
            val ctx = applicationContext
            wv.evaluateJavascript(
                "window.JC&&(JC.setLocation(${Store.lat(ctx)},${Store.lon(ctx)}),JC.setBattery($batteryLevel,$charging));",
                null
            )
            val w = Store.weather(ctx)
            if (w != null && w.startsWith("{")) wv.evaluateJavascript("window.JC&&JC.setWeather($w);", null)
        }

        @SuppressLint("MissingPermission")
        private fun refreshData() {
            lastRefresh = System.currentTimeMillis()
            val ctx = applicationContext
            // GPS/mreža: zadnja poznata lokacija (ako je dopuštena); inače ona spremljena iz aplikacije
            val granted = ctx.checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED ||
                ctx.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
            if (granted) {
                try {
                    val lm = ctx.getSystemService(Context.LOCATION_SERVICE) as LocationManager
                    lm.getProviders(true).mapNotNull { runCatching { lm.getLastKnownLocation(it) }.getOrNull() }
                        .maxByOrNull { it.time }
                        ?.let { Store.saveLocation(ctx, it.latitude, it.longitude) }
                } catch (e: Exception) {
                }
            }
            val lat = Store.lat(ctx)
            val lon = Store.lon(ctx)
            thread(name = "jony-weather") {
                try {
                    val url = "https://api.open-meteo.com/v1/forecast?latitude=$lat&longitude=$lon" +
                        "&current=temperature_2m,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m," +
                        "wind_gusts_10m,precipitation,rain,showers,snowfall,is_day&timezone=auto"
                    val con = URL(url).openConnection() as HttpURLConnection
                    con.connectTimeout = 10000
                    con.readTimeout = 10000
                    val body = con.inputStream.bufferedReader().use { it.readText() }
                    con.disconnect()
                    if (body.startsWith("{")) {
                        Store.saveWeather(ctx, body)
                        handler.post { pushState() }
                    }
                } catch (e: Exception) {
                    // ponovi za ~5 min
                    lastRefresh = System.currentTimeMillis() - REFRESH_MS + 5 * 60 * 1000L
                }
            }
        }

        override fun onDestroy() {
            super.onDestroy()
            visible = false
            handler.removeCallbacksAndMessages(null)
            try { unregisterReceiver(batteryReceiver) } catch (e: Exception) {}
            web?.destroy()
            web = null
        }
    }
}
