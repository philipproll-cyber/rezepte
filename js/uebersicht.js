import { h, fuelle, ico, melde } from './kern.js';
import { S, setKv, speichere } from './daten.js';
import { KATEGORIEN, fmtDauer } from './modell.js';
import { platzhalter } from './platzhalter.js';
import { kanon } from './zutaten.js';
import { ladeHerunter } from './sicherung.js';
import { waehleSicherung } from './einstellungen.js';

const f = { suche: '', kat: '', fav: false, scroll: 0 };
export const bildVon = (r, klasse = '') => S.thumbs.has(r.id) ? h('img', { src: S.thumbs.get(r.id), alt: '', loading: 'lazy', class: klasse }) : platzhalter(r);
const norm = t => t.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/ß/g, 'ss');
const suchtext = r => norm([r.titel, r.untertitel, ...r.gruppen.flatMap(g => g.zutaten.flatMap(z => [z.name, z.zusatz, z.einkauf, kanon(z.einkauf || z.name).name]))].join(' '));
export function sortiert() { return [...S.rezepte.values()].sort((a, b) => a.titel.localeCompare(b.titel, 'de')); }

export function sicherungFaellig() {
  const k = S.kv; return S.rezepte.size > 0 && k.letzteAenderung > k.letzteSicherung && Date.now() - (k.letzteSicherung || k.ersteNutzung) > 30 * 864e5;
}
export function uebersicht(main) {
  const alle = sortiert(), texte = new Map(alle.map(r => [r.id, suchtext(r)]));
  if (!alle.length) {
    fuelle(main, h('div.leer', null, h('h1', null, 'Deine Rezepte'), h('p', null, 'Hier ist noch nichts. Spiele dein Startpaket oder eine Sicherung ein, oder lege das erste Rezept an.'),
      h('button.knopf.haupt', { onclick: waehleSicherung }, 'Startpaket einspielen'), h('a.knopf', { href: '#/neu' }, 'Rezept hinzufügen')));
    return;
  }
  const raster = h('div.raster'), leer = h('p.nichts', { hidden: true }, 'Kein Rezept passt dazu. Prüfe die Suche oder wähle „Alle“.');
  const karte = r => h('article.karte', { 'data-id': r.id },
    h('a', { href: '#/rezept/' + r.id }, h('div.karte-bild', null, bildVon(r)), h('h2', null, r.titel), h('p', null, r.kategorien.length > 0 && h('span', null, r.kategorien.join(', ')), r.zeitMin && h('span.zeit', null, ico('uhr'), fmtDauer(r.zeitMin)))),
    h('button.rund.herz', { 'aria-label': 'Favorit', 'aria-pressed': String(!!r.favorit), onclick: async e => { r.favorit = !r.favorit; e.currentTarget.setAttribute('aria-pressed', String(r.favorit)); await speichere(r); if (f.fav) zeige(); } }, ico('herz')));
  const karten = new Map(alle.map(r => [r.id, karte(r)])); raster.append(...karten.values());
  const zeige = () => {
    const w = norm(f.suche).split(/\s+/).filter(Boolean); let n = 0;
    for (const r of alle) { const ja = (!f.kat || r.kategorien.includes(f.kat)) && (!f.fav || r.favorit) && w.every(x => texte.get(r.id).includes(x)); karten.get(r.id).hidden = !ja; n += ja; }
    leer.hidden = n > 0;
    for (const c of chips.children) c.setAttribute('aria-pressed', String(c.dataset.k === (f.fav ? '*' : f.kat)));
  };
  const chip = (t, k) => h('button.chip', { 'data-k': k, onclick: () => { f.fav = k === '*'; f.kat = k === '*' ? '' : k; zeige(); } }, t);
  const da = KATEGORIEN.filter(k => alle.some(r => r.kategorien.includes(k)));
  if (f.kat && !da.includes(f.kat)) f.kat = '';
  const chips = h('div.chips', { role: 'group', 'aria-label': 'Filter' }, chip('Alle', ''), chip('Favoriten', '*'), da.map(k => chip(k, k)));
  fuelle(main, h('header.kopf', null, h('h1', null, 'Rezepte'),
    h('label.suche', null, ico('suche'), h('input', { type: 'search', placeholder: 'Name oder Zutat', 'aria-label': 'Suche nach Name oder Zutat', value: f.suche, enterkeyhint: 'search', oninput: e => { f.suche = e.target.value; zeige(); } }))), chips,
    sicherungFaellig() && h('div.hinweis.warn', null, h('p', null, (S.kv.letzteSicherung ? 'Deine letzte Sicherung ist über 30 Tage her.' : 'Du hast noch keine Sicherung erstellt.') + ' Die Rezepte liegen nur auf diesem Gerät.'), h('button.knopf', { onclick: async e => { e.target.closest('.hinweis').remove(); melde('Gesichert: ' + await ladeHerunter()); } }, 'Sicherung erstellen')),
    raster, leer);
  zeige(); scrollTo(0, f.scroll);
  return () => { f.scroll = scrollY; };
}
