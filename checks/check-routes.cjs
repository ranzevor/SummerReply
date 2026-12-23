const fs = require('node:fs'),
  path = require('node:path'),
  vm = require('node:vm'),
  assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const read = (n) => fs.readFileSync(path.join(root, n), 'utf8');
const result = vm.runInNewContext(
  read('src/content/letters.js') +
    '\n' +
    read('src/content/plot.js') +
    '\n' +
    read('src/game/story-state.js') +
    `
(()=>{
 const reached=new Set();
 for(let id=0;id<18;id++)for(let outcome=0;outcome<2;outcome++){
  let s=fresh(), done=false;
  for(let i=0;i<300;i++){
   if(!validStoryState(s))throw Error('Invalid real state '+s.node+':'+s.i);
   const a=script(s)[s.i];
   if(!a)throw Error('Invalid state '+s.node+':'+s.i);
   if(a.kind==='end'){
    if(s.r!==id||s.ending!==(outcome?'love':'friend'))throw Error('Ending mismatch');
    reached.add(s.r+'-'+s.ending);done=true;break;
   }
   const v=a.kind==='pick'?(s.met.length?(id+1)%18:id):a.kind==='pair'?id:s.node==='closer'?outcome:1;
   s=step(s,v);
  }
  if(!done)throw Error('Did not reach ending');
 }
 let s=fresh('林听','encore'),bonus=false;
 for(let i=0;i<100;i++){const a=script(s)[s.i];if(a.kind==='end'){bonus=true;break} s=step(s,0)}
 if(!validStoryState(fresh()) || validStoryState({...fresh(),node:'mix',r:0,met:[0],heart:{0:1},ending:'love'}))throw Error('Invalid partner accepted');
 let replay=fresh('林听','meet');replay.met=[0];replay.r=0;replay.replay=true;replay.style=1;replay.oldmate=1;
 for(let i=0;i<300;i++){if(!validStoryState(replay))throw Error('Invalid real replay '+replay.node+':'+replay.i);const a=script(replay)[replay.i];if(a.kind==='end')break;replay=step(replay,1)}
 if(script(replay)[replay.i]?.kind!=='end')throw Error('Replay did not reach an ending');
 return JSON.stringify({cast:cast.length,mainEndings:reached.size,bonusEnding:bonus,replayEnding:true});
})()`,
  Object.create(null),
  { timeout: 15000 },
);
assert.deepEqual(JSON.parse(result), {
  cast: 18,
  mainEndings: 36,
  bonusEnding: true,
  replayEnding: true,
});
console.log(result);
