package hr.jony.castaway

import android.content.Context

/** Sprema zadnju poznatu lokaciju i vrijeme (živa pozadina ne smije ovisiti o GPS-u u pozadini). */
object Store {
    private const val FILE = "jony"
    private fun p(c: Context) = c.getSharedPreferences(FILE, Context.MODE_PRIVATE)

    fun hasLocation(c: Context) = p(c).contains("lat")

    // zadano: Zagreb
    fun lat(c: Context) = p(c).getFloat("lat", 45.815f).toDouble()
    fun lon(c: Context) = p(c).getFloat("lon", 15.98f).toDouble()

    fun saveLocation(c: Context, lat: Double, lon: Double) {
        p(c).edit().putFloat("lat", lat.toFloat()).putFloat("lon", lon.toFloat()).apply()
    }

    fun weather(c: Context): String? = p(c).getString("weather", null)
    fun weatherTime(c: Context): Long = p(c).getLong("weather_t", 0L)

    fun saveWeather(c: Context, json: String) {
        p(c).edit().putString("weather", json).putLong("weather_t", System.currentTimeMillis()).apply()
    }
}
