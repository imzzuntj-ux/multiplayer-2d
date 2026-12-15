const test=require('node:test');
const assert=require('node:assert/strict');
const M=require('../public/match.js');
const W=require('../public/world.js');
function pair(){
  const r=M.create(),p=M.add(r,'one','A',0),q=M.add(r,'two','B',0);
  Object.assign(p,{x:6,z:14,yaw:0});Object.assign(q,{x:6,z:6});
  return {r,p,q};
}
test('waiting room, 8 distinct spawns, ninth refused',()=>{
  const r=M.create();
  M.add(r,'a','A',0);
  assert.equal(r.phase,'wait');
  for(let i=1;i<8;i++)assert.ok(M.add(r,String(i),'B',1000));
  assert.equal(r.end,601000);
  assert.equal(new Set([...r.players.values()].map(p=>p.x+','+p.z)).size,8);
  assert.equal(M.add(r,'9','X',2000),undefined);
});
for(const [i,g] of M.gear.entries())test(g.name+' awards one point and respects cooldown',()=>{
  const {r,p,q}=pair();p.gear=i;
  assert.equal(M.tag(r,p,2000).hit,q.id);
  assert.equal(M.tag(r,p,2000+g.delay-1),undefined);
  assert.equal(M.tag(r,p,2000+g.delay).hit,null);
  assert.equal(p.score,1);
});
test('protected players, inactive interval, 5s recovery',()=>{
  const {r,p,q}=pair();
  assert.equal(M.tag(r,p,1).hit,null);
  M.tag(r,p,2000);
  assert.equal(M.tag(r,q,3000),undefined);
  M.step(r,6999,.05);assert.equal(M.snapshot(r,6999).players[1].back,1);
  M.step(r,7000,.05);assert.equal(q.back,0);assert.equal(q.shield,8500);
});
test('center block occludes even a wide field; pitch and range matter',()=>{
  const {r,p,q}=pair();p.gear=1;p.x=q.x=0;q.z=-6;
  assert.equal(M.tag(r,p,2000).hit,null);
  p.x=q.x=6;p.pitch=1;
  assert.equal(M.tag(r,p,4000).hit,null);
  p.gear=2;p.pitch=0;
  assert.equal(M.tag(r,p,6000).hit,null);
});
test('only nearest robot scores; state isolated across rooms',()=>{
  const {r,p,q}=pair(),other=pair();
  const third=M.add(r,'c','C',0);Object.assign(third,{x:6,z:10});
  assert.equal(M.tag(r,p,2000).hit,third.id);
  assert.equal(q.back,0);assert.equal(other.p.score,0);
});
test('ten minute cutoff, frozen results, new round reset',()=>{
  const {r,p}=pair();M.tag(r,p,2000);
  assert.equal(M.tag(r,p,600000),undefined);
  M.step(r,600000,.05);assert.equal(r.phase,'result');assert.equal(p.score,1);
  M.step(r,612000,.05);assert.equal(r.round,2);assert.equal(p.score,0);
  assert.equal(r.end,1212000);
});
test('invalid input, stale movement and diagonal speed cap',()=>{
  const {r,p}=pair();
  M.control(p,{dx:Infinity,dz:NaN,gear:45,score:999,x:0},1000);
  assert.deepEqual([p.dx,p.dz,p.gear,p.score,p.x],[0,0,0,0,6]);
  M.control(p,{dx:1,dz:1,run:true},1000);
  M.step(r,1050,.05);assert.ok(Math.hypot(p.x-6,p.z-14)<.351);
  const x=p.x;M.step(r,1500,.05);assert.equal(p.x,x);
  const pos={x:0,z:4};
  for(let i=0;i<100;i++)W.move(pos,0,-1,.05,true);
  assert.ok(pos.z>=2.5+W.radius);
});
