// Liest PDF-Dateien vollständig auf dem Gerät: Textstücke mit Position, dazu das passende Foto
import { lesePdfSeiten } from './parser.js';
let lib;
async function pdfjs() {
  if (!lib) { lib = await import('../lib/pdf.min.js'); lib.GlobalWorkerOptions.workerSrc = new URL('../lib/pdf.worker.min.js', import.meta.url).href; }
  return lib;
}
const obj = (store, id) => new Promise(ok => { const t = setTimeout(() => ok(null), 8000); try { store.get(id, o => { clearTimeout(t); ok(o); }); } catch { clearTimeout(t); ok(null); } });

function segmente(items, hoehe, seite, fett) {
  const s = items.filter(i => i.str && i.str.trim()).map(i => {
    const gr = Math.hypot(i.transform[2], i.transform[3]) || i.height || 10;
    return { seite, x: i.transform[4], x2: i.transform[4] + i.width, y: hoehe - i.transform[5], gr, fett: fett(i.fontName), font: i.fontName, text: i.str.replace(/\s+/g, ' ') };
  }).sort((a, b) => a.y - b.y || a.x - b.x);
  const zeilen = [];
  for (const g of s) {
    const z = zeilen.findLast(z => Math.abs(z.y - g.y) < .35 * Math.min(z.gr, g.gr));
    if (z) z.teile.push(g); else zeilen.push({ y: g.y, gr: g.gr, teile: [g] });
  }
  const aus = [];
  for (const z of zeilen) {
    let l = null;
    for (const g of z.teile.sort((a, b) => a.x - b.x)) {
      const d = l ? g.x - l.x2 : 0;
      if (l && d < 1.3 * Math.max(g.gr, l.gr)) { l.text += (d > .12 * g.gr && !/\s$/.test(l.text) && !/^\s/.test(g.text) ? ' ' : '') + g.text; l.x2 = Math.max(l.x2, g.x2); l.fett = l.fett && g.fett; l.font = g.font; l.gr = Math.max(l.gr, g.gr); }
      else { l = { ...g }; aus.push(l); }
    }
  }
  for (const g of aus) g.text = g.text.replace(/\s+/g, ' ').trim();
  return aus.filter(g => g.text);
}

const mal = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];

async function alsBlob(o) {
  const w = o.width, h = o.height, c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d');
  if (o.bitmap) x.drawImage(o.bitmap, 0, 0);
  else if (o.data) {
    const n = o.data.length / (w * h), d = x.createImageData(w, h);
    if (n !== 3 && n !== 4 && n !== 1) return null;
    for (let i = 0, j = 0; i < d.data.length; i += 4, j += n) { d.data[i] = o.data[j]; d.data[i + 1] = o.data[j + (n > 1 ? 1 : 0)]; d.data[i + 2] = o.data[j + (n > 1 ? 2 : 0)]; d.data[i + 3] = 255; }
    x.putImageData(d, 0, 0);
  } else return null;
  return new Promise(ok => c.toBlob(ok, 'image/jpeg', .92));
}

export async function lesePdf(datei) {
  const p = await pdfjs();
  let doc;
  const aufgabe = p.getDocument({ data: new Uint8Array(await datei.arrayBuffer()), isEvalSupported: false, useSystemFonts: true });
  try { doc = await aufgabe.promise; }
  catch (e) { throw new Error(e?.name === 'PasswordException' ? 'Diese PDF-Datei ist mit einem Passwort geschützt.' : 'Diese Datei lässt sich nicht als PDF öffnen. Vielleicht ist sie beschädigt.'); }
  try {
    const seiten = [], bilder = [];
    for (let n = 1; n <= Math.min(doc.numPages, 15); n++) {
      const s = await doc.getPage(n), v = s.getViewport({ scale: 1 });
      const [inhalt, ops] = [await s.getTextContent(), await s.getOperatorList()];
      const fett = f => /bold|black|heavy|semibold|demi/i.test(inhalt.styles[f]?.schriftname || '');
      seiten.push({ breite: v.width, hoehe: v.height, segmente: segmente(inhalt.items, v.height, n, fett) });
      let m = [1, 0, 0, 1, 0, 0]; const stapel = [];
      ops.fnArray.forEach((f, i) => {
        const a = ops.argsArray[i];
        if (f === p.OPS.save) stapel.push(m); else if (f === p.OPS.restore) m = stapel.pop() || m;
        else if (f === p.OPS.transform) m = mal(m, a);
        else if (f === p.OPS.paintFormXObjectBegin) { stapel.push(m); if (a?.[0]) m = mal(m, a[0]); } else if (f === p.OPS.paintFormXObjectEnd) m = stapel.pop() || m;
        else if (f === p.OPS.paintImageXObject) {
          const [id, w, h] = a, bw = Math.hypot(m[0], m[1]), bh = Math.hypot(m[2], m[3]);
          bilder.push({ s, id, w, h, flaeche: bw * bh / (v.width * v.height), n, y: v.height - m[5] });
        }
      });
    }
    const meta = await doc.getMetadata().catch(() => null);
    const e = lesePdfSeiten(seiten, String(meta?.info?.Title || ''));
    const scan = e.zeichen < 60 * seiten.length && bilder.some(b => b.flaeche > .4);
    if (e.zeichen < 40 || scan) throw Object.assign(new Error('Dieses PDF enthält keinen lesbaren Text, wahrscheinlich ist es ein Scan oder ein Foto. Es wurde nichts übernommen.'), { unlesbar: true });
    if (!e.brauchbar) throw Object.assign(new Error('In diesem PDF habe ich keine Zutaten und keine Zubereitung gefunden. Es wurde nichts übernommen.'), { unlesbar: true });
    // Foto: groß genug, kein Banner oder Logo; frühere Seiten und größere Fläche bevorzugt
    const gut = bilder.filter(b => b.w >= 240 && b.h >= 180 && b.w / b.h < 2.6 && b.h / b.w < 2.2 && b.flaeche > .012)
      .sort((a, b) => b.flaeche * (b.n === 1 ? 2 : 1) * Math.min(1, b.w * b.h / 250000) - a.flaeche * (a.n === 1 ? 2 : 1) * Math.min(1, a.w * a.h / 250000));
    for (const b of gut.slice(0, 3)) {
      const o = await obj(b.id.startsWith('g_') ? b.s.commonObjs : b.s.objs, b.id), blob = o && await alsBlob(o).catch(() => null);
      if (blob) { e.bild = blob; e.bildGroesse = [o.width, o.height]; break; }
    }
    if (!e.rezept.quelle.name && meta?.info?.Title) { const q = String(meta.info.Title).match(/[|\[–-]\s*([^|\[\]–]{3,60})\]?\s*$/); if (q) e.rezept.quelle.name = q[1].trim(); }
    return e;
  } finally { aufgabe.destroy(); }
}
