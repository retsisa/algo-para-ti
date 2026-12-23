/* Cifrado del chat privado.

   · La clave secreta NUNCA sale del dispositivo ni se guarda en ningún sitio.
   · PBKDF2-SHA256 (600 000 iteraciones) convierte la clave en una llave maestra y HKDF-SHA256
     la separa en 4 valores independientes:
        correo de acceso · contraseña de acceso · id de sala · llave AES-256-GCM.
     Al servidor (Firebase) solo llegan el correo y la contraseña derivados, que no permiten
     recuperar la llave de cifrado ni la clave original.
   · Cada mensaje se cifra con AES-256-GCM, un IV aleatorio nuevo, relleno a bloques de 256 bytes
     (oculta el largo real) y el id de sala como dato autenticado (no se puede mover a otra sala).
   · La llave AES es un CryptoKey NO extraíble: ni el propio código puede leerla en bruto. */
(function () {
  'use strict';

  const subtle = (window.crypto && window.crypto.subtle) || null;
  const enc = new TextEncoder();
  const dec = new TextDecoder('utf-8', { fatal: true });

  const ITERATIONS = 600000;
  const BLOCK = 256;
  const AAD = 'algo-para-ti|msg-v1|';
  const ALPHABET = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

  /* ---------- codificación ---------- */
  function toB64(buf) {
    const a = new Uint8Array(buf);
    let s = '';
    for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000));
    return btoa(s);
  }
  function fromB64(str) {
    const s = atob(str);
    const a = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
    return a;
  }
  const toB64Url = (buf) => toB64(buf).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const toHex = (buf) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');

  function randomId(n) {
    const out = [];
    while (out.length < n) {
      const bytes = crypto.getRandomValues(new Uint8Array(n * 2));
      for (const b of bytes) {
        if (b < 248 && out.length < n) out.push(ALPHABET[b % 62]); // 248 = 62 × 4 → sin sesgo
      }
    }
    return out.join('');
  }

  /* ---------- derivación de llaves ---------- */
  async function derive(passphrase, cfg) {
    if (!subtle) throw new Error('no-crypto');
    const pass = String(passphrase).normalize('NFKC').trim();
    const salt = enc.encode('algo-para-ti|kdf-v1|' + ((cfg && cfg.salt) || ''));
    const base = await subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveBits']);
    const master = await subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITERATIONS }, base, 256);
    /* HKDF-SHA256 (RFC 5869) hecho a mano con HMAC: así funciona también en navegadores sin HKDF nativo. */
    const hmacKey = (raw) => subtle.importKey('raw', raw, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const prk = await hmacKey(await subtle.sign('HMAC', await hmacKey(new Uint8Array(32)), master));
    const hkdf = async (info, bytes) => {
      const i = enc.encode(info), msg = new Uint8Array(i.length + 1);
      msg.set(i); msg[i.length] = 1; // un solo bloque (≤ 32 bytes)
      return (await subtle.sign('HMAC', prk, msg)).slice(0, bytes);
    };

    const emailLocal = 'u' + toHex(await hkdf('algo-para-ti/email', 16));
    const authPassword = toB64Url(await hkdf('algo-para-ti/auth', 32));
    const roomId = toHex(await hkdf('algo-para-ti/room', 16));
    const key = await subtle.importKey('raw', await hkdf('algo-para-ti/enc', 32), { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);

    return {
      email: emailLocal + '@' + ((cfg && cfg.emailDomain) || 'algo-para-ti.app'),
      authPassword,
      roomId,
      key
    };
  }

  /* ---------- cifrar / descifrar ---------- */
  async function seal(key, roomId, obj) {
    const json = enc.encode(JSON.stringify(obj));
    if (json.length > 60000) throw new Error('too-big');
    const size = Math.ceil((2 + json.length) / BLOCK) * BLOCK;
    const buf = new Uint8Array(size);
    buf[0] = json.length >> 8;
    buf[1] = json.length & 255;
    buf.set(json, 2);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await subtle.encrypt(
      { name: 'AES-GCM', iv, additionalData: enc.encode(AAD + roomId), tagLength: 128 }, key, buf);
    return { iv: toB64(iv), ct: toB64(ct) };
  }

  /* Devuelve el objeto, o null si el mensaje no es auténtico / está manipulado. */
  async function open(key, roomId, iv, ct) {
    try {
      const plain = new Uint8Array(await subtle.decrypt(
        { name: 'AES-GCM', iv: fromB64(iv), additionalData: enc.encode(AAD + roomId), tagLength: 128 },
        key, fromB64(ct)));
      const len = (plain[0] << 8) | plain[1];
      if (len + 2 > plain.length) return null;
      return JSON.parse(dec.decode(plain.subarray(2, 2 + len)));
    } catch (e) {
      return null;
    }
  }

  /* ---------- fortaleza de la clave (0 a 4) ---------- */
  function strength(p) {
    const s = String(p).normalize('NFKC').trim();
    const chars = Array.from(s);
    const len = chars.length;
    const uniq = new Set(chars).size;
    let score = 0;
    if (len >= 12) score++;
    if (len >= 16) score++;
    if (len >= 22) score++;
    let sym; try { sym = new RegExp('[^\\p{L}\\d\\s]|_', 'u'); } catch (e) { sym = /[^a-zA-Z0-9\sáéíóúñüÁÉÍÓÚÑÜ]|_/; }
    const classes = [/[a-záéíóúñü]/, /[A-ZÁÉÍÓÚÑÜ]/, /\d/, sym, /\s/].filter((r) => r.test(s)).length;
    if (classes >= 3 && uniq >= 10) score++;
    if (uniq < 7) score = Math.min(score, 1);
    return Math.min(score, 4);
  }

  window.ChatCrypto = { derive, seal, open, strength, randomId, toB64, fromB64, ITERATIONS };
})();
