'use strict';

const fresh = (name = '林听', node = 'intro') => ({
  node,
  i: 0,
  name,
  met: [],
  r: -1,
  heart: {},
  tune: 956,
  style: 0,
  close: 0,
  ending: '',
});
const next = {
  mic: 'pick',
  meetback: (s) => (s.met.length === 1 ? 'pick' : 'pair'),
  signal: 'date',
  finish: 'mix',
};
function step(s, v) {
  let t = JSON.parse(JSON.stringify(s)),
    a = script(s)[s.i];
  if (a.kind === 'line' && s.i + 1 < script(s).length) {
    t.i++;
    return t;
  }
  t.i = 0;
  if (a.kind === 'line') {
    const n = next[s.node];
    t.node = typeof n === 'function' ? n(s) : n;
  }
  if (a.kind === 'line' && s.node === 'meetback' && s.replay) {
    t.replay = false;
    t.met.push(s.oldmate);
    t.heart[s.oldmate] = 0;
    t.node = 'tuner';
  }
  if (a.kind === 'pick') {
    t.met.push(v);
    t.r = v;
    t.node = 'meet';
  }
  if (a.kind === 'pair') {
    t.r = v;
    t.node = 'tuner';
  }
  if (a.kind === 'mix') {
    t.order = v;
    t.node = 'air';
  }
  if (a.kind === 'tune') {
    t.node = 'signal';
    t.tune = 973;
  }
  if (a.kind === 'choice') {
    if (s.node === 'intro') {
      t.style = v;
      t.node = 'mic';
    }
    if (s.node === 'meet') {
      t.heart[s.r] = v;
      t.node = 'meetback';
    }
    if (s.node === 'date') {
      t.close = v;
      t.node = 'closer';
    }
    if (s.node === 'closer') {
      t.ending = v ? 'love' : 'friend';
      t.node = 'finish';
    }
  }
  return t;
}

function validStoryState(s) {
  if (
    !s ||
    typeof s.node !== 'string' ||
    !Number.isInteger(s.i) ||
    s.i < 0 ||
    typeof s.name !== 'string' ||
    s.name.length > 32 ||
    !Array.isArray(s.met) ||
    s.met.some((x) => !Number.isInteger(x) || x < 0 || x > 17) ||
    !Number.isInteger(s.r) ||
    s.r < -1 ||
    s.r > 17 ||
    new Set(s.met).size !== s.met.length ||
    !s.heart ||
    typeof s.heart !== 'object' ||
    Array.isArray(s.heart) ||
    Object.entries(s.heart).some(
      ([key, value]) => !/^(?:[0-9]|1[0-7])$/.test(key) || ![0, 1].includes(value),
    ) ||
    !Number.isInteger(s.tune) ||
    s.tune < 930 ||
    s.tune > 1010 ||
    ![0, 1].includes(s.style) ||
    ![0, 1].includes(s.close) ||
    !['', 'love', 'friend'].includes(s.ending) ||
    (s.order !== undefined && ![0, 1].includes(s.order)) ||
    (s.replay !== undefined && typeof s.replay !== 'boolean') ||
    (s.oldmate !== undefined && (!Number.isInteger(s.oldmate) || s.oldmate < 0 || s.oldmate > 17))
  )
    return false;
  if (Object.keys(s.heart).some((key) => !s.met.includes(Number(key)))) return false;
  const early = ['intro', 'mic', 'encore'].includes(s.node);
  const meet = ['meet', 'meetback'].includes(s.node);
  const paired = ['pair', 'tuner', 'signal', 'date', 'closer', 'finish', 'mix', 'air'].includes(
    s.node,
  );
  if (early && (s.met.length !== 0 || s.r !== -1)) return false;
  if (s.node === 'pick' && (s.met.length > 1 || (s.met.length ? !s.met.includes(s.r) : s.r !== -1)))
    return false;
  if (meet && (s.met.length < 1 || s.met.length > 2 || !s.met.includes(s.r))) return false;
  if (
    paired &&
    (s.met.length !== 2 || !s.met.includes(s.r) || s.met.some((id) => !(id in s.heart)))
  )
    return false;
  if (
    s.replay === true &&
    (!meet || s.met.length !== 1 || s.oldmate === undefined || s.oldmate === s.r)
  )
    return false;
  if (s.node === 'meetback' && !(s.r in s.heart)) return false;
  const concluding = ['finish', 'mix', 'air'].includes(s.node);
  if (concluding ? !['love', 'friend'].includes(s.ending) : s.ending !== '') return false;
  try {
    const line = script(s)[s.i];
    return (
      !!line &&
      Array.isArray(line.who) &&
      line.who.every((id) => Number.isInteger(id) && id >= 0 && id < cast.length)
    );
  } catch {
    return false;
  }
}
