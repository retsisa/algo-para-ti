/* Escena 7 · Mini juego "¿Quieres ser mi novia?"
   - El «No» NO tiene límite: en cada intento cambia de texto, se encoge un poco,
     se inclina y salta lejos del dedo o del cursor.
   - El «Sí» crece (hasta donde cabe en pantalla), cambia de texto y empieza a brillar.
   - Hay logros por número de intentos y un contador.
   - Opcional: una salida discreta y amable ("Necesito pensarlo"). */
(function () {
  'use strict';

  const App = window.App;
  const C = window.CONTENT.game;
  const timers = App.createTimers();

  let inner, play, yesWrap, yes, arena, no, msg, count, think;
  let result, rTitle, rText, rExtra, rSign, retry, replay;
  let tries = 0;
  let lastDodge = 0;
  let lastLabel = -1;
  let lastPhrase = -1;

  const reduced = () => App.reducedMotion();

  function buzz(pattern) {
    if (reduced() || !navigator.vibrate) return;
    try { navigator.vibrate(pattern); } catch (e) { /* sin vibración */ }
  }

  function pickDifferent(len, last) {
    if (len < 2) return 0;
    let i;
    do { i = Math.floor(Math.random() * len); } while (i === last);
    return i;
  }

  /* ---------- Posición ---------- */
  function placeNo(x, y) {
    no.style.left = x + 'px';
    no.style.top = y + 'px';
  }

  function centerNo() {
    placeNo((arena.clientWidth - no.offsetWidth) / 2, (arena.clientHeight - no.offsetHeight) / 2);
  }

  function clampNo() {
    const x = parseFloat(no.style.left) || 0;
    const y = parseFloat(no.style.top) || 0;
    placeNo(
      App.clamp(x, 0, Math.max(0, arena.clientWidth - no.offsetWidth)),
      App.clamp(y, 0, Math.max(0, arena.clientHeight - no.offsetHeight))
    );
  }

  /* ---------- «Sí» ---------- */
  function yesLabel() {
    let text = C.yes;
    (C.yesLabels || []).forEach((l) => { if (tries >= l.from) text = l.text; });
    if (yes.textContent !== text) yes.textContent = text;
  }

  function layoutYes() {
    yesLabel();
    const baseW = yes.offsetWidth || 160;
    const baseH = yes.offsetHeight || 56;
    const room = Math.max(baseW, arena.clientWidth || 320);
    const maxK = Math.max(1, Math.min(C.yesMaxScale || 2, room / baseW));
    const k = App.clamp(1 + tries * 0.08, 1, maxK);
    yes.style.transform = 'scale(' + k.toFixed(3) + ')';
    yesWrap.style.paddingBlock = ((k - 1) * baseH) / 2 + 'px';
    yes.classList.toggle('is-hot', tries >= 12);
  }

  /* ---------- Mensajes ---------- */
  function say(text) {
    msg.textContent = text;
  }

  function phraseFor(n) {
    const list = C.noPhrases || [];
    if (!list.length) return '';
    const ordered = Math.min(6, list.length);
    if (n <= ordered) return list[n - 1];
    lastPhrase = pickDifferent(list.length, lastPhrase);
    return list[lastPhrase];
  }

  function updateCount() {
    count.textContent = tries > 0 ? C.counter + ': ' + tries : '';
    const se = C.softExit;
    think.hidden = !(se && se.enabled && tries >= (se.after || 10));
  }

  /* ---------- El «No» huye ---------- */
  function dodge(pt) {
    const now = performance.now();
    if (now - lastDodge < 300) return;
    lastDodge = now;
    tries++;

    // pequeña nube de destellos donde estaba
    if (!reduced()) {
      const o = no.getBoundingClientRect();
      App.Sky.burst(o.left + o.width / 2, o.top + o.height / 2, 7);
    }

    // texto nuevo, distinto al anterior
    const labels = C.noLabels && C.noLabels.length ? C.noLabels : [C.no];
    lastLabel = pickDifferent(labels.length, lastLabel);
    no.textContent = labels[lastLabel];

    // nueva posición: lejos de donde estaba y lo más lejos posible del dedo/cursor
    const ar = arena.getBoundingClientRect();
    const bw = no.offsetWidth, bh = no.offsetHeight;
    const maxX = Math.max(0, ar.width - bw), maxY = Math.max(0, ar.height - bh);
    const cx = parseFloat(no.style.left) || 0, cy = parseFloat(no.style.top) || 0;
    const px = pt ? pt.x - ar.left : null, py = pt ? pt.y - ar.top : null;
    const minMove = Math.min(80, ar.width / 4);
    let best = null, bestScore = -1;
    for (let i = 0; i < 16; i++) {
      const x = App.rand(0, maxX), y = App.rand(0, maxY);
      const moved = Math.hypot(x - cx, y - cy);
      if (moved < minMove) continue;
      const away = px == null ? 0 : Math.hypot(x + bw / 2 - px, y + bh / 2 - py);
      const score = Math.min(moved, 160) + away;
      if (score > bestScore) { bestScore = score; best = [x, y]; }
    }
    if (!best) best = [App.rand(0, maxX), App.rand(0, maxY)];
    placeNo(best[0], best[1]);

    // cada vez más pequeño e inclinado (sin llegar a desaparecer)
    const s = Math.max(0.62, 1 - tries * 0.02);
    no.style.transform = 'rotate(' + App.rand(-9, 9).toFixed(1) + 'deg) scale(' + s.toFixed(2) + ')';

    layoutYes();
    updateCount();
    buzz(12);
    App.Sky.setHeartRate(1 + Math.min(tries / 12, 2.5));

    const ms = C.milestones && C.milestones[tries];
    say(ms || phraseFor(tries));
    if (ms) buzz([20, 40, 20]);
  }

  /* ---------- Resultado ---------- */
  function finish(kind) {
    timers.clear();
    const accepted = kind === 'yes';
    play.hidden = true;
    inner.classList.add('is-result');
    result.hidden = false;

    rTitle.textContent = accepted ? C.yesTitle : C.thinkTitle;
    rText.textContent = accepted ? C.yesText : C.thinkText;
    rExtra.hidden = !accepted;
    rExtra.textContent = accepted ? (tries > 0 ? C.yesTries.replace('{n}', tries) : C.yesFirst) : '';
    rSign.textContent = accepted ? '— ' + C.yesSign + ' 💌' : '';
    rSign.hidden = !accepted;
    retry.hidden = accepted;

    result.classList.remove('is-in');
    App.reflow(result);
    result.classList.add('is-in');
    rTitle.focus({ preventScroll: true });

    if (accepted) {
      const r = yes.getBoundingClientRect();
      App.Sky.burst(r.left + r.width / 2, r.top + r.height / 2, 90);
      timers.after(450, () => App.Sky.burst(window.innerWidth * 0.2, window.innerHeight * 0.45, 50));
      timers.after(800, () => App.Sky.burst(window.innerWidth * 0.8, window.innerHeight * 0.4, 50));
      timers.after(1500, () => App.Sky.burst(window.innerWidth * 0.5, window.innerHeight * 0.3, 60));
      App.Sky.setHeartRate(5);
      timers.after(9000, () => App.Sky.setHeartRate(1));
      buzz([30, 60, 30, 60, 90]);
    } else {
      App.Sky.setHeartRate(1);
    }
  }

  function reset() {
    timers.clear();
    App.Sky.setHeartRate(1);
    tries = 0;
    lastDodge = 0;
    lastLabel = -1;
    lastPhrase = -1;
    inner.classList.remove('is-result');
    result.hidden = true;
    result.classList.remove('is-in');
    play.hidden = false;
    no.textContent = C.no;
    no.style.transform = '';
    yes.textContent = C.yes;
    yes.style.transform = '';
    yes.classList.remove('is-hot');
    yesWrap.style.paddingBlock = '';
    say('');
    updateCount();
    // dos fotogramas: esperar a que la escena sea visible para medir bien
    requestAnimationFrame(() => requestAnimationFrame(centerNo));
  }

  function init() {
    inner = document.querySelector('#scene-game .game__inner');
    play = document.getElementById('gamePlay');
    yesWrap = document.getElementById('gameYesWrap');
    yes = document.getElementById('gameYes');
    arena = document.getElementById('gameArena');
    no = document.getElementById('gameNo');
    msg = document.getElementById('gameMsg');
    count = document.getElementById('gameCount');
    think = document.getElementById('gameThink');
    result = document.getElementById('gameResult');
    rTitle = document.getElementById('gameRTitle');
    rText = document.getElementById('gameRText');
    rExtra = document.getElementById('gameRExtra');
    rSign = document.getElementById('gameRSign');
    retry = document.getElementById('gameRetry');
    replay = document.getElementById('gameReplay');

    think.textContent = (C.softExit && C.softExit.label) || '';

    yes.addEventListener('click', () => finish('yes'));
    think.addEventListener('click', () => finish('think'));
    retry.addEventListener('click', reset);
    replay.addEventListener('click', () => App.Scenes.go('intro'));

    // Táctil: huye en cuanto el dedo toca (o casi toca) el botón, antes de que cuente como toque
    no.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') return;
      e.preventDefault();
      dodge({ x: e.clientX, y: e.clientY });
    });
    arena.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' || e.target === no) return;
      const r = no.getBoundingClientRect();
      if (Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2)) < 60) {
        dodge({ x: e.clientX, y: e.clientY });
      }
    });
    // Ratón: huye cuando el cursor se acerca
    arena.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const r = no.getBoundingClientRect();
      const d = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
      if (d < Math.max(80, r.width * 0.8)) dodge({ x: e.clientX, y: e.clientY });
    });
    // Teclado u otros clics: también se escapa
    no.addEventListener('click', (e) => {
      if (performance.now() - lastDodge < 650) return;
      dodge(e.detail ? { x: e.clientX, y: e.clientY } : null);
    });

    window.addEventListener('resize', () => {
      if (play.hidden) return;
      clampNo();
      layoutYes();
    });

    App.Scenes.on('game', reset, () => { timers.clear(); App.Sky.setHeartRate(1); });
  }

  App.modules.push(init);
})();
