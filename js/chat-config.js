/* ============================================================
   ✏️  CONFIGURACIÓN DEL CHAT PRIVADO
   Sigue la guía CHAT-SETUP.md. Lo único obligatorio es rellenar
   "apiKey" y "projectId" con los datos de TU proyecto de Firebase.
   Mientras estén vacíos, el chat no aparece y la página funciona igual.
   ============================================================ */
window.CHAT_CONFIG = {
  enabled: true,

  /* Datos de tu app web de Firebase (Configuración del proyecto → Tus apps) */
  firebase: {
    apiKey: "AIzaSyBnS2uHVjXU4KwHDh4ns165W1yjfyLO6pc",
    projectId: "algo-parati"
  },

  /* ⚠️ NO cambies "salt" ni "emailDomain" después de crear la cuenta en
     chat-setup.html: cambiarían las llaves y no podrían entrar.
     Pon aquí una frase cualquiera tuya (no es secreta, solo hace único tu chat). */
  salt: "01-07-2000-Jaquitos",
  emailDomain: "algo-para-ti.app",

  /* Nombres que se muestran (y los dos botones de "¿Quién eres?") */
  names: { a: "Cracklitos", b: "De La Cruzita" },
  title: "Nuestro rincón",

  /* ¿En qué escenas aparece el globo 💬?  "all" = en todas. */
  //visibleOn: ["final", "game"],
   visibleOn: "all",

  /* Seguridad */
  autoLockMinutes: 5,   // se bloquea solo tras este tiempo sin usarlo
  minPassphrase: 12,    // largo mínimo de la clave al crearla (chat-setup.html)
  messageDays: 30,      // los mensajes caducan a los N días (si activas "TTL", ver guía)
  maxChars: 1000,       // largo máximo de un mensaje

  /* Llamadas de voz (WebRTC, de persona a persona y cifradas) */
  call: {
    enabled: true,
    ringSeconds: 45,
    iceTransportPolicy: "all",   // "relay" oculta tu IP pero exige un servidor TURN
    iceServers: [
      { urls: "stun:stun.l.google.com:19302" },
      { urls: "stun:stun1.l.google.com:19302" }
      /* Opcional (redes móviles estrictas): añade un servidor TURN, por ejemplo
         { urls: "turn:TU-SERVIDOR:443?transport=tcp", username: "...", credential: "..." } */
    ]
  },

  /* No cambies esto salvo que sepas lo que haces */
  endpoints: {
    auth: "https://identitytoolkit.googleapis.com/v1",
    firestore: "https://firestore.googleapis.com/v1"
  },

  /* Puedes sobrescribir cualquier texto de la interfaz aquí (ver DEFAULT_TEXT en js/chat-ui.js) */
  text: {}
};
