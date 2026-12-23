/* Parches para navegadores algo antiguos (Chrome/Android de 2018 en adelante). */
(function () {
  'use strict';
  function rc(proto) {
    if (!proto || proto.replaceChildren) return;
    proto.replaceChildren = function () {
      while (this.firstChild) this.removeChild(this.firstChild);
      for (var i = 0; i < arguments.length; i++) {
        var a = arguments[i];
        this.appendChild(typeof a === 'string' ? document.createTextNode(a) : a);
      }
    };
  }
  rc(window.Element && Element.prototype);
  rc(window.DocumentFragment && DocumentFragment.prototype);
  if (window.HTMLFormElement && !HTMLFormElement.prototype.requestSubmit) {
    HTMLFormElement.prototype.requestSubmit = function () {
      var ev = document.createEvent('Event');
      ev.initEvent('submit', true, true);
      if (this.dispatchEvent(ev)) this.submit();
    };
  }
})();

/* Diagnóstico: si el chat está configurado pero no pudo arrancar (navegador muy viejo, http en vez de https,
   error de código…), aparece un botón gris ⚠ que explica el motivo al tocarlo. Está escrito en ES5 a propósito. */
(function () {
  'use strict';
  var errors = [];
  window.addEventListener('error', function (e) {
    var f = String(e.filename || '');
    if (/chat-/.test(f)) errors.push((e.message || 'error') + ' (' + f.split('/').pop() + ':' + (e.lineno || '?') + ')');
  });
  window.addEventListener('load', function () {
    setTimeout(function () {
      var c = window.CHAT_CONFIG;
      if (!c || c.enabled === false || !c.firebase || !c.firebase.apiKey || !c.firebase.projectId || window.ChatUI) return;
      var why = [];
      if (!window.isSecureContext) why.push('La página no se abrió con https://');
      if (!(window.crypto && window.crypto.subtle)) why.push('El navegador no tiene cifrado (crypto.subtle)');
      if (!window.fetch) why.push('El navegador no tiene fetch');
      if (!window.Promise) why.push('El navegador no tiene Promise');
      if (!window.ChatCrypto) why.push('No cargó js/chat-crypto.js');
      if (!window.ChatAPI) why.push('No cargó js/chat-api.js');
      if (errors.length) why.push('Errores: ' + errors.join(' | '));
      if (!why.length) why.push('Causa desconocida. Versión: ' + navigator.userAgent);
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = '\u26A0';
      b.setAttribute('aria-label', 'El chat no pudo iniciar');
      b.style.cssText = 'position:fixed;left:16px;bottom:16px;z-index:45;width:48px;height:48px;border-radius:50%;border:0;background:#8a7a99;color:#fff;font-size:22px;opacity:.9';
      b.onclick = function () { window.alert('El chat no pudo iniciar:\n\n- ' + why.join('\n- ') + '\n\nNavegador: ' + navigator.userAgent); };
      document.body.appendChild(b);
    }, 1500);
  });
})();
