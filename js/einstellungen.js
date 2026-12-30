import { h, fuelle, ico, melde, frage, dateiWaehlen } from './kern.js';
import { S, setKv, leereAlles } from './daten.js';
import { ladeHerunter, pruefe, spieleEin } from './sicherung.js';
import { zeichneLeiste, installation, setzeThema, VERSION } from './app.js';

export async function waehleSicherung() {
  const [f] = await dateiWaehlen({ accept: '.zip,application/zip,application/x-zip-compressed' }); if (!f) return;
  try {
    const g = await pruefe(f); let ersetzen = !S.rezepte.size;
    if (S.rezepte.size) {
      const w = await frage('Sicherung einspielen', `Die Datei enthält ${g.rezepte.length} Rezepte. Auf dem Gerät sind ${S.rezepte.size}.`, [{ text: 'Ergänzen: Vorhandenes bleibt', wert: 'e', art: 'haupt' }, { text: 'Alles ersetzen', wert: 'x', art: 'gefahr' }, { text: 'Abbrechen', wert: null }]);
      if (!w) return; ersetzen = w === 'x';
      if (ersetzen && !await frage('Wirklich alles ersetzen?', `Deine ${S.rezepte.size} Rezepte auf diesem Gerät werden gelöscht und durch die Datei ersetzt.`, [{ text: 'Alles ersetzen', wert: true, art: 'gefahr' }, { text: 'Abbrechen', wert: false }])) return;
    }
    const e = await spieleEin(g, ersetzen); navigator.storage?.persist?.(); zeichneLeiste();
    melde(`${e.neu} Rezepte eingespielt${e.ergaenzt ? `, ${e.ergaenzt} Bilder ergänzt` : ''}`);
    if (location.hash === '#/' || !location.hash) window.dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = '#/';
  } catch (e) { await frage('Einspielen nicht möglich', e.message + ' An deinen Rezepten wurde nichts geändert.', [{ text: 'Schließen', wert: null }]); }
}
export function einstellungenAnsicht(main) {
  const datum = t => t ? new Date(t).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' }) : 'noch nie';
  const stand = h('p.leise', null, 'Letzte Sicherung: ' + datum(S.kv.letzteSicherung)), speicher = h('p.klein');
  const vorrat = h('div.chips.um'), neu = h('input', { type: 'text', placeholder: 'z. B. Olivenöl', 'aria-label': 'Neuer Vorrat', maxlength: '80' });
  const mal = () => vorrat.replaceChildren(...S.kv.vorrat.map(v => h('button.chip', { 'aria-label': `${v} entfernen`, onclick: async () => { await setKv('vorrat', S.kv.vorrat.filter(x => x !== v)); mal(); } }, v, ico('zu')))); mal();
  const zeigeSpeicher = async () => {
    const [p, e] = [await navigator.storage?.persisted?.(), await navigator.storage?.estimate?.()];
    speicher.replaceChildren(`${S.rezepte.size} Rezepte, ${e ? Math.max(1, Math.round((e.usageDetails?.indexedDB ?? e.usage) / 1e6)) : '?'} MB. `, p ? 'Der Speicher ist dauerhaft geschützt.' : 'Der Browser kann den Speicher bei Platzmangel leeren. Installiere die App und erstelle regelmäßig Sicherungen.');
    if (!p) speicher.append(' ', h('button.knopf.flach', { onclick: async () => { melde(await navigator.storage.persist() ? 'Speicher ist jetzt geschützt' : 'Der Browser hat das noch nicht erlaubt. Nach dem Installieren klappt es meist.'); zeigeSpeicher(); } }, 'Speicher schützen'));
  }; zeigeSpeicher();
  fuelle(main, h('header.kopf', null, h('h1', null, 'Einstellungen')),
    installation.ereignis && h('section.block', null, h('h2', null, 'Installieren'), h('p', null, 'Lege die App auf den Startbildschirm. Sie läuft dann auch ohne Internet.'), h('button.knopf.haupt', { onclick: async e => { const k = e.currentTarget; installation.ereignis.prompt(); await installation.ereignis.userChoice; installation.ereignis = null; k.closest('section').remove(); } }, 'App installieren')),
    h('section.block', null, h('h2', null, 'Sicherung'), h('p', null, 'Deine Rezepte liegen nur auf diesem Gerät. Speichere die Sicherung an einem zweiten Ort, zum Beispiel in Google Drive.'), stand,
      h('div.aktionen', null, h('button.knopf.haupt', { onclick: async () => { try { melde('Gesichert: ' + await ladeHerunter()); stand.textContent = 'Letzte Sicherung: ' + datum(Date.now()); } catch { melde('Die Sicherung konnte nicht erstellt werden.'); } } }, 'Sicherung erstellen'), h('button.knopf', { onclick: waehleSicherung }, 'Sicherung einspielen')), speicher),
    h('section.block', null, h('h2', null, 'Immer zu Hause'), h('p', null, 'Diese Zutaten stehen auf der Einkaufsliste grau unter „Vermutlich vorhanden“.'), vorrat, h('form.eintrag', { onsubmit: async e => { e.preventDefault(); const v = neu.value.trim(); if (v && !S.kv.vorrat.includes(v)) await setKv('vorrat', [...S.kv.vorrat, v]); neu.value = ''; mal(); } }, neu, h('button.rund', { 'aria-label': 'Hinzufügen' }, ico('plus')))),
    h('section.block', null, h('h2', null, 'Darstellung'), h('div.faktoren', { role: 'group', 'aria-label': 'Darstellung' }, [['auto', 'Automatisch'], ['hell', 'Hell'], ['dunkel', 'Dunkel']].map(([k, t]) => h('button', { 'aria-pressed': String(S.kv.thema === k), onclick: async e => { for (const b of e.currentTarget.parentNode.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); await setKv('thema', k); setzeThema(); } }, t)))),
    h('section.block', null, h('h2', null, 'App leeren'), h('p', null, 'Löscht alle Rezepte, Bilder und die Einkaufsliste von diesem Gerät.'), h('button.knopf.gefahr', { onclick: async () => { if (await frage('Alles löschen?', `${S.rezepte.size} Rezepte werden von diesem Gerät gelöscht. Ohne Sicherung sind sie verloren.`, [{ text: 'Alles löschen', wert: true, art: 'gefahr' }, { text: 'Behalten', wert: false }])) { await leereAlles(); zeichneLeiste(); location.hash = '#/'; melde('Die App ist jetzt leer'); } } }, 'Alles löschen')),
    h('p.klein', null, 'Version ' + VERSION));
}
