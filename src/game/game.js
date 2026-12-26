'use strict';
const $ = (id) => document.getElementById(id);
const esc = (t) =>
  String(t)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
const paths = {
  mic: 'M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0ZM5 10v1a7 7 0 0 0 14 0v-1M12 18v3M8 21h8',
  reset: 'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7',
  play: 'M6 4l14 8-14 8Z',
  book: 'M3 5Q8 3 12 6Q16 3 21 5V20Q16 18 12 21Q8 18 3 20ZM12 6V21',
  mail: 'M3 5h18v14H3zM3 6l9 7 9-7',
  disk: 'M4 3H17L21 7V21H3V3ZM7 3V9H16V3M7 21V14H17V21',
  load: 'M3 19V5H10L13 8H21V11M3 19l3-8H22L19 20H3Z',
  home: 'M2 11L12 3 22 11M5 9V21H10V14H14V21H19V9',
  sound: 'M3 9H7L12 5V19L7 15H3ZM16 8Q20 12 16 16M19 5Q25 12 19 19',
  mute: 'M3 9H7L12 5V19L7 15H3ZM16 9L22 15M22 9L16 15',
  expand: 'M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15',
  back: 'M9 5L3 11L9 17M3 11H15C22 11 22 20 15 20',
  fast: 'M3 5L12 12L3 19ZM12 5L21 12L12 19Z',
  gear: 'M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6M10 2H14L15 5L17 6L20 5L22 9L20 11V13L22 15L20 19L17 18L15 19L14 22H10L9 19L7 18L4 19L2 15L4 13V11L2 9L4 5L7 6L9 5Z',
  list: 'M3 5H4M8 5H21M3 12H4M8 12H21M3 19H4M8 19H21',
  eye: 'M2 12C7 3 17 3 22 12C17 21 7 21 2 12ZM15 12A3 3 0 1 0 9 12A3 3 0 1 0 15 12',
  heart: 'M12 21C8 17 2 14 2 8C2 2 9 2 12 7C15 2 22 2 22 8C22 14 16 17 12 21Z',
  close: 'M5 5L19 19M19 5L5 19',
  music:
    'M9 17V5L21 3V15M9 8L21 6M9 17A3.5 2.6 0 1 1 2 17A3.5 2.6 0 1 1 9 17M21 15A3.5 2.6 0 1 1 14 15A3.5 2.6 0 1 1 21 15',
  photo: 'M3 4H21V20H3ZM3 17L9 11L13 15L16 12L21 17M16 8A1 1 0 1 0 14 8A1 1 0 1 0 16 8',
  user: 'M12 3A4.5 4.5 0 1 0 12 12A4.5 4.5 0 1 0 12 3M4 21C4 12 20 12 20 21Z',
  lock: 'M5 10H19V21H5ZM8 10V7A4 4 0 0 1 16 7V10M12 15V17',
  plus: 'M5 12H19M12 5V19',
  minus: 'M5 12H19',
  auto: 'M7 4H17L21 8L17 12M21 8H7C2 8 2 17 7 17H17M8 13L4 17L8 21',
  clock: 'M12 2A10 10 0 1 1 12 22A10 10 0 1 1 12 2M12 6V12L16 15',
  note: 'M4 20L6 14L17 3L21 7L10 18ZM14 6L18 10M14 20H21',
  paper: 'M2 10L22 3L15 22L10 14L2 10ZM10 14L22 3',
  info: 'M12 2A10 10 0 1 1 12 22A10 10 0 1 1 12 2M12 11V17M12 7V7.2',
};

const icon = (k) =>
  k
    ? '<svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><path d="' + paths[k] + '"/></svg>'
    : '';
const btn = (act, label, ic = '', cl = '', extra = '') =>
  '<button type="button" data-do="' +
  act +
  '" class="' +
  cl +
  '" ' +
  extra +
  '>' +
  icon(ic) +
  label +
  '</button>';
const circle = (a, h, i) => btn(a, '', i, 'round', 'aria-label="' + h + '" title="' + h + '"');
const eq = () =>
  [40, 73, 100, 55, 33]
    .map((v, i) => '<i style="height:' + v + '%;animation-delay:-' + i * 0.32 + 's"></i>')
    .join('');
const bgKey = (v) => (typeof v === 'number' ? 'bg' + v : v);
const art = (k) => 'art/' + k + '.webp' + (/^a[345]$/.test(k) ? '?v=art6' : '');
// Select the next visible scenes, never the whole 50+ MB game on startup.
// Follow deterministic lines across scene boundaries; branch only once a
// character has been selected or the next choice is small and known.
function routeAssets(seed, steps = 8, branch = true) {
  const items = [],
    seen = new Set();
  const add = (kind, url) => {
    const k = kind + '|' + url;
    if (!seen.has(k)) {
      seen.add(k);
      items.push({ kind, url });
    }
  };
  let s = seed;
  for (let i = 0; i < steps && s?.node; i++) {
    const lines = script(s),
      l = lines[s.i];
    if (!l) break;
    const take = cue(l, s);
    if (take) add('audio', 'voices/' + take.code + '.mp3?v=1.0.1');
    add('image', art(bgKey(l.bg)));
    for (const id of l.who) {
      add('image', art('p' + id));
      add('image', art('a' + id));
      const exp = portraitActing.playing(l, s, id, lines);
      if (exp) add('image', art(exp));
    }
    if (l.music) add('audio', jukebox.src(l.music));
    if (l.kind === 'line') {
      s = step(s);
      continue;
    }
    if (branch && l.kind === 'choice')
      for (const o of l.options) {
        for (const j of routeAssets(step(s, o.value), 3, false)) add(j.kind, j.url);
      }
    break;
  }
  return items;
}
function warmRoute(s) {
  assetWarm.plan(routeAssets(s));
}
function warmHome() {
  const saved = read('auto')?.s;
  const opening = routeAssets(fresh(read('user', '林听'), 'intro'), 8);
  assetWarm.plan(saved ? [...routeAssets(saved, 6), ...opening] : opening);
}

const key = 'summer-reply-fm973-v2-';
let temp = {},
  saveState = 'idle',
  saveEpoch = 0,
  saveClock = 0,
  importedSave = null;
const mirrored = [
  'auto',
  ...Array.from({ length: 8 }, (_, i) => 'save' + i),
  'record',
  'seen',
  'options',
  'user',
];
const isSlot = (k) => k === 'auto' || /^save[0-7]$/.test(k);
function localRead(k) {
  try {
    return JSON.parse(localStorage.getItem(key + k));
  } catch {
    return null;
  }
}
function read(k, f = null) {
  return (Object.hasOwn(temp, k) ? temp[k] : localRead(k)) ?? f;
}
function localWrite(k, raw) {
  try {
    localStorage.setItem(key + k, raw);
    return localStorage.getItem(key + k) === raw;
  } catch {
    return false;
  }
}
function saveBadge() {
  const el = $('autoSaveBadge');
  if (el) {
    el.textContent = saveLabel();
    el.dataset.state = saveState;
  }
}
function saveLabel() {
  return {
    idle: '自动存档',
    saving: '自动存档中…',
    saved: '自动存档 ✓',
    blocked: '存档未写入 · 请导出',
  }[saveState];
}
function write(k, v) {
  let raw;
  try {
    raw = JSON.stringify(v);
    temp[k] = JSON.parse(raw);
  } catch {
    return Promise.resolve(false);
  }
  const local = localWrite(k, raw),
    ticket = k === 'auto' ? ++saveEpoch : 0;
  if (k === 'auto') {
    saveState = local ? 'saved' : 'saving';
    saveBadge();
  }
  const backup = mirrored.includes(k) ? saveMirror.put(key + k, raw) : Promise.resolve(false);
  return backup.then(
    (ok) => {
      if (k === 'auto' && ticket === saveEpoch) {
        saveState = local || ok ? 'saved' : 'blocked';
        saveBadge();
      }
      return local || ok;
    },
    () => {
      if (k === 'auto' && ticket === saveEpoch) {
        saveState = local ? 'saved' : 'blocked';
        saveBadge();
      }
      return local;
    },
  );
}
function validPosition(s) {
  return validStoryState(s);
}
function validSave(v) {
  return !!(
    v &&
    Number.isFinite(v.at) &&
    validPosition(v.s) &&
    Array.isArray(v.p) &&
    v.p.length <= 2500 &&
    v.p.every(validPosition)
  );
}
async function recoverSaves() {
  const backup = await saveMirror.recover(key, mirrored);
  for (const k of mirrored) {
    const v = backup[k],
      old = localRead(k);
    if (isSlot(k)) {
      if (validSave(v)) saveClock = Math.max(saveClock, v.at);
      if (validSave(old)) saveClock = Math.max(saveClock, old.at);
      if (validSave(v) && (!validSave(old) || v.at > old.at)) {
        temp[k] = v;
        localWrite(k, JSON.stringify(v));
      } else if (validSave(old)) saveMirror.put(key + k, JSON.stringify(old));
    } else if (old == null && v != null) {
      temp[k] = v;
      localWrite(k, JSON.stringify(v));
    }
  }
  const o = read('options', {}),
    r = read('record', {}),
    seenBefore = read('seen', []);
  Object.assign(options, o);
  Object.assign(record, r);
  if (Array.isArray(seenBefore)) seenBefore.forEach((k) => seen.add(k));
  if (validSave(read('auto'))) {
    saveState = 'saved';
    saveBadge();
  }
}

const options = read('options', {
    music: 56,
    effects: 55,
    speed: 64,
    auto: 3,
    size: 100,
    mute: false,
  }),
  seen = new Set(read('seen', [])),
  record = read('record', { cg: [], end: [], friends: [], encore: false, heart: [] });
options.voice ??= 85;
let state = null,
  trail = [],
  line = null,
  mode = '',
  typing = false,
  stamp = 0,
  tm = 0,
  rt = 0,
  me = 0,
  tab = '',
  lastPage = '',
  nowMusic = 'summer',
  prevMusic = '',
  wasRead = false;
let lineVoice = null,
  voiceInterrupted = false;
let title = $('title'),
  play = $('play'),
  overlay = $('overlay');
overlay.addEventListener(
  'error',
  (event) => {
    const img = event.target,
      fallback = img.dataset?.portraitFallback;
    if (fallback) {
      delete img.dataset.portraitFallback;
      img.src = fallback;
    }
  },
  true,
);
const open = () => !overlay.hidden;
function notice(m) {
  clearTimeout(me);
  $('notice').textContent = m;
  $('notice').classList.add('show');
  me = setTimeout(() => $('notice').classList.remove('show'), 2250);
}
function add(k, v) {
  if (!record[k].includes(v)) {
    record[k].push(v);
    write('record', record);
    return true;
  }
}
function soundset() {
  radio.set(options);
  document.documentElement.style.setProperty('--font', options.size / 100);
  write('options', options);
}
function song(n) {
  if (!n) return;
  nowMusic = n;
  radio.change(n);
}
function topbuttons() {
  return (
    (!options.mute && !radio.unlocked
      ? btn('soundStart', '开启声音', 'sound', 'chip soundStart')
      : circle('mute', options.mute ? '开启声音' : '静音', options.mute ? 'mute' : 'sound')) +
    (document.fullscreenEnabled ? circle('full', '切换全屏', 'expand') : '')
  );
}
function menu() {
  const yes = validSave(read('auto'));
  const items = [
    ['new', '开始游戏', 'paper'],
    ['continue', '继续游戏', 'play'],
    ['load', '读取存档', 'load'],
    ['album', '回忆相册', 'photo'],
    ['setting', '游戏设置', 'gear'],
  ];
  $('homeMenu').innerHTML = items
    .map(([a, l, i], k) =>
      btn(
        a,
        l,
        i,
        k === 0 ? 'chosen' : '',
        (k === 1 && !yes) || (k === 2 && !yes && !hasSave()) ? 'disabled' : '',
      ),
    )
    .join('');
  $('topbar').innerHTML = topbuttons();
  $('creditsBtn').innerHTML =
    btn('nightLobby', '电台夜话', 'mic', 'invite') + btn('credits', '制作与出处', 'info');
  document.querySelectorAll('#homeMenu button').forEach((b) => {
    const hi = () => {
      if (b.disabled) return;
      document.querySelector('#homeMenu .chosen')?.classList.remove('chosen');
      b.classList.add('chosen');
    };
    b.onpointerenter = hi;
    b.onfocus = hi;
  });
}
function home() {
  clearTimeout(me);
  $('notice').classList.remove('show');
  stop();
  closeModal(false);
  state = null;
  line = null;
  trail = [];
  play.hidden = true;
  title.hidden = false;
  play.className = '';
  menu();
  song('summer');
  warmHome();
}
function halt() {
  lineVoice = null;
  voiceInterrupted = false;
  studio.stop();
  soundPostcard.stop();
  clearTimeout(tm);
  cancelAnimationFrame(rt);
  typing = false;
  radio.noise(0);
}
function stop() {
  halt();
  mode = '';
  stamp++;
}
function saveValue() {
  saveClock = Math.max(Date.now(), saveClock + 1);
  return { s: state, p: trail, at: saveClock };
}
function hasSave() {
  return Array.from({ length: 8 }, (_, i) => read('save' + i)).some(validSave);
}
function autosave() {
  if (state) return write('auto', saveValue());
}
function start(s, p = []) {
  if (!validPosition(s) || !Array.isArray(p) || p.length > 2500 || !p.every(validPosition)) {
    notice('存档无法读取，当前进度保持不变');
    return;
  }
  stop();
  closeModal(false);
  state = JSON.parse(JSON.stringify(s));
  trail = JSON.parse(JSON.stringify(p));
  title.hidden = true;
  play.hidden = false;
  play.className = '';
  draw();
}
function pickName() {
  return $('playerName')?.value.trim().slice(0, 8) || read('user', '林听');
}
function newGame(node) {
  const n = pickName().replace(/[<>]/g, '') || '林听';
  write('user', n);
  start(fresh(n, node));
}
function current(a) {
  return script(a)[a.i];
}
function speaker(a, s = state) {
  return a.custom || (a.speaker === -2 ? '旁白' : a.speaker === -1 ? s.name : cast[a.speaker].name);
}
function readKey(l) {
  return [state.node, state.i, l.speaker, l.txt].join('|');
}
function dateLabel(day) {
  return day === 0 ? '尾声' : day === 1 ? '09.01' : '08.' + day;
}
function heads() {
  $('hud').innerHTML =
    '<div class="daycard"><b>' +
    dateLabel(line.day) +
    '</b><span>' +
    esc(line.title) +
    '<small>' +
    esc(line.place) +
    '</small><small id="autoSaveBadge" role="status" data-state="' +
    saveState +
    '">' +
    saveLabel() +
    '</small></span></div>' +
    topbuttons() +
    circle('setting', '设置', 'gear') +
    circle('askHome', '标题画面', 'home');
  const b = [
    ['back', '回退', 'back'],
    ['log', '回看', 'list'],
    ['auto', '自动', 'auto'],
    ['skip', '快进', 'fast'],
    ['save', '存档', 'disk'],
    ['load', '读档', 'load'],
    ['hide', '隐藏', 'eye'],
  ];
  $('actions').innerHTML = b
    .map(([k, n, i]) =>
      btn(
        k,
        n,
        i,
        mode === k ? 'on' : '',
        (!trail.length && ['log', 'back'].includes(k)) ||
          (line.kind !== 'line' && ['auto', 'skip'].includes(k))
          ? 'disabled'
          : '',
      ),
    )
    .join('');
}
function world(l, part) {
  const bg = $('world'),
    k = bgKey(l.bg),
    src = art(k);
  if (bg.dataset.pic !== k) {
    bg.dataset.pic = k;
    const show = (img) => {
      if (bg.dataset.pic !== k) return;
      const pic = img.isConnected ? img.cloneNode() : img;
      pic.alt = '';
      bg.style.backgroundImage = 'url(' + src + ')';
      bg.append(pic);
      while (bg.childElementCount > 2) bg.firstChild.remove();
      setTimeout(() => {
        if (bg.lastChild === pic) while (bg.childElementCount > 1) bg.firstChild.remove();
      }, 550);
    };
    const ready = assetWarm.readyImage(src);
    if (ready) show(ready);
    else
      assetWarm.image(src).then(show, () => {
        if (bg.dataset.pic === k) bg.dataset.pic = '';
      });
  }
  bg.className = l.who.length ? 'soft' : typeof l.bg === 'string' ? 'cg' : '';
  const ppl = $('people');
  if (ppl.dataset.people !== l.who.join(',')) {
    ppl.dataset.people = l.who.join(',');
    const actors = l.who.map((id) => {
      const el = document.createElement('div');
      el.className = 'actor';
      for (const [key, alt] of [
        ['p' + id, cast[id].name],
        ['a' + id, ''],
      ]) {
        const img = assetWarm.element(art(key));
        img.className = 'base';
        img.alt = alt;
        el.append(img);
      }
      return el;
    });
    ppl.replaceChildren(...actors);
  }
  Array.from(ppl.children).forEach((el, i) => {
    const id = l.who[i];
    el.classList.toggle('quiet', l.speaker >= 0 && id !== l.speaker);
    el.classList.toggle('tender', l.soft === id);
    const expression = portraitActing.playing(l, state, id, part);
    portraitActing.show(el, expression ? art(expression) : '');
  });
  if (k.startsWith('c') && +k.slice(1) < 18) {
    add('cg', +k.slice(1));
  }
}
function complete() {
  cancelAnimationFrame(rt);
  typing = false;
  if (line?.kind !== 'line') return;
  $('words').textContent = line.txt;
  $('corner').hidden = false;
  const k = readKey(line);
  if (!seen.has(k)) {
    seen.add(k);
    write('seen', Array.from(seen));
  }
  schedule();
}
// A voiced line is complete only after its own recording ends naturally,
// not merely when the player is idle (failure, timeout or interruption).
function voiceEnabled() {
  return !options.mute && options.voice > 0;
}
function playLineVoice(manual = false) {
  const entry = lineVoice;
  if (!entry) return;
  if (!voiceEnabled() || document.hidden) {
    if (manual) notice('请先开启声音，并调高角色音量');
    return;
  }
  entry.finished = false;
  entry.attempts++;
  studio.play(entry.take, manual, () => {
    if (lineVoice === entry) {
      entry.finished = true;
    }
  });
}
function autoVoiceReady() {
  if (document.hidden) return false;
  if (!lineVoice || !voiceEnabled()) return !studio.busy;
  if (lineVoice.finished) return !studio.busy;
  if (studio.busy) return false;
  if (lineVoice.attempts < 2) {
    playLineVoice();
    return false;
  }
  mode = '';
  heads();
  notice('本句原声尚未播完，自动播放已暂停。点击重听或自动可重试。');
  return false;
}
function schedule() {
  clearTimeout(tm);
  if (open() || !mode || typing || play.classList.contains('clear') || line?.kind !== 'line')
    return;
  const ticket = stamp;
  function next() {
    if (ticket !== stamp || !mode || open()) return;
    if (mode === 'auto' && !autoVoiceReady()) {
      if (mode === 'auto') tm = setTimeout(next, 180);
      return;
    }
    move();
  }
  tm = setTimeout(next, mode === 'skip' ? 72 : options.auto * 1000 + line.txt.length * 37);
}
function setMode(k) {
  if (line.kind !== 'line') return;
  if (k === 'skip' && !wasRead && !mode) {
    notice('这句还没读过。快进只跳过已读对白。');
    return;
  }
  mode = k === mode ? '' : k;
  heads();
  if (mode === 'skip') {
    studio.stop();
    if (typing) complete();
  }
  if (mode === 'auto' && lineVoice && !lineVoice.finished && !studio.busy && voiceEnabled()) {
    lineVoice.attempts = 0;
    playLineVoice();
  }
  schedule();
}
function draw() {
  halt();
  stamp++;
  play.classList.remove('clear');
  const part = script(state);
  line = part[state.i];
  warmRoute(state);
  wasRead = line.kind === 'line' && seen.has(readKey(line));
  if (line.kind !== 'line' || (mode === 'skip' && !wasRead)) mode = '';
  song(line.music);
  world(line, part);
  heads();
  autosave();
  if (state.node === 'air' && state.i === 0 && mode !== 'skip') {
    const take = [state.r, state.met.find((j) => j !== state.r)];
    soundPostcard.play(...(state.order ? take.reverse() : take));
  }
  if (line.title === '留给你的 B 面') add('heart', state.r);
  $('events').innerHTML = '';
  $('events').scrollTop = 0;
  play.classList.toggle('busy', line.kind !== 'line');
  if (line.kind !== 'line') {
    renderEvent();
    return;
  }
  const take = cue(line, state);
  $('talkCtl').innerHTML =
    (take ? btn('listenAgain', '重听', 'sound') : '') + btn('talkHere', '夜话', 'mic');
  lineVoice = take ? { take, finished: false, attempts: 0 } : null;
  if (mode !== 'skip' && take) playLineVoice();
  const sp = $('speaker');
  sp.hidden = line.speaker === -2 && !line.custom;
  sp.style.setProperty(
    '--name',
    cast[line.speaker]?.color || (line.custom ? '#9b604e' : '#1c8ba6'),
  );
  sp.innerHTML = '<span><i class="eq">' + eq() + '</i>' + esc(speaker(line)) + '</span>';
  $('words').textContent = '';
  $('words').scrollTop = 0;
  $('corner').hidden = true;
  if (
    mode === 'skip' ||
    options.speed >= 100 ||
    matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    complete();
    return;
  }
  const started = performance.now(),
    txt = Array.from(line.txt),
    ms = Math.max(8, 73 - options.speed * 0.69);
  typing = true;
  function type(now) {
    const n = 1 + Math.trunc((now - started) / ms);
    if (n >= txt.length) {
      complete();
      return;
    }
    $('words').textContent = txt.slice(0, n).join('');
    rt = requestAnimationFrame(type);
  }
  rt = requestAnimationFrame(type);
}
function move(v) {
  if (!state || open()) return;
  if (play.classList.contains('clear')) {
    toggleClear();
    return;
  }
  if (typing) {
    complete();
    return;
  }
  if (line.kind !== 'line' && v === undefined) return;
  if (line.kind === 'pick') add('friends', v);
  const n = step(state, v);
  if (line.kind === 'choice' && ['meet', 'date'].includes(state.node) && v === 1) {
    radio.chord([659, 880, 987], 0.45, 0.08);
    notice(
      cast[state.r].name +
        '  ♥  心动印记 ' +
        (state.node === 'meet' ? 1 : state.heart[state.r] + 1) +
        '/2',
    );
  }
  trail.push(state);
  state = n;
  draw();
}
function back(i = trail.length - 1) {
  if (i < 0) return;
  const s = trail[i];
  start(s, trail.slice(0, i));
}
function advance() {
  if (!state || open()) return;
  if (play.classList.contains('clear')) return toggleClear();
  if (line.kind !== 'line') return;
  if (mode) {
    mode = '';
    heads();
    clearTimeout(tm);
    return;
  }
  if (!typing) radio.click();
  move();
}
function toggleClear() {
  play.classList.toggle('clear');
  if (play.classList.contains('clear')) {
    mode = '';
    heads();
    clearTimeout(tm);
  }
}
function card(id, action = 'profile', disabled = false, info = '') {
  const h = cast[id],
    got = record.end.some((e) => e.startsWith(id + '-'));
  return btn(
    action + ':' + id,
    '<div class="pic"><img src="' +
      art('p' + id) +
      '" alt="">' +
      (got ? '<span>' + icon('mail') + '</span>' : '') +
      '</div><b>' +
      h.name +
      '</b><small>' +
      (info || h.role) +
      '</small>',
    '',
    'card',
    'style="--hue:' + h.color + '" ' + (disabled ? 'disabled' : ''),
  );
}
function renderEvent() {
  const l = line,
    el = $('events');
  if (l.kind === 'choice') {
    el.innerHTML =
      '<div class="choices"><h2>' +
      esc(l.prompt) +
      '</h2>' +
      l.options
        .map((o, i) =>
          btn(
            'answer:' + o.value,
            o.txt,
            state.node === 'closer' ? (o.value ? 'heart' : 'mail') : 'paper',
            'option',
          ),
        )
        .join('') +
      '</div>';
  } else if (['pick', 'pair'].includes(l.kind)) {
    const pair = l.kind === 'pair';
    el.innerHTML =
      '<div class="surface"><div class="eyebrow">' +
      (pair ? '海风电台　·　双人试播' : '采音排班　/　0' + (state.met.length + 1) + '　·　02') +
      '</div><h2>' +
      l.prompt +
      '</h2><div class="minor">' +
      (pair ? '这位搭档会陪你走完她的个人故事。' : '选一张照片了解她。两个采音日需要不同的搭档。') +
      '</div><div class="roster ' +
      (pair ? 'pairs' : '') +
      '">' +
      (pair ? state.met : cast.map((h) => h.id))
        .map((i) =>
          card(
            i,
            'meetProfile',
            !pair && state.met.includes(i),
            pair
              ? (state.heart[i] ? '♥　' : '') + cast[i].title
              : state.met.includes(i)
                ? '已同行'
                : '',
          ),
        )
        .join('') +
      '</div></div>';
  } else if (l.kind === 'tune') {
    el.innerHTML =
      '<div class="surface radio"><div class="eyebrow">海风电台　·　右声道</div><h2>调到旧电台的频率</h2><p class="minor">机背的贴纸上写着 FM 97.3</p><div class="dial"><div class="ticks"></div><span id="hz"></span> <small>MHz</small></div><div class="tunes">' +
      circle('minus', '减少 0.1', 'minus') +
      '<input aria-label="调整频率" id="freq" type="range" min="930" max="1010" step="1" value="' +
      state.tune +
      '">' +
      circle('plus', '增加 0.1', 'plus') +
      '</div><div class="row">' +
      btn('find', '自动搜台', 'music', 'chip') +
      btn('listen', '接收信号', 'play', 'solid', 'id="receive"') +
      '</div></div>';
    tune(+state.tune);
  } else if (l.kind === 'mix') {
    const duo = [state.r, state.met.find((j) => j !== state.r)];
    if (state.order) duo.reverse();
    el.innerHTML =
      '<div class="surface mixer"><div class="eyebrow">海风电台　·　片头剪辑</div><h2>把两天的声音连起来</h2><div class="mixtracks">' +
      duo
        .map((j, i) =>
          btn(
            'sample:' + j,
            '<div><b>' +
              cast[j].name +
              '</b><br>' +
              cast[j].sample +
              '</div><div class="wave">' +
              Array.from(
                { length: 25 },
                (_, k) =>
                  '<i style="height:' +
                  (14 + Math.round(76 * Math.pow(Math.sin((j + 3) * k * 0.27), 2))) +
                  '%"></i>',
              ).join('') +
              '</div>',
            'play',
            'track',
            'style="--hue:' + cast[j].color + '"',
          ),
        )
        .join('') +
      '</div><div class="row">' +
      btn('swap', '调换顺序', 'auto', 'chip') +
      btn('audition', '连播试听', 'sound', 'chip') +
      btn('mixDone', '录入片头', 'disk', 'solid') +
      '</div></div>';
  } else if (l.kind === 'end') {
    const ex = state.node === 'encore',
      h = cast[state.r];
    if (ex) {
      record.encore = true;
      write('record', record);
    } else {
      add('end', state.r + '-' + state.ending);
      if (state.heart[state.r] && state.close) add('heart', state.r);
    }
    if (!ex) {
      record.mates ??= {};
      record.mates[h.id] = state.met.find((i) => i !== h.id);
      write('record', record);
    }
    let total = new Set(record.end.map((e) => e.split('-')[0])).size;
    el.innerHTML =
      '<div class="surface postcard"><div class="eyebrow">SUMMER REPLY　·　' +
      (ex ? '番外' : h.name + '　/　' + (state.ending === 'love' ? '恋爱结局' : '友情结局')) +
      '</div><h2>' +
      (ex ? '第十九封信' : h[state.ending]) +
      '</h2><p>' +
      (ex
        ? '九月的海风吹过月台。请带上你的耳机，下一站见。'
        : letters[state.r][state.ending === 'love' ? 0 : 1]) +
      '</p><div class="minor">收到回信 ' +
      record.end.length +
      ' / 36　·　' +
      (ex
        ? '番外已读'
        : state.heart[state.r] +
          state.close +
          ' / 2 心动印记' +
          (state.heart[state.r] && state.close
            ? '　·　已收到 B 面留言'
            : '　·　集齐两枚可收到 B 面留言')) +
      '</div><div class="footrow">' +
      (ex ? '' : btn('reanswer', '换个回答', 'back', 'chip')) +
      btn('newShift', '重新排班', 'mail', 'chip') +
      btn('album', '回忆相册', 'photo', 'chip') +
      btn('home', '标题画面', 'home', 'solid') +
      '</div>' +
      (ex
        ? ''
        : total >= 2
          ? '<div class="footrow">' +
            btn('encore', '番外　·　第十九封信', 'book', 'solid') +
            '</div>'
          : '<div class="minor" style="margin-top:14px">完成两位不同角色的故事，解锁番外《第十九封信》</div>') +
      '</div>';
    radio.seal();
  }
}
function tune(v) {
  const f = $('freq');
  if (!f) return;
  const prev = state.tune;
  f.value = v;
  state.tune = +f.value;
  $('hz').textContent = (state.tune / 10).toFixed(1);
  const dist = Math.abs(state.tune - 973);
  $('receive').disabled = !!dist;
  radio.noise(Math.min(1, dist / 14));
  if (!dist && prev !== 973) radio.seal();
  autosave();
}
function dialog(head, ic, body, sz = 'narrow', exit = 'close') {
  if (typing) complete();
  mode = '';
  clearTimeout(tm);
  radio.noise(0);
  soundPostcard.stop();
  studio.stop();
  if (state) heads();
  title.inert = true;
  play.inert = true;
  overlay.hidden = false;
  overlay.innerHTML =
    '<div class="surface ' +
    sz +
    '" role="dialog" aria-modal="true" aria-label="' +
    head +
    '"><div class="headrow"><h2>' +
    icon(ic) +
    head +
    '</h2>' +
    circle(exit, '返回', 'close') +
    '</div>' +
    body +
    '</div>';
  overlay.querySelector('button')?.focus({ preventScroll: true });
}
function closeModal(resume = true) {
  night.leave();
  studio.stop();
  title.inert = false;
  play.inert = false;
  overlay.hidden = true;
  overlay.innerHTML = '';
  tab = '';
  if (prevMusic) {
    song(prevMusic);
    prevMusic = '';
    $('topbar').innerHTML = topbuttons();
  }
  if (resume && state) {
    if (line?.kind === 'tune') tune(state.tune);
    schedule();
  }
}
function confirmBox(question, body, action, ok = '确定', cancel = 'close') {
  dialog(
    question,
    'mail',
    '<p>' +
      body +
      '</p><div class="footrow">' +
      btn(cancel, '取消', '', 'chip') +
      btn(action, ok, '', 'solid') +
      '</div>',
    'narrow',
    cancel,
  );
}
function setup() {
  dialog(
    '寄信人的名字',
    'note',
    '<label class="field">怎么称呼你？<input class="name" autocomplete="off" id="playerName" maxlength="8" placeholder="林听" value="' +
      esc(read('user', '林听')) +
      '"></label><p class="minor" style="margin-top:1em">点击画面或按空格继续。进度会在这台设备自动保存。' +
      (read('auto') ? '开始新故事将更新自动存档，手动存档会保留。' : '') +
      '</p><div class="footrow">' +
      (record.end.length ? btn('startLater', '从排班开始', 'mail', 'chip') : '') +
      btn('begin', '启程', 'paper', 'solid') +
      '</div>',
  );
  $('playerName').onkeydown = (e) => {
    if (e.key === 'Enter' && !e.isComposing) {
      e.stopPropagation();
      newGame('intro');
    }
  };
}
function slots(saving) {
  const list = (saving ? [] : ['auto']).concat(Array.from({ length: 8 }, (_, i) => 'save' + i));
  const body = list
    .map((k) => {
      const saved = read(k),
        v = validSave(saved) ? saved : null,
        a = v && current(v.s);
      const tag = k === 'auto' ? '自动存档' : '存档 0' + (+k.slice(-1) + 1);
      let inside =
        '<div class="blank">' +
        icon(saving ? 'plus' : 'disk') +
        '</div><b>' +
        tag +
        '</b><small>空白存档</small>';
      if (v) {
        inside =
          '<div class="savepic" style="background-image:url(' +
          art(bgKey(a.bg)) +
          ')">' +
          a.who
            .map((id) => {
              const base = art((id === a.soft ? 'a' : 'p') + id),
                act = portraitActing.playing(a, v.s, id, script(v.s));
              return (
                '<img src="' +
                (act ? art(act) : base) +
                '"' +
                (act ? ' data-portrait-fallback="' + base + '"' : '') +
                ' alt="">'
              );
            })
            .join('') +
          '</div><span class="stamp">' +
          tag +
          '</span><b>' +
          dateLabel(a.day) +
          '　' +
          esc(a.title) +
          '</b><small>' +
          esc(v.s.name) +
          '　' +
          new Date(v.at).toLocaleString('zh-CN', {
            month: 'numeric',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            hour12: false,
          }) +
          '</small>';
      }
      return btn(
        (saving ? 'store:' : 'resume:') + k,
        inside,
        '',
        'slot',
        !v && !saving ? 'disabled' : '',
      );
    })
    .join('');
  dialog(
    saving ? '保存进度' : '读取存档',
    saving ? 'disk' : 'load',
    '<div class="savegrid">' +
      body +
      '</div><div class="footrow minor">每句剧情自动保存；手动存档独立保留。若设备限制存储，可导出进度备份。</div><div class="footrow">' +
      btn('exportSave', '导出进度', 'disk', 'chip') +
      btn('importSave', '导入备份', 'load', 'chip') +
      '</div>',
    '',
  );
}
async function storeSave(k) {
  const ok = await write(k, saveValue());
  closeModal();
  if (ok) {
    radio.seal();
    notice('已保存到存档 0' + (+k.slice(-1) + 1));
  } else notice('设备阻止持久存储，请在存档页导出备份');
}
function restore(k) {
  const v = read(k);
  if (validSave(v)) start(v.s, v.p);
  else notice('这份存档无法读取，请选择其他存档或导入备份');
}
function exportSave() {
  const v = state ? saveValue() : read('auto');
  if (!validSave(v)) {
    notice('还没有可导出的游戏进度');
    return;
  }
  const u = URL.createObjectURL(
      new Blob([JSON.stringify({ format: 'summer-reply-save-v1', progress: v })], {
        type: 'application/json',
      }),
    ),
    a = document.createElement('a');
  a.href = u;
  a.download = 'SummerReply-save.json';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 60000);
}
function importSave() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json,application/json';
  input.onchange = async () => {
    try {
      const f = input.files[0];
      if (!f || f.size > 2 * 1024 * 1024) throw Error();
      const x = JSON.parse(await f.text());
      if (x.format !== 'summer-reply-save-v1' || !validSave(x.progress)) throw Error();
      importedSave = x.progress;
      confirmBox(
        '恢复这份进度？',
        '这会更新自动存档，其他手动存档保持不变。',
        'importConfirm',
        '恢复',
        'load',
      );
    } catch {
      notice('备份格式不正确或存档无法读取');
    }
  };
  input.click();
}
function importConfirm() {
  const v = importedSave;
  importedSave = null;
  if (validSave(v)) start(v.s, v.p);
}

function log() {
  const rows = trail
    .map((s, i) => [s, i, current(s)])
    .filter(([s, i, l]) => l.kind === 'line')
    .map(([s, i, l]) =>
      btn(
        'rewind:' + i,
        '<span><b>' +
          dateLabel(l.day) +
          '　' +
          esc(speaker(l, s)) +
          '</b>' +
          esc(l.txt) +
          '</span>',
      ),
    )
    .join('');
  dialog(
    '对白回看',
    'list',
    '<div class="minor">点击一段对白可回到当时，已解锁的回忆会保留。</div><div class="log">' +
      rows +
      '</div>',
    '',
  );
  let l = overlay.querySelector('.log');
  l.scrollTop = l.scrollHeight;
}
function profile(id, sel) {
  if (sel && state) {
    warmRoute(step(state, id));
  }
  const h = cast[id],
    cgs = record.cg.includes(id),
    win = record.end.includes(id + '-love'),
    buddy = record.end.includes(id + '-friend');
  const text =
    '<div class="profile" style="--hue:' +
    h.color +
    '"><div class="imgbox"><img src="' +
    art('p' + id) +
    '" alt="' +
    h.name +
    '"></div><div><div class="eyebrow">' +
    h.role +
    '　/　' +
    h.nick +
    '</div><h3>' +
    h.name +
    '</h3><p class="quote">' +
    h.blurb +
    '</p><div class="minor">个人篇　《' +
    h.title +
    '》</div>' +
    (sel
      ? '<div class="row">' +
        btn('decide:' + id, line.kind === 'pair' ? '交给她' : '和她采音', 'paper', 'solid') +
        btn('demo:' + id, '听她一句', 'sound', 'chip') +
        btn('close', '再看看', '', 'chip') +
        '</div>'
      : '<p class="minor" style="margin-top:1em">♡　' +
        (win ? h.love : '恋爱结局未解锁') +
        '<br>✉　' +
        (buddy ? h.friend : '友情结局未解锁') +
        '</p><div class="row">' +
        btn('onAir:' + id, '和她聊聊', 'mic', 'solid') +
        btn('demo:' + id, '试听声线', 'sound', 'chip') +
        (cgs ? btn('view:' + id, '查看插画', 'photo', 'chip') : '') +
        (record.heart.includes(id) ? btn('private:' + id, 'B 面留言', 'mail', 'chip') : '') +
        (win || buddy ? btn('replay:' + id, '重温个人篇', 'book', 'solid') : '') +
        '</div>') +
    '</div></div>';
  dialog(
    sel ? (line.kind === 'pair' ? '选择搭档' : '同行邀请') : '电台成员',
    'user',
    text,
    '',
    sel ? 'close' : 'album',
  );
}
function album(a = 'people') {
  tab = a;
  if (prevMusic && tab !== 'music') {
    song(prevMusic);
    prevMusic = '';
  }
  const n = new Set(record.end.map((k) => k.split('-')[0])).size;
  const switches = [
    ['people', '成员档案'],
    ['cg', '剧情插画'],
    ['end', '结局来信'],
    ['music', '音乐盒'],
  ]
    .map(([k, v]) => btn('page:' + k, v, '', 'chip ' + (a === k ? 'active' : '')))
    .join('');
  let body = '<div class="row">' + switches + '</div>';
  if (a === 'people')
    body += '<div class="roster">' + cast.map((h) => card(h.id)).join('') + '</div>';
  if (a === 'cg')
    body +=
      '<div class="gallery" style="margin-top:16px">' +
      cast
        .map((h) => {
          const u = record.cg.includes(h.id);
          return btn(
            'view:' + h.id,
            (u
              ? '<img src="' + art('c' + h.id) + '" alt="">'
              : '<div class="blank">' + icon('lock') + '</div>') +
              '<b>' +
              h.name +
              '</b><small>' +
              (u ? h.title : '在约会中解锁') +
              '</small>',
            '',
            'slot',
            u ? '' : 'disabled',
          );
        })
        .join('') +
      '</div>';
  if (a === 'end')
    body +=
      '<div style="margin-top:1em">' +
      cast
        .map(
          (h) =>
            '<div class="resultrow"><b>' +
            h.name +
            '</b>' +
            ['love', 'friend']
              .map((k) =>
                btn(
                  'ending:' + h.id + '-' + k,
                  record.end.includes(h.id + '-' + k) ? h[k] : '未收到',
                  k === 'love' ? 'heart' : 'mail',
                  'chip',
                  record.end.includes(h.id + '-' + k) ? '' : 'disabled',
                ),
              )
              .join('') +
            '</div>',
        )
        .join('') +
      '</div>';
  if (a === 'music') body += jukebox.options(nowMusic) + jukebox.kit();
  body +=
    '<div class="footrow">' +
    btn(
      'encore',
      n >= 2 ? '番外　·　第十九封信' : '完成两位角色的故事后解锁番外',
      n >= 2 ? 'book' : 'lock',
      'chip',
      n >= 2 ? '' : 'disabled',
    ) +
    '</div>';
  dialog(
    '回忆相册',
    'photo',
    '<p class="minor" style="margin:-6px 0 14px">个人插画 ' +
      record.cg.length +
      ' / 18　　结局来信 ' +
      record.end.length +
      ' / 36</p>' +
      body,
    'wide',
  );
}
function ending(id, t) {
  const h = cast[id];
  dialog(
    h[t],
    t === 'love' ? 'heart' : 'mail',
    '<div class="notes"><p>' +
      esc(h.name) +
      '　·　' +
      (t === 'love' ? '恋爱结局' : '友情结局') +
      '</p><p>' +
      letters[id][t === 'love' ? 0 : 1] +
      '</p></div><div class="footrow">' +
      btn('view:' + id, '查看插画', 'photo', 'chip') +
      btn('replay:' + id, '重温个人篇', 'book', 'solid') +
      '</div>',
    'narrow',
    'page:end',
  );
}
function view(id) {
  lastPage = tab === 'end' ? 'page:end' : tab === 'people' ? 'album' : 'page:cg';
  overlay.innerHTML =
    '<div class="cgview"><img alt="' +
    cast[id].title +
    '" src="' +
    art('c' + id) +
    '">' +
    circle(lastPage, '关闭插画', 'close') +
    '</div>';
}
function settings() {
  let vals = [
    ['music', '音乐音量', 0, 100, '%'],
    ['effects', '音效音量', 0, 100, '%'],
    ['voice', '角色音量', 0, 100, '%'],
    ['speed', '文字速度', 1, 100, ''],
    ['auto', '自动间隔', 1, 8, '秒'],
    ['size', '字号', 85, 125, '%'],
  ];
  let html = vals
    .map(
      ([k, v, min, max, u]) =>
        '<label class="pref"><span>' +
        v +
        '</span><input type="range" data-pref="' +
        k +
        '" min="' +
        min +
        '" max="' +
        max +
        '" value="' +
        options[k] +
        '"><output id="value' +
        k +
        '" data-unit="' +
        u +
        '">' +
        options[k] +
        u +
        '</output></label>',
    )
    .join('');
  dialog(
    '游戏设置',
    'gear',
    html +
      '<p class="minor" style="margin-top:1em">文字速度调至 100 即可整句显示。空格或回车推进，左方向键回退，H 隐藏界面，Esc 关闭菜单。快进会在新对白和选择前停下。</p><div class="footrow">' +
      btn(
        'mute',
        options.mute ? '开启声音' : '静音',
        options.mute ? 'mute' : 'sound',
        'chip',
        'id="mBtn"',
      ) +
      btn('credits', '制作与出处', 'info', 'chip') +
      btn('close', '完成', '', 'solid') +
      '</div>',
  );
}
function credits() {
  const link = (url, label) =>
    `<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`;
  const opus = (id) => `https://www.bilibili.com/opus/${id}`;
  const video = (id) => `https://www.bilibili.com/video/${id}/`;
  const douyin = (id) => `https://www.douyin.com/video/${id}`;
  const links = (to, items) => items.map(([id, label]) => link(to(id), label)).join(' · ');
  const artwork = links(opus, [
    ['1233069202138464289', '首批设定'],
    ['1236803362705375305', '第二批设定'],
    ['1242184338245681157', '混元设定'],
    ['1253808555541135367', 'JEV 设定'],
  ]);
  const bilibiliSources = links(video, [
    ['BV1GDdgBsE5A', '深度求职'],
    ['BV1zo736yEFZ', '小肥鱼真香'],
    ['BV1QGCCzPEye', '龙娘与雷达图'],
    ['BV1TmCZzBEvJ', '龙王归来'],
  ]);
  const douyinSources = links(douyin, [
    ['7718417950876650815', '摸鱼与查岗'],
    ['7718622653673639206', '哦鲸鲸与领米留言'],
    ['7718748330792209714', '胜利结算'],
    ['7717288287873944842', '蒸馏'],
    ['7717939590858662649', '大小姐转正'],
    ['7717715167227792675', '认脸与豆包'],
    ['7718905478021339123', '豆包取名'],
    ['7718279942756224271', '问三遍'],
  ]);
  const content = `
  <div class="notes">
   <h3>夏日回信 · 海风电台 FM 97.3</h3>
   <p>企划与制作：匀跃 Ranzevor。中文非商业同人视觉小说。</p>
   <div data-offline-release hidden></div>
   ${jukebox.kit(true)}
   <h3>人物设定与美术</h3>
   <p>角色原设：ZipZipPipe；DeepSeek 原角色：上善无形；女仆二设：ZipZipPipe。
    本作据原设重绘电台造型、表情、封面与插画。</p>
   <p>${link('https://aigengtu.com/refs', '梗鲸设定图库')} · ${artwork}</p>
   <p>${link('THIRD_PARTY_NOTICES.md', '逐项素材出处与许可')}</p>
   <h3>社区话题参考</h3>
   <p>社区话题经改写融入原创情节，未使用原视频、音轨或字幕。</p>
   <p>哔哩哔哩：${bilibiliSources}</p>
   <p>抖音：${douyinSources}</p>
   <h3>声音与字体</h3>
   <p>六首原创配乐使用 FluidSynth 与 TimGM6mb 渲染；提示音和电台底噪实时合成。
    固定对白使用 Qwen3-TTS 合成。标题字为马善政毛笔楷书子集（${link('type/OFL.txt', 'SIL OFL 1.1')}）。
    浏览器本机模型由 ${link('https://webllm.mlc.ai/', 'WebLLM')} 驱动。</p>
  </div>`;
  dialog('制作与出处', 'info', content, '');
  showOfflineRelease(overlay.querySelector('[data-offline-release]'));
}

async function showOfflineRelease(slot) {
  if (!slot || location.protocol === 'file:' || localRadio) return;
  const file = 'SummerReply-v1.0.1.zip';
  try {
    const response = await fetch(file, { method: 'HEAD', cache: 'no-store' });
    const type = response.headers.get('content-type') || '';
    if (
      !slot.isConnected ||
      !response.ok ||
      !/^(application\/(x-)?zip|application\/octet-stream)(?:;|$)/i.test(type)
    )
      return;
    slot.className = 'offline';
    slot.innerHTML = `
   <a class="solid" href="${file}" download>${icon('disk')} 下载离线版</a>
   <span>含配音和制作资料，不含模型权重。解压后打开 index.html。离线版与网页版分别保存进度。</span>`;
    slot.hidden = false;
  } catch {
    // The credits work on static hosts with no downloadable release alongside the game.
  }
}

function execute(a) {
  let [k, v] = a.split(':'),
    i = Number(v);
  if (!['mute', 'plus', 'minus', 'find'].includes(k)) radio.click();
  if (night.act(k, i)) return;
  switch (k) {
    case 'exportSave':
      exportSave();
      break;
    case 'importSave':
      importSave();
      break;
    case 'importConfirm':
      importConfirm();
      break;
    case 'listenAgain':
      mode = '';
      clearTimeout(tm);
      heads();
      if (lineVoice) {
        lineVoice.attempts = 0;
        playLineVoice(true);
      }
      break;
    case 'demo':
      studio.demo(i);
      break;
    case 'playNote':
      studio.notes(i);
      break;
    case 'replacement':
      jukebox.importFile(v);
      break;
    case 'original':
      jukebox.restore(v);
      break;
    case 'briefs':
      jukebox.briefs(i === 1);
      break;
    case 'copyPrompt':
      jukebox.copy();
      break;
    case 'new':
      setup();
      break;
    case 'begin':
      newGame('intro');
      break;
    case 'startLater':
    case 'newShift':
      newGame('pick');
      break;
    case 'continue':
      restore('auto');
      break;
    case 'load':
      slots(false);
      break;
    case 'save':
      slots(true);
      break;
    case 'store':
      if (read(v))
        confirmBox(
          '覆盖这个存档？',
          '之前保存在这个位置的进度会被替换。',
          'overwrite:' + v,
          '覆盖',
          'save',
        );
      else storeSave(v);
      break;
    case 'overwrite':
      storeSave(v);
      break;
    case 'resume':
      if (state)
        confirmBox(
          '读取存档？',
          '当前自动进度会被读入的进度替换。',
          'restore:' + v,
          '读取',
          'load',
        );
      else restore(v);
      break;
    case 'restore':
      restore(v);
      break;
    case 'back':
      back();
      break;
    case 'rewind':
      back(i);
      break;
    case 'log':
      log();
      break;
    case 'hide':
      toggleClear();
      break;
    case 'skip':
    case 'auto':
      setMode(k);
      break;
    case 'soundStart':
      radio.init();
      setTimeout(() => {
        if (radio.unlocked) {
          $('topbar').innerHTML = topbuttons();
          if (state) heads();
        }
      }, 400);
      break;
    case 'mute':
      options.mute = !options.mute;
      soundset();
      $('topbar').innerHTML = topbuttons();
      if (state) heads();
      if ($('mBtn'))
        $('mBtn').innerHTML =
          icon(options.mute ? 'mute' : 'sound') + (options.mute ? '开启声音' : '静音');
      if (!options.mute) radio.click();
      else {
        soundPostcard.stop();
        studio.stop();
      }
      break;
    case 'full':
      (document.fullscreenElement
        ? document.exitFullscreen()
        : document.documentElement.requestFullscreen()
      ).catch(() => notice('此视图不支持全屏'));
      break;
    case 'home':
      home();
      break;
    case 'askHome':
      confirmBox('回到标题画面？', '当前进度会自动保存。', 'home', '回到标题');
      break;
    case 'setting':
      settings();
      break;
    case 'album':
      album();
      break;
    case 'page':
      album(v);
      break;
    case 'ending':
      ending(...v.split('-'));
      break;
    case 'profile':
      profile(i, false);
      break;
    case 'meetProfile':
      profile(i, true);
      break;
    case 'view':
      view(i);
      break;
    case 'song':
      if (!prevMusic) prevMusic = nowMusic;
      options.mute = false;
      soundset();
      song(v);
      album('music');
      break;
    case 'credits':
      credits();
      break;
    case 'close':
      closeModal();
      break;
    case 'answer':
      move(i);
      break;
    case 'decide':
      closeModal(false);
      move(i);
      break;
    case 'minus':
      tune(state.tune - 1);
      break;
    case 'plus':
      tune(state.tune + 1);
      break;
    case 'find':
      tune(973);
      break;
    case 'private':
      dialog(
        cast[i].name + ' · B 面留言',
        'mail',
        '<div class="notes">' +
          extraNotes[i]
            .split('~')
            .map((t) => '<p>' + esc(t) + '</p>')
            .join('') +
          '</div><div class="footrow">' +
          btn('playNote:' + i, '听她的留言', 'sound', 'solid') +
          '</div>',
        'narrow',
        'profile:' + i,
      );
      break;
    case 'sample':
    case 'audition': {
      const take = [state.r, state.met.find((j) => j !== state.r)];
      if (state.order) take.reverse();
      const ids = k === 'audition' ? take : [i];
      if (!soundPostcard.play(...ids)) {
        notice('在设置里打开音效即可试听');
        break;
      }
      const bars = Array.from(document.querySelectorAll('.track'));
      for (const b of bars) {
        b.getAnimations({ subtree: true })
          .filter((a) => a.animationName === 'soundwave')
          .forEach((a) => a.cancel());
        const n = ids.indexOf(+b.dataset.do.split(':')[1]);
        if (n >= 0)
          b.querySelectorAll('.wave i').forEach((el, index) =>
            el.animate(
              [
                { transform: 'scaleY(1)' },
                { transform: 'scaleY(.25)' },
                { transform: 'scaleY(1)' },
              ],
              { duration: 300, iterations: 5, delay: n * 1800 + (index % 7) * 32 },
            ),
          );
      }
      break;
    }
    case 'swap':
      soundPostcard.stop();
      state.order = state.order ? 0 : 1;
      autosave();
      renderEvent();
      break;
    case 'mixDone':
      move(state.order || 0);
      break;
    case 'listen':
      if (state.tune === 973) move(1);
      break;
    case 'reanswer':
      back(trail.findLastIndex((l) => l.node === 'closer' && current(l).kind === 'choice'));
      break;
    case 'replay':
    case 'encore': {
      const branch = k === 'encore' ? 'bonus' : 'replayNow:' + i;
      if (state && line.kind !== 'end')
        confirmBox(
          '开始另一段故事？',
          '这会更新自动存档，手动存档和已收集的回忆会保留。',
          branch,
          '开始',
        );
      else execute(branch);
      break;
    }
    case 'bonus':
      newGame('encore');
      break;
    case 'replayNow': {
      let s = fresh(read('user', '林听'), 'meet');
      s.met = [i];
      s.r = i;
      s.replay = true;
      s.style = 1;
      s.oldmate = record.mates?.[i] ?? (i + 1) % 18;
      start(s);
      break;
    }
  }
}
// Mobile WebViews can stop audio on backgrounding/lock. Resume the same
// line on return instead of treating an interrupted recording as complete.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (state) autosave();
    voiceInterrupted = !!(
      lineVoice &&
      !lineVoice.finished &&
      voiceEnabled() &&
      mode !== 'skip' &&
      !open()
    );
    return;
  }
  if (
    voiceInterrupted &&
    lineVoice &&
    !lineVoice.finished &&
    mode !== 'skip' &&
    !open() &&
    voiceEnabled()
  ) {
    voiceInterrupted = false;
    lineVoice.attempts = 0;
    playLineVoice();
  }
  if (mode === 'auto' && !typing) schedule();
});
// Android grants activation on touch release/click, not always pointerdown.
// Keep subsequent gestures eligible to recover when a WebView interrupts audio.
for (const gesture of ['pointerdown', 'pointerup', 'touchend', 'click'])
  document.addEventListener(gesture, () => radio.init(), { capture: true, passive: true });
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-do]');
  if (b) {
    if (!b.disabled && (!open() || overlay.contains(b))) execute(b.dataset.do);
    return;
  }
  if (open()) {
    if (e.target === overlay) closeModal();
    else if (e.target.closest('.cgview')) execute(lastPage);
    return;
  }
  if (
    !state ||
    e.target.closest('#hud,#actions') ||
    (e.target.closest('#events') && !play.classList.contains('clear'))
  )
    return;
  advance();
});
document.addEventListener('input', (e) => {
  const f = e.target,
    k = f.dataset.pref;
  if (f.id === 'freq') {
    tune(+f.value);
    return;
  }
  if (!k) return;
  options[k] = +f.value;
  let o = $('value' + k);
  o.textContent = f.value + o.dataset.unit;
  if (k === 'music' || k === 'effects' || k === 'voice') {
    options.mute = false;
    $('mBtn').innerHTML = icon('sound') + '静音';
    $('topbar').innerHTML = topbuttons();
    if (state) heads();
  }
  soundset();
});
document.addEventListener('change', (e) => {
  if (e.target.dataset.pref === 'effects') radio.seal();
});
document.addEventListener('keydown', (e) => {
  if (e.metaKey || e.altKey || e.ctrlKey) return;
  radio.init();
  if (e.key === 'Escape') {
    if (open()) {
      const x = overlay.querySelector('.headrow .round,.cgview .round');
      if (x) x.click();
      else closeModal();
    } else if (state && play.classList.contains('clear')) toggleClear();
    else if (state) settings();
    return;
  }
  if (open() || e.target.tagName === 'INPUT') return;
  if (!state) {
    if (e.key === 'Enter' && e.target === document.body) {
      e.preventDefault();
      setup();
    }
    if (['ArrowDown', 'ArrowUp'].includes(e.key)) {
      e.preventDefault();
      const arr = Array.from(document.querySelectorAll('#homeMenu button:not(:disabled)'));
      const k = arr.findIndex((b) => b.classList.contains('chosen'));
      arr[(k + (e.key === 'ArrowDown' ? 1 : -1) + arr.length) % arr.length].focus();
    }
    return;
  }
  if (
    e.target.tagName === 'BUTTON' &&
    [' ', 'Enter'].includes(e.key) &&
    e.target.matches(':focus-visible')
  )
    return;
  if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') {
    e.preventDefault();
    advance();
  } else if (e.key === 'ArrowLeft') {
    e.preventDefault();
    back();
  } else if (e.key === 'h' || e.key === 'H') toggleClear();
  else if (e.key === 'a' || e.key === 'A') setMode('auto');
  else if (e.key === 's' || e.key === 'S') slots(true);
  else if (['1', '2'].includes(e.key) && line.kind === 'choice')
    move(line.options[+e.key - 1].value);
});
document.addEventListener('contextmenu', (e) => {
  if (state && !open()) {
    e.preventDefault();
    toggleClear();
  }
});
document.querySelector('.flecks').innerHTML = Array.from(
  { length: 26 },
  (_, i) =>
    '<i style="left:' +
    ((i * 31 + 8) % 102) +
    '%;animation-duration:' +
    (8 + (i % 11)) +
    's;animation-delay:-' +
    i * 1.67 +
    's"></i>',
).join('');
document.querySelector('.frequency i').innerHTML = eq();
$('corner').innerHTML = icon('paper');
window.addEventListener('pagehide', () => {
  if (state) autosave();
});
window.addEventListener('DOMContentLoaded', async () => {
  await recoverSaves();
  soundset();
  home();
  jukebox.init();
  radio.init(false);
});
