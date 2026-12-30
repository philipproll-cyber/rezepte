// Datenmodell: Mengen lesen, Zutaten zerlegen und formatieren, Rezepte streng prüfen. Ohne Browser nutzbar.
// Ein Rezept kann mehrere Kategorien haben
export const KATEGORIEN = ['Frühstück', 'Hauptgericht', 'Suppe', 'Soße', 'Snack', 'Getränk', 'Gebäck', 'Vegetarisch', 'Fisch', 'Fleisch'];
// Altes Format mit genau einer „kategorie“ in die Liste „kategorien“ umwandeln
export function wandleAlt(r) {
  if (r && !Array.isArray(r.kategorien)) { r.kategorien = r.kategorie ? [r.kategorie] : []; delete r.kategorie; }
  return r;
}

const BRUCH = { '½': .5, '¼': .25, '¾': .75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': .125, '⅜': .375, '⅝': .625, '⅞': .875, '⅕': .2 };
const ZAHL = String.raw`(?:\d+\s+\d+\s*[\/⁄]\s*\d+|\d+\s*[\/⁄]\s*\d+|\d{1,3}(?:\.\d{3})+(?!\d)|\d+(?:[.,]\d+)?\s*[½¼¾⅓⅔⅛⅜⅝⅞⅕]?|[½¼¾⅓⅔⅛⅜⅝⅞⅕])`;
const MENGE_RE = new RegExp(String.raw`^(?:ca\.?\s*|etwa\s+|circa\s+)?(${ZAHL})(?:\s*(?:-|–|—|bis|to)\s*(${ZAHL}))?`, 'i');

export function zahl(t) {
  t = String(t).trim();
  let m;
  if ((m = t.match(/^(\d+)\s+(\d+)\s*[\/⁄]\s*(\d+)$/))) return +m[3] ? +m[1] + m[2] / m[3] : null;
  if ((m = t.match(/^(\d+)\s*[\/⁄]\s*(\d+)$/))) return +m[2] ? m[1] / m[2] : null;
  if (/^\d{1,3}(\.\d{3})+$/.test(t)) return +t.replace(/\./g, '');
  if ((m = t.match(/^(\d+(?:[.,]\d+)?)?\s*([½¼¾⅓⅔⅛⅜⅝⅞⅕])?$/)) && t) return (m[1] ? +m[1].replace(',', '.') : 0) + (m[2] ? BRUCH[m[2]] : 0);
  return null;
}

// Schreibweise → [Anzeige, Einheit für die Einkaufsliste, Faktor]
const EINHEITEN = [
  [/^(el|essl|eßl|esslöffel|eßlöffel)$/i, 'EL', 'EL', 1],
  [/^(tl|teel|teelöffel)$/i, 'TL', 'TL', 1],
  [/^(tbsp|tbs|tablespoons?)$/i, 'tbsp', 'EL', 1],
  [/^(tsp|teaspoons?|tea spoons?)$/i, 'tsp', 'TL', 1],
  [/^(heap(ing|ed) (tsp|teaspoons?|tea spoons?))$/i, 'heaping tsp', 'TL', 1],
  [/^((geh\.?|gehäufte[rn]?) (tl|teelöffel))$/i, 'gehäufte TL', 'TL', 1],
  [/^((gestr\.?|gestrichene[rn]?) (tl|teelöffel))$/i, 'gestrichene TL', 'TL', 1],
  [/^((geh\.?|gehäufte[rn]?) (el|esslöffel))$/i, 'gehäufte EL', 'EL', 1],
  [/^((gestr\.?|gestrichene[rn]?) (el|esslöffel))$/i, 'gestrichene EL', 'EL', 1],
  [/^(g|gr|gramm|grams?)$/i, 'g', 'g', 1], [/^(kg|kilo|kilogramm)$/i, 'kg', 'g', 1000],
  [/^(ml|milliliter)$/i, 'ml', 'ml', 1], [/^(cl)$/i, 'cl', 'ml', 10], [/^(dl)$/i, 'dl', 'ml', 100], [/^(l|liter|litres?)$/i, 'l', 'ml', 1000],
  [/^(oz|ounces?)$/i, 'oz', 'g', 28.35], [/^(lbs?|pounds?)$/i, 'lb', 'g', 453.6],
  [/^(tassen?)$/i, 'Tasse', 'Tasse', 1], [/^(cups?)$/i, 'cup', 'Cup', 1],
  [/^(prisen?|pinch(es)?)$/i, 'Prise', 'Prise', 1], [/^(bund|bunch(es)?)$/i, 'Bund', 'Bund', 1],
  [/^(dosen?|cans?)$/i, 'Dose', 'Dose', 1], [/^(handvoll|hand voll|handfuls?)$/i, 'Handvoll', 'Handvoll', 1],
  [/^(stück|stk|st)$/i, 'Stück', 'Stück', 1], [/^(päckchen|pck|pkg|pk|packung(en)?|pkt|paket)$/i, 'Pck.', 'Pck.', 1],
  [/^(zehen?|knoblauchzehen?|cloves?)$/i, 'Zehe', 'Zehe', 1], [/^(scheiben?|slices?)$/i, 'Scheibe', 'Scheibe', 1],
  [/^(becher)$/i, 'Becher', 'Becher', 1], [/^(glas|gläser)$/i, 'Glas', 'Glas', 1], [/^(msp|messerspitzen?)$/i, 'Msp.', 'Msp.', 1],
  [/^(stangen?)$/i, 'Stange', 'Stange', 1], [/^(zweige?)$/i, 'Zweig', 'Zweig', 1], [/^(spritzer)$/i, 'Spritzer', 'Spritzer', 1],
  [/^(tropfen)$/i, 'Tropfen', 'Tropfen', 1], [/^(flaschen?)$/i, 'Flasche', 'Flasche', 1],
];
const MEHRZAHL = { Tasse: 'Tassen', cup: 'cups', Cup: 'Cups', Prise: 'Prisen', Dose: 'Dosen', Zehe: 'Zehen', Scheibe: 'Scheiben', Glas: 'Gläser', Stange: 'Stangen', Zweig: 'Zweige', Flasche: 'Flaschen' };
export const einheitAnzeige = (e, n) => {
  if (!e) return '';
  if (/^(gehäufte|gestrichene) /.test(e)) return e.replace('gehäufte', 'geh.').replace('gestrichene', 'gestr.');
  return n != null && n > 1 && MEHRZAHL[e] ? MEHRZAHL[e] : e;
};
export function einheitFuerKauf(e) {
  if (!e) return ['Stück', 1];
  const t = EINHEITEN.find(x => x[1] === e || x[0].test(e));
  return t ? [t[2], t[3]] : [e, 1];
}
// Liest eine Einheit am Textanfang; Ergebnis [Anzeige, Rest] oder null
export function leseEinheit(t) {
  const w = t.split(/\s+/);
  for (const n of [3, 2, 1]) {
    if (w.length < n) continue;
    const kopf = w.slice(0, n).join(' ').replace(/\.$/, '');
    const e = EINHEITEN.find(x => x[0].test(kopf));
    if (e) return [e[1], w.slice(n).join(' ')];
  }
  return null;
}
export const NUR_MENGE = t => {
  const m = t.trim().match(MENGE_RE);
  if (!m) return false;
  const rest = t.trim().slice(m[0].length).trim();
  if (!rest) return true;
  const e = leseEinheit(rest);
  return !!e && !e[1];
};
export const HAT_MENGE = t => MENGE_RE.test(t.trim());

export const leereZutat = () => ({ menge: null, mengeBis: null, einheit: '', name: '', zusatz: '', optional: false, einkauf: '' });

export function parseZutat(roh) {
  const z = leereZutat();
  let t = String(roh).replace(/[\u00a0\u2009\u202f\t]/g, ' ').replace(/^[\s•·▪◦*‣☐□-]+(?=\D|\d)/, '').replace(/\s+/g, ' ').trim();
  if (/\boptional\b/i.test(t)) {
    z.optional = true;
    t = t.replace(/\(\s*optional\s*\)/ig, ' ').replace(/,?\s*\boptional\b\s*:?/ig, ' ').replace(/\(\s*[,;]\s*/g, '(').replace(/\s+/g, ' ').trim();
  }
  const m = t.match(MENGE_RE);
  if (m) {
    z.menge = zahl(m[1]);
    if (m[2]) z.mengeBis = zahl(m[2]);
    if (z.mengeBis != null && z.mengeBis <= z.menge) z.mengeBis = null;
    t = t.slice(m[0].length).trim();
    const e = leseEinheit(t);
    if (e) { z.einheit = e[0]; t = e[1]; }
  } else {
    const ein = t.match(/^(eine?n?|1)\s+(.+)$/i), e1 = ein && leseEinheit(ein[2]);
    const vage = t.match(/^(etwas|ein paar tropfen|ein paar|ein wenig|einige)\s+(.+)$/i);
    if (e1 && e1[1]) { z.menge = 1; z.einheit = e1[0]; t = e1[1]; }
    else if (vage) { z.einheit = vage[1].toLowerCase(); t = vage[2]; }
    else { const e = leseEinheit(t); if (e && e[1] && /^(Prise|Spritzer|Handvoll|Bund|Msp\.)$/.test(e[0])) { z.menge = 1; z.einheit = e[0]; t = e[1]; } }
  }
  t = t.replace(/^(of|von)\s+/i, '');
  const vorn = t.match(/^\(([^()]*)\)\s*(.+)$/);
  if (vorn) t = `${vorn[2]} (${vorn[1]})`;
  const k = t.match(/^([^(]+?)\s*\((.*)\)\s*$/);
  if (k && !/[()]/.test(k[2])) { t = k[1]; z.zusatz = k[2].trim(); }
  else {
    const c = t.search(/,\s|\s(oder|or)\s/i);
    if (c > 1 && !/\($/.test(t)) { z.zusatz = t.slice(c).replace(/^,\s*/, '').trim(); t = t.slice(0, c); }
  }
  z.name = t.replace(/[,;]\s*$/, '').trim();
  return z;
}

const SCHOEN = [[1 / 8, '⅛'], [1 / 4, '¼'], [1 / 3, '⅓'], [1 / 2, '½'], [2 / 3, '⅔'], [3 / 4, '¾']];
export function fmtZahl(n) {
  if (n == null) return '';
  if (n >= 20) return String(Math.round(n * (n < 100 ? 10 : 1)) / (n < 100 ? 10 : 1)).replace('.', ',');
  const g = Math.floor(n + 1e-6), r = n - g;
  if (r < .02) return g ? String(g) : String(Math.round(n * 100) / 100).replace('.', ',');
  if (r > .98) return String(g + 1);
  const s = SCHOEN.find(x => Math.abs(x[0] - r) < .012);
  if (s) return (g || '') + s[1];
  return String(Math.round(n * 100) / 100).replace('.', ',');
}
export function fmtMenge(z, f = 1) {
  const a = z.menge == null ? '' : fmtZahl(z.menge * f) + (z.mengeBis != null ? '–' + fmtZahl(z.mengeBis * f) : '');
  const e = einheitAnzeige(z.einheit, z.menge == null ? null : (z.mengeBis ?? z.menge) * f);
  return [a, e].filter(Boolean).join(' ');
}
// Mengen in Zusätzen wie „ca. 200–250 g“ mitrechnen
export function skaliereZusatz(t, f) {
  if (!t || f === 1) return t || '';
  return t.replace(new RegExp(String.raw`(${ZAHL})(?:\s*(–|-|bis)\s*(${ZAHL}))?(\s*)(g|kg|ml|l|EL|TL)(?![\wäöüß])`, 'g'), (_, a, s, b, l, e) =>
    fmtZahl(zahl(a) * f) + (b ? s + fmtZahl(zahl(b) * f) : '') + (l || ' ') + e);
}
const klammer = s => /^(oder|or|und|nach|für|zum|in|ohne)\b/i.test(s) ? ' ' + s : ` (${s})`;
export const fmtName = (z, f = 1) => z.name + (z.zusatz ? klammer(skaliereZusatz(z.zusatz, f)) : '');
export const fmtZeile = z => (z.optional ? 'optional: ' : '') + [fmtMenge(z), fmtName(z)].filter(Boolean).join(' ');

export function parsePortionen(t) {
  const m = String(t || '').match(/(\d+)(?:\s*(?:-|–|bis)\s*(\d+))?/);
  return m ? { portionen: +m[1] || null, portionenBis: m[2] && +m[2] > +m[1] ? +m[2] : null } : { portionen: null, portionenBis: null };
}
export function parseDauer(t) {
  t = String(t || '');
  const s = t.match(new RegExp(`(${ZAHL})\\s*(?:stunden?|std\\.?|h\\b|hours?|hrs?)`, 'i')), m = t.match(/(\d+)(?:\s*[-–]\s*(\d+))?\s*(?:minuten?|min\b|mins\b|minutes?)/i);
  const n = (s ? zahl(s[1]) * 60 : 0) + (m ? +(m[2] || m[1]) : 0);
  return n ? Math.round(n) : null;
}
export function fmtDauer(n) {
  if (!n) return '';
  const h = Math.floor(n / 60), m = n % 60;
  return [h && `${h} Std.`, m && `${m} Min.`].filter(Boolean).join(' ');
}

export const neueId = () => 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export function leeresRezept() {
  return { id: neueId(), titel: '', untertitel: '', kategorien: [], favorit: false, portionen: null, portionenBis: null, zeitMin: null, zeitText: '', vorlauf: '',
    gruppen: [{ name: '', zutaten: [] }], schritte: [], hinweise: [], naehrwerte: null, quelle: { name: '', url: '' }, bildnachweis: null, erstellt: Date.now(), geaendert: Date.now() };
}

// Strenge Prüfung fremder Daten. Gibt ein neu aufgebautes Rezept zurück; unbekannte Felder fallen weg. Wirft Error mit deutscher Meldung.
export function pruefeRezept(o, { mitId = false } = {}) {
  const objekt = v => v && typeof v === 'object' && !Array.isArray(v);
  if (!objekt(o)) throw new Error('Das Rezept hat nicht das erwartete Format.');
  const wo = typeof o.titel === 'string' && o.titel.trim() ? `„${o.titel.trim().slice(0, 60)}“: ` : '';
  const fehl = t => { throw new Error(wo + t); };
  const text = (v, feld, max, pflicht) => {
    if (v == null) v = '';
    if (typeof v !== 'string') fehl(`„${feld}“ muss Text sein.`);
    v = v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim();
    if (pflicht && !v) fehl(`„${feld}“ fehlt.`);
    if (v.length > max) fehl(`„${feld}“ ist zu lang.`);
    return v;
  };
  const num = (v, feld, max = 100000) => {
    if (v == null || v === '') return null;
    if (typeof v !== 'number' || !isFinite(v) || v < 0 || v > max) fehl(`„${feld}“ muss eine Zahl sein.`);
    return v;
  };
  const liste = (v, feld, max) => {
    if (v == null) return [];
    if (!Array.isArray(v)) fehl(`„${feld}“ muss eine Liste sein.`);
    if (v.length > max) fehl(`„${feld}“ hat zu viele Einträge.`);
    return v;
  };
  const bool = (v, feld) => { if (v == null) return false; if (typeof v !== 'boolean') fehl(`„${feld}“ muss true oder false sein.`); return v; };
  const link = (v, feld) => { v = text(v, feld, 2000); if (v && !/^https?:\/\/[^\s]+$/i.test(v)) fehl(`„${feld}“ ist keine gültige Internetadresse.`); return v; };
  const r = leeresRezept();
  r.titel = text(o.titel, 'titel', 200, true);
  r.untertitel = text(o.untertitel, 'untertitel', 300);
  const kat = liste(o.kategorien ?? (o.kategorie ? [o.kategorie] : []), 'kategorien', 40);
  for (const k of kat) if (!KATEGORIEN.includes(k)) fehl(`Kategorie „${String(k).slice(0, 40)}“ gibt es nicht.`);
  r.kategorien = KATEGORIEN.filter(k => kat.includes(k));
  r.favorit = bool(o.favorit, 'favorit');
  r.portionen = num(o.portionen, 'portionen', 500) || null;
  r.portionenBis = num(o.portionenBis, 'portionenBis', 500) || null;
  r.zeitMin = num(o.zeitMin, 'zeitMin') || null;
  r.zeitText = text(o.zeitText, 'zeitText', 200);
  r.vorlauf = text(o.vorlauf, 'vorlauf', 600);
  r.gruppen = liste(o.gruppen, 'gruppen', 40).map(g => {
    if (!objekt(g)) fehl('Eine Zutatengruppe hat das falsche Format.');
    return { name: text(g.name, 'Gruppenname', 200), zutaten: liste(g.zutaten, 'zutaten', 200).map(z => {
      if (!objekt(z)) fehl('Eine Zutat hat das falsche Format.');
      const n = { menge: num(z.menge, 'menge'), mengeBis: num(z.mengeBis, 'mengeBis'), einheit: text(z.einheit, 'einheit', 40), name: text(z.name, 'name der Zutat', 300, true),
        zusatz: text(z.zusatz, 'zusatz', 400), optional: bool(z.optional, 'optional'), einkauf: text(z.einkauf, 'einkauf', 120) };
      if (n.menge == null) n.mengeBis = null;
      if (n.einheit) { const e = leseEinheit(n.einheit); if (e && !e[1]) n.einheit = e[0]; }
      return n;
    }) };
  });
  if (!r.gruppen.length) r.gruppen = [{ name: '', zutaten: [] }];
  r.schritte = liste(o.schritte, 'schritte', 200).map(s => {
    if (typeof s === 'string') s = { text: s };
    if (!objekt(s)) fehl('Ein Schritt hat das falsche Format.');
    return { abschnitt: text(s.abschnitt, 'abschnitt', 200), text: text(s.text, 'Text des Schritts', 4000, true) };
  });
  r.hinweise = liste(o.hinweise, 'hinweise', 40).map(s => {
    if (typeof s === 'string') s = { text: s };
    if (!objekt(s)) fehl('Ein Hinweis hat das falsche Format.');
    return { titel: text(s.titel, 'titel des Hinweises', 200), text: text(s.text, 'Text des Hinweises', 4000, true) };
  });
  if (o.naehrwerte != null) {
    if (!objekt(o.naehrwerte)) fehl('„naehrwerte“ hat das falsche Format.');
    const n = {}; for (const k of ['kcal', 'kohlenhydrate', 'eiweiss', 'fett']) n[k] = num(o.naehrwerte[k], k, 20000);
    r.naehrwerte = Object.values(n).some(v => v != null) ? n : null;
  }
  if (o.quelle != null) { if (!objekt(o.quelle)) fehl('„quelle“ hat das falsche Format.'); r.quelle = { name: text(o.quelle.name, 'name der Quelle', 300), url: link(o.quelle.url, 'Link zur Quelle') }; }
  if (o.bildnachweis != null) {
    if (!objekt(o.bildnachweis)) fehl('„bildnachweis“ hat das falsche Format.');
    const b = o.bildnachweis;
    r.bildnachweis = { urheber: text(b.urheber, 'urheber', 300), lizenz: text(b.lizenz, 'lizenz', 200), lizenzUrl: link(b.lizenzUrl, 'lizenzUrl'), quelle: link(b.quelle, 'Bildquelle') };
    if (!Object.values(r.bildnachweis).some(Boolean)) r.bildnachweis = null;
  }
  if (mitId) {
    if (typeof o.id !== 'string' || !/^[\w-]{1,64}$/.test(o.id)) fehl('Die Kennung ist ungültig.');
    r.id = o.id;
    r.erstellt = num(o.erstellt, 'erstellt', 1e14) || Date.now();
    r.geaendert = num(o.geaendert, 'geaendert', 1e14) || r.erstellt;
  }
  return r;
}

export function claudeAnweisung() {
  return `Lies das angehängte Rezept (PDF, Foto oder Scan) und gib es als JSON zurück. Antworte nur mit dem JSON, ohne Text davor oder danach.

Regeln:
- Nichts erfinden. Was nicht im Rezept steht, bleibt null oder "".
- Zahlen als Zahl schreiben (0.5 statt "½"). Bei Spannen wie "2–3" ist menge 2 und mengeBis 3.
- Einheiten: g, kg, ml, l, EL, TL, Prise, Bund, Dose, Tasse, Handvoll, Pck., Zehe, Scheibe. Bei Stückzahlen bleibt einheit "".
- zusatz enthält Angaben wie "gerieben" oder "Sashimi-Qualität".
- einkauf ist der deutsche Name der Zutat, nur wenn das Rezept in einer anderen Sprache geschrieben ist, sonst "".
- Zutatengruppen erhalten. Gibt es keine, dann eine Gruppe mit name "".
- vorlauf nur füllen, wenn etwas am Vortag oder Stunden vorher passieren muss, z. B. "Erdnüsse über Nacht".
- kategorien ist eine Liste mit einer oder mehreren von: ${KATEGORIEN.join(', ')}. "Vegetarisch" nur, wenn das Rezept weder Fleisch noch Fisch enthält.
- Werbung, Kommentare und Navigation weglassen.

Format:
{
  "titel": "Name des Rezepts",
  "untertitel": "",
  "kategorien": ["Hauptgericht"],
  "portionen": 4,
  "portionenBis": null,
  "zeitMin": 60,
  "zeitText": "",
  "vorlauf": "",
  "gruppen": [
    { "name": "Marinade", "zutaten": [
      { "menge": 4, "mengeBis": null, "einheit": "EL", "name": "Sojasauce", "zusatz": "", "optional": false, "einkauf": "" }
    ] }
  ],
  "schritte": [ { "abschnitt": "", "text": "Erster Schritt." } ],
  "hinweise": [ { "titel": "Tipp", "text": "Text des Tipps." } ],
  "naehrwerte": { "kcal": null, "kohlenhydrate": null, "eiweiss": null, "fett": null },
  "quelle": { "name": "", "url": "" }
}`;
}
export function leseClaudeAntwort(t) {
  const a = t.indexOf('{'), b = t.lastIndexOf('}');
  if (a < 0 || b < a) throw new Error('In dem Text steckt kein Rezept. Kopiere die ganze Antwort von Claude, von der ersten bis zur letzten geschweiften Klammer.');
  let o;
  try { o = JSON.parse(t.slice(a, b + 1)); } catch { throw new Error('Die Antwort ist unvollständig oder beschädigt. Kopiere sie noch einmal ganz.'); }
  const r = pruefeRezept(o);
  if (!r.gruppen.some(g => g.zutaten.length) && !r.schritte.length) throw new Error('Das Rezept enthält weder Zutaten noch Schritte.');
  return r;
}
