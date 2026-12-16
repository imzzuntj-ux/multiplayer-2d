const test=require('node:test');
const assert=require('node:assert/strict');
const W=require('../public/world.js'),M=require('../public/match.js');

function match(champion,mode='solo'){
  const room=M.create(mode,{...W.maps[0],blocks:[]},true);
  const a=M.add(room,'a','First',0,champion);
  const b=M.add(room,'b','Second',0,'glacier');
  Object.assign(a,{x:0,z:4,yaw:0});
  Object.assign(b,{x:0,z:0});
  return {a,b,room};
}
for(const [name,attack,defend] of [['vector',2,1],['bastion',1,0],['glacier',0,2],['spark',0,2]]){
  test(name+' has offensive and defensive abilities before the ultimate',()=>{
    const {room,a,b}=match(name);
    M.cast(room,a,attack,2000);M.cast(room,a,defend,2200);
    assert.ok(b.hp<100&&a.guard>0&&a.guardUntil>2200);
  });
}
test('dash damages once along its path and cannot hit through a wall',()=>{
  const {room,a,b}=match('vector');
  const c=M.add(room,'c','Third',0);
  Object.assign(c,{x:0,z:-2});
  room.map.blocks.push({x:0,z:-1,y:0,h:4,w:4,d:.4});
  M.cast(room,a,3,2000);assert.equal(b.hp,62);assert.equal(c.hp,100);
});
test('chilled targets shatter and arc storm only jumps to a new target',()=>{
  const f=match('glacier');f.b.slow=2100;
  M.cast(f.room,f.a,3,2000);assert.equal(f.b.hp,48);
  const {room,a,b}=match('spark');
  const c=M.add(room,'c','Third',0);Object.assign(c,{x:0,z:-4.5});
  M.cast(room,a,3,2000);assert.equal(b.hp,58);assert.equal(c.hp,78);
});
test('MVP counts actual damage, locks on the final tick and resets on rematch',()=>{
  const {room,a,b}=match('bastion','team');
  b.hp=10;
  M.cast(room,a,1,2000);
  assert.deepEqual([a.damage,a.score,b.deaths],[10,1,1]);
  M.step(room,room.end,.05);
  const result=M.snapshot(room,room.end-1).result;
  assert.equal(result.mvp.id,a.id);
  room.players.delete(a.id);M.add(room,'c','New',room.end-100);
  assert.deepEqual(room.result.rows.map(p=>p.id),['a','b']);
  M.step(room,room.end,.05);
  assert.equal(room.result,null);assert.equal(b.deaths,0);
});
test('MVP ranks by tags, damage, fewer knockouts and entry order, skipping idle games',()=>{
  for(const [aStats,bStats,winner] of [
    [[0,0,0],[0,0,0],undefined],[[1,55,1],[0,85,0],'a'],[[1,40,0],[1,70,1],'b'],
    [[1,80,2],[1,80,1],'b'],[[1,80,2],[1,80,2],'a']
  ]){
    const {room,a,b}=match('vector');
    [a.score,a.damage,a.deaths]=aStats;[b.score,b.damage,b.deaths]=bStats;
    M.step(room,room.end,.05);
    assert.equal(room.result.mvp?.id,winner);
  }
});
for(const map of W.maps)test(map.id+' pads clear the ceiling and land on an upper surface',()=>{
  for(const pad of map.pads){
    const p={x:pad.x,y:pad.y,z:pad.z,vy:0,grounded:true};
    assert.ok(W.jump(p,map));
    let peak=p.y;
    for(let i=0;i<110;i++){
      const forward=map.id==='helios'?Math.sign(pad.z):-Math.sign(pad.z);
      const lateral=map.id==='reactor'&&!pad.y||map.id==='cargo'&&Math.abs(pad.x)>15;
      const dx=lateral?-Math.sign(pad.x):0,dz=lateral&&map.id==='reactor'?0:forward;
      W.motion(p,i<67?dx:0,i<67?dz:0,.02,false,map);
      peak=Math.max(peak,p.y);
    }
    assert.ok(peak>pad.y+5,map.id+' ceiling '+JSON.stringify(pad));
    assert.ok(p.grounded&&p.y>=pad.y+2.8,JSON.stringify({pad,p}));
  }
});
test('music samples and four ultimate cues are finite and have headroom',async()=>{
  const {instrument}=await import('../public/music.mjs');
  const {renderSound}=await import('../public/audio.mjs');
  for(const samples of [
    ...['felt','bow','horn','drum','brush','swell'].map(k=>instrument(k,44100)),
    ...['vector','bastion','glacier','spark'].map(k=>renderSound(k,1,44100))
  ]){
    const peak=samples.reduce((m,v)=>Math.max(m,Math.abs(v)),0);
    assert.ok(peak>.1&&peak<1,'peak '+peak);
  }
});

test('overlapping shields use the strongest active reduction and expire independently',()=>{
  const {room,a,b}=match('vector');
  M.cast(room,a,1,2000);M.cast(room,a,3,2050);
  Object.assign(a,{x:0,z:-3});
  Object.assign(b,{yaw:0});
  M.cast(room,b,0,2200);
  assert.equal(a.hp,89);
  M.cast(room,b,1,3900);
  assert.equal(a.hp,80);
});
