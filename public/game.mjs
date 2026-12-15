import {visuals} from './visuals.mjs?v=030';
const M=globalThis.Match,W=globalThis.World,$=id=>document.getElementById(id);
const socket=globalThis.io?.() || {connected:false,on(){}};
const keys=new Set();
let gfx,solo=false,room='',id='',sim,state,me,target,stamp=0,selected=0,pending=false;
let soloTime=0;
let mode='',dragging=false,held=false,nextTag=0,sound=true,ctx,flash=0,feed=[],lastBoard='';
const icons=[
  'M12 2 21 12 12 22 3 12Z M12 7 16 12 12 17 8 12Z',
  'M2 12Q12 1 22 12Q12 23 2 12Z M12 2Q23 12 12 22Q1 12 12 2Z',
  'M12 2Q24 14 17 20Q12 24 6 19Q2 15 7 8L9 13Z M12 13 15 19 9 19Z',
  'M12 1V23 M2 6 22 18 M2 18 22 6 M8 4 12 8 16 4 M8 20 12 16 16 20',
  'M14 1 4 14H11L9 23 20 9H13Z',
  'M12 2 21 7 21 17 12 22 3 17 3 7Z M12 7 17 12 12 17 7 12Z'
];
for(const parent of ['choices','slots'])M.gear.forEach((g,i)=>{
  const b=document.createElement(parent==='slots'?'div':'button');
  b.className='slot';b.title=g.name;b.setAttribute('aria-label',g.name);
  b.style.setProperty('--tint',g.color);
  b.innerHTML='<small>'+(i+1)+'</small><svg viewBox="0 0 24 24"><path d="'+icons[i]+'"/></svg>';
  if(parent==='choices')b.onclick=()=>select(i);
  $(parent).append(b);
});
function select(i){
  selected=i;
  const g=M.gear[i];
  for(const parent of ['choices','slots'])Array.from($(parent).children).forEach((b,n)=>b.classList.toggle('active',n===i));
  document.documentElement.style.setProperty('--accent',g.color);
  $('index').textContent='CORE 0'+(i+1)+' / 06';
  $('device').textContent=$('current').textContent=g.name;
  $('description').textContent=g.description+'　·　'+g.range+' m　·　'+g.delay/1000+'초';
}
select(0);
function audio(){
  if(!sound || !window.AudioContext)return;
  ctx??=new AudioContext();ctx.resume().catch(()=>{});
}
function tone(i,win=false){
  if(!ctx || !sound)return;
  const osc=ctx.createOscillator(),gain=ctx.createGain(),t=ctx.currentTime;
  const [hz,end,len,type]=win?[700,1450,.18,'sine']:[
    [880,245,.19,'sine'],[195,39,.55,'triangle'],[320,90,.16,'sawtooth'],
    [1050,1780,.28,'sine'],[160,920,.12,'square'],[80,430,.43,'triangle']
  ][i];
  osc.type=type;osc.frequency.setValueAtTime(hz,t);osc.frequency.exponentialRampToValueAtTime(end,t+len);
  gain.gain.setValueAtTime(type==='square'||type==='sawtooth' ? .028:.10,t);
  gain.gain.exponentialRampToValueAtTime(.0001,t+len);
  osc.connect(gain).connect(ctx.destination);osc.start(t);osc.stop(t+len);
}
$('audio').onclick=()=>{sound=!sound;audio();$('audio').textContent=sound?'소리 켬':'소리 끔';};
function ready(){
  $('create').disabled=$('join').disabled=!gfx||!socket.connected||pending;
  $('solo').disabled=!gfx||pending;
  $('status').classList.toggle('online',socket.connected);
  $('status').textContent=socket.connected?'온라인':'서버 연결 중';
}
function resetInput(){keys.clear();dragging=held=false;}
function pause(){
  mode='';resetInput();
  if(document.pointerLockElement)document.exitPointerLock();
  $('overlay').hidden=!room||state?.phase==='result';
}
function lobby(message=''){
  room='';id='';solo=pending=false;sim=state=target=me=null;pause();gfx?.clear();
  $('play').hidden=true;$('lobby').hidden=false;$('results').hidden=true;
  $('message').textContent=message;ready();
}
function apply(s){
  const p=s.players.find(q=>q.id===id);if(!p)return;
  const changed=s.phase!==state?.phase || s.round!==state?.round;
  stamp=performance.now();
  if(!me || p.life!==target?.life){
    me={x:p.x,z:p.z,yaw:p.yaw,pitch:0};nextTag=0;held=false;
  }
  target=p;me.back=p.back;state=s;
  if(changed){
    feed=[];lastBoard='';$('results').hidden=s.phase!=='result';
    if(s.phase==='result')pause();
    else $('overlay').hidden=!!mode;
  }
}
function start(key,myId,s){
  room=key;id=myId;
  $('room').textContent=key;$('copy').hidden=solo;$('copy').textContent='코드 복사';
  $('play').hidden=false;$('lobby').hidden=true;$('instruction').textContent='아레나 입장';
  $('code').value=solo?$('code').value:key;apply(s);pause();
}
function practice(){
  if(!gfx||pending||room)return;
  solo=true;sim=M.create();
  const now=soloTime=0;
  for(const [n,name] of ['나','NOVA','ECHO','SOL','ION'].entries())M.add(sim,String(n),name,now);
  start('LOCAL','0',M.snapshot(sim,now));
}
function enter(create){
  if(!gfx||pending||room||!socket.connected)return;
  const name=$('name').value.trim(),code=$('code').value.trim();
  if(!name){$('message').textContent='닉네임을 입력해 줘.';$('name').focus();return;}
  if(!create && !/^[a-f0-9]{8}$/i.test(code)){$('message').textContent='방 코드 8자리를 확인해 줘.';return;}
  pending=true;ready();$('message').textContent='';
  socket.timeout(8000).emit('enter',{name,create,code},(err,res)=>{
    if(!pending)return;
    pending=false;ready();
    if(err){if(socket.connected)socket.emit('leave');lobby('서버 응답 시간 초과');return;}
    if(!res?.ok){$('message').textContent=res?.error||'참가 실패';return;}
    if(!res.state){socket.emit('leave');lobby('서버 업데이트 중이야. 새로고침해 줘.');return;}
    start(res.code,res.id,res.state);
  });
}
socket.on('connect',ready);socket.on('connect_error',ready);
socket.on('disconnect',()=>{if(!solo)lobby('연결이 끊겼어. 연결 후 방 코드로 다시 참가해 줘.');ready();});
socket.on('state',s=>{if(room&&!solo&&s?.players)apply(s);});
socket.on('effect',e=>{if(room&&!solo)effect(e);});
$('solo').onclick=practice;$('create').onclick=()=>enter(true);$('join').onclick=()=>enter(false);
$('code').onkeydown=e=>{if(e.key==='Enter')enter(false);};
$('leave').onclick=$('exit').onclick=()=>{if(!solo&&socket.connected)socket.emit('leave');lobby();};
$('copy').onclick=async()=>{
  try{await navigator.clipboard.writeText(room);$('copy').textContent='복사 완료';}
  catch{$('copy').textContent='직접 복사';}
  setTimeout(()=>$('copy').textContent='코드 복사',1200);
};
function drag(){
  if(!room||state.phase==='result'||document.pointerLockElement)return;
  mode='drag';$('overlay').hidden=true;audio();
}
$('drag').onclick=drag;
$('lock').onclick=async()=>{
  audio();
  try{
    if(!gfx.canvas.requestPointerLock)return drag();
    await gfx.canvas.requestPointerLock();
  }catch{drag();}
};
document.addEventListener('pointerlockerror',drag);
document.addEventListener('pointerlockchange',()=>{
  if(document.pointerLockElement===gfx?.canvas && room && state.phase!=='result'){
    resetInput();mode='lock';$('overlay').hidden=true;
  }else if(mode==='lock'||document.pointerLockElement)pause();
});
window.addEventListener('contextmenu',e=>{if(mode)e.preventDefault();});
window.addEventListener('mousemove',e=>{
  if(!me || !(mode==='lock'||(mode==='drag'&&dragging)))return;
  const a=me.yaw-e.movementX*(mode==='drag' ? .005:.0022);
  me.yaw=Math.atan2(Math.sin(a),Math.cos(a));
  me.pitch=Math.max(-1.45,Math.min(1.45,me.pitch-e.movementY*(mode==='drag' ? .005:.0022)));
});
window.addEventListener('mousedown',e=>{
  if(!mode||e.target.closest?.('button'))return;
  if(e.button===2)dragging=true;
  if(e.button===0){held=true;activate(performance.now());}
});
window.addEventListener('mouseup',e=>{if(e.button===2)dragging=false;if(e.button===0)held=false;});
window.addEventListener('wheel',e=>{
  if(mode && e.deltaY){e.preventDefault();select((selected+Math.sign(e.deltaY)+6)%6);}
},{passive:false});
window.addEventListener('keydown',e=>{
  if(!mode)return;
  if(e.code==='Escape')return pause();
  if(/^Digit[1-6]$/.test(e.code))select(Number(e.code.at(-1))-1);
  if(/^(Key[WASD]|Arrow|Shift)/.test(e.code)){e.preventDefault();keys.add(e.code);}
});
window.addEventListener('keyup',e=>keys.delete(e.code));
window.addEventListener('blur',()=>{if(room)pause();});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&room)pause();});
function input(){
  const has=(a,b)=>keys.has(a)||keys.has(b);
  const f=Number(has('KeyW','ArrowUp'))-Number(has('KeyS','ArrowDown'));
  const r=Number(has('KeyD','ArrowRight'))-Number(has('KeyA','ArrowLeft'));
  const {yaw,pitch}=me,n=Math.max(1,Math.hypot(f,r));
  return {dx:(r*Math.cos(yaw)-f*Math.sin(yaw))/n,dz:(-f*Math.cos(yaw)-r*Math.sin(yaw))/n,
    yaw,pitch,gear:selected,run:has('ShiftLeft','ShiftRight')};
}
setInterval(()=>{if(room&&!solo&&socket.connected)socket.volatile.emit('input',input());},50);
function effect(e){
  gfx.effect(e,e.id===id);
  if(e.id===id)tone(e.gear);
  if(!e.hit)return;
  const name=k=>state.players.find(p=>p.id===k)?.name||'ROBOT';
  const now=performance.now();
  feed.unshift({text:name(e.id)+'  ›  '+name(e.hit),until:now+3000});
  if(e.id===id){flash=now+260;tone(0,true);}
  if(e.hit===id){held=false;tone(1);}
}
function activate(now){
  if(!mode||target.back||now<nextTag||state.phase!=='play')return;
  nextTag=now+M.gear[selected].delay;
  const data={...input(),round:state.round,life:target.life};
  if(solo){
    const p=sim.players.get(id);M.control(p,data,soloTime);
    const e=M.tag(sim,p,soloTime);if(e)effect(e);
  }else if(socket.connected)socket.emit('tag',data);
}

function localStep(i,now,dt){
  for(const p of sim.players.values()){
    if(p.id===id)M.control(p,i,now);
    else {
      // Practice robots patrol the four open lanes without scoring.
      const lane=Number(p.id),vertical=lane%2===1;
      const edge=lane<=2?-25:25;
      if(p.routeLife!==p.life){
        p.routeLife=p.life;p.sign=lane===1?1:-1;
        p.x=vertical?edge:lane===2?-15:9;p.z=vertical?(lane===1?-14:10):edge;
        p.gear=lane;
      }
      const pos=vertical?p.z:p.x;
      if(Math.abs(pos)>23)p.sign=-Math.sign(pos);
      const dx=vertical?0:p.sign*.62,dz=vertical?p.sign*.62:0;
      M.control(p,{dx,dz,yaw:Math.atan2(-dx,-dz)},now);
    }
  }
  M.step(sim,now,dt);apply(M.snapshot(sim,now));
  me.x=target.x;me.z=target.z;
}
function paintBoard(){
  const players=[...state.players].sort((a,b)=>b.score-a.score);
  const hash=JSON.stringify(players.map(p=>[p.id,p.score]));
  if(hash===lastBoard)return;
  lastBoard=hash;
  const rows=players.map((p,i)=>{
    const row=document.createElement('div'),name=document.createElement('span'),score=document.createElement('b');
    row.className='row'+(p.id===id?' mine':'');
    name.textContent=(players.findIndex(q=>q.score===p.score)+1)+'. '+p.name;
    name.style.color=p.color;score.textContent=p.score;row.append(name,score);return row;
  });
  $('board').replaceChildren(...rows);
  if(state.phase==='result')$('ranking').replaceChildren(...rows.map(r=>r.cloneNode(true)));
  $('count').textContent=solo?'연습 로봇 4대':players.length+'/8';
  $('score').textContent=target.score;
}
function hud(now){
  const elapsed=solo?0:now-stamp,waiting=state.phase==='wait',result=state.phase==='result';
  const left=waiting?600:Math.max(0,Math.ceil((state.left-elapsed)/1000));
  const pad=n=>String(n).padStart(2,'0');
  $('timer').textContent=pad(Math.floor(left/60))+':'+pad(left%60);
  $('phase').textContent=result?'결과':waiting?'참가 대기':solo?'개인 테스트':'개인전';
  $('perf').textContent=Math.round(fps)+' FPS';
  $('next').textContent=left+'초 후 다음 경기';
  $('notice').textContent=target.back?'복귀까지 '+Math.max(1,Math.ceil((target.back-elapsed)/1000))+'초':
    waiting?'친구가 참가하면 경기가 시작돼':flash>now?'TAG  +1':
    target.shield>elapsed?'복귀 보호 중':mode==='drag'?'우클릭 드래그로 시점 회전 · Esc 메뉴':'';
  $('reticle').classList.toggle('hit',flash>now);
  feed=feed.filter(e=>e.until>now).slice(0,4);
  $('feed').textContent=feed.map(e=>e.text).join('\n');
  $('meter').firstElementChild.style.width=100*Math.max(0,1-Math.max(0,nextTag-now)/M.gear[selected].delay)+'%';
  paintBoard();
}
let prev=performance.now(),fps=60,lastHud=0,lastLobby=0;
function frame(now){
  requestAnimationFrame(frame);
  if(document.hidden)return;
  const elapsed=(now-prev)/1000,dt=Math.min(.06,elapsed);prev=now;
  if(!room){
    if(now-lastLobby>32){gfx.draw(now/1000,.033,selected,null,[],0);lastLobby=now;}
    return;
  }
  if(elapsed>0)fps=fps*.91+.09/elapsed;
  const i=input(),moving=!!(i.dx||i.dz)&&!target.back&&state.phase!=='result';
  if(solo){
    if(mode||state.phase==='result')soloTime+=elapsed*1000;
    localStep(i,soloTime,mode?dt:0);
  }
  else if(!target.back&&state.phase!=='result'){
    W.move(me,i.dx,i.dz,dt,i.run);
    const d=Math.hypot(me.x-target.x,me.z-target.z);
    if(d>3){me.x=target.x;me.z=target.z;}
    else if(d>(moving ? .55:.025)){
      const rate=moving?2.1:12;
      W.move(me,(target.x-me.x)*rate/4.4,(target.z-me.z)*rate/4.4,dt,false);
    }
  }
  if(held)activate(now);
  if(now-lastHud>65){hud(now);lastHud=now;}
  gfx.draw(now/1000,dt,selected,me,state.players.filter(p=>p.id!==id),
    state.phase==='play'?1-state.left/M.duration:0,moving,moving&&i.run);
}
try{
  gfx=visuals($('view'));ready();requestAnimationFrame(frame);
  if(new URLSearchParams(location.search).get('test')==='1')practice();
}catch(e){$('message').textContent='3D 초기화 실패 · '+e.message;}
