// Einkaufsliste: Synonyme, Abteilungen, Zusammenfassen
import { einheitFuerKauf, fmtZahl, einheitAnzeige, fmtMenge, fmtName } from './modell.js';

export const ABTEILUNGEN = ['Obst & Gemüse', 'Kühlregal', 'Fisch', 'Trockenwaren', 'Gewürze', 'Tiefkühl', 'Sonstiges'];

// Reihenfolge zählt: der erste Treffer gewinnt
const NAMEN = [
  [/^(warmes |heißes |kaltes |frisches |lauwarmes )?(wasser|water)$/, 'Wasser'],
  [/^(kreuzkümmelsamen|cumin ?samen|cumin seeds?|ganzer kreuzkümmel)$/, 'Kreuzkümmelsamen'],
  [/^(kreuzkümmelpulver|cuminpulver|gemahlener (kreuzkümmel|cumin)|(kreuzkümmel|cumin) gemahlen|ground cumin)$/, 'Kreuzkümmelpulver'],
  [/^(kreuzkümmel|cumin)$/, 'Kreuzkümmel'],
  [/^(frischer? kurkuma|frische kurkuma(wurzel)?|kurkumawurzel|fresh turmeric)$/, 'Kurkuma, frisch'],
  [/^(gemahlener? )?(kurkuma|curcuma|turmeric)(pulver)?( gemahlen)?$/, 'Kurkuma'],
  [/^(korianderpulver|gemahlener koriander|koriander gemahlen|ground coriander)$/, 'Korianderpulver'],
  [/^(koriandersamen|koriandersaat|koriander seeds?|coriander seeds?|korianderkörner)$/, 'Koriandersamen'],
  [/^(frische[rs]? koriander|koriandergrün|korianderblätter|cilantro|fresh coriander|koriander)$/, 'Koriander, frisch'],
  [/^(ingwerpulver|gemahlener ingwer|ground ginger)$/, 'Ingwerpulver'],
  [/^(frischer |frisch geriebener |fresh )?(ingwer|ginger)(wurzel|knolle)?$/, 'Ingwer, frisch'],
  [/^(schwarze[rs]? sesam(saat|samen)?|black sesame( seeds)?)$/, 'Schwarzer Sesam'],
  [/^((helle[rs]?|weiße[rs]?) sesam(saat|samen)?|white sesame( seeds)?)$/, 'Heller Sesam'],
  [/^geröstete[rn]? sesam(saat|samen)?$/, 'Gerösteter Sesam'],
  [/^(sesam(saat|samen)?|sesame seeds?)$/, 'Sesam'],
  [/^(möhren?|karotten?|mohrrüben?|carrots?)$/, 'Möhren'],
  [/^(süßkartoffeln?|sweet potato(es)?)$/, 'Süßkartoffeln'], [/^(kartoffeln?|potato(es)?)$/, 'Kartoffeln'],
  [/^(schwarze[rs]? |frisch gemahlener (schwarzer )?|gemahlener |black |bunter )?(pfeffer|pepper)$/, 'Pfeffer'],
  [/^(meer|mineral|stein|speise|himalaya|jod|kala-namak-)?(salz)$|^(sea )?salt$/, 'Salz'],
  [/^(sugar|zucker)$/, 'Zucker'], [/^(brauner|braunem|brown) (zucker|sugar)$/, 'Brauner Zucker'],
  [/^(curryblätter|(fresh )?curry leaves|frische curryblätter)$/, 'Curryblätter'],
  [/^(currypulver|curry powder|mildes currypulver)$/, 'Currypulver'], [/^garam masala$/, 'Garam Masala'],
  [/^(gemahlener )?zimt(pulver)?$|^cinnamon$/, 'Zimt'], [/^(gemahlener )?kardamom(pulver)?$|^cardamom$/, 'Kardamom'],
  [/^(schwarze |gelbe )?senfsamen$|^mustard seeds$/, m => m.startsWith('schwarze') ? 'Schwarze Senfsamen' : m.startsWith('gelbe') ? 'Gelbe Senfsamen' : 'Senfsamen'],
  [/^(muskatnuss|muskat|(fresh )?nutmeg)$/, 'Muskatnuss'], [/^fenchelsamen$|^fennel seeds$/, 'Fenchelsamen'],
  [/^fenchel(knollen?)?$/, 'Fenchel'], [/^tomaten?$|^tomato(es)?$/, 'Tomaten'], [/^(limetten?|limes?)$/, 'Limetten'], [/^(zitronen?|lemons?)$/, 'Zitronen'],
  [/^(frisch gepresster )?zitronensaft$|^lemon juice$/, 'Zitronensaft'], [/^limettensaft$|^lime juice$/, 'Limettensaft'],
  [/^(basmati-?reis|basmati rice)$/, 'Basmatireis'], [/^brown rice$|^naturreis$|^vollkornreis$/, 'Naturreis'],
  [/^(rote linsen|red lentils)$/, 'Rote Linsen'], [/^gelbe linsen$/, 'Gelbe Linsen'], [/^(gelbe mungbohnen|mungdal|mung dal|moong dal)$/, 'Gelbe Mungbohnen (Mung Dal)'],
  [/^(ganze )?grüne mungbohnen$/, 'Grüne Mungbohnen'], [/^datteln?$|^dates?$/, 'Datteln'], [/^mandeln?$|^almonds?$/, 'Mandeln'],
  [/^(rote (bete|beete|beten))$|^beetroots?$/, 'Rote Bete'], [/^pastinaken?$/, 'Pastinaken'], [/^hokkaido ?-?kürbis(se)?$/, 'Hokkaidokürbis'],
  [/^butternut(ternuss)?-?(kürbis)?(se)?$|^butternusskürbis$/, 'Butternut-Kürbis'], [/^kürbis(se)?$/, 'Kürbis'], [/^apfel$|^äpfel$|^apples?$/, 'Äpfel'], [/^bananen?$/, 'Bananen'],
  [/^(kokosraspeln?|desiccated coconut)$/, 'Kokosraspeln'], [/^(minze|frische minze|(fresh )?mint)$/, 'Minze'],
  [/^(ungesüßte )?mandelmilch$/, 'Mandelmilch'], [/^mandelmu(s|ß)$/, 'Mandelmus'], [/^(tahini?|sesammus)$/, 'Tahini'], [/^(chilischoten?|chilis?)$/, 'Chilischoten'],
  [/^(zwiebeln?|onions?)$/, 'Zwiebeln'], [/^rote zwiebeln?$/, 'Rote Zwiebeln'], [/^(knoblauch|knoblauchzehen?|garlic)$/, 'Knoblauch'], [/^avocados?$/, 'Avocados'],
  [/^(erbsen|peas)$/, 'Erbsen'], [/^eier?$|^eggs?$/, 'Eier'], [/^(soja(sauce|soße))$|^soy sauce$/, 'Sojasauce'], [/^orangen?$/, 'Orangen'],
  [/^(bio-?)?(salat)?gurken?$|^cucumbers?$/, 'Gurke'], [/^(gehackte |frische |glatte )?petersilie$/, 'Petersilie'], [/^(frischer? )?basilikum$/, 'Basilikum'],
  [/^(frischer )?babyspinat$/, 'Babyspinat'], [/^(zucchinis?)$/, 'Zucchini'],
];
const GROESSE = /^(kleine[rsnm]?|große[rsnm]?|mittelgroße[rsnm]?|mittlere[rsnm]?|weiche[rsnm]?|reife[rsnm]?|geschälte[rsnm]?|gehackte[rsnm]?|gerebelte[rsnm]?|geriebene[rsnm]?|daumengroße[rsnm]?|stück|small|large|medium|bio-?)\s+/i;

const klein = t => t.toLowerCase().replace(/\s+/g, ' ').trim();
const treffer = t => { for (const [re, n] of NAMEN) if (re.test(t)) return typeof n === 'function' ? n(t) : n; return null; };

export function kanon(name) {
  const roh = String(name).replace(/\([^)]*\)/g, ' ').split(/,|\s+(?:oder|or)\s+|\s\/\s|\s+(?:nach|zum|für)\s+/i)[0].replace(/\s+/g, ' ').trim() || String(name).trim();
  let t = klein(roh), a = roh, n = treffer(t);
  while (!n && GROESSE.test(a)) { a = a.replace(GROESSE, ''); n = treffer(klein(a)); }
  if (!n && /^(frische[rsnm]?|fresh)\s+/i.test(a)) { const b = a.replace(/^\S+\s+/, ''); n = treffer(klein(b)); if (!n) a = b; }
  const anzeige = n || (a.charAt(0).toUpperCase() + a.slice(1));
  return { name: anzeige, key: n ? klein(n) : klein(anzeige).replace(/(?<=\p{L}{4})(en|n|e)$/u, '') };
}

const ABT = [
  [/tiefgekühlt|tiefkühl|\btk\b/, 'Tiefkühl'],
  [/kokosmilch|passierte|tomatenmark|kürbiskern|sonnenblumenkern|reisessig|essig|\böl\b|öl$|sojasauce|algen|nori|\bnuss|nüsse|müsli/, 'Trockenwaren'],
  [/lachs|fisch|garnele|thunfisch|forelle|kabeljau|shrimp|krabben|dorsch/, 'Fisch'],
  [/kreuzkümmel|kurkuma(?!, frisch)|korianderpulver|koriandersamen|ingwerpulver|pfeffer|^salz|zimt|kardamom|senfsamen|muskat|fenchelsamen|currypulver|masala|nelke|asafoetida|hing|chiliflocken|paprikapulver|lorbeer|oregano|gewürz|safran|vanille|sternanis|bockshornklee/, 'Gewürze'],
  [/mandelmilch|hafermilch|sojamilch|reismilch|linsen|mungbohnen|toor dal|\bdal\b|kichererbsen|reis\b|reis$|quinoa|couscous|haferflocken|mehl|nudel|pasta|zucker|honig|sirup|mandel|walnüss|walnuss|pekan|cashew|erdnüss|erdnuss|sesam|hanfsamen|chia|leinsamen|kokos|tahini|dattel|rosinen|tamarinde|brühe|bohnen \(dose|mais \(dose|schokolade|kakao|hefe|backpulver|stärke|polenta|bulgur|grieß/, 'Trockenwaren'],
  [/ghee|butter(?!nut)|sahne|joghurt|quark|käse|^milch|vollmilch|schmand|crème|tofu|eier|paneer|mozzarella|parmesan|skyr|feta/, 'Kühlregal'],
  [/möhre|kartoffel|kürbis|zucchini|tomate|ingwer|kurkuma|koriander|curryblätter|limette|zitrone|orange|apfel|äpfel|banane|avocado|radieschen|gurke|kohl|brokkoli|spinat|mangold|fenchel|pastinake|bete|wurzel|bohnen|erbse|zwiebel|knoblauch|chilischote|petersilie|basilikum|minze|kräuter|dill|schnittlauch|thymian|rosmarin|beere|drumstick|paprika|pilz|champignon|aubergine|salat|rucola|sellerie|lauch|porree|mango|ananas|traube|birne|obst|gemüse|okra|spargel|rettich/, 'Obst & Gemüse'],
];
export function abteilung(name, original = '') {
  if (ABT[0][0].test(klein(original)) || ABT[0][0].test(klein(name))) return 'Tiefkühl';
  for (const [re, a] of ABT) if (re.test(klein(name))) return a;
  return 'Sonstiges';
}

function mengenText(teile, ohne) {
  const aus = [];
  const s = teile;
  if (s.Stück) aus.push(fmtZahl(s.Stück) + ' Stück');
  if (s.g) aus.push(s.g >= 1000 ? fmtZahl(s.g / 1000) + ' kg' : fmtZahl(s.g) + ' g');
  if (s.ml) aus.push(s.ml >= 1000 ? fmtZahl(s.ml / 1000) + ' l' : fmtZahl(s.ml) + ' ml');
  if (s.EL && s.TL) { const tl = s.EL * 3 + s.TL; aus.push(tl >= 6 || Math.abs(tl / 3 - Math.round(tl / 3)) < .01 ? fmtZahl(tl / 3) + ' EL' : fmtZahl(tl) + ' TL'); }
  else if (s.EL) aus.push(fmtZahl(s.EL) + ' EL'); else if (s.TL) aus.push(fmtZahl(s.TL) + ' TL');
  for (const k in s) if (!['Stück', 'g', 'ml', 'EL', 'TL'].includes(k)) aus.push(fmtZahl(s[k]) + ' ' + einheitAnzeige(k, s[k]));
  if (aus.length && ohne) aus.push('etwas');
  return aus.join(' + ');
}

const teileSalzPfeffer = z => /^salz\s*(und|&|\+|,)\s*(schwarzer )?pfeffer$/i.test(z.name) ? ['Salz', 'Pfeffer'].map(name => ({ ...z, name })) : [z];

// auswahl: [{rezept, faktor}]
export function baueListe(auswahl) {
  const pos = new Map();
  for (const { rezept, faktor } of auswahl) for (const g of rezept.gruppen) for (const z of g.zutaten.flatMap(teileSalzPfeffer)) {
    const k = kanon(z.einkauf || z.name);
    if (k.key === 'wasser') continue;
    const abt = abteilung(k.name, z.name + ' ' + z.zusatz);
    const key = k.key + (abt === 'Tiefkühl' ? '|tk' : '') + (z.optional ? '|optional' : '');
    if (!pos.has(key)) pos.set(key, { key, basis: k.key, name: k.name + (abt === 'Tiefkühl' ? ' (TK)' : ''), abteilung: abt, optional: z.optional, teile: {}, ohne: false, quellen: [] });
    const p = pos.get(key);
    if (z.menge == null) p.ohne = true;
    else { const [e, f] = einheitFuerKauf(z.einheit); p.teile[e] = (p.teile[e] || 0) + (z.mengeBis ?? z.menge) * faktor * f; }
    p.quellen.push({ id: rezept.id, titel: rezept.titel, text: [fmtMenge(z, faktor), fmtName(z, faktor)].filter(Boolean).join(' ') });
  }
  return [...pos.values()].map(p => ({ key: p.key, basis: p.basis, name: p.name, abteilung: p.abteilung, optional: p.optional, menge: mengenText(p.teile, p.ohne), quellen: p.quellen, haken: false, weg: false, dochKaufen: false }))
    .sort((a, b) => ABTEILUNGEN.indexOf(a.abteilung) - ABTEILUNGEN.indexOf(b.abteilung) || a.name.localeCompare(b.name, 'de'));
}
