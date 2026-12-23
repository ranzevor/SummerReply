// Independent persistent mirror for progression, when WebView localStorage
// is restricted or quota-limited. Only game saves/preferences are mirrored.
const saveMirror = (() => {
  let opening;
  const db = () =>
    (opening ??= new Promise((resolve) => {
      let settled = false;
      const finish = (x) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(x);
        }
      };
      const timer = setTimeout(() => finish(null), 2200);
      try {
        const r = indexedDB.open('fm973-progress-mirror', 1);
        r.onupgradeneeded = () => {
          if (!r.result.objectStoreNames.contains('progress'))
            r.result.createObjectStore('progress');
        };
        r.onerror = r.onblocked = () => finish(null);
        r.onsuccess = () => {
          if (settled) {
            r.result.close();
            return;
          }
          finish(r.result);
        };
      } catch {
        finish(null);
      }
    }));
  async function put(k, raw) {
    const d = await db();
    if (!d) return false;
    return new Promise((resolve) => {
      let done = false;
      const finish = (x) => {
        if (!done) {
          done = true;
          clearTimeout(timer);
          resolve(x);
        }
      };
      const timer = setTimeout(() => finish(false), 3000);
      try {
        const tx = d.transaction('progress', 'readwrite'),
          store = tx.objectStore('progress');
        tx.oncomplete = () => finish(true);
        tx.onabort = tx.onerror = () => finish(false);
        store.put(raw, k);
      } catch {
        finish(false);
      }
    });
  }
  async function recover(prefix, keys) {
    const d = await db();
    if (!d) return {};
    return new Promise((resolve) => {
      const values = {};
      let done = false;
      const finish = () => {
        if (!done) {
          done = true;
          clearTimeout(timer);
          resolve(values);
        }
      };
      const timer = setTimeout(finish, 2200);
      try {
        const tx = d.transaction('progress', 'readonly'),
          store = tx.objectStore('progress');
        tx.oncomplete = tx.onabort = tx.onerror = finish;
        for (const k of keys) {
          const r = store.get(prefix + k);
          r.onsuccess = () => {
            if (!done && typeof r.result === 'string')
              try {
                values[k] = JSON.parse(r.result);
              } catch {}
          };
        }
      } catch {
        finish();
      }
    });
  }
  return { put, recover };
})();
