const test=require('node:test');
const assert=require('node:assert/strict');
const M=require('../public/match.js');
const W=require('../public/world.js');
function scenario(gear=0,mode='solo'){
  const room=M.create(mode,{...W.maps[0],blocks:[]},true);
  const p=M.add(room,'p','A',0),q=M.add(room,'q','B',0);
  Object.assign(p,{x:6,z:16,yaw:0,pitch:-.08,gear});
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
    if(!room.shots.size&&!room.fields.size)break;
  }
  return {shot,effects};
}
test('waiting room, eight places and balanced teams',()=>{
  const room=M.create('team',W.maps[0]);
  M.add(room,'a','A',0);
  assert.equal(room.phase,'wait');
  for(let i=1;i<8;i++)assert.ok(M.add(room,String(i),'B',1000));
  assert.equal(room.start,16000);assert.equal(room.end,616000);
  assert.equal(new Set([...room.players.values()].map(p=>p.x+','+p.z)).size,8);
  assert.deepEqual([...room.players.values()].map(p=>p.team),[0,1,0,1,0,1,0,1]);
  assert.equal(M.add(room,'9','X',2000),undefined);
});
for(const [i,g] of M.gear.entries())if(!g.melee)test(g.name+' travels and removes only its base HP',()=>{
  const {room,p,q}=scenario(i);
  const shot=M.launch(room,p,2000);
  assert.equal(shot.type,'launch');
  assert.equal(q.hp,100);
  assert.equal(M.launch(room,p,2010),undefined);
  const events=M.step(room,2010,.01);
  assert.equal(events.length,0);
  for(let t=2030;t<2980;t+=20)M.step(room,t,.02);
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
test('INFERNO burn has three ticks, then clears',()=>{
  const {room,p,q}=scenario(2);shoot(room,p,2000);
  const first=q.burn.at;
  M.step(room,first,.02);assert.equal(q.hp,69);
  M.step(room,first+1000,.02);assert.equal(q.hp,61);
  M.step(room,first+2000,.02);assert.equal(q.hp,53);assert.equal(q.burn,null);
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
  const x=q.x;shoot(room,p,2000);assert.equal(q.hp,75);assert.ok(q.x<x);
  room.map.blocks=[{x:0,y:0,z:0,w:5,d:5,h:3}];
  Object.assign(p,{x:0,z:7});Object.assign(q,{x:0,z:-3,hp:100});
  shoot(room,p,4000);assert.equal(q.hp,100);
});
test('team shots and arc chains ignore teammates; KO counts and respawns in five seconds',()=>{
  const {room,p,q}=scenario(4,'team');
  const ally=M.add(room,'c','C',0);
  Object.assign(ally,{x:6,z:10});q.hp=29;
  const {effects}=shoot(room,p,2000);
  assert.equal(p.coins,1150);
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
  assert.deepEqual(room.teams,[0,0]);assert.equal(p.coins,900);
});
test('invalid input and stale movement',()=>{
  const {room,p}=scenario();
  M.control(p,{dx:Infinity,dz:NaN,gear:45,score:999,x:0,hp:500},1000);
  assert.deepEqual([p.dx,p.dz,p.gear,p.score,p.x,p.hp],[0,0,0,0,6,100]);
  M.control(p,{dx:1,dz:1,run:true},1000);
  M.step(room,1050,.05);assert.ok(Math.hypot(p.x-6,p.z-16)<.351);
  const x=p.x;M.step(room,1500,.05);assert.equal(p.x,x);
});

test('precise headshot adds 50% and follows a jumping target',()=>{
  const first=scenario();
  first.p.pitch=0;
  const hit=shoot(first.room,first.p,2000).effects.find(e=>e.type==='damage');
  assert.equal(hit.head,true);assert.equal(hit.amount,36);
  const {room,p,q}=scenario();
  q.y=1.35;q.vy=0;q.grounded=false;
  p.pitch=.14;
  assert.equal(shoot(room,p,2000).effects.find(e=>e.type==='damage')?.head,true);
});
test('each arena has a walkable route up and down, an underpass and valid spawn points',()=>{
  const routes=[
    [0,26,0,-1],[ -24,-7,1,0],[-11,-21,0,1]
  ];
  const player=(x,z)=>({x,y:0,z,vy:0,grounded:true});
  const run=(p,map,dx,dz,frames)=>{for(let i=0;i<frames;i++)W.motion(p,dx,dz,.02,false,map);};
  for(const [index,layout] of W.maps.entries()){
    const [x,z,dx,dz]=routes[index],p=player(x,z);
    run(p,layout,dx,dz,157);
    assert.ok(p.y>=3.2-1e-6,layout.id+' stair route must reach the upper deck, y='+p.y);
    run(p,layout,-dx,-dz,180);
    assert.ok(p.y<.01,layout.id+' stair route must return to the lower floor');
    const platform=layout.blocks.find(b=>b.kind==='deck');
    const under=player(platform.x+1.6,platform.z+1.5);
    assert.ok(W.jump(under,layout));
    run(under,layout,0,0,10);
    assert.ok(under.y+W.height<=platform.y+.002);
    for(const [sx,sz] of layout.spawn)assert.ok(!layout.blocks.some(b=>b.y<W.height &&
      Math.abs(sx-b.x)<b.w/2+.38 && Math.abs(sz-b.z)<b.d/2+.38));
  }
});
test('jump lifts the avatar, prevents a second jump in air and lands',()=>{
  const {p,room}=scenario();
  assert.equal(W.jump(p,room.map),true);
  assert.equal(W.jump(p,room.map),false);
  for(let i=0;i<21;i++)W.motion(p,0,0,.02,false,room.map);
  assert.ok(p.y>1.25);
  for(let i=0;i<26;i++)W.motion(p,0,0,.02,false,room.map);
  assert.equal(p.y,0);assert.equal(p.grounded,true);
});
test('randomly assigned map is shared and persists during a room',()=>{
  const original=Math.random;
  try{
    for(const [i,map] of W.maps.entries()){
      Math.random=()=>(i+.4)/W.maps.length;
      const room=M.create();
      M.add(room,'A','A',0);M.add(room,'B','B',0);
      assert.equal(M.snapshot(room,0).map,map.id);
      assert.equal(M.snapshot(room,0).prep,15000);
    }
  }finally{Math.random=original;}
});
test('purchases persist through respawn, count caps apply and insufficient funds preserve balance',()=>{
  const {p,room}=scenario();
  assert.equal(M.buy(room,p,'flux',-1).ok,false);
  p.coins+=250;
  assert.equal(M.buy(room,p,'gear3',1).ok,true);
  assert.equal(p.coins,490);
  assert.equal(M.buy(room,p,'gear3',1).ok,false);
  assert.equal(M.buy(room,p,'gear4',1).ok,false);
  assert.equal(p.coins,490);
  assert.equal(M.buy(room,p,'scope',1).ok,true);
  assert.equal(p.coins,50);
  p.back=4000;M.step(room,4000,.02);
  assert.deepEqual([p.gear,p.owned,p.coins,p.scope],[3,9,50,1]);
});
test('scope increases reach only after purchase and only while active',()=>{
  const {p,room}=scenario();
  M.control(p,{gear:5,zoom:true,yaw:0},1600);
  assert.equal(p.gear,0);assert.equal(p.zoom,false);
  assert.equal(M.buy(room,p,'scope',1).ok,true);
  p.z=28;
  M.control(p,{zoom:true,yaw:0},2000);
  assert.equal(M.launch(room,p,2000).distance,52.5);
  M.control(p,{zoom:false,yaw:0},2400);
  assert.equal(M.launch(room,p,2400).distance,42);
});
test('flux and repair are consumable, and flux awards area damage',()=>{
  const {p,q,room}=scenario();p.coins+=250;
  assert.equal(M.buy(room,p,'repair',1).ok,true);
  assert.equal(M.buy(room,p,'flux',1).ok,true);
  assert.equal(M.buy(room,p,'flux',1).ok,true);
  assert.equal(M.buy(room,p,'flux',1).ok,false);
  assert.equal(M.use(room,p,'repair',2000),undefined);
  p.hp=50;assert.equal(M.use(room,p,'repair',2000).type,'repair');assert.equal(p.hp,85);
  assert.equal(M.use(room,p,'repair',2000),undefined);
  p.pitch=0;q.z=-9;
  const orb=M.use(room,p,'flux',2000);assert.equal(orb.type,'throw');assert.equal(p.flux,1);
  assert.ok(M.orbPosition(orb,orb.time)[2]<-8);
  assert.ok(M.orbPosition(orb,.4)[1]>orb.from[1]);
  for(let t=2020;t<3400;t+=20)M.step(room,t,.02);
  assert.equal(q.hp,64);
});

test('flux collides with walls along its arc and bursts on the near side',()=>{
  const {p,q,room}=scenario();
  p.pitch=0;q.z=4;
  room.map.blocks=[{x:6,y:0,z:6,w:3,d:1,h:4.5}];
  assert.ok(M.buy(room,p,'flux',1).ok);
  const orb=M.use(room,p,'flux',2000);
  assert.ok(orb.time<.5);
  let impact;
  for(let t=2020;t<2500;t+=20){
    impact??=M.step(room,t,.02).find(event=>event.type==='burst');
  }
  assert.ok(impact.to[2]>6.5);
  assert.equal(q.hp,100);
});
test('RIFT must be bought and hits all visible opponents within 2.6 m',()=>{
  const {p,q,room}=scenario(0,'team');
  q.z=14;
  const ally=M.add(room,'a','ALLY',0);
  Object.assign(ally,{x:6,z:15});
  M.control(p,{yaw:0,pitch:0,gear:6},2000);
  assert.equal(p.gear,0);
  assert.ok(M.buy(room,p,'gear6',1).ok);
  assert.equal(p.coins,470);
  assert.equal(p.gear,6);
  assert.equal(M.launch(room,p,2000).type,'melee');
  const hit=M.step(room,2020,.02).find(event=>event.type==='damage');
  assert.equal(hit.target,q.id);assert.equal(hit.head,false);assert.equal(hit.amount,64);
  assert.equal(ally.hp,100);
  assert.equal(M.launch(room,p,2100),undefined);

  q.z=13.25;p.zoom=true;
  assert.equal(M.launch(room,p,2600).distance,2.6);
  assert.deepEqual(M.step(room,2620,.02),[]);

  Object.assign(q,{x:7.9,z:15.7});
  M.launch(room,p,3200);
  assert.equal(M.step(room,3220,.02)[0].target,q.id);

  Object.assign(q,{x:6,z:14,hp:100,back:0});
  room.map.blocks=[{x:6,y:0,z:15,w:2,d:.25,h:3}];
  M.launch(room,p,3800);
  assert.deepEqual(M.step(room,3820,.02),[]);
});

test('knockout gates, elimination, late entry and five round wins',()=>{
  const room=M.create('knockout'),a=M.add(room,'a','A',0),b=M.add(room,'b','B',0);
  const c=M.add(room,'c','C',0),d=M.add(room,'d','D',0);
  assert.equal(room.map,W.knockout);
  for(let round=1;round<=5;round++){
    assert.equal(room.stage,round);
    assert.ok(a.z<=-22.5&&b.z>=22.5);
    a.z=-22.55;
    M.control(a,{dz:1},room.start-10);M.step(room,room.start-10,.1);
    assert.ok(a.z<=-22.5);assert.equal(M.launch(room,a,room.start-1),undefined);
    let t=room.start+10;
    M.control(a,{dz:1},t);M.step(room,t,.1);assert.ok(a.z>-22.5);
    Object.assign(a,{x:-13,z:2,yaw:0,gear:6});Object.assign(b,{x:-13,z:4,hp:10});
    M.launch(room,a,t);M.step(room,t+20,.02);assert.equal(b.hp,0);
    M.step(room,t+6010,.02);assert.ok(b.back&&b.hp===0);
    if(round===1){const late=M.add(room,'late','Late',t+6100);assert.ok(late.back);room.players.delete('late');}
    Object.assign(d,{x:-13,z:1,hp:10});M.launch(room,a,t+6500);
    M.step(room,t+6520,.02);M.step(room,t+6540,.02);
    assert.equal(room.teams[0],round);
    if(round<5){assert.equal(room.phase,'roundEnd');M.step(room,room.end,.02);}
  }
  assert.equal(room.phase,'result');assert.equal(room.result.mvp.id,a.id);
});
test('successive shots build muzzle climb and a dispersion cone which settles at rest',()=>{
  const {room,p}=scenario();
  p.pitch=0;
  const first=M.launch(room,p,2000),next=M.launch(room,p,2330),third=M.launch(room,p,2660);
  assert.equal(first.dir[1],0);assert.ok(third.heat>next.heat&&next.heat>first.heat);
  assert.ok(next.kickUp>first.kickUp);
  const settled=M.launch(room,p,10000);
  assert.equal(settled.heat,1);assert.ok(Math.abs(settled.dir[1])<.00001);
});

test('RIFT simultaneously strikes enemies on opposite sides while ignoring allies',()=>{
  const {room,p,q}=scenario(6,'team');
  const friend=M.add(room,'ally','Ally',0);
  const rear=M.add(room,'rear','Rear',0);
  Object.assign(q,{x:p.x,z:p.z-2});Object.assign(rear,{x:p.x,z:p.z+2});
  Object.assign(friend,{x:p.x+1,z:p.z});M.launch(room,p,2000);
  M.step(room,2020,.02);assert.deepEqual([q.hp,rear.hp,friend.hp],[36,36,100]);
});
test('knockout time limit compares survivors then HP, exact ties replay',()=>{
  const room=M.create('knockout');M.add(room,'a','A',0);
  const b=M.add(room,'b','B',0);
  M.step(room,room.end,.05);assert.equal(room.lastWinner,null);assert.deepEqual(room.teams,[0,0]);
  M.step(room,room.end,.05);b.hp=98;M.step(room,room.end,.05);assert.deepEqual(room.teams,[1,0]);
});
