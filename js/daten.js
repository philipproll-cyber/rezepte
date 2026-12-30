// Speicher auf dem Gerät (IndexedDB). Upgrades legen nur fehlende Bereiche an und löschen nie etwas.
import { pruefeRezept, neueId, wandleAlt } from './modell.js';
import { verkleinere } from './bilder.js';
const NAME = 'rezepte-app', VERSION = 1, BEREICHE = { rezepte: 'id', bilder: 'id', thumbs: 'id', zustand: 'id', kv: null };
let db;
const p = r => new Promise((ok, nein) => { r.onsuccess = () => ok(r.result); r.onerror = () => nein(r.error); });
const ende = t => new Promise((ok, nein) => { t.oncomplete = ok; t.onerror = t.onabort = () => nein(t.error || new Error('Speichern nicht möglich')); });

export const S = { rezepte: new Map(), thumbs: new Map(), zustand: new Map(), kv: {} };
const STANDARD = () => ({ pins: [], vorrat: ['Salz', 'Pfeffer'], einkauf: { auswahl: {}, liste: null, eigene: [] }, entwuerfe: [], letzteSicherung: 0, letzteAenderung: 0, ersteNutzung: Date.now(), thema: 'auto' });

export async function oeffne() {
  const r = indexedDB.open(NAME, VERSION);
  r.onupgradeneeded = () => { for (const [n, k] of Object.entries(BEREICHE)) if (!r.result.objectStoreNames.contains(n)) r.result.createObjectStore(n, k ? { keyPath: k } : undefined); };
  db = await p(r);
  db.onversionchange = () => db.close();
  const t = db.transaction(['rezepte', 'thumbs', 'zustand', 'kv']);
  const [re, th, zu, kk, kv] = await Promise.all([p(t.objectStore('rezepte').getAll()), p(t.objectStore('thumbs').getAll()), p(t.objectStore('zustand').getAll()), p(t.objectStore('kv').getAllKeys()), p(t.objectStore('kv').getAll())]);
  S.rezepte = new Map(re.map(x => [x.id, wandleAlt(x)])); S.zustand = new Map(zu.map(x => [x.id, x]));
  for (const x of S.thumbs.values()) URL.revokeObjectURL(x);
  S.thumbs = new Map(th.map(x => [x.id, URL.createObjectURL(x.blob)]));
  S.kv = STANDARD(); kk.forEach((k, i) => { S.kv[k] = kv[i]; });
  for (const e of S.kv.entwuerfe) wandleAlt(e.rezept);
  if (!kk.includes('ersteNutzung')) setKv('ersteNutzung', S.kv.ersteNutzung);
}
export async function setKv(k, v) { S.kv[k] = v; const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); return ende(t); }
const geaendert = t => { S.kv.letzteAenderung = Date.now(); t.objectStore('kv').put(S.kv.letzteAenderung, 'letzteAenderung'); };
export const merkeAenderung = () => setKv('letzteAenderung', Date.now());

const setThumb = (id, blob) => { if (S.thumbs.has(id)) URL.revokeObjectURL(S.thumbs.get(id)); if (blob) S.thumbs.set(id, URL.createObjectURL(blob)); else S.thumbs.delete(id); };

// bild: undefined = unverändert, null = entfernen, Blob = neu
export async function speichere(r, bild) {
  r.geaendert = Date.now();
  const b = bild ? await verkleinere(bild) : null;
  const t = db.transaction(['rezepte', 'bilder', 'thumbs', 'kv'], 'readwrite');
  t.objectStore('rezepte').put(r);
  if (b) { t.objectStore('bilder').put({ id: r.id, blob: b.gross }); t.objectStore('thumbs').put({ id: r.id, blob: b.klein }); }
  if (bild === null) { t.objectStore('bilder').delete(r.id); t.objectStore('thumbs').delete(r.id); }
  geaendert(t); await ende(t);
  S.rezepte.set(r.id, r); if (bild !== undefined) setThumb(r.id, b?.klein);
}
export async function loesche(id) {
  const t = db.transaction(['rezepte', 'bilder', 'thumbs', 'zustand', 'kv'], 'readwrite');
  for (const n of ['rezepte', 'bilder', 'thumbs', 'zustand']) t.objectStore(n).delete(id);
  S.kv.pins = S.kv.pins.filter(x => x !== id); t.objectStore('kv').put(S.kv.pins, 'pins');
  delete S.kv.einkauf.auswahl[id]; t.objectStore('kv').put(S.kv.einkauf, 'einkauf');
  geaendert(t); await ende(t);
  S.rezepte.delete(id); S.zustand.delete(id); setThumb(id, null);
}
export async function dupliziere(id) {
  const r = structuredClone(S.rezepte.get(id)); r.id = neueId(); r.titel += ' (Kopie)'; r.erstellt = Date.now(); r.favorit = false;
  await speichere(r, (await ladeBild(id)) || undefined); return r;
}
export const ladeBild = async id => (await p(db.transaction('bilder').objectStore('bilder').get(id)))?.blob || null;
export const leererZustand = id => ({ id, reiter: 'zutaten', portionen: null, faktor: 1, zutaten: {}, schritte: {}, scroll: {} });
export const zustandVon = id => { if (!S.zustand.has(id)) S.zustand.set(id, leererZustand(id)); return S.zustand.get(id); };
export function speichereZustand(z) { const t = db.transaction('zustand', 'readwrite'); t.objectStore('zustand').put(z); return ende(t); }
export const faktorVon = (r, z) => r.portionen && !r.portionenBis ? (z?.portionen || r.portionen) / r.portionen : z?.faktor || 1;

export const alleBilder = async () => p(db.transaction('bilder').objectStore('bilder').getAll());
export async function alles() {
  return { bilder: await alleBilder(), rezepte: [...S.rezepte.values()], zustand: [...S.zustand.values()] };
}
// Alles in einem Zug schreiben: klappt es nicht vollständig, bleibt der alte Stand erhalten
export async function einspielen({ rezepte, bilder, zustand, kv }, ersetzen) {
  const fertig = new Map();
  for (const [id, blob] of bilder) if (ersetzen || !S.thumbs.has(id)) fertig.set(id, await verkleinere(blob));
  const t = db.transaction(Object.keys(BEREICHE), 'readwrite'), o = n => t.objectStore(n);
  let neu = 0, ergaenzt = 0;
  if (ersetzen) { for (const n of ['rezepte', 'bilder', 'thumbs', 'zustand']) o(n).clear(); }
  for (const r of rezepte) {
    const da = !ersetzen && S.rezepte.get(r.id);
    if (!da) { o('rezepte').put(r); neu++; }
    if (fertig.has(r.id)) {
      const b = fertig.get(r.id); o('bilder').put({ id: r.id, blob: b.gross }); o('thumbs').put({ id: r.id, blob: b.klein });
      if (da) { o('rezepte').put({ ...da, bildnachweis: r.bildnachweis }); ergaenzt++; }
    }
  }
  for (const z of zustand) if (ersetzen || !S.rezepte.has(z.id)) o('zustand').put(z);
  if (ersetzen) for (const k of ['pins', 'vorrat', 'einkauf']) o('kv').put(kv[k] ?? (k === 'vorrat' ? S.kv.vorrat : STANDARD()[k]), k);
  o('kv').put(Date.now(), 'letzteAenderung');
  await ende(t); db.close(); await oeffne();
  return { neu, ergaenzt };
}
export async function leereAlles() {
  const t = db.transaction(Object.keys(BEREICHE), 'readwrite');
  for (const n of ['rezepte', 'bilder', 'thumbs', 'zustand']) t.objectStore(n).clear();
  for (const k of ['pins', 'vorrat', 'einkauf', 'entwuerfe']) t.objectStore('kv').delete(k);
  await ende(t); db.close(); await oeffne();
}
export { pruefeRezept };
