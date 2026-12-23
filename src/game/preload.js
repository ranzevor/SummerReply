// Warm only the next useful scene assets; share byte requests with playback.
const assetWarm = (() => {
  const audioCache = new Map(),
    imageCache = new Map(),
    running = new Set();
  let audioBytes = 0,
    queue = [],
    busy = 0,
    generation = 0;
  const http = () => location.protocol === 'https:' || location.protocol === 'http:';
  const lowData = () => !!navigator.connection?.saveData;
  const touch = (map, key, value) => {
    map.delete(key);
    map.set(key, value);
  };
  function trimAudio() {
    for (const [key, e] of audioCache) {
      if (audioCache.size <= 32 && audioBytes <= 8 * 1024 * 1024) break;
      if (!e.data) continue;
      audioCache.delete(key);
      audioBytes -= e.data.byteLength;
    }
  }
  function audio(url, foreground = true) {
    const old = audioCache.get(url);
    if (old) {
      touch(audioCache, url, old);
      return old.promise;
    }
    const e = {},
      controller = new AbortController();
    e.promise = (async () => {
      const timer = setTimeout(() => controller.abort(), foreground ? 18000 : 20000);
      try {
        const r = await fetch(url, {
          credentials: 'same-origin',
          signal: controller.signal,
          priority: foreground ? 'high' : 'low',
        });
        if (!r.ok) throw Error('Audio HTTP ' + r.status);
        const bytes = await r.arrayBuffer();
        if (bytes.byteLength < 128) throw Error('Audio empty');
        e.data = bytes;
        audioBytes += bytes.byteLength;
        trimAudio();
        return bytes;
      } catch (error) {
        if (audioCache.get(url) === e) audioCache.delete(url);
        throw error;
      } finally {
        clearTimeout(timer);
      }
    })();
    audioCache.set(url, e);
    return e.promise;
  }
  function image(url, foreground = true) {
    const prior = imageCache.get(url);
    if (prior) {
      touch(imageCache, url, prior);
      return prior.promise;
    }
    const img = new Image(),
      e = { img, ready: false };
    img.decoding = 'async';
    img.fetchPriority = foreground ? 'high' : 'low';
    e.promise = new Promise((resolve, reject) => {
      const timer = setTimeout(() => fail(), 18000);
      const fail = () => {
        clearTimeout(timer);
        img.onload = img.onerror = null;
        if (imageCache.get(url) === e) imageCache.delete(url);
        reject(Error('Image load ' + url));
      };
      img.onload = () => {
        clearTimeout(timer);
        img.onload = img.onerror = null;
        e.ready = true;
        resolve(img);
        for (const [key, x] of imageCache) {
          if (imageCache.size <= 18) break;
          if (x.ready) imageCache.delete(key);
        }
      };
      img.onerror = fail;
    });
    imageCache.set(url, e);
    img.src = url;
    return e.promise;
  }
  function element(url) {
    image(url).catch(() => {});
    const img = imageCache.get(url)?.img;
    // A warmed, detached image can be inserted directly, sharing both its
    // in-flight request and decoded pixels, without assigning src again.
    if (img && !img.isConnected) return img;
    const copy = new Image();
    copy.decoding = 'async';
    copy.src = url;
    return copy;
  }
  function readyImage(url) {
    const e = imageCache.get(url);
    return e?.ready ? e.img : null;
  }
  function pump() {
    if (document.hidden) return;
    const cap = lowData() ? 1 : 2;
    while (busy < cap && queue.length) {
      const job = queue.shift(),
        key = job.kind + '|' + job.url;
      if (running.has(key)) continue;
      if (
        (job.kind === 'audio' && audioCache.has(job.url)) ||
        (job.kind === 'image' && imageCache.has(job.url))
      )
        continue;
      running.add(key);
      busy++;
      const promise = job.kind === 'audio' ? audio(job.url, false) : image(job.url, false);
      promise
        .catch(() => {})
        .finally(() => {
          running.delete(key);
          busy--;
          pump();
        });
    }
  }
  function plan(items) {
    generation++;
    // On mobile, limit speculation rather than downloading the whole gallery.
    // A new choice replaces the old queue; active requests may finish and cache.
    const seen = new Set();
    queue = items
      .filter((x) => {
        const key = x.kind + '|' + x.url;
        if (seen.has(key) || (x.kind === 'audio' && (!http() || x.url.startsWith('blob:'))))
          return false;
        seen.add(key);
        return true;
      })
      .slice(0, lowData() ? 10 : 28);
    pump();
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) pump();
  });
  return {
    audio,
    image,
    element,
    readyImage,
    plan,
    get stats() {
      return {
        audio: audioCache.size,
        audioBytes,
        images: imageCache.size,
        queued: queue.length,
        inflight: busy,
        generation,
      };
    },
  };
})();
