// Kleine Helfer für die Oberfläche. Inhalte werden immer als Text eingesetzt, nie als HTML.
const NS = 'http://www.w3.org/2000/svg';
export function h(tag, props, ...kinder) {
  const [name, ...kl] = tag.split('.'), e = document.createElement(name);
  if (kl.length) e.className = kl.join(' ');
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className += ' ' + v;
    else if (k in e && k !== 'list' && typeof v !== 'string') e[k] = v;
    else if (k === 'value') e.value = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kinder.flat(Infinity).filter(x => x != null && x !== false && x !== ''));
  return e;
}
export function svg(tag, attr, ...kinder) {
  const e = document.createElementNS(NS, tag);
  for (const k in attr) e.setAttribute(k, attr[k]);
  e.append(...kinder.flat()); return e;
}
const PFADE = {
  rezepte: 'M4 5h7v7H4zM13 5h7v7h-7zM4 14h7v5H4zM13 14h7v5h-7z', einkauf: 'M4 8h16l-1.6 11H5.6zM8.5 8 11 3.5M15.5 8 13 3.5M10 12v4M14 12v4', plus: 'M12 5v14M5 12h14', einstellungen: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5',
  zurueck: 'M15 5l-7 7 7 7', pin: 'M9 4h6l-1 6 3 3H7l3-3zM12 13v7', herz: 'M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.3 4.3 4.3 0 0 1 19.500 10c0 5.400-7.500 10-7.500 10z', mehr: 'M12 5.500v.01M12 12v.01M12 18.500v.01', haken: 'M5 12.500l4.500 4.500L19 7.500', zu: 'M6 6l12 12M18 6 6 18',
  suche: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM16 16l4.500 4.500', uhr: 'M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 8v4.500l3 1.500', teilen: 'M12 15V4M8 7.500 12 4l4 3.500M6 11v8h12v-8', bild: 'M4 6h16v12H4zM4 15l4.500-4 4 3.500 2.500-2 5 4', kamera: 'M4 8h4l1.500-2.500h5L16 8h4v11H4zM12 16.500a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  pdf: 'M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 16h5', text: 'M5 6h14M5 11h14M5 16h9', chat: 'M4 5h16v11h-8l-4 4v-4H4z', stift: 'M5 19l1-4L16 5l3 3L9 18z', minus: 'M5 12h14', hoch: 'M12 19V6M6.500 11 12 5.500 17.500 11', muell: 'M5 7h14M9.500 7V4.500h5V7M7 7l.8 12.500h8.400L17 7', warnung: 'M12 4 2.800 19.500h18.400zM12 10v4.500M12 17v.01',
};
export const ico = (n, voll) => svg('svg', { viewBox: '0 0 24 24', class: 'ico' + (voll ? ' voll' : ''), 'aria-hidden': 'true' }, svg('path', { d: PFADE[n] }));

let tT;
export function melde(text, aktion) {
  const m = document.getElementById('meldung'); clearTimeout(tT);
  m.replaceChildren(h('span', null, text), aktion ? h('button', { onclick: () => { m.classList.remove('da'); aktion.fn(); } }, aktion.text) : '');
  m.classList.add('da'); tT = setTimeout(() => m.classList.remove('da'), aktion ? 9000 : 4000);
}
// knoepfe: [{text, wert, art}] → Promise mit wert oder null
export function frage(titel, text, knoepfe) {
  return new Promise(ok => {
    let wert = null;
    const d = h('dialog', { onclose: () => { d.remove(); ok(wert); }, onclick: e => { if (e.target === d) d.close(); } },
      h('div.dlg', null, h('h2', null, titel), text && (text instanceof Node ? text : h('p', null, text)),
        h('div.dlg-knoepfe', null, knoepfe.map(k => h('button.knopf', { class: k.art || '', onclick: () => { wert = k.wert; d.close(); } }, k.ico && ico(k.ico), k.text)))));
    document.body.append(d); d.showModal();
  });
}
export function dateiWaehlen({ accept, multiple, capture }) {
  return new Promise(ok => {
    const i = h('input', { type: 'file', accept, multiple: !!multiple, style: 'display:none', onchange: () => { ok([...i.files]); i.remove(); }, oncancel: () => { ok([]); i.remove(); } });
    if (capture) i.setAttribute('capture', 'environment');
    document.body.append(i); i.click();
  });
}
export const breit = matchMedia('(min-width: 820px)');
export const fuelle = (e, ...kinder) => e.append(...kinder.flat(Infinity).filter(x => x != null && x !== false && x !== ''));
