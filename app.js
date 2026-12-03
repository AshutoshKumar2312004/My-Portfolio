/* The journey: opening → flight → story → table → project → walk → gallery ↔ rooms → exit → walk-out → towers ↔ jobs → end card. */
(() => {
  'use strict';
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], root = document.documentElement;
  const S = Stage, C = () => Copy[root.dataset.look === 'night' ? 'night' : 'day'], L = () => (root.dataset.look === 'night' ? 'night' : 'day');
  const courses = new Map(Courses.map(c => [c.id, c])), jobs = new Map(Jobs.map(j => [j.id, j]));
  const isProject = k => Object.prototype.hasOwnProperty.call(Projects, k);   // own keys only: #constructor or #toString is not a project
  let state = 'opening', arg = null, busy = false, hot = null;

  /* ---------- words ---------- */
  const get = p => p.split('.').reduce((o, k) => (o ? o[k] : ''), C());
  function words() {
    $$('[data-t]').forEach(e => { e.innerHTML = get(e.dataset.t) || ''; });
    $('#look span').textContent = C().toggle; $('#look').setAttribute('aria-label', C().toggleAria);
    if (state === 'project') project(); if (state === 'room') room(); if (state === 'job') job(); if (state === 'tour') tour.words(); key = '';
    const tc = document.querySelector('meta[name=theme-color]'); if (tc) tc.content = L() === 'night' ? '#101112' : '#eeebe3';
  }
  function job() {
    const j = jobs.get(arg), i = Jobs.indexOf(j), last = i === Jobs.length - 1, n = L() === 'night';
    $('#job').dataset.k = arg; $('#jKicker').textContent = `${j.n} · ${j.when}`;
    $('#jName').innerHTML = n ? `${j.role}. <em>${j.company}.</em>` : `${j.role}, <em>${j.company}</em>`;
    $('#jLine').textContent = j[L()]; $('#jFacts').innerHTML = j.facts.map(f => `<li>${f}</li>`).join(''); $('#jLegal').textContent = j.legal;
    $('#jNext span').textContent = last ? C().job.finish : `${C().job.next}: ${Jobs[i + 1].short}`;
  }
  function project() {
    const p = Projects[arg]; $('#project').dataset.k = arg;
    $('#pKicker').textContent = `${p.n} · ${p.when}`; $('#pName').textContent = p.name; $('#pBody').textContent = p[L()];
    $('#pSteps').innerHTML = p.steps.map(s => `<li>${s}</li>`).join(''); $('#pTools').textContent = p.tools; $('#pTools').hidden = !p.tools; $('#pOther').textContent = C().common.other;
  }
  function room() {
    const c = courses.get(arg), i = Courses.indexOf(c), n = Courses[(i + 1) % Courses.length];
    $('#rKicker').textContent = `${C().room.done} · ${c.when}`; $('#rName').textContent = c.name; $('#rLine').innerHTML = `${c[L()]}<small>${c.by}</small>`;
    $('#rNext span').textContent = `${C().common.nextDoor}: ${n.short}`;
  }

  /* ---------- state ---------- */
  function show(s, a = null) {
    state = s; arg = a; root.dataset.state = s;
    $$('[data-for]').forEach(e => { e.hidden = e.dataset.for !== s; e.classList.remove('in'); if (!e.hidden) { const add = () => { if (state === s) e.classList.add('in'); }; requestAnimationFrame(() => requestAnimationFrame(add)); setTimeout(add, 160); } });
    const bk = $('#back'); bk.hidden = s === 'opening' || (s === 'moving' && bk.hidden); bk.style.visibility = s === 'moving' ? 'hidden' : '';   // keep its space during moves so the name does not jump
    if (s === 'project') project(); if (s === 'room') room(); if (s === 'job') job();
    spots(); hash();
    const h = $(`[data-for="${s}"] [tabindex]`); if (h && s !== 'opening') h.focus({ preventScroll: true });
    $('#say').textContent = h ? h.textContent : '';
  }
  function hash() {
    const h = state === 'opening' || state === 'moving' ? '' : ['project', 'room', 'job'].includes(state) ? arg : state;
    if (state !== 'moving') try { history.replaceState(null, '', location.pathname + location.search + (h ? '#' + h : '')); } catch (e) {}
  }
  let tourAfter = false;   // Full tour pressed during a film: the tour opens the moment that film ends
  async function move(fn) { if (busy) return; busy = true; hover(null); show('moving'); try { await fn(); } finally { busy = false; if (tourAfter) { tourAfter = false; setTimeout(() => tour.open(), 0); } } }

  const FR = document.getElementById('frame') || document.documentElement;          // the picture area between the cinematic bars
  const FW = () => FR.clientWidth || innerWidth, FH = () => FR.clientHeight || innerHeight;
  const tall = () => FH() > FW(), wide = () => FW() / FH() > 1.9;
  const onBench = () => S.now.name === 'bench' || (S.now.name === 'flight' && S.now.over);
  const bench = () => { if (!onBench()) S.still('bench'); };
  const doorX = id => { const d = Doors[Courses.findIndex(c => c.id === id)]; return (d[0][0] + d[1][0]) / 2; };
  async function film(name, poster, end, opt = {}) { const ok = await S.play(name, { poster, end, ...opt }); if (!ok) S.still(end); return ok; }
  const seeStory = (ms, out) => { S.lookAt(.5, wide() ? .7 : .5, 1, ms, out); S.rest(.012); };
  async function into(id) {
    const name = `${id}-in`, nx = Courses[(Courses.findIndex(c => c.id === id) + 1) % Courses.length].id;
    if (tall()) { S.lookAt(doorX(id), .5, 1, 200, true); setTimeout(() => { if (S.now.name === name && !S.now.frozen) S.lookAt(.5, .5, 1, 1400); }, 200); }   // no one-frame jump to the door
    else S.lookAt(.5, .5, 1, 400);
    const p = film(name, 'gallery', id);
    S.prepare(`${id}-out`, `${nx}-in`);          // Back to the doors and Next door buffer while the door opens
    await p; S.rest(.02); cur = id; show('room', id);
  }
  let cur = null, curJob = null;
  const warm = () => S.prepare(...Courses.map(c => `${c.id}-in`), 'exit', 'reveal');   // all five doors buffer on arrival, not on hover
  const towerX = id => { const t = Towers[Jobs.findIndex(j => j.id === id)].poly; return t.reduce((s, p) => s + p[0], 0) / t.length; };
  async function inside(id) {          // fly in through that building's window
    const j = jobs.get(id), i = Jobs.indexOf(j), nx = Jobs[i + 1];
    if (tall()) { S.lookAt(towerX(id), .5, 1, 0); S.lookAt(.5, .5, 1, 1200); } else S.lookAt(.5, .5, 1, 400);
    await film(`${j.film}-in`, 'towers', j.film); S.rest(.012); curJob = id; show('job', id); S.prepare(`${j.film}-out`, nx ? `${nx.film}-in` : 'endcard');
  }
  async function ending() { S.lookAt(.5, .5, 1, 300); await film('endcard', 'towers', 'endcard'); S.rest(.006); show('end'); }
  const BUILDINGS = ['t1-in', 't2-in', 't3-in', 'endcard'];   // what the buildings view can start: three buildings and Skip to contact (pool of 4 plus the shot on screen)
  const go = {
    opening() { S.lookAt(.5, .5, 1, state === 'opening' ? 0 : 300, true); S.first('flight', 'opening'); show('opening'); S.prepare('flight', 'walk'); },
    flight: () => move(async () => { S.lookAt(.5, .5, 1, 0); await film('flight', 'opening', 'bench'); seeStory(700); show('story'); S.prepare('walk'); }),
    story() { bench(); seeStory(700, true); show('story'); S.prepare('walk'); },
    table() { bench(); S.lookAt(tall() ? .34 : .5, .46, 1, 800, true); show('table'); S.prepare('walk'); },
    project(k) { if (!isProject(k)) return; hover(null); bench(); const v = Projects[k].view; if (tall()) S.lookAt(k === 'ir' ? .33 : .655, .6, 1.15, 1000, true); else S.lookAt(v[0], v[1], v[2], 1100, true); show('project', k); S.prepare('walk'); },   // every way onto a project page (board, deep link, tour Close) warms Next phase
    /* the film starts in the same frame as the click; the camera comes back to the middle alongside it */
    walk() { const ms = state === 'project' || tall() || wide() ? 600 : 300; return move(async () => { bench(); S.lookAt(.5, .5, 1, ms); await film('walk', 'bench', 'gallery'); S.rest(.008); show('gallery'); warm(); }); },
    gallery() { S.flash(0); S.lookAt(.5, .5, 1, 500); S.still('gallery', { drift: .008 }); show('gallery'); warm(); },
    enter: id => move(() => into(id)),
    leave: next => move(async () => { const id = cur; S.prepare(`${id}-out`, ...(next ? [`${next}-in`] : [])); if (next) S.nudge(`${next}-in`);   // Next door: the next door film wakes while this one plays
      S.lookAt(.5, .5, 1, 350); await film(`${id}-out`, id, 'gallery'); if (next) await into(next); else { S.rest(.008); show('gallery'); warm(); } }),
    /* the exit flash opens onto the park: the walk-out film starts inside the same white (Daylight) or black (Midnight) */
    exit: () => move(async () => { S.prepare('exit', 'reveal'); S.lookAt(.5, .5, 1, 400); await film('exit', 'gallery', 'gallery', { flash: 1.15 }); S.flash(1); S.prepare('reveal', 't1-in');
      await film('reveal', 'flash', 'towers', { fadeFlash: .35 }); S.flash(0); S.rest(.006); show('towers'); S.prepare(...BUILDINGS); }),
    towers() { S.flash(0); S.lookAt(.5, .5, 1, 400); S.still('towers', { drift: .006 }); show('towers'); S.prepare(...BUILDINGS); },
    inside: id => move(() => inside(id)),
    /* Back (no next) leads to the buildings, so their films stay warm; the end card only loads when it is next */
    out: next => move(async () => { const j = jobs.get(curJob); S.prepare(`${j.film}-out`, ...(next === 'end' ? ['endcard'] : jobs.has(next) ? [`${jobs.get(next).film}-in`] : ['t1-in', 't2-in', 't3-in'])); S.lookAt(.5, .5, 1, 300);
      await film(`${j.film}-out`, j.film, 'towers'); if (next === 'end') await ending(); else if (next) await inside(next); else { S.rest(.006); show('towers'); S.prepare(...BUILDINGS); } }),
    finish: () => (state === 'job' ? go.out('end') : move(ending)),
    end() { S.flash(0); S.still('endcard', { drift: .006 }); show('end'); }
  };
  /* a resting place without a film: where the tour's Close returns to */
  function land(s, a) {
    S.flash(0);
    if (s === 'room' && courses.has(a)) { cur = a; S.lookAt(.5, .5, 1, 0); S.still(a); S.rest(.02); show('room', a); S.prepare(`${a}-out`); }
    else if (s === 'job' && jobs.has(a)) { const j = jobs.get(a); curJob = a; S.lookAt(.5, .5, 1, 0); S.still(j.film); S.rest(.012); show('job', a); S.prepare(`${j.film}-out`); }
    else if (s === 'project' && isProject(a)) { S.lookAt(.5, .5, 1, 0); S.still('bench'); go.project(a); }
    else if (['story', 'table', 'gallery', 'towers', 'end'].includes(s)) go[s]();
    else go.opening();
  }
  const tour = Tour.create({ show, land, here: () => ({ state, arg }), busy: () => busy });
  /* ---------- hotspots: boards and doors, always glued to the film ---------- */
  const NS = 'http://www.w3.org/2000/svg', marks = $('#marks'), box = $('#spots');
  function spots() {
    key = ''; marks.innerHTML = ''; box.innerHTML = ''; $('#chips').innerHTML = '';
    if (state === 'table') for (const k of ['ir', 'water']) {
      const p = document.createElementNS(NS, 'path'); p.dataset.k = k; p.setAttribute('fill-rule', 'evenodd'); marks.append(p);
      const b = button(`<i>${Projects[k].n}</i>${Projects[k].name}`, `${Projects[k].name}, ${Projects[k].when}. Open`, () => go.project(k)); b.className = 'tag board'; b.dataset.k = k; hook(b, k); hook(p, k); p.addEventListener('click', () => go.project(k)); box.append(b);
    }
    if (state === 'gallery') Courses.forEach((c, i) => {
      const p = document.createElementNS(NS, 'path'); p.dataset.k = c.id; p.classList.add('door'); marks.append(p);
      const b = button(`<i>${i + 1}</i>${c.short}`, `${c.name}. Open the door`, () => go.enter(c.id)); b.className = 'tag doorTag'; b.dataset.k = c.id; hook(b, c.id); hook(p, c.id); p.addEventListener('click', () => go.enter(c.id)); box.append(b);
    });
    if (state === 'towers') {
      /* the hover outline's stroke fades out above the words and Skip (place() moves the gradient) */
      marks.innerHTML = `<defs>${Jobs.map((j, i) => `<linearGradient id="twLine${i}" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-opacity="0"/><stop offset="0" stop-opacity="1"/><stop offset=".8" stop-opacity="1"/><stop offset="1" stop-opacity="0"/></linearGradient>`).join('')}</defs>`;
      Jobs.forEach((j, i) => {
        const p = document.createElementNS(NS, 'path'); p.dataset.k = j.id; p.classList.add('tower'); p.style.stroke = `url(#twLine${i})`; marks.append(p);
        const b = button(`<i>${j.n}</i>${j.short}`, `${j.role} at ${j.company}, ${j.when}. Go inside`, () => go.inside(j.id)); b.className = 'tag towerTag'; b.dataset.k = j.id; hook(b, j.id); hook(p, j.id); p.addEventListener('click', () => go.inside(j.id)); box.append(b);
      });
    }
    if (state === 'project') Projects[arg].chips.forEach(([t], i) => { const d = document.createElement('div'); d.className = 'chip'; d.style.setProperty('--i', i); d.innerHTML = `<svg><line/><circle r="4"/></svg><span>${t}</span>`; $('#chips').append(d); });
    place(); S.onframe.delete(place); if (['table', 'gallery', 'project', 'towers'].includes(state)) { S.onframe.add(place); S.wake(); }
  }
  function button(html, label, fn) { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = html; b.setAttribute('aria-label', label); b.addEventListener('click', fn); return b; }
  function hook(el, k) {
    const warmUp = () => { if (state === 'gallery') S.nudge(`${k}-in`); if (state === 'towers' && jobs.has(k)) S.nudge(`${jobs.get(k).film}-in`); };   // this one first, the others stay warm
    el.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { hover(k); warmUp(); } });
    el.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') hover(null); });
    el.addEventListener('pointerdown', () => { hover(k); warmUp(); });
    el.addEventListener('focus', () => { hover(k); warmUp(); }); el.addEventListener('blur', () => hover(null));
  }
  function hover(k) { hot = k; for (const e of [...marks.children, ...box.children]) e.classList.toggle('hot', e.dataset.k === k); }
  const poly = (a) => a.map((p, i) => { const s = S.toScreen(p[0], p[1]); return `${i ? 'L' : 'M'}${s.x.toFixed(1)} ${s.y.toFixed(1)}`; }).join('') + 'Z';
  /* a closed centripetal Catmull-Rom curve through the outline points, as cubic Béziers: smooth, no corners, never loops or overshoots */
  function smooth(a) {
    const p = a.map(q => S.toScreen(q[0], q[1])), n = p.length, f = v => v.toFixed(1);
    let d = `M${f(p[0].x)} ${f(p[0].y)}`;
    for (let i = 0; i < n; i++) {
      const p0 = p[(i + n - 1) % n], p1 = p[i], p2 = p[(i + 1) % n], p3 = p[(i + 2) % n];
      const d1 = Math.max(.01, Math.hypot(p1.x - p0.x, p1.y - p0.y)), d2 = Math.max(.01, Math.hypot(p2.x - p1.x, p2.y - p1.y)), d3 = Math.max(.01, Math.hypot(p3.x - p2.x, p3.y - p2.y));
      const r1 = Math.sqrt(d1), r2 = Math.sqrt(d2), r3 = Math.sqrt(d3), A = 2 * d1 + 3 * r1 * r2 + d2, B = 2 * d3 + 3 * r3 * r2 + d2, ka = 3 * r1 * (r1 + r2), kb = 3 * r3 * (r3 + r2);
      d += `C${f((d1 * p2.x - d2 * p0.x + A * p1.x) / ka)} ${f((d1 * p2.y - d2 * p0.y + A * p1.y) / ka)} ${f((d3 * p1.x - d2 * p3.x + B * p2.x) / kb)} ${f((d3 * p1.y - d2 * p3.y + B * p2.y) / kb)} ${f(p2.x)} ${f(p2.y)}`;
    }
    return d + 'Z';
  }
  let key = '', tw = null;
  function place() {
    const a = S.toScreen(0, 0), b = S.toScreen(1, 1), k = `${state}${arg}${a.x.toFixed(1)},${a.y.toFixed(1)},${b.x.toFixed(1)},${b.y.toFixed(1)}`; if (k === key && marks.dataset.s === state + box.children.length) return;
    const fresh = key === ''; key = k; marks.dataset.s = state + box.children.length;   // fresh: words, fonts or the page changed since the last layout
    if (state === 'table') for (const p of marks.children) {
      const m = EngineeringFilm.projects[p.dataset.k]; p.setAttribute('d', [...m.outline, ...(m.holes || [])].map(poly).join(''));
      const tag = box.querySelector(`[data-k=${p.dataset.k}]`), c = p.dataset.k === 'ir' ? [.335, .64] : [.70, .70], s = S.toScreen(...c), w = tag.offsetWidth / 2 + 8; s.x = Math.min(FW() - w, Math.max(w, s.x));
      s.y = Math.min(s.y, FH() - tag.offsetHeight - 26); pos(tag, s);   // a short frame crops the board's foot: the tag stays inside the frame, clear of the AI line
    }
    if (state === 'gallery') {
      const p = tall(), n = $('#nextPhase').offsetTop, g = $('#gallery').offsetTop, lim = p ? n - 52 : Math.min(n, $('#gallery').offsetHeight > 4 ? g : n) - 52;
      /* each name sits on the foot of its own door (inside the leaf, so a tap on it is a tap on the door), never below the threshold */
      Doors.forEach((d, i) => { marks.children[i].setAttribute('d', poly(d)); const tag = box.children[i], s = S.toScreen((d[2][0] + d[3][0]) / 2, d[2][1]); if (p) s.x = (i + .5) * FW() / 5; s.y = Math.min(s.y - (tag ? tag.offsetHeight : 44) - 6, lim); pos(tag, s); });
    }
    if (state === 'towers') {
      const ps = marks.querySelectorAll('path.tower'), tags = [...box.children], ty = Towers[0].tag[1];
      Towers.forEach((t, i) => { if (ps[i]) ps[i].setAttribute('d', smooth(t.poly)); });
      /* measured once per size, look and text (not per frame): the words' and Skip's tops from their CSS boxes (their rects move during the entrance) */
      const sz = `${L()}${FW()}x${FH()}`;
      if (fresh || !tw || tw.sz !== sz) {
        const fr = FR.getBoundingClientRect(), above = el => FH() - parseFloat(getComputedStyle(el).bottom) - el.offsetHeight, cp = $('#towers');
        const cTop = above(cp), kTop = above($('#twFinish')), low = cTop > FH() / 2, hb = $('header').getBoundingClientRect().bottom - fr.top;
        tags.forEach(t => (t.style.width = ''));
        const ws = tags.map(t => t.offsetWidth), w = Math.max(0, ...ws), xs = Towers.map(t => S.toScreen(t.tag[0], ty).x), gap = Math.min(...xs.slice(1).map((x, i) => x - xs[i]));
        if (tags.length && gap >= w + 14) tags.forEach(t => (t.style.width = `${w}px`));   // one size for all three where they fit side by side
        const hh = tags.length ? tags[0].offsetHeight / 2 : 22;
        /* a building whose outline would run behind the header's wordmark or links fades in under the header row */
        const hx = [$('header .wordmark'), $('header .tools')].map(e => e.getBoundingClientRect()).filter(r => r.width).map(r => [r.left - fr.left - 12, r.right - fr.left + 12]);
        const under = Towers.map(t => { const xs2 = t.poly.filter(q => q[1] < .45).map(q => S.toScreen(q[0], q[1]).x), l = Math.min(...xs2), r = Math.max(...xs2); return hx.some(([a, b]) => l < b && r > a); });
        tw = { sz, hb, under, hw: tags.map(t => t.offsetWidth / 2 + 6), lo: (low ? hb : Math.max(hb, cTop + cp.offsetHeight)) + 14 + hh, hi: (low ? Math.min(cTop, kTop) : kTop) - 14 - hh, fade: Math.min(low ? cTop : FH(), kTop) - 12 };
      }
      /* each outline fades out before it reaches the words and Skip, and (where it would pass behind the header) fades in under the header row; stops in frame px */
      marks.querySelectorAll('linearGradient').forEach((g, i) => {
        const end = tw.fade, out = end - Math.max(56, FH() * .24), a = tw.under[i] ? Math.max(0, tw.hb - 10) : 0, b = tw.under[i] ? Math.min(out, tw.hb + 16) : 0;
        g.setAttribute('y2', end.toFixed(1));
        [a, b, out, end].forEach((y, k) => g.children[k] && g.children[k].setAttribute('offset', Math.max(0, Math.min(1, y / end)).toFixed(4)));
      });
      /* three tags on one line: each centred on its building's axis, all at the same height, between the header and the words */
      const y = Math.max(tw.lo, Math.min(tw.hi, S.toScreen(.5, ty).y));
      tags.forEach((t, i) => { const hw = tw.hw[i] || 0, x = Math.min(FW() - hw, Math.max(hw, S.toScreen(Towers[i].tag[0], ty).x)); t.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`; });
    }
    if (state === 'project') {
      /* the words' own boxes (not the whole section), in frame coordinates: a label never sits on them */
      const fr = FR.getBoundingClientRect(), words = [...$('#project').children].map(k => k.getBoundingClientRect()).filter(r => r.width > 0 && r.height > 0)
        .map(r => ({ l: r.left - fr.left - 10, r: r.right - fr.left + 10, t: r.top - fr.top - 10, b: r.bottom - fr.top + 10 }));
      const hits = (b) => words.some(w => !(b.r < w.l || b.l > w.r || b.b < w.t || b.t > w.b));
      [...$('#chips').children].forEach((el, i) => {
        const [, x, y, dx, dy] = Projects[arg].chips[i], s = S.toScreen(x, y), z = Projects[arg].view[2], e = S.toScreen(x + dx / z * 1.15, y + dy / z * 1.15), hw = el.lastChild.offsetWidth / 2 + 8, hh = el.lastChild.offsetHeight / 2 + 8, L1 = el.querySelector('line'), c = el.querySelector('circle'), t = el.querySelector('span'); e.x = Math.min(FW() - hw, Math.max(hw, e.x)); e.y = Math.min(FH() - hh - 24, Math.max(hh + 56, e.y));
        L1.setAttribute('x1', s.x); L1.setAttribute('y1', s.y); L1.setAttribute('x2', e.x); L1.setAttribute('y2', e.y); c.setAttribute('cx', s.x); c.setAttribute('cy', s.y); t.style.transform = `translate(${e.x}px,${e.y}px) translate(-50%,-50%)`;
        /* a label shows only when the part it points at is in the picture (not under the header) and neither it nor its point covers the words */
        const seen = s.x > 12 && s.x < FW() - 12 && s.y > 64 && s.y < FH() - 12;
        const clear = !hits({ l: e.x - hw, r: e.x + hw, t: e.y - hh, b: e.y + hh }) && !hits({ l: s.x - 6, r: s.x + 6, t: s.y - 6, b: s.y + 6 });
        el.style.visibility = seen && clear ? '' : 'hidden';
      });
    }
  }
  function pos(el, s) { if (el) el.style.transform = `translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px) translate(-50%,0)`; }

  /* ---------- swipe along the film on tall phones ---------- */
  let sx = null, moved = 0;
  addEventListener('pointerdown', e => { sx = tall() && ['table', 'gallery', 'towers'].includes(state) ? e.clientX : null; moved = 0; });
  addEventListener('pointermove', e => { if (sx === null) return; const d = e.clientX - sx; moved += Math.abs(d); sx = e.clientX; S.pan(d / FW()); }, { passive: true });
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => { sx = null; });
  addEventListener('click', e => { if (moved > 12) { e.stopPropagation(); e.preventDefault(); moved = 0; } }, true);

  /* ---------- buttons ---------- */
  const on = (id, fn) => $(id).addEventListener('click', fn);
  on('#explore', go.flight); on('#hire', contact); on('#showProjects', go.table); on('#tableNext', go.walk); on('#pNext', go.walk);
  on('#pOther', () => go.project(arg === 'ir' ? 'water' : 'ir')); on('#nextPhase', go.exit); on('#rBack', () => go.leave()); on('#rNext', () => { const i = Courses.findIndex(c => c.id === arg); go.leave(Courses[(i + 1) % 5].id); });
  on('#endDoors', () => go.towers()); on('#endAgain', () => { if (!busy) go.opening(); }); on('#contactBtn', contact); on('#skip', () => S.skip()); on('#home', () => { if (state === 'tour') tour.stop(); if (!busy) go.opening(); });
  const openTour = () => { if (busy) tourAfter = true; else tour.open(); };
  on('#tourBtn', openTour); on('#tourOpen', openTour);
  on('#twFinish', () => go.finish()); on('#jBack', () => go.out()); on('#jNext', () => { const i = Jobs.findIndex(j => j.id === arg); go.out(Jobs[i + 1] ? Jobs[i + 1].id : 'end'); });
  on('#endCopy', e => copyText($('#endMail').textContent, e.currentTarget, C().end.copy, C().end.copied));
  on('#back', back);
  /* the film a button starts wakes as the pointer or focus reaches it (an idle film otherwise takes 140-320 ms to start; see Stage.nudge) */
  const outOf = () => (state === 'room' && cur ? `${cur}-out` : state === 'job' && jobs.has(curJob) ? `${jobs.get(curJob).film}-out` : null);
  const starts = { '#explore': () => state === 'opening' && 'flight', '#tableNext': () => 'walk', '#pNext': () => 'walk', '#nextPhase': () => 'exit',
    '#rBack': outOf, '#rNext': outOf, '#jBack': outOf, '#jNext': outOf, '#back': outOf, '#twFinish': () => state === 'towers' && 'endcard' };
  for (const [sel, f] of Object.entries(starts)) { const w = () => { const n = !busy && f(); if (n) S.nudge(n); }; for (const t of ['pointerenter', 'pointerdown', 'focus']) $(sel).addEventListener(t, w); }
  function back() {
    if (busy) return;
    ({ story: go.opening, table: go.story, project: go.table, gallery: go.table, room: () => go.leave(), towers: go.gallery, job: () => go.out(), end: go.towers, tour: () => tour.close() }[state] || (() => {}))();
  }
  async function copyText(t, btn, label, done) {
    let ok = false; try { await navigator.clipboard.writeText(t); ok = true; } catch (x) { const r = document.createRange(); r.selectNodeContents(btn.previousElementSibling); const s = getSelection(); s.removeAllRanges(); s.addRange(r); try { ok = document.execCommand('copy'); } catch (y) {} }
    if (ok) { btn.textContent = done; setTimeout(() => (btn.textContent = label), 1600); }
  }
  function contact() { $('#contact').showModal(); }
  on('#contact .close', () => $('#contact').close()); $('#contact').addEventListener('click', e => { if (e.target === e.currentTarget) e.currentTarget.close(); });
  on('#copyMail', async e => { const t = $('#mail').textContent; let ok = false; try { await navigator.clipboard.writeText(t); ok = true; } catch (x) { const r = document.createRange(); r.selectNodeContents($('#mail')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); try { ok = document.execCommand('copy'); } catch (y) {} } if (ok) { e.target.textContent = 'Copied'; setTimeout(() => (e.target.textContent = 'Copy'), 1600); } });
  addEventListener('keydown', e => { if (e.defaultPrevented || state === 'tour') return; if (e.key === 'Escape' && !$('#contact').open) { if (state === 'moving') S.skip(); else back(); } });

  on('#look', async () => {
    if (S.burning) return;
    const to = S.look === 'day' ? 'night' : 'day', r = $('#look').getBoundingClientRect(), fr = FR.getBoundingClientRect();
    try { localStorage.setItem('look', to); } catch (e) {}
    $('#look').setAttribute('aria-disabled', 'true');   // not `disabled`: that drops keyboard focus to <body>; S.burning above ignores clicks meanwhile
    try { await S.burn(to, [(r.left + r.width / 2 - fr.left) / fr.width, 1 - (r.top + r.height / 2 - fr.top) / fr.height], l => { root.dataset.look = l; words(); }); }
    finally { $('#look').removeAttribute('aria-disabled'); }
  });

  /* ---------- phones held upright: ask for landscape and keep their place (a playing film or tour waits on its frame) ---------- */
  const phone = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600;
  const upright = matchMedia('(orientation: portrait)');
  let locked = false, heldFilm = false, heldTour = false;
  function orient() {
    const lock = phone && upright.matches;
    if (lock === locked) return; locked = lock;
    root.classList.toggle('portrait-lock', lock); FR.inert = lock;
    if (lock) {
      heldTour = !!(tour.isOpen && !tour.paused); if (heldTour) tour.pause();
      heldFilm = !heldTour && !!(S.pause && S.pause());
    } else {
      if (heldTour) tour.resume(); else if (heldFilm) S.resume();
      heldTour = heldFilm = false; key = ''; S.wake();
    }
  }
  if (upright.addEventListener) upright.addEventListener('change', orient); else upright.addListener(orient);
  addEventListener('orientationchange', orient); addEventListener('resize', orient);
  orient();

  /* ---------- start ---------- */
  words(); document.fonts && document.fonts.ready.then(() => { key = ''; S.wake(); }); for (const l of ['day', 'night']) { S.image('opening', l); S.image('bench', l); S.image('gallery', l); }
  const h = location.hash.slice(1);
  if (isProject(h)) { S.still('bench'); go.project(h); } else if (courses.has(h)) { cur = h; S.still(h); S.rest(.02); show('room', h); S.prepare(`${h}-out`); }
  else if (jobs.has(h)) { const j = jobs.get(h); curJob = h; S.still(j.film); S.rest(.012); show('job', h); S.prepare(`${j.film}-out`); }
  else if (['story', 'table', 'gallery', 'towers', 'end'].includes(h)) go[h](); else if (h === 'tour') { go.opening(); tour.open(); } else go.opening();
  window.__site = { go, tour, land, get state() { return state; }, get arg() { return arg; }, get busy() { return busy; } };
})();
