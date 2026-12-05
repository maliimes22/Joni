// Interakcije (dodir/dugi dodir), reakcije svijeta i ambijentalni događaji.
import { JOKES, pick } from './jokes.mjs';

const rnd = (a, b) => a + Math.random() * (b - a);
const ease = (p) => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2);
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const tcache = new WeakMap();
function imgCanvas(im) {
    let c = tcache.get(im);
    if (c) return c;
    c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
    const x = c.getContext('2d'), d = x.createImageData(im.width, im.height);
    for (let i = 0; i < im.pixels.length; i++) { const p = im.pixels[i]; d.data[i * 4] = p.r; d.data[i * 4 + 1] = p.g; d.data[i * 4 + 2] = p.b; d.data[i * 4 + 3] = p.a; }
    x.putImageData(d, 0, 0); tcache.set(im, c); return c;
}

export function createInteract(R) {
    const fx = [], parts = [];
    const busy = { johnny: 0, tree: 0 };
    let sunFx = null, moonFx = null, sunPos = null, shakeUntil = 0, crack = null, bottle = null;
    let johnny = null; // {snap, rect, kind, t0, dur}
    const taps = [], jtaps = [];
    const X = (x) => R.X(x), Y = (y) => R.Y(y), S = () => R.S, now = () => performance.now();
    const say = (k, ms) => R.say(Array.isArray(k) ? pick(k) : k, ms || 4500);
    const add = (dur, fn) => fx.push({ t0: now(), dur, fn });
    const P = () => (window.JC_scene && window.JC_scene.posX) || 288;
    const isl = () => !!(window.JC_scene && window.JC_scene.island);

    // ---------- čestice (koordinate scene) ----------
    function burst(x, y, n, o = {}) {
        for (let i = 0; i < n; i++) parts.push({ x, y, vx: rnd(-1, 1) * (o.sp ?? 60) + (o.vx ?? 0), vy: rnd(-1, 1) * (o.sp ?? 60) + (o.vy ?? 0), g: o.g ?? 300, life: 0, max: (o.max ?? 1.2) * rnd(0.7, 1.2), e: o.e, col: o.col, sz: o.sz ?? 10 });
    }
    function drawParts(dt) {
        const c = R.vc;
        for (let i = parts.length - 1; i >= 0; i--) {
            const p = parts[i]; p.life += dt; if (p.life > p.max) { parts.splice(i, 1); continue; }
            p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
            c.globalAlpha = Math.min(1, (p.max - p.life) * 2.5);
            if (p.e) { c.font = `${p.sz * S().s}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(p.e, X(p.x), Y(p.y)); }
            else { c.fillStyle = p.col || '#fff'; c.beginPath(); c.arc(X(p.x), Y(p.y), (p.sz / 3) * S().s, 0, 6.3); c.fill(); }
        }
        c.globalAlpha = 1;
    }
    const splash = (x, y, n = 14) => burst(x, y, n, { vy: -120, sp: 70, g: 420, max: 0.8, col: 'rgba(210,235,255,.95)', sz: 6 });

    // ---------- pomoćno ----------
    function spriteAt(sx, sy) {
        const ctx = R.spr.getContext('2d'), r = 16;
        const x0 = Math.max(0, Math.min(640 - 2 * r, Math.round(sx - r))), y0 = Math.max(0, Math.min(480 - 2 * r, Math.round(sy - r)));
        const d = ctx.getImageData(x0, y0, 2 * r, 2 * r).data; let hit = false;
        for (let i = 3; i < d.length; i += 4) if (d[i] > 200) { hit = true; break; }
        if (!hit) return null;
        const wx = Math.max(0, Math.round(sx - 50)), wy = Math.max(0, Math.round(sy - 55)), ww = Math.min(100, 640 - wx), wh = Math.min(110, 480 - wy);
        const d2 = ctx.getImageData(wx, wy, ww, wh).data; let a = 999, b = 999, c2 = -1, e = -1;
        for (let y = 0; y < wh; y++) for (let x = 0; x < ww; x++) if (d2[(y * ww + x) * 4 + 3] > 0) { if (x < a) a = x; if (x > c2) c2 = x; if (y < b) b = y; if (y > e) e = y; }
        if (c2 < 0) return null;
        return { x: wx + a, y: wy + b, w: c2 - a + 1, h: e - b + 1 };
    }

    // ---------- JOHNNY ----------
    function johnnyReact(rect, kind) {
        if (johnny) return;
        const snap = document.createElement('canvas'); snap.width = rect.w; snap.height = rect.h;
        snap.getContext('2d').drawImage(R.spr, rect.x, rect.y, rect.w, rect.h, 0, 0, rect.w, rect.h);
        kind = kind || pick(['jump', 'spin', 'rocket', 'faint', 'giant', 'dance']);
        const dur = { jump: 900, spin: 1100, rocket: 3400, faint: 2600, giant: 1400, dance: 2000 }[kind];
        johnny = { snap, rect, kind, t0: now(), dur };
        say(JOKES['johnny' + kind[0].toUpperCase() + kind.slice(1)], dur + 800);
    }
    function drawJohnny(t, dt) {
        if (!johnny) return;
        const j = johnny, p = (t - j.t0) / j.dur;
        if (p >= 1) { if (j.kind === 'rocket') burst(j.rect.x + j.rect.w / 2, j.rect.y + j.rect.h, 12, { vy: -60, sp: 60, e: '💨', sz: 12, g: 0, max: 0.9 }); johnny = null; return; }
        const nr = spriteAt(j.rect.x + j.rect.w / 2, j.rect.y + j.rect.h / 2); // prati živog Johnnyja
        if (nr && nr.w < 110 && nr.h < 110) { j.rect = nr; j.snap.width = nr.w; j.snap.height = nr.h; j.snap.getContext('2d').drawImage(R.spr, nr.x, nr.y, nr.w, nr.h, 0, 0, nr.w, nr.h); }
        const c = R.vc, r = j.rect, cx = r.x + r.w / 2, cy = r.y + r.h / 2;
        let dx = 0, dy = 0, rot = 0, sx = 1, sy = 1, hide = false;
        switch (j.kind) {
            case 'jump': dy = -Math.sin(Math.PI * p) * 75; sy = 1 + 0.12 * Math.sin(Math.PI * p * 2); sx = 2 - sy; break;
            case 'spin': dy = -Math.sin(Math.PI * p) * 60; rot = p * Math.PI * 4; break;
            case 'rocket':
                if (p < 0.35) { const a = p / 0.35; dy = -640 * a * a; if (Math.random() < 0.8) burst(cx, cy + dy + r.h / 2, 1, { vy: 90, sp: 18, e: '🔥', sz: 12, g: 0, max: 0.4 }); }
                else if (p < 0.55) hide = true;
                else { const a = (p - 0.55) / 0.45; dy = -640 * (1 - a) * (1 - a); if (a > 0.97 && !j.landed) { j.landed = 1; burst(cx, cy + r.h / 2, 14, { vy: -60, sp: 80, col: '#e8d9a8', sz: 7, g: 260, max: 0.7 }); } }
                rot = p < 0.35 ? 0.3 : 0; break;
            case 'faint': { const a = p < 0.15 ? p / 0.15 : p > 0.85 ? (1 - p) / 0.15 : 1; rot = a * Math.PI / 2; dy = a * (r.h / 2 - 4); if (a >= 1 && Math.random() < 0.05) burst(cx, cy - r.h / 2, 1, { vy: -25, sp: 10, e: '💫', sz: 12, g: 0, max: 1 }); break; }
            case 'giant': { const g = Math.sin(Math.PI * p); sx = sy = 1 + 0.9 * g; dy = -(r.h / 2) * 0.9 * g; break; }
            case 'dance': rot = Math.sin(t / 90) * 0.28; dx = Math.sin(t / 180) * 6; dy = -Math.abs(Math.sin(t / 180)) * 9; if (Math.random() < 0.08) burst(cx, r.y - 4, 1, { vy: -40, sp: 25, e: '🎵', sz: 12, g: 0, max: 1.2 }); break;
        }
        if (hide) return;
        c.save(); c.imageSmoothingEnabled = false;
        c.translate(X(cx + dx), Y(cy + dy)); c.rotate(rot); c.scale(sx, sy);
        c.drawImage(j.snap, -r.w / 2 * S().s, -r.h / 2 * S().s, r.w * S().s, r.h * S().s); c.restore();
    }

    // ---------- PALMA ----------
    const palm = { mode: null, t0: 0, dir: 1, nuts: [] };
    function treeReact(sx) {
        if (palm.mode || !window.JC_palm) return;
        const kind = pick(['break', 'shake', 'copter']);
        palm.mode = kind; palm.t0 = now(); palm.dir = (P() + 166 > 320) ? -1 : 1;
        window.JC_hideTree = true;
        const dur = { break: 8000, shake: 2400, copter: 2600 }[kind];
        say(JOKES['tree' + kind[0].toUpperCase() + kind.slice(1)], dur - 1500);
        if (kind !== 'copter') {
            const n = kind === 'break' ? 3 : 4;
            for (let i = 0; i < n; i++) palm.nuts.push({ x: P() + 166 + rnd(-30, 30), y: 150 + rnd(-10, 20), vx: rnd(-30, 30), vy: rnd(-40, 20), t: 0, d: rnd(0, 0.5) });
        }
        palm.dur = dur;
    }
    function drawPalm(t, dt) {
        if (!palm.mode) return;
        const el = t - palm.t0, c = R.vc, s = S().s, base = P(), pal = window.JC_palm;
        if (el > palm.dur) { palm.mode = null; window.JC_hideTree = false; palm.nuts = []; return; }
        const crown = imgCanvas(pal.crown), trunk = imgCanvas(pal.trunk);
        c.save(); c.imageSmoothingEnabled = false;
        const fadeIn = palm.mode === 'break' && el > palm.dur - 900 ? 1 - (el - (palm.dur - 900)) / 900 : 1;
        c.globalAlpha = clamp01(fadeIn);
        if (palm.mode === 'break') {
            const px = base + 166, py = 228, fall = Math.min(1, el / 1000), ang = palm.dir * (1.45 * fall * fall + (fall >= 1 ? 0.03 * Math.sin(el / 80) * Math.exp(-(el - 1000) / 250) : 0));
            c.drawImage(trunk, 0, 80, 24, 65, X(base + 154), Y(228), 24 * s, 65 * s);            // panj
            c.save(); c.translate(X(px), Y(py)); c.rotate(ang);
            c.drawImage(trunk, 0, 0, 24, 80, -12 * s, -80 * s, 24 * s, 80 * s);                    // gornji dio debla
            c.drawImage(crown, -89 * s, -106 * s, 152 * s, 69 * s); c.restore();
            if (el > 1000 && !palm.hit) { palm.hit = 1; shakeUntil = now() + 400; const hx = px + palm.dir * 120; splash(hx, 215, 26); burst(px, 228, 10, { col: '#8a5a2b', sz: 6, vy: -80, sp: 60 }); }
            if (el < 1000) palm.hit = 0;
        } else if (palm.mode === 'shake') {
            const a = Math.sin(el / 70) * 0.13 * Math.exp(-el / 900);
            c.translate(X(base + 166), Y(293)); c.rotate(a);
            c.drawImage(trunk, -12 * s, -145 * s, 24 * s, 145 * s); c.drawImage(crown, -89 * s, -171 * s, 152 * s, 69 * s);
        } else { // copter: kruna se vrti i diže
            const p = el / palm.dur, lift = Math.sin(Math.PI * p) * 70;
            c.drawImage(trunk, X(base + 154), Y(148), 24 * s, 145 * s);
            c.translate(X(base + 77 + 76), Y(122 + 34 - lift)); c.rotate(el / 55); c.drawImage(crown, -76 * s, -34 * s, 152 * s, 69 * s);
        }
        c.restore();
        // kokosi
        const g = 520;
        for (const n of palm.nuts) {
            if (el < n.d * 1000) continue; n.t += dt; n.vy += g * dt; n.x += n.vx * dt; n.y += n.vy * dt;
            const onIsland = n.x > base && n.x < base + 300, gy = onIsland ? 316 : 400;
            if (n.y > gy) { if (onIsland) { n.y = gy; n.vy *= -0.45; n.vx *= 0.6; } else { if (!n.sp) { n.sp = 1; splash(n.x, gy, 10); } n.vy = 0; n.vx = 0; n.y = gy; } }
            c.fillStyle = '#5b3a1e'; c.beginPath(); c.arc(X(n.x), Y(n.y), 5.5 * s, 0, 6.3); c.fill(); c.fillStyle = 'rgba(255,255,255,.25)'; c.beginPath(); c.arc(X(n.x - 1.5), Y(n.y - 1.5), 1.8 * s, 0, 6.3); c.fill();
        }
        if (palm.mode === 'shake' && Math.random() < 0.2) burst(base + 166 + rnd(-40, 40), 140, 1, { vy: 10, sp: 20, e: '🍃', sz: 11, g: 60, max: 1.6 });
    }

    // ---------- SUNCE / MJESEC ----------
    function sunReact() {
        if (sunFx) return;
        const type = pick(['melt', 'cool', 'angry']), dur = { melt: 3600, cool: 3200, angry: 2400 }[type];
        sunFx = { type, t0: now(), dur }; say(JOKES['sun' + type[0].toUpperCase() + type.slice(1)], dur);
    }
    function sunMod(t) {
        if (!sunFx) return { kx: 1, ky: 1, dy: 0, gk: 1 };
        const p = (t - sunFx.t0) / sunFx.dur;
        if (p >= 1) { sunFx = null; return { kx: 1, ky: 1, dy: 0, gk: 1 }; }
        if (sunFx.type === 'melt') { const m = p < 0.7 ? ease(p / 0.7) : 1 - ease((p - 0.7) / 0.3); return { kx: 1 + 0.5 * m, ky: 1 - 0.6 * m, dy: 0.55 * m, gk: 1 - 0.5 * m, m }; }
        if (sunFx.type === 'angry') { const k = 1 + 0.12 * Math.sin(t / 40); return { kx: k, ky: k, dy: 0, gk: 1.5 }; }
        return { kx: 1, ky: 1, dy: 0, gk: 1 };
    }
    function sunOverlay(c, sx, sy, r, t) {
        if (!c) { sunPos = null; return; }
        sunPos = { x: sx, y: sy, r };
        if (!sunFx) return;
        const p = (t - sunFx.t0) / sunFx.dur;
        if (sunFx.type === 'melt') {
            const m = p < 0.7 ? ease(p / 0.7) : 1 - ease((p - 0.7) / 0.3);
            c.fillStyle = 'rgba(255,170,30,.95)';
            for (let i = 0; i < 7; i++) { const x = sx + (i - 3) * r * 0.32, len = r * m * (0.8 + 0.9 * Math.pow(Math.sin(i * 2.3 + 1), 2)) * 2.4, w = r * 0.16; c.beginPath(); c.roundRect ? c.roundRect(x - w / 2, sy + r * 0.2, w, len, w / 2) : c.rect(x - w / 2, sy + r * 0.2, w, len); c.fill(); c.beginPath(); c.arc(x, sy + r * 0.2 + len, w * 0.75, 0, 6.3); c.fill(); }
        } else if (sunFx.type === 'cool') {
            const gy = sy - r * 0.1, a = Math.min(1, p * 6);
            c.save(); c.globalAlpha = a; c.fillStyle = '#111'; c.beginPath(); c.ellipse(sx - r * 0.42, gy, r * 0.38, r * 0.26, 0, 0, 6.3); c.ellipse(sx + r * 0.42, gy, r * 0.38, r * 0.26, 0, 0, 6.3); c.fill();
            c.fillRect(sx - r * 0.1, gy - r * 0.04, r * 0.2, r * 0.08); c.strokeStyle = '#111'; c.lineWidth = r * 0.08; c.beginPath(); c.arc(sx, sy + r * 0.15, r * 0.45, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke();
            c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.ellipse(sx - r * 0.55, gy - r * 0.07, r * 0.12, r * 0.06, -0.5, 0, 6.3); c.fill(); c.restore();
        } else {
            c.fillStyle = 'rgba(255,40,20,.45)'; c.beginPath(); c.arc(sx, sy, r * 1.05, 0, 6.3); c.fill();
            c.strokeStyle = '#300'; c.lineWidth = r * 0.12; c.lineCap = 'round'; c.beginPath(); c.moveTo(sx - r * 0.7, sy - r * 0.42); c.lineTo(sx - r * 0.15, sy - r * 0.15); c.moveTo(sx + r * 0.7, sy - r * 0.42); c.lineTo(sx + r * 0.15, sy - r * 0.15); c.stroke();
            c.font = `${r * 0.9}px sans-serif`; c.textAlign = 'center'; c.fillText('💢', sx + r * 0.9, sy - r * 0.9);
        }
    }
    function moonReact() {
        if (moonFx) return;
        const type = pick(['cheese', 'sleep', 'red']);
        moonFx = { type, t0: now(), dur: 3600 }; say(JOKES['moon' + type[0].toUpperCase() + type.slice(1)], 3600);
    }
    function drawMoon(t) {
        if (!moonFx || !R.night) return;
        const p = (t - moonFx.t0) / moonFx.dur; if (p >= 1) { moonFx = null; return; }
        const c = R.vc, s = S().s, mx = 166, my = 86, a = Math.min(1, p * 6, (1 - p) * 6);
        c.save(); c.globalAlpha = a;
        if (moonFx.type === 'cheese') { c.fillStyle = '#f6cf3b'; c.beginPath(); c.arc(X(mx), Y(my), 16 * s, 0, 6.3); c.fill(); c.fillStyle = '#d9a91f'; [[-6, -5, 4], [5, -2, 3], [-2, 6, 3.5], [7, 7, 2.2]].forEach(([dx, dy, r]) => { c.beginPath(); c.arc(X(mx + dx), Y(my + dy), r * s, 0, 6.3); c.fill(); }); }
        else if (moonFx.type === 'sleep') { c.fillStyle = 'rgba(30,30,70,.85)'; c.strokeStyle = '#223'; c.lineWidth = 1.6 * s; c.beginPath(); c.arc(X(mx - 5), Y(my - 1), 3 * s, 0.1 * Math.PI, 0.9 * Math.PI); c.arc(X(mx + 5), Y(my - 1), 3 * s, 0.1 * Math.PI, 0.9 * Math.PI); c.stroke(); c.font = `${12 * s}px sans-serif`; c.fillStyle = '#fff'; c.textAlign = 'center'; c.fillText('z', X(mx + 18), Y(my - 12 - p * 20)); c.fillText('Z', X(mx + 26), Y(my - 24 - p * 24)); }
        else { const g = c.createRadialGradient(X(mx), Y(my), 0, X(mx), Y(my), 20 * s); g.addColorStop(0, 'rgba(255,40,30,.95)'); g.addColorStop(1, 'rgba(255,40,30,.0)'); c.fillStyle = g; c.beginPath(); c.arc(X(mx), Y(my), 24 * s, 0, 6.3); c.fill(); c.font = `${14 * s}px sans-serif`; c.textAlign = 'center'; c.fillText('🐺', X(mx + 40), Y(my + 60 - Math.sin(p * 3) * 4)); }
        c.restore();
    }

    // ---------- OSTALE REAKCIJE ----------
    function seaReact(sx, sy) {
        const k = pick(['fish', 'dolphin', 'bottle', 'shark']);
        const x0 = sx, y0 = Math.max(200, Math.min(470, sy));
        if (k === 'bottle') { bottle = { x: x0, y: y0, t0: now() }; say('Boca! Dodirni je da pročitaš poruku.', 3500); return; }
        if (k === 'shark') { window.JC_sharkNow = true; say(JOKES.shark); return; }
        const dir = Math.random() < 0.5 ? 1 : -1, w = k === 'dolphin' ? 120 : 70, h = k === 'dolphin' ? 70 : 40, emo = k === 'dolphin' ? '🐬' : '🐟';
        say(JOKES.sea, 3500);
        let started = false, ended = false;
        add(1000, (p) => {
            if (!started) { started = true; splash(x0, y0, 10); }
            const x = x0 + dir * (p - 0.5) * w, y = y0 - Math.sin(Math.PI * p) * h;
            const tilt = Math.atan2(-Math.cos(Math.PI * p) * h * Math.PI, w);
            const c = R.vc; c.save(); c.translate(X(x), Y(y)); c.rotate(dir > 0 ? tilt : -tilt); c.scale(dir > 0 ? -1 : 1, 1);
            c.font = `${(k === 'dolphin' ? 26 : 16) * S().s}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(emo, 0, 0); c.restore();
            if (p > 0.93 && !ended) { ended = true; splash(x0 + dir * w / 2, y0, 12); }
        });
    }
    function sandReact(sx, sy) {
        if (Math.random() < 0.5) { // rak
            say(JOKES.sand, 3500); const dir = Math.random() < 0.5 ? 1 : -1, y = Math.max(312, Math.min(335, sy));
            add(5000, (p, dt, t) => { const x = sx + dir * p * 90, c = R.vc; c.save(); c.font = `${16 * S().s}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.translate(X(x), Y(y + Math.sin(t / 60) * 1.2)); c.fillText('🦀', 0, 0); if (Math.floor(t / 250) % 2) { c.font = `${9 * S().s}px sans-serif`; c.fillText('✂️', 12 * S().s * dir, -10 * S().s); } c.restore(); });
        } else { // blago
            say('Blago! Zlato! ...a ne, samo kovanice od čokolade.', 3500); const y = Math.max(312, Math.min(335, sy));
            add(4200, (p, dt, t) => { const c = R.vc, s = S().s, open = ease(clamp01(p * 6)), fade = p > 0.85 ? (1 - p) / 0.15 : 1; c.save(); c.globalAlpha = fade; c.fillStyle = '#7a4a1e'; c.fillRect(X(sx - 9), Y(y - 8), 18 * s, 10 * s); c.fillStyle = '#c9951f'; c.fillRect(X(sx - 9), Y(y - 3), 18 * s, 2 * s); c.save(); c.translate(X(sx - 9), Y(y - 8)); c.rotate(-open * 1.2); c.fillStyle = '#8c5a26'; c.fillRect(0, -6 * s, 18 * s, 6 * s); c.restore(); c.restore(); if (p < 0.6 && Math.random() < 0.25) burst(sx, y - 8, 1, { vy: -140, sp: 40, e: pick(['🪙', '💎', '✨']), sz: 9, g: 380, max: 1 }); });
        }
    }
    function skyReact() {
        const night = R.night, kind = pick(night ? ['star', 'ufo', 'star'] : ['birds', 'ufo', 'balloon', 'plane']);
        const c0 = () => R.vc, W = () => S().w, H = () => S().h, hz = () => Y(150);
        say(JOKES[kind === 'star' ? 'star' : kind], 4000);
        if (kind === 'birds') {
            add(6000, (p, dt, t) => { const c = c0(), y0 = H() * 0.14; c.strokeStyle = '#fff'; c.lineWidth = 2 * S().dpr; c.lineCap = 'round'; for (let i = 0; i < 5; i++) { const x = (p * 1.3 - 0.15) * W() - Math.abs(i - 2) * 24 * S().dpr * (0.9), y = y0 + Math.abs(i - 2) * 14 * S().dpr + Math.sin(t / 400 + i) * 5 * S().dpr, f = Math.sin(t / 90 + i) * 7 * S().dpr, z = 12 * S().dpr; c.beginPath(); c.moveTo(x - z, y - f); c.quadraticCurveTo(x - z / 2, y - z * 0.5, x, y); c.quadraticCurveTo(x + z / 2, y - z * 0.5, x + z, y - f); c.stroke(); } });
        } else if (kind === 'ufo') {
            add(6500, (p, dt, t) => { const c = c0(), x = Math.min(1, p / 0.3) * 0.5 * W() + (p > 0.75 ? (p - 0.75) / 0.25 * W() * 0.7 : 0), y = H() * 0.16 + Math.sin(t / 200) * 4, beam = p > 0.3 && p < 0.75; if (beam) { const g = c.createLinearGradient(0, y, 0, Y(300)); g.addColorStop(0, 'rgba(160,255,160,.55)'); g.addColorStop(1, 'rgba(160,255,160,.05)'); c.fillStyle = g; c.beginPath(); c.moveTo(x - 14 * S().dpr, y + 12 * S().dpr); c.lineTo(x + 14 * S().dpr, y + 12 * S().dpr); c.lineTo(x + 70 * S().dpr, Y(300)); c.lineTo(x - 70 * S().dpr, Y(300)); c.fill(); if (Math.random() < 0.2) burst(P() + 166, 300, 1, { vy: -120, sp: 20, e: '🥥', sz: 9, g: -60, max: 1.4 }); } c.font = `${34 * S().dpr}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('🛸', x, y); });
        } else if (kind === 'balloon') {
            add(9000, (p, dt, t) => { const c = c0(); c.font = `${40 * S().dpr}px sans-serif`; c.textAlign = 'center'; c.fillText('🎈', W() * (0.2 + 0.6 * p) + Math.sin(t / 700) * 12, H() * (0.7 - 0.62 * p)); });
        } else if (kind === 'plane') {
            add(5000, (p) => { const c = c0(), x = (p * 1.3 - 0.15) * W(), y = H() * 0.2 - p * H() * 0.05; c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 4 * S().dpr; c.beginPath(); c.moveTo(x - 220 * S().dpr, y + 10 * S().dpr); c.lineTo(x - 14 * S().dpr, y + 1); c.stroke(); c.font = `${28 * S().dpr}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('✈️', x, y); });
        } else {
            for (let k = 0; k < 3; k++) setTimeout(() => add(900, (p) => { const c = c0(), x0 = W() * (0.2 + 0.25 * k), y0 = H() * (0.05 + 0.04 * k), x = x0 + p * W() * 0.35, y = y0 + p * H() * 0.12; const g = c.createLinearGradient(x, y, x - 120 * S().dpr, y - 40 * S().dpr); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.strokeStyle = g; c.lineWidth = 3 * S().dpr; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 120 * S().dpr, y - 40 * S().dpr); c.stroke(); }), k * 350);
        }
    }
    function raftReact(sx, sy) {
        say(JOKES.raft, 3500); const x0 = sx;
        add(1800, (p, dt, t) => { if (Math.random() < 0.35) burst(x0 + rnd(-20, 20), 300, 1, { vy: -40, sp: 15, col: 'rgba(210,235,255,.9)', sz: 6, g: -30, max: 1 }); });
        add(900, (p) => { const c = R.vc; c.save(); c.globalAlpha = 1 - p; c.font = `${14 * S().s}px sans-serif`; c.textAlign = 'center'; c.fillText('⚓', X(x0), Y(270 - p * 20)); c.restore(); });
    }
    function party() {
        say(JOKES.party, 6000);
        add(6500, (p, dt, t) => {
            const c = R.vc, W = S().w, H = S().h, a = Math.min(1, p * 8, (1 - p) * 4);
            c.save(); c.globalCompositeOperation = 'lighter';
            for (let i = 0; i < 6; i++) { const ang = -Math.PI / 2 + Math.sin(t / 600 + i * 1.7) * 0.9, col = ['255,60,60', '60,255,120', '70,130,255', '255,220,60', '230,80,255', '60,230,255'][i]; const g = c.createLinearGradient(W * (i / 5), H, W * (i / 5) + Math.cos(ang) * H, H + Math.sin(ang) * H); g.addColorStop(0, `rgba(${col},${0.35 * a})`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.beginPath(); c.moveTo(W * (i / 5) - 20 * S().dpr, H); c.lineTo(W * (i / 5) + 20 * S().dpr, H); c.lineTo(W * (i / 5) + Math.cos(ang) * H * 1.1 + 90 * S().dpr, H + Math.sin(ang) * H * 1.1); c.lineTo(W * (i / 5) + Math.cos(ang) * H * 1.1 - 90 * S().dpr, H + Math.sin(ang) * H * 1.1); c.fill(); }
            c.restore();
            if (p < 0.8) for (let k = 0; k < 4; k++) parts.push({ x: rnd(-10, 650), y: -20, vx: rnd(-30, 30), vy: rnd(30, 90), g: 40, life: 0, max: 5, col: pick(['#ff4d4d', '#ffd23f', '#3ddc84', '#4aa3ff', '#e45cff']), sz: 7 });
        });
    }
    function crackScreen(px, py) { crack = { x: px, y: py, t0: now(), lines: Array.from({ length: 11 }, () => { const a = rnd(0, 6.283), pts = []; let x = 0, y = 0, d = rnd(80, 420); for (let l = 0; l < d; l += rnd(18, 40)) { x = Math.cos(a + rnd(-0.18, 0.18)) * l; y = Math.sin(a + rnd(-0.18, 0.18)) * l; pts.push([x, y]); } return pts; }) }; shakeUntil = now() + 500; say(JOKES.crack, 4500); }
    function drawCrack(t) {
        if (!crack) return; const p = (t - crack.t0) / 4500; if (p >= 1) { crack = null; return; }
        const c = R.vc, d = S().dpr, a = p > 0.7 ? (1 - p) / 0.3 : 1; c.save(); c.globalAlpha = a; c.lineCap = 'round';
        for (const col of [['rgba(0,0,0,.55)', 4], ['rgba(255,255,255,.9)', 1.6]]) { c.strokeStyle = col[0]; c.lineWidth = col[1] * d; for (const l of crack.lines) { c.beginPath(); c.moveTo(crack.x, crack.y); l.forEach(([x, y]) => c.lineTo(crack.x + x * d, crack.y + y * d)); c.stroke(); } }
        c.restore();
    }
    function tsunami() {
        say(JOKES.wave, 5000); shakeUntil = now() + 2600;
        add(3600, (p) => {
            const c = R.vc, W = S().w, y1 = Y(480), y0 = Y(250), xf = (p * 1.5 - 0.3) * W, ww = W * 0.45; c.save();
            const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, 'rgba(120,190,255,.9)'); g.addColorStop(1, 'rgba(10,60,200,.9)'); c.fillStyle = g; c.beginPath(); c.moveTo(xf - ww, y1);
            for (let i = 0; i <= 24; i++) { const f = i / 24, x = xf - ww + f * ww, h = (y1 - y0) * Math.pow(f, 1.7); c.lineTo(x, y1 - h + Math.sin(f * 20 + p * 30) * 3); } c.lineTo(xf + 6, y1); c.fill();
            c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = 4 * S().dpr; c.beginPath(); for (let i = 0; i <= 24; i++) { const f = i / 24, x = xf - ww + f * ww, h = (y1 - y0) * Math.pow(f, 1.7); i ? c.lineTo(x, y1 - h) : c.moveTo(x, y1 - h); } c.stroke(); c.restore();
            if (Math.random() < 0.5) splash((xf - (S().ox)) / S().s - 5, rnd(250, 330), 3);
        });
    }

    // ---------- AMBIJENT ----------
    let nextGull = now() + 15000, nextStar = now() + 12000, nextWhale = now() + 90000, flies = null, zt = 0;
    function drawBehind(t, dt) { // iza scene: duga
        const W = R.W, ph = R.phase;
        if (W.ok && W.rain > 0.05 && W.rain < 0.65 && ph.day > 0.6 && !W.thunder) {
            const c = R.vc, cx = S().w * 0.58, cy = Y(155), r0 = S().w * 0.62, bw = 7 * S().dpr, cols = ['255,0,0', '255,140,0', '255,230,0', '60,200,60', '60,120,255', '75,0,200', '150,0,200'];
            c.save(); c.lineWidth = bw; cols.forEach((cl, i) => { c.strokeStyle = `rgba(${cl},.32)`; c.beginPath(); c.arc(cx, cy, r0 - i * bw, Math.PI, 2 * Math.PI); c.stroke(); }); c.restore();
        }
    }
    function drawAmbient(t, dt, scn) {
        const c = R.vc, ph = R.phase, s = S().s;
        if (t > nextGull && !R.night && ph.day > 0.3) { nextGull = t + rnd(30000, 60000); const y = S().h * rnd(0.1, 0.22), n = 2 + Math.floor(Math.random() * 3); add(9000, (p, dt2, tt) => { c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = 2 * S().dpr; c.lineCap = 'round'; for (let i = 0; i < n; i++) { const x = (p * 1.3 - 0.15) * S().w - i * 40 * S().dpr, yy = y + i * 10 * S().dpr + Math.sin(tt / 300 + i) * 6 * S().dpr, f = Math.sin(tt / 110 + i * 2) * 6 * S().dpr, z = 10 * S().dpr; c.beginPath(); c.moveTo(x - z, yy - f); c.quadraticCurveTo(x - z / 2, yy - z * 0.5, x, yy); c.quadraticCurveTo(x + z / 2, yy - z * 0.5, x + z, yy - f); c.stroke(); } }); }
        if (t > nextStar && R.night) { nextStar = t + rnd(12000, 28000); const x0 = S().w * rnd(0.1, 0.7), y0 = S().h * rnd(0.03, 0.18); add(800, (p) => { const x = x0 + p * S().w * 0.3, y = y0 + p * S().h * 0.1; const g = c.createLinearGradient(x, y, x - 110 * S().dpr, y - 36 * S().dpr); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.strokeStyle = g; c.lineWidth = 2.4 * S().dpr; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 110 * S().dpr, y - 36 * S().dpr); c.stroke(); }); }
        if (t > nextWhale && scn.island && ph.day > 0.2) { nextWhale = t + rnd(150000, 260000); const x0 = rnd(60, 220); add(3600, (p) => { if (p < 0.7 && Math.random() < 0.9) burst(x0, 262, 2, { vy: -230, sp: 25, g: 380, col: 'rgba(225,240,255,.95)', sz: 7, max: 0.9 }); if (p > 0.1 && p < 0.8) { c.save(); c.font = `${22 * s}px sans-serif`; c.textAlign = 'center'; c.fillText('🐋', X(x0), Y(272 + Math.sin(p * 6) * 2)); c.restore(); } }); }
        if (scn.island && ph.day > 0.08 && ph.day < 0.75 && R.W.rain < 0.3) { // krijesnice u sumrak
            if (!flies) flies = Array.from({ length: 14 }, () => ({ a: rnd(0, 6.3), r: rnd(20, 120), sp: rnd(0.3, 1), y: rnd(200, 300) }));
            c.save(); c.globalCompositeOperation = 'lighter'; for (const f of flies) { f.a += dt * f.sp; const x = P() + 160 + Math.cos(f.a) * f.r * 1.5, y = f.y + Math.sin(f.a * 1.7) * 18, g = 0.5 + 0.5 * Math.sin(t / 250 + f.a * 3); const rg = c.createRadialGradient(X(x), Y(y), 0, X(x), Y(y), 7 * s); rg.addColorStop(0, `rgba(255,250,120,${0.9 * g})`); rg.addColorStop(1, 'rgba(255,250,120,0)'); c.fillStyle = rg; c.fillRect(X(x) - 7 * s, Y(y) - 7 * s, 14 * s, 14 * s); } c.restore();
        }
        if (scn.island && R.night && t - zt > 1500) { zt = t; burst(P() + 190, 160, 1, { vy: -22, vx: 12, sp: 6, g: 0, e: 'z', sz: 12, max: 2.4 }); }
    }
    function drawBottle(t) {
        if (!bottle) return; const el = t - bottle.t0; if (el > 12000) { bottle = null; return; }
        const c = R.vc; c.save(); c.font = `${20 * S().s}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.translate(X(bottle.x + Math.sin(el / 900) * 6), Y(bottle.y + Math.sin(el / 500) * 2)); c.rotate(Math.sin(el / 600) * 0.3); c.globalAlpha = Math.min(1, (12000 - el) / 800); c.fillText('🍾', 0, 0); c.restore();
    }

    // ---------- ULAZ ----------
    function tap(nx, ny) {
        const t = now(), S0 = S(), px = nx * S0.w, py = ny * S0.h, sx = (px - S0.ox) / S0.s, sy = (py - S0.oy) / S0.s;
        taps.push(t); while (taps.length && t - taps[0] > 4000) taps.shift();
        if (taps.length >= 10) { taps.length = 0; party(); return true; }
        if (!isl()) return false;
        // boca
        if (bottle && Math.hypot(sx - bottle.x, sy - bottle.y) < 22) { say(JOKES.bottle, 6000); bottle = null; return true; }
        // sunce
        if (sunPos && R.phase.elev > -3 && Math.hypot(px - sunPos.x, py - sunPos.y) < sunPos.r * 2.2) { sunReact(); return true; }
        // mjesec
        if (R.night && Math.hypot(sx - 166, sy - 86) < 26) { moonReact(); return true; }
        // Johnny / sprite
        if (!johnny && sx >= 0 && sx < 640 && sy >= 0 && sy < 480) {
            const r = spriteAt(sx, sy);
            if (r) {
                jtaps.push(t); while (jtaps.length && t - jtaps[0] > 3500) jtaps.shift();
                if (jtaps.length >= 5) { jtaps.length = 0; crackScreen(px, py); return true; }
                if (jtaps.length === 3) say(JOKES.spam, 2500); else johnnyReact(r);
                return true;
            }
        }
        const p0 = P();
        if (sx > p0 + 100 && sx < p0 + 235 && sy > 105 && sy < 190 || (sx > p0 + 148 && sx < p0 + 184 && sy > 150 && sy < 296)) { treeReact(sx); return true; }
        if (sx > p0 + 215 && sx < p0 + 305 && sy > 255 && sy < 305) { raftReact(sx, sy); return true; }
        if (sx > p0 && sx < p0 + 300 && sy >= 296 && sy < 350) { sandReact(sx, sy); return true; }
        if (sy > 160 && sy < 560) { seaReact(Math.max(20, Math.min(620, sx)), sy); return true; }
        skyReact(); return true;
    }
    function trigger(name) { // za ručno testiranje: 'johnny:rocket', 'tree', 'sun', 'moon', 'party', 'tsunami', 'crack', 'sky', 'sea', 'sand', 'raft'
        const [a, b] = name.split(':'), sp = () => R.spr;
        if (a === 'johnny') { const r = window.JC_dbgRect || spriteFind(); if (r) johnnyReact(r, b); }
        else if (a === 'tree') { treeReact(0); if (b) { palm.mode = b; palm.dur = { break: 8000, shake: 2400, copter: 2600 }[b]; } }
        else if (a === 'sun') { sunReact(); if (b) sunFx.type = b; } else if (a === 'moon') { moonReact(); if (b) moonFx.type = b; }
        else if (a === 'party') party(); else if (a === 'tsunami') tsunami(); else if (a === 'crack') crackScreen(S().w / 2, S().h / 2);
        else if (a === 'sky') skyReact(); else if (a === 'sea') seaReact(300, 380); else if (a === 'sand') sandReact(P() + 120, 322); else if (a === 'raft') raftReact(P() + 250, 285);
    }
    function spriteFind() { const ctx = R.spr.getContext('2d'), d = ctx.getImageData(0, 0, 640, 480).data; let a = 999, b = 999, c = -1, e = -1; for (let y = 0; y < 480; y++) for (let x = 0; x < 640; x++) if (d[(y * 640 + x) * 4 + 3] > 200) { if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > e) e = y; } return c < 0 ? null : spriteAt((a + c) / 2, (b + e) / 2); }

    return {
        tap, hold: () => { tsunami(); return true; }, trigger,
        johnnyRect: () => (johnny ? johnny.rect : null),
        sunMod, sunOverlay, drawBehind,
        shake: () => { const t = now(); if (t > shakeUntil) return null; const a = Math.min(8, (shakeUntil - t) / 40) * S().dpr; return [rnd(-a, a), rnd(-a, a)]; },
        draw(t, dt, scn) {
            drawPalm(t, dt); drawJohnny(t, dt); drawMoon(t); drawBottle(t); drawAmbient(t, dt, scn);
            for (let i = fx.length - 1; i >= 0; i--) { const e = fx[i], p = (now() - e.t0) / e.dur; if (p >= 1) { fx.splice(i, 1); continue; } e.fn(p, dt, now()); }
            drawParts(dt);
        },
        drawTop(t) { drawCrack(t); },
        sharkNow: () => { const v = window.JC_sharkNow; window.JC_sharkNow = false; return v; },
    };
}
