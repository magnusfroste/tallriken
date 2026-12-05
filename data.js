'use strict';
// Tallriken – the facts. Everything the tasks and models say about food comes from here, so a task, its
// answer and its explanation always agree. Sources: Livsmedelsverket (livsmedelsverket.se), see README.

const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// ---------- the plate (Tallriksmodellen) ----------
// Parts: vegetables and root vegetables · potato, pasta, rice, bread and grains · meat, fish, eggs and pulses.
const PARTS = {
  gron: { n: 'grönsaksdelen', long: 'grönsaker och rotfrukter', short: 'Grönsaker', col: '#8cc47a' },
  kolh: { n: 'kolhydratdelen', long: 'potatis, pasta, ris, bröd och gryn', short: 'Potatis, pasta …', col: '#efcd72' },
  prot: { n: 'proteindelen', long: 'kött, fisk, ägg och baljväxter', short: 'Protein', col: '#e3967a' },
};
const PART_KEYS = ['gron', 'kolh', 'prot'];
// The share of each part: Livsmedelsverket – the protein part is the smallest, a fifth; moving little: vegetables
// fill half; moving regularly: vegetables and the potato part can be equal; very active: the potato part even bigger.
const DAYS = {
  lugn: { n: 'Rör dig lite', f: { gron: 0.5, kolh: 0.3, prot: 0.2 }, ex: 'en dag när du mest sitter still' },
  aktiv: { n: 'Rör dig regelbundet', f: { gron: 0.4, kolh: 0.4, prot: 0.2 }, ex: 'en vanlig dag när du cyklar till skolan och har idrott' },
  trana: { n: 'Tränar mycket', f: { gron: 0.3, kolh: 0.5, prot: 0.2 }, ex: 'en dag när du tränar hårt i flera timmar' },
};
const FOODS = {
  broccoli: { e: '🥦', n: 'broccoli', part: 'gron' },
  morot: { e: '🥕', n: 'morötter', part: 'gron' },
  tomat: { e: '🍅', n: 'tomat', part: 'gron' },
  gurka: { e: '🥒', n: 'gurka', part: 'gron' },
  paprika: { e: '🫑', n: 'paprika', part: 'gron' },
  kal: { e: '🥬', n: 'kål', part: 'gron' },
  potatis: { e: '🥔', n: 'potatis', part: 'kolh' },
  pasta: { e: '🍝', n: 'pasta', part: 'kolh' },
  ris: { e: '🍚', n: 'ris', part: 'kolh' },
  brod: { e: '🍞', n: 'bröd', part: 'kolh' },
  fisk: { e: '🐟', n: 'fisk', part: 'prot' },
  kyckling: { e: '🍗', n: 'kyckling', part: 'prot' },
  agg: { e: '🥚', n: 'ägg', part: 'prot' },
  bonor: { e: '🫘', n: 'bönor och linser', part: 'prot' },
  kott: { e: '🥩', n: 'kött', part: 'prot' },
  godis: { e: '🍬', n: 'godis', part: null },
  lask: { e: '🥤', n: 'läsk', part: null },
};
const PLATE_FOODS = Object.keys(FOODS).filter((k) => FOODS[k].part);
const VEG_PROTEIN = ['bonor', 'agg'];   // protein without meat or fish (lakto-ovo-vegetarian)

// ---------- the six nutrients ----------
const N6 = {
  kolh: { n: 'Kolhydrater', e: '🍝', role: '⚡ Energi', energy: true,
    job: 'Kroppens viktigaste energikälla. Stärkelse och socker bryts ned till glukos, som cellerna och hjärnan använder. Fibrer håller magen i gång.',
    miss: 'Kolhydrater är kroppens viktigaste energikälla – de bygger inte upp kroppen.' },
  prot: { n: 'Protein', e: '🥚', role: '🧱 Bygga', energy: true,
    job: 'Kroppens byggstenar: celler, muskler, hud, enzymer, hormoner och delar av immunförsvaret. Ger också energi.',
    miss: 'Protein är kroppens byggstenar – celler, muskler, enzymer och hormoner.' },
  fett: { n: 'Fett', e: '🥜', role: '⚡ Energi', energy: true,
    job: 'Ger mest energi per gram – ungefär dubbelt så mycket som kolhydrater och protein. Bygger cellernas hinnor och behövs för att kroppen ska ta upp vitamin A, D, E och K. Omega-3 och omega-6 måste komma från maten.',
    miss: 'Fett ger mest energi per gram och behövs för vitamin A, D, E och K – men det är inte kroppens byggsten.' },
  vit: { n: 'Vitaminer', e: '🍊', role: '⚙️ Styra', energy: false,
    job: 'Behövs i små mängder för att kroppen ska fungera – till exempel skelett, blod, nerver och immunförsvar. Ger ingen energi.',
    miss: 'Vitaminer ger ingen energi. De behövs i små mängder för att kroppen ska fungera.' },
  min: { n: 'Mineralämnen', e: '🧀', role: '⚙️ Bygga och styra', energy: false,
    job: 'Bygger skelett och tänder (kalcium) och blod (järn) och styr många processer, till exempel ämnesomsättningen (jod). Ger ingen energi.',
    miss: 'Mineralämnen ger ingen energi. De bygger till exempel skelett (kalcium) och blod (järn).' },
  vatten: { n: 'Vatten', e: '💧', role: '💧 Transport', energy: false,
    job: 'Ungefär 60 procent av en vuxens kropp. Transporterar ämnen i blodet, reglerar temperaturen och bygger celler. Vi får vatten både från det vi dricker och från maten. Ger ingen energi.',
    miss: 'Vatten ger ingen energi – det transporterar ämnen och reglerar temperaturen.' },
};
const N6_KEYS = Object.keys(N6);
// Foods and the nutrients they are especially rich in (Livsmedelsverket's nutrient pages; kept to what is clear).
const FOOD6 = {
  havre: { e: '🥣', n: 'havregryn', rich: ['kolh'] },
  pasta: { e: '🍝', n: 'pasta', rich: ['kolh'] },
  potatis: { e: '🥔', n: 'potatis', rich: ['kolh', 'vatten'] },
  brod: { e: '🍞', n: 'fullkornsbröd', rich: ['kolh', 'min'] },
  lax: { e: '🐟', n: 'lax', rich: ['prot', 'fett', 'vit'] },
  agg: { e: '🥚', n: 'ägg', rich: ['prot', 'fett', 'vit'] },
  bonor: { e: '🫘', n: 'bönor och linser', rich: ['prot', 'kolh', 'min'] },
  mjolk: { e: '🥛', n: 'mjölk', rich: ['vatten', 'prot', 'min', 'vit'] },
  ost: { e: '🧀', n: 'ost', rich: ['prot', 'fett', 'min'] },
  notter: { e: '🥜', n: 'nötter', rich: ['fett', 'prot', 'min'] },
  smor: { e: '🧈', n: 'smör', rich: ['fett'] },
  gurka: { e: '🥒', n: 'gurka', rich: ['vatten'] },
  apelsin: { e: '🍊', n: 'apelsin', rich: ['vatten', 'vit', 'kolh'] },
  paprika: { e: '🫑', n: 'paprika', rich: ['vatten', 'vit'] },
};
// what each food gives, in words, for the explanations
const FOOD6_WHY = {
  havre: 'Havregryn är till största delen stärkelse – kolhydrater – och ger fibrer.',
  pasta: 'Pasta görs av mjöl och är mest stärkelse – kolhydrater.',
  potatis: 'Potatis är mest vatten och stärkelse, och ger en del C-vitamin.',
  brod: 'Fullkornsbröd ger stärkelse och fibrer och mer järn än vitt bröd.',
  lax: 'Lax ger protein, nyttigt fett (omega-3) och vitaminer som D och B12.',
  agg: 'Ägg ger protein, fett och vitaminer som B12 och D.',
  bonor: 'Bönor och linser ger protein, fibrer, järn och folat.',
  mjolk: 'Mjölk är mest vatten och ger protein, kalcium och vitaminer (D, B12).',
  ost: 'Ost ger protein, fett och mycket kalcium.',
  notter: 'Nötter ger mycket fett (nyttigt, omättat), protein och mineralämnen.',
  smor: 'Smör är nästan bara fett.',
  gurka: 'Gurka är nästan bara vatten.',
  apelsin: 'En apelsin är mest vatten och ger socker, fibrer och mycket C-vitamin.',
  paprika: 'Paprika är mest vatten och är rik på C-vitamin.',
};

// ---------- vitamins, minerals and water ----------
const MICRO = {
  D: { n: 'D-vitamin', short: 'D', kind: 'vitamin', job: 'starka tänder och skelett – hjälper kroppen att ta upp kalcium',
    jobq: 'behövs för att bygga starka tänder och skelett, och bildas i huden när solen lyser på den',
    extra: 'Bildas i huden av sol på sommaren. På vintern kommer det från fet fisk och från mjölk, fil, yoghurt och matfett som är berikade.' },
  C: { n: 'C-vitamin', short: 'C', kind: 'vitamin', job: 'brosk och benvävnad – och hjälper kroppen att ta upp järn',
    jobq: 'hjälper kroppen att ta upp järn från maten och behövs för brosk och benvävnad',
    extra: 'Finns i de flesta grönsaker och bär, mest i citrusfrukter och paprika. Tål inte värme länge – mat som hålls varm länge förlorar C-vitamin.' },
  B12: { n: 'Vitamin B12', short: 'B12', kind: 'vitamin', job: 'röda blodkroppar och nervsystemet',
    jobq: 'behövs för att bilda blodkroppar och för nervsystemet, och finns nästan bara i mat från djur',
    extra: 'Finns i princip bara i mat från djur: fisk, skaldjur, kött, ägg, mjölk och ost. Den som äter veganskt behöver tillskott eller berikade produkter.' },
  folat: { n: 'Folat', short: 'folat', kind: 'vitamin', job: 'nya celler och röda blodkroppar – extra viktigt när man växer',
    jobq: 'är ett B-vitamin som behövs för att bilda nya celler och röda blodkroppar – extra viktigt när man växer',
    extra: 'Ett B-vitamin. Finns i mörkgröna bladgrönsaker, kål, bönor, kikärtor, linser, frukt, bär och fullkorn.' },
  jarn: { n: 'Järn', short: 'järn', kind: 'mineral', job: 'hemoglobinet som transporterar syre i blodet',
    jobq: 'ingår i hemoglobinet som transporterar syre i blodet',
    extra: 'Finns i kött, blodpudding, ägg, fullkorn, bönor, linser, nötter och frön. C-vitamin i samma måltid hjälper kroppen att ta upp järnet från växter.' },
  kalcium: { n: 'Kalcium', short: 'kalcium', kind: 'mineral', job: 'skelett och tänder – och nerverna',
    jobq: 'finns till 99 procent i skelett och tänder, och tonåringar behöver mer av det än vuxna',
    extra: 'Mest i mjölk, fil, yoghurt och ost, och i bladgrönsaker och nötter. Tonåringar behöver mer än vuxna, eftersom skelettet växer.' },
  jod: { n: 'Jod', short: 'jod', kind: 'mineral', job: 'sköldkörtelns hormoner, som styr ämnesomsättningen',
    jobq: 'ingår i sköldkörtelns hormoner, som styr ämnesomsättningen',
    extra: 'Finns i mager fisk, skaldjur, ägg och mejeriprodukter – och i salt som är berikat med jod. Välj salt med jod.' },
  vatten: { n: 'Vatten', short: 'vatten', kind: 'vatten', job: 'transport i blodet och temperaturen',
    jobq: 'utgör ungefär 60 procent av kroppen, transporterar ämnen i blodet och reglerar temperaturen',
    extra: 'Ungefär 60–65 procent av en vuxens kropp. En stor del kommer från dryck, men 20–30 procent från maten.' },
};
const MICRO_KEYS = ['D', 'C', 'B12', 'folat', 'jarn', 'kalcium', 'jod'];
// good sources (Livsmedelsverket's pages on each nutrient)
const FOODV = {
  lax: { e: '🐟', n: 'lax', has: ['D', 'B12'] },
  rakor: { e: '🍤', n: 'räkor', has: ['jod', 'B12', 'jarn'] },
  mjolk: { e: '🥛', n: 'mjölk', has: ['kalcium', 'jod', 'B12', 'D', 'vatten'] },
  ost: { e: '🧀', n: 'ost', has: ['kalcium', 'B12', 'jod'] },
  agg: { e: '🥚', n: 'ägg', has: ['B12', 'D', 'jod', 'jarn'] },
  kott: { e: '🥩', n: 'kött', has: ['jarn', 'B12'] },
  bonor: { e: '🫘', n: 'bönor och linser', has: ['jarn', 'folat'] },
  kal: { e: '🥬', n: 'bladgrönsaker och kål', has: ['folat', 'kalcium'] },
  paprika: { e: '🫑', n: 'paprika', has: ['C', 'vatten'] },
  apelsin: { e: '🍊', n: 'apelsin', has: ['C', 'folat', 'vatten'] },
  bar: { e: '🍓', n: 'bär', has: ['C', 'folat'] },
  brod: { e: '🍞', n: 'fullkornsbröd', has: ['jarn', 'folat'] },
  notter: { e: '🥜', n: 'nötter', has: ['jarn', 'kalcium'] },
  salt: { e: '🧂', n: 'salt med jod', has: ['jod'] },
  gurka: { e: '🥒', n: 'gurka', has: ['vatten'] },
};
// foods that are clearly NOT a source worth naming – the only ones used as wrong answers
const POORV = {
  D: ['paprika', 'apelsin', 'bar', 'bonor', 'kal', 'gurka', 'brod', 'salt', 'notter'],
  C: ['mjolk', 'ost', 'kott', 'lax', 'agg', 'brod', 'salt', 'notter', 'rakor'],
  B12: ['paprika', 'apelsin', 'bar', 'bonor', 'kal', 'brod', 'notter', 'gurka', 'salt'],
  folat: ['kott', 'lax', 'salt', 'rakor', 'ost'],
  jarn: ['mjolk', 'ost', 'apelsin', 'gurka', 'salt', 'paprika'],
  kalcium: ['kott', 'apelsin', 'gurka', 'salt', 'paprika', 'lax'],
  jod: ['paprika', 'apelsin', 'bar', 'gurka', 'notter', 'bonor'],
};
// the same for the six nutrients: good sources and foods with clearly little of it
const SRC6 = {
  kolh: { good: ['havre', 'pasta', 'potatis', 'brod'], poor: ['smor', 'ost', 'lax', 'agg'] },
  prot: { good: ['lax', 'agg', 'bonor', 'ost'], poor: ['smor', 'gurka', 'apelsin', 'paprika'] },
  fett: { good: ['smor', 'notter'], poor: ['gurka', 'apelsin', 'paprika', 'potatis', 'pasta'] },
  vatten: { good: ['gurka', 'mjolk'], poor: ['notter', 'smor', 'havre', 'pasta'] },
};

// ---------- carbohydrates and blood sugar ----------
// Simplified curves: a bump after eating at 07.00. A = height, tp = time to the top (hours). No units: a picture.
const BREAKFAST = {
  vitt: { n: 'vitt bröd med sylt och juice', e: '🍞🍓🧃', A: 70, tp: 0.45,
    note: 'Socker från sylt och juice och stärkelse från vitt mjöl tas upp snabbt. Kurvan stiger fort och sjunker fort – frukosten mättar en kortare stund.' },
  juice: { n: 'bara ett glas juice', e: '🧃', A: 48, tp: 0.35,
    note: 'Juice är mest vatten och socker, nästan utan fibrer. En snabb topp – och snart är energin från frukosten slut.' },
  grot: { n: 'havregrynsgröt med mjölk och bär', e: '🥣🫐🥛', A: 30, tp: 1.0,
    note: 'Hela havregryn ger stärkelse och fibrer som bryts ned långsamt. Kurvan stiger lugnt och håller i sig längre. Mjölken ger protein.' },
  full: { n: 'fullkornsmacka med ägg och grönsaker', e: '🍞🥚🥒', A: 26, tp: 1.15,
    note: 'Fullkorn ger fibrer, och ägget ger protein och fett, så maten lämnar magen långsammare. En låg och jämn kurva.' },
  ingen: { n: 'ingen frukost', e: '–', A: 0, tp: 1,
    note: 'Kroppen håller blodsockret jämnt med sitt förråd i levern (glykogen), så linjen ligger kvar. Men du får ingen ny energi – många blir hungriga, trötta och får svårare att koncentrera sig före lunch.' },
};
const bump = (b, t) => (t <= 0 || !b.A ? 0 : b.A * (t / b.tp) * Math.exp(1 - t / b.tp));
const speed = (b) => (b.A ? b.A / b.tp : 0);   // how fast it rises: the steeper, the "faster" the breakfast
const CARB_FOODS = [
  { e: '🥤', n: 'läsk', kind: 'socker' }, { e: '🍬', n: 'godis', kind: 'socker' }, { e: '🧃', n: 'saft', kind: 'socker' },
  { e: '🍓', n: 'sylt', kind: 'socker' }, { e: '🥔', n: 'potatis', kind: 'starkelse' }, { e: '🍝', n: 'pasta', kind: 'starkelse' },
  { e: '🍚', n: 'ris', kind: 'starkelse' }, { e: '🍞', n: 'vitt bröd', kind: 'starkelse' },
];
const CARB_KIND = { socker: 'socker', starkelse: 'stärkelse', fibrer: 'fibrer' };

// ---------- meals over a day ----------
const MEALS = {
  frukost: { n: 'Frukost', e: '🥣', add: 45, t: 7 },
  lunch: { n: 'Lunch', e: '🍽️', add: 55, t: 11.5 },
  mellan: { n: 'Mellanmål', e: '🍎', add: 25, t: 15 },
  middag: { n: 'Middag', e: '🍲', add: 55, t: 18 },
  kvall: { n: 'Kvällsmål', e: '🥪', add: 20, t: 20.5 },
};
const MEAL_KEYS = Object.keys(MEALS);
const clock = (h) => `${String(Math.floor(h)).padStart(2, '0')}.${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;
const dur = (h) => { const H = Math.floor(h + 1e-9), M = Math.round((h - H) * 60); return M ? (H ? `${H} h ${M} min` : `${M} min`) : `${H} h`; };
const durWords = (h) => { const H = Math.floor(h + 1e-9), half = Math.abs(h - H - 0.5) < 1e-9; return `${H === 1 && !half ? 'en timme' : `${H}${half ? ' och en halv' : ''} timmar`}`; };
// gaps between meals in time order: [{from, to, h}]
function gapsOf(list) {
  const s = [...list].sort((a, b) => a.t - b.t); const g = [];
  for (let i = 1; i < s.length; i++) g.push({ from: s[i - 1].key, to: s[i].key, h: s[i].t - s[i - 1].t });
  return g;
}
// the "energy to go on" line of the day model: a picture, not a measurement
function fuelLine(list, from = 6, to = 22, step = 0.25) {
  const s = [...list].sort((a, b) => a.t - b.t); let f = 35, prev = -Infinity; const pts = [];
  const n = Math.round((to - from) / step);
  for (let i = 0; i <= n; i++) {
    const t = from + i * step;
    for (const m of s) if (m.t > prev + 1e-9 && m.t <= t + 1e-9) f = Math.min(100, f + MEALS[m.key].add);
    pts.push([t, f]); prev = t; f = Math.max(0, f - 6 * step);
  }
  return pts;
}

// ---------- hygiene ----------
// Zones (Livsmedelsverket: fridge 4 °C, cold food at most 8 °C, hot food at least 60 °C, minced meat and
// chicken cooked through at 70 °C; between about 8 and 60 °C bacteria can multiply fast).
function zone(T) {
  if (T <= -18) return 'frys';
  if (T < 0) return 'fryst';
  if (T <= 4) return 'kyl';
  if (T <= 8) return 'ljummen';
  if (T < 60) return 'faro';
  if (T < 70) return 'varm';
  return 'het';
}
const ZONES = {
  frys: { n: 'Frysen', c: '#5b8fd6', t: 'Inga bakterier förökar sig. Maten blir inte farlig – men smaken kan bli sämre med tiden.', grow: 'inte' },
  fryst: { n: 'Fruset', c: '#7aa6dd', t: 'Under 0 °C förökar sig bakterierna i stort sett inte. Frysen ska ha −18 °C.', grow: 'inte' },
  kyl: { n: 'Kylskåpet', c: '#3f9a7a', t: 'Bakterierna förökar sig långsamt. Livsmedelsverket: 4 °C är lagom i kylen.', grow: 'långsamt' },
  ljummen: { n: 'Ljummet kylskåp', c: '#b39a2c', t: 'Det går fortare än vid 4 °C – vid 8 °C håller maten ungefär hälften så länge.', grow: 'fortare' },
  faro: { n: 'Farozonen', c: '#c0502a', t: 'Mellan ungefär 8 och 60 °C kan bakterier föröka sig snabbt. Håll kall mat kall och varm mat varm.', grow: 'snabbt' },
  varm: { n: 'Varmhållning', c: '#c27a1f', t: 'Minst 60 °C: bakterierna förökar sig inte. Så ska varm mat hållas varm.', grow: 'inte' },
  het: { n: 'Genomvarmt', c: '#8a3b8f', t: 'Minst 70 °C: de flesta bakterier dör. Köttfärs och kyckling ska bli 70 °C i mitten.', grow: 'dör' },
};
// how many bacteria the dish shows after h hours at T °C (a picture, doubling at a made-up but ordered rate)
function bacteria(T, h) {
  const z = zone(T);
  if (z === 'het') return Math.max(0, Math.round(6 * (1 - h * 2)));
  const rate = { frys: 0, fryst: 0, kyl: 0.08, ljummen: 0.2, varm: 0 }[z] ?? (T < 16 ? 0.45 : T <= 30 ? 0.8 : T <= 45 ? 1.2 : 0.6);
  return Math.min(160, Math.round(6 * 2 ** (rate * h)));
}
// Livsmedelsverket: let chilled food stand out at most 4 h at up to 20 °C, 3 h at up to 25 °C, 2 h at 26–30 °C
const outLimit = (T) => (T <= 20 ? 4 : T <= 25 ? 3 : T <= 30 ? 2 : null);
