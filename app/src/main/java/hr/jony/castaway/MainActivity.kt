package hr.jony.castaway

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.app.WallpaperManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.os.Build
import android.os.Bundle
import android.os.Looper
import android.view.Gravity
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class MainActivity : Activity() {
    private lateinit var status: TextView

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val pad = (20 * resources.displayMetrics.density).toInt()
        val col = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(pad, pad * 2, pad, pad)
            setBackgroundColor(0xFF0A1A3A.toInt())
        }
        fun text(t: String, size: Float, bold: Boolean = false) = TextView(this).apply {
            text = t; textSize = size; setTextColor(0xFFFFFFFF.toInt()); gravity = Gravity.START
            if (bold) setTypeface(typeface, android.graphics.Typeface.BOLD)
            setPadding(0, pad / 2, 0, pad / 2)
        }
        col.addView(text("🌴 Jony Castaway", 28f, true))
        col.addView(text("Živa pozadina: Johnny na otoku sa stvarnim vremenom, danom/noći, blagdanima i SOS znakom kad je baterija ispod 15%.", 15f))
        col.addView(Button(this).apply {
            text = "1) Dopusti lokaciju (za vrijeme i sunce)"
            setOnClickListener { askLocation() }
        })
        col.addView(Button(this).apply {
            text = "2) Postavi kao pozadinu"
            setOnClickListener { setWallpaper() }
        })
        col.addView(Button(this).apply {
            text = "Osvježi lokaciju"
            setOnClickListener { refreshLocation() }
        })
        status = text("", 14f)
        col.addView(status)
        col.addView(text("Savjet: dodirni pozadinu na početnom ekranu — Johnny će nešto reći.", 13f))
        setContentView(ScrollView(this).apply { setBackgroundColor(0xFF0A1A3A.toInt()); addView(col) })
        if (hasPerm()) refreshLocation()
        showStatus()
    }

    private fun hasPerm() =
        checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED ||
            checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED

    private fun askLocation() {
        if (hasPerm()) { refreshLocation(); return }
        requestPermissions(arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION), 1)
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (hasPerm()) refreshLocation()
        showStatus()
    }

    private fun setWallpaper() {
        try {
            startActivity(Intent(WallpaperManager.ACTION_CHANGE_LIVE_WALLPAPER).putExtra(
                WallpaperManager.EXTRA_LIVE_WALLPAPER_COMPONENT,
                ComponentName(this, JonyWallpaperService::class.java)
            ))
        } catch (e: Exception) {
            startActivity(Intent(WallpaperManager.ACTION_LIVE_WALLPAPER_CHOOSER))
        }
    }

    private fun save(l: Location) {
        Store.saveLocation(this, l.latitude, l.longitude)
        showStatus()
    }

    @SuppressLint("MissingPermission")
    private fun refreshLocation() {
        if (!hasPerm()) { showStatus(); return }
        val lm = getSystemService(Context.LOCATION_SERVICE) as LocationManager
        lm.getProviders(true).mapNotNull { runCatching { lm.getLastKnownLocation(it) }.getOrNull() }
            .maxByOrNull { it.time }?.let { save(it) }
        val prov = when {
            lm.isProviderEnabled(LocationManager.NETWORK_PROVIDER) -> LocationManager.NETWORK_PROVIDER
            lm.isProviderEnabled(LocationManager.GPS_PROVIDER) -> LocationManager.GPS_PROVIDER
            else -> return
        }
        if (Build.VERSION.SDK_INT >= 30) {
            lm.getCurrentLocation(prov, null, mainExecutor) { loc -> if (loc != null) save(loc) }
        } else {
            @Suppress("DEPRECATION")
            lm.requestSingleUpdate(prov, object : LocationListener {
                override fun onLocationChanged(location: Location) { save(location) }
                @Deprecated("old API") override fun onStatusChanged(p: String?, s: Int, e: Bundle?) {}
                override fun onProviderEnabled(p: String) {}
                override fun onProviderDisabled(p: String) {}
            }, Looper.getMainLooper())
        }
    }

    private fun showStatus() {
        val loc = if (Store.hasLocation(this)) "%.3f, %.3f".format(Locale.US, Store.lat(this), Store.lon(this)) else "nije postavljena (koristi se Zagreb)"
        val t = Store.weatherTime(this)
        val w = if (t > 0) SimpleDateFormat("dd.MM. HH:mm", Locale.getDefault()).format(Date(t)) else "još nije dohvaćeno (dohvaća se kad se pozadina prikaže)"
        status.text = "Dopuštenje lokacije: ${if (hasPerm()) "da" else "ne"}\nLokacija: $loc\nZadnje vrijeme (Open-Meteo): $w"
    }

    override fun onResume() { super.onResume(); showStatus() }
}
