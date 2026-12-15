// Identical simulation for local practice and server rooms. Times in ms.
(function (root) {
  const W = typeof module === 'object' ? require('./world.js') : root.World;
  const maxHP = 100;
  const duration = 600000, recovery = 5000, intermission = 12000;
  const gear = [
    ['PULSE', '#47ceff', 330, 42, .12, 24, 82, '빠른 청색 펄스', '빠른 탄속과 연사'],
    ['GRAVITON', '#b990ff', 1150, 28, .26, 32, 23, '느린 중력 구체', '착탄점 4m 안 로봇을 끌어당김'],
    ['INFERNO', '#ff813e', 480, 16, .28, 23, 35, '근거리 플라스마', '명중 후 2초간 최대 12 추가 피해'],
    ['FROST', '#a4fffa', 840, 38, .24, 28, 43, '회전하는 얼음 결정', '2초간 이동 속도 35% 감소'],
    ['ARC', '#ffeb67', 690, 24, .32, 29, 58, '전기 방전', '6m 안 다른 상대 한 명에게 16 연쇄 피해'],
    ['VOID', '#fc70c4', 1250, 70, .14, 44, 68, '공허 파동', '상대 로봇 관통, 벽에 차단']
  ].map(([name,color,delay,range,width,damage,speed,description,special])=>
    ({name,color,delay,range,width,damage,speed,description,special}));
  const colors=['#38bdf8','#fbbf24','#a78bfa','#34d399','#fb7185','#60a5fa','#f97316','#e879f9'];
  function create(mode='solo') {
    return {players:new Map(), phase:'wait', end:0, round:0, mode:mode==='team'?'team':'solo',
      teams:[0,0], shots:new Map(), serial:0};
  }
  function spawn(room,p,now) {
    let best = -1;
    for (const [x,z] of W.spawn) {
      if([...room.players.values()].some(q=>q!==p && !q.back && q.x===x && q.z===z))continue;
      let dist=Infinity;
      for (const q of room.players.values()) {
        if(q!==p && !q.back && (room.mode!=='team' || q.team!==p.team)) dist=Math.min(dist,Math.hypot(q.x-x,q.z-z));
      }
      if(dist>best){best=dist;p.x=x;p.z=z;}
    }
    Object.assign(p,{dx:0,dz:0,run:false,yaw:Math.atan2(p.x,p.z),pitch:0,
      hp:maxHP,slow:0,burn:null,back:0,ready:now,shield:now+1500,life:p.life+1,last:now});
  }
  function begin(room,now) {
    room.phase='play';room.end=now+duration;room.round++;
    room.teams=[0,0];room.shots.clear();
    if(room.mode==='team'){
      const squads=[[],[]];
      for(const p of room.players.values())squads[p.team].push(p);
      while(Math.abs(squads[0].length-squads[1].length)>1){
        const larger=Number(squads[1].length>squads[0].length);
        const p=squads[larger].pop();p.team=1-larger;
        p.color=p.team?'#ff9070':'#4ddaff';squads[p.team].push(p);
      }
    }
    for(const p of room.players.values()){p.score=0;p.back=-1;}
    for(const p of room.players.values()) spawn(room,p,now);
  }
  function add(room,id,name,now) {
    if(room.players.size>=8 || room.players.has(id))return;
    const color=colors.find(c=>![...room.players.values()].some(q=>q.color===c));
    const counts=[0,0];
    for(const q of room.players.values())if(q.team!==null)counts[q.team]++;
    const team=room.mode==='team'?Number(counts[0]>counts[1]):null;
    const p={id,name,color:team===null?color:['#4ddaff','#ff9070'][team],team,gear:0,score:0,life:0};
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
    const effects=[];
    if(room.phase==='play' && now>=room.end){
      room.phase='result';room.end=now+intermission;room.shots.clear();
    }
    if(room.phase==='result'){
      if(now<room.end)return effects;
      if(room.players.size>=2)begin(room,now);
      else {
        room.phase='wait';room.end=0;room.teams=[0,0];
        for(const p of room.players.values()){p.score=0;spawn(room,p,now);}
      }
    }
    for(const p of room.players.values()){
      if(p.back){if(now>=p.back)spawn(room,p,now);continue;}
      if(now-p.last>350){p.dx=p.dz=0;p.run=false;}
      if(p.burn && p.burn.at<=now){
        const burn=p.burn,source=room.players.get(burn.owner);
        if(source && room.phase==='play')effects.push(damage(room,source,p,6,now,2));
        burn.at+=1000;
        if(--burn.ticks===0 || !source || p.back)p.burn=null;
      }
      if(!p.back)W.move(p,p.dx,p.dz,dt*(p.slow>now ? .65:1),p.run);
    }
    if(room.phase==='play'){
      for(const [id,shot] of room.shots){
        if(!advance(room,shot,now,dt,effects))room.shots.delete(id);
      }
    }
    return effects;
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
  const position=p=>[p.x,1.55,p.z];
  const radius=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
  const enemy=(room,p,q)=>p.id!==q.id && (room.mode!=='team'||p.team!==q.team);
  const vulnerable=(q,now)=>!q.back && now>=q.shield;
  function obstacle(from,dir,max) {
    let end=max;
    for(const i of [0,2]){
      if(dir[i])end=Math.min(end,(Math.sign(dir[i])*W.size/2-from[i])/dir[i]);
    }
    if(dir[1]<0)end=Math.min(end,-from[1]/dir[1]);
    for(const b of W.blocks)end=Math.min(end,overlap(from,dir,[b.x,b.h/2,b.z],[b.w/2,b.h/2,b.d/2],end));
    return Math.max(0,end);
  }
  function clearLine(a,b) {
    const delta=b.map((v,i)=>v-a[i]);
    return obstacle(a,delta,1)>=1;
  }
  function launch(room,p,now) {
    if(!p || p.back || now<p.ready || room.phase!=='play' || now>=room.end || room.shots.size>=48)return;
    const g=gear[p.gear],c=Math.cos(p.pitch);
    p.ready=now+g.delay;p.shield=0;
    const from=position(p),dir=[-Math.sin(p.yaw)*c,Math.sin(p.pitch),-Math.cos(p.yaw)*c];
    const distance=obstacle(from,dir,g.range);
    const shot={type:'launch',id:++room.serial,owner:p.id,gear:p.gear,from,dir,distance};
    room.shots.set(shot.id,{...shot,traveled:0,hit:new Set()});
    return shot;
  }
  function damage(room,source,target,amount,now,gearIndex){
    const dealt=Math.min(target.hp,amount);
    target.hp-=dealt;
    if(target.hp===0){
      target.back=now+recovery;target.dx=target.dz=0;target.run=false;target.burn=null;
      source.score++;
      if(source.team!==null)room.teams[source.team]++;
    }
    return {type:'damage',gear:gearIndex,owner:source.id,target:target.id,amount:dealt,
      down:target.hp===0,to:position(target)};
  }
  function advance(room,shot,now,dt,effects){
    const source=room.players.get(shot.owner);
    const g=gear[shot.gear];
    const end=Math.min(shot.distance,shot.traveled+dt*g.speed);
    const at=d=>shot.from.map((v,i)=>v+shot.dir[i]*d);
    const start=at(shot.traveled);
    const opponents=source?[...room.players.values()].filter(q=>enemy(room,source,q)&&vulnerable(q,now)):[];
    const hits=[];
    for(const q of opponents){
      if(shot.hit.has(q.id))continue;
      const h=.39+g.width;
      const d=overlap(start,shot.dir,[q.x,.9,q.z],[h,.9+g.width,h],end-shot.traveled);
      if(Number.isFinite(d) && clearLine(at(d+shot.traveled),position(q)))hits.push({q,d:d+shot.traveled});
    }
    hits.sort((a,b)=>a.d-b.d);
    let stop=end>=shot.distance,point=at(end);
    if(shot.gear===1 && (hits.length||stop)){
      point=hits.length?at(hits[0].d):point;
      // Keep the field origin inside the arena and just short of the contact surface.
      const origin=point.map((v,i)=>v-shot.dir[i]*.015);
      for(const q of opponents){
        const dx=origin[0]-q.x,dz=origin[2]-q.z,d=Math.hypot(dx,dz);
        if(d>4 || !clearLine(origin,position(q)))continue;
        effects.push(damage(room,source,q,g.damage,now,shot.gear));
        if(!q.back && d>.3)W.move(q,dx/d,dz/d,Math.min(d-.25,1.55)/W.walk,false);
      }
      stop=true;
    } else if(shot.gear!==1){
      for(const {q,d} of hits){
        if(shot.gear!==5)point=at(d);
        shot.hit.add(q.id);
        effects.push(damage(room,source,q,g.damage,now,shot.gear));
        if(!q.back && shot.gear===2 && !q.burn)q.burn={owner:source.id,at:now+1000,ticks:2};
        if(!q.back && shot.gear===3)q.slow=now+2000;
        if(shot.gear===4){
          const nearby=opponents.filter(other=>other!==q && radius(q,other)<=6 && clearLine(position(q),position(other)))
            .sort((a,b)=>radius(q,a)-radius(q,b))[0];
          if(nearby){
            effects.push(damage(room,source,nearby,16,now,4));
            effects.push({type:'chain',gear:4,from:position(q),to:position(nearby)});
          }
        }
        if(shot.gear!==5){stop=true;break;}
      }
    }
    if(stop)effects.push({type:'impact',id:shot.id,gear:shot.gear,to:point});
    shot.traveled=end;
    return !stop;
  }
  function snapshot(room,now){
    return {phase:room.phase,round:room.round,mode:room.mode,teams:room.teams.slice(),left:Math.max(0,room.end-now),
      players:[...room.players.values()].map(({id,name,color,team,x,z,yaw,run,gear,score,hp,back,shield,life,ready,slow,burn})=>
        ({id,name,color,team,x,z,yaw,run,gear,score,hp,life,back:Math.max(0,back-now),
          shield:Math.max(0,shield-now),cool:Math.max(0,ready-now),slow:Math.max(0,slow-now),burn:!!burn}))};
  }
  const api={create,add,step,launch,control,snapshot,gear,duration,maxHP};
  if(typeof module==='object')module.exports=api;else root.Match=api;
})(globalThis);
