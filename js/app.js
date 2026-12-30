import { h, fuelle, ico, melde, frage } from './kern.js';
import { S, oeffne } from './daten.js';
import { uebersicht, bildVon } from './uebersicht.js';
import { rezeptAnsicht } from './rezept.js';
import { einkaufAnsicht, auswahlAnsicht } from './einkauf.js';
import { neuAnsicht, textAnsicht, claudeAnsicht, vorschauAnsicht, bearbeitenAnsicht, holeGeteiltes } from './importieren.js';
import { einstellungenAnsicht } from './einstellungen.js';
import { waechter } from './editor.js';

export const VERSION = '1.0';
export const installation = { ereignis: null };
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installation.ereignis = e; });
history.scrollRestoration = 'manual';
const main = document.getElementById('inhalt'), leiste = document.getElementById('pins'), nav = document.getElementById('nav');
let aufraeumen = null, letzter = null;

export function setzeThema() {
  const t = S.kv.thema; if (t === 'auto') delete document.documentElement.dataset.thema; else document.documentElement.dataset.thema = t;
}
export function zeichneLeiste() {
  const pins = S.kv.pins.filter(id => S.rezepte.has(id)), an = pins.length && /^#\/(rezept\/.*)?$/.test(location.hash || '#/');
  leiste.hidden = !an; document.body.classList.toggle('mit-pins', !!an);
  if (!an) leiste.replaceChildren(); else { leiste.replaceChildren(...pins.map(id => { const r = S.rezepte.get(id), hier = location.hash === '#/rezept/' + id; return h('a', { href: '#/rezept/' + id, 'aria-current': hier ? 'page' : null }, h('span.mini', null, bildVon(r)), h('span', null, r.titel)); })); leiste.querySelector('[aria-current]')?.scrollIntoView({ inline: 'nearest', block: 'nearest' }); }
}
const NAV = [['#/', 'rezepte', 'Rezepte', /^#\/(rezept|$)/], ['#/einkauf', 'einkauf', 'Einkaufsliste', /^#\/einkauf/], ['#/neu', 'plus', 'Hinzufügen', /^#\/(neu|import|vorschau|bearbeiten)/], ['#/einstellungen', 'einstellungen', 'Einstellungen', /^#\/einstellungen/]];

async function zeige() {
  const hash = location.hash || '#/';
  if (waechter.schmutzig && letzter && hash !== letzter) {
    const ziel = hash; waechter.schmutzig = false; history.replaceState(null, '', letzter);
    const import_ = letzter === '#/vorschau';
    if (!import_ && !await frage('Änderungen verwerfen?', 'Deine Änderungen an diesem Rezept sind noch nicht gespeichert.', [{ text: 'Verwerfen', wert: true, art: 'gefahr' }, { text: 'Weiter bearbeiten', wert: false }])) { waechter.schmutzig = true; return; }
    history.replaceState(null, '', ziel);
  }
  aufraeumen?.(); aufraeumen = null; letzter = hash;
  main.replaceChildren(); document.body.dataset.ansicht = hash.split('/')[1] || 'start';
  zeichneLeiste();
  nav.replaceChildren(...NAV.map(([z, i, t, re]) => h('a', { href: z, 'aria-current': re.test(hash) ? 'page' : null }, ico(i), h('span', null, t))));
  const [, a, b, c] = hash.split('/');
  if (a !== 'rezept' && a) scrollTo(0, 0);
  aufraeumen = a === 'rezept' ? rezeptAnsicht(main, b) : a === 'einkauf' ? (b === 'auswahl' ? auswahlAnsicht(main) : einkaufAnsicht(main)) : a === 'neu' ? neuAnsicht(main) : a === 'import' ? (b === 'claude' ? claudeAnsicht(main) : textAnsicht(main))
    : a === 'vorschau' ? vorschauAnsicht(main) : a === 'bearbeiten' ? bearbeitenAnsicht(main, b, c) : a === 'einstellungen' ? einstellungenAnsicht(main) : uebersicht(main);
  if (typeof aufraeumen !== 'function') aufraeumen = null;
}

async function start() {
  try { await oeffne(); } catch (e) { console.error(e); fuelle(main, h('div.leer', null, h('h1', null, 'Speicher nicht verfügbar'), h('p', null, 'Die App kann auf diesem Gerät nichts speichern. Öffne sie nicht im Inkognito-Modus und prüfe, ob genug Platz frei ist.'))); return; }
  setzeThema();
  const geteilt = location.hash === '#/geteilt'; if (geteilt) history.replaceState(null, '', '#/neu');
  addEventListener('hashchange', zeige); addEventListener('beforeunload', e => { if (waechter.schmutzig && location.hash !== '#/vorschau') e.preventDefault(); });
  await zeige();
  if (geteilt) holeGeteiltes();
  if (S.rezepte.size) navigator.storage?.persist?.();
  if ('serviceWorker' in navigator) {
    const war = !!navigator.serviceWorker.controller;
    const reg = await navigator.serviceWorker.register('./sw.js').catch(e => { console.warn(e); return null; });
    if (reg) {
      const biete = w => melde('Eine neue Version ist da.', { text: 'Aktualisieren', fn: () => { w.postMessage('jetzt'); } });
      if (reg.waiting && war) biete(reg.waiting);
      reg.addEventListener('updatefound', () => { const w = reg.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) biete(w); }); });
      let neu = false; navigator.serviceWorker.addEventListener('controllerchange', () => { if (war && !neu) { neu = true; location.reload(); } });
    }
  }
}
start();
