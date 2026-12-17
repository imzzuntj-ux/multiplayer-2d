const test=require('node:test');
const assert=require('node:assert/strict');
const A=require('../public/awards.js'), M=require('../public/match.js');
function match(mode='team',count=4){
  const room=M.create(mode);
  const players=Array.from({length:count},(_,i)=>M.add(room,String(i),'pilot '+i,0));
  return {room,players};
}
test('multi-kill inclusive rolling windows and independent life streak',()=>{
  const {room,players:[p,t]}=match();
  const kill=now=>A.kill(room,p,t,now,100,250).medal;
  assert.equal(kill(0),undefined);
  assert.equal(kill(10000).name,'더블킬');
  assert.equal(kill(20000).name,'트리플킬');assert.equal(p.streak,3);
  assert.equal(kill(30000).name,'쿼드라킬');
  assert.equal(kill(60000).name,'펜타킬');
  assert.equal(kill(90001).kind,'spree');assert.equal(p.streak,6);
  A.kill(room,t,p,90002,100,250);assert.equal(p.streak,0);assert.equal(p.multi,1);
  assert.equal(kill(90003).name,'더블킬');assert.equal(p.streak,1);
});
test('multi kill timeout resets at 10,001ms and 30,001ms',()=>{
  const {room,players:[p,t]}=match();
  for(const now of [0,10001,20001,30001,40001])A.kill(room,p,t,now,100,250);
  assert.equal(p.multi,4);
  A.kill(room,p,t,70002,100,250);assert.equal(p.multi,1);
});
test('all survival tiers advance across long breaks and repeat at eight-plus',()=>{
  const {room,players:[p,t]}=match('solo');
  const names=[];
  for(let i=1;i<=9;i++){const m=A.kill(room,p,t,i*40000,100,250).medal;if(m)names.push(m.name);}
  assert.equal(new Set(names.slice(0,6)).size,6);assert.equal(names[0],'학살자');assert.equal(names[6],names[5]);
});
test('10s damage and 5s support windows, several helpers and one payment per helper',()=>{
  const {room,players:[p,t,h,enemy,k,,s]}=match('team',7);
  const hit=(q,n,at)=>Object.assign(A.contribution(t,q.id),{damage:n,hit:at});
  hit(h,50,0);A.support(h,p,5000);A.control(h,t,5000);
  hit(k,20,0);A.support(s,p,5000);A.control(enemy,t,9000);
  const credit=A.kill(room,p,t,10000,100,250);
  assert.deepEqual(credit.assists.map(a=>a.coins),[150,100,100]);
  assert.deepEqual([h.assists,k.assists,s.assists,enemy.assists],[1,1,1,0]);
  assert.equal(t.contributions.size,0);
  hit(h,80,0);hit(k,19,9999);A.control(k,t,5000);
  assert.deepEqual(A.kill(room,p,t,10001,100,250).assists,[]);
});
test('damage and skill support reach live assist stats and frozen MVP rows',()=>{
  const {room,players:[p,t,h]}=match('team');
  const now=room.start+2000;
  room.map={...room.map,blocks:[]};
  Object.assign(h,{champion:'vector',x:4,z:8,yaw:0,pitch:0});
  Object.assign(t,{x:4,z:5});
  M.cast(room,h,2,now);
  Object.assign(p,{x:4,z:5.8,gear:6});t.hp=50;
  M.launch(room,p,now+200);const e=M.step(room,now+201,.01).find(e=>e.down);
  assert.deepEqual(e.assists,[{id:h.id,coins:100}]);assert.equal(h.coins,1000);
  assert.equal(M.snapshot(room,now+201).players[2].assists,1);
  h.assists=3;
  M.step(room,room.end,.02);assert.equal(room.result.mvp.id,h.id);assert.equal(room.result.mvp.assists,3);
});
for(const teamAce of [false,true])test('knockout '+(teamAce?'team':'individual')+' ace only on winning stage',()=>{
  const {room,players}=match('knockout',10);
  assert.equal(new Set(players.map(p=>p.x+','+p.z)).size,10);
  assert.equal(M.add(room,'extra','extra',0),undefined);
  const allies=players.filter(p=>p.team===0),foes=players.filter(p=>p.team===1);
  for(let i=0;i<5;i++){
    const source=allies[teamAce?i:0],t=foes[i],now=room.start+2000+i*15000;
    Object.assign(source,{x:-13,z:1,gear:6});
    Object.assign(t,{x:-13,z:2,hp:30});M.launch(room,source,now);
    M.step(room,now+1,.02);
    assert.ok(t.back);if(i<4)assert.equal(A.ace(room,0),undefined);
  }
  const events=M.step(room,room.start+63000,.02);
  assert.equal(events[0].name,teamAce?'팀 에이스':'에이스');assert.equal(events[0].team,0);
  assert.equal(A.ace(room,1),undefined);assert.equal(room.phase,'roundEnd');
  M.step(room,room.end,.02);assert.equal(room.roundKills.size,0);
  assert.equal(A.ace(room,0),undefined);
});
