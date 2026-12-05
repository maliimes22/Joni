import { loadResources } from '../dgds/resource.mjs';
import { stopProcess } from '../dgds/scripting/process.mjs';
import Story from '../scrantic/story.mjs';
import { startRenderer, JC } from './render.mjs';
import { setWeather, W } from './weather.mjs';

window.JC = JC;
JC.setLocation = (lat, lon) => { JC.lat = lat; JC.lon = lon; };
JC.setBattery = (pct, charging) => { JC.battery = pct; JC.charging = !!charging; };
JC.setWeather = (j) => { try { setWeather(typeof j === 'string' ? JSON.parse(j) : j); } catch (e) { console.log('weather', e); } };

// Probni parametri u pregledniku: ?now=2026-12-24T18:00&lat=45.8&lon=16&weather=rain|snow|storm|fog&wind=40&battery=10
const q = new URLSearchParams(location.search);
if (q.get('now')) JC.offset = Date.parse(q.get('now')) - Date.now();
if (q.get('lat')) JC.setLocation(+q.get('lat'), +q.get('lon') || 15.98);
if (q.get('battery')) JC.setBattery(+q.get('battery'), false);
if (q.get('weather') || q.get('wind')) {
    const codes = { clear: 0, cloud: 3, rain: 63, snow: 73, storm: 95, fog: 45 };
    setWeather({ timezone: 'Europe/Zagreb', current: { temperature_2m: +(q.get('temp') || 12), weather_code: codes[q.get('weather') || 'clear'] ?? 0, wind_speed_10m: +(q.get('wind') || 5), wind_gusts_10m: +(q.get('wind') || 5) * 1.4, wind_direction_10m: 250, cloud_cover: 60 } });
}

(async () => {
    const [a, b] = await Promise.all([fetch('data/RESOURCE.MAP'), fetch('data/RESOURCE.001')]);
    const res = loadResources(await a.arrayBuffer(), await b.arrayBuffer());
    const resource = res.getResource('RESOURCE.001');
    const story = new Story(resource);
    window.JC_onSceneEnd = async () => { stopProcess(); await story.play(); };
    startRenderer();
    await story.play();
})();
