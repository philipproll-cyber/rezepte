// Rezept bearbeiten; dient auch als Vorschau nach jedem Import
import { h, fuelle, ico, melde, frage } from './kern.js';
import { S, speichere, zustandVon, speichereZustand, setKv } from './daten.js';
import { leeresRezept, KATEGORIEN, parseZutat, fmtZeile, parsePortionen, parseDauer, fmtDauer, pruefeRezept } from './modell.js';
import { platzhalter } from './platzhalter.js';
import { bildDialog } from './rezept.js';

export const waechter = { schmutzig: false };
const hoehe = t => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px'; };

// Antippbare Kategorien, mehrere sind möglich
export function katWahl(start, geaendert = () => {}) {
  const an = new Set(start);
  const e = h('div.chips.um', { role: 'group', 'aria-label': 'Kategorien' }, KATEGORIEN.map(k => h('button.chip', { type: 'button', 'aria-pressed': String(an.has(k)), onclick: ev => { if (!an.delete(k)) an.add(k); ev.currentTarget.setAttribute('aria-pressed', String(an.has(k))); geaendert(); } }, k)));
  e.auswahl = () => KATEGORIEN.filter(k => an.has(k)); return e;
}

// opt: {bild: Blob|undefined, unsicher:Set, neu, hinweis, abbrechen, danach}
export function editor(main, quelle, opt = {}) {
  const r = structuredClone(quelle), un = opt.unsicher || new Set(); let bild = opt.bild, url;
  waechter.schmutzig = !!opt.neu && !!opt.import;
  const schmutz = () => { waechter.schmutzig = true; };
  const feld = (t, el, k) => h('label.f', { class: un.has(k) ? 'unsicher' : '' }, h('span', null, t, un.has(k) && h('em', null, ' bitte prüfen')), el);
  const ein = (v, p = {}) => h('input', { type: 'text', value: v ?? '', oninput: schmutz, ...p });
  const titel = ein(r.titel, { maxlength: '200' }), unter = ein(r.untertitel, { maxlength: '300' }), port = ein(r.portionen ? r.portionen + (r.portionenBis ? '–' + r.portionenBis : '') : '', { placeholder: 'z. B. 4', inputmode: 'text' }), zeit = ein(r.zeitText || fmtDauer(r.zeitMin), { placeholder: 'z. B. 45 Min.' }), vor = ein(r.vorlauf, { placeholder: 'z. B. Mandeln über Nacht' }), qn = ein(r.quelle.name), qu = ein(r.quelle.url, { type: 'url', placeholder: 'https://…', inputmode: 'url' });
  const kat = katWahl(r.kategorien, () => { schmutz(); maleBild(); });
  const rahmen = h('div.held.klein-held');
  const maleBild = () => { if (url) URL.revokeObjectURL(url); url = null; const b = bild ? (url = URL.createObjectURL(bild)) : bild === undefined && S.thumbs.get(r.id); rahmen.replaceChildren(b ? h('img', { src: b, alt: '' }) : platzhalter({ ...r, kategorien: kat.auswahl() })); };
  maleBild();

  // Zutaten: flache Liste aus Gruppen- und Zutatenzeilen
  let zeilen = r.gruppen.flatMap((g, i) => [...(g.name || i ? [{ typ: 'g', text: g.name }] : []), ...g.zutaten.map(z => { const text = fmtZeile(z); return { typ: 'z', text, alt: text, z, un: un.has(quelle.gruppen[i].zutaten[g.zutaten.indexOf(z)]) }; })]);
  if (!zeilen.length) zeilen = [{ typ: 'z', text: '' }];
  let schritte = r.schritte.map((s, i) => ({ ...s, un: un.has(quelle.schritte[i]) }));
  if (!schritte.length) schritte = [{ abschnitt: '', text: '' }];
  let tipps = r.hinweise.map(x => ({ ...x }));
  const zBox = h('div.zeilen'), sBox = h('div.zeilen'), tBox = h('div.zeilen');
  const hoch = (l, i, mal) => h('button.rund.flach', { type: 'button', 'aria-label': 'Nach oben', disabled: i === 0, onclick: () => { [l[i - 1], l[i]] = [l[i], l[i - 1]]; schmutz(); mal(); } }, ico('hoch'));
  const weg = (l, i, mal) => h('button.rund.flach', { type: 'button', 'aria-label': 'Entfernen', onclick: () => { l.splice(i, 1); schmutz(); mal(); } }, ico('zu'));
  const maleZ = fokus => {
    zBox.replaceChildren(...zeilen.map((x, i) => {
      const e = h('input', { type: 'text', value: x.text, 'aria-label': x.typ === 'g' ? 'Gruppe' : 'Zutat', placeholder: x.typ === 'g' ? 'Name der Gruppe' : 'z. B. 2 TL Kurkuma', enterkeyhint: 'next', oninput: () => { x.text = e.value; schmutz(); },
        onkeydown: ev => { if (ev.key === 'Enter') { ev.preventDefault(); zeilen.splice(i + 1, 0, { typ: 'z', text: '' }); maleZ(i + 1); } },
        onpaste: ev => { const t = ev.clipboardData.getData('text'); if (/\n/.test(t.trim())) { ev.preventDefault(); schmutz(); zeilen.splice(i, x.text ? 0 : 1, ...t.split('\n').map(s => s.trim()).filter(Boolean).map(text => ({ typ: 'z', text }))); maleZ(); } } });
      return h('div.ez', { class: (x.typ === 'g' ? 'gruppe' : '') + (x.un ? ' unsicher' : '') }, e, hoch(zeilen, i, maleZ), weg(zeilen, i, maleZ));
    }));
    if (fokus != null && typeof fokus === 'number') zBox.children[fokus]?.querySelector('input').focus();
  };
  const maleS = () => {
    let ab = '';
    sBox.replaceChildren(...schritte.flatMap((x, i) => {
      const t = h('textarea', { rows: '2', 'aria-label': 'Schritt ' + (i + 1), oninput: () => { x.text = t.value; schmutz(); hoehe(t); } }); t.value = x.text;
      const a = x.abschnitt !== ab && x.abschnitt; const altAb = x.abschnitt; ab = x.abschnitt;
      const kopf = a ? h('div.ez.gruppe', null, h('input', { type: 'text', value: a, 'aria-label': 'Abschnitt', oninput: e => { const v = e.target.value; for (let j = i; j < schritte.length && schritte[j].abschnitt === (e.target._alt ?? altAb); j++) schritte[j].abschnitt = v; e.target._alt = v; schmutz(); } })) : null;
      return [kopf, h('div.ez.es', { class: x.un ? 'unsicher' : '' }, h('span.nr', null, String(i + 1)), t, h('div', null, hoch(schritte, i, maleS), weg(schritte, i, maleS)))].filter(Boolean);
    })); for (const t of sBox.querySelectorAll('textarea')) hoehe(t);
  };
  const maleT = () => { tBox.replaceChildren(...tipps.map((x, i) => { const t = h('textarea', { rows: '2', 'aria-label': 'Hinweis', oninput: () => { x.text = t.value; schmutz(); hoehe(t); } }); t.value = x.text; return h('div.ez.es', null, h('div.breit', null, h('input', { type: 'text', value: x.titel, placeholder: 'Überschrift, z. B. Tipp', 'aria-label': 'Überschrift des Hinweises', oninput: e => { x.titel = e.target.value; schmutz(); } }), t), weg(tipps, i, maleT)); })); for (const t of tBox.querySelectorAll('textarea')) hoehe(t); };
  const nw = {}; const naehr = h('div.vier', null, [['kcal', 'kcal'], ['kohlenhydrate', 'Kohlenhydrate g'], ['eiweiss', 'Eiweiß g'], ['fett', 'Fett g']].map(([k, t]) => feld(t, nw[k] = ein(r.naehrwerte?.[k] != null ? String(r.naehrwerte[k]).replace('.', ',') : '', { inputmode: 'decimal' }))));

  const speichern = async () => {
    const o = { ...r, titel: titel.value.trim(), untertitel: unter.value, kategorien: kat.auswahl(), vorlauf: vor.value.trim(), quelle: { name: qn.value.trim(), url: qu.value.trim() } };
    if (!o.titel) { melde('Gib dem Rezept einen Titel.'); titel.focus(); return; }
    if (o.quelle.url && !/^https?:\/\//i.test(o.quelle.url)) o.quelle.url = 'https://' + o.quelle.url;
    Object.assign(o, parsePortionen(port.value));
    const zt = zeit.value.trim(); o.zeitMin = parseDauer(zt); o.zeitText = zt && zt !== fmtDauer(o.zeitMin) ? zt : '';
    o.gruppen = [{ name: '', zutaten: [] }];
    for (const x of zeilen) { const t = x.text.trim(); if (!t) continue; if (x.typ === 'g') o.gruppen.push({ name: t.replace(/:$/, ''), zutaten: [] }); else o.gruppen.at(-1).zutaten.push(x.z && t === x.alt ? x.z : parseZutat(t)); }
    if (!o.gruppen[0].zutaten.length && o.gruppen.length > 1) o.gruppen.shift();
    o.schritte = schritte.filter(s => s.text.trim()).map(s => ({ abschnitt: s.abschnitt || '', text: s.text }));
    o.hinweise = tipps.filter(s => s.text.trim()).map(({ titel, text }) => ({ titel, text }));
    const zahl = v => { const n = parseFloat(v.replace(',', '.')); return isFinite(n) ? n : null; };
    o.naehrwerte = Object.fromEntries(Object.entries(nw).map(([k, e]) => [k, zahl(e.value)]));
    try {
      const p = pruefeRezept(o, { mitId: true }), alt = S.rezepte.get(p.id);
      if (alt && JSON.stringify([alt.gruppen, alt.schritte]) !== JSON.stringify([p.gruppen, p.schritte])) { const z = zustandVon(p.id); z.zutaten = {}; z.schritte = {}; speichereZustand(z); }
      if (bild === null || (bild && !opt.import) || (bild && opt.bild !== bild)) p.bildnachweis = null;
      await speichere(p, bild); waechter.schmutzig = false; melde('Rezept gespeichert'); (opt.danach || (() => location.replace('#/rezept/' + p.id)))(p);
    } catch (e) { melde(e.message); }
  };
  fuelle(main, h('form.editor', { onsubmit: e => { e.preventDefault(); speichern(); } },
    h('header.kopf', null, h('h1', null, opt.import ? 'Vorschau prüfen' : opt.neu ? 'Neues Rezept' : 'Rezept bearbeiten')),
    opt.hinweis, un.size > 0 && h('div.hinweis.warn', null, ico('warnung'), h('p', null, 'Gelb markierte Stellen wurden unsicher erkannt. Prüfe sie vor dem Speichern.')),
    rahmen, h('button.knopf', { type: 'button', onclick: async () => { const b = await bildDialog(bild || (bild === undefined && S.thumbs.has(r.id))); if (b !== undefined) { bild = b; schmutz(); maleBild(); } } }, ico('bild'), 'Bild ändern'),
    feld('Titel', titel, 'titel'), feld('Zusatz zum Titel', unter), h('div.f', { class: un.has('kategorien') ? 'unsicher' : '' }, h('span', null, 'Kategorien', un.has('kategorien') && h('em', null, ' bitte prüfen')), kat), h('div.zwei', null, feld('Portionen', port, 'portionen'), feld('Zeit', zeit, 'zeit')), feld('Vorher einweichen', vor, 'vorlauf'),
    h('section', { class: un.has('zutaten') ? 'unsicher' : '' }, h('h2', null, 'Zutaten'), h('p.klein', null, 'Eine Zutat pro Zeile, mit Menge und Einheit. „optional“ davor schreiben, wenn sie weggelassen werden kann.'), zBox, h('div.aktionen', null, h('button.knopf', { type: 'button', onclick: () => { zeilen.push({ typ: 'z', text: '' }); schmutz(); maleZ(zeilen.length - 1); } }, ico('plus'), 'Zutat'), h('button.knopf', { type: 'button', onclick: () => { zeilen.push({ typ: 'g', text: '' }); schmutz(); maleZ(zeilen.length - 1); } }, ico('plus'), 'Gruppe'))),
    h('section', { id: 'schritte', class: un.has('schritte') ? 'unsicher' : '' }, h('h2', null, 'Zubereitung'), sBox, h('button.knopf', { type: 'button', onclick: () => { schritte.push({ abschnitt: schritte.at(-1)?.abschnitt || '', text: '' }); schmutz(); maleS(); sBox.lastElementChild.querySelector('textarea').focus(); } }, ico('plus'), 'Schritt')),
    h('section', null, h('h2', null, 'Hinweise'), tBox, h('button.knopf', { type: 'button', onclick: () => { tipps.push({ titel: '', text: '' }); schmutz(); maleT(); } }, ico('plus'), 'Hinweis')),
    h('details', { open: !!r.naehrwerte || !!r.quelle.url }, h('summary', null, 'Nährwerte und Quelle'), naehr, feld('Quelle', qn), feld('Link zur Quelle', qu)),
    h('div.fest', null, h('button.knopf', { type: 'button', onclick: opt.abbrechen || (() => history.back()) }, opt.import ? 'Verwerfen' : 'Abbrechen'), h('button.knopf.haupt', { type: 'submit' }, 'Speichern'))));
  maleZ(); maleS(); maleT();
  if (opt.sprung) { const e = document.getElementById(opt.sprung); e?.scrollIntoView(); e?.querySelector('textarea')?.focus(); } else scrollTo(0, 0);
  return () => { if (url) URL.revokeObjectURL(url); waechter.schmutzig = false; };
}
