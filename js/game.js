/* Escena 7 · Mini juego "¿Quieres ser mi novia?"
   - El «Sí» crece cada vez que el «No» se escapa.
   - Tras maxDodges escapes, el «No» se queda quieto y se puede pulsar:
     ella siempre tiene una salida real, con una respuesta amable. */
(function () {
  'use strict';

  const App = window.App;
  const C = window.CONTENT.game;
  const timers = App.createTimers();

  let inner, play, yesWrap, yes, arena, no, msg, count, result, rTitle, rText, rSign, retry, replay;
  let tries = 0;
  let settled = false;
  let lastDodge = 0;

  const max = () => Math.max(1, C.maxDodges || 5);

  function placeNo(x, y) {
    no.style.left = x + 'px';
    no.style.top = y + 'px';
  }

  function centerNo() {
    const aw = arena.clientWidth, ah = arena.clientHeight;
    placeNo((aw - no.offsetWidth) / 2, (ah - no.offsetHeight) / 2);
  }

  function updateCount() {
    count.textContent = tries > 0 ? C.counter + ': ' + tries : '';
  }

  function grow() {
    const k = 1 + tries * 0.1;
    yes.style.transform = 'scale(' + k.toFixed(2) + ')';
    yesWrap.style.paddingBlock = tries * 7 + 'px';
  }

  function settle() {
    settled = true;
    no.textContent = C.settledNo;
    no.classList.add('is-settled');
    msg.textContent = C.settledMsg;
    centerNo();
  }

  function dodge() {
    const now = performance.now();
    if (settled || now - lastDodge < 380) return;
    lastDodge = now;
    tries++;

    const aw = arena.clientWidth, ah = arena.clientHeight;
    const bw = no.offsetWidth, bh = no.offsetHeight;
    const cx = parseFloat(no.style.left) || 0, cy = parseFloat(no.style.top) || 0;
    let x = cx, y = cy;
    for (let i = 0; i < 10; i++) {
      x = App.rand(0, Math.max(0, aw - bw));
      y = App.rand(0, Math.max(0, ah - bh));
      if (Math.hypot(x - cx, y - cy) > Math.min(110, aw / 3)) break;
    }
    placeNo(x, y);
    grow();
    updateCount();

    if (tries >= max()) {
      timers.after(450, settle);
    } else {
      msg.textContent = C.noPhrases[Math.min(tries - 1, C.noPhrases.length - 1)] || '';
      no.textContent = tries >= 3 ? '…no' : C.no;
    }
  }

  function onNo() {
    if (!settled) { dodge(); return; }
    finish(false);
  }

  function finish(accepted) {
    timers.clear();
    play.hidden = true;
    inner.classList.add('is-result');
    result.hidden = false;
    rTitle.textContent = accepted ? C.yesTitle : C.noTitle;
    rText.textContent = accepted ? C.yesText : C.noText;
    rSign.textContent = accepted ? '— ' + C.yesSign + ' 💌' : '';
    rSign.hidden = !accepted;
    retry.hidden = accepted;
    result.classList.remove('is-in');
    App.reflow(result);
    result.classList.add('is-in');
    rTitle.focus({ preventScroll: true });

    if (accepted) {
      const r = yes.getBoundingClientRect();
      const x = r.left + r.width / 2, y = r.top + r.height / 2;
      App.Sky.burst(x, y, 90);
      timers.after(450, () => App.Sky.burst(window.innerWidth * 0.2, window.innerHeight * 0.45, 50));
      timers.after(800, () => App.Sky.burst(window.innerWidth * 0.8, window.innerHeight * 0.4, 50));
      timers.after(1500, () => App.Sky.burst(window.innerWidth * 0.5, window.innerHeight * 0.3, 60));
      App.Sky.setHeartRate(5);
      timers.after(9000, () => App.Sky.setHeartRate(1));
    }
  }

  function reset() {
    timers.clear();
    App.Sky.setHeartRate(1);
    tries = 0;
    settled = false;
    inner.classList.remove('is-result');
    result.hidden = true;
    result.classList.remove('is-in');
    play.hidden = false;
    no.textContent = C.no;
    no.classList.remove('is-settled');
    msg.textContent = '';
    yes.style.transform = '';
    yesWrap.style.paddingBlock = '';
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
    result = document.getElementById('gameResult');
    rTitle = document.getElementById('gameRTitle');
    rText = document.getElementById('gameRText');
    rSign = document.getElementById('gameRSign');
    retry = document.getElementById('gameRetry');
    replay = document.getElementById('gameReplay');

    yes.addEventListener('click', () => finish(true));
    no.addEventListener('click', onNo);
    // en ratón, el «No» huye en cuanto el cursor se acerca (en táctil, al tocarlo)
    no.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') dodge(); });
    retry.addEventListener('click', reset);
    replay.addEventListener('click', () => App.Scenes.go('intro'));
    window.addEventListener('resize', () => { if (!settled && tries === 0) centerNo(); });

    App.Scenes.on('game', reset, () => { timers.clear(); App.Sky.setHeartRate(1); });
  }

  App.modules.push(init);
})();
