/* Asistente de configuración del chat (se usa una sola vez). */
(function () {
  'use strict';
  const cfg = window.CHAT_CONFIG || {};
  const C = window.ChatCrypto, { Api, ChatError } = window.ChatAPI;
  const $ = (id) => document.getElementById(id);
  let ctx = null;

  function li(parent, cls, text) {
    const n = document.createElement('li'); n.className = cls; n.textContent = text; parent.appendChild(n); return n;
  }

  /* estado de la configuración */
  const st = $('cfgStatus');
  const fb = cfg.firebase || {};
  li(st, fb.apiKey ? 'ok' : 'bad', fb.apiKey ? 'apiKey puesta en js/chat-config.js' : 'Falta la apiKey en js/chat-config.js');
  li(st, fb.projectId ? 'ok' : 'bad', fb.projectId ? 'projectId puesto' : 'Falta el projectId en js/chat-config.js');
  const defSalt = !cfg.salt || cfg.salt === 'cambia-esto-por-una-frase-tuya';
  li(st, defSalt ? 'warn' : 'ok', defSalt ? 'Cambia "salt" en js/chat-config.js por una frase tuya ANTES de crear la cuenta' : 'salt personalizado');
  li(st, window.isSecureContext && window.crypto && window.crypto.subtle ? 'ok' : 'bad',
    window.isSecureContext ? 'Cifrado del navegador disponible' : 'Necesitas abrir esta página con https:// (o localhost)');
  $('minLen').textContent = cfg.minPassphrase || 12;

  const p1 = $('p1'), p2 = $('p2');
  const labels = ['Muy débil', 'Débil', 'Aceptable', 'Buena', 'Excelente'];
  p1.addEventListener('input', () => {
    const s = p1.value ? C.strength(p1.value) : 0;
    document.querySelector('.meter').dataset.s = p1.value ? Math.max(1, s) : 0;
    $('strengthTxt').textContent = p1.value ? labels[s] + (s < 3 ? ' — alárgala y mezcla palabras, números y símbolos.' : '') : '';
  });
  $('showp').addEventListener('change', (e) => { p1.type = p2.type = e.target.checked ? 'text' : 'password'; });

  function rulesFor(email, room) {
    return [
      "rules_version = '2';",
      'service cloud.firestore {',
      '  match /databases/{database}/documents {',
      '    function allowed() {',
      "      return request.auth != null && request.auth.token.email == '" + email + "';",
      '    }',
      "    match /rooms/{room}/events/{id} {",
      "      allow get: if allowed() && room == '" + room + "';",
      "      allow list: if allowed() && room == '" + room + "' && request.query.limit <= 300;",
      "      allow create: if allowed() && room == '" + room + "'",
      "        && request.resource.data.keys().hasOnly(['iv', 'ct', 't', 'exp'])",
      "        && request.resource.data.keys().hasAll(['iv', 'ct', 't', 'exp'])",
      '        && request.resource.data.iv is string && request.resource.data.iv.size() == 16',
      '        && request.resource.data.ct is string && request.resource.data.ct.size() <= 16000',
      '        && request.resource.data.t == request.time',
      '        && request.resource.data.exp is timestamp;',
      "      allow delete: if allowed() && room == '" + room + "';",
      '      allow update: if false;',
      '    }',
      '    match /{document=**} {',
      '      allow read, write: if false;',
      '    }',
      '  }',
      '}'
    ].join('\n');
  }

  $('f1').addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = $('e1'); err.textContent = '';
    const a = p1.value.normalize('NFKC').trim(), b = p2.value.normalize('NFKC').trim();
    if (Array.from(a).length < (cfg.minPassphrase || 12)) { err.textContent = 'La clave es muy corta.'; return; }
    if (a !== b) { err.textContent = 'Las dos claves no coinciden.'; return; }
    if (C.strength(a) < 2) { err.textContent = 'La clave es demasiado fácil de adivinar. Hazla más larga y variada.'; return; }
    $('go').disabled = true; $('go').textContent = 'Calculando…';
    try {
      ctx = await C.derive(a, cfg);
      $('vEmail').textContent = ctx.email; $('vPass').textContent = ctx.authPassword;
      $('rules').value = rulesFor(ctx.email, ctx.roomId);
      ['s2', 's3', 's4'].forEach((id) => { $(id).hidden = false; });
      $('s2').scrollIntoView({ behavior: 'smooth' });
    } catch (x) { err.textContent = 'No se pudo calcular: ' + x.message; }
    $('go').disabled = false; $('go').textContent = 'Calcular mis llaves';
  });

  document.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-copy]'); if (!t) return;
    const src = $(t.dataset.copy); const txt = src.value != null && src.tagName === 'TEXTAREA' ? src.value : src.textContent;
    try { await navigator.clipboard.writeText(txt); t.textContent = '¡Copiado!'; } catch (x) { if (src.select) src.select(); t.textContent = 'Selecciona y copia'; }
    setTimeout(() => { t.textContent = src.tagName === 'TEXTAREA' ? 'Copiar reglas' : 'Copiar'; }, 1800);
  });

  const MSG = {
    'exists': 'Esa cuenta ya existe: perfecto, ya está creada.',
    'not-allowed': 'Activa «Correo y contraseña» en Firebase → Authentication → Método de acceso.',
    'weak-password': 'Firebase rechazó la contraseña generada (política de contraseñas). Desactívala o ajústala en Authentication → Configuración.',
    'bad-config': 'Firebase rechazó la clave de API (¿restricciones de sitio demasiado pronto?).',
    'network': 'Sin conexión.', 'too-many': 'Demasiados intentos; espera unos minutos.'
  };
  $('signup').addEventListener('click', async () => {
    const out = $('e2'); out.textContent = 'Creando…';
    try {
      await new Api(cfg).signUp(ctx.email, ctx.authPassword);
      out.textContent = '✅ Cuenta creada. Sigue con el paso 3.';
    } catch (x) { out.textContent = (x instanceof ChatError && MSG[x.code]) || ('No se pudo: ' + (x.code || x.message) + ' ' + (x.detail || '')); }
  });

  $('test').addEventListener('click', async () => {
    const log = $('testLog'); log.replaceChildren(); $('test').disabled = true;
    const api = new Api(cfg);
    const step = (t) => li(log, 'wait', t);
    const done = (n, ok, extra) => { n.className = ok ? 'ok' : 'bad'; if (extra) n.textContent += ' — ' + extra; };
    let n = step('Iniciar sesión con la cuenta derivada');
    try { await api.signIn(ctx.email, ctx.authPassword); done(n, true); } catch (x) {
      done(n, false, x.code === 'bad-credentials' ? 'la cuenta no existe todavía (paso 2)' : (MSG[x.code] || x.code)); $('test').disabled = false; return;
    }
    let id;
    n = step('Guardar un mensaje cifrado en Firestore');
    try {
      const sealed = await C.seal(ctx.key, ctx.roomId, { k: 't', text: 'prueba', ts: Date.now() });
      id = (await api.add(ctx.roomId, sealed, Date.now() + 600000)).id; done(n, true);
    } catch (x) { done(n, false, x.code === 'denied' ? 'reglas no publicadas o con error (paso 3)' : x.code === 'no-database' ? 'crea la base Firestore' : (x.code + ' ' + (x.detail || ''))); $('test').disabled = false; return; }
    n = step('Leerlo y descifrarlo');
    try {
      const r = await api.list(ctx.roomId, { newestFirst: true, limit: 5 });
      const d = r.docs.find((z) => z.id === id);
      const p = d && await C.open(ctx.key, ctx.roomId, d.iv, d.ct);
      done(n, !!(p && p.text === 'prueba'), p ? '' : 'no se pudo leer');
    } catch (x) { done(n, false, x.code); }
    n = step('Borrar el mensaje de prueba');
    try { await api.remove(ctx.roomId, [id]); done(n, true); } catch (x) { done(n, false, x.code); }
    const fin = li(log, 'ok', 'Todo listo. Abre tu página principal, pulsa el globo 💬 y entra con tu clave.');
    fin.className = log.querySelector('.bad') ? 'bad' : 'ok';
    if (fin.className === 'bad') fin.textContent = 'Revisa los pasos marcados con ❌.';
    api.signOut(); $('test').disabled = false;
  });
})();
