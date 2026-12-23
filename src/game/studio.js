'use strict';
// The recording index is shared by story playback, the album and graph coverage tests.
function cue(l, s) {
  if (l?.kind !== 'line') return;
  const id = l.speaker >= 0 ? l.speaker : l.title === '留给你的 B 面' && l.custom ? s.r : -1;
  const text =
    id === 1 && l.txt.endsWith('？海风电台，新来的录音师？') ? '海风电台，新来的录音师？' : l.txt;
  const code = clips[id + '|' + text];
  return code ? { id, code, text } : null;
}
const localRadio =
  location.origin === 'http://127.0.0.1:9730' &&
  new URLSearchParams(location.search).get('radio') === '1';
const voiceBank = localRadio && new URLSearchParams(location.search).get('voice');
const studio = (() => {
  let request,
    blob,
    voice = null,
    bufferSource = null,
    bufferGain = null,
    serial = 0,
    moving = false,
    limit = 0,
    utterance,
    reported = false;
  function stop() {
    ++serial;
    clearTimeout(limit);
    request?.abort();
    request = null;
    if (blob) {
      URL.revokeObjectURL(blob);
      blob = null;
    }
    if (voice) {
      voice.onended = voice.onerror = null;
      voice.pause();
      voice.removeAttribute('src');
      voice.load();
      voice = null;
    }
    if (bufferSource) {
      bufferSource.onended = null;
      try {
        bufferSource.stop();
      } catch {}
      try {
        bufferSource.disconnect();
      } catch {}
      bufferSource = null;
    }
    if (bufferGain) {
      try {
        bufferGain.disconnect();
      } catch {}
      bufferGain = null;
    }
    if (utterance) {
      utterance.onend = utterance.onerror = null;
      window.speechSynthesis?.cancel();
      utterance = null;
    }
    if (moving) radio.duck(false);
    moving = false;
  }
  function allowed(manual) {
    if (!options.mute && options.voice > 0 && !document.hidden) return true;
    if (manual) notice('请先开启声音，并调高角色音量');
    return false;
  }
  function track() {
    moving = true;
    radio.duck(true);
    const n = serial;
    limit = setTimeout(() => {
      if (serial === n) stop();
    }, 55000);
    return () => {
      if (serial === n) stop();
    };
  }
  async function live(id, text, manual = false, systemOnly = false) {
    if (!systemOnly && (voiceBank === 'all' || (voiceBank === 'fish' && id === 0))) {
      stop();
      if (!text || !allowed(manual)) return;
      request = new AbortController();
      const number = serial,
        signal = request.signal;
      const t = setTimeout(() => {
        if (number === serial) request?.abort();
      }, 35000);
      try {
        const res = await fetch('/radio/tts', {
          method: 'POST',
          signal,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ actor: id, text }),
        });
        if (!res.ok) throw Error();
        const data = await res.blob();
        if (number !== serial) return;
        blob = URL.createObjectURL(data);
        const a = new Audio(blob);
        voice = a;
        a.volume = options.voice / 100;
        const done = track();
        a.onended = done;
        a.onerror = () => {
          if (serial === number) live(id, text, manual, true);
        };
        await a.play();
      } catch {
        if (number === serial) {
          if (manual) notice('本地语音未能合成，尝试系统朗读');
          live(id, text, manual, true);
        }
      } finally {
        clearTimeout(t);
      }
      return;
    }
    stop();
    if (!text || !allowed(manual)) return;
    const synth = window.speechSynthesis;
    const noVoice = () => {
      if (manual || !reported) {
        notice('当前设备没有可用的中文朗读声线，仅影响即兴夜话；固定剧情使用录音。');
        reported = true;
      }
    };
    if (!synth || !window.SpeechSynthesisUtterance) return noVoice();
    const voices = synth
      .getVoices()
      .filter((x) => /^zh|cmn/i.test(x.lang))
      .sort((a, b) => Number(b.localService) - Number(a.localService));
    if (synth.getVoices().length && !voices.length) return noVoice();
    try {
      const u = new SpeechSynthesisUtterance(text);
      utterance = u;
      u.lang = 'zh-CN';
      if (voices.length) u.voice = voices[id % voices.length];
      u.volume = options.voice / 100;
      u.pitch =
        [
          1.15, 0.95, 1.01, 1.16, 1.06, 1.12, 0.9, 0.96, 1.01, 1.04, 1.03, 1.18, 0.98, 1.11, 1.08,
          0.94, 1.02, 1,
        ][id] || 1;
      u.rate =
        [
          1.03, 0.97, 0.96, 1.1, 1.02, 1.09, 0.94, 0.93, 0.92, 0.99, 1.04, 1.1, 0.88, 1.04, 1.1,
          0.95, 0.99, 0.94,
        ][id] || 1;
      const done = track();
      u.onend = done;
      u.onerror = () => {
        done();
        noVoice();
      };
      synth.speak(u);
    } catch {
      stop();
      noVoice();
    }
  }
  // Fixed dialogue never uses the device's synthesized voice. Sites static
  // hosting answers media byte-range requests with 200/full bodies; some
  // WebViews reject that as media. Fetch the complete small MP3 and decode it
  // into the already-unlocked Web Audio context, which needs no Range request.
  function play(c, manual = false, next = null, original = false) {
    stop();
    if (!c || !allowed(manual)) return;
    const number = serial,
      done = track();
    const defaultUrl = 'voices/' + c.code + '.mp3?v=1.0.0';
    const hasOverride =
      !original && c.id === 0 && /^\d{4}$/.test(c.code) && window.feiyuClips?.includes(c.code);
    if (hasOverride) {
      const a = new Audio('feiyu/' + c.code + '.wav');
      voice = a;
      a.volume = options.voice / 100;
      const fallback = () => {
        if (number === serial) play(c, manual, next, true);
      };
      a.onended = () => {
        if (number !== serial) return;
        done();
        if (next) next();
      };
      a.onerror = fallback;
      a.play().catch(fallback);
      return;
    }
    const url = defaultUrl;
    let terminal = false;
    const current = () => number === serial && !terminal;
    const finish = () => {
      if (!current()) return;
      terminal = true;
      done();
      if (next) next();
    };
    const fail = (e) => {
      if (!current()) return;
      terminal = true;
      done();
      const why =
        e?.name === 'NotAllowedError' ? '请点击重听以开启声音' : '请点击重听，检查网络后再试';
      notice('角色原声 ' + c.code + ' 播放失败。' + why);
    };
    // file:// and browsers without Web Audio use the ordinary media element.
    const media = (src = url) => {
      if (!current()) return;
      try {
        const a = new Audio(src);
        voice = a;
        a.volume = options.voice / 100;
        a.onended = finish;
        a.onerror = () => fail(a.error || Error('media'));
        const playing = a.play();
        if (playing?.catch) playing.catch(fail);
      } catch (e) {
        fail(e);
      }
    };
    const http = location.protocol === 'https:' || location.protocol === 'http:';
    const ctx = http && radio.context?.();
    if (!ctx || typeof fetch !== 'function' || typeof ctx.decodeAudioData !== 'function') {
      media();
      return;
    }
    // Resume is invoked synchronously during the initiating pointer/key event.
    const resume =
      ctx.state === 'running' ? Promise.resolve() : Promise.resolve(ctx.resume()).catch(() => {});
    request = new AbortController();
    const controller = request,
      timeout = setTimeout(() => controller.abort(), 15000);
    (async () => {
      let data;
      try {
        if (typeof assetWarm !== 'undefined') data = await assetWarm.audio(url);
        else {
          const res = await fetch(url, { credentials: 'same-origin', signal: controller.signal });
          if (!res.ok) throw Error('voice HTTP ' + res.status);
          data = await res.arrayBuffer();
        }
        if (!current()) return;
        if (data.byteLength < 128) throw Error('voice empty');
        const decoded = await ctx.decodeAudioData(data.slice(0));
        if (!current()) return;
        await Promise.race([resume, new Promise((resolve) => setTimeout(resolve, 1500))]);
        if (!current()) return;
        if (ctx.state !== 'running') throw Error('audio context inactive');
        const gain = ctx.createGain(),
          source = ctx.createBufferSource();
        bufferGain = gain;
        bufferSource = source;
        gain.gain.value = options.voice / 100;
        source.buffer = decoded;
        source.connect(gain).connect(ctx.destination);
        source.onended = finish;
        source.start();
      } catch (e) {
        if (!current()) return;
        // When decoding is unavailable, replay the same MP3 through a Blob,
        // avoiding the host's unsupported Range behavior. If fetch failed,
        // retry the recording through the regular media path once.
        if (bufferSource) {
          bufferSource.onended = null;
          try {
            bufferSource.stop();
          } catch {}
          try {
            bufferSource.disconnect();
          } catch {}
          bufferSource = null;
        }
        if (bufferGain) {
          try {
            bufferGain.disconnect();
          } catch {}
          bufferGain = null;
        }
        if (data?.byteLength > 128) {
          try {
            blob = URL.createObjectURL(new Blob([data], { type: 'audio/mpeg' }));
            media(blob);
          } catch {
            media();
          }
        } else media();
      } finally {
        clearTimeout(timeout);
        if (request === controller) request = null;
      }
    })();
  }
  function notes(id) {
    const list = extraNotes[id]
      .split('~')
      .map((txt) => cue({ kind: 'line', txt, speaker: id }))
      .filter(Boolean);
    const more = () => {
      if (list.length) play(list.shift(), true, more);
    };
    more();
  }
  // Non-spoiler character samples from the existing voice bank, in cast order.
  const samples = [
    '0023',
    '0076',
    '0133',
    '0143',
    '0172',
    '0201',
    '0230',
    '0254',
    '0281',
    '0305',
    '0332',
    '0364',
    '0377',
    '0413',
    '0543',
    '0461',
    '0497',
    '0503',
  ];
  function demo(id) {
    const k = Object.keys(clips).find((k) => k.startsWith(id + '|') && clips[k] === samples[id]);
    if (k) play({ id, code: clips[k], text: k.slice(k.indexOf('|') + 1) }, true);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
  });
  return {
    stop,
    live,
    play,
    notes,
    demo,
    get busy() {
      return moving;
    },
  };
})();
