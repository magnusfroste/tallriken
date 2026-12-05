'use strict';
// Tallriken – the models to explore: a plate to fill, a nutrient board, a blood-sugar curve, a day with meals
// and a thermometer with bacteria. Each has free() (explore), idle() (resting while a task does not use it)
// and its own ways to show a task. Touch first: pointer events, buttons of at least 44 px.

const FRAC = { 0.5: 'hälften', 0.4: 'två femtedelar', 0.3: 'knappt en tredjedel', 0.2: 'en femtedel' };

// ---------- the plate ----------
function PlateModel(el) {
  el.innerHTML = `<div class="tabs" role="tablist" aria-label="Vilken sorts dag?">${Object.entries(DAYS).map(([k, d]) => `<button type="button" class="tab" role="tab" data-day="${k}">${d.n}</button>`).join('')}</div>
    <div class="platewrap"><svg class="plate" viewBox="0 0 300 300" role="img" aria-label="Tallriken"></svg></div>
    <ul class="legend"></ul>
    <div class="tray" role="group" aria-label="Mat att lägga på tallriken">${[...PLATE_FOODS, 'godis', 'lask'].map((k) => `<button type="button" class="food" data-f="${k}" aria-label="Lägg ${FOODS[k].n} på tallriken"><span aria-hidden="true">${FOODS[k].e}</span><small>${FOODS[k].n}</small></button>`).join('')}</div>
    <p class="mnote" aria-live="polite"></p>`;
  const svg = el.querySelector('svg'), legend = el.querySelector('.legend'), tray = el.querySelector('.tray'), note = el.querySelector('.mnote'), tabs = el.querySelector('.tabs');
  let day = 'aktiv', plate = [], mode = 'free', onChange = null;
  const C = 150, R = 118;
  const pt = (a, r) => [C + r * Math.cos((a * Math.PI) / 180), C + r * Math.sin((a * Math.PI) / 180)];
  function sectors() {
    let a = -90; const out = {};
    for (const p of PART_KEYS) { const a1 = a + 360 * DAYS[day].f[p]; out[p] = [a, a1]; a = a1; }
    return out;
  }
  function spots(a0, a1, n) {
    const res = [];
    for (const r of [88, 52]) {
      const arc = ((a1 - a0) * Math.PI / 180) * r, k = Math.max(1, Math.floor(arc / 42));
      for (let i = 0; i < k; i++) res.push(pt(a0 + ((i + 0.5) * (a1 - a0)) / k, r));
    }
    return res.slice(0, n);
  }
  const maxIn = (p) => { const [a0, a1] = sectors()[p]; return Math.min(4, spots(a0, a1, 99).length); };
  function render() {
    const sec = sectors(); let s = `<circle cx="${C}" cy="${C}" r="146" fill="#fff" stroke="#cfd8cc" stroke-width="3"/><circle cx="${C}" cy="${C}" r="${R + 4}" fill="#f7f8f4" stroke="#e3e8df" stroke-width="2"/>`;
    for (const p of PART_KEYS) {
      const [a0, a1] = sec[p], [x0, y0] = pt(a0, R), [x1, y1] = pt(a1, R), has = plate.some((k) => FOODS[k].part === p);
      s += `<path d="M${C},${C} L${x0.toFixed(1)},${y0.toFixed(1)} A${R},${R} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1.toFixed(1)},${y1.toFixed(1)} Z" fill="${PARTS[p].col}" fill-opacity="${has ? 0.9 : 0.35}" stroke="#fff" stroke-width="3"${has ? '' : ' stroke-dasharray="6 5"'}/>`;
      if (!has) { const [lx, ly] = pt((a0 + a1) / 2, 70); s += `<text class="miss" x="${lx}" y="${ly}" dy=".35em">?</text>`; }
    }
    for (const p of PART_KEYS) {
      const items = plate.map((k, i) => [k, i]).filter(([k]) => FOODS[k].part === p), [a0, a1] = sec[p];
      spots(a0, a1, items.length).forEach(([x, y], j) => { const [k, i] = items[j]; s += `<text class="fd" x="${x.toFixed(1)}" y="${y.toFixed(1)}" dy=".35em" data-i="${i}" role="button" aria-label="Ta bort ${FOODS[k].n}">${FOODS[k].e}</text>`; });
    }
    svg.innerHTML = s;
    svg.setAttribute('aria-label', `Tallriken: ${plate.length ? plate.map((k) => FOODS[k].n).join(', ') : 'tom'}`);
    legend.innerHTML = PART_KEYS.map((p) => {
      const n = plate.filter((k) => FOODS[k].part === p).length;
      return `<li><span class="sw" style="background:${PARTS[p].col}"></span><span><b>${cap(PARTS[p].long)}</b> – ${FRAC[DAYS[day].f[p]]}</span><span class="st ${n ? 'yes' : 'no'}">${n ? '✓' : 'saknas'}</span></li>`;
    }).join('');
    tabs.querySelectorAll('.tab').forEach((b) => { b.setAttribute('aria-selected', String(b.dataset.day === day)); b.disabled = mode !== 'free'; });
    tray.hidden = !(mode === 'free' || mode === 'live');
  }
  function status() {
    const miss = PART_KEYS.filter((p) => !plate.some((k) => FOODS[k].part === p));
    return miss.length ? `Saknas: ${miss.map((p) => PARTS[p].n).join(' och ')}.` : '✓ Alla tre delarna finns med.';
  }
  function add(k) {
    if (!(mode === 'free' || mode === 'live')) return;
    const f = FOODS[k];
    if (!f.part) { note.innerHTML = `${f.e} ${cap(f.n)} är sällanmat – gott ibland, men det hör inte till tallriksmodellen.`; G.wrong(); return; }
    if (plate.includes(k)) { note.innerHTML = `${cap(f.n)} ligger redan på tallriken. Tryck på den på tallriken för att ta bort den.`; return; }
    if (plate.filter((x) => FOODS[x].part === f.part).length >= maxIn(f.part)) { note.innerHTML = `${cap(PARTS[f.part].n)} är full. Ta bort något först.`; return; }
    plate.push(k); G.tone(520 + plate.length * 30, 0.07, 0.1); render();
    note.innerHTML = `${f.e} ${cap(f.n)} → <b>${PARTS[f.part].n}</b>. ${status()}`; onChange?.();
  }
  function remove(i) { if (!(mode === 'free' || mode === 'live')) return; const [k] = plate.splice(i, 1); render(); note.innerHTML = `${cap(FOODS[k].n)} togs bort. ${status()}`; onChange?.(); }
  // drag from the tray to the plate (or tap)
  let drag = null, suppress = false;
  tray.addEventListener('pointerdown', (e) => { const b = e.target.closest('.food'); if (!b || e.button > 0) return; drag = { b, x: e.clientX, y: e.clientY, ghost: null, id: e.pointerId }; });
  window.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.ghost && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8) {
      drag.ghost = document.createElement('div'); drag.ghost.className = 'ghost-food'; drag.ghost.textContent = FOODS[drag.b.dataset.f].e; document.body.append(drag.ghost);
    }
    if (drag.ghost) { e.preventDefault(); drag.ghost.style.left = `${e.clientX}px`; drag.ghost.style.top = `${e.clientY}px`; }
  }, { passive: false });
  window.addEventListener('pointerup', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (drag.ghost) {
      drag.ghost.remove(); suppress = true; setTimeout(() => { suppress = false; }, 0);
      const r = svg.getBoundingClientRect();
      if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) add(drag.b.dataset.f);
      else note.textContent = 'Släpp maten på tallriken.';
    }
    drag = null;
  });
  window.addEventListener('pointercancel', () => { drag?.ghost?.remove(); drag = null; });
  tray.addEventListener('click', (e) => { const b = e.target.closest('.food'); if (!b || suppress) return; add(b.dataset.f); });
  svg.addEventListener('click', (e) => { const t = e.target.closest('.fd'); if (t) remove(+t.dataset.i); });
  tabs.addEventListener('click', (e) => {
    const b = e.target.closest('.tab'); if (!b || mode !== 'free') return; day = b.dataset.day;
    plate = plate.filter((k, i) => plate.slice(0, i).filter((x) => FOODS[x].part === FOODS[k].part).length < maxIn(FOODS[k].part));
    render(); const f = DAYS[day].f;
    note.innerHTML = `<b>${DAYS[day].n}:</b> grönsaksdelen är ${FRAC[f.gron]}, kolhydratdelen ${FRAC[f.kolh]} och proteindelen ${FRAC[f.prot]} av tallriken.`;
  });
  return {
    free() { mode = 'free'; day = 'aktiv'; plate = []; onChange = null; el.classList.remove('idle'); render(); note.innerHTML = 'Dra maten till tallriken – eller tryck på den. Byt dag med knapparna överst.'; },
    idle() { mode = 'idle'; day = 'aktiv'; plate = []; el.classList.add('idle'); render(); note.innerHTML = 'Tallriksmodellen: proportionerna mellan de tre delarna. Hur mycket du äter styrs av hunger och av hur mycket du rör dig.'; },
    show(d, foods, text) { mode = 'show'; day = d; plate = [...foods]; el.classList.remove('idle'); render(); note.innerHTML = text || ''; },
    live(d, cb) { mode = 'live'; day = d; plate = []; onChange = cb; el.classList.remove('idle'); render(); note.innerHTML = 'Dra eller tryck på maten. Tryck på maten på tallriken för att ta bort den.'; },
    solve(foods) { mode = 'show'; plate = [...foods]; render(); note.innerHTML = 'Ett förslag på en tallrik som stämmer.'; },
    state() { return { day, plate: [...plate] }; },
    fill(foods) { for (const k of foods) add(k); },
  };
}

// ---------- a board of nutrients and foods: tap one and see the other light up ----------
function MatrixModel(el, { rows, rowKeys, foods, list, rowText, foodText, hint }) {
  el.innerHTML = `<p class="tlabel">Näringsämnen</p><div class="nrow">${rowKeys.map((k) => `<button type="button" class="nut" data-r="${k}">${rows[k].e ? `<span aria-hidden="true">${rows[k].e}</span> ` : ''}${rows[k].n}</button>`).join('')}</div>
    <p class="tlabel">Livsmedel</p><div class="frow">${Object.keys(foods).map((k) => `<button type="button" class="food" data-f="${k}"><span aria-hidden="true">${foods[k].e}</span><small>${foods[k].n}</small></button>`).join('')}</div>
    <div class="why" aria-live="polite"></div>`;
  const why = el.querySelector('.why'); let on = true;
  const clear = () => el.querySelectorAll('.nut,.food').forEach((b) => { b.classList.remove('lit', 'sel'); b.setAttribute('aria-pressed', 'false'); });
  function selRow(k) {
    clear(); const b = el.querySelector(`[data-r="${k}"]`); b.classList.add('sel'); b.setAttribute('aria-pressed', 'true');
    Object.keys(foods).forEach((f) => { if (foods[f][list].includes(k)) el.querySelector(`[data-f="${f}"]`).classList.add('lit'); });
    why.innerHTML = rowText(k);
  }
  function selFood(f) {
    clear(); const b = el.querySelector(`[data-f="${f}"]`); b.classList.add('sel'); b.setAttribute('aria-pressed', 'true');
    foods[f][list].forEach((k) => el.querySelector(`[data-r="${k}"]`)?.classList.add('lit'));
    why.innerHTML = foodText(f);
  }
  el.addEventListener('click', (e) => {
    if (!on) return; const r = e.target.closest('[data-r]'), f = e.target.closest('[data-f]');
    if (r) selRow(r.dataset.r); else if (f) selFood(f.dataset.f); else return; G.tone(600, 0.05, 0.08);
  });
  return {
    free() { on = true; el.classList.remove('idle', 'locked'); clear(); why.innerHTML = hint; },
    idle() { on = false; el.classList.add('idle', 'locked'); clear(); why.innerHTML = 'Modellen vilar under den här uppgiften – du utforskar den igen nästa gång du startar stationen.'; },
  };
}

// ---------- the blood-sugar curve ----------
function CurveModel(el) {
  el.innerHTML = `<div class="bpick">${Object.keys(BREAKFAST).map((k) => `<button type="button" class="chip" data-b="${k}">${BREAKFAST[k].e} ${cap(BREAKFAST[k].n)}</button>`).join('')}</div>
    <svg class="curve" viewBox="0 0 360 220" role="img" aria-label="Blodsockret från kl. 6.30 till lunch"></svg>
    <div class="why" aria-live="polite"></div>
    <p class="fine">Kurvorna är förenklade och visar ungefär hur det brukar se ut – inga riktiga mätvärden.</p>`;
  const svg = el.querySelector('svg'), why = el.querySelector('.why'), bpick = el.querySelector('.bpick');
  const X = (h) => 40 + ((h - 6.5) / 5.5) * 305, BASE = 165, Y = (v) => BASE - v * 1.7;
  let cur = null, prev = null;
  function path(b) {
    let d = ''; for (let h = 6.5; h <= 12.001; h += 0.05) d += `${d ? 'L' : 'M'}${X(h).toFixed(1)},${Y(bump(b, h - 7)).toFixed(1)}`;
    return d;
  }
  function axes() {
    let s = `<line x1="40" y1="18" x2="40" y2="${BASE + 20}" stroke="#7c8f88" stroke-width="2"/><line x1="40" y1="${BASE + 20}" x2="348" y2="${BASE + 20}" stroke="#7c8f88" stroke-width="2"/>`;
    for (let h = 7; h <= 12; h++) s += `<line x1="${X(h)}" y1="${BASE + 20}" x2="${X(h)}" y2="${BASE + 25}" stroke="#7c8f88" stroke-width="2"/><text class="ax" x="${X(h)}" y="${BASE + 40}" text-anchor="middle">${h === 12 ? 'lunch' : `kl. ${h}`}</text>`;
    s += `<text class="ax" x="16" y="${BASE - 60}" text-anchor="middle" transform="rotate(-90 16 ${BASE - 60})">blodsocker →</text>`;
    s += `<line x1="${X(7)}" y1="22" x2="${X(7)}" y2="${BASE + 20}" stroke="#c9d6cf" stroke-dasharray="4 4"/><text class="ax" x="${X(7) + 4}" y="30">frukost</text>`;
    return s;
  }
  function draw(list) {
    let s = axes();
    for (const [b, cls, label] of list) {
      s += `<path d="${path(b)}" class="cv ${cls}" fill="none"/>`;
      if (label) { const h = b.A ? 7 + b.tp : 9.5; s += `<text class="cvlab ${cls}" x="${X(h) + 8}" y="${Y(bump(b, h - 7)) - 8}">${label}</text>`; }
    }
    svg.innerHTML = s;
  }
  function showFree() {
    const list = []; if (prev && prev !== cur) list.push([BREAKFAST[prev], 'old', '']); if (cur) list.push([BREAKFAST[cur], 'now', '']);
    draw(list);
    bpick.querySelectorAll('.chip').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.b === cur)));
    why.innerHTML = cur ? `<p><b>${cap(BREAKFAST[cur].n)}:</b> ${BREAKFAST[cur].note}</p>${prev && prev !== cur ? `<p class="tip">Streckat: ${BREAKFAST[prev].n}.</p>` : ''}` : '<p>Välj en frukost.</p>';
  }
  bpick.addEventListener('click', (e) => { const b = e.target.closest('[data-b]'); if (!b) return; if (b.dataset.b !== cur) { prev = cur; cur = b.dataset.b; } G.tone(500, 0.06, 0.1); showFree(); });
  return {
    free() { el.classList.remove('idle'); bpick.hidden = false; cur = 'vitt'; prev = null; showFree(); },
    idle() { el.classList.add('idle'); bpick.hidden = true; draw([]); why.innerHTML = '<p>Blodsockret = mängden socker (glukos) i blodet. Snabba kolhydrater ger en hög, kort topp; fibrer, protein och fett gör kurvan lägre och längre.</p>'; },
    pair(a, b) { el.classList.remove('idle'); bpick.hidden = true; draw([[BREAKFAST[a], 'ca', 'A'], [BREAKFAST[b], 'cb', 'B']]); why.innerHTML = '<p>Två frukostar kl. 7: kurva <b class="ka">A</b> och kurva <b class="kb">B</b>.</p>'; },
    one(k) { el.classList.remove('idle'); bpick.hidden = true; draw([[BREAKFAST[k], 'now', '']]); why.innerHTML = `<p><b>${cap(BREAKFAST[k].n)}</b></p>`; },
  };
}

// ---------- the day: meals on a timeline and a line for the energy to go on ----------
function DayModel(el) {
  el.innerHTML = `<div class="mchips">${MEAL_KEYS.map((k) => `<button type="button" class="chip tog" data-m="${k}" aria-pressed="false">${MEALS[k].e} ${MEALS[k].n}</button>`).join('')}</div>
    <svg class="day" viewBox="0 0 360 215" role="group" aria-label="Dagen från kl. 6 till kl. 22"></svg>
    <div class="why" aria-live="polite"></div>
    <p class="fine">Förenklad modell: linjen visar ungefär hur mycket energi kroppen har att gå på, inga riktiga mått.</p>`;
  const svg = el.querySelector('svg'), why = el.querySelector('.why'), chips = el.querySelector('.mchips');
  const T0 = 6, T1 = 22, X = (t) => 24 + ((t - T0) / (T1 - T0)) * 320, FY = (f) => 120 - f * 1.0, LINE = 150;
  let meals = {}, mode = 'free', fixed = [], onChange = null;
  const list = () => MEAL_KEYS.filter((k) => meals[k].on).map((k) => ({ key: k, t: meals[k].t }));
  function render() {
    const L = list(); let s = `<rect x="24" y="${FY(20)}" width="320" height="${FY(0) - FY(20)}" fill="#f8ddd2" opacity=".7"/><text class="ax" x="340" y="${FY(10) + 4}" text-anchor="end">tomt i tanken</text>`;
    const pts = fuelLine(L, T0, T1);
    s += `<polyline class="fuel" fill="none" points="${pts.map(([t, f]) => `${X(t).toFixed(1)},${FY(f).toFixed(1)}`).join(' ')}"/>`;
    s += `<line x1="24" y1="${LINE}" x2="344" y2="${LINE}" stroke="#7c8f88" stroke-width="3" stroke-linecap="round"/>`;
    for (let t = 6; t <= 22; t += 2) s += `<line x1="${X(t)}" y1="${LINE - 4}" x2="${X(t)}" y2="${LINE + 4}" stroke="#7c8f88" stroke-width="2"/><text class="ax" x="${X(t)}" y="${LINE + 20}" text-anchor="middle">${t}</text>`;
    const G2 = gapsOf(L), longest = G2.reduce((m, g) => Math.max(m, g.h), 0);
    for (const g of G2) {
      const a = X(meals[g.from].t), b = X(meals[g.to].t), mid = (a + b) / 2;
      if (b - a > 30) s += `<text class="gap${g.h === longest && G2.length > 1 ? ' long' : ''}" x="${mid}" y="${LINE + 40}" text-anchor="middle">${String(g.h).replace('.', ',')} h</text>`;
    }
    for (const m of L) {
      const x = X(m.t), fix = fixed.includes(m.key) || mode === 'show';
      s += `<g class="mk${fix ? ' fix' : ''}" data-m="${m.key}" tabindex="${fix ? -1 : 0}" role="slider" aria-label="${MEALS[m.key].n} kl. ${clock(m.t)}" aria-valuemin="6" aria-valuemax="22" aria-valuenow="${m.t}">
        <line x1="${x}" y1="${FY(100)}" x2="${x}" y2="${LINE}" stroke="#2f5d50" stroke-opacity=".25" stroke-dasharray="3 4"/>
        <circle cx="${x}" cy="${LINE}" r="17" fill="#fff" stroke="${fix ? '#7c8f88' : '#2f5d50'}" stroke-width="3"/><text x="${x}" y="${LINE}" dy=".35em" text-anchor="middle" class="me">${MEALS[m.key].e}</text></g>`;
    }
    svg.innerHTML = s;
    chips.querySelectorAll('.tog').forEach((b) => { b.setAttribute('aria-pressed', String(meals[b.dataset.m].on)); b.disabled = mode === 'show' || fixed.includes(b.dataset.m); });
    chips.hidden = mode === 'idle';
    if (mode !== 'show') {
      const low = pts.filter(([, f]) => f < 20).length * 0.25;
      why.innerHTML = `<p>${L.length ? L.map((m) => `${MEALS[m.key].e} ${clock(m.t)}`).join(' · ') : 'Inga måltider.'}</p><p>${G2.length ? `Längsta uppehållet: <b>${dur(longest)}</b>.` : ''} ${low ? `Linjen ligger i ”tomt i tanken” ungefär ${dur(Math.round(low * 2) / 2)} av dagen – då blir man hungrig och trött och har svårare att koncentrera sig.` : 'Linjen håller sig över det röda hela dagen.'}</p>`;
    }
    onChange?.();
  }
  chips.addEventListener('click', (e) => { const b = e.target.closest('[data-m]'); if (!b || b.disabled) return; meals[b.dataset.m].on = !meals[b.dataset.m].on; G.tone(meals[b.dataset.m].on ? 640 : 380, 0.06, 0.1); render(); });
  const free = (k, t) => !MEAL_KEYS.some((o) => o !== k && meals[o].on && Math.abs(meals[o].t - t) < 0.5);
  function moveTo(k, t) { t = Math.max(T0, Math.min(T1, Math.round(t * 2) / 2)); if (t !== meals[k].t && free(k, t)) { meals[k].t = t; render(); } }
  let drag = null;
  svg.addEventListener('pointerdown', (e) => { const g = e.target.closest('.mk'); if (!g || g.classList.contains('fix')) return; drag = { k: g.dataset.m, id: e.pointerId }; svg.setPointerCapture(e.pointerId); e.preventDefault(); });
  svg.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return; const r = svg.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * 360;
    moveTo(drag.k, T0 + ((x - 24) / 320) * (T1 - T0));
  });
  const end = () => { if (drag) { G.tone(560, 0.05, 0.08); svg.querySelector(`[data-m="${drag.k}"]`)?.focus?.(); } drag = null; };
  svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
  svg.addEventListener('keydown', (e) => { const g = e.target.closest('.mk'); if (!g || g.classList.contains('fix')) return; const d = e.key === 'ArrowRight' ? 0.5 : e.key === 'ArrowLeft' ? -0.5 : 0; if (d) { e.preventDefault(); moveTo(g.dataset.m, meals[g.dataset.m].t + d); svg.querySelector(`[data-m="${g.dataset.m}"]`)?.focus(); } });
  const reset = (set) => { meals = {}; for (const k of MEAL_KEYS) meals[k] = { on: false, t: MEALS[k].t }; for (const [k, t] of Object.entries(set)) meals[k] = { on: true, t }; };
  return {
    free() { mode = 'free'; fixed = []; onChange = null; el.classList.remove('idle'); reset({ frukost: 7, lunch: 11.5, mellan: 15, middag: 18 }); render(); },
    idle() { mode = 'idle'; fixed = []; onChange = null; el.classList.add('idle'); reset({ frukost: 7, lunch: 11.5, mellan: 15, middag: 18 }); render(); why.innerHTML = '<p>Livsmedelsverket: frukost, lunch och middag – och något bra mellanmål däremellan.</p>'; },
    show(set, text) { mode = 'show'; fixed = []; onChange = null; el.classList.remove('idle'); reset(set); render(); why.innerHTML = text || ''; },
    live(set, fix, cb) { mode = 'live'; fixed = fix; onChange = null; el.classList.remove('idle'); reset(set); render(); onChange = cb; },
    state() { return list(); },
  };
}

// ---------- the thermometer and the bacteria ----------
function HeatModel(el) {
  el.innerHTML = `<div class="sliders"><label class="sl"><span>Temperatur: <b class="vt"></b></span><input type="range" class="rt" min="-20" max="100" step="1" aria-label="Temperatur i grader"></label>
      <label class="sl"><span>Tid: <b class="vh"></b></span><input type="range" class="rh" min="0" max="8" step="0.5" aria-label="Timmar"></label></div>
    <div class="scale" aria-hidden="true"></div>
    <div class="dishrow"><svg class="dish" viewBox="0 0 200 200" role="img" aria-label="Bakterier i maten"></svg><div class="zone" aria-live="polite"></div></div>
    <p class="fine">Förenklad bild: antalet prickar visar ungefär hur fort bakterier förökar sig – inga riktiga mätvärden.</p>`;
  const q = (s) => el.querySelector(s), rt = q('.rt'), rh = q('.rh'), svg = q('svg'), zb = q('.zone'), sliders = q('.sliders');
  // the scale: the zones along −20…100 °C
  const pos = (T) => ((T + 20) / 120) * 100;
  q('.scale').innerHTML = [[-20, -18, 'frys'], [-18, 0, 'fryst'], [0, 4, 'kyl'], [4, 8, 'ljummen'], [8, 60, 'faro'], [60, 70, 'varm'], [70, 100, 'het']]
    .map(([a, b, z]) => `<span style="left:${pos(a)}%;width:${pos(b) - pos(a)}%;background:${ZONES[z].c}"></span>`).join('') + `<i style="left:${pos(4)}%">4°</i><i style="left:${pos(8)}%">8°</i><i style="left:${pos(60)}%">60°</i><i style="left:${pos(70)}%">70°</i>`;
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const DOTS = []; while (DOTS.length < 160) { const x = rnd() * 160 + 20, y = rnd() * 160 + 20; if (Math.hypot(x - 100, y - 100) < 74) DOTS.push([x, y, rnd() * 180]); }
  function render() {
    const T = +rt.value, h = +rh.value, z = zone(T), n = bacteria(T, h), lim = outLimit(T);
    q('.vt').textContent = `${T} °C`; q('.vh').textContent = h ? `${String(h).replace('.', ',')} ${h === 1 ? 'timme' : 'timmar'}` : '0 timmar';
    svg.innerHTML = `<circle cx="100" cy="100" r="90" fill="#f4f1e6" stroke="#b9c3bd" stroke-width="4"/><circle cx="100" cy="100" r="80" fill="#fbf7ea"/>` +
      DOTS.slice(0, n).map(([x, y, a]) => `<rect x="${(x - 5).toFixed(1)}" y="${(y - 2).toFixed(1)}" width="10" height="4.5" rx="2.2" fill="#3f8a5c" transform="rotate(${a.toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})"/>`).join('');
    svg.setAttribute('aria-label', `Ungefär ${n} bakterier efter ${h} timmar i ${T} grader`);
    const warn = lim && h > lim && T >= 15 ? `<p class="warnline">⚠ Längre än rådet: kylvaror bör stå framme högst ${lim} timmar när det är ${T <= 20 ? 'högst 20' : T <= 25 ? 'högst 25' : '26–30'} °C.</p>` : '';
    zb.innerHTML = `<p class="zname" style="color:${ZONES[z].c}">${ZONES[z].n}</p><p>${ZONES[z].t}</p>${warn}`;
  }
  rt.addEventListener('input', render); rh.addEventListener('input', render);
  return {
    free() { el.classList.remove('idle'); sliders.hidden = false; rt.value = 22; rh.value = 2; render(); },
    idle() { el.classList.add('idle'); sliders.hidden = true; rt.value = 4; rh.value = 0; render(); zb.innerHTML = '<p class="zname">Kall mat kall, varm mat varm</p><p>Kylskåp 4 °C. Farozonen ungefär 8–60 °C. Varm mat minst 60 °C. Köttfärs och kyckling 70 °C i mitten.</p>'; },
    show(T, h) { el.classList.remove('idle'); sliders.hidden = false; rt.value = T; rh.value = h; render(); },
  };
}
