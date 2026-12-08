/* ============================================================
   ✏️  AQUÍ EDITAS TODO: textos, fotos y canción.
   No hace falta tocar ningún otro archivo.

   · Los saltos de línea se escriben con \n
   · Fotos:   pon tus imágenes en  assets/photos/  y escribe su ruta
              en "src" (ej: "assets/photos/foto1.jpg"). Si dejas "src"
              vacío se muestra un marco elegante de reemplazo.
   · Canción: pon tu .mp3 en  assets/music/  y escribe su ruta en
              music.src (ej: "assets/music/cancion.mp3").
   ============================================================ */
window.CONTENT = {

  meta: {
    title: "Para ti ❤️"
  },

  /* 1 · Bienvenida */
  intro: {
    eyebrow: "Algo que queria hacer, Para ti Cruzita",
    title: "Tengo algo que contarte...",
    button: "Descubrir"
  },

  /* 2 · Una pequeña historia */
  story: {
    lead: "Desde que te conoci no vi a nadie igual a ti, poco a poco comenzaste a convertirte en alguien muy especial para mí.",
    lines: [
      "Al principio fue algo pequeño: una sonrisa, una conversación divertida, jugar por que me divertia de verdad contigo.",
      "Luego empecé a esperar tus mensajes más de lo que llego a admitir.",
      "Descubrí que tu risa mejora hasta mis peores días.",
      "Tu mirada que me da la seguridad de decirte lo que siento por ti",
      "Y sin darme cuenta, pensar en ti se volvió mi costumbre favorita.",
      "Por eso quise escribirte algo con cariño."
    ],
    //tapHint: "Toca la pantalla para avanzar más rápido",
    button: "Seguir"
  },

  /* 3 · El sobre y la carta */
  letter: {
    title: "Una pequeña historia",
    hint: "Toca el sobre para abrirlo",
    envelopeLabel: "Abrir el sobre",
    greeting: "Para ti,",
    paragraphs: [
      /*"Habia una vez un chico que vivia en su mundo felizmente durante años, sin embargo observava un lugar llamado tierra pero lo ignoraba por completo.",
      "pero... este se sentia solo, dias tras dias comenzo a interesarse por este nuevo mundo y quiso disfrutar lo que habia en ese mundo y explorarla.",
      "un dia le dio la oportunidad de conocerla y vivir algo lindo en este mundo dejando lo suyo sabiendo que no podria volver.",
      "sin embargo termino descepcionado de lo que vivio ahi termino arrepintiendose, solo quiso abandonar la tierra y nunca volver.",
      "tuvo que adaptarse, hasta que conocio a la chica mas linda de este mundo por el cual sintio que todo lo que paso valio la pena para conocerla y hasta ahora es feliz."*/
      "Había una vez un chico que vivía feliz en su propio mundo, hasta que un día comenzó a observar uno nuevo llamado Tierra. Al principio no le prestaba atención, pero la soledad despertó en él la curiosidad de conocerlo.",
      "Un día decidió dejar atrás todo lo que conocía para descubrir aquel mundo, aun sabiendo que no podría regresar... decidio correr el riesgo.",
      "Sin embargo, las cosas no fueron como imaginaba. Se llevó decepciones, se arrepintió de su decisión y llegó a desear no haber conocido jamás este mundo.",
      "Con el tiempo, tuvo que aprender a vivir allí, hasta que conoció a una chica maravillosa. Entonces comprendió que, a pesar de todo lo que había sufrido, cada paso había valido la pena si el destino era encontrarla.",
      "Y desde entonces, aquel mundo que alguna vez quiso abandonar se volvio un lugar hermoso por que para él esa chica brilla como nadie lo hace, le dio color a este mundo que lo veia gris y oscuro.",
      "Gracias por aparecer en mi vida y entrar en mi corazón Mi cruzita ♥"
    ],
    signature: "Con todo mi cariño,\nCracklitos",
    skip: "Mostrar completa",
    button: "Continuar"
  },

  /* 4 · Galería (hasta 8 fotos funciona bien) */
  gallery: {
    title: "Pequeños momentos",
    subtitle: "Cosas que me hacen sonreír",
    placeholder: "Tu foto aquí",
    placeholderLabel: "Espacio reservado para una foto",
    photos: [
      { src: "assets/photos/foto5.jpeg", caption: "El día que nos conocimos", text: "Las fotocopias con las que comenzamos a hablar jeje." },
      { src: "assets/photos/foto1.jpeg", caption: "Un recuerdo bonito", text: "Nos conocimos mejor y fui disfrutando de tu compañia 💖." },
      { src: "assets/photos/foto4.jpeg", caption: "Nuestra Primera cafeteria", text: "Nos extrañamos y disfrutamos estar juntos Mi princesa." },
      { src: "assets/photos/foto3.jpeg", caption: "Bromeando como siempre ♥", text: "Recuerda que siempre te tendre asi mi amor jeje ♥." },
      { src: "assets/photos/foto2.jpeg", caption: "Y lo que venga...", text: "Una vida junto a ti es lo que pido, Te amooo Mi Cruzita ♥❤️." },
      { src: "assets/photos/foto6.jpeg", caption: "Nuestro primer panetón", text: "Nuestro primer logro el panetoncito"}
    ],
    button: "Continuar"
  },

  /* 5 · Canción */
  music: {
    title: "Dedicada para ti",
    subtitle: "Dale play cuando quieras",
    track: "Te amo y más",
    artist: "Diego Luna",
    src: "assets/music/te_amo.mp3",
    download: {
      enabled: true,
      label: "Descargar canción",
      filename: "Te amo y más ft. Para-ti.mp3"
    },
    placeholder: "Aquí sonará una canción muy especial",
    error: "No se pudo reproducir la canción",
    button: "Continuar"
  },

  /* 6 · El momento final */
  final: {
    pre: "Hay algo que llevo un tiempo queriendo decirte...",
    big: "Me gustas, Te amo Cruzita.",
    text: "Y quería que lo supieras de una manera especial. No sé qué nos espera, pero me encantaría tener la oportunidad de descubrirlo contigo.",
    button: "Tenía muchas ganas de decirte esto ❤️",
    after: "Perdón si tarde en hacerlo jeje me lo paso tan bien contigo a tu lado. 🤍",
    //replay: "Volver a empezar",
    next: "Una última pregunta... 💌"
  },

  /* 7 · Mini juego: "¿Quieres ser mi novia?"
     El «No» NO tiene límite: se escapa, cambia de texto y se encoge cada vez.
     El «Sí» crece (hasta donde cabe en pantalla) y también cambia. */
  game: {
    eyebrow: "Una última cosita",
    title: "¿Quieres ser mi novia?",
    sub: "Elige con calma 🤍",
    yes: "Sí 💖",
    no: "No",

    /* El «Sí» cambia de texto al llegar a estos intentos */
    yesLabels: [
      { from: 6,  text: "¡Sí! 💖" },
      { from: 14, text: "¡SÍ! 💖💖" },
      { from: 24, text: "¡SÍ, SÍ, SÍ! 💖💖💖" }
    ],

    /* Textos del botón «No»: cambia a uno distinto en cada intento */
    noLabels: [
      "No", "¿No?", "Nop", "Neee", "Nel", "Mejor no", "No 🙈", "…no",
      "Quizá no", "¡Aquí no!", "Atrápame", "Uy, no", "Nunca",
      "Ni lo sueñes", "Casi", "¿Seguro?", "Nope", "Naaah", "No 😅",
      "No... ¿o sí?", "Error 404", "Sigue intentando"
    ],

    /* Frases debajo: las primeras salen en orden, luego al azar */
    noPhrases: [
      "¿Segura? 🥺",
      "Piénsalo bien...",
      "Mira que me pongo triste",
      "Casi, casi lo aprietas 😅",
      "Ese botón tiene piernas, ¿no?",
      "Mi corazón hace crack 💔",
      "Uy, qué rápido se fue",
      "El «No» está en bloqueo 🪧",
      "Dicen que el «No» es tímido",
      "Creo que el «Sí» te está mirando",
      "El «No» se fue con san pedro",
      "Psss... el botón dorado te espera ✨",
      "Eres muy persistente 😄",
      "Ese botón no quiere conocerte",
      "¿Y si le das una oportunidad al «Sí»?",
      "El «No» ya pidió vacaciones 🏖️"
    ],

    /* Logros por número de intentos (se muestran en lugar de la frase) */
    milestones: {
      5:   "¡Cinco intentos! Qué determinación 😏",
      10:  "¡Diez! El «No» ya está cansado 😅",
      20:  "¡Veinte! Ya casi somos pareja de baile 💃",
      30:  "Treinta... ¿en serio? 😂",
      50:  "Cincuenta. Eres imparable 🏆",
      100: "¡Cien! Récord mundial, oficialmente 🥇"
    },

    counter: "Intentos de pulsar el «No»",
    yesMaxScale: 2,

    /* Salida discreta y amable: aparece tras `after` intentos. Pon enabled:false para quitarla. */
    /*softExit: {
      enabled: true,
      after: 10,
      label: "Necesito pensarlo 🤍"
    },*/

    yesTitle: "¡Dijiste que sí!",
    yesText: "No tienes idea de lo feliz que me haces.\nGracias por darme esta oportunidad, voy a cuidarla muchísimo. 💖",
    yesTries: "El «No» se te escapó {n} veces... y aun así encontraste el «Sí» 💖",
    yesFirst: "Y lo dijiste sin dudarlo ni un segundo 🥹",
    yesSign: "Cracklitos",

    thinkTitle: "Tómate tu tiempo 🤍",
    thinkText: "Gracias por llegar hasta aquí y por jugar conmigo.\nNo hay ninguna prisa: cuando quieras, me cuentas.",

    retry: "Volver a la pregunta",
    replay: "Volver a empezar"
  },

  /* Textos de interfaz (accesibilidad) */
  ui: {
    play: "Reproducir canción",
    pause: "Pausar canción",
    seek: "Progreso de la canción",
    mini: "Controlar la música",
    prev: "Foto anterior",
    next: "Foto siguiente"
  }
};
