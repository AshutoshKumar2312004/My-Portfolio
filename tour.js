/* Watch the full tour. The site's own films and resting pictures, played by Stage one after another as one film:
   opening -> flight -> workbench (story, table, both boards) -> walk -> gallery -> five doors in and out -> exit -> walk-out
   -> three buildings in and out -> end card. No new media and no new imagery: every picture is a v9 film or still.
   Daylight/Midnight switches mid-tour through the header button (Stage.burn); the player then warms the next films in the new look.
   app.js: const tour = Tour.create({ show, land, here, busy }); tour.open(), tour.close(), tour.stop(), tour.words().
   Optional engine hook: if Stage.pause/Stage.resume exist (stage.js patch), Pause stops the film on the spot;
   without them Pause takes effect at the next resting picture (at most one shot later). */
window.Tour = (() => {
  'use strict';
  const S = window.Stage, root = document.documentElement, $ = s => document.querySelector(s);
  const L = () => (root.dataset.look === 'night' ? 'night' : 'day');

  /* ---------- words, both voices (app.js words() fills every [data-t="tour.*"]) ---------- */
  const base = { open: 'Watch the full tour', short: 'Full tour', play: 'Play', pause: 'Pause', again: 'Watch again', close: 'Close tour', jump: 'Skip to chapter',
    stopping: 'Stopping after this shot', opening: 'Opening', bench: 'Workbench', courses: 'Courses', door: 'Door', end: 'End card' };
  const WORDS = { day: { ...base, building: 'Building', out: 'Out to the buildings' }, night: { ...base, building: 'Tower', out: 'Out to the towers' } };
  for (const l of ['day', 'night']) if (window.Copy && Copy[l]) Copy[l].tour = WORDS[l];
  const W = () => WORDS[L()];

  /* ---------- the running order ---------- */
  const FPS = 60, TOWERS = true;          // TOWERS=false ends the tour in the gallery after the fifth door
  const FRAMES = {                         // v9 films, identical in both looks (ffprobe, 2 Dec 2026); only the progress bar uses these
    flight: 572, walk: 489, exit: 384, reveal: 363, endcard: 277,
    'altium-in': 154, 'altium-out': 154, 'soldering-in': 147, 'soldering-out': 147, 'python-in': 127, 'python-out': 127,
    'full-stack-in': 127, 'full-stack-out': 127, 'web-technologies-in': 147, 'web-technologies-out': 147,
    't1-in': 391, 't1-out': 196, 't2-in': 451, 't2-out': 226, 't3-in': 451, 't3-out': 226 };
  const HOLD = { open: 2200, story: 2600, table: 2000, board: 2200, gallery: 2200, between: 450, room: 3000, towers: 2400, job: 3000, end: 3200 };   // long enough to read the words
  const doorX = i => (Doors[i][0][0] + Doors[i][1][0]) / 2;
  const towerX = i => { const p = Towers[i].poly; return p.reduce((s, q) => s + q[0], 0) / p.length; };

  function build() {
    const fr = document.getElementById('frame'), fw = (fr && fr.clientWidth) || innerWidth, fh = (fr && fr.clientHeight) || innerHeight;   // the picture area between the bars
    const tall = fh > fw, wide = fw / fh > 1.9, out = [];
    const hold = (pic, ms, o = {}) => out.push({ kind: 'hold', pic, ms, view: [.5, .5, 1, 0], ...o });
    const film = (name, poster, end, o = {}) => out.push({ kind: 'film', name, poster, end, ...o });
    hold('opening', HOLD.open, { ch: () => W().opening, cap: C => [C.open.kicker, C.open.head] });
    film('flight', 'opening', 'bench');
    hold('bench', HOLD.story, { ch: () => W().bench, view: [.5, wide ? .7 : .5, 1, 700], cap: C => [C.story.kicker, C.story.head] });
    hold('bench', HOLD.table, { view: [tall ? .34 : .5, .46, 1, 800], cap: C => [C.table.kicker, C.table.head] });
    for (const k of ['ir', 'water']) {
      const p = Projects[k], v = tall ? [k === 'ir' ? .33 : .655, .6, 1.15] : p.view;
      hold('bench', HOLD.board, { view: [v[0], v[1], v[2], 1100], cap: () => [`${p.n} · ${p.when}`, p.name] });
    }
    film('walk', 'bench', 'gallery', { lead: 600 });   // the camera comes back from the board while the walk starts, as on the site
    hold('gallery', HOLD.gallery, { ch: () => W().courses, cap: C => [C.gal.kicker, C.gal.head] });
    Courses.forEach((c, i) => {
      const door = tall ? () => { const e = epoch; S.lookAt(doorX(i), .5, 1, 200, true); setTimeout(() => { if (e === epoch && S.now.name === `${c.id}-in`) S.lookAt(.5, .5, 1, 1400); }, 200); } : null;   // as app.js into()
      film(`${c.id}-in`, 'gallery', c.id, { ch: () => `${W().door} ${i + 1} · ${c.short}`, pre: door });
      hold(c.id, HOLD.room, { cap: C => [`${C.room.done} · ${c.when}`, c.name, `${c[L()]}<small>${c.by}</small>`] });
      film(`${c.id}-out`, c.id, 'gallery');
      if (i < Courses.length - 1 || TOWERS) hold('gallery', HOLD.between);
    });
    if (!TOWERS) hold('gallery', HOLD.end, { cap: C => [C.gal.kicker, C.gal.head] });
    else {
      film('exit', 'gallery', 'gallery', { ch: () => W().out, opt: { flash: 1.15 }, after: () => S.flash(1) });
      film('reveal', 'flash', 'towers', { opt: { fadeFlash: .35 }, after: () => S.flash(0) });
      hold('towers', HOLD.towers, { cap: C => [C.tw.kicker, C.tw.head] });
      Jobs.forEach((j, i) => {
        film(`${j.film}-in`, 'towers', j.film, { ch: () => `${W().building} ${i + 1} · ${j.short}`, pre: tall ? () => { S.lookAt(towerX(i), .5, 1, 0); S.lookAt(.5, .5, 1, 1200); } : null });
        hold(j.film, HOLD.job, { cap: () => [`${j.n} · ${j.when}`, L() === 'night' ? `${j.role}. <em>${j.company}.</em>` : `${j.role}, <em>${j.company}</em>`, j[L()]] });
        film(`${j.film}-out`, j.film, 'towers');
        hold('towers', HOLD.between);
      });
      film('endcard', 'towers', 'endcard', { ch: () => W().end });
      hold('endcard', HOLD.end, { drift: .006, cap: C => [C.end.kicker, C.end.head, C.end.body] });
    }
    let t = 0;
    for (const s of out) { s.at = t; s.dur = s.kind === 'film' ? (FRAMES[s.name] || 120) / FPS * 1000 : s.view[3] + s.ms; t += s.dur; }
    return out;
  }

  /* ---------- state ---------- */
  let site = null, el = null, steps = [], CH = [], total = 0, idx = 0, epoch = 0, isOpen = false, from = null;
  let paused = false, engine = false, pausing = false, finished = false, live = false, hiddenPause = false, dialogPause = false;
  let waiter = null, gate = null, raf = 0, lastLook = null, burning = false, dragging = false, scrub = 0, capStep = null, shown = '';
  const watch = { acc: 0, t0: 0, on: false,             // time spent in the current step (stops while paused)
    reset() { this.acc = 0; this.on = false; }, go() { if (!this.on) { this.t0 = performance.now(); this.on = true; } },
    stop() { if (this.on) { this.acc += performance.now() - this.t0; this.on = false; } },
    get v() { return this.acc + (this.on ? performance.now() - this.t0 : 0); } };

  function wait(ms) {                     // a hold that can be paused, resumed and cut short
    return new Promise(res => {
      let left = ms, t0 = 0, timer = 0, on = false;
      const w = waiter = {
        run() { if (on) return; on = true; t0 = performance.now(); timer = setTimeout(w.end, Math.max(0, left)); },
        hold() { if (!on) return; on = false; clearTimeout(timer); left -= performance.now() - t0; },
        end() { on = false; clearTimeout(timer); if (waiter === w) waiter = null; res(); }
      };
      if (!paused) w.run();
    });
  }
  const shut = () => new Promise(r => { gate = r; });
  function unshut() { const g = gate; gate = null; if (g) g(); }

  /* ---------- the runner ---------- */
  async function run(i, token) {
    for (; i < steps.length; i++) {
      enter(i);
      if (paused) { await shut(); if (token !== epoch) return; }
      watch.go();
      await perform(steps[i], token);
      if (token !== epoch) return;
    }
    finish();
  }
  function enter(i) { idx = i; watch.reset(); pausing = false; const c = capFor(i); caption(c, !!c && c === capStep); ahead(i); ui(true); }
  /* the words on screen: a hold shows its own; a film shows the words of the scene it is travelling to, so the tour is never without text
     (a hold without words, such as the short stop in the gallery between doors, keeps what is already shown) */
  function capFor(i) {
    const s = steps[i];
    if (s.kind === 'hold') return s.cap ? s : capStep;
    for (let k = i + 1; k < Math.min(steps.length, i + 3); k++) if (steps[k].kind === 'hold' && steps[k].cap) return steps[k];
    return capStep;
  }
  async function perform(s, token) {
    if (s.kind === 'hold') {
      const [x, y, z, ms] = s.view;
      if (ms) { await S.lookAt(x, y, z, ms); if (token !== epoch) return; } else S.lookAt(x, y, z, 0);
      if (s.drift) S.rest(s.drift);
      await wait(s.ms);
      return;
    }
    if (paused) { watch.stop(); await shut(); if (token !== epoch) return; watch.go(); }
    if (s.pre) s.pre(); else S.lookAt(.5, .5, 1, s.lead || 250);          // the camera moves alongside the film, never before it
    live = true;
    const ok = await S.play(s.name, { poster: s.poster, end: s.end, ...s.opt });   // resolves on the last frame, or false
    if (token !== epoch) return;
    live = false;
    if (!ok) { S.still(s.end); if (S.reduce) { await wait(900); if (token !== epoch) return; } }   // reduced motion: a picture tour
    if (s.after) s.after();
  }
  function finish() { finished = true; paused = false; pausing = false; idx = steps.length - 1; watch.reset(); watch.acc = steps[idx].dur; ui(true); }
  function ahead(i) {                     // warm the next two films in the visible look, and the next resting pictures in both looks
    const names = [], pics = [];
    for (let k = i; k < steps.length && (names.length < 2 || pics.length < 3); k++) {
      const s = steps[k], p = s.kind === 'film' ? s.end : s.pic;
      if (s.kind === 'film' && names.length < 2 && !names.includes(s.name)) names.push(s.name);
      if (pics.length < 3 && !pics.includes(p)) pics.push(p);
    }
    if (names.length) S.prepare(...names);
    const n = steps[i + 1]; if (steps[i].kind === 'hold' && n && n.kind === 'film' && S.nudge) S.nudge(n.name);   // the next film wakes during the hold (an idle film starts 140-320 ms late)
    for (const p of pics) for (const l of ['day', 'night']) S.image(p, l);
  }
  function place(i) {                     // the picture where step i begins, without a film (used by every jump)
    const s = steps[i], pic = s.kind === 'film' ? s.poster : s.pic;
    S.flash(0);
    if (s.kind === 'hold') S.lookAt(s.view[0], s.view[1], s.view[2], 0); else S.lookAt(.5, .5, 1, 0);
    if (!(S.now.kind === 'still' && S.now.name === pic)) S.still(pic);
  }
  function jump(i) {
    if (!isOpen || !steps.length) return;
    i = Math.max(0, Math.min(steps.length - 1, i | 0));
    const token = ++epoch;
    if (waiter) waiter.end();
    unshut();
    finished = false; pausing = false; live = false; engine = false;
    place(i);
    run(i, token);
  }

  /* ---------- controls ---------- */
  function pause() {
    if (paused || finished || !isOpen) return;
    paused = true;
    const s = steps[idx];
    if (s.kind === 'film' && live) {
      if (S.pause && S.pause()) { engine = true; watch.stop(); } else pausing = true;   // without the engine hook the shot finishes first
    } else { if (waiter) waiter.hold(); watch.stop(); }
    ui(true);
  }
  function resume() {
    if (!paused || !isOpen) return;
    paused = false; pausing = false;
    if (engine) { engine = false; if (S.resume) S.resume(); }
    if (waiter) waiter.run();
    if (steps[idx].kind === 'hold' || live) watch.go();
    unshut();
    ui(true);
  }
  function toggle() { if (finished) { paused = false; jump(0); } else if (paused) resume(); else pause(); }
  function next() {
    if (finished) return;
    const s = steps[idx];
    if (s.kind === 'film' && live && !paused && S.now.name === s.name && !S.now.frozen) S.skip();   // the film runs to its last frame at once
    else if (idx < steps.length - 1) jump(idx + 1);
    else if (waiter) waiter.end();
  }
  function prev() { jump(watch.v > 1500 || finished ? idx : idx - 1); }
  function chapterOf(i) { let c = CH[0] || 0; for (const k of CH) if (k <= i) c = k; return c; }
  function hop(d) {
    const c = chapterOf(idx), n = CH.indexOf(c);
    if (d > 0) { if (n < CH.length - 1) jump(CH[n + 1]); }
    else jump(idx > c || watch.v > 1500 ? c : CH[Math.max(0, n - 1)]);
  }
  const stepAt = t => { let i = 0; while (i < steps.length - 1 && steps[i + 1].at <= t) i++; return i; };
  const seek = f => jump(stepAt(f * total));                 // films cannot start mid-way: a seek lands on the start of that shot or hold
  const clock = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

  /* ---------- what the viewer sees ---------- */
  function say(t) { const s = $('#say'); if (s) s.textContent = t; }
  function caption(s, quiet) {
    if (!s || !s.cap) { capStep = null; el.cap.classList.remove('on', 'swap'); delete root.dataset.tourCap; return; }
    root.dataset.tourCap = 'on';                                             // deepens the veil under the words (tour.css)
    const [k, t, l] = s.cap(Copy[L()]);
    el.kicker.innerHTML = k || ''; el.title.innerHTML = t || ''; el.line.innerHTML = l || ''; el.line.hidden = !l;
    if (!quiet) { el.cap.classList.remove('swap'); void el.cap.offsetWidth; el.cap.classList.add('swap'); if (capStep !== s) say(el.title.textContent); }
    capStep = s; el.cap.classList.add('on');
  }
  function chapters() {
    CH = steps.map((s, i) => (s.ch ? i : -1)).filter(i => i >= 0);
    el.jump.innerHTML = CH.map(i => `<option value="${i}">${steps[i].ch()}</option>`).join('');
    el.ticks.innerHTML = CH.slice(1).map(i => `<i style="left:${(steps[i].at / total * 100).toFixed(2)}%"></i>`).join('');
  }
  function ui(force) {
    if (!isOpen || !steps[idx]) return;
    const s = steps[idx], t = finished ? total : s.at + Math.min(watch.v, s.dur), f = dragging ? scrub : total ? t / total : 0, at = f * total;
    el.fill.style.transform = `scaleX(${f.toFixed(4)})`; el.head.style.left = `${(f * 100).toFixed(3)}%`;
    const mode = finished ? 'again' : paused ? 'play' : 'pause', chi = chapterOf(dragging ? stepAt(at) : idx);
    const k = `${Math.floor(at / 1000)}|${mode}|${pausing}|${chi}|${L()}`;
    if (k === shown && !force) return;
    shown = k;
    el.time.textContent = `${clock(at)} / ${clock(total)}`;
    el.track.setAttribute('aria-valuenow', String(Math.round(f * 100)));
    el.track.setAttribute('aria-valuetext', `${clock(at)} of ${clock(total)}, ${steps[chi].ch()}`);
    el.play.dataset.mode = mode; el.playText.textContent = W()[mode];
    el.note.textContent = pausing ? W().stopping : '';
    if (document.activeElement !== el.jump) el.jump.value = String(chi);
  }
  function tick() {
    cancelAnimationFrame(raf);
    const f = () => {
      raf = 0;
      if (!isOpen) return;
      if (root.dataset.state !== 'tour') { stop(); return; }                  // something else took the site elsewhere
      const b = S.burning;
      if (b && !burning) ahead(idx);                                             // a switch began: with the engine hook the next films load in both looks
      burning = b;
      if (lastLook !== S.look && !b) { lastLook = S.look; ahead(idx); }        // a switch ended: load the next films in the new look
      ui();
      raf = requestAnimationFrame(f);
    };
    raf = requestAnimationFrame(f);
  }

  /* ---------- open and close ---------- */
  function open() {
    if (!site || !el || isOpen || site.busy()) return;
    from = site.here();
    isOpen = true; paused = false; finished = false; hiddenPause = dialogPause = false; dragging = false; shown = '';
    steps = build(); total = steps.reduce((a, s) => a + s.dur, 0); idx = 0;
    chapters(); caption(steps[0], true);
    lastLook = S.look;
    site.show('tour');                    // hides the page's words and hotspots, shows the player, sets #tour, focuses the caption
    tick();
    jump(0);
  }
  function stop() {                       // end the tour and leave the picture as it is (the caller decides what comes next)
    if (!isOpen) return;
    isOpen = false; ++epoch;
    if (waiter) waiter.end();
    unshut();
    paused = engine = pausing = finished = live = dragging = false;
    cancelAnimationFrame(raf); raf = 0;
    caption(null);
  }
  function close() { if (!isOpen) return; const f = from || { state: 'opening' }; stop(); site.land(f.state, f.arg); }
  function words() { if (!isOpen) return; chapters(); caption(capStep, true); ui(true); }

  function create(o) {
    site = o;
    el = { cap: $('#tourCap'), kicker: $('#tourKicker'), title: $('#tourTitle'), line: $('#tourLine'), play: $('#tourPlay'), playText: $('#tourPlay span'),
      track: $('#tourTrack'), fill: $('#tourFill'), head: $('#tourHead'), ticks: $('#tourTicks'), time: $('#tourTime'), jump: $('#tourChapter'), close: $('#tourClose'), note: $('#tourNote') };
    if (Object.values(el).some(e => !e)) { el = null; return { open() {}, close() {}, stop() {}, words() {}, get isOpen() { return false; } }; }
    el.play.addEventListener('click', toggle);
    el.close.addEventListener('click', close);
    el.jump.addEventListener('change', () => { const i = parseInt(el.jump.value, 10); if (Number.isFinite(i)) jump(i); });
    const frac = e => { const r = el.track.getBoundingClientRect(); return Math.min(1, Math.max(0, (e.clientX - r.left) / Math.max(1, r.width))); };
    el.track.addEventListener('pointerdown', e => { if (!isOpen || e.button > 0) return; dragging = true; scrub = frac(e); try { el.track.setPointerCapture(e.pointerId); } catch (x) {} e.preventDefault(); ui(true); });
    el.track.addEventListener('pointermove', e => { if (dragging) { scrub = frac(e); ui(); } });
    el.track.addEventListener('pointerup', () => { if (!dragging) return; dragging = false; seek(scrub); });
    el.track.addEventListener('pointercancel', () => { dragging = false; ui(true); });
    addEventListener('keydown', e => {
      if (!isOpen || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
      const d = $('#contact'); if (d && d.open) return;
      const t = e.target, tag = t && t.tagName, native = t && t.closest && t.closest('button,a,select,input,textarea');
      const take = fn => { e.preventDefault(); fn(); };
      if (e.key === ' ' || e.key === 'Spacebar') { if (!native) take(toggle); }
      else if (e.key === 'k' || e.key === 'K') take(toggle);
      else if (e.key === 'Escape') take(close);
      else if (tag === 'SELECT') return;                                 // arrows, Home and End stay with the chapter list
      else if (e.key === 'ArrowRight') take(() => (e.shiftKey ? hop(1) : next()));
      else if (e.key === 'ArrowLeft') take(() => (e.shiftKey ? hop(-1) : prev()));
      else if (e.key === 'PageDown') take(() => hop(1));
      else if (e.key === 'PageUp') take(() => hop(-1));
      else if (e.key === 'Home') take(() => jump(0));
      else if (e.key === 'End') take(() => jump(CH[CH.length - 1]));
    });
    document.addEventListener('visibilitychange', () => {   // a hidden tab pauses the tour; it carries on when the tab returns
      if (!isOpen) return;
      if (document.hidden) { if (!paused && !finished) { pause(); hiddenPause = true; } }
      else if (hiddenPause) { hiddenPause = false; resume(); }
    });
    const dlg = $('#contact');
    if (dlg) new MutationObserver(() => {                   // the contact window pauses the tour while it is open
      if (!isOpen) return;
      if (dlg.open) { if (!paused && !finished) { pause(); dialogPause = true; } }
      else if (dialogPause) { dialogPause = false; resume(); }
    }).observe(dlg, { attributes: true, attributeFilter: ['open'] });
    return { open, close, stop, words, pause, resume, get paused() { return paused; }, get isOpen() { return isOpen; },
      _debug: () => ({ idx, step: steps[idx] && (steps[idx].name || steps[idx].pic), paused, engine, pausing, finished, live, t: Math.round(steps[idx] ? steps[idx].at + Math.min(watch.v, steps[idx].dur) : 0), total: Math.round(total) }) };
  }
  return { create };
})();
