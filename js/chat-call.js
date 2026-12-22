/* Llamada de voz de persona a persona (WebRTC).

   · El audio viaja directo entre los dos dispositivos con cifrado DTLS-SRTP; no pasa por Firebase.
   · Las "señales" para conectarse (oferta/respuesta con sus huellas de seguridad y direcciones de red)
     viajan CIFRADAS con la misma llave del chat. Así el servidor no puede verlas ni cambiarlas
     para colarse en la llamada.
   · Sin "trickle ICE": se espera a juntar las direcciones y se manda una sola oferta/respuesta. */
(function () {
  'use strict';

  const noop = () => {};

  class Call {
    /* o = { cid, role:'caller'|'callee', rtc:{iceServers,iceTransportPolicy,ringSeconds},
             send(sig)->Promise, onState(state,info), onStream(MediaStream) } */
    constructor(o) {
      this.cid = o.cid;
      this.role = o.role;
      this.rtc = o.rtc || {};
      this.send = o.send || noop;
      this.onState = o.onState || noop;
      this.onStream = o.onStream || noop;
      this.state = 'idle';
      this.pc = null;
      this.local = null;
      this.timers = {};
      this.startedAt = 0;
      this.ended = false;
    }

    _set(state, info) {
      if (this.ended) return;
      this.state = state;
      this.onState(state, info || {});
    }

    _emit(sig) {
      try { Promise.resolve(this.send(sig)).catch(noop); } catch (e) { /* mejor esfuerzo */ }
    }

    async _media() {
      try {
        this.local = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
          video: false
        });
      } catch (e) {
        const n = e && e.name;
        const code = n === 'NotAllowedError' || n === 'SecurityError' ? 'mic-denied'
          : n === 'NotFoundError' || n === 'OverconstrainedError' ? 'no-mic' : 'mic-error';
        throw Object.assign(new Error(code), { code });
      }
    }

    _pc() {
      const pc = new RTCPeerConnection({
        iceServers: this.rtc.iceServers || [],
        iceTransportPolicy: this.rtc.iceTransportPolicy || 'all',
        bundlePolicy: 'max-bundle'
      });
      this.pc = pc;
      this.local.getTracks().forEach((t) => pc.addTrack(t, this.local));
      pc.ontrack = (e) => this.onStream(e.streams[0] || new MediaStream([e.track]));
      pc.onconnectionstatechange = () => {
        const s = pc.connectionState;
        if (s === 'connected') {
          clearTimeout(this.timers.disc);
          if (!this.startedAt) this.startedAt = Date.now();
          this._set('connected');
        } else if (s === 'disconnected') {
          clearTimeout(this.timers.disc);
          this.timers.disc = setTimeout(() => this.end('failed'), 8000);
        } else if (s === 'failed') {
          this.end('failed');
        }
      };
      return pc;
    }

    _gathered() {
      const pc = this.pc;
      return new Promise((resolve) => {
        if (pc.iceGatheringState === 'complete') return resolve();
        const done = () => {
          clearTimeout(t);
          pc.removeEventListener('icegatheringstatechange', check);
          resolve();
        };
        const check = () => { if (pc.iceGatheringState === 'complete') done(); };
        const t = setTimeout(done, 4000);
        pc.addEventListener('icegatheringstatechange', check);
      });
    }

    async startOutgoing() {
      this._set('calling');
      try {
        await this._media();
        const pc = this._pc();
        await pc.setLocalDescription(await pc.createOffer());
        await this._gathered();
        if (this.ended) return;
        await this.send({ type: 'offer', cid: this.cid, sdp: pc.localDescription.sdp });
        this.timers.ring = setTimeout(() => this.end('no-answer'), (this.rtc.ringSeconds || 45) * 1000);
      } catch (e) {
        this.end(e.code || 'error');
      }
    }

    async acceptIncoming(sdp) {
      this._set('connecting');
      try {
        await this._media();
        const pc = this._pc();
        await pc.setRemoteDescription({ type: 'offer', sdp });
        await pc.setLocalDescription(await pc.createAnswer());
        await this._gathered();
        if (this.ended) return;
        await this.send({ type: 'answer', cid: this.cid, sdp: pc.localDescription.sdp });
      } catch (e) {
        this.end(e.code || 'error');
      }
    }

    async onSignal(sig) {
      if (this.ended || !sig || sig.cid !== this.cid) return;
      if (sig.type === 'answer' && this.role === 'caller' && this.pc && this.pc.signalingState === 'have-local-offer') {
        clearTimeout(this.timers.ring);
        this._set('connecting');
        try {
          await this.pc.setRemoteDescription({ type: 'answer', sdp: sig.sdp });
        } catch (e) {
          this.end('error');
        }
      } else if (sig.type === 'hangup' || sig.type === 'decline' || sig.type === 'busy') {
        this.end('remote-' + sig.type, true);
      }
    }

    mute(flag) {
      if (this.local) this.local.getAudioTracks().forEach((t) => { t.enabled = !flag; });
    }

    hangup() {
      this.end(this.state === 'calling' ? 'cancelled' : 'hangup');
    }

    end(reason, fromRemote) {
      if (this.ended) return;
      this.ended = true;
      Object.keys(this.timers).forEach((k) => clearTimeout(this.timers[k]));
      if (!fromRemote) this._emit({ type: 'hangup', cid: this.cid });
      try { if (this.local) this.local.getTracks().forEach((t) => t.stop()); } catch (e) { /* nada */ }
      try { if (this.pc) this.pc.close(); } catch (e) { /* nada */ }
      const seconds = this.startedAt ? Math.round((Date.now() - this.startedAt) / 1000) : 0;
      this.state = 'ended';
      this.onState('ended', { reason, seconds });
    }
  }

  window.ChatCall = { Call };
})();
