import { h, fuelle, ico, melde, frage } from './kern.js';
import { S, setKv, zustandVon, faktorVon } from './daten.js';
import { baueListe, ABTEILUNGEN, kanon } from './zutaten.js';
import { fmtZahl } from './modell.js';
import { sortiert, bildVon } from './uebersicht.js';

const sichern = () => setKv('einkauf', S.kv.einkauf);
export async function erzeuge() {
  const E = S.kv.einkauf, alt = new Map((E.liste || []).map(p => [p.key, p]));
  const l = baueListe(Object.entries(E.auswahl).filter(([id]) => S.rezepte.has(id)).map(([id, faktor]) => ({ rezept: S.rezepte.get(id), faktor })));
  for (const p of l) { const a = alt.get(p.key); if (a) { p.haken = a.haken && a.menge === p.menge; p.weg = a.weg; p.dochKaufen = a.dochKaufen; } }
  E.liste = l.length ? l : null; await sichern();
}
export async function setzeAuswahl(id, faktor) { S.kv.einkauf.auswahl[id] = faktor; await erzeuge(); }

export function auswahlAnsicht(main) {
  const a = { ...S.kv.einkauf.auswahl };
  const los = h('button.knopf.haupt.voll', { onclick: async () => { S.kv.einkauf.auswahl = a; await erzeuge(); location.replace('#/einkauf'); } });
  const stand = () => { const n = Object.keys(a).length; los.textContent = n ? `Liste erzeugen (${n} ${n === 1 ? 'Rezept' : 'Rezepte'})` : 'Rezepte auswählen'; los.disabled = !n; };
  const zeile = r => {
    const e = h('div.wahl'), fest = r.portionen && !r.portionenBis;
    const mal = () => {
      const an = r.id in a, f = a[r.id] || 1, p = fest ? Math.round(f * r.portionen) : 0, setz = v => { a[r.id] = v; mal(); };
      e.replaceChildren(h('button.wahl-kopf', { 'aria-pressed': String(an), onclick: () => { if (an) delete a[r.id]; else a[r.id] = faktorVon(r, zustandVon(r.id)); mal(); stand(); } }, h('span.mini', null, bildVon(r)), h('span', null, r.titel), h('span.kasten')),
        an ? h('div.portionen', null, fest ? [h('button.rund', { 'aria-label': 'Weniger Portionen', disabled: p <= 1, onclick: () => setz((p - 1) / r.portionen) }, ico('minus')), h('output', null, h('b', null, String(p)), p === 1 ? ' Portion' : ' Portionen'), h('button.rund', { 'aria-label': 'Mehr Portionen', onclick: () => setz((p + 1) / r.portionen) }, ico('plus'))]
          : h('div.faktoren', null, [.5, 1, 2, 3].map(x => h('button', { 'aria-pressed': String(f === x), onclick: () => setz(x) }, fmtZahl(x) + '×')))) : '');
    };
    mal(); return e;
  };
  fuelle(main, h('header.kopf', null, h('h1', null, 'Was willst du kochen?')), h('div.wahlliste', null, sortiert().map(zeile)), h('div.fest', null, los));
  stand();
}

export function einkaufAnsicht(main) {
  const E = S.kv.einkauf;
  const eingabe = h('input', { type: 'text', placeholder: 'Eigener Eintrag, z. B. Spülmittel', 'aria-label': 'Eigener Eintrag', maxlength: '200', enterkeyhint: 'done' });
  const neu = h('form.eintrag', { onsubmit: async e => { e.preventDefault(); const t = eingabe.value.trim(); if (!t) return; E.eigene.push({ id: Date.now().toString(36), text: t, haken: false }); eingabe.value = ''; await sichern(); mal(); } }, eingabe, h('button.rund', { 'aria-label': 'Eintrag hinzufügen' }, ico('plus')));
  const inhalt = h('div');
  fuelle(main, inhalt);
  const vorratKeys = () => new Set(S.kv.vorrat.map(v => kanon(v).key));

  const text = () => {
    const v = vorratKeys(), offen = (E.liste || []).filter(p => !p.haken && !p.weg && (p.dochKaufen || !v.has(p.basis))), z = ['Einkaufsliste'];
    for (const a of ABTEILUNGEN) { const l = offen.filter(p => p.abteilung === a); if (l.length) z.push('', a, ...l.map(p => `- ${p.name}${p.menge ? ': ' + p.menge : ''}${p.optional ? ' (optional)' : ''}`)); }
    const e = E.eigene.filter(x => !x.haken); if (e.length) z.push('', 'Außerdem', ...e.map(x => '- ' + x.text));
    return z.join('\n');
  };
  const teile = async () => {
    const t = text();
    if (navigator.share) { try { await navigator.share({ title: 'Einkaufsliste', text: t }); } catch (e) { if (e.name !== 'AbortError') melde('Teilen hat nicht geklappt.'); } }
    else { await navigator.clipboard.writeText(t); melde('Liste kopiert'); }
  };
  function mal() {
    const v = vorratKeys(), liste = E.liste || [], da = liste.filter(p => !p.weg && !p.dochKaufen && v.has(p.basis)), kauf = liste.filter(p => !p.weg && !da.includes(p)), weg = liste.filter(p => p.weg);
    if (!liste.length && !E.eigene.length) {
      inhalt.replaceChildren(h('header.kopf', null, h('h1', null, 'Einkaufsliste')), h('div.leer', null, h('p', null, 'Wähle ein oder mehrere Rezepte. Gleiche Zutaten werden zusammengezählt.'), h('a.knopf.haupt', { href: '#/einkauf/auswahl' }, 'Rezepte auswählen')), neu); return;
    }
    const aendere = async (p, w) => { Object.assign(p, w); await sichern(); mal(); };
    const pos = (p, grau) => h('div.pos', { class: grau ? 'grau' : '' }, h('button.zeile', { 'aria-pressed': String(p.haken), onclick: e => { const x = e.currentTarget; p.haken = !p.haken; x.setAttribute('aria-pressed', String(p.haken)); sichern(); kopfStand(); } },
      h('span.kasten'), h('span.name', null, h('span.was', null, p.name, p.optional && h('em', null, ' optional')), h('small', null, p.quellen.map(q => `${q.titel}: ${q.text}`).join(' | '))), h('b.wieviel', null, p.menge)),
      grau ? h('button.knopf.flach', { onclick: () => aendere(p, { dochKaufen: true }) }, 'Kaufen') : p.optional ? h('button.knopf.flach', { onclick: () => aendere(p, { weg: true }) }, 'Weglassen') : '');
    const fortschritt = h('p.leise');
    const kopfStand = () => { const alle = [...kauf, ...E.eigene], n = alle.filter(p => p.haken).length; fortschritt.textContent = `${n} von ${alle.length} erledigt`; };
    const rez = Object.keys(E.auswahl).filter(id => S.rezepte.has(id));
    inhalt.replaceChildren(...[
      h('header.kopf', null, h('h1', null, 'Einkaufsliste'), fortschritt),
      h('div.aktionen', null, h('a.knopf', { href: '#/einkauf/auswahl' }, ico('rezepte'), 'Rezepte'), h('button.knopf', { onclick: teile }, ico('teilen'), 'Teilen'), h('button.knopf', { onclick: async () => { if (await frage('Liste leeren?', 'Alle Positionen und eigenen Einträge verschwinden. Deine Rezepte bleiben.', [{ text: 'Leeren', wert: true, art: 'gefahr' }, { text: 'Behalten', wert: false }])) { Object.assign(E, { auswahl: {}, liste: null, eigene: [] }); await sichern(); mal(); } } }, ico('muell'), 'Leeren')),
      rez.length && h('p.klein', null, 'Für: ' + rez.map(id => S.rezepte.get(id).titel + (E.auswahl[id] !== 1 ? ` (${fmtZahl(E.auswahl[id])}×)` : '')).join(', ')),
      neu,
      E.eigene.length && h('section.abt', null, h('h2', null, 'Eigene Einträge'), E.eigene.map(x => h('div.pos', null, h('button.zeile', { 'aria-pressed': String(x.haken), onclick: e => { x.haken = !x.haken; e.currentTarget.setAttribute('aria-pressed', String(x.haken)); sichern(); kopfStand(); } }, h('span.kasten'), h('span.name', null, x.text)), h('button.rund', { 'aria-label': `${x.text} entfernen`, onclick: async () => { E.eigene = E.eigene.filter(y => y !== x); await sichern(); mal(); } }, ico('zu'))))),
      ...ABTEILUNGEN.map(a => { const l = kauf.filter(p => p.abteilung === a); return l.length && h('section.abt', null, h('h2', null, a), l.map(p => pos(p))); }),
      da.length && h('section.abt', null, h('h2', null, 'Vermutlich vorhanden'), da.map(p => pos(p, true)), h('a.knopf.flach', { href: '#/einstellungen' }, 'Vorratsliste ändern')),
      weg.length && h('p.klein', null, 'Weggelassen: ', weg.map(p => h('button.chip', { onclick: () => aendere(p, { weg: false }) }, p.name + ' +'))),
    ].filter(Boolean)); kopfStand();
  }
  mal();
}
