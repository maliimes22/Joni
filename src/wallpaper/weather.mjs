// Open-Meteo JSON -> jednostavno stanje za efekte. (Dohvat radi Kotlin; JS samo tumači.)
export const W = {
    ok: false, code: 0, temp: null, wind: 0, dir: 270, cloud: 20,
    rain: 0, snow: 0, fog: 0, thunder: false, place: '', text: '',
};
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const windFactor = () => clamp((W.wind - 12) / 30, 0, 1);

const TEXT = (c) => {
    if (c === 0) return 'vedro';
    if (c <= 2) return 'djelomično oblačno';
    if (c === 3) return 'oblačno';
    if (c === 45 || c === 48) return 'magla';
    if (c >= 51 && c <= 57) return 'rosulja';
    if (c >= 61 && c <= 67) return 'kiša';
    if (c >= 71 && c <= 77) return 'snijeg';
    if (c >= 80 && c <= 82) return 'pljuskovi';
    if (c === 85 || c === 86) return 'snježni pljuskovi';
    if (c >= 95) return 'grmljavina';
    return '';
};

export function setWeather(j) {
    const c = (j && j.current) || {};
    const code = c.weather_code ?? 0;
    const precip = c.precipitation ?? 0;
    W.code = code;
    W.temp = c.temperature_2m ?? null;
    W.wind = Math.max(c.wind_speed_10m ?? 0, (c.wind_gusts_10m ?? 0) * 0.6);
    W.dir = c.wind_direction_10m ?? 270;
    W.cloud = c.cloud_cover ?? 20;
    const byCode = { 51: .25, 53: .3, 55: .4, 56: .3, 57: .4, 61: .4, 63: .65, 65: .9, 66: .5, 67: .9, 80: .45, 81: .7, 82: 1, 95: 1, 96: 1, 99: 1 };
    W.rain = byCode[code] ?? (precip > 0.1 ? clamp(0.2 + precip / 5, 0, 1) : 0);
    const snowBy = { 71: .4, 73: .7, 75: 1, 77: .4, 85: .6, 86: 1 };
    W.snow = snowBy[code] ?? ((c.snowfall ?? 0) > 0 ? 0.6 : 0);
    if (W.snow) W.rain = 0;
    W.fog = (code === 45 || code === 48) ? 0.6 : 0;
    W.thunder = code >= 95;
    const tz = (j && j.timezone) || '';
    W.place = tz.includes('/') ? tz.split('/').pop().replace(/_/g, ' ') : '';
    W.text = TEXT(code);
    W.ok = true;
}
