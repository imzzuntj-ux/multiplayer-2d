const test=require('node:test');
const assert=require('node:assert/strict');
const World=require('../public/world.js');
const Match=require('../public/match.js');
const {champions}=require('../public/champions.js');

function fixture(id,practice=true){
  const map={...World.maps[0],blocks:[]};
  const room=Match.create('team',map,practice);
  const p=Match.add(room,'one','QA one',0,id);
  const q=Match.add(room,'two','QA rival',0,'glacier');
  const ally=Match.add(room,'three','QA ally',0,'bastion');
  const other=Match.add(room,'four','QA second',0,'spark');
  Object.assign(p,{x:6,z:16,yaw:0,pitch:0,hp:70});
  Object.assign(q,{x:6,z:12.5,yaw:Math.PI});
  Object.assign(ally,{x:7,z:15,hp:70});
  Object.assign(other,{x:8,z:12.5});
  return {room,p,q,ally,other};
}
const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<.001,[actual,expected]);

const cases={
  vector:[
    ({p})=>close(p.z,10),
    ({p})=>{assert.equal(p.boost,1.35);assert.equal(p.boostUntil,5000);},
    ({q,ally})=>assert.deepEqual([q.hp,ally.hp],[74,70]),
    ({p})=>{close(p.z,9);assert.deepEqual([p.boost,p.guard,p.guardUntil],[1.45,.35,7000]);}
  ],
  bastion:[
    ({p})=>assert.deepEqual([p.guard,p.guardUntil],[.45,5000]),
    ({q,ally})=>{close(q.z,10);assert.deepEqual([q.hp,ally.hp],[82,70]);},
    ({p,ally,q})=>assert.deepEqual([p.hp,ally.hp,q.hp],[96,86,100]),
    ({p,ally,q})=>assert.deepEqual([p.guard,ally.guard,q.guard],[.55,.55,0])
  ],
  glacier:[
    ({q})=>assert.deepEqual([q.hp,q.slow],[82,4500]),
    ({q,ally})=>assert.deepEqual([q.hp,q.slow,ally.hp],[86,5000,70]),
    ({p,q})=>{close(p.z,20.5);assert.equal(q.slow,4000);},
    ({q,other})=>assert.deepEqual([q.hp,other.hp,q.slow],[64,64,7000])
  ],
  spark:[
    ({q,other,ally})=>assert.deepEqual([q.hp,other.hp,ally.hp],[80,88,70]),
    ({p})=>assert.equal(p.rapidUntil,6000),
    ({p,ally})=>assert.deepEqual([p.hp,ally.hp,ally.slow,ally.burn],[88,88,0,null]),
    ({p,q,other})=>assert.deepEqual([q.hp,other.hp,p.rapidUntil],[58,58,8000])
  ]
};
for(const champion of champions){
  for(const [index,ability] of champion.skills.entries())test(champion.name+' '+ability.name,()=>{
    const f=fixture(champion.id);
    if(champion.id==='spark'&&index===2){f.ally.slow=3000;f.ally.burn={owner:f.q.id,ticks:2,at:2200};}
    const events=Match.cast(f.room,f.p,index,2000);
    assert.equal(events[0]?.name,ability.name);
    assert.equal(events[0]?.ultimate,index===3);
    cases[champion.id][index](f);
    assert.equal(f.p.skillReady[index],2000+ability.cooldown);
    assert.deepEqual(Match.cast(f.room,f.p,index,2020),[]);
  });
}
test('champion choice is validated, initial online ultimate is gated and cooldown survives a respawn',()=>{
  const {room,p}=fixture('invalid',false);
  assert.equal(p.champion,'vector');
  const start=room.start;
  assert.deepEqual(Match.cast(room,p,0,start-1),[]);
  assert.deepEqual(Match.cast(room,p,3,start+29999),[]);
  assert.equal(Match.cast(room,p,3,start+30000)[0]?.ultimate,true);
  const ready=p.skillReady[3];
  p.back=start+35000;
  Match.step(room,start+35000,.05);
  assert.equal(p.skillReady[3],ready);
  assert.equal(p.guard,0);
  assert.deepEqual(Match.cast(room,p,-1,start+35001),[]);
  assert.equal(Match.snapshot(room,start+35001).players[0].champion,'vector');
});
test('solid cover stops skill damage and prevents a dash through a wall',()=>{
  const {room,p,q}=fixture('vector');
  room.map.blocks=[{x:6,y:0,z:14,w:4,d:.5,h:3}];
  Match.cast(room,p,2,2000);
  assert.equal(q.hp,100);
  Match.cast(room,p,0,2050);
  assert.ok(p.z>14.62);
});
test('guard reduces damage and SPARK haste reduces the weapon cooldown',()=>{
  const {room,p,q}=fixture('bastion');
  Match.cast(room,p,0,2000);
  const shot=Match.launch(room,q,2000);
  assert.ok(shot);
  Match.step(room,2050,.05);
  assert.equal(p.hp,50); // 36 headshot damage with 45% reduction.
  const other=fixture('spark');
  Match.cast(other.room,other.p,1,2000);
  Match.launch(other.room,other.p,2000);
  assert.equal(other.p.ready,2231);
});

test('Vector mark, stored pressure, proximity mine and circuit reset',()=>{
  const v=fixture('vector');
  Match.cast(v.room,v.p,0,2000);
  const mark=v.p.anchor;
  v.p.yaw=Math.PI;
  Match.cast(v.room,v.p,2,2100);assert.equal(v.q.hp,62);
  Match.cast(v.room,v.p,1,2200);close(v.p.z,mark.z);assert.equal(v.p.anchor,null);
  const b=fixture('bastion');Match.cast(b.room,b.p,0,2000);
  Match.launch(b.room,b.q,2010);Match.step(b.room,2050,.05);
  assert.ok(b.p.pressure>0);const pressure=b.p.pressure;
  Match.cast(b.room,b.p,1,2100);assert.equal(b.q.hp,82-pressure);assert.equal(b.p.pressure,0);
  const ice=fixture('glacier');
  ice.q.z=ice.other.z=-8;Match.cast(ice.room,ice.p,1,2000);assert.equal(ice.room.mines.length,1);
  ice.q.z=13;Match.step(ice.room,2300,.05);assert.equal(ice.q.hp,86);assert.equal(ice.room.mines.length,0);
  const spark=fixture('spark');Match.cast(spark.room,spark.p,0,2000);
  Match.cast(spark.room,spark.p,1,2200);assert.ok(Match.cast(spark.room,spark.p,0,2400).length);
});
