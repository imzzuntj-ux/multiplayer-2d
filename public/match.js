// Identical simulation for local practice and server rooms. Times in ms.
(function (root) {
  const W = typeof module === 'object' ? require('./world.js') : root.World;
  const Champions=typeof module==='object'?require('./champions.js'):root.Champions;
  const A=typeof module==='object'?require('./awards.js'):root.Awards;
  const maxHP = 100;
  const duration=600000,recovery=5000,intermission=12000,preparation=15000;
  const startCoins=900,killCoins=250,scopeBonus=1.25;
  const items={
    scope:{name:'포커스 조준경',cost:440,limit:1,description:'F로 확대 조준. 조준 중 원거리 장비 사거리 25% 증가'},
    flux:{name:'플럭스 구체',cost:340,limit:2,description:'G로 곡선 투척. 평지에서 약 25m, 폭발 반경 5m, 피해 36'},
    repair:{name:'수리 셀',cost:260,limit:1,description:'H로 내 HP를 최대 35 회복'}
  };
  const gear = [
    ['PULSE', '#47ceff', 330, 42, .12, 24, 180, '빠른 청색 펄스', '빠른 탄속과 연사'],
    ['GRAVITON', '#b990ff', 1450, 28, .26, 25, 100, '가속된 중력 구체', '착탄점 4m 안 상대를 0.5초간 끌어당긴 뒤 피해'],
    ['INFERNO', '#ff813e', 425, 27, .28, 23, 90, '플라스마 탄', '명중 후 3초간 최대 24 추가 피해'],
    ['FROST', '#a4fffa', 740, 42, .24, 28, 115, '회전하는 얼음 결정', '2초간 이동 속도 35% 감소'],
    ['ARC', '#ffeb67', 610, 27, .32, 29, 150, '전기 방전', '6m 안 다른 상대 한 명에게 16 연쇄 피해'],
    ['VOID', '#fc70c4', 1080, 56, .14, 44, 185, '공허 파동', '상대 로봇 관통, 벽에 차단'],
    ['RIFT', '#ff666e', 560, 2.6, 0, 64, 0, '근접 에너지 건틀릿', '반경 2.6m의 모든 상대에게 회전 충격파']
  ].map(([name,color,delay,range,width,damage,speed,description,special],index)=>
    ({name,color,delay,range,width,damage,speed,description,special,melee:speed===0,cost:[0,850,720,660,760,960,430][index]}));
  const recoilProfiles=[
  [.029,.005,.23],[.095,.014,.40],[.043,.024,.33],[.052,.006,.26],
  [.031,.040,.25],[.107,.010,.46],[.018,.053,.20]
];
  const colors=['#38bdf8','#fbbf24','#a78bfa','#34d399','#fb7185','#60a5fa','#f97316','#e879f9'];
  function create(mode='solo',map=W.randomMap(),practice=false) {
    return {players:new Map(),phase:'wait',start:0,end:0,round:0,mode:['team','knockout'].includes(mode)?mode:'solo',stage:0,lastWinner:null,
      teams:[0,0],shots:new Map(),fields:new Map(),orbs:new Map(),serial:0,map:mode==='knockout'?W.knockout:map,practice};
  }
  function resetLoadout(p){
    p.coins=startCoins;p.owned=1;p.scope=0;p.flux=0;p.repair=0;p.gear=0;p.zoom=false;
  }
  function buy(room,p,item,round){
    if(!p||round!==room.round||room.phase==='result')return {ok:false,error:'구매할 수 없는 상태야.'};
    const index=typeof item==='string'&&/^gear[1-9]$/.test(item)&&gear[Number(item[4])]?Number(item[4]):-1;
    const utility=typeof item==='string'&&Object.hasOwn(items,item)?items[item]:null;
    if(index<0&&!utility)return {ok:false,error:'상점에서 아이템을 선택해 줘.'};
    if(index>=0 && (p.owned & (1<<index)))return {ok:false,error:'이미 보유한 장비야.'};
    if(utility && p[item]>=utility.limit)return {ok:false,error:'보유 한도에 도달했어.'};
    const cost=utility?.cost??gear[index].cost;
    if(p.coins<cost)return {ok:false,error:'코인이 부족해.'};
    p.coins-=cost;
    if(utility)p[item]++;
    else {p.owned|=1<<index;p.gear=index;}
    return {ok:true};
  }
  const cooldowns=(room,start)=>[start,start,start,start+(room.practice?0:Champions.ultDelay)];
  function spawn(room,p,now) {
    let best = -1;
    for (const [x,z] of room.map.spawn) {
      if(room.mode==='knockout'&&Number(z>0)!==p.team)continue;
      if([...room.players.values()].some(q=>q!==p && !q.back && q.x===x && q.z===z))continue;
      let dist=Infinity;
      for (const q of room.players.values()) {
        if(q!==p && !q.back && (room.mode==='solo' || q.team!==p.team)) dist=Math.min(dist,Math.hypot(q.x-x,q.z-z));
      }
      if(dist>best){best=dist;p.x=x;p.z=z;}
    }
    Object.assign(p,{dx:0,dz:0,run:false,yaw:Math.atan2(p.x,p.z),pitch:0,
      y:0,vy:0,grounded:true,zoom:false,hp:maxHP,slow:0,burn:null,guard:0,guardUntil:0,guards:[],anchor:null,heat:0,lastShot:-Infinity,kickUp:0,kickSide:0,kickTime:.5,kickParity:1,pressure:0,boost:1,boostUntil:0,rapidUntil:0,back:0,ready:now,
      shield:Math.max(now,room.start)+1500,life:p.life+1,last:now});
  }
  function resetStats(p){
    p.score=p.damage=p.deaths=p.assists=0;A.resetRound(p);
  }
  // Freeze the award and standings together. Joining or leaving during the
  // intermission must not change the winner on another player's screen.
  function finish(room){
    const rows=Array.from(room.players.values(),({id,name,champion,score,color,team,damage,deaths,assists})=>
      ({id,name,champion,score,color,team,damage,deaths,assists}));
    rows.sort((a,b)=>(2*b.score+b.assists)-(2*a.score+a.assists)||b.score-a.score||b.damage-a.damage||a.deaths-b.deaths);
    const first=rows[0];
    return {rows,mvp:first?.damage||first?.score||first?.assists?first:null};
  }
  function begin(room,now) {
    room.result=null;
    const reset=room.phase==='result';
    room.phase='play';room.start=now+(room.practice?0:preparation);room.end=room.start+duration;
    room.stage=0;room.lastWinner=null;
    room.round++;
    room.mines=[];room.teams=[0,0];room.shots.clear();room.fields.clear();room.orbs.clear();
    if(room.mode!=='solo'){
      const squads=[[],[]];
      for(const p of room.players.values())squads[p.team].push(p);
      while(Math.abs(squads[0].length-squads[1].length)>1){
        const larger=Number(squads[1].length>squads[0].length);
        const p=squads[larger].pop();p.team=1-larger;
        p.color=p.team?'#ff9070':'#4ddaff';squads[p.team].push(p);
      }
    }
    for(const p of room.players.values()){resetStats(p);p.back=-1;p.skillReady=cooldowns(room,room.start);if(reset)resetLoadout(p);}
    if(room.mode==='knockout'){startStage(room,now,false);return;}
    for(const p of room.players.values()) spawn(room,p,now);
  }
  function startStage(room,now,advance=true){
    if(advance)room.round++;
    room.stage++;room.phase='play';room.start=now+8000;room.end=room.start+120000;
    room.mines=[];room.shots.clear();room.fields.clear();room.orbs.clear();
    room.roundKills=new Map();room.roster=new Map();
    for(const p of room.players.values()){p.back=-1;A.resetRound(p);room.roster.set(p.id,p.team);}
    for(const p of room.players.values()){
      spawn(room,p,now);p.shield=room.start;p.skillReady=cooldowns(room,room.start);
    }
  }
  function decideStage(room,now,effects){
    const sides=[[],[]];
    for(const p of room.players.values())sides[p.team].push(p);
    if(sides.some(side=>!side.length)){
      room.phase='wait';room.stage=0;room.teams=[0,0];room.start=room.end=0;
      room.shots.clear();room.fields.clear();room.orbs.clear();room.mines=[];
      for(const p of room.players.values()){resetStats(p);resetLoadout(p);spawn(room,p,now);}
      return true;
    }
    if(now<room.start)return false;
    const alive=sides.map(side=>side.filter(p=>!p.back));
    if(alive.every(side=>side.length)&&now<room.end)return false;
    const hp=alive.map(side=>side.reduce((sum,p)=>sum+p.hp,0));
    const diff=alive[0].length-alive[1].length||hp[0]-hp[1];
    room.lastWinner=diff===0?null:Number(diff<0);
    const medal=A.ace(room,room.lastWinner);if(medal)effects.push(medal);
    for(const p of room.players.values()){p.contributions.clear();p.support.clear();}
    if(diff)room.teams[room.lastWinner]++;
    if(room.teams.includes(5)){
      room.result=finish(room);room.phase='result';room.end=now+intermission;
    }else{room.phase='roundEnd';room.end=now+3500;}
    return true;
  }
  function add(room,id,name,now,champion) {
    if(room.players.size>=(room.mode==='knockout'?10:8) || room.players.has(id))return;
    const color=colors.find(c=>![...room.players.values()].some(q=>q.color===c));
    const counts=[0,0];
    for(const q of room.players.values())if(q.team!==null)counts[q.team]++;
    const team=room.mode!=='solo'?Number(counts[0]>counts[1]):null;
    const p={id,name,color:team===null?color:['#4ddaff','#ff9070'][team],team,gear:0,score:0,damage:0,deaths:0,life:0,
      champion:Champions.get(champion).id,skillReady:cooldowns(room,Math.max(now,room.start))};
    resetStats(p);resetLoadout(p);room.players.set(id,p);
    spawn(room,p,now);
    if(room.mode==='knockout'&&room.phase!=='wait'&&(now>=room.start||room.phase!=='play')){
      p.hp=0;p.back=Infinity;
    }
    if(room.mode==='knockout'&&room.phase==='play'&&now<room.start){p.shield=room.start;room.roster.set(p.id,p.team);}
    if(room.phase==='wait' && room.players.size>=2)begin(room,now);
    return p;
  }
  const limit=(v,n)=>Number.isFinite(v)?Math.max(-n,Math.min(n,v)):0;
  function control(p,data,now) {
    if(!p || p.back || !data)return;
    p.dx=limit(data.dx,1);p.dz=limit(data.dz,1);
    p.yaw=limit(data.yaw,Math.PI);p.pitch=limit(data.pitch,1.45);
    if(Number.isInteger(data.gear)&&gear[data.gear]&&(p.owned&(1<<data.gear)))p.gear=data.gear;
    p.zoom=p.scope>0&&data.zoom===true;
    p.run=data.run===true;p.last=now;
  }
  function step(room,now,dt) {
    const effects=[];
    if(room.mode==='knockout'){
      if(room.phase==='roundEnd'){
        if(now>=room.end)startStage(room,now);
        else return effects;
      }
      if(room.phase==='play'&&decideStage(room,now,effects))return effects;
    }
    if(room.phase==='play' && now>=room.end){
      for(const p of room.players.values()){p.contributions.clear();p.support.clear();}
      room.result=finish(room);room.phase='result';room.end=now+intermission;room.shots.clear();room.fields.clear();room.orbs.clear();
    }
    if(room.phase==='result'){
      if(now<room.end)return effects;
      if(room.players.size>=2)begin(room,now);
      else {
        room.result=null;room.phase='wait';room.start=room.end=0;room.teams=[0,0];
        for(const p of room.players.values()){resetStats(p);resetLoadout(p);spawn(room,p,now);}
      }
    }
    for(const p of room.players.values()){
      if(p.back){if(now>=p.back)spawn(room,p,now);continue;}
      if(now-p.last>350){p.dx=p.dz=0;p.run=false;}
      if(p.burn && p.burn.at<=now){
        const burn=p.burn,source=room.players.get(burn.owner);
        if(source && room.phase==='play')effects.push(damage(room,source,p,8,now,2));
        burn.at+=1000;
        if(--burn.ticks===0 || !source || p.back)p.burn=null;
      }
      if(!p.back)W.motion(p,p.dx,p.dz,dt,p.run,room.map,moveFactor(p,now));
      if(room.mode==='knockout'&&(room.phase==='wait'||now<room.start))W.holdBase(p,p.team);
    }
    if(room.phase==='play'){
      room.mines=room.mines.filter(m=>tickMine(room,m,now,effects));
      for(const [id,shot] of room.shots){
        if(!advance(room,shot,now,dt,effects))room.shots.delete(id);
      }
      for(const [id,field] of room.fields)if(!moveField(room,field,now,dt,effects))room.fields.delete(id);
      for(const [id,orb] of room.orbs)if(!moveOrb(room,orb,now,dt,effects))room.orbs.delete(id);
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
  const position=p=>[p.x,p.y+W.eye,p.z];
  const chest=p=>[p.x,p.y+1,p.z];
  const distance3=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
  const radius=(p,q)=>distance3(chest(p),chest(q));
  const enemy=(room,p,q)=>p.id!==q.id && (room.mode==='solo'||p.team!==q.team);
  const vulnerable=(q,now)=>!q.back && now>=q.shield;
  function obstacle(map,from,dir,max) {
    let end=max;
    for(const i of [0,2]){
      if(dir[i])end=Math.min(end,(Math.sign(dir[i])*map.size/2-from[i])/dir[i]);
    }
    if(dir[1]<0)end=Math.min(end,-from[1]/dir[1]);
    for(const b of map.blocks)end=Math.min(end,overlap(from,dir,[b.x,b.y+b.h/2,b.z],[b.w/2,b.h/2,b.d/2],end));
    return Math.max(0,end);
  }
  function clearLine(map,a,b) {
    const delta=b.map((v,i)=>v-a[i]);
    return obstacle(map,a,delta,1)>=1;
  }
  const moveFactor=(p,now)=>(p.slow>now ? .65:1)*(p.boostUntil>now?p.boost:1);
  const tagDelay=(p,now)=>Math.round(gear[p.gear].delay*(p.rapidUntil>now ? .7:1));
  const active=(room,now)=>room.phase==='play' && now>=room.start && now<room.end;
  function launch(room,p,now) {
    if(!p || p.back || now<p.ready || !active(room,now) || room.shots.size>=48)return;
    const g=gear[p.gear];
    const heat=g.melee?0:Math.max(0,p.heat-(now-p.lastShot)/1600);
    const spread=heat*.026*(p.zoom?.65:1);
    const angle=Math.random()*Math.PI*2,offset=spread*Math.sqrt(Math.random());
    const remaining=Math.exp(-(now-p.lastShot)/(1000*p.kickTime));
    const vertical=p.kickUp*remaining,lateral=p.kickSide*remaining;
    const yaw=p.yaw+lateral+Math.cos(angle)*offset;
    const pitch=limit(p.pitch+vertical+Math.sin(angle)*offset,1.45),c=Math.cos(pitch);
    const [up,side,settle]=recoilProfiles[p.gear];
    const scale=p.zoom?.72:1;
    p.kickUp=Math.min(.28,vertical+up*scale*(1+.38*heat));
    p.kickSide=limit(lateral+side*scale*p.kickParity,.11);
    p.kickParity*=-1;p.kickTime=settle+(g.melee?0:.29);
    p.heat=g.melee?Math.max(0,p.heat-(now-p.lastShot)/1600):Math.min(2.8,heat+1);
    p.lastShot=now;
    p.ready=now+tagDelay(p,now);p.shield=0;
    const from=g.melee?chest(p):position(p);
    const dir=[-Math.sin(yaw)*c,Math.sin(pitch),-Math.cos(yaw)*c];
    const distance=g.melee?g.range:obstacle(room.map,from,dir,g.range*(p.zoom?scopeBonus:1));
    const shot={type:g.melee?'melee':'launch',id:++room.serial,owner:p.id,gear:p.gear,from,dir,distance,heat:p.heat,kickUp:p.kickUp,kickSide:p.kickSide,kickTime:p.kickTime};
    room.shots.set(shot.id,{...shot,traveled:0,hit:new Set()});
    return shot;
  }
  function damage(room,source,target,amount,now,gearIndex,head=false){
    const reduction=target.guards.reduce((best,g)=>g.until>now?Math.max(best,g.factor):best,0);
    const dealt=Math.min(target.hp,Math.round(amount*(1-reduction)));
    if(target.champion==='bastion'&&reduction>0){
      target.pressure=Math.min(24,target.pressure+amount-Math.round(amount*(1-reduction)));
    }
    const entry=A.contribution(target,source.id);
    entry.damage+=dealt;entry.hit=now;
    let credit;
    target.hp-=dealt;source.damage+=dealt;
    if(target.hp===0){
      target.deaths++;target.back=room.mode==='knockout'?Infinity:now+recovery;target.dx=target.dz=0;target.run=false;target.burn=null;
      credit=A.kill(room,source,target,now,maxHP,killCoins);
      source.score++;source.coins+=killCoins;
      if(room.mode==='team')room.teams[source.team]++;
    }
    return {type:'damage',gear:gearIndex,owner:source.id,target:target.id,amount:dealt,
      ...credit,head,down:target.hp===0,to:position(target)};
  }
  function tickMine(room,m,now,effects){
    const owner=room.players.get(m.owner);
    if(!owner||owner.life!==m.life||owner.back||now>=m.until)return false;
    const targets=Array.from(room.players.values()).filter(q=>enemy(room,owner,q)&&vulnerable(q,now)&&
      distance3(m.point,chest(q))<=5&&clearLine(room.map,m.point,chest(q)));
    if(!targets.length)return true;
    effects.push({type:'skillFx',style:'shatter',champion:'glacier',slot:4,color:'#bcecff',owner:m.owner,
      from:m.point,to:m.point,radius:5});
    for(const q of targets){
      effects.push(damage(room,owner,q,14,now,owner.gear));
      if(!q.back){A.control(owner,q,now);q.slow=Math.max(q.slow,now+3000);}
    }
    return false;
  }
  function cast(room,p,index,now){
    if(!p||p.back||!active(room,now)||!Number.isInteger(index))return [];
    const champion=Champions.get(p.champion),ability=champion.skills[index];
    if(!ability||p.skillReady[index]>now)return [];
    p.skillReady[index]=now+ability.cooldown;p.shield=0;
    const origin=chest(p);
    const visual={type:'skillFx',style:ability.style,owner:p.id,name:ability.name,color:champion.color,
      slot:index,yaw:p.yaw,champion:champion.id,ultimate:index===3,from:origin,to:origin,radius:1.8};
    const effects=[visual];
    const foes=Array.from(room.players.values()).filter(q=>enemy(room,p,q)&&vulnerable(q,now));
    const hit=(q,amount)=>{
      if(!q||q.back)return;
      if(visual.ultimate)(visual.contacts??=[]).push(chest(q));
      effects.push(damage(room,p,q,amount,now,p.gear));
    };
    function near(range,friends=false){
      visual.radius=range;
      if(!friends)return foes.filter(q=>distance3(origin,chest(q))<=range&&clearLine(room.map,origin,chest(q)));
      const allies=[p];
      if(room.mode!=='solo')for(const q of room.players.values()){
        if(q!==p&&!q.back&&q.team===p.team&&distance3(origin,chest(q))<=range&&clearLine(room.map,origin,chest(q)))allies.push(q);
      }
      return allies;
    }
    function aim(range){
      const from=position(p),c=Math.cos(p.pitch),dir=[-Math.sin(p.yaw)*c,Math.sin(p.pitch),-Math.cos(p.yaw)*c];
      let nearest=obstacle(room.map,from,dir,range),target;
      for(const q of foes){
        const distance=overlap(from,dir,[q.x,q.y+.9,q.z],[.5,.9,.5],nearest);
        if(distance<nearest){nearest=distance;target=q;}
      }
      visual.from=from;visual.to=from.map((v,i)=>v+nearest*dir[i]);
      return target;
    }
    function displace(q,x,z,distance){
      const length=Math.hypot(x,z);
      if(length<.001)return;
      const segments=Math.ceil(distance/.2);
      for(let i=0;i<segments;i++)W.move(q,x/length,z/length,distance/(segments*W.walk),false,room.map);
    }
    ability.apply({
      p,near,aim,hit,
      marked(){return p.anchor&&p.anchor.until>now;},
      anchor(){p.anchor={x:p.x,y:p.y,z:p.z,until:now+4000};},
      recall(){
        if(!p.anchor||p.anchor.until<=now)return;
        const {x,y,z}=p.anchor;
        Object.assign(p,{x,y,z,vy:0,grounded:false,anchor:null});
        visual.to=chest(p);visual.moved=true;
      },
      release(){const power=p.pressure;p.pressure=0;return power;},
      recharge(){p.skillReady[0]=now;},
      mine(){
        const mine={owner:p.id,life:p.life,point:origin,until:now+5000};
        visual.radius=5;
        if(tickMine(room,mine,now,effects))room.mines.push(mine);
      },
      chilled(q){return q.slow>now;},
      dash(distance,reverse=false,damage=0){
        const moving=!reverse&&Math.hypot(p.dx,p.dz)>.03;
        const sign=reverse?-1:1;
        displace(p,moving?p.dx:-Math.sin(p.yaw)*sign,moving?p.dz:-Math.cos(p.yaw)*sign,distance);
        visual.to=chest(p);
        if(damage){
          const v=visual.to.map((value,i)=>value-origin[i]);
          const length2=v.reduce((sum,n)=>sum+n*n,0);
          if(length2<.01)return;
          for(const q of foes){
            const point=chest(q);
            const t=Math.max(0,Math.min(1,v.reduce((dot,n,i)=>dot+n*(point[i]-origin[i]),0)/length2));
            const closest=origin.map((n,i)=>n+t*v[i]);
            if(distance3(point,closest)<=1.45&&clearLine(room.map,closest,point)&&clearLine(room.map,origin,point))hit(q,damage);
          }
        }
      },
      push(q,distance){displace(q,q.x-p.x,q.z-p.z,distance);},
      slow(q,time){if(q&&!q.back){A.control(p,q,now);q.slow=Math.max(q.slow,now+time);}},
      heal(q,amount){if(q.hp<maxHP)A.support(p,q,now);q.hp=Math.min(maxHP,q.hp+amount);},
      cleanse(q){if(q.slow>now||q.burn)A.support(p,q,now);q.slow=0;q.burn=null;},
      speed(factor,time){
        if(p.boostUntil>now&&p.boost>=factor&&p.boostUntil>=now+time)return;
        p.boost=factor;p.boostUntil=now+time;
      },
      rapid(time){p.rapidUntil=Math.max(p.rapidUntil,now+time);},
      guard(q,factor,time){
        A.support(p,q,now);
        if(visual.ultimate&&champion.id==='bastion')(visual.contacts??=[]).push(chest(q));
        // Keep shorter, stronger shields from replacing a longer one.
        q.guards=q.guards.filter(g=>g.until>now);
        q.guards.push({factor,until:now+time});
        q.guard=Math.max(...q.guards.map(g=>g.factor));
        q.guardUntil=Math.max(...q.guards.map(g=>g.until));
      },
      chain(q,range,amount,exclude=[]){
        const other=foes.filter(t=>t!==q&&!exclude.includes(t)&&!t.back&&radius(q,t)<=range&&clearLine(room.map,chest(q),chest(t)))
          .sort((a,b)=>radius(q,a)-radius(q,b))[0];
        if(!other)return;
        effects.push({type:'chain',gear:4,from:chest(q),to:chest(other)});
        hit(other,amount);return true;
      }
    });
    return effects;
  }
  function advance(room,shot,now,dt,effects){
    const source=room.players.get(shot.owner);
    const g=gear[shot.gear];
    if(g.melee){
      if(source)for(const target of room.players.values()){
        const to=chest(target);
        if(enemy(room,source,target)&&vulnerable(target,now)&&distance3(shot.from,to)<=g.range&&clearLine(room.map,shot.from,to))
          effects.push(damage(room,source,target,g.damage,now,shot.gear));
      }
      return false;
    }
    const end=Math.min(shot.distance,shot.traveled+dt*g.speed);
    const at=d=>shot.from.map((v,i)=>v+shot.dir[i]*d);
    const start=at(shot.traveled);
    const opponents=source?[...room.players.values()].filter(q=>enemy(room,source,q)&&vulnerable(q,now)):[];
    const hits=[];
    for(const q of opponents){
      if(shot.hit.has(q.id))continue;
      const h=.43+g.width;
      const body=overlap(start,shot.dir,[q.x,q.y+.68,q.z],[h,.68,h],end-shot.traveled);
      const head=overlap(start,shot.dir,[q.x,q.y+1.59,q.z],[.305,.23,.305],end-shot.traveled);
      const first=Math.min(body,head);
      if(Number.isFinite(first))hits.push({q,d:first+shot.traveled,head:head<=body});
    }
    hits.sort((a,b)=>a.d-b.d);
    let stop=end>=shot.distance,point=at(end);
    if(shot.gear===1 && (hits.length||stop)){
      point=hits.length?at(hits[0].d):point;
      // Keep the field origin inside the arena and just short of the contact surface.
      const origin=point.map((v,i)=>v-shot.dir[i]*.015);
      room.fields.set(shot.id,{from:origin,end:now+500,owner:shot.owner});
      effects.push({type:'zone',gear:1,to:origin,radius:4});
      stop=true;
    } else if(shot.gear!==1){
      for(const {q,d,head} of hits){
        if(shot.gear!==5)point=at(d);
        shot.hit.add(q.id);
        effects.push(damage(room,source,q,head?Math.round(g.damage*1.5):g.damage,now,shot.gear,head));
        if(!q.back && shot.gear===2 && !q.burn)q.burn={owner:source.id,at:now+1000,ticks:3};
        if(!q.back && shot.gear===3){A.control(source,q,now);q.slow=now+2000;}
        if(shot.gear===4){
          const nearby=opponents.filter(other=>other!==q && radius(q,other)<=6 && clearLine(room.map,position(q),position(other)))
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
  function moveField(room,field,now,dt,effects){
    const source=room.players.get(field.owner);
    if(!source)return false;
    const finish=now>=field.end;
    for(const target of room.players.values()){
      const to=chest(target);
      if(!enemy(room,source,target)||!vulnerable(target,now)||distance3(to,field.from)>4||
         !clearLine(room.map,field.from,to))continue;
      const dx=field.from[0]-target.x,dz=field.from[2]-target.z;
      const distance=Math.hypot(dx,dz);
      if(distance>.25){
        const x=target.x,z=target.z;
        W.move(target,dx/distance,dz/distance,Math.min(dt*1.2,(distance-.25)/W.walk),false,room.map);
        if(target.x!==x||target.z!==z)A.control(source,target,now);
      }
      if(finish)effects.push(damage(room,source,target,gear[1].damage,now,1));
    }
    return !finish;
  }
  function use(room,p,item,now){
    if(!p||p.back||!active(room,now))return;
    if(item==='repair'&&p.repair&&p.hp<maxHP){
      p.repair--;p.hp=Math.min(maxHP,p.hp+35);
      return {type:'repair',owner:p.id,to:chest(p)};
    }
    if(item!=='flux'||!p.flux||room.orbs.size>=24)return;
    p.flux--;p.shield=0;
    const strength=23.5*Math.cos(p.pitch);
    const arc={from:position(p),velocity:[-Math.sin(p.yaw)*strength,7.1+Math.sin(p.pitch)*12,-Math.cos(p.yaw)*strength]};
    const {time,landing}=traceOrb(room.map,arc);
    const orb={id:++room.serial,owner:p.id,...arc,time};
    room.orbs.set(orb.id,{...orb,pos:landing,age:0});
    return {...orb,type:'throw'};
  }
  function orbPosition(orb,time){
    const point=orb.from.map((v,i)=>v+orb.velocity[i]*time);
    point[1]-=.5*W.gravity*time*time;
    return point;
  }
  // The map is static, so trace landing once and share the flight time with all clients.
  function traceOrb(map,arc){
    const fuse=1.35,step=1/60;
    let from=arc.from;
    for(let t=0;t<fuse;){
      const next=Math.min(fuse,t+step),to=orbPosition(arc,next);
      const delta=to.map((v,i)=>v-from[i]);
      const fraction=obstacle(map,from,delta,1);
      if(fraction<1){
        const safe=Math.max(0,fraction-.002);
        return {time:t+(next-t)*fraction,landing:from.map((v,i)=>v+delta[i]*safe)};
      }
      from=to;t=next;
    }
    return {time:fuse,landing:from};
  }
  function moveOrb(room,orb,now,dt,effects){
    orb.age+=dt;
    if(orb.age<orb.time)return true;
    effects.push({type:'burst',id:orb.id,gear:0,to:orb.pos,radius:5});
    const owner=room.players.get(orb.owner);
    if(owner){
      for(const q of room.players.values()){
        if(enemy(room,owner,q)&&vulnerable(q,now)&&distance3(orb.pos,chest(q))<=5&&
           clearLine(room.map,orb.pos,chest(q)))effects.push(damage(room,owner,q,36,now,0));
      }
    }
    return false;
  }
  function snapshot(room,now){
    return {stage:room.stage,lastWinner:room.lastWinner,result:room.result,phase:room.phase,round:room.round,mode:room.mode,teams:room.teams.slice(),map:room.map.id,prep:room.phase==='play'?Math.max(0,room.start-now):0,
      left:Math.max(0,room.end-Math.max(now,room.start)),
      players:[...room.players.values()].map(({id,name,color,team,x,y,z,vy,grounded,yaw,run,gear,score,assists,hp,back,shield,life,ready,slow,burn,coins,owned,scope,flux,repair,champion,skillReady,boost,boostUntil,guardUntil,rapidUntil})=>
        ({id,name,color,team,x,y,z,vy,grounded,yaw,run,gear,score,assists,hp,life,coins,owned,scope,flux,repair,champion,skillCool:skillReady.map(at=>Math.max(0,at-now)),
          boost:boostUntil>now?boost:1,guarded:guardUntil>now,rapid:rapidUntil>now,
          back:back===Infinity?1:Math.max(0,back-now),
          shield:Math.max(0,shield-now),cool:Math.max(0,ready-now),slow:Math.max(0,slow-now),burn:!!burn}))};
  }
  const api={create,add,step,launch,control,snapshot,gear,items,buy,use,orbPosition,cast,active,killCoins,duration,maxHP};
  if(typeof module==='object')module.exports=api;else root.Match=api;
})(globalThis);
