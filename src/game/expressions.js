// Stage directions are keyed by authored scene, speaker and exact dialogue.
// This is render-only: no new save fields, history flags, or voice timing.
const portraitActing = (() => {
  const pending = new WeakMap(),
    prepared = new Map();
  function variant(l, s, id) {
    if (l?.kind === 'line' && l.who.includes(id) && l.speaker !== id) {
      const reaction = ListeningCues[s.node + '|' + l.speaker + '|' + l.txt];
      if (reaction?.[0] === id) return reaction[1];
    }
    if (
      typeof ExpressionCues === 'undefined' ||
      typeof s?.node !== 'string' ||
      l?.kind !== 'line' ||
      l.speaker !== id ||
      !l.who.includes(id)
    )
      return 0;
    const n = ExpressionCues[s.node + '|' + id + '|' + l.txt];
    return n === 1 || n === 2 || n === 3 ? n : 0;
  }
  function asset(l, s, id) {
    const n = variant(l, s, id);
    return n ? 'e' + id + '-' + n : '';
  }
  function sameStage(a, b) {
    return (
      a &&
      b &&
      a.bg === b.bg &&
      a.day === b.day &&
      a.title === b.title &&
      a.place === b.place &&
      a.who.join(',') === b.who.join(',')
    );
  }
  function playing(l, s, id, lines) {
    const explicit = asset(l, s, id);
    if (explicit) return explicit;
    if (!l.who.includes(id) || !(l.kind === 'choice' || (l.kind === 'line' && l.speaker < 0)))
      return '';
    // Let the reaction finish across up to two quiet beats; restore and rewind
    // recompute from the same script and do not depend on playback history.
    for (let i = s.i - 1; i >= Math.max(0, s.i - 2); i--) {
      const prev = lines[i];
      if (prev?.kind !== 'line' || !sameStage(prev, l)) break;
      if (prev.speaker >= 0) return asset(prev, s, id);
    }
    return '';
  }
  function prepare(url) {
    if (typeof assetWarm !== 'undefined')
      return assetWarm.image(url).then(
        () => true,
        () => false,
      );
    if (!prepared.has(url)) {
      const probe = new Image();
      const p = new Promise((resolve) => {
        probe.onload = () => resolve(true);
        probe.onerror = () => resolve(false);
      });
      probe.src = url;
      prepared.set(url, p);
    }
    return prepared.get(url);
  }
  function laterRemove(img) {
    if (img) {
      img.classList.remove('on');
      setTimeout(() => img.remove(), 240);
    }
  }
  function show(actor, url) {
    let st = pending.get(actor);
    if (!st) {
      st = { wanted: null, current: null, serial: 0 };
      pending.set(actor, st);
    }
    if (st.wanted === url) return;
    st.wanted = url;
    const own = ++st.serial;
    if (!url) {
      actor.classList.remove('expression-on');
      laterRemove(st.current);
      st.current = null;
      return;
    }
    function fallback() {
      if (own !== st.serial || !actor.isConnected) return;
      st.wanted = null;
      actor.classList.remove('expression-on');
      laterRemove(st.current);
      st.current = null;
    }
    prepare(url).then((ok) => {
      if (own !== st.serial || !actor.isConnected) return;
      if (!ok) {
        fallback();
        return;
      }
      const f = new Image();
      f.className = 'expression';
      f.alt = '';
      f.setAttribute('aria-hidden', 'true');
      f.onload = () => {
        // A quick advance, rewind, save restore, or route change supersedes late art.
        if (own !== st.serial || !actor.isConnected) return;
        const commit = () => {
          if (own !== st.serial || !actor.isConnected) return;
          actor.appendChild(f);
          f.getBoundingClientRect();
          const prev = st.current;
          st.current = f;
          f.classList.add('on');
          actor.classList.add('expression-on');
          laterRemove(prev);
        };
        if (typeof f.decode === 'function') f.decode().then(commit, commit);
        else commit();
      };
      f.onerror = fallback;
      f.src = url;
    });
  }
  function prefetch(lines, index, s, art) {
    const keys = new Set();
    for (let i = index + 1; i < lines.length && i < index + 6; i++) {
      const l = lines[i];
      for (const id of l.who) {
        const k = asset(l, s, id);
        if (k) keys.add(k);
      }
    }
    keys.forEach((k) => prepare(art(k)));
  }
  return { variant, asset, playing, show, prefetch };
})();
