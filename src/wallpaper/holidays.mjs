// Hrvatski i svjetski blagdani prema datumu uređaja.
export function easter(y) { // zapadni (gregorijanski) Uskrs
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
    const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(y, mo - 1, da);
}
const sameDay = (d, o) => d.getFullYear() === o.getFullYear() && d.getMonth() === o.getMonth() && d.getDate() === o.getDate();
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

// deco = koji se crtež rendera na otoku
export function getHolidays(date) {
    const y = date.getFullYear(), m = date.getMonth() + 1, d = date.getDate();
    const out = [];
    const at = (mm, dd, id, name, deco) => { if (m === mm && d === dd) out.push({ id, name, deco }); };
    const E = easter(y);
    if (sameDay(date, addDays(E, -2))) out.push({ id: 'vpetak', name: 'Veliki petak', deco: 'candles' });
    if (sameDay(date, addDays(E, -1))) out.push({ id: 'vsubota', name: 'Velika subota', deco: 'eggs' });
    if (sameDay(date, E)) out.push({ id: 'uskrs', name: 'Sretan Uskrs!', deco: 'eggs' });
    if (sameDay(date, addDays(E, 1))) out.push({ id: 'uskrsni', name: 'Uskrsni ponedjeljak', deco: 'eggs' });
    if (sameDay(date, addDays(E, 60))) out.push({ id: 'tijelovo', name: 'Tijelovo', deco: 'bunting' });
    at(1, 1, 'ng', 'Sretna Nova godina!', 'fireworks');
    at(1, 6, 'tri', 'Sveta tri kralja', 'bunting');
    at(2, 14, 'valentinovo', 'Valentinovo', 'hearts');
    at(3, 8, 'zene', 'Dan žena', 'tulips');
    at(4, 1, 'prvi-april', 'Prvi april', 'bunting');
    at(5, 1, 'rada', 'Praznik rada', 'bunting');
    if (m === 5 && date.getDay() === 0 && d >= 8 && d <= 14) out.push({ id: 'majke', name: 'Majčin dan', deco: 'tulips' });
    at(5, 30, 'drzavnosti', 'Dan državnosti', 'flag');
    at(6, 22, 'antifa', 'Dan antifašističke borbe', 'flag');
    at(8, 5, 'pobjede', 'Dan pobjede i domovinske zahvalnosti', 'flag');
    at(8, 15, 'gospa', 'Velika Gospa', 'bunting');
    at(10, 31, 'halloween', 'Noć vještica', 'halloween');
    at(11, 1, 'svisveti', 'Svi sveti', 'candles');
    at(11, 18, 'vukovar', 'Dan sjećanja na Vukovar', 'candles');
    at(12, 4, 'barbara', 'Sveta Barbara', 'wheat');
    at(12, 6, 'nikola', 'Sveti Nikola', 'nikola');
    at(12, 24, 'badnjak', 'Badnjak', 'xmas');
    at(12, 25, 'bozic', 'Sretan Božić!', 'xmas');
    at(12, 26, 'stjepan', 'Sveti Stjepan', 'xmas');
    at(12, 31, 'silvestrovo', 'Silvestrovo', 'fireworks');
    if (m === 12 && d >= 1 && d <= 23) out.push({ id: 'advent', name: 'Advent', deco: 'lights' });
    return out;
}
