// Identical simulation for local practice and server rooms. Times in ms.
(function (root) {
  const W = typeof module === 'object' ? require('./world.js') : root.World;
  const duration = 600000, recovery = 5000, intermission = 12000;
  const gear = [
    ['PULSE', '#47ceff', 380, 42, .10, '빠른 청색 파동'],
    ['GRAVITON', '#b990ff', 1100, 28, .68, '넓은 중력장'],
    ['INFERNO', '#ff813e', 230, 14, .40, '근거리 연속 플라스마'],
    ['FROST', '#a4fffa', 820, 38, .33, '긴 사거리의 얼음 결정'],
    ['ARC', '#ffeb67', 490, 22, .44, '가까운 전기 방전'],
    ['VOID', '#fc70c4', 950, 70, .16, '초장거리 공허 파동']
  ].map(([name,color,delay,range,width,description])=>({name,color,delay,range,width,description}));
  const colors=['#38bdf8','#fbbf24','#a78bfa','#34d399','#fb7185','#60a5fa','#f97316','#e879f9'];
  function create() {
    return {players:new Map(), phase:'wait', end:0, round:0};
  }
  function spawn(room,p,now) {
    let best = -1;
    for (const [x,z] of W.spawn) {
      let dist=Infinity;
      for (const q of room.players.values()) {
        if(q!==p && !q.back) dist=Math.min(dist,Math.hypot(q.x-x,q.z-z));
      }
      if(dist>best){best=dist;p.x=x;p.z=z;}
    }
    Object.assign(p,{dx:0,dz:0,run:false,yaw:Math.atan2(p.x,p.z),pitch:0,
      back:0,ready:now,shield:now+1500,life:p.life+1,last:now});
  }
  function begin(room,now) {
    room.phase='play';room.end=now+duration;room.round++;
    for(const p of room.players.values()){p.score=0;p.back=-1;}
    for(const p of room.players.values()) spawn(room,p,now);
  }
  function add(room,id,name,now) {
    if(room.players.size>=8 || room.players.has(id))return;
    const color=colors.find(c=>![...room.players.values()].some(q=>q.color===c));
    const p={id,name,color,gear:0,score:0,life:0};
    room.players.set(id,p);
    spawn(room,p,now);
    if(room.phase==='wait' && room.players.size>=2)begin(room,now);
    return p;
  }
  const limit=(v,n)=>Number.isFinite(v)?Math.max(-n,Math.min(n,v)):0;
  function control(p,data,now) {
    if(!p || p.back || !data)return;
    p.dx=limit(data.dx,1);p.dz=limit(data.dz,1);
    p.yaw=limit(data.yaw,Math.PI);p.pitch=limit(data.pitch,1.45);
    if(Number.isInteger(data.gear)&&gear[data.gear])p.gear=data.gear;
    p.run=data.run===true;p.last=now;
  }
  function step(room,now,dt) {
    if(room.phase==='play' && now>=room.end){
      room.phase='result';room.end=now+intermission;
    }
    if(room.phase==='result'){
      if(now<room.end)return;
      if(room.players.size>=2)begin(room,now);
      else {
        room.phase='wait';room.end=0;
        for(const p of room.players.values()){p.score=0;spawn(room,p,now);}
      }
    }
    for(const p of room.players.values()){
      if(p.back){if(now>=p.back)spawn(room,p,now);continue;}
      if(now-p.last>350){p.dx=p.dz=0;p.run=false;}
      W.move(p,p.dx,p.dz,dt,p.run);
    }
  }
  // Interval where a light ray overlaps a box, clipped by the arena.
  function overlap(origin,dir,center,half,max) {
    let near=0,far=max;
    for(let i=0;i<3;i++){
      const d=center[i]-origin[i],h=half[i];
      if(Math.abs(dir[i])<1e-7){if(Math.abs(d)>h)return Infinity;continue;}
      const a=(d-h)/dir[i],b=(d+h)/dir[i];
      near=Math.max(near,Math.min(a,b));far=Math.min(far,Math.max(a,b));
      if(near>far)return Infinity;
    }
    return near;
  }
  function tag(room,p,now) {
    if(!p || p.back || now<p.ready || room.phase!=='play' || now>=room.end)return;
    const g=gear[p.gear],c=Math.cos(p.pitch);
    p.ready=now+g.delay;p.shield=0;
    const from=[p.x,1.55,p.z],dir=[-Math.sin(p.yaw)*c,Math.sin(p.pitch),-Math.cos(p.yaw)*c];
    let distance=g.range,hit=null;
    for(const [i,bound] of [[0,W.size/2],[2,W.size/2]]){
      if(dir[i])distance=Math.min(distance,(Math.sign(dir[i])*bound-from[i])/dir[i]);
    }
    if(dir[1]<0)distance=Math.min(distance,-from[1]/dir[1]);
    for(const b of W.blocks)distance=Math.min(distance,overlap(from,dir,[b.x,b.h/2,b.z],[b.w/2,b.h/2,b.d/2],distance));
    for(const q of room.players.values()){
      if(q===p || q.back || now<q.shield)continue;
      const h=.39+g.width;
      const d=overlap(from,dir,[q.x,.91,q.z],[h,.91+g.width,h],distance);
      if(d>=distance)continue;
      // Wide fields cannot reach robots hidden behind corners.
      if(W.blocks.some(b=>overlap(from,[q.x-p.x,0,q.z-p.z],[b.x,b.h/2,b.z],[b.w/2,b.h/2,b.d/2],1)<Infinity))continue;
      hit=q;distance=d;
    }
    if(hit){hit.back=now+recovery;hit.dx=hit.dz=0;hit.run=false;p.score++;}
    return {id:p.id,gear:p.gear,from,to:from.map((v,i)=>v+dir[i]*distance),hit:hit?.id||null};
  }
  function snapshot(room,now){
    return {phase:room.phase,round:room.round,left:Math.max(0,room.end-now),
      players:[...room.players.values()].map(({id,name,color,x,z,yaw,run,gear,score,back,shield,life,ready})=>
        ({id,name,color,x,z,yaw,run,gear,score,life,back:Math.max(0,back-now),
          shield:Math.max(0,shield-now),cool:Math.max(0,ready-now)}))};
  }
  const api={create,add,step,tag,control,snapshot,gear,duration};
  if(typeof module==='object')module.exports=api;else root.Match=api;
})(globalThis);
