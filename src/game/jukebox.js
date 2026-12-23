'use strict';
const jukebox = (() => {
  const urls = {},
    changed = new Set();
  let db;
  const src = (k) => urls[k] || 'music/' + k + '.mp3';
  function init() {
    try {
      const req = indexedDB.open('fm973-custom-songs', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('tracks');
      req.onsuccess = () => {
        db = req.result;
        const reading = db.transaction('tracks').objectStore('tracks');
        for (const key of Object.keys(tracks)) {
          const item = reading.get(key);
          item.onsuccess = () => {
            if (changed.has(key) || !item.result) return;
            urls[key] = URL.createObjectURL(item.result);
            if (key === nowMusic) radio.change(key);
            if (tab === 'music' && open() && overlay.querySelector('.musicbox')) album('music');
          };
        }
      };
    } catch {}
  }
  function save(k, v) {
    const warning = () => notice('浏览器未能保存这次更改，当前页面仍然有效');
    try {
      const tx = db.transaction('tracks', 'readwrite');
      const store = tx.objectStore('tracks');
      if (v) store.put(v, k);
      else store.delete(k);
      tx.oncomplete = () => notice('《' + tracks[k] + '》' + (v ? '已在此设备替换' : '已恢复原曲'));
      tx.onabort = warning;
    } catch {
      warning();
    }
  }
  function replace(k, f, url) {
    changed.add(k);
    const old = urls[k];
    urls[k] = url;
    save(k, f);
    if (old) setTimeout(() => URL.revokeObjectURL(old), 3000);
    if (open() && overlay.querySelector('.musicbox')) execute('song:' + k);
    else if (nowMusic === k) radio.change(k);
  }
  function importFile(k) {
    if (!Object.hasOwn(tracks, k)) return;
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'audio/*,.mp3,.ogg,.wav,.m4a';
    input.onchange = () => {
      const f = input.files[0];
      if (!f) return;
      if (!f.size || f.size > 80 * 1024 * 1024) return notice('请选择 80 MB 以内的音频');
      const url = URL.createObjectURL(f),
        probe = new Audio();
      probe.preload = 'auto';
      function done(ok) {
        probe.onerror = probe.oncanplay = null;
        probe.pause();
        probe.removeAttribute('src');
        probe.load();
        if (ok) replace(k, f, url);
        else {
          URL.revokeObjectURL(url);
          notice('无法播放这个文件，请尝试 MP3 或 WAV');
        }
      }
      probe.oncanplay = () => done(true);
      probe.onerror = () => done(false);
      probe.src = url;
    };
    input.click();
  }
  function options(current) {
    return (
      '<div class="musicbox"><p class="minor" style="margin:1.1em auto">点击曲名试听。可以导入自己的音乐，文件只保存在此浏览器。</p>' +
      Object.entries(tracks)
        .map(
          ([k, v]) =>
            '<div class="resultrow music">' +
            btn(
              'song:' + k,
              v + (urls[k] ? ' · 自选' : ''),
              k === current ? 'music' : 'play',
              'chip ' + (k === current ? 'active' : ''),
            ) +
            btn('replacement:' + k, '导入', 'plus', 'swapSong') +
            (urls[k] ? btn('original:' + k, '还原', '', 'swapSong') : '') +
            '</div>',
        )
        .join('') +
      '</div>'
    );
  }
  function kit(credit = false) {
    return (
      '<div class="kit">' +
      btn('briefs:' + (credit ? 1 : 0), '配乐提示词', 'note', 'chip') +
      '<a class="chip" download="夏日回信_18人声线试听.mp3" href="audio-kit/Cast.mp3?v=1.0.0">' +
      icon('sound') +
      '18 人声线试听</a>' +
      '<a class="chip" download="夏日回信_音频制作资料.zip" href="audio-kit/Production.zip?v=1.0.0">' +
      icon('disk') +
      '音频制作包</a></div>'
    );
  }
  function briefs(credit) {
    const menu = musicBriefs
      .map(
        (b, n) =>
          '<option value="' +
          n +
          '">' +
          (n + 1) +
          '　' +
          b.name +
          '　·　' +
          Object.keys(tracks)[n] +
          '.mp3</option>',
      )
      .join('');
    const dl =
      '<a href="audio-kit/MusicPrompts.md" download="夏日回信_音乐生成提示词.md">下载六首提示词</a>';
    const content =
      '<label class="tuneField">选择配乐<select id="briefChoice">' +
      menu +
      '</select></label><p class="minor" id="briefStage"></p><textarea id="briefText" readonly aria-label="纯音乐提示词" spellcheck="false" lang="en"></textarea><div class="row">' +
      btn('copyPrompt', '复制当前提示词', 'note', 'solid') +
      dl +
      '</div>';
    dialog('配乐提示词', 'music', content, '', credit ? 'credits' : 'page:music');
    function select() {
      const active = musicBriefs[+$('briefChoice').value];
      $('briefText').value = active.prompt;
      $('briefText').scrollTop = 0;
      $('briefStage').textContent = active.stage;
    }
    $('briefChoice').value = String(Math.max(0, Object.keys(tracks).indexOf(nowMusic)));
    $('briefChoice').onchange = select;
    select();
  }
  async function copy() {
    const node = $('briefText');
    if (!node) return;
    try {
      await navigator.clipboard.writeText(node.value);
      notice('已复制当前曲目的提示词');
    } catch {
      node.focus();
      node.select();
      notice('已选中文字，请手动复制');
    }
  }
  return {
    init,
    src,
    options,
    importFile,
    kit,
    briefs,
    copy,
    restore: (k) => replace(k, null, ''),
  };
})();
