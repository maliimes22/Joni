import { skyPhase, smooth } from './solar.mjs';
import { W, windFactor } from './weather.mjs';
import { getHolidays } from './holidays.mjs';
import { JOKES, pick } from './jokes.mjs';
import { createInteract } from './interact.mjs';
let I = null;

const HZ = 150; // horizont u originalnoj slici (y)
export const JC = {
    lat: 45.815, lon: 15.98, battery: 100, charging: false, offset: 0,
    force: {}, bubble: null, firstRun: Date.now(),
};
const now = () => Date.now() + JC.offset;
const lerp = (a, b, t) => a + (b - a) * t;
const lc = (A, B, t) => [lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t)];
const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

let view, vc, main, spr, up, uc, snap, sc;
let S = { s: 1, ox: 0, oy: 0, dpr: 1, w: 0, h: 0, k: 2 };
let nightFlag = false, fadeT = -1, lastT = 0, phase = skyPhase(Date.now(), 45.8, 16);
window.JC_isNight = () => nightFlag;

const X = (x) => S.ox + x * S.s, Y = (y) => S.oy + y * S.s;

function layout() {
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const w = Math.round(innerWidth * dpr), h = Math.round(innerHeight * dpr);
    if (view.width !== w || view.height !== h) { view.width = w; view.height = h; }
    const s = Math.min(w / 640, h / 480 * 1.0);
    S = { s, ox: (w - 640 * s) / 2, oy: h * 0.30, dpr, w, h, k: Math.min(4, Math.max(1, Math.ceil(s))) };
    if (S.oy + 480 * s > h) S.oy = h - 480 * s;
    if (up.width !== 640 * S.k) { up.width = 640 * S.k; up.height = 480 * S.k; snap.width = up.width; snap.height = up.height; }
}

// ---------- nebo i more ----------
function skyColors() {
    const p = phase, night = [[0, 0, 22], [0, 0, 168], [0, 0, 168]];
    const day = [[22, 104, 214], [78, 160, 240], [165, 222, 255]];
    const gold = [[40, 50, 120], [190, 90, 110], [255, 178, 72]];
    const gAmt = p.glow * smooth(0.05, 0.35, p.day);
    const gray = [125, 135, 148];
    return night.map((n, i) => {
        let c = lc(n, day[i], p.day);
        c = lc(c, gold[i], gAmt);
        const over = Math.max(W.cloud / 100 * 0.55, W.rain * 0.7, W.snow * 0.5) * p.day;
        c = lc(c, gray, over);
        return c;
    });
}

const stars = Array.from({ length: 150 }, () => ({ x: Math.random(), y: Math.random(), r: Math.random() * 1.4 + 0.4, p: Math.random() * 6 }));
const clouds = Array.from({ length: 7 }, (_, i) => ({ x: Math.random(), y: 0.04 + Math.random() * 0.2, sc: 0.7 + Math.random() * 0.9, sp: 0.004 + Math.random() * 0.01, on: i / 7 }));

function drawSky(t) {
    const c = vc, hz = Y(HZ), [top, mid, hor] = skyColors();
    const g = c.createLinearGradient(0, 0, 0, hz);
    g.addColorStop(0, rgb(top)); g.addColorStop(Math.min(0.95, S.oy / hz), rgb(mid)); g.addColorStop(1, rgb(hor));
    c.fillStyle = g; c.fillRect(0, 0, S.w, hz + 2);
    // zvijezde
    const sa = 1 - smooth(0, 0.6, phase.day);
    if (sa > 0.02) {
        c.fillStyle = '#fff';
        for (const st of stars) {
            c.globalAlpha = sa * (0.45 + 0.55 * Math.sin(t / 700 + st.p) ** 2);
            c.beginPath(); c.arc(st.x * S.w, st.y * hz * 0.98, st.r * S.dpr, 0, 6.3); c.fill();
        }
        c.globalAlpha = 1;
    }
    // sunce
    if (phase.elev > -4) {
        const fx = 0.5 + 0.46 * Math.max(-1, Math.min(1, phase.ha / 1.6));
        const arc = Math.max(0, Math.min(1, phase.elev / 60));
        const sx = fx * S.w, sy = hz - arc * (hz - S.h * 0.08), r = S.w * 0.055;
        const col = lc([255, 120, 50], [255, 250, 220], smooth(0, 25, phase.elev));
        const m = I ? I.sunMod(t) : { kx: 1, ky: 1, dy: 0, gk: 1 };
        const rg = c.createRadialGradient(sx, sy, r * 0.2, sx, sy, r * 4.2);
        rg.addColorStop(0, rgb(col, 0.9 * m.gk)); rg.addColorStop(0.25, rgb(col, 0.28 * m.gk)); rg.addColorStop(1, rgb(col, 0));
        c.fillStyle = rg; c.fillRect(sx - r * 4.2, sy - r * 4.2, r * 8.4, r * 8.4);
        c.save(); c.translate(sx, sy + m.dy * r); c.scale(m.kx, m.ky); c.fillStyle = rgb(col); c.beginPath(); c.arc(0, 0, r, 0, 6.3); c.fill(); c.restore();
        if (I) I.sunOverlay(c, sx, sy, r, t);
    } else if (I) I.sunOverlay(null);
    // oblaci iznad originalne scene (veći format ekrana)
    const n = 2 + Math.round(W.cloud / 100 * 5);
    for (let i = 0; i < n; i++) {
        const cl = clouds[i], x = ((cl.x + t / 1000 * cl.sp) % 1.3 - 0.15) * S.w, y = cl.y * S.oy * 1.2 + S.h * 0.02;
        const base = lc([255, 255, 255], [255, 190, 150], phase.glow * 0.7);
        const col = lc([60, 70, 110], base, phase.day);
        const dark = W.rain > 0 || W.thunder ? 0.7 : 1;
        const a = lerp(0.22, 0.8, phase.day) * dark;
        for (let k = 0; k < 6; k++) {
            const rr = (22 + (k % 3) * 9) * S.dpr * cl.sc;
            const gx = x + (k - 2.5) * rr * 0.75, gy = y + Math.sin(k * 1.7) * rr * 0.25;
            const rg = c.createRadialGradient(gx, gy, 0, gx, gy, rr);
            rg.addColorStop(0, rgb(col, a)); rg.addColorStop(1, rgb(col, 0));
            c.fillStyle = rg; c.fillRect(gx - rr, gy - rr, rr * 2, rr * 2);
        }
    }
}

let edge = null, edgeN = 0;
function sampleEdge() { // stvarna boja donjeg ruba scene -> bešavni prijelaz
    try {
        const d = main.getContext('2d').getImageData(0, 470, 70, 10).data; let r = 0, g = 0, b = 0, n = 0;
        for (let i = 0; i < d.length; i += 4) if (d[i + 3]) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
        if (n > 50) edge = [r / n, g / n, b / n];
    } catch (e) { /* ignore */ }
}
function drawSea(t) {
    const c = vc, y0 = Y(480) - 1;
    if (y0 >= S.h) return;
    if (edgeN++ % 15 === 0) sampleEdge();
    let near = edge || lc([25, 25, 100], [0, 0, 127], phase.day);
    if (!nightFlag && edge) near = lc(near, [10, 20, 70], (1 - phase.day) * 0.55);
    const deep = [near[0] * 0.3, near[1] * 0.3, near[2] * 0.45];
    const g = c.createLinearGradient(0, y0, 0, S.h);
    g.addColorStop(0, rgb(near)); g.addColorStop(1, rgb(deep));
    c.fillStyle = g; c.fillRect(0, y0, S.w, S.h - y0);
    // zlatni odsjaj
    if (phase.glow > 0.1 && phase.day > 0.05) { c.fillStyle = rgb([255, 170, 80], 0.12 * phase.glow); c.fillRect(0, y0, S.w, (S.h - y0) * 0.5); }
    // valovi (vektorski, glatki pri svakoj rezoluciji)
    c.lineWidth = S.dpr * 1.2; c.lineCap = 'round';
    const lines = 16, hh = S.h - y0;
    for (let i = 0; i < lines; i++) {
        const f = (i + 1) / lines, y = y0 + hh * (f * f), amp = (2 + 8 * f) * S.dpr, len = (60 + 160 * f) * S.dpr;
        c.strokeStyle = `rgba(190,215,255,${(0.07 + 0.12 * f) * (0.4 + 0.6 * phase.day)})`;
        c.beginPath();
        for (let x = -len; x < S.w + len; x += 14 * S.dpr) {
            const yy = y + Math.sin(x / len * 6.28 + t / (900 - 300 * f) + i) * amp * 0.5;
            x === -len ? c.moveTo(x, yy) : c.lineTo(x, yy);
        }
        c.stroke();
    }
    // mjesečeva staza noću
    if (phase.day < 0.3) {
        const a = (0.3 - phase.day) * 0.35;
        for (let i = 0; i < 40; i++) {
            const f = i / 40, y = y0 + hh * f, w = (14 + 110 * f) * S.dpr * (0.6 + 0.4 * Math.sin(t / 400 + i));
            c.fillStyle = `rgba(230,235,255,${a * (1 - f * 0.5)})`; c.fillRect(S.w * 0.27 - w / 2, y, w, 2 * S.dpr);
        }
    }
}

// ---------- scena (originalni pikseli, 'sharp-bilinear') ----------
function drawScene() {
    const k = S.k, scn = window.JC_scene || { island: 1, posX: 288 };
    uc.imageSmoothingEnabled = false;
    uc.clearRect(0, 0, up.width, up.height);
    uc.drawImage(main, 0, 0, 640 * k, 480 * k);
    const jr = I && I.johnnyRect();
    if (jr) { // Johnnyja crta efekt interakcije; original maskiramo
        uc.save(); uc.beginPath(); uc.rect(0, 0, 640 * k, 480 * k); uc.rect(jr.x * k, jr.y * k, jr.w * k, jr.h * k); uc.clip('evenodd');
        uc.drawImage(spr, 0, 0, 640 * k, 480 * k); uc.restore();
    } else uc.drawImage(spr, 0, 0, 640 * k, 480 * k);
    if (scn.island && !nightFlag) { // zalazak/izlazak/sumrak boje preko dnevne slike
        uc.globalCompositeOperation = 'source-atop';
        const dark = (1 - phase.day) * 0.55;
        if (dark > 0.01) { uc.fillStyle = rgb([10, 20, 70], dark); uc.fillRect(0, 0, up.width, up.height); }
        const gl = phase.glow * smooth(0.05, 0.4, phase.day) * 0.28;
        if (gl > 0.01) { uc.fillStyle = rgb([255, 150, 70], gl); uc.fillRect(0, 0, up.width, up.height); }
        uc.globalCompositeOperation = 'source-over';
    }
    vc.imageSmoothingEnabled = true; vc.imageSmoothingQuality = 'high';
    if (!scn.island) { vc.fillStyle = '#000'; vc.fillRect(0, 0, S.w, S.h); }
    vc.drawImage(up, S.ox, S.oy, 640 * S.s, 480 * S.s);
    if (fadeT >= 0) { // meki prijelaz dan <-> noć
        const a = 1 - (performance.now() - fadeT) / 2500;
        if (a <= 0) fadeT = -1; else { vc.globalAlpha = a; vc.drawImage(snap, S.ox, S.oy, 640 * S.s, 480 * S.s); vc.globalAlpha = 1; }
    }
    return scn;
}

// ---------- vremenski efekti ----------
const drops = [], ripples = [], leaves = [], flakes = [];
let flash = 0, nextBolt = 0, bolt = null;
const wdir = () => (Math.sin((W.dir + 180) * Math.PI / 180) > 0 ? 1 : -1); // smjer puhanja

function fxRain(dt) {
    const target = Math.round(W.rain * 320);
    while (drops.length < target) drops.push({ x: Math.random() * S.w * 1.2 - S.w * 0.1, y: Math.random() * S.h, v: 0.9 + Math.random() * 0.7, l: 0.7 + Math.random() * 0.8 });
    drops.length = Math.min(drops.length, target);
    if (!target) return;
    const slant = wdir() * (0.12 + windFactor() * 0.45), c = vc;
    c.strokeStyle = `rgba(205,225,255,${phase.day < 0.3 ? 0.4 : 0.55})`; c.lineWidth = Math.max(1, S.dpr * 1.1); c.lineCap = 'round';
    c.beginPath();
    for (const d of drops) {
        const sp = d.v * S.h * 1.15 * dt, len = 22 * S.dpr * d.l;
        d.y += sp; d.x += slant * sp;
        if (d.y > S.h) {
            if (d.y - sp < S.h && d.x > 0 && d.x < S.w && Math.random() < 0.18 && ripples.length < 40 && S.h > Y(300)) ripples.push({ x: d.x, y: Y(260) + Math.random() * (S.h - Y(260)), r: 0, a: 0.5 });
            d.y = -len; d.x = Math.random() * S.w * 1.2 - S.w * 0.1;
        }
        c.moveTo(d.x, d.y); c.lineTo(d.x - slant * len, d.y - len);
    }
    c.stroke();
    for (let i = ripples.length - 1; i >= 0; i--) {
        const r = ripples[i]; r.r += dt * 26 * S.dpr; r.a -= dt * 0.9;
        if (r.a <= 0) { ripples.splice(i, 1); continue; }
        c.strokeStyle = `rgba(220,235,255,${r.a})`; c.lineWidth = S.dpr;
        c.beginPath(); c.ellipse(r.x, r.y, r.r, r.r * 0.35, 0, 0, 6.3); c.stroke();
    }
    c.fillStyle = `rgba(20,30,50,${0.16 * W.rain})`; c.fillRect(0, 0, S.w, S.h);
}

function fxThunder(dt, t) {
    if (!W.thunder) return;
    if (t > nextBolt) { nextBolt = t + 5000 + Math.random() * 9000; flash = 1; bolt = []; let x = S.w * (0.15 + Math.random() * 0.7), y = 0; while (y < Y(190)) { bolt.push([x, y]); x += (Math.random() - 0.5) * 60 * S.dpr; y += (14 + Math.random() * 26) * S.dpr; } }
    if (flash > 0) {
        const c = vc;
        c.fillStyle = `rgba(235,240,255,${flash * 0.55})`; c.fillRect(0, 0, S.w, S.h);
        if (bolt) { c.strokeStyle = `rgba(255,255,255,${flash})`; c.lineWidth = 3 * S.dpr; c.beginPath(); bolt.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.stroke(); }
        flash -= dt * 2.2;
    }
}

function fxLeaves(dt, t) {
    const wf = windFactor(), target = Math.round(wf * 26), dir = wdir();
    while (leaves.length < target) leaves.push(newLeaf(dir, true));
    leaves.length = Math.min(leaves.length, Math.max(target, 0));
    const c = vc;
    for (const l of leaves) {
        l.x += dir * (0.35 + wf * 0.8) * S.w * l.sp * dt; l.y += (Math.sin(t / 500 + l.ph) * 0.05 + 0.025) * S.h * dt * l.sp; l.rot += l.vr * dt;
        if ((dir > 0 && l.x > S.w + 40) || (dir < 0 && l.x < -40) || l.y > S.h) Object.assign(l, newLeaf(dir, false));
        c.save(); c.translate(l.x, l.y); c.rotate(l.rot); c.fillStyle = l.col; c.beginPath();
        const z = l.z * S.dpr; c.moveTo(-z, 0); c.quadraticCurveTo(0, -z * 0.7, z, 0); c.quadraticCurveTo(0, z * 0.7, -z, 0); c.fill();
        c.strokeStyle = 'rgba(40,60,20,.5)'; c.lineWidth = S.dpr * 0.7; c.beginPath(); c.moveTo(-z, 0); c.lineTo(z, 0); c.stroke(); c.restore();
    }
    if (wf > 0.5) { // crte naleta vjetra
        c.strokeStyle = 'rgba(255,255,255,.18)'; c.lineWidth = S.dpr;
        for (let i = 0; i < 5; i++) { const y = ((t / 3000 + i * 0.21) % 1) * S.h, x = (((t / 900 * dir + i * 0.37) % 1) + 1) % 1 * S.w; c.beginPath(); c.moveTo(x, y); c.lineTo(x - dir * 90 * S.dpr, y + 4 * S.dpr); c.stroke(); }
    }
}
const LEAF = ['#4caf3a', '#6cbf3c', '#c9b72e', '#d98a1f', '#3f9a39'];
function newLeaf(dir, any) { return { x: any ? Math.random() * S.w : (dir > 0 ? -30 : S.w + 30), y: Math.random() * S.h * 0.85, sp: 0.6 + Math.random() * 0.9, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 8, z: 6 + Math.random() * 7, ph: Math.random() * 6, col: LEAF[Math.floor(Math.random() * LEAF.length)] }; }

function fxSnow(dt, t, amount) {
    const target = Math.round(amount * 200);
    while (flakes.length < target) flakes.push({ x: Math.random() * S.w, y: Math.random() * S.h, z: 1 + Math.random() * 2.5, ph: Math.random() * 6 });
    flakes.length = Math.min(flakes.length, target);
    const c = vc; c.fillStyle = 'rgba(255,255,255,.85)';
    for (const f of flakes) {
        f.y += (0.05 + f.z * 0.02) * S.h * dt; f.x += (Math.sin(t / 900 + f.ph) * 8 + windFactor() * wdir() * 60) * S.dpr * dt;
        if (f.y > S.h) { f.y = -5; f.x = Math.random() * S.w; } if (f.x > S.w + 5) f.x = -5; if (f.x < -5) f.x = S.w + 5;
        c.beginPath(); c.arc(f.x, f.y, f.z * S.dpr * 0.9, 0, 6.3); c.fill();
    }
}

function fxFog() {
    if (!W.fog) return;
    const g = vc.createLinearGradient(0, Y(120), 0, Y(480)); g.addColorStop(0, 'rgba(225,232,240,0)'); g.addColorStop(0.5, `rgba(225,232,240,${W.fog * 0.6})`); g.addColorStop(1, 'rgba(225,232,240,0.1)');
    vc.fillStyle = g; vc.fillRect(0, Y(120), S.w, Y(480) - Y(120));
    vc.fillStyle = `rgba(225,232,240,${W.fog * 0.18})`; vc.fillRect(0, 0, S.w, S.h);
}

// ---------- blagdani ----------
const bursts = [], bats = [], hearts = [];
let nextBurst = 0;
function poly(c, pts, fill) { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(X(p[0]), Y(p[1])) : c.moveTo(X(p[0]), Y(p[1]))); c.closePath(); c.fillStyle = fill; c.fill(); }
function circ(c, x, y, r, fill) { c.beginPath(); c.arc(X(x), Y(y), r * S.s, 0, 6.3); c.fillStyle = fill; c.fill(); }
function ell(c, x, y, rx, ry, fill, rot = 0) { c.beginPath(); c.ellipse(X(x), Y(y), rx * S.s, ry * S.s, rot, 0, 6.3); c.fillStyle = fill; c.fill(); }

function decoXmas(c, P, t, hat) {
    const cx = P + 166, cy = 148;
    for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283, x = cx + Math.cos(a) * 62, y = cy + Math.sin(a) * 30; const on = Math.sin(t / 300 + i * 1.3) > -0.3; circ(c, x, y, 2.6, on ? ['#ff3b30', '#ffd60a', '#34c759', '#4aa3ff'][i % 4] : 'rgba(80,80,80,.6)'); }
    if (hat) {
        poly(c, [[cx - 22, 118], [cx + 22, 118], [cx + 6, 78], [cx + 16, 84]], '#d62828'); ell(c, cx, 118, 26, 6, '#fff'); circ(c, cx + 16, 84, 6, '#fff');
        ell(c, P + 100, 326, 12, 8, '#d62828'); ell(c, P + 100, 322, 12, 2, '#ffd60a'); ell(c, P + 125, 329, 10, 7, '#2a9d4a'); ell(c, P + 125, 326, 2, 7, '#ffd60a');
    }
}
function decoLights(c, P, t) { decoXmas(c, P, t, false); }
function decoNikola(c, P) { poly(c, [[P + 92, 308], [P + 104, 308], [P + 104, 326], [P + 114, 326], [P + 114, 334], [P + 92, 334]], '#7a3b12'); circ(c, P + 98, 306, 3.5, '#ffd60a'); circ(c, P + 106, 304, 3.5, '#ff6b6b'); circ(c, P + 102, 300, 3.5, '#4aa3ff'); }
function decoWheat(c, P, t) { ell(c, P + 100, 330, 18, 6, '#d9d3c3'); for (let i = 0; i < 14; i++) { const x = P + 88 + i * 2.6, h = 8 + (i * 7 % 6); c.strokeStyle = '#4fbf3a'; c.lineWidth = 1.4 * S.s; c.beginPath(); c.moveTo(X(x), Y(328)); c.lineTo(X(x + Math.sin(t / 900 + i) * 1.5), Y(328 - h)); c.stroke(); } }
function decoEggs(c, P) { const cols = ['#ff6b6b', '#ffd60a', '#4aa3ff', '#9b5de5', '#34c759']; [[60, 322], [95, 331], [130, 325], [200, 329], [240, 322]].forEach(([x, y], i) => { ell(c, P + x, y, 5, 6.5, cols[i]); c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = S.s; c.beginPath(); c.moveTo(X(P + x - 5), Y(y)); c.lineTo(X(P + x + 5), Y(y)); c.stroke(); }); }
function decoFlag(c, P, t) { const bx = P + 70, by = 300; c.strokeStyle = '#5b3a1e'; c.lineWidth = 2 * S.s; c.beginPath(); c.moveTo(X(bx), Y(by + 20)); c.lineTo(X(bx), Y(by - 42)); c.stroke(); for (let i = 0; i < 24; i++) { const w = Math.sin(t / 250 + i * 0.4) * 2; ['#ff0000', '#fff', '#0b3dbf'].forEach((col, r) => { c.fillStyle = col; c.fillRect(X(bx + 1 + i), Y(by - 42 + r * 5 + w), S.s + 0.5, 5 * S.s); }); } for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) { c.fillStyle = (a + b) % 2 ? '#fff' : '#ff0000'; c.fillRect(X(bx + 9 + a * 2.2), Y(by - 38 + b * 2.2 + Math.sin(t / 250 + 10 * 0.4) * 2), 2.3 * S.s, 2.3 * S.s); } }
function decoBunting(c, P, t) { const a = [P + 40, 250], b = [P + 166, 140]; c.strokeStyle = 'rgba(40,40,40,.7)'; c.lineWidth = S.s; c.beginPath(); c.moveTo(X(a[0]), Y(a[1])); c.quadraticCurveTo(X((a[0] + b[0]) / 2), Y(a[1] + 30), X(b[0]), Y(b[1])); c.stroke(); for (let i = 1; i < 10; i++) { const f = i / 10, x = lerp(a[0], b[0], f), y = (1 - f) * (1 - f) * a[1] + 2 * f * (1 - f) * (a[1] + 30 + 0) + f * f * b[1]; poly(c, [[x - 4, y], [x + 4, y], [x, y + 9 + Math.sin(t / 300 + i)]], ['#ff6b6b', '#ffd60a', '#4aa3ff', '#34c759'][i % 4]); } }
function decoCandles(c, P, t) { for (let i = 0; i < 4; i++) { const x = P + 70 + i * 18, y = 326 + (i % 2) * 4; c.fillStyle = '#f2eee0'; c.fillRect(X(x - 2), Y(y - 9), 4 * S.s, 9 * S.s); const fl = 0.8 + 0.2 * Math.sin(t / 120 + i * 2); const g = vc.createRadialGradient(X(x), Y(y - 12), 0, X(x), Y(y - 12), 12 * S.s); g.addColorStop(0, `rgba(255,200,90,${0.7 * fl})`); g.addColorStop(1, 'rgba(255,200,90,0)'); vc.fillStyle = g; vc.fillRect(X(x - 14), Y(y - 26), 28 * S.s, 28 * S.s); ell(c, x, y - 12, 1.6, 3 * fl, '#ffb020'); } }
function decoTulips(c, P, t) { ['#ff5d8f', '#ffb703', '#ff5d8f', '#c77dff'].forEach((col, i) => { const x = P + 70 + i * 16, y = 330, sw = Math.sin(t / 700 + i) * 1.2; c.strokeStyle = '#2a9d4a'; c.lineWidth = 1.6 * S.s; c.beginPath(); c.moveTo(X(x), Y(y)); c.lineTo(X(x + sw), Y(y - 14)); c.stroke(); ell(c, x + sw, y - 16, 4, 5, col); }); }
function decoHalloween(c, P, t) {
    const g = vc.createRadialGradient(X(P + 100), Y(318), 0, X(P + 100), Y(318), 40 * S.s); g.addColorStop(0, `rgba(255,140,0,${0.5 + 0.15 * Math.sin(t / 150)})`); g.addColorStop(1, 'rgba(255,140,0,0)'); vc.fillStyle = g; vc.fillRect(X(P + 55), Y(275), 90 * S.s, 90 * S.s);
    ell(c, P + 100, 322, 13, 10, '#f77f00'); c.strokeStyle = '#c85f00'; c.lineWidth = S.s; c.beginPath(); c.moveTo(X(P + 100), Y(312)); c.lineTo(X(P + 100), Y(332)); c.stroke(); poly(c, [[P + 98, 312], [P + 102, 312], [P + 104, 307], [P + 99, 309]], '#2a7d2e');
    poly(c, [[P + 93, 319], [P + 98, 319], [P + 95.5, 315]], '#2a1500'); poly(c, [[P + 102, 319], [P + 107, 319], [P + 104.5, 315]], '#2a1500'); poly(c, [[P + 94, 326], [P + 97, 324], [P + 100, 326], [P + 103, 324], [P + 106, 326], [P + 100, 329]], '#2a1500');
    if (bats.length < 7) bats.push({ x: Math.random() * S.w, y: S.h * (0.05 + Math.random() * 0.3), v: (0.05 + Math.random() * 0.1) * S.w, ph: Math.random() * 6, z: 8 + Math.random() * 8 });
    for (const b of bats) { b.x += b.v * 0.033; if (b.x > S.w + 30) b.x = -30; const y = b.y + Math.sin(t / 400 + b.ph) * 14 * S.dpr, f = Math.sin(t / 70 + b.ph) * 0.6, z = b.z * S.dpr; vc.fillStyle = '#15101c'; vc.beginPath(); vc.moveTo(b.x, y); vc.quadraticCurveTo(b.x - z * 0.7, y - z * (0.6 + f), b.x - z * 1.6, y); vc.quadraticCurveTo(b.x - z * 0.7, y - z * 0.1, b.x, y + z * 0.35); vc.quadraticCurveTo(b.x + z * 0.7, y - z * 0.1, b.x + z * 1.6, y); vc.quadraticCurveTo(b.x + z * 0.7, y - z * (0.6 + f), b.x, y); vc.fill(); }
}
function fxHearts(dt) {
    if (hearts.length < 14 && Math.random() < 0.08) hearts.push({ x: Math.random() * S.w, y: S.h * 0.75, v: 0.06 + Math.random() * 0.08, z: 8 + Math.random() * 14, ph: Math.random() * 6, a: 1 });
    for (let i = hearts.length - 1; i >= 0; i--) {
        const h = hearts[i]; h.y -= h.v * S.h * dt; h.a -= dt * 0.12; if (h.a <= 0) { hearts.splice(i, 1); continue; }
        const z = h.z * S.dpr, x = h.x + Math.sin(h.y / 60 + h.ph) * 12 * S.dpr; vc.fillStyle = `rgba(255,70,110,${h.a})`; vc.beginPath(); vc.moveTo(x, y2(h.y, z)); vc.bezierCurveTo(x - z, h.y - z * 0.4, x - z * 0.6, h.y - z, x, h.y - z * 0.45); vc.bezierCurveTo(x + z * 0.6, h.y - z, x + z, h.y - z * 0.4, x, y2(h.y, z)); vc.fill();
    }
}
const y2 = (y, z) => y + z * 0.5;
function fxFireworks(dt, t) {
    if (t > nextBurst) { nextBurst = t + 700 + Math.random() * 1400; const cx = S.w * (0.15 + Math.random() * 0.7), cy = S.h * (0.06 + Math.random() * 0.2), col = ['255,90,90', '255,215,70', '90,200,255', '120,255,160', '230,130,255'][Math.floor(Math.random() * 5)]; const n = 46; for (let i = 0; i < n; i++) { const a = i / n * 6.283, v = (0.12 + Math.random() * 0.12) * S.w; bursts.push({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, a: 1, col }); } }
    for (let i = bursts.length - 1; i >= 0; i--) { const p = bursts[i]; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += S.h * 0.06 * dt; p.vx *= 0.985; p.a -= dt * 0.7; if (p.a <= 0) { bursts.splice(i, 1); continue; } vc.fillStyle = `rgba(${p.col},${p.a})`; vc.beginPath(); vc.arc(p.x, p.y, 2.2 * S.dpr, 0, 6.3); vc.fill(); }
}

function drawHolidays(dt, t, scn, hol) {
    const P = scn.posX || 288, c = vc, have = (d) => hol.some((h) => h.deco === d);
    const on = scn.island ? (d, f) => have(d) && f(c, P, t) : () => 0;
    on('xmas', (a, b, tt) => decoXmas(a, b, tt, true)); on('lights', decoLights); on('nikola', decoNikola); on('wheat', decoWheat);
    on('eggs', decoEggs); on('flag', decoFlag); on('bunting', decoBunting); on('candles', decoCandles); on('tulips', decoTulips); on('halloween', decoHalloween);
    if (have('hearts')) fxHearts(dt);
    if (have('fireworks')) fxFireworks(dt, t);
    if (have('xmas') || have('nikola')) fxSnow(dt, t, W.snow ? W.snow : 0.35);
    if (have('halloween')) { c.fillStyle = 'rgba(255,110,0,.08)'; c.fillRect(0, 0, S.w, S.h); }
}

// ---------- baterija, događaji, HUD ----------
let ship = { x: -0.2, on: false, next: 20000 }, shark = { x: -0.3, on: false, next: 35000 };
function drawEvents(dt, t, scn) {
    if (!scn.island) return;
    const c = vc;
    if (!ship.on && t > ship.next) { ship.on = true; ship.x = -0.1; JC.say('Brod! Hej! ... Skrenuo je. Naravno.', 4500); }
    if (ship.on) { ship.x += dt * 0.012; const x = ship.x * S.w, y = Y(HZ + 3), z = 14 * S.s; c.fillStyle = phase.day > 0.3 ? '#2b2b3a' : '#05050a'; c.beginPath(); c.moveTo(x - z, y); c.lineTo(x + z, y); c.lineTo(x + z * 0.7, y + z * 0.45); c.lineTo(x - z * 0.7, y + z * 0.45); c.fill(); c.fillRect(x - z * 0.2, y - z * 0.6, z * 0.4, z * 0.6); if (ship.x > 1.1) { ship.on = false; ship.next = t + 90000 + Math.random() * 90000; } }
    if (I && I.sharkNow()) shark.next = 0;
    if (!shark.on && t > shark.next) { shark.on = true; shark.x = 1.1; }
    if (shark.on) { shark.x -= dt * 0.06; const x = shark.x * S.w, y = Y(420 + Math.sin(t / 500) * 3), z = 16 * S.s; c.fillStyle = '#5a6475'; c.beginPath(); c.moveTo(x - z, y); c.quadraticCurveTo(x - z * 0.2, y - z * 0.4, x - z * 0.1, y - z * 1.5); c.quadraticCurveTo(x + z * 0.3, y - z * 0.4, x + z * 0.9, y); c.fill(); c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = S.dpr * 1.5; c.beginPath(); c.moveTo(x + z, y + 2); c.quadraticCurveTo(x + z * 2.2, y + 6, x + z * 3.4, y + 1); c.stroke(); if (shark.x < -0.2) { shark.on = false; shark.next = t + 120000 + Math.random() * 120000; } }
}
function drawSOS(t, scn) {
    if (!scn.island || JC.battery >= 15 || JC.charging) return;
    const P = scn.posX, c = vc, blink = Math.sin(t / 260) > 0;
    c.strokeStyle = '#6b4423'; c.lineWidth = 2.5 * S.s; c.beginPath(); c.moveTo(X(P + 62), Y(334)); c.lineTo(X(P + 62), Y(300)); c.stroke();
    c.fillStyle = '#9c6b3a'; c.fillRect(X(P + 44), Y(292), 36 * S.s, 14 * S.s);
    c.fillStyle = blink ? '#ff2b2b' : '#7a1f1f'; c.font = `900 ${11 * S.s}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('SOS', X(P + 62), Y(299.5));
    if (blink) { const g = c.createRadialGradient(X(P + 62), Y(286), 0, X(P + 62), Y(286), 18 * S.s); g.addColorStop(0, 'rgba(255,40,40,.8)'); g.addColorStop(1, 'rgba(255,40,40,0)'); c.fillStyle = g; c.fillRect(X(P + 40), Y(264), 44 * S.s, 44 * S.s); }
    c.fillStyle = '#fff'; c.font = `700 ${7 * S.s}px sans-serif`; c.fillText(`${Math.round(JC.battery)}%`, X(P + 62), Y(345));
}
JC.say = (txt, ms = 5000) => { JC.bubble = { txt, until: performance.now() + ms }; };
JC.tap = (nx, ny) => {
    if (nx != null && I && I.tap(nx, ny)) return;
    jokeTap();
};
JC.hold = (nx, ny) => { if (I) I.hold(nx, ny); };
JC.dbg = { norm: (sx, sy) => [(S.ox + sx * S.s) / S.w, (S.oy + sy * S.s) / S.h], act: (n) => I && I.trigger(n) };
function jokeTap() {
    const hol = getHolidays(new Date(now())), p = [];
    if (JC.battery < 15 && !JC.charging) p.push(...JOKES.lowbat);
    if (W.thunder) p.push(...JOKES.storm); else if (W.rain) p.push(...JOKES.rain); if (W.snow) p.push(...JOKES.snow);
    if (windFactor() > 0.3) p.push(...JOKES.wind);
    if (W.temp != null && W.temp >= 30) p.push(...JOKES.hot); if (W.temp != null && W.temp <= 3) p.push(...JOKES.cold);
    if (phase.isNight) p.push(...JOKES.night);
    hol.forEach((h) => { const m = { ng: 'ng', fireworks: 'ng', xmas: 'xmas', lights: 'advent', nikola: 'nikola', wheat: 'barbara', eggs: 'uskrs', halloween: 'halloween', flag: 'flag', hearts: 'valentinovo' }[h.deco]; if (m) p.push(...JOKES[m]); });
    const n = Math.max(1, Math.floor((now() - JC.firstRun) / 86400000) + 1);
    const t = pick(p.length && Math.random() < 0.7 ? p : JOKES.generic);
    JC.say(t.replace('{n}', n).replace('{t}', Math.round(W.temp ?? 20)), 6000);
}
function rrect(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function drawBubble(scn) {
    const b = JC.bubble; if (!b || performance.now() > b.until) return;
    const c = vc, fs = 15 * S.dpr, maxW = S.w * 0.8; c.font = `600 ${fs}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    const words = b.txt.split(' '), lines = []; let line = '';
    for (const w of words) { const t2 = line ? line + ' ' + w : w; if (c.measureText(t2).width > maxW - 28 * S.dpr && line) { lines.push(line); line = w; } else line = t2; } lines.push(line);
    const w = Math.min(maxW, Math.max(...lines.map((l) => c.measureText(l).width)) + 28 * S.dpr), h = lines.length * fs * 1.3 + 20 * S.dpr;
    const cx = Math.min(S.w - w / 2 - 8, Math.max(w / 2 + 8, X((scn.posX || 288) + 150))), y = Math.max(S.h * 0.06, Y(60) - h);
    c.fillStyle = 'rgba(255,255,255,.95)'; rrect(c, cx - w / 2, y, w, h, 14 * S.dpr); c.fill();
    c.beginPath(); c.moveTo(cx - 8 * S.dpr, y + h - 1); c.lineTo(cx, y + h + 14 * S.dpr); c.lineTo(cx + 8 * S.dpr, y + h - 1); c.fill();
    c.fillStyle = '#111'; lines.forEach((l, i) => c.fillText(l, cx, y + 10 * S.dpr + (i + 0.65) * fs * 1.3));
}
function drawHUD(hol) {
    const c = vc, fs = 12 * S.dpr; c.textBaseline = 'middle'; c.textAlign = 'center'; c.font = `600 ${fs}px sans-serif`;
    const y = Y(480) + 26 * S.dpr, parts = [];
    if (W.ok) parts.push([W.place && `📍 ${W.place}`, W.temp != null && `${Math.round(W.temp)}°C`, W.text, windFactor() > 0.05 || W.wind > 8 ? `💨 ${Math.round(W.wind)} km/h` : ''].filter(Boolean).join(' · '));
    if (hol.length) parts.unshift('🎉 ' + hol.map((h) => h.name).join(' · '));
    parts.forEach((p, i) => { const w = c.measureText(p).width + 22 * S.dpr, yy = y + i * (fs * 2.1); c.fillStyle = 'rgba(0,0,0,.35)'; rrect(c, S.w / 2 - w / 2, yy - fs, w, fs * 2, fs); c.fill(); c.fillStyle = '#fff'; c.fillText(p, S.w / 2, yy); });
}

// ---------- glavna petlja ----------
let T0 = performance.now();
function frame() {
    setTimeout(frame, 1000 / (window.JC_FPS || 30));
    const t = performance.now(), dt = Math.min(0.1, (t - lastT) / 1000); lastT = t;
    layout();
    phase = JC.force.phase || skyPhase(now(), JC.lat, JC.lon);
    const wasNight = nightFlag, wantNight = phase.isNight, hyst = nightFlag ? phase.elev < -1.5 : phase.elev < -4;
    if (hyst !== wasNight) { nightFlag = hyst; sc.clearRect(0, 0, snap.width, snap.height); sc.drawImage(up, 0, 0); fadeT = t; }
    vc.clearRect(0, 0, S.w, S.h);
    const sh = I && I.shake(); vc.save(); if (sh) vc.translate(sh[0], sh[1]);
    drawSky(t); if (I) I.drawBehind(t, dt); drawSea(t);
    const scn = drawScene();
    if (I) I.draw(t, dt, scn);
    const hol = JC.force.holidays || getHolidays(new Date(now()));
    drawHolidays(dt, t, scn, hol);
    drawEvents(dt, t, scn);
    drawSOS(t, scn);
    fxFog();
    if (W.snow && !hol.some((h) => h.deco === 'xmas' || h.deco === 'nikola')) fxSnow(dt, t, W.snow); else if (!W.snow && !hol.some((h) => h.deco === 'xmas' || h.deco === 'nikola')) flakes.length = 0;
    fxRain(dt); fxThunder(dt, t); fxLeaves(dt, t);
    if (I) I.drawTop(t);
    vc.restore();
    drawBubble(scn); drawHUD(hol);
}
export function startRenderer() {
    view = document.getElementById('view'); vc = view.getContext('2d');
    main = document.getElementById('mainCanvas'); spr = document.getElementById('canvas');
    up = document.createElement('canvas'); uc = up.getContext('2d'); snap = document.createElement('canvas'); sc = snap.getContext('2d');
    I = createInteract({ get vc() { return vc; }, get S() { return S; }, X, Y, get phase() { return phase; }, get night() { return nightFlag; }, W, get spr() { return spr; }, get main() { return main; }, say: JC.say });
    lastT = performance.now(); frame();
}
