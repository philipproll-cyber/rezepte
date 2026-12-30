// Erkennt Rezepte in Textstücken mit Positionen (PDF) oder in eingefügtem Text. Ohne Browser nutzbar.
import { leeresRezept, parseZutat, parsePortionen, parseDauer, HAT_MENGE, NUR_MENGE, leseEinheit } from './modell.js';

const RE = {
  zutaten: /^(die )?(zutaten(liste)?|ingredients|du brauchst|das brauchst du|was du brauchst)(?![\p{L}])/iu,
  zubereitung: /^(die )?(zubereitung(sschritte)?|anleitung|arbeitsschritte|so (wird|geht)['’]?\s?(e?s)?( gemacht)?|instructions|directions|method|preparation|kochanleitung|schritt für schritt)(?![\p{L}])/iu,
  tipp: /^((unser |mein |profi-?|küchen-?)?tipps?|tip|hinweise?|notizen?|notes?|varianten?|gut zu wissen)(?![\p{L}])/iu,
  naehr: /^(nährwerte?|nährwertangaben|nutrition( facts)?|pro portion|je portion|per serving)(?![\p{L}])/iu,
  stopp: /^(kommentare?|bewertungen|das könnte (dir|dich|euch|sie|ihnen)|(mehr|weitere|ähnliche|passende|beliebte|unsere) (\p{L}+ )?rezepte|newsletter|auch interessant|related|you may also|jetzt entdecken|mehr zum thema|impressum|datenschutz)/iu,
};
const MUELL = /^(https?:\/\/\S+|www\.\S+|\d+\s*\/\s*\d+|seite \d+.*|\d{1,2}\.\d{1,2}\.\d{2,4}(,?\s*\d{1,2}:\d{2}.*)?|anzeige|werbung|advertisement|drucken|teilen|merken|speichern|pinterest|facebook|whatsapp|menü|suche|login|anmelden|abonnieren|zum rezept|rezept (drucken|speichern|teilen)|jetzt bewerten|\d+ (bewertungen|kommentare)|[★☆⭐\s]+|cookies?.*)$/i;
const FOTO = /^(?:foto(?:credit|s)?|bild(?:nachweis|quelle)?|©|photo(?: by)?)\s*[:©]?\s*(.{2,120})$/i;
const MENGENHINWEIS = /portionsrechner|mengenangaben .*(beziehen|bezogen)/i;
const NUMMER = /^(?:schritt\s*)?(\d{1,2})\s*[.):]\s*(?=\D|$)|^schritt\s*(\d{1,2})\s*$/i;

const median = a => a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : 0;
const istKopf = (t, re) => t.length < 60 && re.test(t);

function ueberschrift(t) {
  if (istKopf(t, RE.zutaten) && !/[.!?]$/.test(t)) return 'zutaten';
  if (istKopf(t, RE.zubereitung) && !/[.!?]$/.test(t) && !parseDauer(t)) return 'zubereitung';
  if (istKopf(t, RE.stopp)) return 'stopp';
  if (RE.tipp.test(t) && (t.length < 30 || /^[^:]{3,20}:/.test(t))) return 'tipp';
  if (RE.naehr.test(t)) return 'naehr';
  return null;
}

// Bricht zusammengehörige Zeilen wieder zusammen, Trennstriche werden aufgelöst
export function verbinde(a, b) {
  if (!a) return b;
  if (/\p{Ll}[-\u00ad]$/u.test(a) && /^\p{Ll}/u.test(b) && !/^(und|oder|bzw)\b/.test(b)) return a.slice(0, -1) + b;
  if (/[-–\/]$/.test(a) && /\S[-\/]$/.test(a)) return a + b;
  return a + ' ' + b;
}

// ---------- PDF: Zeilen und Spalten ----------
function reihen(segs) {
  const s = [...segs].sort((a, b) => a.seite - b.seite || a.y - b.y || a.x - b.x), aus = [];
  for (const g of s) {
    const r = aus[aus.length - 1];
    if (r && r[0].seite === g.seite && Math.abs(r[0].y - g.y) < Math.max(2, .45 * Math.min(r[0].gr, g.gr))) r.push(g); else aus.push([g]);
  }
  for (const r of aus) r.sort((a, b) => a.x - b.x);
  return aus;
}
const kleb = (a, b) => ({ ...a, x2: b.x2, text: a.text + ' ' + b.text, fett: a.fett && b.fett, font: b.font });

function strom(segs, breite) {
  const zeilen = [];
  for (const r of reihen(segs)) {
    const teile = [];
    for (const g of r) {
      const l = teile[teile.length - 1];
      if (l && (NUR_MENGE(l.text) || /^\d{1,2}[.)]$/.test(l.text) || g.x - l.x2 < 1.3 * g.gr)) teile[teile.length - 1] = kleb(l, g);
      else teile.push(g);
    }
    zeilen.push(teile);
  }
  // Zutaten können in zwei Spalten stehen: spaltenweise statt zeilenweise lesen
  const aus = []; let block = null;
  const leeren = () => {
    if (!block) return;
    const zweite = block.flatMap(t => t.slice(1).map(g => g.x));
    if (zweite.length >= 2) {
      const x = Math.min(...zweite) - .02 * breite, alle = block.flat();
      const seiten = [...new Set(alle.map(g => g.seite))];
      for (const s of seiten) aus.push(...alle.filter(g => g.seite === s && g.x < x), ...alle.filter(g => g.seite === s && g.x >= x));
    } else for (const t of block) aus.push(...t);
    block = null;
  };
  for (const t of zeilen) {
    const u = ueberschrift(t[0].text);
    if (u) { leeren(); aus.push(...t); if (u === 'zutaten') block = []; }
    else if (block) block.push(t);
    else aus.push(t.reduce(kleb));
  }
  leeren();
  return aus;
}

function gliedere(zeilen, start) {
  const t = { kopf: [], zutaten: [], zubereitung: [], tipp: [], naehr: [], koepfe: [] };
  let wo = start;
  for (const z of zeilen) {
    const u = ueberschrift(z.text);
    if (u === 'naehr') { t.naehr.push(z); if (wo === 'tipp') wo = 'naehr'; else if (wo !== 'kopf' && z.text.length < 30) wo = 'naehr'; continue; }
    if (u) {
      wo = u; t.koepfe.push(z);
      const rest = z.text.replace(RE[u], '').replace(/^\s*[:–-]?\s*/, '');
      if (u === 'tipp' && rest.length > 3) t.tipp.push({ ...z, text: rest });
      if (u === 'zutaten' && /^für (den|die|das)\s/i.test(rest)) t.zutaten.push({ ...z, text: rest.replace(/:$/, '') + ':', fett: true });
      continue;
    }
    if (wo === 'stopp') continue;
    // Lange Sätze oder nummerierte Schritte mitten in den Zutaten gehören zur Zubereitung
    if (wo === 'zutaten' && t.zutaten.length && ((z.text.length > 85 && /[a-zäöü]\s/.test(z.text)) || /^\d{1,2}[.)]\s+\p{Lu}\p{L}+ .{20,}/u.test(z.text))) wo = 'zubereitung';
    t[wo].push(z);
  }
  return t;
}

// ---------- Abschnitte auswerten ----------
function leseZutaten(zeilen, unsicher) {
  const gruppen = []; let g = null;
  // Ohne lesbare Schriftnamen: Gruppen stehen in einer anderen Schrift als die Zutaten mit Menge
  const schriften = {}; for (const z of zeilen) if (z.font && HAT_MENGE(z.text)) schriften[z.font] = (schriften[z.font] || 0) + 1;
  const ueblich = !zeilen.some(z => z.fett) && Object.keys(schriften).sort((a, b) => schriften[b] - schriften[a])[0];
  const vielFett = zeilen.length && zeilen.filter(z => z.fett).length > zeilen.length * .6;
  const gr = median(zeilen.map(z => z.gr || 0));
  const roh = [];
  for (let i = 0; i < zeilen.length; i++) {
    const z = zeilen[i]; let text = z.text.replace(/^[•·▪◦*‣☐□]\s*/, '').trim();
    if (!text || MENGENHINWEIS.test(text)) continue;
    if (/^(\+|-|−|–)$/.test(text) || (/^(für\s*)?\d*\s*(portion(en)?|personen|servings)$/i.test(text))) continue;
    const l = roh[roh.length - 1];
    if (l && !l.gruppe && NUR_MENGE(l.text) && !HAT_MENGE(text)) { l.text += ' ' + text; continue; }
    const kurz = text.length < 60, menge = HAT_MENGE(text);
    const gruppe = !menge && kurz && (/:$/.test(text) || (z.fett && !vielFett) || (ueblich && z.font !== ueblich) || (z.gr > gr * 1.12 && gr) || (/^(für (den|die|das)|außerdem)\b/i.test(text)));
    if (!gruppe && l && !l.gruppe && !menge && (/^[(]|^(und|oder|bzw|or|and)\s/.test(text) || (/^\p{Ll}/u.test(text) && z.x != null && !leseEinheit(text)) || (l.text.split('(').length > l.text.split(')').length) || /[,-]$/.test(l.text))) { l.text = verbinde(l.text, text); continue; }
    roh.push({ text, gruppe });
  }
  for (const z of roh) {
    if (z.gruppe) { g = { name: z.text.replace(/:$/, '').trim(), zutaten: [] }; gruppen.push(g); continue; }
    if (!g) { g = { name: '', zutaten: [] }; gruppen.push(g); }
    const p = parseZutat(z.text);
    if (!p.name) { p.name = z.text; p.menge = p.mengeBis = null; p.einheit = ''; unsicher.add(p); }
    if (z.text.length > 70 || /\d/.test(p.name) || (p.menge == null && p.name.split(' ').length > 4)) unsicher.add(p);
    g.zutaten.push(p);
  }
  return gruppen.filter(x => x.zutaten.length || x.name);
}

function leseSchritte(zeilen, unsicher) {
  zeilen = zeilen.filter(z => !MENGENHINWEIS.test(z.text) && !FOTO.test(z.text));
  const nummern = zeilen.map(z => z.text.match(NUMMER)).filter(Boolean).map(m => +(m[1] || m[2]));
  const nummeriert = nummern.length >= 2 && nummern[0] === 1 && nummern[1] === 2;
  const abst = zeilen.slice(1).map((z, i) => z.seite === zeilen[i].seite && z.y != null ? z.y - zeilen[i].y : null).filter(d => d > 0);
  const zeilenAbstand = abst.length ? Math.min(...abst) : 0, locker = zeilenAbstand > 1.7 * median(zeilen.map(z => z.gr || 10));
  const schritte = []; let l = null, abschnitt = '';
  const neu = t => { l = { abschnitt, text: t.trim() }; schritte.push(l); };
  zeilen.forEach((z, i) => {
    let t = z.text.replace(/^[•·▪◦*‣»]\s*/, '').trim(); if (!t) return;
    const m = t.match(NUMMER), v = zeilen[i - 1];
    if (nummeriert && m) { t = t.slice(m[0].length).trim(); if (z.fett && t && t.length < 60 && !/[.!]$/.test(t)) { abschnitt = t; l = null; } else neu(t); return; }
    if (z.fett && t.length < 60 && !/[.!,]$/.test(t) && !(l && !/[.!:]$/.test(l.text) && !zeilen[i - 1]?.fett)) { abschnitt = t.replace(/:$/, ''); l = null; return; }
    if (!l) return neu(t);
    let getrennt;
    if (nummeriert) getrennt = false;
    else if (z.y != null) getrennt = z.seite === v.seite ? z.y - v.y > zeilenAbstand * 1.3 || (locker && /[.!?:]$/.test(l.text)) : /[.!?:]$/.test(l.text);
    else getrennt = z.absatz || /[.!?:)]$/.test(l.text) || /^\p{Lu}/u.test(t);
    if (getrennt) neu(t); else l.text = verbinde(l.text, t);
  });
  const gut = schritte.filter(s => s.text);
  for (const s of gut) if (s.text.length < 12 || /^\p{Ll}/u.test(s.text) || s.text.length > 900) unsicher.add(s);
  return gut;
}

function leseTipps(zeilen) {
  const aus = []; let l = '';
  zeilen.forEach((z, i) => { const v = zeilen[i - 1]; if (l && v && ((z.y != null && z.seite === v.seite && z.y - v.y > 2.4 * (z.gr || 10)) || (z.absatz && /[.!?]$/.test(l)))) { aus.push(l); l = ''; } l = verbinde(l, z.text.trim()); });
  if (l) aus.push(l);
  return aus.filter(t => t.length > 3).map(text => ({ titel: 'Tipp', text }));
}

function leseAngaben(r, texte) {
  const alles = texte.join('\n');
  let m = alles.match(/(\d+)(?:\s*(?:-|–|bis)\s*(\d+))?\s*(?:portion(?:en)?|personen|pers\.|servings|people)\b/i)
    || alles.match(/(?:portionen|personen|servings|serves|yields?|ergibt)\s*:?\s*(?:für\s*)?(\d+)(?:\s*(?:-|–|bis)\s*(\d+))?/i);
  if (m) Object.assign(r, parsePortionen(m[1] + (m[2] ? '-' + m[2] : '')));
  for (const re of [/(?:fertig in|gesamtzeit|gesamt|insgesamt|total time|total)\s*:?\s*([^\n]{0,50})/gi, /(?:zubereitungszeit|zubereitung|dauer|zeit|koch-?\/?backzeit|arbeitszeit|ready in|cook time)[^\S\n]*:?[^\S\n]*([^\n]{0,50})/gi, /^\s*((?:ca\. )?\d[^\n]{0,25}(?:min|stunde|std)[^\n]{0,20})$/gim]) {
    const x = [...alles.matchAll(re)].find(x => parseDauer(x[1])); if (x) { r.zeitMin = parseDauer(x[1]); break; }
  }
  const n = re => { const x = alles.match(re); return x ? +(x[1] || x[2]).replace(',', '.') : null; };
  const w = { kcal: n(/(\d+(?:[.,]\d+)?)\s*kcal/i), kohlenhydrate: n(/(?:kohlenhydrate|carb(?:ohydrate)?s?|\bKH)\s*:?\s*(\d+(?:[.,]\d+)?)\s*g|(\d+(?:[.,]\d+)?)\s*g\s*(?:kohlenhydrate|KH\b)/i),
    eiweiss: n(/(?:eiweiß|eiweiss|protein)\s*:?\s*(\d+(?:[.,]\d+)?)\s*g|(\d+(?:[.,]\d+)?)\s*g\s*(?:eiweiß|protein)/i), fett: n(/(?:\bfett|\bfat)\s*:?\s*(\d+(?:[.,]\d+)?)\s*g|(\d+(?:[.,]\d+)?)\s*g\s*fett/i) };
  if (Object.values(w).some(x => x != null)) r.naehrwerte = w;
  for (const t of texte) if ((m = t.match(FOTO))) { r.bildnachweis = { urheber: m[1].trim(), lizenz: '', lizenzUrl: '', quelle: '' }; break; }
}

const FISCH = /lachs|fisch(?!s(auce|oße))|forelle|kabeljau|garnele|shrimp|krabbe|matjes|hering|sardelle|salmon|\btuna\b|\bcod\b/i;
const FLEISCH = /fleisch(?!tomate)|hähnchen|hühn|huhn|\bpute|rinder|rindsw|schwein|speck|schinken|salami|wurst|würst|chorizo|\blamm|\bente\b|chicken|\bbeef|\bpork|bacon|turkey/i;
// Vorschlag, den man in der Vorschau prüft. „Vegetarisch“ wird bewusst nie geraten.
export function rateKategorien(r) {
  const t = r.titel.toLowerCase(), alles = [r.titel, ...r.gruppen.flatMap(g => g.zutaten.map(z => z.name))].join('\n');
  const art = /suppe|eintopf|soup|brühe/.test(t) ? 'Suppe'
    : /soße|sauce|dip|dressing|pesto|chutney/.test(t) && !/ (mit|in|with) /.test(t) ? 'Soße'
    : /shake|smoothie|tee\b|lassi|saft|limonade|drink|latte|milch$/.test(t) ? 'Getränk'
    : /porridge|müsli|granola|frühstück|pancake|pfannkuchen|breakfast/.test(t) ? 'Frühstück'
    : /kuchen|muffin|keks|plätzchen|cookies|brot\b|brötchen|torte|gebäck|croissant|waffel|\bcake\b|\bbread\b/.test(t) ? 'Gebäck'
    : /balls|riegel|snack|nussmix|cracker/.test(t) ? 'Snack' : 'Hauptgericht';
  return [art, FISCH.test(alles) && 'Fisch', FLEISCH.test(alles) && 'Fleisch'].filter(Boolean);
}

const VORLAUF = /(über nacht|am vor(abend|tag)|mindestens \d+ stunden|\d+\s*[-–bis ]*\d*\s*stunden)/i;
function fertig(r, unsicher) {
  const s = r.schritte.find(x => VORLAUF.test(x.text) && /einweich|quell|ziehen|marinier|kühl|ruhen|gehen/i.test(x.text));
  if (s) { const satz = s.text.split(/(?<=[.!?])\s+(?=\p{Lu})/u).find(x => VORLAUF.test(x)); if (satz) { r.vorlauf = 'Vorher: ' + satz; unsicher.add('vorlauf'); } }
  r.kategorien = rateKategorien(r); unsicher.add('kategorien');
  if (!r.gruppen.length) r.gruppen = [{ name: '', zutaten: [] }];
  if (!r.titel) unsicher.add('titel');
  if (!r.portionen) unsicher.add('portionen');
  const zutaten = r.gruppen.reduce((n, g) => n + g.zutaten.length, 0);
  if (!zutaten) unsicher.add('zutaten');
  if (!r.schritte.length) unsicher.add('schritte');
  return { rezept: r, unsicher, brauchbar: zutaten >= 2 || r.schritte.length >= 2, zeichen: 0 };
}

function wiederholte(seiten) {
  // Kopf- und Fußzeilen: gleicher Text an gleicher Stelle auf mehreren Seiten
  const n = new Map();
  for (const s of seiten) for (const t of new Set(s.segmente.map(g => g.text.replace(/\d+/g, '#') + '@' + Math.round(g.y / 6)))) n.set(t, (n.get(t) || 0) + 1);
  return g => seiten.length > 1 && (n.get(g.text.replace(/\d+/g, '#') + '@' + Math.round(g.y / 6)) || 0) > 1;
}

// seiten: [{breite, hoehe, segmente:[{seite,x,x2,y,gr,fett,text}]}]
export function lesePdfSeiten(seiten, metaTitel = '') {
  const unsicher = new Set(), r = leeresRezept(), doppelt = wiederholte(seiten);
  const segs = seiten.flatMap(s => s.segmente).filter(g => !MUELL.test(g.text) && !doppelt(g));
  const breite = seiten[0]?.breite || 600, hoehe = seiten[0]?.hoehe || 800;
  const Z = segs.find(g => ueberschrift(g.text) === 'zutaten');
  const Pn = segs.filter(g => ueberschrift(g.text) === 'zubereitung');
  const P = Pn.find(g => Z && g.seite === Z.seite && Math.abs(g.x - Z.x) > .2 * breite && Math.abs(g.y - Z.y) < .3 * hoehe) || Pn[0];
  let t;
  const zwei = Z && P && Z.seite === P.seite && Math.abs(P.x - Z.x) > .2 * breite && Math.abs(P.y - Z.y) < .3 * hoehe;
  if (zwei) {
    const xr = Math.max(Z.x, P.x) - .02 * breite, yo = Math.min(Z.y, P.y) - .5 * Z.gr;
    const oben = g => g.seite < Z.seite || (g.seite === Z.seite && g.y < yo);
    const kopf = reihen(segs.filter(oben)).flat(), unten = segs.filter(g => !oben(g));
    const a = gliedere(strom(unten.filter(g => g.x < xr), breite), Z.x < P.x ? 'zutaten' : 'zubereitung');
    const b = gliedere(strom(unten.filter(g => g.x >= xr), breite), Z.x < P.x ? 'zubereitung' : 'zutaten');
    const [zu, pr] = Z.x < P.x ? [a, b] : [b, a];
    t = { kopf, zutaten: zu.zutaten.concat(pr.zutaten), zubereitung: pr.zubereitung.concat(zu.zubereitung), tipp: a.tipp.concat(b.tipp), naehr: a.naehr.concat(b.naehr), koepfe: a.koepfe.concat(b.koepfe) };
  } else t = gliedere(strom(segs, breite), 'kopf');

  // Titel: größte Schrift im Kopf der ersten Seite
  const kand = (t.kopf.length ? t.kopf : segs.slice(0, 12)).filter(g => g.seite === (t.kopf[0] || segs[0])?.seite && /\p{L}{3}/u.test(g.text) && !FOTO.test(g.text) && !ueberschrift(g.text));
  const max = Math.max(0, ...kand.map(g => g.gr));
  const gross = kand.filter(g => g.gr > max * .95);
  if (gross.length) {
    let titel = gross[0].text, v = gross[0];
    for (const g of gross.slice(1, 4)) if (g.y - v.y < 2 * g.gr) { titel = verbinde(titel, g.text); v = g; }
    r.titel = titel.replace(/^rezept(?: für)?\s*[:–-]\s*/i, '').slice(0, 200);
    if (max < 1.15 * median(segs.map(g => g.gr))) unsicher.add('titel');
  }
  const meta = metaTitel.replace(/\s*[|\[–-]\s*[^|\[–]*$/, '').trim();
  if ((!r.titel || r.titel.length > 110) && meta) { r.titel = meta; unsicher.add('titel'); }

  r.gruppen = leseZutaten(t.zutaten.filter(z => !FOTO.test(z.text)), unsicher);
  r.schritte = leseSchritte(t.zubereitung, unsicher);
  r.hinweise = leseTipps(t.tipp);
  leseAngaben(r, [...t.koepfe, ...t.kopf, ...t.naehr].map(z => z.text).concat(segs.filter(g => FOTO.test(g.text) || /kcal/i.test(g.text)).map(g => g.text)));
  const e = fertig(r, unsicher); e.zeichen = segs.reduce((n, g) => n + g.text.length, 0);
  return e;
}

export function leseText(text) {
  const unsicher = new Set(), r = leeresRezept(), zeilen = []; let absatz = false;
  for (const l of String(text).slice(0, 100000).replace(/\r/g, '').split('\n')) {
    const s = l.replace(/[\t\u00a0]+/g, ' ').replace(/\*\*|^#+\s*/g, '').replace(/ {2,}/g, ' ').trim();
    if (!s) { absatz = true; continue; }
    if (MUELL.test(s)) { const u = s.match(/^https?:\/\/\S+$/); if (u && !r.quelle.url) r.quelle.url = s; continue; }
    zeilen.push({ text: s, absatz }); absatz = false;
  }
  if (!zeilen.length) return fertig(r, unsicher);
  const hat = u => zeilen.some(z => ueberschrift(z.text) === u);
  let t;
  if (hat('zutaten') || hat('zubereitung')) {
    t = gliedere(zeilen, 'kopf');
    if (!hat('zutaten')) { const i = t.kopf.findIndex((z, n) => n > 0 && HAT_MENGE(z.text)); if (i > 0) { t.zutaten = t.kopf.slice(i); t.kopf = t.kopf.slice(0, i); } unsicher.add('zutaten'); }
  } else {
    t = { kopf: [zeilen[0]], zutaten: [], zubereitung: [], tipp: [], naehr: [], koepfe: [] };
    for (const z of zeilen.slice(1)) (!/^\d{1,2}[.)]\s/.test(z.text) && z.text.length < 60 && (HAT_MENGE(z.text) || !/[.!?]$/.test(z.text)) ? t.zutaten : t.zubereitung).push(z);
    unsicher.add('zutaten').add('schritte');
  }
  const kopf = t.kopf.find(z => /\p{L}{3}/u.test(z.text) && !parseDauer(z.text) && z.text.length < 120);
  if (kopf) r.titel = kopf.text; unsicher.add('titel');
  r.gruppen = leseZutaten(t.zutaten, unsicher); r.schritte = leseSchritte(t.zubereitung, unsicher); r.hinweise = leseTipps(t.tipp);
  leseAngaben(r, [...t.koepfe, ...t.kopf, ...t.naehr].map(z => z.text));
  return fertig(r, unsicher);
}
