// Platzhalter: eine Gewürzdose (Masala Dabba) von oben, gefüllt mit den Farben der eigenen Zutaten des Rezepts
import { svg } from './kern.js';
import { kanon } from './zutaten.js';
const FARBEN = [[/kurkuma|currypulver/, '#e2a106'], [/ghee/, '#f3cd57'], [/möhren/, '#e9752b'], [/süßkartoffel/, '#d8632c'], [/hokkaido|kürbis$/, '#ea9a2c'], [/kürbiskerne/, '#6d7b3a'], [/tomaten/, '#c8362c'], [/rote bete/, '#8c1b4c'], [/spinat|mangold/, '#2f6d3b'],
  [/koriander, frisch|petersilie|basilikum|minze|curryblätter/, '#4f8439'], [/rote linsen/, '#dc7443'], [/gelbe|quinoa/, '#e6bf5c'], [/grüne mung|grüne bohnen|zucchini|brokkoli|algen/, '#6f9145'], [/lachs/, '#f08c6e'], [/reis|kokos|mandelmilch/, '#f5efdf'], [/ingwer/, '#e7cf96'], [/zimt|muskat/, '#9b5526'],
  [/datteln|rosinen/, '#5d2e1d'], [/mandel|cashew/, '#bd7d43'], [/walnüsse|pekan/, '#8b5933'], [/erdnüsse/, '#cb9b5a'], [/honig/, '#dd9a1f'], [/banane/, '#f2da80'], [/hafer/, '#dfcba0'], [/äpfel|chili/, '#c43a33'], [/blaubeeren/, '#414c8a'], [/zitron/, '#f1d63f'], [/limette/, '#a5c13b'], [/kreuzkümmel|korianderpulver|koriandersamen|fenchelsamen|garam/, '#a57b41'], [/tahini|sesam/, '#e4d3ab'], [/senfsamen|pfeffer/, '#33261f'], [/kardamom|fenchel|erbsen|hanf/, '#93a860'], [/orangen/, '#f09a24'], [/pastinake|kichererbsen/, '#ead9ae']];
const GRUND = { 'Frühstück': '#2f5d62', 'Hauptgericht': '#7a1f45', 'Suppe': '#b4471f', 'Soße': '#3c5a33', 'Snack': '#573a6b', 'Getränk': '#1f5673', 'Gebäck': '#7a4a22', 'Vegetarisch': '#3c5a33', 'Fisch': '#1d5a6e', 'Fleisch': '#6e2430' };
export function platzhalter(r) {
  const farben = [];
  for (const g of r.gruppen) for (const z of g.zutaten) { const k = kanon(z.einkauf || z.name).key, f = FARBEN.find(x => x[0].test(k)); if (f && !farben.includes(f[1])) farben.push(f[1]); }
  let s = 7; for (const c of r.id + r.titel) s = (s * 31 + c.charCodeAt(0)) >>> 0;
  const zuf = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  if (!farben.length) farben.push('#e2a106', '#f5efdf', '#9b5526', '#4f8439');
  const eigene = farben.length, n = Math.max(5, Math.min(7, eigene)); while (farben.length < n) farben.push(farben[farben.length - eigene]);
  const cx = 100, cy = 100, R = 82, dreh = zuf() * 360, naepfe = [];
  const rand = n - 1, rr = n >= 6 ? 23.5 : n === 5 ? 25 : 25, ab = 50;
  const napf = (x, y, q, f) => {
    const k = []; for (let i = 0; i < 16; i++) { const a = zuf() * 6.283, d = Math.sqrt(zuf()) * (q - 6); k.push(svg('circle', { cx: (x + Math.cos(a) * d).toFixed(1), cy: (y + Math.sin(a) * d).toFixed(1), r: (.7 + zuf() * 1.1).toFixed(1), fill: i % 2 ? '#fff' : '#000', opacity: i % 2 ? .28 : .14 })); }
    return svg('g', {}, svg('circle', { cx: x, cy: y, r: q, fill: '#e9d6a0' }), svg('circle', { cx: x, cy: y, r: q - 2.6, fill: '#8f6d2b' }), svg('circle', { cx: x, cy: y + .8, r: q - 3.6, fill: f }), k);
  };
  naepfe.push(napf(cx, cy, n >= 6 ? 23.5 : 24, farben[0]));
  for (let i = 0; i < rand; i++) { const a = (dreh + i * 360 / rand) * Math.PI / 180; naepfe.push(napf(+(cx + Math.cos(a) * ab).toFixed(1), +(cy + Math.sin(a) * ab).toFixed(1), rr, farben[i + 1])); }
  return svg('svg', { viewBox: '0 0 200 200', preserveAspectRatio: 'xMidYMid slice', class: 'platzhalter', 'aria-hidden': 'true', style: `background:${GRUND[r.kategorien?.[0]] || '#3c5a33'}` },
    svg('circle', { cx, cy: cy + 4, r: R, fill: '#000', opacity: .22 }), svg('circle', { cx, cy, r: R, fill: '#cfa44a' }), svg('circle', { cx, cy, r: R - 3, fill: '#b98a32' }), svg('circle', { cx, cy, r: R - 5, fill: '#a87a28' }), naepfe);
}
