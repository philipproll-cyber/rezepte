import { h, fuelle, ico, melde, frage, dateiWaehlen, breit } from './kern.js';
import { S, setKv, speichere, loesche, dupliziere, ladeBild, zustandVon, speichereZustand, faktorVon } from './daten.js';
import { fmtMenge, fmtName, fmtZahl, fmtDauer } from './modell.js';
import { platzhalter } from './platzhalter.js';
import { setzeAuswahl } from './einkauf.js';
import { zeichneLeiste } from './app.js';
import { katWahl } from './editor.js';

let wach = null;
async function halteWach() { try { wach = await navigator.wakeLock?.request('screen'); } catch { /* z. B. Akku niedrig */ } }

export async function pinne(id) {
  const da = S.kv.pins.includes(id);
  await setKv('pins', da ? S.kv.pins.filter(x => x !== id) : [...S.kv.pins, id]);
  zeichneLeiste(); return !da;
}
export async function bildDialog(hatBild) {
  const w = await frage('Bild ändern', null, [{ text: 'Foto aufnehmen', wert: 'kamera', ico: 'kamera' }, { text: 'Aus der Galerie', wert: 'galerie', ico: 'bild' }, hatBild && { text: 'Bild entfernen', wert: 'weg', ico: 'muell' }, { text: 'Abbrechen', wert: null }].filter(Boolean));
  if (!w) return undefined; if (w === 'weg') return null;
  return (await dateiWaehlen({ accept: 'image/*', capture: w === 'kamera' }))[0];
}

export function rezeptAnsicht(main, id) {
  const r = S.rezepte.get(id);
  if (!r) { fuelle(main, h('div.leer', null, h('h1', null, 'Rezept nicht gefunden'), h('p', null, 'Es wurde wahrscheinlich gelöscht.'), h('a.knopf', { href: '#/' }, 'Zu den Rezepten'))); return; }
  const z = zustandVon(id), fest = r.portionen && !r.portionenBis; let t;
  const merke = () => { clearTimeout(t); t = setTimeout(() => speichereZustand(z), 150); };

  const bild = h('div.held', null, platzhalter(r)); let url;
  if (S.thumbs.has(id)) { bild.replaceChildren(h('img', { src: S.thumbs.get(id), alt: 'Foto: ' + r.titel })); ladeBild(id).then(b => { if (b && bild.isConnected) { url = URL.createObjectURL(b); const i = new Image(); i.alt = 'Foto: ' + r.titel; i.src = url; i.decode().then(() => bild.replaceChildren(i)).catch(() => {}); } }); }

  const zutaten = h('section.feld.zutaten', { 'aria-label': 'Zutaten' }), schritte = h('section.feld.zubereitung', { 'aria-label': 'Zubereitung' });
  const abhak = (art, k, inhalt, klasse) => {
    const e = h('button.zeile', { class: klasse, 'aria-pressed': String(!!z[art][k]), onclick: () => { z[art][k] = !z[art][k]; if (!z[art][k]) delete z[art][k]; e.setAttribute('aria-pressed', String(!!z[art][k])); merke(); } }, inhalt); return e;
  };
  function zeichneZutaten() {
    const f = faktorVon(r, z), setz = v => { if (fest) z.portionen = v; else z.faktor = v; merke(); zeichneZutaten(); };
    const p = z.portionen || r.portionen;
    zutaten.replaceChildren(...[
      h('h2.nur-breit', null, 'Zutaten'),
      h('div.portionen', null, fest
        ? [h('button.rund', { 'aria-label': 'Weniger Portionen', disabled: p <= 1, onclick: () => setz(p - 1) }, ico('minus')), h('output', null, h('b', null, String(p)), p === 1 ? ' Portion' : ' Portionen'), h('button.rund', { 'aria-label': 'Mehr Portionen', onclick: () => setz(p + 1) }, ico('plus'))]
        : [h('div.faktoren', { role: 'group', 'aria-label': 'Menge umrechnen' }, [.5, 1, 2, 3].map(x => h('button', { 'aria-pressed': String(f === x), onclick: () => setz(x) }, fmtZahl(x) + '×'))), r.portionen && h('span.leise', null, `Original: ${r.portionen}–${r.portionenBis} Portionen`)]),
      f !== 1 && h('p.klein', null, 'Umgerechnet. Mengen im Text der Zubereitung bleiben unverändert.'),
      ...r.gruppen.flatMap((g, gi) => [g.name && h('h3', null, g.name), h('div.liste', null, g.zutaten.map((x, i) => abhak('zutaten', gi + '.' + i, [h('span.menge', null, fmtMenge(x, f)), h('span.name', null, fmtName(x, f), x.optional && h('em', null, ' optional'))])))]),
      !r.gruppen.some(g => g.zutaten.length) && h('div.fehlt', null, h('p', null, 'Zutaten fehlen noch'), h('a.knopf', { href: '#/bearbeiten/' + id }, 'Ergänzen')),
      r.gruppen.some(g => g.zutaten.length) && h('button.knopf.voll', { onclick: async () => { await setzeAuswahl(id, f); melde('Auf der Einkaufsliste', { text: 'Ansehen', fn: () => { location.hash = '#/einkauf'; } }); } }, ico('einkauf'), 'Auf die Einkaufsliste'),
    ].filter(Boolean));
  }
  zeichneZutaten();
  let ab = null, nr = 0;
  schritte.append(...[h('h2.nur-breit', null, 'Zubereitung'),
    ...r.schritte.flatMap((s, i) => { const neu = s.abschnitt !== ab && s.abschnitt; ab = s.abschnitt; nr++; return [neu && h('h3', null, s.abschnitt), abhak('schritte', i, [h('span.nr', null, String(nr)), h('span.text', null, s.text)], 'schritt')]; }),
    !r.schritte.length && h('div.fehlt', null, h('p', null, 'Zubereitung fehlt noch'), h('a.knopf.haupt', { href: '#/bearbeiten/' + id + '/schritte' }, 'Zubereitung ergänzen'))].filter(Boolean));

  const n = r.naehrwerte, b = r.bildnachweis;
  const fuss = h('footer.rezeptfuss', null,
    r.hinweise.map(x => h('div.tipp', null, x.titel && h('h3', null, x.titel), h('p', null, x.text))),
    n && h('div.naehr', null, h('h3', null, r.portionen ? 'Nährwerte pro Portion' : 'Nährwerte'), h('dl', null, [['kcal', 'Energie', ' kcal'], ['kohlenhydrate', 'Kohlenhydrate', ' g'], ['eiweiss', 'Eiweiß', ' g'], ['fett', 'Fett', ' g']].filter(k => n[k[0]] != null).map(k => h('div', null, h('dt', null, k[1]), h('dd', null, fmtZahl(n[k[0]]) + k[2]))))),
    (r.quelle.url || r.quelle.name) && h('p.klein', null, 'Quelle: ', r.quelle.url ? h('a', { href: r.quelle.url, target: '_blank', rel: 'noopener noreferrer' }, r.quelle.name || new URL(r.quelle.url).hostname) : r.quelle.name),
    b && S.thumbs.has(id) && h('p.klein', null, 'Foto: ', b.quelle ? h('a', { href: b.quelle, target: '_blank', rel: 'noopener noreferrer' }, b.urheber || 'Quelle') : b.urheber, b.lizenz && ', ', b.lizenz && (b.lizenzUrl ? h('a', { href: b.lizenzUrl, target: '_blank', rel: 'noopener noreferrer' }, b.lizenz) : b.lizenz)),
    h('button.knopf.flach', { onclick: () => { z.zutaten = {}; z.schritte = {}; merke(); for (const e of main.querySelectorAll('.zeile')) e.setAttribute('aria-pressed', 'false'); melde('Alle Häkchen entfernt'); } }, 'Häkchen zurücksetzen'));

  const reiter = h('div.reiter', { role: 'tablist' }, [['zutaten', 'Zutaten'], ['zubereitung', 'Zubereitung']].map(([k, t]) => h('button', { role: 'tab', 'data-k': k, onclick: () => wechsle(k) }, t)));
  const koerper = h('div.koerper', null, zutaten, schritte);
  const zeigeReiter = () => { koerper.dataset.reiter = z.reiter; for (const e of reiter.children) e.setAttribute('aria-selected', String(e.dataset.k === z.reiter)); };
  const schluessel = () => breit.matches ? 'breit' : z.reiter;
  const merkeScroll = () => { z.scroll[schluessel()] = Math.round(scrollY); };
  function wechsle(k) {
    if (k === z.reiter) return;
    merkeScroll(); const oben = reiter.offsetTop, jetzt = scrollY; z.reiter = k; zeigeReiter();
    scrollTo(0, z.scroll[k] ?? Math.min(jetzt, oben)); merke();
  }
  const herz = h('button.rund', { 'aria-label': 'Favorit', 'aria-pressed': String(!!r.favorit), onclick: async () => { r.favorit = !r.favorit; herz.setAttribute('aria-pressed', String(r.favorit)); await speichere(r); } }, ico('herz'));
  const pin = h('button.rund', { 'aria-label': 'Anpinnen', 'aria-pressed': String(S.kv.pins.includes(id)), onclick: async () => { const an = await pinne(id); pin.setAttribute('aria-pressed', String(an)); melde(an ? 'Angepinnt' : 'Nicht mehr angepinnt'); } }, ico('pin'));
  const mehr = h('button.rund', { 'aria-label': 'Mehr', onclick: async () => {
    const w = await frage(r.titel, null, [{ text: 'Bearbeiten', wert: 'b', ico: 'stift' }, { text: 'Kategorien ändern', wert: 'k', ico: 'rezepte' }, { text: 'Bild ändern', wert: 'f', ico: 'bild' }, { text: 'Duplizieren', wert: 'd', ico: 'plus' }, { text: 'Löschen', wert: 'l', ico: 'muell', art: 'gefahr' }, { text: 'Abbrechen', wert: null }]);
    if (w === 'b') location.hash = '#/bearbeiten/' + id;
    if (w === 'k') { const k = katWahl(r.kategorien); if (await frage('Kategorien', k, [{ text: 'Speichern', wert: true, art: 'haupt' }, { text: 'Abbrechen', wert: null }])) { await speichere({ ...r, kategorien: k.auswahl() }); neu(); melde('Kategorien gespeichert'); } }
    if (w === 'f') { const d = await bildDialog(S.thumbs.has(id)); if (d === undefined) return; try { await speichere({ ...r, bildnachweis: null }, d); neu(); melde(d ? 'Bild gespeichert' : 'Bild entfernt'); } catch (e) { melde(e.message); } }
    if (w === 'd') { const k = await dupliziere(id); location.hash = '#/rezept/' + k.id; melde('Rezept dupliziert'); }
    if (w === 'l' && await frage('Rezept löschen?', `„${r.titel}“ wird mit Bild gelöscht. Das lässt sich nicht rückgängig machen.`, [{ text: 'Löschen', wert: true, art: 'gefahr' }, { text: 'Behalten', wert: false }])) { await loesche(id); zeichneLeiste(); location.replace('#/'); melde('Rezept gelöscht'); }
  } }, ico('mehr'));
  const neu = () => window.dispatchEvent(new HashChangeEvent('hashchange'));

  fuelle(main, h('article.rezept', null,
    h('div.werkzeug', null, h('button.rund', { 'aria-label': 'Zurück zur Übersicht', onclick: () => { location.hash = '#/'; } }, ico('zurueck')), h('span'), herz, pin, mehr), bild,
    h('header.titel', null, h('h1', null, r.titel), r.untertitel && h('p.unter', null, r.untertitel), h('p.meta', null, r.kategorien.map(k => h('span', null, k)), (r.zeitText || r.zeitMin) && h('span.zeit', null, ico('uhr'), r.zeitText || fmtDauer(r.zeitMin)), r.portionen && h('span', null, `${r.portionen}${r.portionenBis ? '–' + r.portionenBis : ''} Portionen`)),
      r.vorlauf && h('p.vorlauf', null, ico('uhr'), h('span', null, /^vorher/i.test(r.vorlauf) ? r.vorlauf : [h('b', null, 'Vorher einweichen: '), r.vorlauf]))),
    reiter, koerper, fuss));
  zeigeReiter();
  requestAnimationFrame(() => scrollTo(0, z.scroll[schluessel()] || 0)); scrollTo(0, z.scroll[schluessel()] || 0);

  let st; const beimScrollen = () => { clearTimeout(st); st = setTimeout(() => { merkeScroll(); merke(); }, 120); };
  const sicht = () => { if (document.visibilityState === 'visible') halteWach(); else { merkeScroll(); speichereZustand(z); } };
  addEventListener('scroll', beimScrollen, { passive: true }); document.addEventListener('visibilitychange', sicht); halteWach();
  return () => { clearTimeout(st); clearTimeout(t); removeEventListener('scroll', beimScrollen); document.removeEventListener('visibilitychange', sicht); wach?.release().catch(() => {}); wach = null; if (S.rezepte.has(id)) { merkeScroll(); speichereZustand(z); } if (url) URL.revokeObjectURL(url); };
}
