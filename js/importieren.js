import { h, fuelle, ico, melde, frage, dateiWaehlen } from './kern.js';
import { S, setKv } from './daten.js';
import { leseText } from './parser.js';
import { leseClaudeAntwort, claudeAnweisung, leeresRezept } from './modell.js';
import { editor } from './editor.js';

// Entwürfe warten im Speicher, bis sie gespeichert oder verworfen sind. „Unsicher“ wird als Pfad gemerkt.
const packe = e => ({ rezept: e.rezept, bild: e.bild || null, datei: e.datei || '', unsicher: [...e.unsicher].map(x => { if (typeof x === 'string') return x; const s = e.rezept.schritte.indexOf(x); if (s >= 0) return ['s', s]; for (const [i, g] of e.rezept.gruppen.entries()) { const j = g.zutaten.indexOf(x); if (j >= 0) return ['z', i, j]; } return null; }).filter(Boolean) });
const entpacke = e => ({ ...e, unsicher: new Set(e.unsicher.map(x => typeof x === 'string' ? x : x[0] === 's' ? e.rezept.schritte[x[1]] : e.rezept.gruppen[x[1]].zutaten[x[2]])) });
export async function lege(entwuerfe) { await setKv('entwuerfe', [...S.kv.entwuerfe, ...entwuerfe.map(packe)]); location.hash = '#/vorschau'; if (location.hash === '#/vorschau') window.dispatchEvent(new HashChangeEvent('hashchange')); }

export async function lesePdfs(dateien) {
  if (!dateien.length) return;
  const d = h('dialog.warte', { oncancel: e => e.preventDefault() }, h('div.dlg', null, h('h2', null, 'PDF wird gelesen'), h('p'))); document.body.append(d); d.showModal();
  const gut = [], schlecht = [];
  try {
    const { lesePdf } = await import('./pdf.js');
    for (const [i, f] of dateien.entries()) { d.querySelector('p').textContent = `${i + 1} von ${dateien.length}: ${f.name}`; try { gut.push({ ...await lesePdf(f), datei: f.name }); } catch (e) { console.warn(e); schlecht.push(`${f.name}: ${e.message}`); } }
  } finally { d.close(); d.remove(); }
  if (schlecht.length) {
    const w = await frage(schlecht.length === 1 ? 'PDF nicht lesbar' : `${schlecht.length} PDFs nicht lesbar`, h('div', null, schlecht.map(t => h('p', null, t)), h('p', null, 'Zwei andere Wege helfen weiter:')), [{ text: 'Text einfügen', wert: 'text', ico: 'text' }, { text: 'Mit Claude auslesen', wert: 'claude', ico: 'chat' }, { text: gut.length ? 'Weiter zur Vorschau' : 'Schließen', wert: null }]);
    if (w && !gut.length) { location.hash = '#/import/' + w; return; }
  }
  if (gut.length) await lege(gut);
}
export async function holeGeteiltes() {
  if (!('caches' in window)) return false;
  const c = await caches.open('geteilt'), k = await c.keys(); if (!k.length) return false;
  const pdfs = []; let text = '';
  for (const r of k) { const a = await c.match(r); await c.delete(r); if (r.url.endsWith('/text')) text = await a.text(); else pdfs.push(new File([await a.blob()], decodeURIComponent(a.headers.get('x-name') || 'Rezept.pdf'), { type: 'application/pdf' })); }
  if (pdfs.length) await lesePdfs(pdfs); else if (text) { vorgabe = text; location.replace('#/import/text'); }
  return true;
}
let vorgabe = '';

export function neuAnsicht(main) {
  const punkt = (i, t, u, p) => h(p.href ? 'a.weg' : 'button.weg', p, ico(i), h('span', null, h('b', null, t), h('small', null, u)));
  fuelle(main, h('header.kopf', null, h('h1', null, 'Rezept hinzufügen')),
    S.kv.entwuerfe.length > 0 && h('div.hinweis', null, h('p', null, S.kv.entwuerfe.length === 1 ? 'Ein eingelesenes Rezept wartet noch auf deine Prüfung.' : `${S.kv.entwuerfe.length} eingelesene Rezepte warten noch auf deine Prüfung.`), h('a.knopf', { href: '#/vorschau' }, 'Prüfen')),
    h('div.wege', null, punkt('pdf', 'PDF auswählen', 'Eine oder mehrere gespeicherte Webseiten', { onclick: async () => lesePdfs(await dateiWaehlen({ accept: 'application/pdf,.pdf', multiple: true })) }),
      punkt('text', 'Text einfügen', 'Kopierter Rezepttext von einer Webseite', { href: '#/import/text' }), punkt('chat', 'Mit Claude auslesen', 'Für Scans und schwierige PDFs', { href: '#/import/claude' }), punkt('stift', 'Selbst eintragen', 'Eigenes Rezept von Hand anlegen', { href: '#/bearbeiten/neu' })));
}
export function textAnsicht(main) {
  const t = h('textarea.gross', { 'aria-label': 'Rezepttext', placeholder: 'Titel, Zutaten und Zubereitung hier einfügen' }); t.value = vorgabe; vorgabe = '';
  fuelle(main, h('header.kopf', null, h('h1', null, 'Text einfügen')), h('p', null, 'Kopiere den Rezepttext auf der Webseite, am besten mit den Überschriften „Zutaten“ und „Zubereitung“, und füge ihn hier ein.'), t,
    h('button.knopf.haupt.voll', { onclick: async () => { const e = leseText(t.value); if (!e.brauchbar) return melde('Darin habe ich weder Zutaten noch Schritte gefunden. Füge mehr vom Rezepttext ein.'); await lege([e]); } }, 'Aufteilen und prüfen'));
}
export function claudeAnsicht(main) {
  const t = h('textarea.gross', { 'aria-label': 'Antwort von Claude', placeholder: 'Antwort von Claude hier einfügen' }), f = h('p.fehler', { role: 'alert', hidden: true });
  fuelle(main, h('header.kopf', null, h('h1', null, 'Mit Claude auslesen')), h('ol.anleitung', null,
    h('li', null, h('p', null, 'Kopiere die Anweisung.'), h('button.knopf', { onclick: async () => { try { await navigator.clipboard.writeText(claudeAnweisung()); melde('Anweisung kopiert'); } catch { melde('Kopieren hat nicht geklappt.'); } } }, 'Anweisung für Claude kopieren')),
    h('li', null, h('p', null, 'Öffne Claude, füge die Anweisung ein, hänge das PDF oder Foto an und schicke beides ab.')),
    h('li', null, h('p', null, 'Kopiere die ganze Antwort und füge sie hier ein.'), t)), f,
    h('button.knopf.haupt.voll', { onclick: async () => { f.hidden = true; try { await lege([{ rezept: leseClaudeAntwort(t.value), unsicher: new Set() }]); } catch (e) { f.textContent = e.message; f.hidden = false; } } }, 'Prüfen und übernehmen'));
}
export function vorschauAnsicht(main) {
  const roh = S.kv.entwuerfe[0]; if (!roh) { location.replace('#/neu'); return; }
  const e = entpacke(roh), n = S.kv.entwuerfe.length, doppelt = [...S.rezepte.values()].some(r => r.titel.toLowerCase() === e.rezept.titel.toLowerCase());
  const weiter = async p => { await setKv('entwuerfe', S.kv.entwuerfe.slice(1)); if (S.kv.entwuerfe.length) window.dispatchEvent(new HashChangeEvent('hashchange')); else location.replace(p ? '#/rezept/' + p.id : '#/neu'); };
  return editor(main, e.rezept, { neu: true, import: true, bild: e.bild || undefined, unsicher: e.unsicher, danach: weiter,
    hinweis: (n > 1 || doppelt) && h('div.hinweis', null, h('p', null, [n > 1 && `Noch ${n} Rezepte zu prüfen. `, doppelt && 'Ein Rezept mit diesem Titel gibt es schon. Beim Speichern entsteht ein zweites.'].filter(Boolean).join(''))),
    abbrechen: async () => { if (await frage('Eingelesenes Rezept verwerfen?', 'Es wird nicht gespeichert.', [{ text: 'Verwerfen', wert: true, art: 'gefahr' }, { text: 'Weiter prüfen', wert: false }])) weiter(); } });
}
export const bearbeitenAnsicht = (main, id, sprung) => { const r = id === 'neu' ? leeresRezept() : S.rezepte.get(id); if (!r) { location.replace('#/'); return; } return editor(main, r, { neu: id === 'neu', sprung }); };
