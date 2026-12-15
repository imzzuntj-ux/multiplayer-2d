const test=require('node:test');
const assert=require('node:assert/strict');
const M=require('../public/match.js');
const W=require('../public/world.js');
function scenario(gear=0,mode='solo'){
  const room=M.create(mode);
  const p=M.add(room,'p','A',0),q=M.add(room,'q','B',0);
  Object.assign(p,{x:6,z:16,yaw:0,gear});
  Object.assign(q,{x:6,z:7,yaw:Math.PI});
  return {room,p,q};
}
function shoot(room,p,at){
  const shot=M.launch(room,p,at);
  assert.ok(shot);
  assert.equal(room.shots.has(shot.id),true);
  const effects=[];
  for(let t=at+20;t<at+1500;t+=20){
    effects.push(...M.step(room,t,.02));
    if(!room.shots.size)break;
  }
  return {shot,effects};
}
test('waiting room, eight places and balanced teams',()=>{
  const room=M.create('team');
  M.add(room,'a','A',0);
  assert.equal(room.phase,'wait');
  for(let i=1;i<8;i++)assert.ok(M.add(room,String(i),'B',1000));
  assert.equal(room.end,601000);
  assert.equal(new Set([...room.players.values()].map(p=>p.x+','+p.z)).size,8);
  assert.deepEqual([...room.players.values()].map(p=>p.team),[0,1,0,1,0,1,0,1]);
  assert.equal(M.add(room,'9','X',2000),undefined);
});
for(const [i,g] of M.gear.entries())test(g.name+' travels and removes only its base HP',()=>{
  const {room,p,q}=scenario(i);
  const shot=M.launch(room,p,2000);
  assert.equal(shot.type,'launch');
  assert.equal(q.hp,100);
  assert.equal(M.launch(room,p,2010),undefined);
  const events=M.step(room,2010,.01);
  assert.equal(events.length,0);
  for(let t=2030;t<2800;t+=20)M.step(room,t,.02);
  assert.equal(q.hp,100-g.damage);
  assert.equal(q.back,0);assert.equal(p.score,0);
});
test('FROST slows movement, and the effect wears off after two seconds',()=>{
  const {room,p,q}=scenario(3);shoot(room,p,2000);
  assert.ok(q.slow>4000);
  const drive=(t)=>{const x=q.x;M.control(q,{dx:1},t);M.step(room,t,.05);return q.x-x;};
  assert.ok(Math.abs(drive(2800)-W.walk*.05*.65)<1e-8);
  assert.ok(Math.abs(drive(q.slow)-W.walk*.05)<1e-8);
});
test('INFERNO burn has two ticks, then clears',()=>{
  const {room,p,q}=scenario(2);shoot(room,p,2000);
  const first=q.burn.at;
  M.step(room,first,.02);assert.equal(q.hp,71);
  M.step(room,first+1000,.02);assert.equal(q.hp,65);assert.equal(q.burn,null);
});
test('ARC chains once; VOID pierces two robots',()=>{
  for(const i of [4,5]){
    const {room,p,q}=scenario(i);
    const r=M.add(room,'c','C',0);Object.assign(r,{x:i===4?8:6,z:3});
    const {effects}=shoot(room,p,2000);
    assert.equal(q.hp,100-M.gear[i].damage);
    assert.equal(r.hp,i===4?84:56);
    assert.equal(effects.some(e=>e.type==='chain'),i===4);
  }
});
test('gravity pulls survivors and area damage stays on the near side of walls',()=>{
  const {room,p,q}=scenario(1);Object.assign(q,{x:6.5,z:7});
  const x=q.x;shoot(room,p,2000);assert.equal(q.hp,68);assert.ok(q.x<x);
  Object.assign(p,{x:0,z:7});Object.assign(q,{x:0,z:-3,hp:100});
  shoot(room,p,4000);assert.equal(q.hp,100);
});
test('team shots and arc chains ignore teammates; KO counts and respawns in five seconds',()=>{
  const {room,p,q}=scenario(4,'team');
  const ally=M.add(room,'c','C',0);
  Object.assign(ally,{x:6,z:10});q.hp=29;
  const {effects}=shoot(room,p,2000);
  const hit=effects.find(e=>e.type==='damage');
  assert.equal(hit.target,q.id);assert.equal(hit.down,true);
  assert.equal(ally.hp,100);assert.deepEqual(room.teams,[1,0]);assert.equal(p.score,1);
  assert.equal(M.launch(room,q,3000),undefined);
  const back=q.back;
  M.step(room,back-1,.02);assert.equal(q.hp,0);
  M.step(room,back,.02);assert.equal(q.hp,100);assert.equal(q.shield,back+1500);
});
test('match expires, clears in-flight projectiles, and resets team scores and HP',()=>{
  const {room,p,q}=scenario(5,'team');
  q.hp=40;shoot(room,p,2000);
  assert.equal(M.launch(room,p,600000),undefined);
  M.launch(room,p,599999);
  M.step(room,600000,.05);assert.equal(room.phase,'result');assert.equal(p.score,1);
  assert.equal(room.shots.size,0);assert.deepEqual(room.teams,[1,0]);
  M.step(room,612000,.05);assert.equal(room.round,2);assert.equal(p.score,0);assert.equal(q.hp,100);
  assert.deepEqual(room.teams,[0,0]);
});
test('invalid input and stale movement',()=>{
  const {room,p}=scenario();
  M.control(p,{dx:Infinity,dz:NaN,gear:45,score:999,x:0,hp:500},1000);
  assert.deepEqual([p.dx,p.dz,p.gear,p.score,p.x,p.hp],[0,0,0,0,6,100]);
  M.control(p,{dx:1,dz:1,run:true},1000);
  M.step(room,1050,.05);assert.ok(Math.hypot(p.x-6,p.z-16)<.351);
  const x=p.x;M.step(room,1500,.05);assert.equal(p.x,x);
});
