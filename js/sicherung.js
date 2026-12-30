// Sicherung als ZIP: rezepte.json und Ordner bilder/
import { zip, unzip, strToU8, strFromU8 } from '../lib/fflate.js';
import { pruefeRezept } from './modell.js';
import { S, alles, einspielen, setKv } from './daten.js';
export const FORMAT = 'rezepte-app-sicherung';

export async function erstelle() {
  const a = await alles(), da = new Map(a.bilder.map(b => [b.id, b.blob])), dateien = {};
  const rezepte = [];
  for (const r of a.rezepte) { const b = da.get(r.id); if (b) dateien[`bilder/${r.id}.jpg`] = [new Uint8Array(await b.arrayBuffer()), { level: 0 }]; rezepte.push({ ...r, bild: b ? `bilder/${r.id}.jpg` : null }); }
  dateien['rezepte.json'] = strToU8(JSON.stringify({ format: FORMAT, version: 1, erstellt: new Date().toISOString(), rezepte, zustand: a.zustand, pins: S.kv.pins, vorrat: S.kv.vorrat, einkauf: S.kv.einkauf }, null, 1));
  const roh = await new Promise((ok, nein) => zip(dateien, (e, d) => e ? nein(e) : ok(d)));
  return new Blob([roh], { type: 'application/zip' });
}
export async function ladeHerunter() {
  const blob = await erstelle(), a = document.createElement('a'), d = new Date();
  a.href = URL.createObjectURL(blob); a.download = `Rezepte_Sicherung_${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.zip`;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  await setKv('letzteSicherung', Date.now());
  return a.download;
}
const istBild = b => (b[0] === 0xff && b[1] === 0xd8) || (b[0] === 0x89 && b[1] === 0x50) || (b[0] === 0x52 && b[8] === 0x57);
const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
export async function pruefe(datei) {
  if (datei.size > 600e6) throw new Error('Die Datei ist zu groß für eine Sicherung.');
  const roh = new Uint8Array(await datei.arrayBuffer()); let summe = 0;
  const inhalt = await new Promise((ok, nein) => unzip(roh, { filter: f => { summe += f.originalSize; return summe < 800e6 && (/^bilder\/[\w-]{1,64}\.(jpg|jpeg|png|webp)$/.test(f.name) || f.name === 'rezepte.json'); } }, (e, d) => e ? nein(new Error('Diese Datei ist keine lesbare ZIP-Datei.')) : ok(d)));
  if (!inhalt['rezepte.json']) throw new Error('In dieser ZIP-Datei steckt keine Rezepte-Sicherung.');
  let j; try { j = JSON.parse(strFromU8(inhalt['rezepte.json'])); } catch { throw new Error('Die Sicherung ist beschädigt.'); }
  if (j?.format !== FORMAT || !Array.isArray(j.rezepte)) throw new Error('In dieser ZIP-Datei steckt keine Rezepte-Sicherung.');
  if (j.version > 1) throw new Error('Die Sicherung stammt aus einer neueren Version der App. Aktualisiere zuerst die App.');
  const bilder = new Map(), rezepte = j.rezepte.map(o => {
    const r = pruefeRezept(o, { mitId: true }), b = typeof o.bild === 'string' && inhalt[o.bild];
    if (b && istBild(b)) bilder.set(r.id, new Blob([b], { type: 'image/jpeg' }));
    return r;
  });
  const ids = new Set(rezepte.map(r => r.id));
  const zustand = (Array.isArray(j.zustand) ? j.zustand : []).filter(z => ids.has(z?.id)).map(z => ({ id: z.id, reiter: z.reiter === 'zubereitung' ? 'zubereitung' : 'zutaten', portionen: +z.portionen || null, faktor: +z.faktor || 1, zutaten: obj(z.zutaten), schritte: obj(z.schritte), scroll: obj(z.scroll) }));
  const kv = {};
  if (Array.isArray(j.pins)) kv.pins = j.pins.filter(x => ids.has(x));
  if (Array.isArray(j.vorrat)) kv.vorrat = j.vorrat.filter(x => typeof x === 'string').slice(0, 300);
  const e = obj(j.einkauf);
  if (e.auswahl) {
    const text = (x, n) => typeof x === 'string' ? x.slice(0, n) : '';
    kv.einkauf = { auswahl: Object.fromEntries(Object.entries(obj(e.auswahl)).filter(([k, v]) => ids.has(k) && v > 0 && v < 1000)),
      liste: Array.isArray(e.liste) ? e.liste.filter(p => typeof p?.key === 'string' && typeof p.name === 'string').map(p => ({ key: text(p.key, 200), basis: text(p.basis, 200), name: text(p.name, 200), abteilung: text(p.abteilung, 40), menge: text(p.menge, 200), optional: !!p.optional, haken: !!p.haken, weg: !!p.weg, dochKaufen: !!p.dochKaufen, quellen: (Array.isArray(p.quellen) ? p.quellen : []).map(q => ({ id: text(q?.id, 64), titel: text(q?.titel, 200), text: text(q?.text, 400) })) })) : null,
      eigene: (Array.isArray(e.eigene) ? e.eigene : []).map(x => ({ id: text(x?.id, 40), text: text(x?.text, 200), haken: !!x?.haken })) };
  }
  return { rezepte, bilder, zustand, kv };
}
export const spieleEin = (geprueft, ersetzen) => einspielen(geprueft, ersetzen);
