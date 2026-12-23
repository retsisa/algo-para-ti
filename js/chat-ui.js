/* Interfaz del chat privado: globo 💬, panel, bloqueo con clave, mensajes y llamada.
   Todo el DOM se construye aquí. Los mensajes se pintan SIEMPRE con textContent (nunca innerHTML),
   así que no hay forma de inyectar código a través de un mensaje. */
(function () {
  'use strict';

  const cfg = window.CHAT_CONFIG;
  if (!cfg || cfg.enabled === false) return;
  if (!cfg.firebase || !cfg.firebase.apiKey || !cfg.firebase.projectId) return; // sin configurar: no aparece
  if (!window.isSecureContext || !window.crypto || !window.crypto.subtle) return; // exige HTTPS

  if (!window.ChatCrypto || !window.ChatAPI || !window.ChatCall) return; // faltan archivos: chat-compat.js lo avisará
  const C = window.ChatCrypto;
  const { Api, ChatError, tsMs } = window.ChatAPI;

  const DEFAULT_TEXT = {
    open: 'Abrir chat privado', close: 'Cerrar', lockTitle: 'Nuestro rincón secreto',
    lockHint: 'Escribe la clave que solo tú y ella conocen.', passLabel: 'Clave', unlock: 'Entrar',
    unlocking: 'Abriendo…', show: 'Mostrar clave', hide: 'Ocultar clave',
    whoTitle: '¿Quién eres?', whoHint: 'Se guarda solo en este dispositivo.',
    placeholder: 'Escribe un mensaje…', send: 'Enviar', empty: 'Aún no hay mensajes.\nEscribe el primero 🤍',
    menu: 'Menú', clear: 'Borrar todo el historial', clearAsk: '¿Borrar para siempre todos los mensajes, para los dos?',
    clearDone: 'Historial borrado', switchMe: 'Cambiar quién soy', lockNow: 'Bloquear ahora',
    call: 'Llamar', mute: 'Silenciar', unmute: 'Activar micrófono', hangup: 'Colgar', accept: 'Contestar', decline: 'Rechazar',
    calling: 'Llamando…', connecting: 'Conectando…', connected: 'En llamada', incoming: 'te está llamando',
    today: 'Hoy', yesterday: 'Ayer', failedSend: 'No se pudo enviar. Revisa tu conexión.',
    callNeedsOther: 'Para llamar, la otra persona también debe tener el chat abierto.',
    e: {
      'bad-credentials': 'Esa clave no abre este chat.',
      'too-many': 'Demasiados intentos. Espera unos minutos y vuelve a probar.',
      'disabled': 'Esta cuenta está deshabilitada en Firebase.',
      'bad-config': 'Firebase rechazó la configuración (clave de API o restricciones). Revisa CHAT-SETUP.md.',
      'not-allowed': 'En Firebase falta activar «Correo y contraseña» en Authentication.',
      'network': 'Sin conexión con el servidor.',
      'denied': 'Firebase negó el acceso: revisa que pegaste bien las reglas de Firestore (CHAT-SETUP.md).',
      'no-database': 'No existe la base de datos Firestore. Créala en Firebase (CHAT-SETUP.md).',
      'quota': 'Se alcanzó el límite gratuito de Firebase por hoy. Vuelve a intentarlo más tarde.',
      'server': 'El servidor está con problemas. Reintentando…',
      'auth-error': 'No se pudo iniciar sesión.',
      'default': 'Algo salió mal. Inténtalo otra vez.',
      'mic-denied': 'Permite el micrófono para poder llamar.',
      'no-mic': 'No se encontró ningún micrófono.',
      'mic-error': 'No se pudo usar el micrófono.',
      'no-answer': 'No contestó.', 'remote-decline': 'Rechazó la llamada.', 'remote-busy': 'Está en otra llamada.',
      'failed': 'Se perdió la conexión de la llamada.', 'error': 'No se pudo completar la llamada.'
    },
    missed: 'Llamada perdida', callEnded: 'Llamada terminada'
  };
  const T = Object.assign({}, DEFAULT_TEXT, cfg.text || {});
  T.e = Object.assign({}, DEFAULT_TEXT.e, (cfg.text && cfg.text.e) || {});
  const errText = (code) => T.e[code] || T.e.default;

  const names = Object.assign({ a: 'Yo', b: 'Ella' }, cfg.names || {});
  const reduced = () => (window.App && window.App.reducedMotion) || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const coarse = window.matchMedia('(pointer: coarse)').matches;

  /* ---------- helpers DOM ---------- */
  function el(tag, cls, attrs, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (attrs) for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (text != null) n.textContent = text;
    return n;
  }
  const ICON = {
    chat: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H11l-4.2 3.6c-.5.4-1.3.1-1.3-.6V16A2.5 2.5 0 0 1 4 13.5z"/>',
    lock: '<rect x="5" y="10.5" width="14" height="9.5" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
    send: '<path d="M4 12 20 4l-4.5 16-3.5-6.5z"/><path d="M12 13.5 20 4"/>',
    phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
    hang: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3"/>',
    micoff: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3M4 4l16 16"/>',
    dots: '<circle cx="5" cy="12" r="1.500"/><circle cx="12" cy="12" r="1.500"/><circle cx="19" cy="12" r="1.500"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    eye: '<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="3"/>',
    eyeoff: '<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="3"/><path d="M4 4l16 16"/>'
  };
  function icon(name, size) {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('width', size || 22);
    s.setAttribute('height', size || 22);
    s.setAttribute('fill', name === 'dots' ? 'currentColor' : 'none');
    s.setAttribute('stroke', 'currentColor');
    s.setAttribute('stroke-width', '1.8');
    s.setAttribute('stroke-linecap', 'round');
    s.setAttribute('stroke-linejoin', 'round');
    s.setAttribute('aria-hidden', 'true');
    const tmp = new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg">' + ICON[name] + '</svg>', 'image/svg+xml');
    Array.from(tmp.documentElement.childNodes).forEach((c) => s.appendChild(document.importNode(c, true)));
    return s;
  }
  function btn(cls, label, iconName, size) {
    const b = el('button', cls, { type: 'button', 'aria-label': label, title: label });
    if (iconName) b.appendChild(icon(iconName, size));
    return b;
  }

  /* ---------- estado ---------- */
  const S = {
    api: new Api(cfg),
    ctx: null,            // { email, authPassword, roomId, key } — solo en memoria
    me: null,
    open: false,
    msgs: [],             // { id, from, text, ms, status }
    seen: new Set(),
    msgIds: new Set(),
    cursor: null,
    unread: 0,
    pollTimer: 0,
    pollFails: 0,
    lastActivity: Date.now(),
    lastMsgAt: Date.now(),
    call: null,           // instancia Call
    callMeta: null,       // { cid, peer, dir }
    incoming: null,       // { cid, sdp }
    callDocs: [],
    fails: 0,
    lockedUntil: 0,
    busy: false,
    sceneOk: false
  };
  try { S.me = localStorage.getItem('chat-me'); if (S.me !== 'a' && S.me !== 'b') S.me = null; } catch (e) { S.me = null; }
  const other = () => (S.me === 'a' ? 'b' : 'a');

  /* ---------- construir DOM ---------- */
  const fab = btn('chat-fab is-hidden', T.open, 'chat', 26);
  const badge = el('span', 'chat-fab__badge', { hidden: '' });
  fab.appendChild(badge);

  const panel = el('section', 'chat-panel', { role: 'dialog', 'aria-label': cfg.title || T.lockTitle, 'aria-modal': 'false', hidden: '' });

  /* cabecera */
  const head = el('header', 'chat-head');
  const headLock = el('span', 'chat-head__lock'); headLock.appendChild(icon('lock', 16));
  const headTitle = el('h2', 'chat-head__title', null, cfg.title || 'Nuestro rincón');
  const headTools = el('div', 'chat-head__tools');
  const callBtn = btn('chat-iconbtn', T.call, 'phone', 20); callBtn.hidden = true;
  const menuBtn = btn('chat-iconbtn', T.menu, 'dots', 20); menuBtn.hidden = true;
  const closeBtn = btn('chat-iconbtn', T.close, 'x', 20);
  headTools.append(callBtn, menuBtn, closeBtn);
  head.append(headLock, headTitle, headTools);

  const menu = el('div', 'chat-menu', { role: 'menu', hidden: '' });
  const mClear = el('button', null, { type: 'button', role: 'menuitem' }, T.clear);
  const mWho = el('button', null, { type: 'button', role: 'menuitem' }, T.switchMe);
  const mLock = el('button', null, { type: 'button', role: 'menuitem' }, T.lockNow);
  menu.append(mWho, mClear); // para volver a mostrar «Bloquear ahora», añade mLock aquí
  //menu.append(mWho, mClear, mLock);

  /* vista: bloqueo */
  const vLock = el('form', 'chat-view chat-lock', { autocomplete: 'off', novalidate: '' });
  const lockIcon = el('div', 'chat-lock__icon'); lockIcon.appendChild(icon('lock', 30));
  const lockH = el('h3', 'chat-lock__title', null, T.lockTitle);
  const lockP = el('p', 'chat-lock__hint', null, T.lockHint);
  const passWrap = el('div', 'chat-pass');
  const passIn = el('input', 'chat-pass__in', {
    type: 'password', id: 'chat-pass', name: 'chat-secret', placeholder: T.passLabel, 'aria-label': T.passLabel,
    autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'go', maxlength: '200'
  });
  const eyeBtn = btn('chat-pass__eye', T.show, 'eye', 20);
  passWrap.append(passIn, eyeBtn);
  const lockErr = el('p', 'chat-lock__err', { role: 'alert', 'aria-live': 'assertive' });
  const lockGo = el('button', 'chat-primary', { type: 'submit' }, T.unlock);
  vLock.append(lockIcon, lockH, lockP, passWrap, lockErr, lockGo);

  /* vista: quién soy */
  const vWho = el('div', 'chat-view chat-who', { hidden: '' });
  vWho.append(el('h3', 'chat-lock__title', null, T.whoTitle), el('p', 'chat-lock__hint', null, T.whoHint));
  const whoA = el('button', 'chat-primary chat-who__btn', { type: 'button' }, names.a);
  const whoB = el('button', 'chat-primary chat-who__btn', { type: 'button' }, names.b);
  vWho.append(whoA, whoB);

  /* vista: conversación */
  const vChat = el('div', 'chat-view chat-conv', { hidden: '' });
  const log = el('div', 'chat-log', { role: 'log', 'aria-live': 'polite', 'aria-relevant': 'additions', tabindex: '0' });
  const toast = el('div', 'chat-toast', { role: 'status', hidden: '' });
  const comp = el('form', 'chat-composer', { autocomplete: 'off' });
  const ta = el('textarea', 'chat-composer__in', {
    rows: '1', placeholder: T.placeholder, 'aria-label': T.placeholder, maxlength: String(cfg.maxChars || 1000),
    autocomplete: 'off', autocapitalize: 'sentences', spellcheck: 'true', enterkeyhint: 'send'
  });
  const sendBtn = btn('chat-composer__send', T.send, 'send', 20); sendBtn.type = 'submit';
  const emoBtn = el('button', 'chat-composer__emo', { type: 'button', 'aria-label': 'Emojis', title: 'Emojis', 'aria-expanded': 'false' }, '🙂');
  const emoBox = el('div', 'chat-emoji', { hidden: '', role: 'group', 'aria-label': 'Emojis' });
    Array.from(('❤️ 🩷 💜 💕 💖 💗 💞 💘 💝 😍 🥰 😘 😚 😊 🙂 😉 😁 😄 😂 🤣 🥹 🥺 😭 😢 😅 😌 😴 🤗 🤭 😏 😳 😇 🤩 🥳 😎 🤔 🙄 😋 😜 😝 😔 😞 😩 😤 😡 🙈 🙉 💋 🌹 🌸 🌷 🌺 💐 ✨ ⭐ 🌙 ☀️ 🌈 🔥 🎶 🎵 🍫 🍰 🍓 🍒 ☕ 🧸 🎁 💌 💍 🫶 🤍 👏 🙏 👍 👋 🤝 🫂 💪 🎉 🐶 🐱 🦋 🌻😻').split(' ')).forEach((em) => {
    const b = el('button', null, { type: 'button', 'aria-label': em }, em);
    emoBox.appendChild(b);
  });
  comp.append(emoBtn, ta, sendBtn);
  vChat.append(log, toast, emoBox, comp);

  panel.append(head, menu, vLock, vWho, vChat);

  /* capa de llamadas (fuera del panel, para que se vea aunque esté cerrado) */
  const callLayer = el('div', 'chat-calllayer', { hidden: '' });
  const callCard = el('div', 'chat-callcard', { role: 'alertdialog', 'aria-live': 'assertive' });
  const callAvatar = el('div', 'chat-callcard__avatar'); callAvatar.appendChild(icon('phone', 30));
  const callName = el('div', 'chat-callcard__name');
  const callStatus = el('div', 'chat-callcard__status');
  const callActions = el('div', 'chat-callcard__actions');
  const cAccept = btn('chat-round chat-round--ok', T.accept, 'phone', 26);
  const cDecline = btn('chat-round chat-round--bad', T.decline, 'hang', 26);
  const cMute = btn('chat-round chat-round--soft', T.mute, 'mic', 24);
  const cHang = btn('chat-round chat-round--bad', T.hangup, 'hang', 26);
  callActions.append(cMute, cAccept, cDecline, cHang);
  callCard.append(callAvatar, callName, callStatus, callActions);
  const remoteAudio = el('audio', null, { autoplay: '', playsinline: '' });
  callLayer.append(callCard, remoteAudio);

  document.body.append(fab, panel, callLayer);

  /* ---------- utilidades de UI ---------- */
  function showToast(msg, ms) {
    toast.textContent = msg; toast.hidden = false;
    clearTimeout(showToast.t);
    showToast.t = setTimeout(() => { toast.hidden = true; }, ms || 4000);
  }
  function setView(v) {
    vLock.hidden = v !== 'lock'; vWho.hidden = v !== 'who'; vChat.hidden = v !== 'chat';
    callBtn.hidden = menuBtn.hidden = v !== 'chat' || !(cfg.call && cfg.call.enabled !== false && window.RTCPeerConnection);
    menuBtn.hidden = v !== 'chat';
    headLock.classList.toggle('is-open', v === 'chat');
    menu.hidden = true;
  }
  function setBadge() {
    badge.hidden = S.unread <= 0;
    badge.textContent = S.unread > 9 ? '9+' : String(S.unread);
    fab.setAttribute('aria-label', S.unread > 0 ? T.open + ' (' + S.unread + ')' : T.open);
  }
  function touch() { S.lastActivity = Date.now(); }

  /* ---------- mensajes ---------- */
  const fmtTime = (ms) => new Date(ms).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' });
  function dayLabel(ms) {
    const d = new Date(ms), n = new Date();
    const sd = (x) => x.getFullYear() * 400 + x.getMonth() * 32 + x.getDate();
    if (sd(d) === sd(n)) return T.today;
    const y = new Date(n); y.setDate(n.getDate() - 1);
    if (sd(d) === sd(y)) return T.yesterday;
    return d.toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' });
  }
  function render() {
    const nearBottom = log.scrollHeight - log.scrollTop - log.clientHeight < 80;
    const frag = document.createDocumentFragment();
    if (!S.msgs.length) {
      frag.appendChild(el('p', 'chat-empty', null, T.empty));
    }
    let lastDay = '', lastFrom = null;
    S.msgs.forEach((m) => {
      const day = new Date(m.ms).toDateString();
      if (day !== lastDay) { frag.appendChild(el('div', 'chat-day', null, dayLabel(m.ms))); lastDay = day; lastFrom = null; }
      const mine = m.from === S.me;
      const row = el('div', 'chat-row ' + (mine ? 'is-me' : 'is-them') + (m.from === lastFrom ? ' is-cont' : '') + (m.sys ? ' is-sys' : ''));
      const bub = el('div', 'chat-bubble' + (m.status === 'sending' ? ' is-sending' : '') + (m.status === 'failed' ? ' is-failed' : ''));
      bub.appendChild(el('span', 'chat-bubble__text', null, m.text));
      bub.appendChild(el('span', 'chat-bubble__time', null, fmtTime(m.ms)));
      row.appendChild(bub);
      frag.appendChild(row);
      lastFrom = m.from;
    });
    log.replaceChildren(frag);
    if (nearBottom || S.forceBottom) { log.scrollTop = log.scrollHeight; S.forceBottom = false; }
  }
  function addMsg(m) {
    S.msgs.push(m);
    S.msgs.sort((a, b) => a.ms - b.ms);
    if (S.msgs.length > 500) S.msgs.splice(0, S.msgs.length - 500);
  }

  /* ---------- sincronización ---------- */
  async function sendEvent(obj) {
    const sealed = await C.seal(S.ctx.key, S.ctx.roomId, obj);
    //const exp = Date.now() + (cfg.messageDays || 30) * 86400000;
    const r = await S.api.add(S.ctx.roomId, sealed, null);
    S.seen.add(r.id);
    return r;
  }

  async function ingest(docs, readTime, initial) {
    let changed = false;
    for (const d of docs) {
      if (S.seen.has(d.id)) continue;
      S.seen.add(d.id);
      if (!S.cursor || d.tn > S.cursor) S.cursor = d.tn;
      const p = await C.open(S.ctx.key, S.ctx.roomId, d.iv, d.ct);
      if (!p || typeof p !== 'object') continue;
      if (p.k === 'm' && typeof p.text === 'string' && (p.from === 'a' || p.from === 'b') && typeof p.id === 'string') {
        if (S.msgIds.has(p.id)) continue;
        S.msgIds.add(p.id);
        addMsg({ id: p.id, from: p.from, text: p.text.slice(0, 4000), ms: d.ms, status: 'ok' });
        changed = true;
        if (p.from !== S.me) {
          S.lastMsgAt = Date.now();
          if (!initial && (!S.open || document.hidden)) { S.unread++; setBadge(); }
        }
      } else if (p.k === 'c' && p.from !== S.me && typeof p.cid === 'string') {
        if (readTime - d.ms < 60000 || (S.callMeta && S.callMeta.cid === p.cid)) handleSignal(p);
      }
    }
    if (changed) render();
  }

  async function loadHistory() {
    const r = await S.api.list(S.ctx.roomId, { newestFirst: true, limit: 100 });
    const docs = r.docs.slice().reverse();
    S.cursor = docs.length ? docs[docs.length - 1].tn : new Date(r.readTime - 5000).toISOString();
    S.forceBottom = true;
    await ingest(docs, r.readTime, true);
    render();
  }

  function pollDelay() {
    const base = S.call || S.incoming ? 1000
      : document.hidden ? 20000
      : S.open ? (Date.now() - Math.max(S.lastMsgAt, S.lastActivity) > 120000 ? 6000 : 2500)
      : 7000;
    return Math.min(30000, base * Math.pow(2, Math.min(S.pollFails, 5)));
  }
  function schedulePoll() {
    clearTimeout(S.pollTimer);
    if (!S.ctx) return;
    S.pollTimer = setTimeout(poll, pollDelay());
  }
  async function poll() {
    if (!S.ctx) return;
    const ctx = S.ctx;
    try {
      const r = await S.api.list(ctx.roomId, { after: S.cursor, limit: 300 });
      if (S.ctx !== ctx) return;
      S.pollFails = 0;
      await ingest(r.docs, r.readTime, false);
    } catch (e) {
      if (S.ctx !== ctx) return;
      S.pollFails++;
      if (e instanceof ChatError && (e.code === 'denied' || e.code === 'bad-config' || e.code === 'no-database')) {
        showToast(errText(e.code), 8000);
      }
    }
    schedulePoll();
  }
  function pollSoon() { clearTimeout(S.pollTimer); if (S.ctx) S.pollTimer = setTimeout(poll, 250); }

  /* ---------- abrir / bloquear ---------- */
  async function unlock(pass) {
    const wait = S.lockedUntil - Date.now();
    if (wait > 0) { lockErr.textContent = 'Espera ' + Math.ceil(wait / 1000) + ' s antes de volver a intentarlo.'; return; }
    if (S.busy) return;
    S.busy = true; lockGo.disabled = true; lockGo.textContent = T.unlocking; lockErr.textContent = '';
    try {
      const ctx = await C.derive(pass, cfg);
      await S.api.signIn(ctx.email, ctx.authPassword);
      S.ctx = ctx; S.fails = 0;
      passIn.value = '';
      S.msgs = []; S.seen = new Set(); S.msgIds = new Set(); S.unread = 0; setBadge();
      S.lastActivity = S.lastMsgAt = Date.now();
      await afterUnlock();
    } catch (e) {
      S.api.signOut();
      if (e instanceof ChatError && e.code === 'bad-credentials') {
        S.fails++;
        if (S.fails >= 3) S.lockedUntil = Date.now() + Math.min(300, Math.pow(2, S.fails - 2) * 5) * 1000;
      }
      if (S.ctx) { lock(); }
      lockErr.textContent = e instanceof ChatError ? errText(e.code) : T.e.default;
    } finally {
      S.busy = false; lockGo.disabled = false; lockGo.textContent = T.unlock;
    }
  }
  async function afterUnlock() {
    if (!S.me) { setView('who'); return; }
    setView('chat');
    render();
    try { await loadHistory(); } catch (e) { showToast(errText(e.code), 8000); }
    schedulePoll();
    if (S.open) setTimeout(() => ta.focus(), 50);
  }
  function lock() {
    clearTimeout(S.pollTimer);
    if (S.call) S.call.hangup();
    stopRing();
    S.incoming = null;
    S.ctx = null; S.api.signOut();
    S.msgs = []; S.seen = new Set(); S.msgIds = new Set(); S.cursor = null;
    log.replaceChildren(); ta.value = ''; passIn.value = ''; passIn.type = 'password';
    S.unread = 0; setBadge();
    showCallUI(null);
    setView('lock');
  }

  /* ---------- abrir/cerrar panel ---------- */
  function openPanel() {
    S.open = true; panel.hidden = false;
    requestAnimationFrame(() => panel.classList.add('is-open'));
    fab.classList.add('is-active');
    S.unread = 0; setBadge(); touch();
    layoutViewport();
    if (S.ctx) { setView(S.me ? 'chat' : 'who'); render(); pollSoon(); setTimeout(() => ta.focus({ preventScroll: true }), 120); }
    else setTimeout(() => passIn.focus({ preventScroll: true }), 120);
  }
  function closePanel() {
    S.open = false; panel.classList.remove('is-open'); fab.classList.remove('is-active');
    menu.hidden = true;
    setTimeout(() => { if (!S.open) panel.hidden = true; }, reduced() ? 0 : 280);
    fab.focus({ preventScroll: true });
  }

  /* teclado virtual en móvil */
  function layoutViewport() {
    const vv = window.visualViewport;
    if (!vv || !window.matchMedia('(max-width: 560px)').matches) { panel.style.removeProperty('--vvh'); panel.style.removeProperty('--vvt'); return; }
    panel.style.setProperty('--vvh', vv.height + 'px');
    panel.style.setProperty('--vvt', vv.offsetTop + 'px');
  }
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', layoutViewport);
    window.visualViewport.addEventListener('scroll', layoutViewport);
  }

  /* ---------- llamadas ---------- */
  let ringCtx = null, ringTimer = 0;
  function ringOnce() {
    if (!ringCtx) return;
    const t = ringCtx.currentTime;
    [0, 0.28].forEach((off) => {
      const o = ringCtx.createOscillator(), g = ringCtx.createGain();
      o.type = 'sine'; o.frequency.value = 660;
      g.gain.setValueAtTime(0, t + off); g.gain.linearRampToValueAtTime(0.12, t + off + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + off + 0.22);
      o.connect(g).connect(ringCtx.destination); o.start(t + off); o.stop(t + off + 0.25);
    });
  }
  function startRing() {
    stopRing();
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ringCtx = new AC(); ringCtx.resume && ringCtx.resume();
      ringOnce(); ringTimer = setInterval(() => { ringOnce(); if (navigator.vibrate) navigator.vibrate(200); }, 1800);
    } catch (e) { /* sin sonido */ }
  }
  function stopRing() {
    clearInterval(ringTimer); ringTimer = 0;
    if (ringCtx) { try { ringCtx.close(); } catch (e) { /* nada */ } ringCtx = null; }
  }

  let callTick = 0, callStart = 0;
  function showCallUI(mode, status) {
    clearInterval(callTick);
    if (!mode) { callLayer.hidden = true; callCard.dataset.mode = ''; return; }
    callLayer.hidden = false;
    callCard.dataset.mode = mode;
    callName.textContent = names[mode === 'incoming' && S.incoming ? S.incoming.from : S.callMeta ? S.callMeta.peer : other()] || '';
    callStatus.textContent = status || '';
    cAccept.hidden = mode !== 'incoming';
    cDecline.hidden = mode !== 'incoming';
    cMute.hidden = mode !== 'active';
    cHang.hidden = mode !== 'active';
    cMute.classList.remove('is-on'); cMute.replaceChildren(icon('mic', 24));
    cMute.setAttribute('aria-label', T.mute);
    if (mode === 'active' && callStart) {
      callTick = setInterval(() => {
        const s = Math.floor((Date.now() - callStart) / 1000);
        callStatus.textContent = T.connected + ' · ' + String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
      }, 1000);
    }
  }

  function sysNote(text) {
    addMsg({ id: 'sys' + Date.now(), from: other(), text: '📞 ' + text, ms: Date.now(), status: 'ok', sys: true });
    render();
  }

  function makeCall(cid, role) {
    callStart = 0;
    const call = new window.ChatCall.Call({
      cid, role, rtc: Object.assign({ ringSeconds: cfg.call && cfg.call.ringSeconds }, cfg.call || {}),
      send: async (sig) => {
        if (!S.ctx) return;
        const r = await sendEvent({ k: 'c', cid, from: S.me, type: sig.type, sdp: sig.sdp, ts: Date.now() });
        S.callDocs.push({ id: r.id, ctx: S.ctx });
      },
      onStream: (stream) => { remoteAudio.srcObject = stream; const p = remoteAudio.play(); if (p && p.catch) p.catch(() => {}); },
      onState: (state, info) => {
        if (S.call !== call) return;
        if (state === 'calling') showCallUI('active', T.calling);
        else if (state === 'connecting') showCallUI('active', T.connecting);
        else if (state === 'connected') { callStart = Date.now(); stopRing(); showCallUI('active', T.connected + ' · 00:00'); }
        else if (state === 'ended') {
          stopRing(); remoteAudio.srcObject = null; showCallUI(null);
          const r = info.reason;
          if (S.ctx) {
            if (info.seconds > 0) sysNote(T.callEnded + ' · ' + Math.floor(info.seconds / 60) + ':' + String(info.seconds % 60).padStart(2, '0'));
            else if (r && T.e[r]) { showToast(T.e[r], 5000); if (!S.open) openPanel(); }
          }
          S.call = null; S.callMeta = null; callStart = 0;
          const docs = S.callDocs.splice(0);
          setTimeout(() => {
            docs.forEach((d) => { if (d.ctx === S.ctx && S.ctx) S.api.remove(S.ctx.roomId, [d.id]).catch(() => {}); });
          }, 10000);
        }
      }
    });
    S.call = call;
    S.callMeta = { cid, peer: other() };
    return call;
  }

  function startCall() {
    if (!S.ctx || S.call || S.incoming) return;
    const call = makeCall(C.randomId(12), 'caller');
    showCallUI('active', T.calling);
    startRing();
    pollSoon();
    call.startOutgoing();
    showToast(T.callNeedsOther, 3500);
  }

  function handleSignal(p) {
    if (p.type === 'offer' && typeof p.sdp === 'string') {
      if (S.call || (S.incoming && S.incoming.cid !== p.cid)) {
        S.api.add && sendEvent({ k: 'c', cid: p.cid, from: S.me, type: 'busy', ts: Date.now() }).catch(() => {});
        return;
      }
      if (S.incoming && S.incoming.cid === p.cid) return;
      S.incoming = { cid: p.cid, sdp: p.sdp, from: p.from };
      startRing(); showCallUI('incoming', T.incoming);
      pollSoon();
    } else if (S.call) {
      S.call.onSignal(p);
    } else if (S.incoming && S.incoming.cid === p.cid && p.type === 'hangup') {
      S.incoming = null; stopRing(); showCallUI(null);
      sysNote(T.missed);
    }
  }

  function acceptCall() {
    const inc = S.incoming;
    if (!inc) return;
    S.incoming = null; stopRing();
    const call = makeCall(inc.cid, 'callee');
    S.callMeta.peer = inc.from;
    showCallUI('active', T.connecting);
    call.acceptIncoming(inc.sdp);
  }
  function declineCall() {
    const inc = S.incoming;
    if (!inc) return;
    S.incoming = null; stopRing(); showCallUI(null);
    sendEvent({ k: 'c', cid: inc.cid, from: S.me, type: 'decline', ts: Date.now() }).catch(() => {});
  }

  /* ---------- eventos ---------- */
  fab.addEventListener('click', () => (S.open ? closePanel() : openPanel()));
  closeBtn.addEventListener('click', closePanel);
  panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (!emoBox.hidden) emoToggle(false); else if (!menu.hidden) menu.hidden = true; else closePanel(); } touch(); });
  ['pointerdown', 'keydown', 'input'].forEach((ev) => panel.addEventListener(ev, touch, { passive: true }));

  eyeBtn.addEventListener('click', () => {
    const show = passIn.type === 'password';
    passIn.type = show ? 'text' : 'password';
    eyeBtn.setAttribute('aria-label', show ? T.hide : T.show);
    eyeBtn.replaceChildren(icon(show ? 'eyeoff' : 'eye', 20));
    passIn.focus();
  });
  vLock.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!passIn.value.trim()) { lockErr.textContent = ''; passIn.focus(); return; }
    unlock(passIn.value);
  });

  function chooseMe(who) {
    S.me = who;
    try { localStorage.setItem('chat-me', who); } catch (e) { /* nada */ }
    afterUnlock();
  }
  whoA.addEventListener('click', () => chooseMe('a'));
  whoB.addEventListener('click', () => chooseMe('b'));

  menuBtn.addEventListener('click', () => { menu.hidden = !menu.hidden; });
  document.addEventListener('pointerdown', (e) => { if (!menu.hidden && !menu.contains(e.target) && !menuBtn.contains(e.target)) menu.hidden = true; });
  mLock.addEventListener('click', lock);
  mWho.addEventListener('click', () => { menu.hidden = true; setView('who'); });
  mClear.addEventListener('click', async () => {
    menu.hidden = true;
    if (!window.confirm(T.clearAsk)) return;
    try {
      await S.api.clearAll(S.ctx.roomId);
      S.msgs = []; S.msgIds = new Set(); render(); showToast(T.clearDone);
    } catch (e) { showToast(errText(e.code), 6000); }
  });

  function autoGrow() { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 140) + 'px'; }
  ta.addEventListener('input', autoGrow);
  ta.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !coarse && !e.isComposing) { e.preventDefault(); comp.requestSubmit(); }
  });
  comp.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = ta.value.replace(/\s+$/, '').slice(0, cfg.maxChars || 1000);
    if (!text.trim() || !S.ctx || !S.me) return;
    ta.value = ''; autoGrow(); ta.focus();
    const id = C.randomId(12);
    const m = { id, from: S.me, text, ms: Date.now(), status: 'sending' };
    S.msgIds.add(id); addMsg(m); S.forceBottom = true; render();
    try {
      const r = await sendEvent({ v: 1, k: 'm', id, from: S.me, text, ts: Date.now() });
      m.status = 'ok'; m.ms = tsMs(r.t) || m.ms;
      S.msgs.sort((a, b) => a.ms - b.ms);
      S.lastMsgAt = Date.now();
      render(); pollSoon();
    } catch (err) {
      S.msgs = S.msgs.filter((x) => x !== m); S.msgIds.delete(id);
      render();
      if (!ta.value) { ta.value = text; autoGrow(); }
      showToast(err instanceof ChatError && err.code !== 'network' ? errText(err.code) : T.failedSend, 6000);
    }
  });

  function emoToggle(show) {
    emoBox.hidden = show === undefined ? !emoBox.hidden : !show;
    emoBtn.setAttribute('aria-expanded', String(!emoBox.hidden));
  }
  emoBtn.addEventListener('click', () => emoToggle());
  emoBox.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const em = b.textContent, a = ta.selectionStart == null ? ta.value.length : ta.selectionStart, z = ta.selectionEnd == null ? a : ta.selectionEnd;
    const max = cfg.maxChars || 1000;
    if (ta.value.length - (z - a) + em.length > max) return;
    ta.value = ta.value.slice(0, a) + em + ta.value.slice(z);
    ta.selectionStart = ta.selectionEnd = a + em.length;
    autoGrow(); if (!coarse) ta.focus();
  });
  document.addEventListener('pointerdown', (e) => { if (!emoBox.hidden && !emoBox.contains(e.target) && !emoBtn.contains(e.target)) emoToggle(false); });
  comp.addEventListener('submit', () => emoToggle(false));
  callBtn.addEventListener('click', startCall);
  cAccept.addEventListener('click', acceptCall);
  cDecline.addEventListener('click', declineCall);
  cHang.addEventListener('click', () => { if (S.call) S.call.hangup(); });
  cMute.addEventListener('click', () => {
    const on = !cMute.classList.contains('is-on');
    cMute.classList.toggle('is-on', on);
    cMute.replaceChildren(icon(on ? 'micoff' : 'mic', 24));
    cMute.setAttribute('aria-label', on ? T.unmute : T.mute);
    if (S.call) S.call.mute(on);
  });

  /* visibilidad del globo según la escena */
  function sceneChanged(name) {
    const v = cfg.visibleOn;
    S.sceneOk = v === 'all' || (Array.isArray(v) && v.indexOf(name) !== -1);
    fab.classList.toggle('is-hidden', !S.sceneOk);
  }
  document.addEventListener('scene:enter', (e) => sceneChanged(e.detail && e.detail.name));
  try {
    const cur = window.App && window.App.Scenes && window.App.Scenes.current && window.App.Scenes.current();
    if (cur) sceneChanged(cur);
  } catch (e) { /* nada */ }

  /* autobloqueo */
  setInterval(() => {
    if (!S.ctx || S.call || S.incoming) return;
    const mins = cfg.autoLockMinutes;
    if (mins > 0 && Date.now() - S.lastActivity > mins * 60000) {
      lock();
      if (S.open) lockErr.textContent = 'Se bloqueó por inactividad.';
    }
  }, 10000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && S.ctx) {
      const mins = cfg.autoLockMinutes;
      if (mins > 0 && !S.call && Date.now() - S.lastActivity > mins * 60000) lock();
      else { pollSoon(); if (S.open) S.unread = 0, setBadge(); }
    }
  });
  window.addEventListener('pagehide', () => { if (S.call) S.call.hangup(); });

  setView('lock');
  window.ChatUI = { open: openPanel, lock };
})();
