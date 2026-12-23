// Local instrumental music with short synthesized radio and UI cues.
const radio = (() => {
  let baseline = 0.48,
    reduced = false;
  let ctx,
    track = '',
    url = '',
    source = null,
    gain = null,
    media = null,
    vol = 0.48,
    fx = 0.54,
    mute = false,
    buzz,
    level;
  let buffer = null,
    request = null,
    revision = 0,
    offset = 0,
    at = 0,
    mediaOnly = false,
    mediaBlob = null,
    attempted = false,
    started = false;
  const audible = () => !mute && baseline > 0 && !document.hidden;
  const http = () => location.protocol === 'https:' || location.protocol === 'http:';
  function clearSource(remember = true) {
    if (source) {
      if (remember && buffer?.duration)
        offset = (offset + Math.max(0, ctx.currentTime - at)) % buffer.duration;
      try {
        source.stop();
      } catch {}
      try {
        source.disconnect();
      } catch {}
      source = null;
      try {
        gain.disconnect();
      } catch {}
      gain = null;
    }
    if (media) {
      if (remember && Number.isFinite(media.currentTime)) offset = media.currentTime;
      media.onplaying = media.onerror = null;
      media.pause();
      media.removeAttribute('src');
      media.load();
      media = null;
    }
  }
  function init(gesture = true) {
    if (!ctx)
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        ctx.addEventListener?.('statechange', () => {
          if (ctx.state === 'running') ensure();
        });
      } catch {}
    if (gesture) attempted = true;
    if (ctx && ctx.state !== 'running' && gesture)
      try {
        Promise.resolve(ctx.resume()).then(ensure, () => {});
      } catch {}
    ensure(gesture);
  }
  function change(t) {
    if (!t) return;
    const next = jukebox.src(t);
    if (t !== track || next !== url) {
      revision++;
      request?.abort();
      request = null;
      clearSource(false);
      buffer = null;
      offset = 0;
      mediaOnly = false;
      if (mediaBlob) {
        URL.revokeObjectURL(mediaBlob);
        mediaBlob = null;
      }
      track = t;
      url = next;
    }
    ensure();
  }
  function direct(gesture) {
    if (!audible() || !url) return;
    if (!media) {
      const a = new Audio(mediaBlob || url);
      media = a;
      a.loop = true;
      a.volume = vol;
      if (offset)
        try {
          a.currentTime = offset;
        } catch {}
      a.onplaying = () => {
        if (media === a) started = true;
      };
      a.onerror = () => {
        if (media === a) {
          clearSource();
          started = false;
        }
      };
    }
    const a = media;
    if (a.paused && (gesture || !a.dataset.bgmAttempted)) {
      a.dataset.bgmAttempted = '1';
      a.play().then(
        () => {
          if (media === a) started = true;
        },
        () => {},
      );
    }
  }
  function ensure(gesture = false) {
    if (!audible() || !track) return;
    if (!ctx && !attempted) return;
    // Fetch and decode the full original MP3, rather than using Range-based
    // streaming that fails on some hosted/mobile WebViews. Imported Blob audio
    // and file:// retain ordinary media playback (no network request required).
    if (
      !ctx ||
      !http() ||
      url.startsWith('blob:') ||
      mediaOnly ||
      typeof ctx.decodeAudioData !== 'function'
    ) {
      direct(gesture);
      return;
    }
    if (buffer) {
      if (ctx.state !== 'running' || source) return;
      try {
        const g = ctx.createGain(),
          s = ctx.createBufferSource();
        s.buffer = buffer;
        s.loop = true;
        s.connect(g).connect(ctx.destination);
        const now = ctx.currentTime;
        g.gain.setValueAtTime(0, now);
        g.gain.linearRampToValueAtTime(vol, now + 0.24);
        source = s;
        gain = g;
        at = now;
        s.start(0, offset % buffer.duration);
        started = true;
      } catch {
        clearSource();
        mediaOnly = true;
        direct(gesture);
      }
      return;
    }
    if (request) return;
    const n = revision,
      controller = new AbortController(),
      target = url;
    request = controller;
    const timeout = setTimeout(() => controller.abort(), 20000);
    (async () => {
      let data;
      try {
        if (typeof assetWarm !== 'undefined') data = await assetWarm.audio(target);
        else {
          const res = await fetch(target, {
            credentials: 'same-origin',
            signal: controller.signal,
          });
          if (!res.ok) throw Error('BGM HTTP ' + res.status);
          data = await res.arrayBuffer();
        }
        if (revision !== n) return;
        const decoded = await ctx.decodeAudioData(data.slice(0));
        if (revision !== n) return;
        buffer = decoded;
        request = null;
        ensure();
      } catch {
        if (revision !== n) return;
        request = null;
        mediaOnly = true;
        if (data?.byteLength)
          try {
            mediaBlob = URL.createObjectURL(new Blob([data], { type: 'audio/mpeg' }));
          } catch {}
        direct(false);
      } finally {
        clearTimeout(timeout);
        if (request === controller) request = null;
      }
    })();
  }
  function duck(on) {
    reduced = on;
    vol = baseline * (on ? 0.38 : 1);
    if (gain && ctx) {
      const now = ctx.currentTime;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(vol, now, 0.08);
    }
    if (media) media.volume = mute ? 0 : vol;
  }
  function set(o) {
    mute = o.mute;
    baseline = o.music * 0.007;
    duck(reduced);
    fx = o.effects / 100;
    if (!audible()) clearSource();
    else ensure();
    if (mute) noise(0);
  }
  function chord(notes = [550, 825], decay = 0.28, power = 0.08) {
    if (!ctx || mute || !fx) return;
    const at = ctx.currentTime;
    notes.forEach((hz, i) => {
      const osc = ctx.createOscillator(),
        g = ctx.createGain(),
        now = at + 0.079 * i;
      osc.frequency.value = hz;
      g.gain.setValueAtTime(0, now);
      g.gain.linearRampToValueAtTime(fx * power, now + 0.009);
      g.gain.exponentialRampToValueAtTime(0.0001, now + decay);
      osc.connect(g).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + decay + 0.08);
    });
  }
  function noise(v) {
    if (!ctx) return;
    if (!v || mute || !fx) {
      if (buzz) {
        buzz.stop();
        buzz = null;
      }
      return;
    }
    if (!buzz) {
      const a = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate),
        d = a.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      buzz = ctx.createBufferSource();
      buzz.buffer = a;
      buzz.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 1200;
      f.Q.value = 0.5;
      level = ctx.createGain();
      level.gain.value = 0;
      buzz.connect(f).connect(level).connect(ctx.destination);
      buzz.start();
    }
    level.gain.setTargetAtTime(fx * v * 0.105, ctx.currentTime, 0.024);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      clearSource();
      noise(0);
    } else init();
  });
  return {
    init,
    context() {
      init();
      return ctx;
    },
    get unlocked() {
      return !!(ctx?.state === 'running' || started);
    },
    get playing() {
      return !!((source && ctx?.state === 'running') || (media && !media.paused));
    },
    change,
    set,
    chord,
    duck,
    noise,
    click: () => chord([630], 0.095, 0.043),
    seal: () => chord([587, 740, 880, 1175], 0.7, 0.1),
  };
})();

// Small synthesized foley cues, in cast order. Each fits on a 1.8 s strip.
const soundPostcard = (() => {
  let ctx,
    out,
    stopAt = 0;
  function ready() {
    if (options.mute || !options.effects) return false;
    try {
      ctx ??= new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      stop();
      out = ctx.createGain();
      out.gain.value = options.effects * 0.007;
      out.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }
  function stop() {
    if (out) {
      out.disconnect();
      out = null;
    }
  }
  function clip(i, offset = 0) {
    const start = ctx.currentTime + 0.025 + offset;
    function hit(t, hz, len, amp = 0.28, end = hz, kind = 'sine') {
      const c = ctx,
        o = c.createOscillator(),
        g = c.createGain(),
        at = start + t;
      o.type = kind;
      o.frequency.setValueAtTime(hz, at);
      o.frequency.exponentialRampToValueAtTime(end, at + len);
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(amp, at + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, at + len);
      o.connect(g).connect(out);
      o.start(at);
      o.stop(at + len + 0.02);
    }
    function hiss(t, len, freq, amp = 0.45, width = 0.6) {
      const at = start + t,
        g = ctx.createGain(),
        f = ctx.createBiquadFilter(),
        s = ctx.createBufferSource(),
        b = ctx.createBuffer(1, Math.ceil(len * ctx.sampleRate), ctx.sampleRate);
      const d = b.getChannelData(0);
      for (let j = 0; j < d.length; j++) d[j] = Math.random() * 2 - 1;
      s.buffer = b;
      f.type = 'bandpass';
      f.frequency.value = freq;
      f.Q.value = width;
      g.gain.setValueAtTime(0.0001, at);
      g.gain.linearRampToValueAtTime(amp, at + len * 0.16);
      g.gain.exponentialRampToValueAtTime(0.0001, at + len);
      s.connect(f).connect(g).connect(out);
      s.start(at);
    }
    const click = (t) => {
      hiss(t, 0.048, 4300);
      hit(t, 1220, 0.055, 0.27, 460, 'triangle');
      hit(t, 264, 0.08, 0.24, 77);
    };
    const tick = (t) => {
      hit(t, 2160, 0.08, 0.15, 1300);
      hiss(t, 0.04, 5200, 0.48);
    };
    switch (i) {
      case 0:
        hiss(0, 0.7, 5300, 0.075);
        click(0.42);
        click(0.49);
        hit(0.5, 520, 0.4, 0.12);
        break;
      case 1:
        for (let j = 0; j < 3; j++)
          [587, 891, 1785].forEach((f, k) =>
            hit(0.05 + j * 0.21, f, 1.18, 0.28 / (k + 1) / (j + 1)),
          );
        break;
      case 2:
        hiss(0.05, 0.4, 1700, 0.26);
        hiss(0.31, 0.5, 2700, 0.4);
        hiss(0.5, 0.25, 1300, 0.37);
        break;
      case 3:
        for (let j = 0; j < 12; j++) tick(0.025 + j * 0.07 + 0.003 * j * j);
        break;
      case 4:
        hiss(0.05, 0.22, 3800, 0.26);
        for (let j = 0; j < 6; j++) tick(0.13 + j * 0.021);
        click(0.28);
        break;
      case 5:
        for (let j = 0; j < 15; j++)
          hiss(0.25 + Math.random() * 0.3, 0.058, 1100 + 4200 * Math.random(), 0.63);
        hiss(0.65, 0.18, 3500, 0.2);
        break;
      case 6:
        for (let j = 0; j < 4; j++) {
          hiss(0.1 + j * 0.28, 0.22, 2200 + j * 260, 0.25, 2);
          hit(0.16 + j * 0.28, 1320, 0.075, 0.045, 1880);
        }
        break;
      case 7:
        click(0.05);
        click(0.33);
        [988, 2048, 2620].forEach((x, j) => hit(0.52, x, 1.06, 0.23 / (j + 1)));
        break;
      case 8:
        [784, 880, 987, 1175].forEach((x, j) => {
          hit(0.05 + j * 0.25, x, j === 3 ? 0.8 : 0.48, 0.28, x, 'triangle');
          hiss(0.04 + j * 0.25, 0.29, 2400, 0.042);
        });
        break;
      case 9:
        hiss(0, 1.4, 740, 0.34);
        hiss(0.14, 0.45, 2960, 0.2);
        hiss(0.44, 0.55, 2140, 0.21);
        break;
      case 10:
        tick(0.15);
        click(0.31);
        hit(0.34, 1840, 0.19, 0.15);
        click(0.65);
        break;
      case 11:
        for (let j = 0; j < 12; j++) hiss(j * 0.105, 0.118, 2200, 0.34);
        hiss(0, 1.55, 400, 0.18);
        break;
      case 12:
        hiss(0.18, 0.2, 1650);
        hit(0.32, 350, 0.2, 0.41, 850);
        tick(0.54);
        break;
      case 13:
        for (let j = 0; j < 42; j++)
          hiss(0.08 + j * 0.018, 0.055, 1200 + Math.random() * 3600, 0.12 + Math.random() * 0.26);
        click(0.54);
        break;
      case 14:
        hiss(0.33, 0.19, 1200, 0.94);
        hit(0.35, 703, 0.16, 0.49, 286);
        hit(0.35, 235, 0.18, 0.51, 98);
        tick(0.39);
        break;
      case 15:
        for (const [t, len] of [
          [0, 0.59],
          [0.77, 0.23],
          [1.12, 0.22],
        ]) {
          hit(t, 875, len, 0.26, 525, 'sawtooth');
          hiss(t, len, 1200, 0.22);
        }
        break;
      case 16:
        tick(0.02);
        hit(0.19, 1895, 0.18, 0.1);
        click(0.48);
        hit(0.48, 782, 0.48, 0.21);
        break;
      case 17:
        [0, 0.37, 0.56].forEach((t, k) => {
          tick(t);
          hit(t, 1330, 0.79, 0.19 - k * 0.046);
          hit(t, 1780, 0.87, 0.098);
        });
        break;
    }
  }
  return {
    play: (...ids) => {
      if (!ready()) return false;
      ids.forEach((i, n) => clip(i, n * 1.8));
      return true;
    },
    stop,
  };
})();
