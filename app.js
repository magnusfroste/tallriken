'use strict';
// Tallriken – food, health and kitchen safety for åk 7–9 (hem- och konsumentkunskap).
// core.js (stations, stars, sound, result) stays as it is. data.js holds the facts, models.js the models to
// explore. This file: a task engine with levels (Nivå 1–3 and Kluring), hints in three steps, an explanation
// of the typical mistake, repetition of missed tasks – and the tasks of every station.

const LV = [null, ['Nivå 1', 'åk 7'], ['Nivå 2', 'åk 8'], ['Nivå 3', 'åk 9'], ['Kluring', 'extra']];
const lvName = (l) => `${LV[l][0]} · ${LV[l][1]}`;
const STATION_IDS = ['tallrik', 'sex', 'blod', 'dag', 'vit', 'kok', 'quiz'];
const myStore = makeStore('tallriken:');
const reached = myStore.get('reached', {});
const klar = myStore.get('klar', {});

for (const s of document.querySelectorAll('section.st')) {
  s.innerHTML = `<div class="head"><h2>${s.dataset.title}</h2><span class="lvl" id="${s.id}-lvl"></span></div>
    <div class="prog" id="${s.id}-prog"></div>
    <div class="split"><div class="taskbox card" id="${s.id}-task"></div>${s.classList.contains('nomodel') ? '' : `<div class="model card" id="${s.id}-model"></div>`}</div>`;
}
function showReach() {
  for (const id of STATION_IDS) {
    const el = $('reach-' + id); if (!el) continue;
    el.textContent = reached[id] ? `Högsta nivå: ${LV[reached[id]][0]}${klar[id] ? ' · klar ✓' : ''}` : '';
  }
}

// ---------- the round: explore first, then six tasks that climb ----------
function round({ sid, gens, n = 6, model = null, explore = null, learned = '' }) {
  const box = $(sid + '-task'), prog = $(sid + '-prog'), badge = $(sid + '-lvl');
  const startLevel = Math.max(1, Math.min(3, (reached[sid] || 1) - 1));
  let level = sid === 'quiz' ? Math.max(2, startLevel) : startLevel;
  let top = level, got = 0, hintsAll = 0, streak = 0, bestStreak = 0, idx = 0, extras = 0, lastGen = null, alive = true;
  const plan = Array.from({ length: n }, () => ({ scored: true, res: null }));
  G.cleanups.push(() => { alive = false; });
  const setBadge = (l) => { badge.textContent = lvName(l); badge.classList.toggle('kluring', l === 4); };
  function drawProg() {
    const sym = { first: '✓', late: '↻', shown: '–' };
    prog.innerHTML = plan.map((s, k) => {
      const cls = s.res || (k === idx ? 'cur' : 'todo');
      const label = `${s.scored ? 'Uppgift' : 'Repetition'} ${k + 1}: ${s.res === 'first' ? 'rätt på första försöket' : s.res === 'late' ? 'rätt efter flera försök' : s.res === 'shown' ? 'lösningen visades' : k === idx ? 'nu' : 'kommer'}`;
      return `<span class="dot ${cls}${s.scored ? '' : ' rep'}" role="img" aria-label="${label}">${s.res ? sym[s.res] : k === idx ? '▸' : '·'}</span>`;
    }).join('') + (streak >= 2 ? `<span class="streak">🔥 ${streak} i rad</span>` : '');
  }
  function pickGen(lv) { const list = gens[lv]; let g = pick(list); if (list.length > 1 && g === lastGen) g = pick(list.filter((x) => x !== lastGen)); return g; }

  function showTask() {
    if (!alive) return;
    const slot = plan[idx];
    if (!slot.level) slot.level = level;
    if (!slot.gen) slot.gen = pickGen(slot.level);
    lastGen = slot.gen;
    const lv = slot.level; const t = slot.gen(lv);
    if (window.__tallDebug) window.__tallDebug.t = t;   // read only by the automated test run
    top = Math.max(top, lv); setBadge(lv); drawProg();
    if (model) { if (t.model) t.model(model); else model.idle(); }
    const no = plan.slice(0, idx + 1).filter((s) => s.scored).length;
    box.innerHTML = `<p class="kicker">${slot.scored ? `Uppgift ${no} av ${n}` : '↻ Repetition: en liknande uppgift igen (räknas inte)'}${lv === 4 ? ' · <span class="klu">Kluring</span>' : ''}</p>
      <div class="prompt">${t.prompt}</div><div class="answer"></div><div class="hints"></div>
      <p class="feedback" aria-live="polite"></p>
      <div class="row actions"><button type="button" class="ghost hintbtn"></button><button type="button" class="primary next" hidden>Nästa</button></div>`;
    const ans = box.querySelector('.answer'), fb = box.querySelector('.feedback'), hb = box.querySelector('.hintbtn'), nx = box.querySelector('.next'), hl = box.querySelector('.hints');
    let attempts = 0, hints = 0, over = false;
    const H = (h) => (typeof h === 'function' ? h() : h);
    const hintLabel = () => { hb.textContent = `💡 Ledtråd ${hints + 1} av ${t.hints.length}`; hb.hidden = hints >= t.hints.length; };
    hintLabel();
    hb.onclick = () => { if (over) return; hl.insertAdjacentHTML('beforeend', `<p class="hint"><b>Ledtråd ${hints + 1}:</b> ${H(t.hints[hints])}</p>`); hints++; hintsAll++; sk('hint'); hintLabel(); };
    function lockAll() { over = true; hb.hidden = true; ans.querySelectorAll('button').forEach((b) => { b.disabled = true; }); }
    function right() { if (over) return; lockAll(); G.feedback(fb, true, `<b>✓ Rätt!</b> ${H(t.why)}`); end(attempts === 0 ? 'first' : 'late'); }
    function wrong(msg) {
      if (over) return; attempts++; sk('hint');
      if (attempts >= 2) {
        lockAll(); t.reveal?.(ans, model);
        G.feedback(fb, false, `<b>✗ ${msg || 'Inte riktigt.'}</b><br>${H(t.solution) ? `<b>Lösning:</b> ${H(t.solution)} ` : '<b>Rätt svar är markerat.</b> '}${H(t.why)}`);
        end('shown');
      } else G.feedback(fb, false, `<b>✗ ${msg || 'Inte riktigt.'}</b> Prova igen – eller ta en ledtråd.`);
    }
    function end(res) {
      slot.res = res;
      if (slot.scored && res === 'first') got++;
      if (res === 'first') { streak++; bestStreak = Math.max(bestStreak, streak); } else streak = 0;
      if (res === 'first' && hints <= 1) level = Math.min(4, lv + 1);
      else if (res === 'shown') level = Math.max(1, lv - 1);
      else level = lv;
      if (slot.scored && res !== 'first' && extras < 2) { plan.push({ scored: false, level: lv, gen: slot.gen, res: null }); extras++; }
      drawProg();
      nx.hidden = false; nx.textContent = idx < plan.length - 1 ? 'Nästa uppgift →' : 'Se resultatet';
      nx.onclick = () => { idx++; if (idx < plan.length) showTask(); else done(); };
      nx.focus({ preventScroll: true });
    }
    if (t.kind === 'choice') {
      ans.innerHTML = `<div class="choices${t.wide ? ' wide' : ''}"></div>`; const c = ans.firstChild;
      const opts = t.options.map((o, k) => ({ ...(typeof o === 'string' ? { t: o } : o), ok: k === 0 }));
      for (const o of (t.keep === 'abc' ? [...opts].sort((x, y) => x.t.localeCompare(y.t)) : t.keep ? opts : shuffle(opts))) {
        const b = document.createElement('button'); b.type = 'button'; b.innerHTML = o.t; b.dataset.ok = o.ok ? '1' : '';
        b.onclick = () => {
          if (over || b.classList.contains('wrong')) return;
          if (o.ok) { b.classList.add('right'); right(); } else { b.classList.add('wrong'); wrong(o.miss); if (over) c.querySelector('[data-ok="1"]').classList.add('right'); }
        };
        c.append(b);
      }
    } else if (t.kind === 'chips') {
      ans.innerHTML = `<div class="chips">${t.items.map((x, k) => `<button type="button" class="chip tog" data-k="${k}" aria-pressed="false">${x}</button>`).join('')}</div><button type="button" class="primary submit">Svara</button>`;
      ans.querySelectorAll('.tog').forEach((b) => { b.onclick = () => { if (!over) b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true')); }; });
      ans.querySelector('.submit').onclick = () => {
        const sel = [...ans.querySelectorAll('.tog[aria-pressed="true"]')].map((b) => +b.dataset.k);
        if (!sel.length) { G.feedback(fb, false, 'Markera minst ett svar först.'); return; }
        const r = t.check(sel); r === true ? right() : wrong(r);
      };
      t.reveal = () => ans.querySelectorAll('.tog').forEach((b) => b.setAttribute('aria-pressed', String(t.right.includes(+b.dataset.k))));
    } else if (t.kind === 'pairs') {
      const order = shuffle(t.right.map((_, i) => i)); const map = {}; let selL = null;
      ans.innerHTML = `<div class="pairs"><div class="pcol">${t.left.map((x, i) => `<button type="button" class="pl" data-i="${i}"><b class="num">${i + 1}</b> ${x}</button>`).join('')}</div>
        <div class="pcol">${order.map((j) => `<button type="button" class="pr" data-j="${j}"><b class="num"></b> ${t.right[j]}</button>`).join('')}</div></div>
        <p class="tip">Tryck på en sak till vänster och sedan på det som hör ihop med den.</p><button type="button" class="primary submit">Svara</button>`;
      const paint = () => {
        ans.querySelectorAll('.pl').forEach((b) => { const i = +b.dataset.i; b.classList.toggle('sel', selL === i); b.classList.toggle('paired', map[i] != null); });
        ans.querySelectorAll('.pr').forEach((b) => { const j = +b.dataset.j; const li = Object.keys(map).find((k) => map[k] === j); b.querySelector('.num').textContent = li != null ? +li + 1 : ''; b.classList.toggle('paired', li != null); });
      };
      ans.querySelectorAll('.pl').forEach((b) => { b.onclick = () => { if (over) return; selL = +b.dataset.i; paint(); }; });
      ans.querySelectorAll('.pr').forEach((b) => { b.onclick = () => {
        if (over || selL == null) return; const j = +b.dataset.j;
        for (const k of Object.keys(map)) if (map[k] === j) delete map[k];
        map[selL] = j; G.tone(600, 0.05, 0.08); selL = t.left.findIndex((_, i) => map[i] == null); if (selL < 0) selL = null; paint();
      }; });
      ans.querySelector('.submit').onclick = () => {
        if (over) return;
        if (Object.keys(map).length < t.left.length) { G.feedback(fb, false, 'Para ihop alla först.'); return; }
        const bad = t.left.map((_, i) => i).filter((i) => map[i] !== i);
        if (!bad.length) { right(); return; }
        const msg = `${bad.length === 1 ? 'Ett par stämmer inte' : `${bad.length} par stämmer inte`}: ${bad.map((i) => `${t.left[i]} hör inte ihop med ”${t.right[map[i]]}”`).join('; ')}.`;
        bad.forEach((i) => delete map[i]); selL = bad[0]; paint(); wrong(msg);
      };
      t.reveal = () => { t.left.forEach((_, i) => { map[i] = i; }); selL = null; paint(); };
    } else if (t.kind === 'live') {
      ans.innerHTML = `<p class="tip">${t.tip}</p><button type="button" class="primary submit">${t.btn || 'Kolla'}</button>`;
      t.setup(model);
      ans.querySelector('.submit').onclick = () => { if (over) return; const r = t.check(model.state()); r === true ? right() : wrong(r); };
    }
  }

  function done() {
    const bonus = hintsAll === 0 && got >= n - 2 ? 1 : 0;
    reached[sid] = Math.max(reached[sid] || 0, top); myStore.set('reached', reached);
    if (bestStreak >= 4) { klar[sid] = true; myStore.set('klar', klar); }
    badge.textContent = `Högsta nivå: ${LV[top][0]}`; drawProg();
    if (model) { if (matchMedia('(max-width: 759px)').matches) { model.idle(); scrollTo(0, 0); } else model.free(); }   // on a phone the result comes first
    G.finish(sid, got + bonus, n + 1, box, `stjärnor<br><span class="sub">${got} av ${n} rätt på första försöket${bonus ? ' + 1 ⭐ för att du klarade dig utan ledtrådar' : hintsAll ? ` · ${hintsAll} ${hintsAll === 1 ? 'ledtråd' : 'ledtrådar'}` : ''}. Högsta nivå: <b>${lvName(top)}</b>.${bestStreak >= 4 ? ' Stationen är klar ✓ (minst fyra rätt i rad).' : ' Fyra rätt i rad gör stationen klar.'}</span>
      <p class="learned"><b>Det här kan du nu:</b> ${learned}</p>`);
    showReach();
  }

  function startExplore() {
    model.free(); badge.textContent = 'Utforska'; badge.classList.remove('kluring'); prog.innerHTML = '';
    box.innerHTML = `<p class="kicker">Utforska först</p><div class="prompt">${explore.text}</div>
      <div class="predict"><p class="pq"><b>Gissa först:</b> ${explore.q}</p><div class="choices"></div><p class="feedback" aria-live="polite"></p></div>
      <button type="button" class="primary go">Starta uppgifterna →</button>`;
    const c = box.querySelector('.choices'), fb = box.querySelector('.feedback'); let said = false;
    explore.options.forEach((o, k) => {
      const b = document.createElement('button'); b.type = 'button'; b.innerHTML = o; b.dataset.ok = k ? '' : '1';
      b.onclick = () => {
        if (said) return; said = true;
        c.querySelectorAll('button').forEach((x) => { x.disabled = true; if (x.dataset.ok) x.classList.add('right'); });
        if (k) b.classList.add('wrong');
        fb.className = 'feedback ' + (k ? 'no' : 'ok');
        fb.innerHTML = `${k ? '<b>Inte riktigt – men bra att du gissade först.</b>' : '<b>✓ Bra gissning!</b>'} ${explore.why}`;
      };
      c.append(b);
    });
    shuffle([...c.children]).forEach((b) => c.append(b));
    box.querySelector('.go').onclick = () => showTask();
  }
  if (explore && model) startExplore(); else showTask();
}

// a multiple-choice item: { q, o: [right, {t, miss}…], h: [3 hints], why }
const mc = (item) => ({ kind: 'choice', prompt: item.q, options: item.o, hints: item.h, why: item.why, solution: item.sol || '', model: item.model });
const mcFrom = (bank, lv) => mc(pick(bank.filter((x) => (lv >= 4 ? x.lv >= 3 : x.lv === lv || (lv === 3 && x.lv === 2)))));
const partOpt = (p, miss) => ({ t: `${cap(PARTS[p].n)} – ${PARTS[p].long}`, miss });

// =========================================================================================
// Station 1: Tallriksmodellen
// =========================================================================================
const PART_MISS = {
  potatis: { gron: 'Potatis växer i jorden som rotfrukterna, men på tallriken hör den till kolhydratdelen – den ger mest stärkelse.' },
  bonor: { gron: 'Bönor och linser är baljväxter och ger mycket protein (och järn) – därför hör de till proteindelen.', kolh: 'Bönor och linser ger kolhydrater också, men på tallriken hör de till proteindelen, eftersom de kan ersätta kött.' },
  agg: { kolh: 'Ägg ger protein och fett men nästan inga kolhydrater.' },
  ris: { prot: 'Ris är mest stärkelse – kolhydratdelen.' },
};
function gPart(lv) {
  const pool = lv >= 2 ? ['potatis', 'bonor', 'potatis', 'bonor', 'agg', 'ris', 'morot', 'brod'] : PLATE_FOODS;
  const k = pick(pool), f = FOODS[k];
  const opts = [partOpt(f.part), ...PART_KEYS.filter((p) => p !== f.part).map((p) => partOpt(p, PART_MISS[k]?.[p] || `${cap(f.n)} hör inte dit. Tänk på vad ${f.n} ger mest av.`))];
  return { kind: 'choice', options: opts, data: { food: k }, model: (m) => m.show('aktiv', [], 'Tre delar: grönsaker och rotfrukter, potatis-pasta-ris-bröd-gryn, och kött-fisk-ägg-baljväxter.'),
    prompt: `${f.e} Vilken del av tallriken hör <b>${f.n}</b> till?`,
    hints: ['Tallriken har tre delar: grönsaker, en del med potatis, pasta, ris, bröd och gryn, och en del med protein.', 'Vad ger maten mest av – stärkelse, protein eller grönsakernas fibrer och vitaminer?', `Tänk på vad ${f.n} ersätter: ${f.part === 'prot' ? 'kött eller fisk?' : f.part === 'kolh' ? 'potatis eller pasta?' : 'en sallad?'}`],
    solution: `${cap(f.n)} hör till ${PARTS[f.part].n}.`,
    why: k === 'potatis' ? 'Potatis räknas till kolhydratdelen tillsammans med pasta, ris, bröd och gryn – inte till grönsakerna.' : k === 'bonor' ? 'Baljväxter – bönor, ärter och linser – ger protein och järn och hör till proteindelen. Livsmedelsverket: ät dem ofta, gärna varje dag.' : `${cap(f.n)} hör till ${PARTS[f.part].n} (${PARTS[f.part].long}).` };
}
function gMissing(lv) {
  const missing = pick(PART_KEYS); const foods = [];
  for (const p of PART_KEYS) if (p !== missing) foods.push(...shuffle(PLATE_FOODS.filter((k) => FOODS[k].part === p)).slice(0, lv >= 2 ? 2 : 1));
  if (lv >= 2 && missing === 'gron' && !foods.includes('potatis')) foods[foods.findIndex((k) => FOODS[k].part === 'kolh')] = 'potatis';
  if (lv >= 2 && missing === 'kolh' && !foods.includes('bonor')) foods[foods.findIndex((k) => FOODS[k].part === 'prot')] = 'bonor';
  const name = pick(['Amir', 'Ella', 'Noah', 'Saga', 'Liam', 'Maja', 'Omar', 'Wilma']);
  const opts = [partOpt(missing), ...PART_KEYS.filter((p) => p !== missing).map((p) => partOpt(p, `Titta igen: ${foods.filter((k) => FOODS[k].part === p).map((k) => FOODS[k].n).join(' och ')} ligger redan i ${PARTS[p].n}.`)),
    { t: 'Ingen – tallriken är komplett', miss: 'En av de tre delarna är tom. Leta efter frågetecknet på tallriken.' }];
  return { kind: 'choice', options: opts, keep: false, data: { foods: [...foods] },
    model: (m) => m.show('aktiv', foods, `${name}s lunch: ${foods.map((k) => `${FOODS[k].e} ${FOODS[k].n}`).join(', ')}.`),
    prompt: `${name} har lagt upp sin lunch (se tallriken): ${foods.map((k) => FOODS[k].n).join(', ')}. <b>Vilken del saknas?</b>`,
    hints: ['Gå igenom maten en sak i taget och fundera på vilken del den hör till.', 'Potatis räknas till kolhydratdelen. Bönor och linser räknas till proteindelen.', `Det som finns: ${PART_KEYS.filter((p) => p !== missing).map((p) => PARTS[p].n).join(' och ')}.`],
    solution: `${cap(PARTS[missing].n)} saknas.`,
    why: `${cap(PARTS[missing].n)} – ${PARTS[missing].long} – saknas. ${missing === 'gron' ? 'Grönsaker och rotfrukter ska vara en stor del av tallriken.' : missing === 'kolh' ? 'Kolhydratdelen ger energi – välj gärna fullkorn.' : 'Proteindelen är den minsta delen, ungefär en femtedel.'}` };
}
function miniPlate(d) {
  let a = -90, s = '';
  for (const p of PART_KEYS) {
    const a1 = a + 360 * DAYS[d].f[p], r = 40, c = 44, P = (x) => [c + r * Math.cos((x * Math.PI) / 180), c + r * Math.sin((x * Math.PI) / 180)];
    const [x0, y0] = P(a), [x1, y1] = P(a1);
    s += `<path d="M${c},${c} L${x0.toFixed(1)},${y0.toFixed(1)} A${r},${r} 0 ${a1 - a > 180 ? 1 : 0} 1 ${x1.toFixed(1)},${y1.toFixed(1)} Z" fill="${PARTS[p].col}" stroke="#fff" stroke-width="2"/>`; a = a1;
  }
  return `<svg class="mini" viewBox="0 0 88 88" aria-hidden="true">${s}</svg>`;
}
function gDay(lv) {
  const d = pick(Object.keys(DAYS)), labels = shuffle(['A', 'B', 'C']); const keys = Object.keys(DAYS);
  const desc = (k) => `grönsaker ${FRAC[DAYS[k].f.gron]}, kolhydrater ${FRAC[DAYS[k].f.kolh]}`;
  const miss = (k) => (DAYS[k].f.kolh > DAYS[d].f.kolh ? 'Den tallriken har en större kolhydratdel – den passar när du rör dig mer.' : 'Den tallriken har en mindre kolhydratdel och mer grönsaker – den passar när du rör dig mindre.');
  const opt = (k) => ({ t: `${miniPlate(k)}<span>Tallrik ${labels[keys.indexOf(k)]}: ${desc(k)}, protein en femtedel</span>`, miss: k === d ? undefined : miss(k) });
  return { kind: 'choice', wide: true, options: [opt(d), ...keys.filter((k) => k !== d).map(opt)], data: { day: d },
    prompt: `Vilken tallrik passar bäst för <b>${DAYS[d].ex}</b>? (Grönt = grönsaker, gult = potatis, pasta, ris, bröd och gryn, rött = protein.)`,
    hints: ['Proteindelen är ungefär en femtedel på alla tre.', 'Ju mer du rör dig, desto mer energi behöver kroppen – och kolhydratdelen kan bli större.', `${DAYS[d].n}: grönsaksdelen är ${FRAC[DAYS[d].f.gron]}.`],
    solution: `Tallrik ${labels[keys.indexOf(d)]}.`,
    why: `${DAYS[d].n}: grönsaksdelen är ${FRAC[DAYS[d].f.gron]} och kolhydratdelen ${FRAC[DAYS[d].f.kolh]}. Livsmedelsverket: den som rör sig lite kan låta grönsakerna fylla halva tallriken, den som rör sig regelbundet kan ha lika stora delar, och den som är mycket aktiv kan göra kolhydratdelen ännu större.` };
}
const KOSTRAD = [
  { lv: 1, q: 'Hur mycket grönsaker, frukt och bär rekommenderar Livsmedelsverket per dag för dig som är över tio år?',
    o: ['Minst 500 gram – ungefär fem knytnävsstora portioner', { t: 'Ungefär 100 gram – en frukt räcker', miss: 'Det är för lite. Rådet är minst 500 gram om dagen, och gärna mer.' }, { t: 'Minst två kilo', miss: 'Så mycket behövs inte – rådet är minst 500 gram, gärna mer.' }, { t: 'Det finns inget råd om det', miss: 'Jo – det är ett av de viktigaste kostråden.' }],
    h: ['Rådet är detsamma som för vuxna.', 'Tänk på din knytnäve som en portion.', 'Fem portioner om dagen …'], why: 'Minst 500 gram om dagen, gärna mer – till exempel fem knytnävsstora portioner. Grova grönsaker som rotfrukter, kål, broccoli och lök är extra bra.' },
  { lv: 1, q: 'Hur stor är proteindelen – kött, fisk, ägg eller baljväxter – på tallriken?',
    o: ['Ungefär en femtedel – den minsta delen', { t: 'Hälften av tallriken', miss: 'Hälften kan grönsakerna fylla. Proteindelen är den minsta delen.' }, { t: 'En tredjedel, lika stor som de andra', miss: 'Delarna är inte lika stora: proteindelen är den minsta.' }, { t: 'Den behövs inte', miss: 'Den behövs – men den är den minsta delen.' }],
    h: ['Titta på tallriken i modellen.', 'Den röda delen är minst.', 'Fem lika stora bitar – en av dem.'], why: 'Proteindelen är ungefär en femtedel. Grönsaksdelen och kolhydratdelen delar på resten, beroende på hur mycket du rör dig.' },
  { lv: 2, q: 'Hur ofta är det bra att äta fisk och skaldjur enligt Livsmedelsverket?',
    o: ['Två till tre gånger i veckan', { t: 'Till varje måltid', miss: 'Så ofta behövs inte – och för miljöns skull är det bra att inte äta för mycket fisk.' }, { t: 'En gång i månaden', miss: 'Det är för sällan. Fisk ger D-vitamin, jod, selen och omega-3.' }, { t: 'Aldrig – fisk innehåller miljögifter', miss: 'De flesta fiskar kan man äta så mycket man vill av. Det är fet fisk från Östersjön, till exempel strömming, som barn och unga bör äta högst två till tre gånger per år.' }],
    h: ['Fisk ger D-vitamin, jod och omega-3.', 'Rådet räknas per vecka.', 'Fler än en gång, färre än fem.'], why: 'Två till tre gånger i veckan, och variera mellan feta och magra sorter. Välj gärna miljömärkt.' },
  { lv: 2, q: 'Vilket val i kolhydratdelen följer kostråden bäst?',
    o: ['Fullkornspasta eller matvete', { t: 'Vit pasta', miss: 'Vitt mjöl är siktat – kli och grodd är borttagna, och med dem mycket fibrer, järn och folat.' }, { t: 'Vitt formfranska', miss: 'Vitt bröd är gjort på siktat mjöl. Välj fullkorn när du äter bröd, pasta och gryn.' }, { t: 'Pommes frites', miss: 'Pommes frites är potatis men med mycket fett och salt. Kostrådet för kolhydratdelen är fullkorn.' }],
    h: ['Livsmedelsverket: ”Välj fullkorn när du äter bröd, pasta och gryn.”', 'I fullkorn finns hela kornet kvar – även kli och grodd.', 'Fullkorn ger mer fibrer och järn än vitt mjöl.'], why: 'Välj fullkorn i första hand. Fullkornsmjöl har ungefär fem gånger så mycket järn som vitt vetemjöl, och mer fibrer och folat.' },
  { lv: 2, q: 'Vad säger kostråden om bönor, ärter och linser?',
    o: ['Ät dem ofta – gärna varje dag', { t: 'Bara till fest', miss: 'Tvärtom – de är vardagsmat och kan ersätta en del av köttet.' }, { t: 'De ska undvikas eftersom de ger gaser', miss: 'Magen vänjer sig om man äter dem regelbundet och ökar mängden lite i taget.' }, { t: 'De räknas som grönsaker och behövs inte', miss: 'På tallriken hör de till proteindelen: de ger protein, järn och fibrer.' }],
    h: ['De ger protein, järn och fibrer.', 'De kan ersätta en del av köttet.', 'Rådet säger ”ofta”.'], why: 'Ät bönor, ärter och linser ofta – gärna varje dag. De ger protein, järn, folat och fibrer, och kolhydraterna i dem bryts ned långsamt.' },
  { lv: 2, q: 'Vilket matfett rekommenderar Livsmedelsverket i första hand?',
    o: ['Rapsolja och flytande matfett', { t: 'Smör', miss: 'Smör har mycket mättat fett. Lite ibland går bra, men olja och flytande matfett är bättre för hälsan.' }, { t: 'Kokosolja', miss: 'Kokosolja har mycket mättat fett – och stor miljöpåverkan.' }, { t: 'Palmolja', miss: 'Palmolja har mycket mättat fett och odlas ofta där det förut var regnskog.' }],
    h: ['Ju fastare ett fett är i kylen, desto mer mättat fett innehåller det.', 'Det nyttiga fettet är omättat och flytande.', 'Den finns i flaska och odlas i Sverige.'], why: 'Rapsolja och andra Nyckelhålsmärkta matfetter ger omättat fett – rapsolja ger också omega-3, som kroppen inte kan bilda själv.' },
  { lv: 3, q: 'Vad är Livsmedelsverkets råd om salt?',
    o: ['Dra ner på saltet och välj salt med jod', { t: 'Ät extra salt när du har tränat och svettats', miss: 'Det stämmer inte. Kroppen anpassar sig – det räcker att dricka vatten.' }, { t: 'Välj salt utan jod', miss: 'Tvärtom – jod behövs för sköldkörtelns hormoner, och joderat salt är en viktig källa.' }, { t: 'Kroppen behöver inget salt alls', miss: 'Lite behövs, men det finns naturligt i maten. De flesta äter mer än de 6 gram om dagen som är gränsen.' }],
    h: ['De flesta i Sverige äter för mycket salt.', 'Gränsen är 6 gram – ungefär en tesked – om dagen.', 'Ett ämne i saltet behövs för ämnesomsättningen.'], why: 'Högst 6 gram salt om dagen, ungefär en tesked, och använd salt berikat med jod. Det mesta saltet kommer från köpt mat som bröd, ost, korv och färdigrätter.' },
  { lv: 3, q: 'Läsk, godis, bullar och snacks – vad säger kostråden?',
    o: ['Sällanmat – gott ibland, men inte varje dag', { t: 'Förbjudet för tonåringar', miss: 'Inget är förbjudet. Den som äter bra i övrigt kan äta sådant ibland.' }, { t: 'Bra mellanmål efter skolan', miss: 'Det ger mycket socker men lite näring. Ett bra mellanmål är till exempel en fullkornsmacka och en frukt.' }, { t: 'Lika bra som frukt eftersom båda är söta', miss: 'Frukt ger vitaminer, mineraler och fibrer. Godis och läsk ger socker men nästan ingen annan näring.' }],
    h: ['Livsmedelsverket kallar det ”sällanmat”.', 'Sådan mat ger lite vitaminer, mineraler och fibrer.', 'Socker ökar också risken för hål i tänderna.'], why: 'Håll igen på det söta, salta och feta. Det är sällanmat – gott ibland. Söta drycker mättar inte, och mycket socker ökar risken för karies.' },
  { lv: 3, q: 'Varför visar tallriksmodellen proportionerna mellan delarna – men inte hur mycket man ska äta?',
    o: ['Olika personer behöver olika mycket – hunger och hur mycket man rör sig avgör mängden', { t: 'För att alla ska äta exakt lika mycket', miss: 'Tvärtom: en tonåring behöver mer mat än ett litet barn, men proportionerna är desamma.' }, { t: 'För att mängden inte spelar någon roll', miss: 'Mängden spelar roll, men den beror på personen – därför visar modellen bara proportioner.' }, { t: 'För att man ska räkna kalorier i stället', miss: 'Modellen är gjord för att man inte ska behöva räkna. Lyssna på hungern och mättnaden.' }],
    h: ['Jämför en tonåring som tränar med ett litet barn.', 'Livsmedelsverket: mängden avgörs av hunger och energibehov.', 'Proportionerna är desamma för alla.'], why: 'Tallriksmodellen visar bara proportioner. Hur mycket du behöver beror på dig – hur hungrig du är och hur mycket du rör dig.' },
];
function gLunch(lv) {
  const veg = lv >= 4, d = veg ? 'trana' : 'aktiv';
  const tip = veg ? 'Elsa äter vegetariskt (inget kött och ingen fisk, men ägg går bra) och har en träningsdag. Lägg upp hennes lunch: alla tre delarna, minst två sorters grönsaker och ingen sällanmat.'
    : lv >= 3 ? 'Lägg upp en vardagslunch på tallriken: alla tre delarna ska finnas med, och minst två sorters grönsaker.' : 'Lägg upp en lunch på tallriken där alla tre delarna finns med.';
  return { kind: 'live', btn: 'Kolla tallriken', tip, prompt: `🍽️ <b>Bygg en lunch.</b> ${veg ? 'Tallriken är inställd på <b>Tränar mycket</b>.' : ''}`,
    setup: (m) => m.live(d),
    check: ({ plate }) => {
      const miss = PART_KEYS.filter((p) => !plate.some((k) => FOODS[k].part === p));
      if (miss.length) return `Saknas: ${miss.map((p) => PARTS[p].n).join(', ').replace(/, ([^,]*)$/, ' och $1')}.`;
      if (lv >= 3 && plate.filter((k) => FOODS[k].part === 'gron').length < 2) return 'Lägg minst två sorters grönsaker i grönsaksdelen.';
      if (veg) { const bad = plate.filter((k) => FOODS[k].part === 'prot' && !VEG_PROTEIN.includes(k)); if (bad.length) return `${cap(bad.map((k) => FOODS[k].n).join(' och '))} – Elsa äter inte kött eller fisk. Välj bönor och linser eller ägg.`; }
      return true;
    },
    reveal: (ans, m) => m.solve(veg ? ['broccoli', 'morot', 'pasta', 'bonor'] : ['broccoli', 'morot', 'potatis', 'fisk']),
    hints: ['Tre delar: grönsaker, potatis-pasta-ris-bröd-gryn och protein.', veg ? 'Vegetariskt protein: bönor, linser och ägg.' : 'Potatis räknas inte som grönsak här.', 'Till exempel broccoli, morötter, potatis och fisk.'],
    solution: veg ? 'Till exempel broccoli, morötter, pasta och bönor.' : 'Till exempel broccoli, morötter, potatis och fisk.',
    why: veg ? 'Bönor, linser och ägg kan ersätta kött och fisk i proteindelen. En träningsdag kan kolhydratdelen vara större.' : 'En hel måltid har alla tre delarna. Komplettera gärna med bröd, frukt och vatten eller lättmjölk.' };
}

// =========================================================================================
// Station 2: Sex näringsämnen
// =========================================================================================
const JOBQ = {
  kolh: ['Vilket näringsämne är kroppens viktigaste energikälla – och bryts ned till glukos som hjärnan använder?', 'Stärkelse, socker och fibrer hör till vilket näringsämne?'],
  prot: ['Vilket näringsämne kallas kroppens byggstenar – det bygger celler, muskler och hud?', 'Enzymer, hormoner och delar av immunförsvaret är byggda av vilket näringsämne?'],
  fett: ['Vilket näringsämne ger mest energi per gram?', 'Vilket näringsämne behövs för att kroppen ska kunna ta upp vitamin A, D, E och K?'],
  vit: ['D-vitamin, C-vitamin, folat och B12 hör till vilket näringsämne?', 'Vilket näringsämne behövs i mycket små mängder, ger ingen energi och styr bland annat blodbildningen och nerverna?'],
  min: ['Kalcium, järn och jod hör till vilket näringsämne?', 'Vilket näringsämne bygger skelett och tänder och finns i blodet som järn?'],
  vatten: ['Vilket näringsämne är ungefär 60 procent av en vuxens kropp?', 'Vilket näringsämne transporterar ämnen i blodet och reglerar kroppens temperatur?'],
};
function gJob(lv) {
  const k = pick(N6_KEYS), q = pick(JOBQ[k]);
  const others = shuffle(N6_KEYS.filter((x) => x !== k)).slice(0, 3);
  return { kind: 'choice', data: { n: k }, options: [N6[k].n, ...others.map((o) => ({ t: N6[o].n, miss: N6[o].miss }))],
    prompt: q, hints: ['Tre av näringsämnena ger energi: kolhydrater, protein och fett.', `Tänk på rollen: ${N6[k].role}.`, `${N6[k].job.split('.')[0]}.`],
    solution: `${N6[k].n}.`, why: N6[k].job };
}
function gRich(lv) {
  const k = pick(Object.keys(SRC6)), r = pick(SRC6[k].good), w = shuffle(SRC6[k].poor).slice(0, 3);
  return { kind: 'choice', data: { n: k, r, w: [...w] }, options: [`${FOOD6[r].e} ${cap(FOOD6[r].n)}`, ...w.map((f) => ({ t: `${FOOD6[f].e} ${cap(FOOD6[f].n)}`, miss: `${cap(FOOD6[f].n)} ger lite ${N6[k].n.toLowerCase()}. ${FOOD6_WHY[f]}` }))],
    prompt: `Vilket livsmedel är en bra källa till <b>${N6[k].n.toLowerCase()}</b>?`,
    hints: ['Fundera på vad maten är gjord av – ett frö, en växt, ett djur, mjölk?', k === 'kolh' ? 'Kolhydrater finns mest i potatis och spannmål.' : k === 'prot' ? 'Protein finns mycket i fisk, ägg, mjölkprodukter och baljväxter.' : k === 'fett' ? 'Det som är fett känns fett – och stelnar eller är oljigt.' : 'Det som är saftigt och krispigt innehåller mycket vatten.', FOOD6_WHY[r]],
    solution: `${cap(FOOD6[r].n)}.`, why: `${FOOD6_WHY[r]} ${N6[k].n}: ${N6[k].job.split('.')[0]}.` };
}
function gEnergy(lv) {
  const items = N6_KEYS.map((k) => N6[k].n), right = N6_KEYS.map((k, i) => (N6[k].energy ? i : -1)).filter((i) => i >= 0);
  return { kind: 'chips', items, right, data: { right: [...right] },
    prompt: 'Markera <b>alla</b> näringsämnen som ger kroppen energi.',
    check(sel) {
      const extra = sel.filter((i) => !right.includes(i)), lack = right.filter((i) => !sel.includes(i));
      if (extra.length) return N6[N6_KEYS[extra[0]]].miss;
      if (lack.length) return `Det fattas ${lack.length === 1 ? 'ett' : lack.length}: ${lack.length === 1 ? `${items[lack[0]].toLowerCase()} ger också energi.` : 'flera av dem ger energi.'}`;
      return true;
    },
    hints: ['Tre av de sex ger energi.', 'Vitaminer, mineralämnen och vatten ger ingen energi.', 'Det är de som finns i störst mängd i maten.'],
    solution: 'Kolhydrater, protein och fett.', why: 'Kolhydrater, protein och fett ger energi – fett mest per gram. Vitaminer, mineralämnen och vatten ger ingen energi men behövs för att kroppen ska fungera.' };
}
const SEX_MC = [
  { lv: 2, q: 'Vilket livsmedel innehåller nästan bara fett?',
    o: ['🧈 Smör', { t: '🥛 Mjölk', miss: 'Mjölk är mest vatten och ger protein, kalcium och vitaminer.' }, { t: '🥔 Potatis', miss: 'Potatis är mest vatten och stärkelse – nästan inget fett.' }, { t: '🥒 Gurka', miss: 'Gurka är nästan bara vatten.' }],
    h: ['Det används för att steka och baka.', 'Det görs av grädde.', 'Det stelnar i kylen.'], why: 'Smör är nästan bara fett, och mest mättat fett. Livsmedelsverket rekommenderar hellre olja och flytande matfett.' },
  { lv: 2, q: 'Vilket livsmedel ger både mycket protein och mycket fibrer?',
    o: ['🫘 Bönor och linser', { t: '🍗 Kyckling', miss: 'Kyckling ger mycket protein men inga fibrer – fibrer finns bara i växter.' }, { t: '🍚 Vitt ris', miss: 'Vitt ris är mest stärkelse och ger lite fibrer.' }, { t: '🧈 Smör', miss: 'Smör är nästan bara fett.' }],
    h: ['Fibrer finns bara i mat från växter.', 'Det kan ersätta kött på tallriken.', 'Det är baljväxter.'], why: 'Baljväxter ger både protein, fibrer, järn och folat – därför hör de till proteindelen på tallriken.' },
  { lv: 3, q: 'Efter en lång fotbollsmatch i värmen har du svettats mycket. Vad behöver kroppen först?',
    o: ['💧 Vatten', { t: '🍬 Socker', miss: 'Kroppen behöver energi också, men först ska vätskan du svettats ut ersättas.' }, { t: '🧂 Extra salt', miss: 'Livsmedelsverket: det räcker med vatten efter träning – kroppen behöver inget extra salt.' }, { t: '🥚 Protein', miss: 'Protein behövs för musklerna, men det mest akuta efter mycket svett är vätskan.' }],
    h: ['Svett är mest vatten.', 'Vatten reglerar kroppens temperatur.', 'Livsmedelsverket: vätskeersättning med salt behövs inte.'], why: 'Vatten. När du svettas förlorar du vätska, och vatten behövs för temperaturen och transporten i blodet. Det räcker att dricka vatten – extra salt behövs inte.' },
  { lv: 3, q: 'Vilket påstående om fett stämmer?',
    o: ['Fett ger ungefär dubbelt så mycket energi per gram som kolhydrater och protein', { t: 'Allt fett är onyttigt', miss: 'Kroppen behöver fett – omega-3 och omega-6 måste komma från maten. Det är det mättade fettet man ska äta mindre av.' }, { t: 'Fett ger ingen energi', miss: 'Fett ger mest energi av alla näringsämnen per gram.' }, { t: 'Vitaminer kan inte lösas i fett', miss: 'Vitamin A, D, E och K är fettlösliga – därför behövs fett för att ta upp dem.' }],
    h: ['Tänk på energin per gram.', 'Vitamin A, D, E och K är fettlösliga.', 'Omega-3 och omega-6 kan kroppen inte bilda själv.'], why: 'Fett ger mest energi per gram (cirka 37 kJ mot cirka 17 kJ för kolhydrater och protein). Det behövs för fettlösliga vitaminer och för omega-3 och omega-6.' },
  { lv: 3, q: 'Varför behöver kroppen vitaminer och mineralämnen fast de inte ger någon energi?',
    o: ['De behövs i små mängder för att bygga och styra kroppen – blod, skelett, nerver och ämnesomsättning', { t: 'De ger energi i stället för kolhydrater', miss: 'Vitaminer och mineralämnen ger ingen energi alls.' }, { t: 'Det gör den inte – de behövs bara för idrottare', miss: 'Alla behöver dem, varje dag – till exempel järn till blodet och kalcium till skelettet.' }, { t: 'De gör maten godare', miss: 'Smaken är inte skälet. Utan dem fungerar inte kroppen.' }],
    h: ['Järn finns i blodet, kalcium i skelettet.', 'Jod behövs för ämnesomsättningen.', 'Små mängder – men nödvändiga.'], why: 'Vitaminer och mineralämnen behövs i små mängder: kalcium bygger skelettet, järn finns i blodet, jod styr ämnesomsättningen och B12 behövs för nerverna.' },
  { lv: 3, q: 'Vilket påstående om protein stämmer?',
    o: ['Nästan all mat innehåller protein, och de flesta får i sig det de behöver', { t: 'Protein finns bara i kött', miss: 'Protein finns i fisk, ägg, mjölk, bönor, linser, nötter och spannmål också.' }, { t: 'Protein ger ingen energi', miss: 'Protein ger energi, ungefär lika mycket per gram som kolhydrater.' }, { t: 'Ju mer protein, desto bättre', miss: 'Livsmedelsverket: så gott som alla får redan i sig det protein de behöver.' }],
    h: ['Livsmedelsverket: ”Många är oroliga över att inte få i sig tillräckligt mycket protein.”', 'Bönor, mjölk och bröd innehåller också protein.', 'Det finns i större eller mindre mängd i nästan all mat.'], why: 'Protein finns i större eller mindre mängd i nästan all mat, så de flesta får i sig tillräckligt. Det är kroppens byggstenar och ger också energi.' },
];

// =========================================================================================
// Station 3: Kolhydrater och blodsocker
// =========================================================================================
function gCarbKind(lv) {
  const f = pick(CARB_FOODS);
  const opts = [cap(CARB_KIND[f.kind]), ...['socker', 'starkelse', 'fibrer'].filter((k) => k !== f.kind).map((k) => ({ t: cap(CARB_KIND[k]),
    miss: k === 'fibrer' ? 'Fibrer finns i växter, men det är sällan det som det finns mest av – och i den här maten finns det lite.' : k === 'socker' ? `${cap(f.n)} smakar inte sött – det är stärkelse, långa kedjor av glukos som bryts ned i kroppen.` : `${cap(f.n)} är sött – det är socker, inte stärkelse.` }))];
  return { kind: 'choice', options: opts, data: { kind: f.kind },
    prompt: `${f.e} Vilken sorts kolhydrat finns det mest av i <b>${f.n}</b>?`,
    hints: ['Tre sorter: socker, stärkelse och fibrer.', 'Socker smakar sött. Stärkelse finns i potatis och spannmål.', `${cap(f.n)} ${f.kind === 'socker' ? 'smakar sött' : 'kommer från potatis eller spannmål'}.`],
    solution: `${cap(CARB_KIND[f.kind])}.`,
    why: f.kind === 'socker' ? `${cap(f.n)} innehåller mycket socker. Det tas upp snabbt och ger lite annan näring.` : `${cap(f.n)} är mest stärkelse. Stärkelse bryts ned till glukos – långsammare om kornet är helt (fullkorn).` };
}
const FIBRE_SETS = [
  ['🍞 Knäckebröd av fullkorn', ['🥖 Vitt bröd', 'Vitt mjöl är siktat – det mesta av fibrerna är borta.'], ['🧃 Juice', 'Juice har nästan inga fibrer kvar.'], ['🍬 Godis', 'Godis är mest socker.']],
  ['🫘 Bönor', ['🍚 Vitt ris', 'Vitt ris är mest stärkelse.'], ['🥤 Läsk', 'Läsk är socker och vatten.'], ['🧈 Smör', 'Smör är fett.']],
  ['🍊 En hel apelsin', ['🧃 Ett glas apelsinjuice', 'I juicen är det mesta av fibrerna borta.'], ['🍬 En sockerbit', 'Socker utan fibrer.'], ['🧈 Smör', 'Smör är fett.']],
  ['🥣 Havregrynsgröt', ['🥞 Pannkakor av vitt mjöl', 'Vitt mjöl har lite fibrer.'], ['🥤 Läsk', 'Läsk är socker och vatten.'], ['🍗 Kyckling', 'Fibrer finns bara i växter – inte i kött.']],
];
function gFibre(lv) {
  const s = pick(FIBRE_SETS);
  return { kind: 'choice', options: [s[0], ...s.slice(1).map(([t, miss]) => ({ t, miss }))],
    prompt: 'Vilket av livsmedlen ger <b>mest fibrer</b>?',
    hints: ['Fibrer finns bara i mat från växter.', 'Fibrer sitter i skal och kli – det som siktas eller pressas bort försvinner.', 'Fullkorn, baljväxter, hela frukter och grönsaker.'],
    solution: s[0].slice(3) + '.', why: 'Fibrer är kolhydrater från växter som inte bryts ned i tunntarmen. De mättar bra, håller magen i gång och gör att blodsockret stiger långsammare.' };
}
function gCurve(lv) {
  const fast = pick(['vitt', 'juice']), slow = pick(['grot', 'full']), swap = Math.random() < 0.5;
  const [a, b] = swap ? [slow, fast] : [fast, slow];
  const ask = Math.random() < 0.5 ? fast : slow, label = ask === a ? 'A' : 'B', other = label === 'A' ? 'B' : 'A';
  return { kind: 'choice', keep: 'abc', data: { a, b, ask, label }, model: (m) => m.pair(a, b),
    options: [`Kurva ${label}`, { t: `Kurva ${other}`, miss: ask === fast ? `Kurva ${other} stiger långsamt och lågt. ${cap(BREAKFAST[ask].n)} ger snabba kolhydrater – en hög, kort topp.` : `Kurva ${other} stiger snabbt och högt. ${cap(BREAKFAST[ask].n)} ger fibrer och protein – en lägre, längre kurva.` }],
    prompt: `Titta på kurvorna. Vilken av dem visar <b>${BREAKFAST[ask].n}</b> ${BREAKFAST[ask].e}?`,
    hints: ['Snabba kolhydrater: socker och vitt mjöl.', 'Fibrer, protein och fett gör att maten lämnar magen långsammare.', `${cap(BREAKFAST[ask].n)} ger ${ask === fast ? 'en hög, kort topp' : 'en låg, lång kurva'}.`],
    solution: `Kurva ${label}.`, why: BREAKFAST[ask].note };
}
const BLOD_MC = [
  { lv: 1, q: 'Vad händer med stärkelsen i potatis och pasta när du har ätit?',
    o: ['Den bryts ned till glukos, som går ut i blodet', { t: 'Den passerar genom kroppen utan att brytas ned', miss: 'Det gör fibrerna – inte stärkelsen.' }, { t: 'Den blir till protein', miss: 'Kroppen gör inte protein av stärkelse. Stärkelse blir glukos.' }, { t: 'Den lagras som den är i musklerna', miss: 'Först bryts den ned till glukos. Det som sparas i musklerna är glykogen.' }],
    h: ['Stärkelse är långa kedjor av en sockerart.', 'Sockerarten heter glukos – druvsocker.', 'Blodsocker = glukos i blodet.'], why: 'Stärkelse är långa kedjor av glukos. I tarmen bryts den ned till glukos, som tas upp i blodet och används som energi.' },
  { lv: 2, q: 'Var lagrar kroppen glukos som inte används direkt?',
    o: ['Som glykogen i levern och musklerna', { t: 'I magsäcken', miss: 'Magsäcken lagrar ingen glukos – den blandar och bryter ned maten.' }, { t: 'I skelettet', miss: 'Skelettet lagrar kalcium, inte glukos.' }, { t: 'Den lagras inte alls', miss: 'Jo – som glykogen, ett energiförråd.' }],
    h: ['Ett förråd som kroppen använder mellan måltiderna.', 'Det heter glykogen.', 'Det finns i ett stort organ under revbenen – och i musklerna.'], why: 'Glukos lagras som glykogen i levern och musklerna – ett energiförråd mellan måltiderna.' },
  { lv: 2, q: 'Varför stiger blodsockret långsammare efter havregrynsgröt än efter vitt bröd med sylt och juice?',
    o: ['Hela havregryn har fibrer och bryts ned långsamt', { t: 'Gröt innehåller inga kolhydrater', miss: 'Havregryn är till största delen kolhydrater – stärkelse. Skillnaden är hur snabbt de tas upp.' }, { t: 'Mjölken tar bort sockret', miss: 'Mjölken tar inte bort något – men proteinet i den gör att maten lämnar magen långsammare.' }, { t: 'Gröt är varm', miss: 'Temperaturen avgör inte. Det är fibrerna och de hela kornen.' }],
    h: ['Jämför hela korn med vitt mjöl.', 'Fibrer gör att blodsockret stiger långsamt.', 'Juice och sylt ger socker som tas upp snabbt.'], why: 'Fibrerna och de hela kornen gör att stärkelsen bryts ned långsamt. Juice, sylt och vitt mjöl tas upp snabbt.' },
  { lv: 3, q: 'Varför mättar en hel apelsin längre än ett glas apelsinjuice?',
    o: ['Fibrerna finns kvar i den hela frukten', { t: 'Juicen innehåller mer vitaminer', miss: 'Vitaminerna är inte skälet – det är fibrerna, som mest är borta ur juicen.' }, { t: 'Apelsinen innehåller inget socker', miss: 'Apelsinen innehåller socker också – men fibrerna gör att det tas upp långsammare.' }, { t: 'Det gör den inte', miss: 'Jo: Livsmedelsverket skriver att söta drycker inte mättar.' }],
    h: ['Vad försvinner när man pressar en frukt?', 'Fibrer mättar.', 'Söta drycker mättar inte.'], why: 'I den hela frukten finns fibrerna kvar. De mättar och gör att sockret tas upp långsammare. Söta drycker mättar inte, fast de ger mycket socker.' },
  { lv: 3, q: 'Ella äter vitt bröd med sylt och dricker juice kl. 7. Vad är troligast kl. 9.30?',
    o: ['Blodsockret har sjunkit igen och hon kan börja bli hungrig', { t: 'Blodsockret är som högst', miss: 'Toppen kommer snabbt efter snabba kolhydrater – redan efter en halvtimme. Titta på kurvan.' }, { t: 'Hon är mätt ända till middagen', miss: 'En frukost med snabba kolhydrater mättar en kortare stund.' }, { t: 'Blodsockret har inte börjat stiga än', miss: 'Snabba kolhydrater tas upp på några minuter.' }], model: (m) => m.one('vitt'),
    h: ['Tänk på hur kurvan för snabba kolhydrater ser ut.', 'Snabba kolhydrater: snabbt upp, snabbt ned.', 'Kl. 9.30 är det två och en halv timme sedan frukosten.'], why: 'Med snabba kolhydrater stiger blodsockret fort och sjunker fort. Frukosten mättar en kortare stund, och hungern kommer tidigt.' },
  { lv: 4, q: 'Vilken ändring gör en frukost med vitt bröd, sylt och juice långsammare för blodsockret?',
    o: ['Byt till fullkornsbröd med ägg och ät en hel frukt i stället för juice', { t: 'Drick två glas juice', miss: 'Mer juice ger mer socker utan fibrer – kurvan blir högre.' }, { t: 'Ta mer sylt på brödet', miss: 'Sylt är socker – det gör kurvan högre och snabbare.' }, { t: 'Ät frukosten fortare', miss: 'Det ändrar inte vad maten innehåller.' }],
    h: ['Vad gör kurvan lägre och längre?', 'Fibrer, protein och fett.', 'Byt det snabba mot fullkorn – och juice mot hel frukt.'], why: 'Fullkorn och hel frukt ger fibrer, ägg ger protein och fett. Då lämnar maten magen långsammare och kurvan blir lägre och jämnare.' },
  { lv: 4, q: 'Vad betyder ett högt GI (glykemiskt index)?',
    o: ['Att blodsockret stiger snabbt efter maten', { t: 'Att maten innehåller mycket fett', miss: 'GI handlar om kolhydrater och blodsocker – inte fett.' }, { t: 'Att maten innehåller många vitaminer', miss: 'GI säger inget om vitaminer.' }, { t: 'Att blodsockret stiger långsamt', miss: 'Det är lågt GI. Högt GI = snabbt.' }],
    h: ['GI jämför hur snabbt kolhydrater tas upp.', 'Läsk, godis och vitt bröd har högt GI.', 'Fullkorn och baljväxter har lågt GI.'], why: 'Högt GI betyder att blodsockret stiger snabbt, som efter läsk, godis och vitt bröd. Fullkorn, baljväxter och pasta har lågt GI.' },
];

// =========================================================================================
// Station 4: Måltidsordning
// =========================================================================================
const NAMES = ['Tove', 'Elias', 'Alva', 'Hugo', 'Nora', 'Adam', 'Leah', 'Isak'];
function gGap(lv) {
  for (;;) {
    const set = { frukost: ri(13, 16) / 2, lunch: ri(22, 25) / 2, middag: ri(35, 39) / 2 };
    if (lv >= 2) set.mellan = ri(29, 32) / 2;
    const list = Object.entries(set).map(([key, t]) => ({ key, t })).sort((x, y) => x.t - y.t), gaps = gapsOf(list), max = Math.max(...gaps.map((g) => g.h));
    if (gaps.filter((g) => g.h === max).length > 1 || gaps.some((g) => g.h < 1.5)) continue;
    const g = gaps.find((x) => x.h === max), label = (x) => `Mellan ${MEALS[x.from].n.toLowerCase()} och ${MEALS[x.to].n.toLowerCase()}`;
    const opts = [`${label(g)} – ${dur(g.h)}`, ...gaps.filter((x) => x !== g).map((x) => ({ t: `${label(x)} – ${dur(x.h)}`, miss: `Det uppehållet är ${dur(x.h)}. Räkna alla uppehåll och jämför.` }))];
    const name = pick(NAMES);
    return { kind: 'choice', options: opts, data: { set: { ...set } }, model: (m) => m.show(set, `<p>${name}s dag: ${list.map((m2) => `${MEALS[m2.key].e} ${MEALS[m2.key].n} ${clock(m2.t)}`).join(' · ')}</p>`),
      prompt: `${name} äter ${list.map((m2) => `${MEALS[m2.key].n.toLowerCase()} kl. ${clock(m2.t)}`).join(', ')}. Var är det <b>längsta uppehållet</b> mellan två måltider?`,
      hints: ['Räkna tiden från en måltid till nästa.', 'Räkna först hela timmar, sedan halvtimmar.', `${label(gaps[0])}: ${clock(list.find((x) => x.key === gaps[0].from).t)} → ${clock(list.find((x) => x.key === gaps[0].to).t)} = ${dur(gaps[0].h)}.`],
      solution: `${label(g)}: ${dur(g.h)}.`,
      why: `Uppehållen: ${gaps.map((x) => `${label(x).toLowerCase()} ${dur(x.h)}`).join(', ')}. ${max > 5 ? 'Ett så långt uppehåll gör det svårt att orka – ett mellanmål hjälper.' : 'Med regelbundna måltider blir uppehållen lagom långa.'}` };
  }
}
function gSkip(lv) {
  const din = ri(35, 39) / 2, lunch = ri(22, 24) / 2, h = 24 - din + lunch, name = pick(NAMES);
  const cand = [h - 12, h + 1, 24 - h, lunch - 7, h - 1].filter((x) => x > 0 && Math.abs(x - h) > 0.4);
  const wrongs = [...new Set(cand.map((x) => Math.round(x * 2) / 2))].filter((x) => x !== h).slice(0, 3);
  return { kind: 'choice', data: { din, lunch, h }, options: [dur(h), ...wrongs.map((x) => ({ t: dur(x), miss: x < 12 ? 'Glöm inte natten: räkna från middagen i går kväll.' : 'Räkna igen: till midnatt, och sedan från midnatt till lunch.' }))],
    prompt: `${name} åt middag kl. ${clock(din)} i går, hoppar över frukosten och äter lunch kl. ${clock(lunch)}. Hur länge går ${name} <b>utan mat</b>?`,
    hints: ['Räkna i två steg: först till midnatt.', `Från ${clock(din)} till 24.00 är ${dur(24 - din)}.`, `Sedan från 00.00 till ${clock(lunch)}: ${dur(lunch)}.`],
    solution: `${dur(24 - din)} + ${dur(lunch)} = ${dur(h)}.`,
    why: `${dur(24 - din)} till midnatt och ${dur(lunch)} till lunch – ${dur(h)} utan ny energi. Kroppen håller blodsockret uppe med sitt förråd, men många blir hungriga, trötta och får svårt att koncentrera sig på förmiddagen.` };
}
function gSnackTime(lv) {
  for (;;) {
    const L = ri(21, 24) / 2, T = ri(31, 34) / 2, D = ri(37, 39) / 2;
    if (T - L < 3.5 || D - (T + 1.5) < 0.5) continue;
    const right = T - 1.5, name = pick(NAMES);
    const opts = [`Kl. ${clock(right)}`, { t: `Kl. ${clock(L + 0.5)}`, miss: 'Så nära lunchen är du fortfarande mätt – och sedan blir det ett långt uppehåll före träningen.' },
      { t: `Kl. ${clock(T + 0.5)}`, miss: 'Då är träningen redan i gång – energin behövs före.' }, { t: `Kl. ${clock(D + 2)}`, miss: 'Efter middagen är för sent – träningen är redan över.' }];
    return { kind: 'choice', data: { L, T, D, right }, options: opts,
      model: (m) => m.show({ frukost: 7, lunch: L, middag: D }, `<p>Lunch ${clock(L)} · träning ${clock(T)}–${clock(T + 1.5)} · middag ${clock(D)}</p>`),
      prompt: `${name} äter lunch kl. ${clock(L)}, tränar kl. ${clock(T)}–${clock(T + 1.5)} och äter middag kl. ${clock(D)}. <b>När passar ett mellanmål bäst?</b>`,
      hints: ['Mellanmålet ska ge energi till träningen.', 'Inte direkt efter lunch – och inte under träningen.', 'En dryg timme före träningen brukar passa.'],
      solution: `Kl. ${clock(right)}, en och en halv timme före träningen.`,
      why: `Kl. ${clock(right)} delar det långa uppehållet mellan lunch och middag och ger energi före träningen. Till exempel en fullkornsmacka med pålägg och en frukt.` };
  }
}
const DAG_MC = [
  { lv: 1, q: 'Hur ser en bra måltidsordning ut enligt Livsmedelsverket?',
    o: ['Frukost, lunch och middag – och något bra mellanmål däremellan', { t: 'Två stora måltider räcker', miss: 'Med bara två måltider blir uppehållen långa och hungern stor.' }, { t: 'Lite mat hela tiden, utan fasta tider', miss: 'Livsmedelsverket: den som äter regelbundet har lättare att låta bli att småäta.' }, { t: 'Lunch och middag – frukosten behövs inte', miss: 'Utan frukost går man från middagen till lunch utan ny energi – ofta 16–18 timmar.' }],
    h: ['Livsmedelsverket: ”Hela kroppen fungerar bättre om man äter regelbundet.”', 'Tre huvudmåltider …', '… och något bra mellanmål.'], why: 'Frukost, lunch, middag och något bra mellanmål däremellan. Då är det lättare att låta bli att småäta och att äta lagom mycket vid måltiderna.' },
  { lv: 2, q: 'Vilket mellanmål följer råden bäst en vanlig skoldag?',
    o: ['En fullkornsmacka med pålägg och en frukt', { t: 'En bulle och saft', miss: 'Bullar och saft är sällanmat: mycket socker, lite näring.' }, { t: 'Chips och läsk', miss: 'Chips och läsk ger mycket fett, salt och socker men lite näring.' }, { t: 'Ingenting – hoppa över', miss: 'Ett mellanmål delar ett långt uppehåll och gör att man orkar.' }],
    h: ['Livsmedelsverket: ”En smörgås med magert pålägg är ett bra mellanmål.”', 'Frukt, yoghurt eller fil passar också.', 'Undvik sällanmat till vardags.'], why: 'En fullkornsmacka med pålägg och en frukt – eller naturell yoghurt med bär. Spara bullar och saft till speciella tillfällen.' },
  { lv: 2, q: 'Vad händer ofta om man hoppar över frukosten?',
    o: ['Man blir hungrig och trött, får svårare att koncentrera sig – och lättare att småäta', { t: 'Ingenting – kroppen märker inget', miss: 'Kroppen har inte fått ny energi sedan kvällen före. Många märker det på förmiddagen.' }, { t: 'Man får mer energi', miss: 'Energin kommer från maten – utan frukost får du ingen ny.' }, { t: 'Blodsockret stiger kraftigt', miss: 'Utan mat stiger det inte – kroppen håller det jämnt med sitt förråd i levern.' }],
    h: ['Hur länge har kroppen varit utan mat?', 'Energin kommer från maten.', 'Tänk på en mattelektion kl. 10 utan frukost.'], why: 'Utan frukost går man från middagen till lunch utan ny energi. Många blir hungriga och trötta, har svårare att koncentrera sig och småäter mer.' },
  { lv: 3, q: 'Varför blir det lättare att äta lagom mycket vid måltiderna om man äter regelbundet?',
    o: ['Man blir inte så hungrig att man äter väldigt mycket på en gång', { t: 'För att magen krymper', miss: 'Det är inte skälet. Det handlar om hur hungrig man är när man börjar äta.' }, { t: 'För att man räknar kalorier', miss: 'Regelbundna måltider gör att man inte behöver räkna – hungern blir lagom.' }, { t: 'Det blir inte lättare', miss: 'Jo – Livsmedelsverket skriver just det.' }],
    h: ['Tänk på hur det känns att komma hem efter sju timmar utan mat.', 'Stor hunger → stora portioner och småätande.', 'Regelbundet = lagom hungrig.'], why: 'När uppehållen är lagom långa är man lagom hungrig. Då är det lättare att låta bli att småäta och att äta lagom mycket vid måltiderna.' },
];
function gPlanDay(lv) {
  const lim = lv >= 4 ? 3.5 : 4, fr = lv >= 4 ? 8 : 7.5;
  return { kind: 'live', btn: 'Kolla dagen',
    prompt: `🕖 <b>Planera en dag.</b> Lunchen i skolan ligger fast kl. 11.30.`,
    tip: `Ha med frukost, lunch, mellanmål och middag, och se till att <b>inget uppehåll</b> mellan två måltider är längre än ${durWords(lim)}. Tryck på måltiderna för att ta med dem och dra dem längs dagen.${lv >= 4 ? ' Middagen får inte vara senare än kl. 19.' : ''}`,
    setup: (m) => m.live({ frukost: 6.5, lunch: 11.5, middag: 18.5 }, ['lunch']),
    check: (L) => {
      const need = ['frukost', 'lunch', 'mellan', 'middag'].filter((k) => !L.some((x) => x.key === k));
      if (need.length) return `Det fattas: ${need.map((k) => MEALS[k].n.toLowerCase()).join(', ')}.`;
      if (lv >= 4 && L.find((x) => x.key === 'middag').t > 19) return 'Middagen är senare än kl. 19.';
      const long = gapsOf(L).filter((g) => g.h > lim);
      if (long.length) return `Uppehållet mellan ${MEALS[long[0].from].n.toLowerCase()} och ${MEALS[long[0].to].n.toLowerCase()} är ${dur(long[0].h)} – längre än ${durWords(lim)}.`;
      return true;
    },
    reveal: (ans, m) => m.show({ frukost: fr, lunch: 11.5, mellan: 15, middag: 18.5 }, `<p>Ett förslag: frukost ${clock(fr)}, lunch 11.30, mellanmål 15.00, middag 18.30.</p>`),
    hints: ['Tryck på Mellanmål för att ta med det.', 'Frukosten kl. 6.30 ligger fem timmar före lunch – flytta den.', 'Mellanmålet passar mitt mellan lunch och middag.'],
    solution: `Till exempel frukost ${clock(fr)}, lunch 11.30, mellanmål 15.00 och middag 18.30.`,
    why: 'Med fyra måltider jämnt utspridda håller energin hela dagen, och ingen måltid behöver bli jättestor.' };
}

// =========================================================================================
// Station 5: Vitaminer, mineraler och vatten
// =========================================================================================
function gMicroJob(lv) {
  const k = pick(lv >= 2 ? [...MICRO_KEYS, 'vatten'] : MICRO_KEYS), others = shuffle([...MICRO_KEYS, 'vatten'].filter((x) => x !== k)).slice(0, 3);
  return { kind: 'choice', data: { k }, options: [MICRO[k].n, ...others.map((o) => ({ t: MICRO[o].n, miss: `${MICRO[o].n} behövs för ${MICRO[o].job}.` }))],
    prompt: `Vilket ämne <b>${MICRO[k].jobq}</b>?`,
    hints: [`Det är ${MICRO[k].kind === 'vitamin' ? 'ett vitamin' : MICRO[k].kind === 'mineral' ? 'ett mineralämne' : 'inget vitamin och inget mineralämne'}.`, `Det finns bland annat i: ${Object.values(FOODV).filter((f) => f.has.includes(k)).slice(0, 2).map((f) => f.n).join(' och ')}.`, MICRO[k].extra.split('.')[0] + '.'],
    solution: `${MICRO[k].n}.`, why: `${MICRO[k].n}: ${MICRO[k].job}. ${MICRO[k].extra}` };
}
const microName = (k) => (k === 'D' || k === 'C' ? MICRO[k].n : k === 'B12' ? 'vitamin B12' : MICRO[k].n.toLowerCase());
const FOODPR = { agg: 'Det', kott: 'Det', bar: 'De', brod: 'Det', salt: 'Det', rakor: 'De', bonor: 'De', kal: 'De', notter: 'De' };
function gMicroFood(lv) {
  const k = pick(MICRO_KEYS), good = Object.keys(FOODV).filter((f) => FOODV[f].has.includes(k));
  const r = pick(good), w = shuffle(POORV[k]).slice(0, 3);
  return { kind: 'choice', data: { k, r, w: [...w] }, options: [`${FOODV[r].e} ${cap(FOODV[r].n)}`, ...w.map((f) => ({ t: `${FOODV[f].e} ${cap(FOODV[f].n)}`, miss: `${cap(FOODV[f].n)} är ingen viktig källa till ${MICRO[k].short}. ${FOODPR[f] || 'Den'} ger ${FOODV[f].has.map((x) => MICRO[x].short).join(', ').replace(/, ([^,]*)$/, ' och $1')}.` }))],
    prompt: `Vilket livsmedel är en bra källa till <b>${microName(k)}</b>?`,
    hints: [`${MICRO[k].n} behövs för ${MICRO[k].job}.`, k === 'B12' ? 'B12 finns nästan bara i mat från djur.' : k === 'C' ? 'C-vitamin finns i frukt, bär och grönsaker.' : k === 'D' ? 'Fet fisk och berikade mejeriprodukter.' : k === 'jod' ? 'Mager fisk, skaldjur, ägg och mejeriprodukter – och ett vitt pulver på bordet.' : k === 'kalcium' ? 'Mjölk, fil, yoghurt och ost ger mest.' : k === 'jarn' ? 'Kött, ägg, fullkorn och baljväxter.' : 'Bladgrönsaker, kål, bönor, linser, frukt och bär.', MICRO[k].extra],
    solution: `${cap(FOODV[r].n)}.`, why: MICRO[k].extra };
}
function gPairs(lv) {
  const ks = shuffle(MICRO_KEYS).slice(0, lv >= 3 ? 4 : 3);
  return { kind: 'pairs', data: { ks: [...ks] }, left: ks.map((k) => MICRO[k].n), right: ks.map((k) => cap(MICRO[k].job)),
    prompt: 'Para ihop varje ämne med vad det behövs till i kroppen.',
    hints: ['Börja med det du är säkrast på.', 'Järn finns i blodet, kalcium i skelettet.', `${MICRO[ks[0]].n}: ${MICRO[ks[0]].job}.`],
    solution: ks.map((k) => `${MICRO[k].n} – ${MICRO[k].job}`).join('; ') + '.', why: ks.map((k) => `<b>${MICRO[k].n}:</b> ${MICRO[k].job}.`).join(' ') };
}
const VIT_MC = [
  { lv: 2, q: 'Varför rekommenderar Livsmedelsverket salt med jod?',
    o: ['Jod behövs för sköldkörtelns hormoner, som styr ämnesomsättningen', { t: 'Jod gör maten saltare', miss: 'Smaken är densamma. Jod tillsätts för hälsans skull.' }, { t: 'Jod gör att saltet håller längre', miss: 'Det är inte skälet – jod behövs för ämnesomsättningen.' }, { t: 'Jod ersätter D-vitamin', miss: 'Jod och D-vitamin gör olika saker.' }],
    h: ['Jod ingår i ett hormon.', 'Hormonet bildas i halsen, i sköldkörteln.', 'Det styr ämnesomsättningen.'], why: 'Jod ingår i sköldkörtelns hormoner, som styr ämnesomsättningen. Joderat salt, mager fisk, skaldjur, ägg och mejeriprodukter ger jod.' },
  { lv: 2, q: 'Varför kan många i Sverige behöva extra D-vitamin på vinterhalvåret?',
    o: ['Solen är för svag för att huden ska bilda D-vitamin', { t: 'För att man äter mer fisk på vintern', miss: 'Fisk ger D-vitamin – det skulle snarare hjälpa.' }, { t: 'För att man fryser', miss: 'Kylan är inte skälet – det är ljuset.' }, { t: 'D-vitamin behövs bara på vintern', miss: 'Det behövs hela året. Men på sommaren bildar huden det själv.' }],
    h: ['D-vitamin bildas i huden.', 'Det behövs sol för det.', 'På vintern är solen låg i Sverige.'], why: 'På sommaren bildas D-vitamin i huden av solen. På vintern räcker inte solen – då behövs fet fisk och berikad mjölk, fil, yoghurt och matfett, och för vissa tillskott.' },
  { lv: 3, q: 'Sara äter veganskt. Vilket vitamin behöver hon få från tillskott eller berikade produkter?',
    o: ['Vitamin B12', { t: 'C-vitamin', miss: 'C-vitamin finns i frukt, bär och grönsaker – det får hon lätt.' }, { t: 'Folat', miss: 'Folat finns i bladgrönsaker, bönor och linser – det får hon från växter.' }, { t: 'Inget – växter har allt', miss: 'B12 finns i princip bara i mat från djur.' }],
    h: ['Ett av vitaminerna finns nästan bara i mat från djur.', 'Det behövs för blodkroppar och nervsystemet.', 'Havre- och sojadryck berikas ofta med det.'], why: 'Vitamin B12 finns i princip bara i mat från djur. Den som äter veganskt behöver tillskott eller berikade produkter, till exempel berikad havre- eller sojadryck.' },
  { lv: 3, q: 'Du äter en linsgryta. Vad kan du äta till för att kroppen ska ta upp mer av järnet?',
    o: ['Paprika eller något annat med C-vitamin', { t: 'Ett glas mjölk', miss: 'Mjölk ger kalcium, och mycket kalcium kan tvärtom minska järnupptaget lite.' }, { t: 'En kopp te', miss: 'Te innehåller ämnen som minskar upptaget av järn.' }, { t: 'Ingenting påverkar järnupptaget', miss: 'Jo – C-vitamin ökar upptaget av järn från växter.' }],
    h: ['Järn från växter tas upp sämre än järn från kött.', 'Ett vitamin hjälper till.', 'Det finns i paprika och citrusfrukter.'], why: 'C-vitamin i samma måltid hjälper kroppen att ta upp järnet från växter. Te och kaffe minskar upptaget.' },
  { lv: 3, q: 'Var får vi vatten ifrån?',
    o: ['Både från det vi dricker och från maten', { t: 'Bara från det vi dricker', miss: 'Ungefär 20–30 procent av vattnet kommer från maten.' }, { t: 'Bara från maten', miss: 'Det mesta kommer från dryck – 70–80 procent.' }, { t: 'Kroppen gör allt vatten själv', miss: 'Nej – vatten måste komma utifrån, varje dag.' }],
    h: ['Gurka är nästan bara vatten.', 'Potatis och frukt innehåller också mycket vatten.', 'Ungefär en fjärdedel kommer från maten.'], why: 'De flesta dricker 1–2 liter om dagen och får dessutom ungefär 1–1,5 liter från maten. Ungefär 70–80 procent kommer från drycker.' },
  { lv: 4, q: 'Varför behöver tonåringar mer kalcium än vuxna?',
    o: ['Skelettet växer och byggs upp', { t: 'Tonåringar svettas mer', miss: 'Kalcium försvinner inte med svetten på det sättet – det är skelettets tillväxt.' }, { t: 'Tonåringar har mer blod', miss: 'Det är järn som finns i blodet. Kalcium bygger skelettet.' }, { t: 'Det behöver de inte', miss: 'Jo: rekommendationen är 1 150 mg om dagen för 11–17 år, och 950–1 000 mg för vuxna.' }],
    h: ['99 procent av kroppens kalcium finns i skelett och tänder.', 'Vad händer med skelettet under tonåren?', 'Mjölk, fil, yoghurt och ost ger mest kalcium.'], why: 'Skelettet växer och byggs upp under tonåren. Därför är rekommendationen högre för 11–17 år än för vuxna. 3,5–5 dl mjölk, fil eller yoghurt om dagen ger en stor del.' },
  { lv: 4, q: 'Varför är folat extra viktigt när man växer?',
    o: ['Folat behövs när kroppen bildar nya celler och röda blodkroppar', { t: 'Folat ger energi till tillväxten', miss: 'Vitaminer ger ingen energi.' }, { t: 'Folat gör skelettet hårt', miss: 'Det är kalcium och D-vitamin.' }, { t: 'Folat behövs bara för gravida', miss: 'Gravida behöver extra, men alla behöver folat – mer när kroppen växer.' }],
    h: ['När man växer bildas många nya celler.', 'Folat är ett B-vitamin.', 'Det finns i bladgrönsaker, bönor och linser.'], why: 'Folat behövs för att bilda nya celler och röda blodkroppar. När cellbildningen ökar – när man växer – ökar behovet.' },
];

// =========================================================================================
// Station 6: Hygien och matsvinn
// =========================================================================================
const ZONE_CASES = [
  [-18, 'En matlåda med kycklingsallad ligger i frysen'], [4, 'En matlåda med kycklingsallad står i kylskåpet'], [22, 'En matlåda med kycklingsallad står framme på köksbänken'],
  [35, 'En matlåda med kycklingsallad ligger i en varm bil en sommardag'], [12, 'En matlåda med kycklingsallad ligger i en ryggsäck en vårdag'],
  [65, 'En gryta hålls varm på en buffé'], [72, 'Det är mitten av en färdigstekt köttfärsbiff'],
];
const ZONE_ANS = { inte: 'De förökar sig inte', långsamt: 'De förökar sig långsamt', fortare: 'De förökar sig fortare än i ett kallt kylskåp', snabbt: 'De kan föröka sig snabbt', dör: 'De flesta dör' };
function gZone(lv) {
  const [T, where] = pick(ZONE_CASES), z = zone(T), right = ZONE_ANS[ZONES[z].grow];
  const wrongs = shuffle(['inte', 'långsamt', 'snabbt', 'dör'].filter((g) => ZONE_ANS[g] !== right)).slice(0, 3);
  return { kind: 'choice', data: { T }, options: [right, ...wrongs.map((g) => ({ t: ZONE_ANS[g], miss: `Vid ${T} °C är du ${ZONES[z].n === 'Farozonen' ? 'i farozonen' : `i zonen ”${ZONES[z].n.toLowerCase()}”`}. ${ZONES[z].t}` }))],
    model: lv <= 1 ? (m) => m.show(T, 2) : undefined,
    prompt: `🌡️ ${where}: <b>${T} °C</b>. Vad händer med bakterierna i maten?`,
    hints: ['Kylskåp 4 °C, frys −18 °C.', 'Farozonen är ungefär 8–60 °C.', 'Minst 60 °C: varm mat hålls varm. Minst 70 °C: de flesta bakterier dör.'],
    solution: `${right}.`, why: `${T} °C: ${ZONES[z].n.toLowerCase()}. ${ZONES[z].t}` };
}
function gCounter(lv) {
  const T = pick([18, 20, 22, 24, 25, 27, 30]), lim = outLimit(T);
  const opt = (h) => `${h} timmar`;
  return { kind: 'choice', data: { T, lim }, options: [opt(lim), ...[2, 3, 4, 8].filter((h) => h !== lim).map((h) => ({ t: opt(h), miss: h > lim ? `För länge vid ${T} °C. Ju varmare det är, desto kortare tid.` : `Det är strängare än rådet. Vid ${T} °C gäller ${lim} timmar.` }))],
    prompt: `Det är <b>${T} °C</b> i köket. Hur länge får kylvaror som mjölk, pålägg och matrester <b>som mest</b> stå framme?`,
    hints: ['Livsmedelsverket har tre gränser: högst 20 °C, högst 25 °C och 26–30 °C.', 'Ju varmare, desto kortare tid.', 'Högst 20 °C: fyra timmar. Högst 25 °C: tre timmar. 26–30 °C: två timmar.'],
    solution: `${lim} timmar.`, why: `Livsmedelsverket: högst 4 timmar om det är högst 20 °C, 3 timmar om det är högst 25 °C och 2 timmar om det är 26–30 °C. Vid ${T} °C: ${lim} timmar.` };
}
function gDate(lv) {
  const today = ri(10, 20), k = ri(1, 4), safety = Math.random() < 0.5;
  const prod = safety ? pick([['köttfärsen', '🥩', 'den'], ['den färska kycklingfilén', '🍗', 'den'], ['den färska laxen', '🐟', 'den']])
    : pick([['yoghurten', '🥛', 'den'], ['mjölken', '🥛', 'den'], ['äggen', '🥚', 'de'], ['ostbiten', '🧀', 'den']]);
  const mark = safety ? 'Sista förbrukningsdag' : 'Bäst före', pr = prod[2];
  const LOOK = `Titta, lukta och smaka – verkar ${pr} okej kan du äta ${pr === 'de' ? 'dem' : 'den'}`;
  const opts = safety
    ? [`Släng ${pr === 'de' ? 'dem' : 'den'} – sista förbrukningsdag gäller säkerheten`,
      { t: LOOK, miss: 'Det gäller bäst före-datum. Efter sista förbrukningsdag kan maten vara skadlig fast den luktar och ser okej ut.' },
      { t: 'Stek den extra länge, så går det bra', miss: 'Efter sista förbrukningsdag ska maten inte ätas, hur den än tillagas.' },
      { t: 'Frys in den, så blir den som ny', miss: 'Frysen stoppar bakterierna men gör inte gammal mat ny. Frys in i god tid före datumet.' }]
    : [LOOK,
      { t: `Släng ${pr === 'de' ? 'dem' : 'den'} – datumet har passerat`, miss: 'Bäst före handlar om kvalitet, inte säkerhet. Har maten förvarats rätt är den ofta fullt ätbar efter datumet – det minskar matsvinnet.' },
      { t: `Frys in ${pr === 'de' ? 'dem' : 'den'}, så blir ${pr} som ${pr === 'de' ? 'nya' : 'ny'}`, miss: 'Frysen gör inte maten ny. Kontrollera med sinnena i stället.' }];
  return { kind: 'choice', data: { safety }, options: opts,
    prompt: `${prod[1]} Det står <b>”${mark} ${today - k} december”</b> på ${prod[0]}. I dag är det den ${today} december, och ${pr} har stått i kylen. Vad gör du?`,
    hints: ['Det finns två sorters datum: bäst före och sista förbrukningsdag.', 'Det ena handlar om kvalitet, det andra om säkerhet.', safety ? 'Sista förbrukningsdag används för mat som snabbt kan bli farlig.' : 'Bäst före: maten behåller sina egenskaper minst till datumet.'],
    solution: `${typeof opts[0] === 'string' ? opts[0] : opts[0].t}.`, why: safety ? 'Sista förbrukningsdag sätts på mat som snabbt kan bli skadlig. Efter datumet ska den inte ätas – även om den luktar okej.' : 'Bäst före handlar om kvalitet. Har maten förvarats rätt är den ofta fullt ätbar efter datumet: titta, lukta och smaka. Det minskar matsvinnet.' };
}
const KOK_MC = [
  { lv: 1, q: 'Vilken temperatur är lagom i kylskåpet enligt Livsmedelsverket?',
    o: ['4 °C', { t: '8 °C', miss: 'Vid 8 °C håller maten bara ungefär hälften så länge som vid 4 °C.' }, { t: '12 °C', miss: 'Det är för varmt – bakterierna förökar sig snabbt.' }, { t: '−18 °C', miss: 'Det är frysens temperatur.' }],
    h: ['Kallare = maten håller längre.', 'Frysen har −18 °C.', 'Ett ensiffrigt tal under 5.'], why: '4 °C. Då håller maten ungefär dubbelt så länge som vid 8 °C, och risken att bli magsjuk minskar.' },
  { lv: 1, q: 'Du har skurit rå kyckling på skärbrädan. Nu ska du skära gurka till salladen. Vad gör du först?',
    o: ['Diskar och torkar skärbrädan och kniven noga – eller tar rena', { t: 'Torkar av brädan med disktrasan', miss: 'Disktrasan sprider bakterierna vidare. Diska och torka noga, eller ta en ren bräda.' }, { t: 'Sköljer gurkan extra noga', miss: 'Det är brädan och kniven som har bakterier från kycklingen – gurkan ska inte hettas upp.' }, { t: 'Inget – gurkan ska ändå ätas snart', miss: 'Bakterier från rå kyckling kan föras över till gurkan, som inte hettas upp.' }],
    h: ['Rå kyckling kan ha bakterier som gör en sjuk.', 'Gurkan ska inte stekas eller kokas.', 'Det kallas korskontaminering när bakterier flyttas från en sak till en annan.'], why: 'Diska och torka knivar och skärbrädor noga efter rått kött och fågel innan du skär mat som inte ska upphettas, som sallad och gurka.' },
  { lv: 2, q: 'Du har kokat tre liter soppa som ska bli matlådor. Hur kyler du den bäst?',
    o: ['Delar upp den i mindre lådor, eller kyler kastrullen i kallt vattenbad, och ställer in den när den svalnat', { t: 'Ställer in hela den varma kastrullen i kylen direkt', miss: 'Mer än en halv liter varm mat höjer temperaturen i hela kylen. Låt den svalna snabbt först.' }, { t: 'Låter kastrullen stå på spisen över natten', miss: 'Då står soppan många timmar i farozonen.' }, { t: 'Låter den stå med locket på tills den är kall', miss: 'Med locket på tar det lång tid – länge i farozonen.' }],
    h: ['Mer än en halv liter varm mat ska svalna snabbt först.', 'Små mängder svalnar fortare.', 'Kallt vatten runt kastrullen hjälper.'], why: 'Mat som inte ska ätas direkt ska svalna snabbt: dela upp den i mindre behållare, eller ställ kastrullen i kallt vattenbad. Sedan in i kylen eller frysen.' },
  { lv: 2, q: 'Köttfärsen i stekpannan har blivit brun. Är den genomstekt?',
    o: ['Inte säkert – den ska ha blivit 70 °C i mitten', { t: 'Ja – brun betyder färdig', miss: 'Köttfärs kan bli brun innan den är tillräckligt varm. Färgen räcker inte.' }, { t: 'Ja, om den har stekts i fem minuter', miss: 'Tiden säger inte allt – det beror på mängden och värmen. Mät temperaturen.' }, { t: 'Det spelar ingen roll för köttfärs', miss: 'Jo – köttfärs och kyckling ska alltid genomstekas.' }],
    h: ['Färgen räcker inte.', 'Säkrast är en termometer.', 'Gränsen är 70 grader.'], why: 'Köttfärs och kyckling ska alltid genomstekas: 70 °C i mitten. Genomstekt köttfärs har klar köttsaft utan rosa inslag.' },
  { lv: 2, q: 'Hur mycket ätbar mat slänger hushållen i Sverige i soptunnan per person och år, ungefär?',
    o: ['16 kilo', { t: '1 kilo', miss: 'Mycket mer – ungefär 16 kilo, och lika mycket till hälls ut i vasken.' }, { t: '160 kilo', miss: 'Så mycket är det inte per person – men för en familj på fyra blir det drygt 130 kilo om man räknar med det som hälls ut.' }, { t: 'Inget alls', miss: 'Tyvärr – det mesta matsvinnet uppstår i hushållen.' }],
    h: ['Det motsvarar drygt 35 luncher.', 'Dessutom hälls 18 kilo ut i vasken.', 'Mellan 10 och 20 kilo.'], why: 'Cirka 16 kilo ätbar mat per person och år i soptunnan, plus 18 kilo som hälls ut i vasken. Oftast frukt, grönsaker, bröd och matrester.' },
  { lv: 3, q: 'Vad är skillnaden mellan matsvinn och livsmedelsavfall?',
    o: ['Matsvinn är mat som hade kunnat ätas; avfallet räknar också med skal, ben och kaffesump', { t: 'Det är samma sak', miss: 'Livsmedelsavfall är mer: det innehåller också oätliga delar.' }, { t: 'Matsvinn är bara det som slängs i affären', miss: 'Matsvinn uppstår i hela kedjan – mest i hushållen.' }, { t: 'Livsmedelsavfall är bara förpackningar', miss: 'Förpackningar är inte livsmedelsavfall.' }],
    h: ['Kan man äta ett bananskal?', 'Det ena ordet betyder ”hade kunnat ätas”.', 'Ben och kaffesump är oätliga.'], why: 'Matsvinn är mat som hade kunnat ätas, till exempel rester. Livsmedelsavfall är både matsvinn och oätliga delar som skal, ben och kaffesump.' },
  { lv: 3, q: 'Vilket är det enklaste sättet att minska matsvinnet hemma?',
    o: ['Köpa och laga lagom mycket och ha en plan för resterna', { t: 'Slänga allt som passerat bäst före', miss: 'Det ökar svinnet. Bäst före-mat är ofta fullt ätbar – titta, lukta och smaka.' }, { t: 'Ha kylskåpet på 10 °C', miss: 'Då håller maten kortare tid. 4 °C är lagom.' }, { t: 'Köpa stora förpackningar för säkerhets skull', miss: 'Om det inte hinner ätas blir det mer svinn.' }],
    h: ['Livsmedelsverket: ”Planera bättre – slipp chansa.”', 'Det som inte köps kan inte slängas.', 'Rester kan bli matlådor eller frysas.'], why: 'Köp och laga lagom mycket, och ha en plan för det som blir över: matlåda, frys (märk med datum!) eller en ny rätt.' },
  { lv: 4, q: 'Om matsvinnet i världen vore ett land – vilken plats skulle det ha bland länderna som släpper ut mest växthusgaser?',
    o: ['Tredje största, efter Kina och USA', { t: 'Bland de minsta', miss: 'Matsvinn står för 8–10 procent av världens utsläpp – det är mycket.' }, { t: 'Störst i världen', miss: 'Så stort är det inte – Kina och USA släpper ut mer.' }, { t: 'Matsvinn ger inga utsläpp', miss: 'All mat har producerats, transporterats och kylts – det ger utsläpp även om den slängs.' }],
    h: ['En tredjedel av all mat i världen äts inte upp.', 'Matsvinnet står för 8–10 procent av utsläppen.', 'Bara två länder släpper ut mer.'], why: 'Matsvinnet står för 8–10 procent av världens utsläpp av växthusgaser. Som land skulle det vara tredje störst, efter Kina och USA. FN:s mål är att halvera matsvinnet.' },
  { lv: 4, q: 'Frysta hallon från utlandet ska bli smoothie. Vad säger Livsmedelsverket?',
    o: ['Koka dem i en minut först – de kan ha virus som gör en sjuk', { t: 'Skölj dem i kallt vatten', miss: 'Sköljning tar inte bort virus. Upphettning gör det.' }, { t: 'Inget behövs – frysen dödar virus', miss: 'Frysen stoppar bakterier från att växa men dödar inte virus.' }, { t: 'Tina dem i rumstemperatur över natten', miss: 'Det tar inte bort virus – och ger bakterier tid att växa.' }],
    h: ['Det handlar om virus, inte bakterier.', 'Värme dödar virus.', 'En minut räcker.'], why: 'Frysta utländska hallon kan innehålla virus (till exempel norovirus). Koka dem i en minut, då dör viruset.' },
];

// =========================================================================================
// The stations
// =========================================================================================
const LEARN = {
  tallrik: 'sätta ihop en måltid efter tallriksmodellen, anpassa delarna efter hur mycket du rör dig och använda Livsmedelsverkets kostråd (HKK.7-9.3.1).',
  sex: 'förklara vad kolhydrater, protein, fett, vitaminer, mineralämnen och vatten gör i kroppen och vilken mat de finns i (HKK.7-9.3.1).',
  blod: 'skilja på socker, stärkelse och fibrer och förklara varför olika frukostar ger olika blodsockerkurvor (HKK.7-9.3.1).',
  dag: 'planera en dag med regelbundna måltider och förklara vad som händer när en måltid hoppas över (HKK.7-9.3.1).',
  vit: 'koppla D-vitamin, C-vitamin, B12, folat, järn, kalcium, jod och vatten till vad de gör och vilken mat de finns i (HKK.7-9.3.1).',
  kok: 'hålla kall mat kall och varm mat varm, undvika att sprida bakterier, läsa datummärkningen och minska matsvinnet (HKK.7-9.1.8, HKK.7-9.3.4).',
  quiz: 'blanda allt från stationerna – tallriken, näringsämnena, blodsockret, måltiderna, vitaminerna och köket – inför provet (HKK.7-9.3.1, HKK.7-9.1.8, HKK.7-9.3.4).',
};
const K = (bank, lv) => () => mcFrom(bank, lv);
const GENS = {
  tallrik: { 1: [gPart, gMissing, K(KOSTRAD, 1), gLunch], 2: [gMissing, gDay, gPart, K(KOSTRAD, 2), gLunch], 3: [gDay, gLunch, K(KOSTRAD, 3), gMissing], 4: [gLunch, K(KOSTRAD, 4), gDay] },
  sex: { 1: [gJob, gRich, gEnergy], 2: [gRich, gJob, gEnergy, K(SEX_MC, 2)], 3: [gRich, K(SEX_MC, 3), gJob], 4: [K(SEX_MC, 4), gRich, gEnergy] },
  blod: { 1: [gCarbKind, gFibre, gCurve, K(BLOD_MC, 1)], 2: [gCurve, gFibre, K(BLOD_MC, 2), gCarbKind], 3: [gCurve, K(BLOD_MC, 3), gFibre], 4: [K(BLOD_MC, 4), gCurve] },
  dag: { 1: [gGap, K(DAG_MC, 1), gSkip], 2: [gGap, gSkip, K(DAG_MC, 2)], 3: [gSnackTime, gPlanDay, K(DAG_MC, 3), gSkip], 4: [gPlanDay, gSnackTime, K(DAG_MC, 4)] },
  vit: { 1: [gMicroJob, gMicroFood], 2: [gMicroFood, gPairs, gMicroJob, K(VIT_MC, 2)], 3: [gPairs, K(VIT_MC, 3), gMicroFood], 4: [K(VIT_MC, 4), gPairs] },
  kok: { 1: [gZone, K(KOK_MC, 1), gDate], 2: [gCounter, gDate, K(KOK_MC, 2), gZone], 3: [gCounter, K(KOK_MC, 3), gDate], 4: [K(KOK_MC, 4), gCounter, gDate] },
};
// the mixed quiz: tasks that need no model, from every station
const QUIZ = {
  1: [gPart, gJob, gCarbKind, gMicroJob, gCounter, K(KOSTRAD, 1), K(DAG_MC, 1), K(KOK_MC, 1)],
  2: [gPart, gRich, gEnergy, gCarbKind, gFibre, gGap, gSkip, gMicroFood, gPairs, gCounter, gDate, gZone, K(KOSTRAD, 2), K(SEX_MC, 2), K(BLOD_MC, 2), K(DAG_MC, 2), K(VIT_MC, 2), K(KOK_MC, 2)],
  3: [gRich, gSkip, gMicroFood, gPairs, gCounter, gDate, K(KOSTRAD, 3), K(SEX_MC, 3), K(BLOD_MC, 3), K(DAG_MC, 3), K(VIT_MC, 3), K(KOK_MC, 3)],
  4: [K(KOSTRAD, 4), K(SEX_MC, 4), K(BLOD_MC, 4), K(DAG_MC, 4), K(VIT_MC, 4), K(KOK_MC, 4), gPairs, gDate],
};
// the mixed quiz has no model: drop the model hooks of the tasks that have one
const noModel = (g) => (lv) => { const t = g(lv); delete t.model; return t; };
for (const lv of [1, 2, 3, 4]) QUIZ[lv] = QUIZ[lv].map(noModel);

const EXPLORE = {
  tallrik: { text: 'Dra maten till tallriken – eller tryck på den. Tallriken lägger varje sak i sin del och visar vad som saknas. Byt dag med knapparna överst: hur ändras delarna när du rör dig mer?',
    q: 'Du ska träna fotboll i två timmar i kväll. Vilken del av tallriken kan bli större till lunch?', options: ['Potatis-, pasta-, ris- och bröddelen', 'Kött-, fisk-, ägg- och bönordelen', 'Ingen – delarna är alltid lika stora'],
    why: 'När du rör dig mycket behöver kroppen mer energi, och kolhydratdelen kan bli större. Proteindelen är ungefär en femtedel hela tiden. Prova knappen ”Tränar mycket”.' },
  sex: { text: 'Tryck på ett näringsämne för att se vad det gör och vilken mat som har mycket av det. Tryck på en mat för att se vilka näringsämnen den är rik på.',
    q: 'Vilka av de sex näringsämnena ger kroppen energi?', options: ['Kolhydrater, protein och fett', 'Vitaminer och mineralämnen', 'Alla sex', 'Bara kolhydrater'],
    why: 'Energi kommer från kolhydrater, protein och fett. Vitaminer, mineralämnen och vatten ger ingen energi – men utan dem fungerar inte kroppen.' },
  blod: { text: 'Välj en frukost och se hur blodsockret – mängden socker (glukos) i blodet – brukar ändras fram till lunch. Den förra kurvan ligger kvar streckad, så att du kan jämföra.',
    q: 'Vilken frukost ger en lägre och jämnare kurva?', options: ['Havregrynsgröt med mjölk och bär', 'Vitt bröd med sylt och juice', 'De ger samma kurva'],
    why: 'Hela havregryn har fibrer och bryts ned långsamt, så blodsockret stiger lugnt. Socker från juice och sylt och stärkelse från vitt mjöl tas upp snabbt – kurvan stiger fort och sjunker fort. Jämför dem!' },
  dag: { text: 'Tryck på måltiderna för att ta bort eller lägga till dem, och dra dem längs dagen. Linjen visar ungefär hur mycket energi kroppen har att gå på. Vad händer om frukosten försvinner?',
    q: 'Om du hoppar över frukosten – hur länge går du utan mat från middagen kl. 18 till lunchen kl. 11.30?', options: ['17 och en halv timme', '5 och en halv timme', '11 och en halv timme'],
    why: '6 timmar till midnatt och 11 och en halv timme till lunch: 17 och en halv timme utan ny energi. Ta bort frukosten i modellen och se hur länge linjen ligger i det röda.' },
  vit: { text: 'Tryck på ett vitamin eller mineralämne för att se vad det gör och vilken mat det finns i – eller tryck på en mat för att se vad den bidrar med.',
    q: 'Vilket vitamin kan kroppen själv bilda i huden när solen lyser på den?', options: ['D-vitamin', 'C-vitamin', 'Vitamin B12', 'Folat'],
    why: 'D-vitamin bildas i huden av solen på sommaren. På vintern kommer det från fet fisk och från berikad mjölk, fil, yoghurt och matfett.' },
  kok: { text: 'Dra i termometern och i klockan. Prickarna i skålen visar ungefär hur fort bakterierna förökar sig. Var är det farligt för maten – och var är det säkert?',
    q: 'Var förökar sig bakterierna snabbast i en matlåda med kycklingsallad?', options: ['Framme i rummet, 22 °C', 'I kylskåpet, 4 °C', 'I frysen, −18 °C'],
    why: 'Mellan ungefär 8 och 60 °C – farozonen – kan bakterier föröka sig snabbt. I kylen går det långsamt och i frysen inte alls. Prova i modellen!' },
};
let M = {};
const st = (id) => ({ id, max: 7, start: () => round({ sid: id, model: M[id], learned: LEARN[id], gens: GENS[id], explore: EXPLORE[id] }) });
const G = game({ id: 'tallriken', stations: [st('tallrik'), st('sex'), st('blod'), st('dag'), st('vit'), st('kok'),
  { id: 'quiz', max: 9, start: () => round({ sid: 'quiz', n: 8, learned: LEARN.quiz, gens: QUIZ }) }] });
M = {
  tallrik: PlateModel($('tallrik-model')),
  sex: MatrixModel($('sex-model'), { rows: N6, rowKeys: N6_KEYS, foods: FOOD6, list: 'rich',
    rowText: (k) => `<p><b>${N6[k].n}</b> · ${N6[k].role} · ${N6[k].energy ? 'ger energi' : 'ger ingen energi'}</p><p>${N6[k].job}</p><p class="tip">Mycket i: ${Object.keys(FOOD6).filter((f) => FOOD6[f].rich.includes(k)).map((f) => `${FOOD6[f].e} ${FOOD6[f].n}`).join(', ')}</p>`,
    foodText: (f) => `<p><b>${FOOD6[f].e} ${cap(FOOD6[f].n)}</b></p><p>${FOOD6_WHY[f]}</p>`,
    hint: '<p>Tryck på ett näringsämne eller en mat.</p>' }),
  blod: CurveModel($('blod-model')),
  dag: DayModel($('dag-model')),
  vit: MatrixModel($('vit-model'), { rows: MICRO, rowKeys: [...MICRO_KEYS, 'vatten'], foods: FOODV, list: 'has',
    rowText: (k) => `<p><b>${MICRO[k].n}</b> – ${MICRO[k].job}.</p><p>${MICRO[k].extra}</p>`,
    foodText: (f) => `<p><b>${FOODV[f].e} ${cap(FOODV[f].n)}</b> är en bra källa till: ${FOODV[f].has.map((k) => MICRO[k].n.replace('Vitamin B12', 'B12')).join(', ')}.</p>`,
    hint: '<p>Tryck på ett ämne eller en mat.</p>' }),
  kok: HeatModel($('kok-model')),
};
showReach();
if (/[?&]debug\b/.test(location.search)) window.__tallDebug = { GENS, QUIZ, FOODS, PARTS, FOOD6, FOODV, MICRO, N6, BREAKFAST, speed, gapsOf, zone, outLimit, M };
