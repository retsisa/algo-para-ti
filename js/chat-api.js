/* Conexión con Firebase (Authentication + Firestore) usando solo la API REST con fetch.
   Sin librerías de terceros: así no hay código ajeno ejecutándose en la página donde escribes tu clave.

   Todo lo que se guarda en Firestore va ya cifrado. Solo son visibles para el servidor:
   iv, ct (texto cifrado), t (hora del servidor) y exp (hora de caducidad). */
(function () {
  'use strict';

  class ChatError extends Error {
    constructor(code, detail) {
      super(code);
      this.code = code;
      this.detail = detail || '';
    }
  }

  /* '2026-12-22T05:00:00.5Z' → '2026-12-22T05:00:00.500000000Z' (ordenable como texto) */
  function normTs(s) {
    const m = /^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)(?:\.(\d+))?Z$/.exec(String(s));
    return m ? m[1] + '.' + (m[2] || '').padEnd(9, '0') + 'Z' : String(s);
  }
  function tsMs(s) {
    const m = /^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)(?:\.(\d+))?Z$/.exec(String(s));
    if (!m) return Date.parse(s) || 0;
    return Date.parse(m[1] + 'Z') + (m[2] ? Math.floor(parseFloat('0.' + m[2]) * 1000) : 0);
  }

  function authError(status, data) {
    const msg = (data && data.error && data.error.message) || '';
    if (/INVALID_LOGIN_CREDENTIALS|INVALID_PASSWORD|EMAIL_NOT_FOUND/.test(msg)) return new ChatError('bad-credentials');
    if (/TOO_MANY_ATTEMPTS/.test(msg)) return new ChatError('too-many');
    if (/USER_DISABLED/.test(msg)) return new ChatError('disabled');
    if (/EMAIL_EXISTS/.test(msg)) return new ChatError('exists');
    if (/OPERATION_NOT_ALLOWED|ADMIN_ONLY_OPERATION/.test(msg)) return new ChatError('not-allowed', msg);
    if (/WEAK_PASSWORD|PASSWORD_DOES_NOT_MEET/.test(msg)) return new ChatError('weak-password', msg);
    if (/API_KEY|API key|PERMISSION_DENIED|referer|SERVICE_DISABLED/i.test(msg) || status === 403) return new ChatError('bad-config', msg);
    return new ChatError('auth-error', msg || String(status));
  }

  function fsError(status, data) {
    const msg = (data && data.error && data.error.message) || '';
    if (status === 401) return new ChatError('auth', msg);
    if (status === 403) return new ChatError('denied', msg);
    if (status === 404) return new ChatError('no-database', msg);
    if (status === 409) return new ChatError('conflict', msg);
    if (status === 429) return new ChatError('quota', msg);
    if (status >= 500) return new ChatError('server', msg);
    return new ChatError('bad-request', msg || String(status));
  }

  function parseDoc(doc) {
    const f = doc.fields || {};
    const t = f.t && f.t.timestampValue;
    return {
      id: String(doc.name).split('/').pop(),
      iv: f.iv && f.iv.stringValue,
      ct: f.ct && f.ct.stringValue,
      t,
      tn: normTs(t),
      ms: tsMs(t)
    };
  }

  class Api {
    constructor(cfg) {
      this.key = cfg.firebase.apiKey;
      this.pid = cfg.firebase.projectId;
      this.dbid = cfg.firebase.databaseId || '(default)';
      this.ep = cfg.endpoints;
      this.token = null;
      this.expires = 0;
      this.creds = null; // solo en memoria, para renovar el token
    }

    get db() {
      return 'projects/' + this.pid + '/databases/' + this.dbid + '/documents';
    }

    async _fetch(url, init) {
      try {
        return await fetch(url, Object.assign({
          cache: 'no-store', credentials: 'omit', mode: 'cors', referrerPolicy: 'strict-origin'
        }, init));
      } catch (e) {
        throw new ChatError('network');
      }
    }

    async _identity(action, email, password) {
      const res = await this._fetch(this.ep.auth + '/accounts:' + action + '?key=' + encodeURIComponent(this.key), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, returnSecureToken: true })
      });
      let data = null;
      try { data = await res.json(); } catch (e) { /* sin cuerpo */ }
      if (!res.ok) throw authError(res.status, data);
      return data;
    }

    async signIn(email, password) {
      const d = await this._identity('signInWithPassword', email, password);
      this.token = d.idToken;
      this.expires = Date.now() + (parseInt(d.expiresIn, 10) || 3600) * 1000 - 120000;
      this.creds = { email, password };
      return d;
    }

    async signUp(email, password) {
      return this._identity('signUp', email, password);
    }

    signOut() {
      this.token = null;
      this.creds = null;
    }

    async _fs(path, body, retry) {
      if (!this.token || Date.now() >= this.expires) {
        if (!this.creds) throw new ChatError('locked');
        await this.signIn(this.creds.email, this.creds.password);
      }
      const res = await this._fetch(this.ep.firestore + '/' + path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + this.token },
        body: JSON.stringify(body)
      });
      if (res.status === 401 && retry !== false) {
        this.token = null;
        return this._fs(path, body, false);
      }
      let data = null;
      try { data = await res.json(); } catch (e) { /* sin cuerpo */ }
      if (!res.ok) throw fsError(res.status, data);
      return data;
    }

    /* Guarda un evento cifrado. Devuelve { id, t } con la hora oficial del servidor. */
    async add(room, sealed, expMs) {
      const id = window.ChatCrypto.randomId(20);
      const name = this.db + '/rooms/' + room + '/events/' + id;
      const data = await this._fs(this.db + ':commit', {
        writes: [{
          update: {
            name,
            fields: {
              iv: { stringValue: sealed.iv },
              ct: { stringValue: sealed.ct },
              exp: { timestampValue: new Date(expMs).toISOString() }
            }
          },
          updateTransforms: [{ fieldPath: 't', setToServerValue: 'REQUEST_TIME' }],
          currentDocument: { exists: false }
        }]
      });
      return { id, t: data.commitTime };
    }

    /* Lista eventos. after = marca de tiempo (inclusive). Devuelve { docs, readTime }. */
    async list(room, opts) {
      const o = opts || {};
      const q = {
        from: [{ collectionId: 'events' }],
        orderBy: [{ field: { fieldPath: 't' }, direction: o.newestFirst ? 'DESCENDING' : 'ASCENDING' }],
        limit: Math.min(o.limit || 100, 300)
      };
      if (o.after) {
        q.where = { fieldFilter: { field: { fieldPath: 't' }, op: 'GREATER_THAN_OR_EQUAL', value: { timestampValue: o.after } } };
      }
      const rows = await this._fs(this.db + '/rooms/' + room + ':runQuery', { structuredQuery: q });
      const list = Array.isArray(rows) ? rows : [];
      const docs = list.filter((r) => r.document).map((r) => parseDoc(r.document));
      const rt = list.length && list[0].readTime;
      return { docs, readTime: rt ? tsMs(rt) : Date.now() };
    }

    async remove(room, ids) {
      for (let i = 0; i < ids.length; i += 400) {
        const chunk = ids.slice(i, i + 400);
        await this._fs(this.db + ':commit', {
          writes: chunk.map((id) => ({ delete: this.db + '/rooms/' + room + '/events/' + id }))
        });
      }
    }

    /* Borra TODO el historial de la sala (mensajes y señales de llamadas). */
    async clearAll(room) {
      for (let i = 0; i < 60; i++) {
        const { docs } = await this.list(room, { limit: 300 });
        if (!docs.length) return;
        await this.remove(room, docs.map((d) => d.id));
      }
    }
  }

  window.ChatAPI = { Api, ChatError, normTs, tsMs };
})();
