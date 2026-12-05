// Položaj sunca iz GPS koordinata i sata (NOAA aproksimacija, točnost ~1 min).
const R = Math.PI / 180;
export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function sunElevation(ms, lat, lon) {
    const n = ms / 86400000 + 2440587.5 - 2451545.0;
    const L = (280.46 + 0.9856474 * n) % 360;
    const g = ((357.528 + 0.9856003 * n) % 360) * R;
    const lam = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * R;
    const eps = (23.439 - 0.0000004 * n) * R;
    const dec = Math.asin(Math.sin(eps) * Math.sin(lam));
    const ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam));
    const gmst = (((18.697374558 + 24.06570982441908 * n) % 24) + 24) % 24;
    const ha0 = (gmst * 15 + lon) * R - ra;
    const ha = Math.atan2(Math.sin(ha0), Math.cos(ha0));
    const elev = Math.asin(Math.sin(lat * R) * Math.sin(dec) + Math.cos(lat * R) * Math.cos(dec) * Math.cos(ha)) / R;
    return { elev, ha };
}

export function skyPhase(ms, lat, lon) {
    const { elev, ha } = sunElevation(ms, lat, lon);
    return {
        elev, ha,
        day: smooth(-7, 3, elev),                       // 0 = noć ... 1 = dan
        glow: Math.exp(-Math.pow((elev - 1) / 6, 2)),   // zlatni sat oko izlaska/zalaska
        isNight: elev < -4,
        morning: Math.sin(ha) < 0,
    };
}
