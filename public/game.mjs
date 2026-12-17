import {visuals} from './visuals.mjs?v=090';
import {championUI} from './champions-ui.mjs?v=080';
import {createShop} from './shop.mjs?v=080';
import {createGameAudio} from './audio.mjs?v=0100';
const M=globalThis.Match,W=globalThis.World,$=id=>document.getElementById(id);
const socket=globalThis.io?.() || {connected:false,on(){}};
const keys=new Set();
const aimKey='afterlight.aimMode';
let aimMode='toggle';
try{if(localStorage.getItem(aimKey)==='hold')aimMode='hold';}catch{}
const settings=$('settings');
for(const option of settings.querySelectorAll('input[name="aim-mode"]')){
  option.checked=option.value===aimMode;
  option.addEventListener('change',()=>{
    if(!option.checked)return;
    aimMode=option.value;
    try{localStorage.setItem(aimKey,aimMode);}catch{}
  });
}
const sensitivityKey='afterlight.mouseSensitivity';
const sensitivityInput=$('mouse-sensitivity');
try{
  const saved=Number(localStorage.getItem(sensitivityKey));
  if(saved>=Number(sensitivityInput.min)&&saved<=Number(sensitivityInput.max))sensitivityInput.value=saved;
}catch{}
let sensitivity=sensitivityInput.valueAsNumber/100;
function updateSensitivity(){
  sensitivity=sensitivityInput.valueAsNumber/100;
  $('sensitivity-value').textContent=sensitivityInput.value+'%';
}
updateSensitivity();
sensitivityInput.addEventListener('input',()=>{
  updateSensitivity();
  try{localStorage.setItem(sensitivityKey,sensitivityInput.value);}catch{}
});
$('settings-open').onclick=()=>settings.showModal();
let gfx,solo=false,room='',id='',sim,state,me,target,stamp=0,selected=0,pending=false;
let soloTime=0,hurt=0,hitText='',buying=false,zoom=false,lastJump=-Infinity;
let recoilUp=0,recoilSide=0,recoilTime=.5;
function kickAim(event){
  recoilUp=event.kickUp||0;recoilSide=event.kickSide||0;recoilTime=event.kickTime||.5;
}
function viewAim(){
  const yaw=me.yaw+recoilSide;
  return {yaw:Math.atan2(Math.sin(yaw),Math.cos(yaw)),pitch:Math.min(1.45,me.pitch+recoilUp)};
}
let layout=W.maps[0],toast='',toastUntil=0;
const shop=createShop(purchase),sfx=createGameAudio(),champions=championUI();
const abilityKeys=globalThis.Champions.keys.map(key=>'Key'+key);
let mode='',shopReturnMode='',dragging=false,held=false,nextTag=0,sound=true,flash=0,feed=[],lastBoard='';
const icons=[
  'M12 2 21 12 12 22 3 12Z M12 7 16 12 12 17 8 12Z',
  'M2 12Q12 1 22 12Q12 23 2 12Z M12 2Q23 12 12 22Q1 12 12 2Z',
  'M12 2Q24 14 17 20Q12 24 6 19Q2 15 7 8L9 13Z M12 13 15 19 9 19Z',
  'M12 1V23 M2 6 22 18 M2 18 22 6 M8 4 12 8 16 4 M8 20 12 16 16 20',
  'M14 1 4 14H11L9 23 20 9H13Z',
  'M12 2 21 7 21 17 12 22 3 17 3 7Z M12 7 17 12 12 17 7 12Z',
  'M3 14 9 6 14 6 21 12 14 18 9 18Z M6 14 14 14 18 11 M11 10 15 10 17 12'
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
  if(target&&!(target.owned&(1<<i))){notify('상점 B에서 '+M.gear[i].name+'을 구매해 줘.');return;}
  selected=i;
  const g=M.gear[i];
  for(const parent of ['choices','slots'])Array.from($(parent).children).forEach((b,n)=>b.classList.toggle('active',n===i));
  document.documentElement.style.setProperty('--accent',g.color);
  $('index').textContent='CORE 0'+(i+1)+' / '+String(M.gear.length).padStart(2,'0');
  $('device').textContent=$('current').textContent=g.name;
  $('description').textContent=g.description+' · '+g.damage+' 피해 · '+g.range+' m · '+g.special;
}
select(0);
function audio(){sfx.unlock();}
const music=$('music-volume');
try{
  const saved=localStorage.getItem('afterlight.music');
  if(saved!==null&&Number.isFinite(+saved))music.value=saved;
}catch{}
function updateMusic(){
  $('music-value').textContent=music.value+'%';
  sfx.volume(music.valueAsNumber/100);
}
updateMusic();
music.oninput=()=>{
  updateMusic();
  try{localStorage.setItem('afterlight.music',music.value);}catch{}
};
document.addEventListener('click',audio,{once:true});
document.addEventListener('keydown',audio,{once:true});
function soundtrack(){
  const phase=!room?'lobby':state?.phase==='result'?'result':
    state?.phase!=='play'||state.prep?'lobby':state.left<=60000?'final':'play';
  sfx.musicPhase(document.hidden?'off':phase);
}
function reveal(result){
  const p=result?.mvp;
  $('award').hidden=!p;
  $('results').classList.toggle('no-award',!p);
  if(p){
    const hero=globalThis.Champions.get(p.champion);
    $('award').style.setProperty('--champion',hero.color);
    $('mvp-name').textContent=p.name;
    $('mvp-hero').textContent=hero.name;
    $('mvp-stats').textContent=p.score+' 격파　·　'+p.assists+' 어시스트　·　'+p.damage+' 피해　·　'+p.deaths+'회 쓰러짐';
  }
  sfx.finale(!!p);
}
$('audio').onclick=()=>{
  sound=!sound;
  sfx.setEnabled(sound);
  $('audio').textContent=sound?'소리 켬':'소리 끔';
};
function ready(){
  $('create').disabled=$('join').disabled=!gfx||!socket.connected||pending;
  $('solo').disabled=!gfx||pending;
  $('status').classList.toggle('online',socket.connected);
  $('status').textContent=socket.connected?'온라인':'서버 연결 중';
}
function resetInput(){keys.clear();dragging=held=false;}
function pause(){
  mode='';zoom=false;resetInput();
  if(document.pointerLockElement)document.exitPointerLock();
  $('overlay').hidden=!room||state?.phase==='result'||!$('shop').hidden;
}
function lobby(message=''){
  clearMedals();
  $('shop').hidden=true;shopReturnMode='';buying=false;gfx?.setMap(W.maps[0]);
  room='';id='';solo=pending=false;sim=state=target=me=null;flash=hurt=toastUntil=0;pause();gfx?.clear();
  $('play').hidden=true;$('lobby').hidden=false;$('results').hidden=true;
  $('message').textContent=message;ready();soundtrack();
}
function apply(s){
  const p=s.players.find(q=>q.id===id);if(!p)return;
  const changed=s.phase!==state?.phase || s.round!==state?.round;
  const newRound=!!state&&s.round!==state.round;
  if(s.map!==layout.id || !state){
    layout=W.getMap(s.map);gfx.setMap(layout);
    $('map-name').textContent=layout.name;
  }
  stamp=performance.now();
  if(!me || p.life!==target?.life){
    me={x:p.x,y:p.y,z:p.z,vy:p.vy,grounded:p.grounded,yaw:p.yaw,pitch:0};
    recoilUp=recoilSide=0;
    nextTag=0;held=false;zoom=false;lastJump=-Infinity;
  }
  if(!solo && (Math.abs(me.y-p.y)>.82 ||
    (p.grounded && !me.grounded && performance.now()-lastJump>980 && p.y>=me.y-.1))){
    Object.assign(me,{y:p.y,vy:p.vy,grounded:p.grounded});
  }
  target=p;me.back=p.back;state=s;soundtrack();
  gfx.barriers(s.mode==='knockout'&&(s.phase==='wait'||s.prep>0));
  if(!(p.owned&(1<<selected)))select(0);
  if(newRound)clearMedals();
  if(changed){
    feed=[];lastBoard='';flash=hurt=0;gfx.clear();$('results').hidden=s.phase!=='result';
    if(s.phase==='result'){reveal(s.result);$('shop').hidden=true;shopReturnMode='';pause();}
    else if(newRound && (!solo||s.mode==='knockout'))openShop();
  }
}
function start(key,myId,s){
  room=key;id=myId;
  $('room').textContent=key;$('copy').hidden=solo;$('copy').textContent='코드 복사';
  $('play').hidden=false;$('lobby').hidden=true;$('instruction').textContent='아레나 입장';
  $('code').value=solo?$('code').value:key;apply(s);select(0);if(s.phase!=='result')openShop();
}
function practice(){
  if(!gfx||pending||room)return;
  solo=true;sim=M.create(($('match-mode').value==='knockout'||new URLSearchParams(location.search).get('mode')==='knockout')?'knockout':'solo',W.getMap(new URLSearchParams(location.search).get('map')),true);
  const now=soloTime=0;
  const choices=globalThis.Champions.champions;
  const bots=['나','NOVA','ECHO','SOL','ION'];
  if(sim.mode==='knockout')bots.push('MICA','ONYX','LUX','JUNO','LYRA');
  for(const [n,name] of bots.entries()){
    M.add(sim,String(n),name,now,n===0?champions.selected():choices[(n-1)%choices.length].id);
  }
  start('LOCAL','0',M.snapshot(sim,now));
}
function enter(create){
  if(!gfx||pending||room||!socket.connected)return;
  const name=$('name').value.trim(),code=$('code').value.trim();
  if(!name){$('message').textContent='닉네임을 입력해 줘.';$('name').focus();return;}
  if(!create && !/^[a-f0-9]{8}$/i.test(code)){$('message').textContent='방 코드 8자리를 확인해 줘.';return;}
  pending=true;ready();$('message').textContent='';
  socket.timeout(8000).emit('enter',{name,create,code,mode:$('match-mode').value,champion:champions.selected()},(err,res)=>{
    if(!pending)return;
    pending=false;ready();
    if(err){if(socket.connected)socket.emit('leave');lobby('서버 응답 시간 초과');return;}
    if(!res?.ok){$('message').textContent=res?.error||'참가 실패';return;}
    if(!res.state?.map||res.state.stage===undefined||!res.state.players?.[0]?.skillCool){socket.emit('leave');lobby('서버 업데이트 중이야. 새로고침해 줘.');return;}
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
  if(!room||state.phase==='result'||!$('shop').hidden)return;
  resetInput();mode='drag';$('overlay').hidden=true;audio();
}
async function lock(){
  if(!room||state.phase==='result'||!$('shop').hidden)return;
  // Keep controls available if the browser denies pointer lock on this input.
  drag();
  try{await gfx.canvas.requestPointerLock?.();}catch{}
}
$('drag').onclick=drag;
$('lock').onclick=lock;
document.addEventListener('pointerlockchange',()=>{
  if(document.pointerLockElement===gfx?.canvas && room && $('shop').hidden && state.phase!=='result'){
    resetInput();mode='lock';$('overlay').hidden=true;
  }else if(mode==='lock'||document.pointerLockElement)pause();
});
window.addEventListener('contextmenu',e=>{if(mode)e.preventDefault();});
window.addEventListener('mousemove',e=>{
  if(!me || !(mode==='lock'||(mode==='drag'&&dragging)))return;
  const speed=(mode==='drag' ? .005:.0022)*sensitivity;
  const a=me.yaw-e.movementX*speed;
  me.yaw=Math.atan2(Math.sin(a),Math.cos(a));
  me.pitch=Math.max(-1.45,Math.min(1.45,me.pitch-e.movementY*speed));
});
window.addEventListener('mousedown',e=>{
  if(!mode||e.target.closest?.('button'))return;
  if(e.button===2)dragging=true;
  if(e.button===0){held=true;activate(performance.now());}
});
window.addEventListener('mouseup',e=>{if(e.button===2)dragging=false;if(e.button===0)held=false;});
window.addEventListener('wheel',e=>{
  if(mode && e.deltaY){
    e.preventDefault();
    let i=selected;
    for(let n=0;n<M.gear.length;n++){
      i=(i+Math.sign(e.deltaY)+M.gear.length)%M.gear.length;
      if(target.owned&(1<<i)){select(i);break;}
    }
  }
},{passive:false});
window.addEventListener('keydown',e=>{
  if(e.code==='KeyB'&&room&&!e.repeat){
    e.preventDefault();
    if($('shop').hidden)openShop();else closeShop();
    return;
  }
  if(e.code==='Escape'&&!$('shop').hidden){
    e.preventDefault();
    if(!e.repeat)closeShop();
    return;
  }
  if(!mode)return;
  if(e.code==='Escape')return pause();
  if(e.code==='Space'){
    e.preventDefault();if(!e.repeat)action('jump');return;
  }
  if(!e.repeat && e.code==='KeyF'){
    e.preventDefault();
    if(target.back)return;
    if(target.scope)zoom=aimMode==='hold'||!zoom;
    else notify('상점 B에서 포커스 조준경을 구매해 줘.');
  }
  const skill=abilityKeys.indexOf(e.code);
  if(skill>=0&&!e.ctrlKey&&!e.metaKey){
    e.preventDefault();
    if(!e.repeat)castSkill(skill);
    return;
  }
  if(!e.repeat && e.code==='KeyG')action('flux');
  if(!e.repeat && e.code==='KeyH')action('repair');
  if(/^Digit[1-9]$/.test(e.code)){
    const choice=Number(e.code.at(-1))-1;
    if(choice<M.gear.length)select(choice);
  }
  if(/^(Key[WASD]|Arrow|Shift)/.test(e.code)){e.preventDefault();keys.add(e.code);}
});
window.addEventListener('keyup',e=>{
  keys.delete(e.code);
  if(e.code==='KeyF'&&aimMode==='hold')zoom=false;
});
window.addEventListener('blur',()=>{if(room)pause();});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&room)pause();soundtrack();});
function input(){
  const has=(a,b)=>keys.has(a)||keys.has(b);
  const f=Number(has('KeyW','ArrowUp'))-Number(has('KeyS','ArrowDown'));
  const r=Number(has('KeyD','ArrowRight'))-Number(has('KeyA','ArrowLeft'));
  const {yaw}=me,n=Math.max(1,Math.hypot(f,r));
  return {dx:(r*Math.cos(yaw)-f*Math.sin(yaw))/n,dz:(-f*Math.cos(yaw)-r*Math.sin(yaw))/n,
    ...viewAim(),gear:selected,zoom,run:has('ShiftLeft','ShiftRight')};
}
setInterval(()=>{if(room&&!solo&&socket.connected)socket.volatile.emit('input',input());},50);
function notify(message){
  toast=message;toastUntil=performance.now()+2100;
}
function openShop(){
  if(!room||state.phase==='result'||!$('shop').hidden)return;
  shopReturnMode=mode;
  $('shop').hidden=false;pause();
  $('shop-map').textContent=layout.name+' · '+layout.subtitle;
  $('shop-feedback').textContent='장비와 조준경은 경기 중 유지돼.';
  shop.update(target,buying);
  $('shop-close').focus();
}
function closeShop(){
  if($('shop').hidden)return;
  const resume=shopReturnMode;
  shopReturnMode='';
  $('shop').hidden=true;
  if(resume==='lock')lock();
  else if(resume==='drag')drag();
  else {pause();$('lock').focus();}
}
$('shop-open').onclick=openShop;
$('shop-close').onclick=closeShop;
function purchase(item,index){
  if(buying||!room||$('shop').hidden)return;
  const key=room,round=state.round;
  function receive(result){
    if(room!==key)return;
    buying=false;
    if(result.ok){
      if(result.state)apply(result.state);
      if(index!==undefined && state.round===round)select(index);
      $('shop-feedback').textContent='구매 완료 · '+(M.gear[index]?.name??M.items[item].name);
    }else $('shop-feedback').textContent=result.error;
    if(target)shop.update(target,buying);
  }
  if(solo){
    const result=M.buy(sim,sim.players.get(id),item,round);
    receive(result.ok?{...result,state:M.snapshot(sim,soloTime)}:result);
    return;
  }
  buying=true;shop.update(target,buying);
  socket.timeout(3500).emit('buy',{item,round},(err,res)=>
    receive(err?{ok:false,error:'서버 응답이 늦어. 잔액과 보유 장비를 확인해 줘.'}:res));
}
function action(name){
  if(!mode||target.back||state.phase==='result')return;
  if(name==='jump'){
    if(!me.grounded || performance.now()-lastJump<300)return;
    if(!solo&&!W.jump(me,layout))return;
    lastJump=performance.now();
  }else{
    if(state.prep || state.phase!=='play')return;
    if(!target[name]){notify('상점 B에서 '+M.items[name].name+'을 구매해 줘.');return;}
    if(name==='repair'&&target.hp===100){notify('HP가 가득 찼어.');return;}
  }
  if(name==='jump'&&layout.pads.some(p=>Math.abs(p.y-me.y)<.05&&Math.hypot(p.x-me.x,p.z-me.z)<=p.r))sfx.play('throw');
  const data={...input(),round:state.round,life:target.life,action:name};
  if(solo){
    const p=sim.players.get(id);M.control(p,data,soloTime);
    if(name==='jump')W.jump(p,layout);
    else {
      const event=M.use(sim,p,name,soloTime);
      if(event)effect(event);
    }
  }else if(socket.connected)socket.emit('action',data);
}
function castSkill(index){
  if(!mode||target.back||state.phase!=='play'||state.prep>0)return;
  const available=target.skillCool[index]-(solo?0:performance.now()-stamp);
  if(available>0)return;
  const data={...input(),index,round:state.round,life:target.life};
  if(solo){
    const p=sim.players.get(id);M.control(p,data,soloTime);
    for(const event of M.cast(sim,p,index,soloTime))effect(event);
  }else if(socket.connected)socket.emit('skill',data);
}
const medalBox=$('medal');
let currentMedal=null,medalTimer=0,pendingMedals=[],batchTimer=0,medalBatch=[];
const priority=m=>({spree:1,multi:2,ace:3}[m.kind]*10+m.tier);
function clearMedals(){
  clearTimeout(batchTimer);batchTimer=0;medalBatch=[];
  clearTimeout(medalTimer);pendingMedals=[];currentMedal=null;medalBox.hidden=true;
}
function showMedal(m){
  clearTimeout(medalTimer);currentMedal=m;
  medalBox.dataset.side=(m.owner===id||(target?.team!=null&&target.team===m.team))?'ally':'enemy';
  medalBox.style.setProperty('--metal',['#cbe7ee','#83e6ff','#aab8ff','#e3a6ff','#ffc98a','#ffe594'][m.tier-1]);
  medalBox.style.setProperty('--glow',(2+m.tier*2)+'px');
  medalBox.style.setProperty('--entry',1+m.tier*.065);
  medalBox.querySelector('b').textContent=m.icon;
  medalBox.querySelector('strong').textContent=m.name;
  medalBox.querySelector('small').textContent=m.count?m.nick+' · '+m.count+'연속킬':m.nick;
  medalBox.hidden=false;medalBox.style.animationName='none';void medalBox.offsetWidth;medalBox.style.animationName='';
  sfx.play('medal-'+m.kind+'-'+m.tier);
  medalTimer=setTimeout(()=>{
    currentMedal=null;medalBox.hidden=true;
    if(pendingMedals.length)showMedal(pendingMedals.shift());
  },2550);
}
// A radial hit can earn four medals in one frame. Play only the highest
// cue for that player, and give the round verdict time to arrive.
function announce(m){
  medalBatch.push(m);
  if(batchTimer)return;
  batchTimer=setTimeout(()=>{
    batchTimer=0;
    const batch=medalBatch.sort((a,b)=>priority(b)-priority(a));
    medalBatch=[];
    const leaders=new Set(),winners=new Set();
    for(const item of batch){
      if(leaders.has(item.owner)||winners.has(item.team))continue;
      leaders.add(item.owner);
      if(item.kind==='ace')winners.add(item.team);
      presentMedal(item);
    }
  },85);
}
function presentMedal(m){
  const same=other=>other.owner===m.owner&&other.kind===m.kind;
  pendingMedals=pendingMedals.filter(old=>!same(old)||old.tier>m.tier);
  if(!currentMedal||priority(m)>priority(currentMedal)||same(currentMedal)&&m.tier===currentMedal.tier)showMedal(m);
  else if(!same(currentMedal))pendingMedals.push(m);
}
function effect(e){
  if(e.type==='medal'){announce(e);return;}
  if(e.medal)announce(e.medal);
  const assist=e.assists?.find(a=>a.id===id);
  if(assist)notify('어시스트 · +'+assist.coins+' 코인');
  if(e.type==='skillFx'){
    gfx.skill(e);
    const voice=e.style==='shatter'?'frost':{dash:'throw',beam:'pulse',wave:'zone',buff:'gravity',guard:'repair',heal:'repair'}[e.style];
    sfx.play(e.ultimate?e.champion:voice,e.owner===id?null:e.to,me,e.ultimate?1.5:1);
    if(e.owner===id){
      if((e.style==='dash'||e.moved)&&me){me.x=e.to[0];me.y=e.to[1]-1;me.z=e.to[2];}
    }
    return;
  }
  if(e.type==='throw'){
    gfx.throwOrb(e);
    sfx.play('throw',e.owner===id?null:e.from,me);
    return;
  }
  if(['zone','burst','repair'].includes(e.type)){
    gfx.area(e);
    sfx.play(e.type,e.owner===id?null:e.to,me);
    if(e.type==='repair'&&e.owner===id)notify('수리 셀 사용');
    return;
  }
  if(e.type==='launch'||e.type==='melee'){
    if(e.type==='melee')gfx.swing(e,e.owner===id);
    else gfx.flight(e,e.owner===id);
    if(e.owner===id&&me&&!target?.back)kickAim(e);
    sfx.attack(e.gear,e.owner===id?null:e.from,me);
    return;
  }
  if(e.type==='impact'){
    gfx.endFlight(e);
    sfx.play('wall',e.to,me);
    return;
  }
  if(e.type==='chain'){
    gfx.effect(e,false);
    sfx.play('chain',e.to,me);
    return;
  }
  if(e.type!=='damage')return;
  const now=performance.now();
  if(e.owner===id){
    flash=now+620;
    const hit=e.head?'헤드샷 · ':'';
    hitText=hit+(e.down?'격파 · +'+M.killCoins+' 코인':'−'+e.amount+' HP');
    sfx.play(e.down?'down':e.head?'head':'hit');
  }
  if(e.target===id){
    hurt=now+240;
    if(e.down)held=false;
    sfx.play(e.down?'down':e.head?'head':'hit',null,null,.75);
  }else if(e.owner!==id)sfx.play(e.down?'down':e.head?'head':'hit',e.to,me,.58);
  if(e.down){
    const name=k=>state.players.find(p=>p.id===k)?.name||'ROBOT';
    feed.unshift({text:name(e.owner)+'  ›  '+name(e.target),until:now+3500});
    feed=feed.slice(0,4);
  }
}
function weaponDelay(){return Math.round(M.gear[selected].delay*(target?.rapid ? .7:1));}
function activate(now){
  if(!mode||target.back||now<nextTag||state.phase!=='play'||state.prep>0)return;
  nextTag=now+weaponDelay();
  const data={...input(),yaw:me.yaw,pitch:me.pitch,round:state.round,life:target.life};
  if(solo){
    const p=sim.players.get(id);M.control(p,data,soloTime);
    const e=M.launch(sim,p,soloTime);if(e)effect(e);
  }else if(socket.connected)socket.emit('tag',data);
}

function localStep(i,now,dt){
  for(const p of sim.players.values()){
    if(p.id===id)M.control(p,i,now);
    else if(sim.mode==='knockout'){
      // Use the flank around the entrance screen, then patrol the central court.
      const side=p.team?1:-1,lane=Number(p.id)%2?1:-1;
      const waypoint=Math.abs(p.z)>20?[lane*9.2,side*20]:Math.abs(p.z)>10?[lane*13.5,side*8]:[lane*12,-side*4];
      const dx=waypoint[0]-p.x,dz=waypoint[1]-p.z;
      M.control(p,{dx:Math.abs(dx)>.5?Math.sign(dx):0,dz:Math.abs(dz)>.5?Math.sign(dz):0,yaw:Math.atan2(-dx,-dz)},now);
    }else {
      // Practice robots patrol the four open lanes without scoring.
      const lane=Number(p.id),vertical=lane%2===1;
      const edge=lane<=2?-25.8:25.8;
      if(p.routeLife!==p.life){
        p.routeLife=p.life;p.sign=lane===1?1:-1;p.stillFrames=0;p.routePosition=null;
        p.x=vertical?edge:lane===2?-9:9;p.z=vertical?(lane===1?-11:10):edge;
        p.gear=0;
      }
      const pos=vertical?p.z:p.x;
      if(p.routePosition!==null&&Math.abs(pos-p.routePosition)<.0001&&dt>0)p.stillFrames++;
      else p.stillFrames=0;
      if(p.stillFrames>=3){p.sign=-p.sign;p.stillFrames=0;}
      if(Math.abs(pos)>23)p.sign=-Math.sign(pos);
      p.routePosition=pos;
      const dx=vertical?0:p.sign*.62,dz=vertical?p.sign*.62:0;
      M.control(p,{dx,dz,yaw:Math.atan2(-dx,-dz)},now);
    }
  }
  for(const event of M.step(sim,now,dt))effect(event);
  apply(M.snapshot(sim,now));
  Object.assign(me,{x:target.x,y:target.y,z:target.z,vy:target.vy,grounded:target.grounded});
}
function paintBoard(){
  const players=state.result?.rows??[...state.players].sort((a,b)=>b.score-a.score);
  const hash=JSON.stringify([state.teams,players.map(p=>[p.id,p.score,p.assists,p.team])]);
  if(hash===lastBoard)return;
  lastBoard=hash;
  const rows=players.map((p,i)=>{
    const row=document.createElement('div'),name=document.createElement('span'),score=document.createElement('b');
    row.className='row'+(p.id===id?' mine':'');
    if(p.id===state.result?.mvp?.id)row.classList.add('awarded');
    name.textContent=(state.result?i+1:players.findIndex(q=>q.score===p.score)+1)+'. '+p.name;
    name.style.color=p.color;score.textContent=p.score+' K · '+p.assists+' A';score.title='격파 · 어시스트';row.append(name,score);return row;
  });
  if(state.mode!=='solo'){
    const totals=document.createElement('div');
    totals.className='team-score';
    for(const [i,label] of ['블루','오렌지'].entries()){
      const item=document.createElement('span');item.className=i?'orange':'blue';
      item.textContent=label+' '+state.teams[i];totals.append(item);
    }
    rows.unshift(totals);
  }
  $('board').replaceChildren(...rows);
  if(state.phase==='result'){
    $('ranking').replaceChildren(...rows.map(r=>r.cloneNode(true)));
    const [blue,orange]=state.teams;
    $('winner').textContent=state.mode!=='solo'?(blue===orange?'팀 무승부':blue>orange?'블루 팀 승리':'오렌지 팀 승리'):'개인전 종료';
  }
  $('count').textContent=solo?'연습 로봇 '+(players.length-1)+'대':players.length+'/'+(state.mode==='knockout'?10:8);
  $('score').textContent=target.score;
}
const map=$('minimap').getContext('2d');
const mapSize=$('minimap').width, mapScale=(mapSize-16)/W.maps[0].size;
const toMap=v=>mapSize/2+v*mapScale;
function paintMap(){
  map.fillStyle='#0a1426';map.fillRect(0,0,mapSize,mapSize);
  map.fillStyle='#22394e';
  for(const [s,n,w,e] of layout.bands)map.fillRect(toMap(w),toMap(s),(e-w)*mapScale,(n-s)*mapScale);
  if(state.mode==='knockout'){
    for(const sign of [-1,1]){
      map.fillStyle=sign<0?'#3683b4':'#bc754e';map.fillRect(toMap(-10),toMap(sign<0?-32:22),20*mapScale,10*mapScale);
    }
  }
  for(const b of layout.blocks){
    const high=b.y>=2;
    map.fillStyle=b.y>=5.9?(me.y>5?'#bb93ec':'#9965db72'):high?(me.y>=2.2?'#547f9d':'#53759b40'):b.kind==='stair'?'#877550':'#46607a';
    map.fillRect(toMap(b.x-b.w/2),toMap(b.z-b.d/2),b.w*mapScale,b.d*mapScale);
  }
  for(const pad of layout.pads){
    map.beginPath();map.arc(toMap(pad.x),toMap(pad.z),pad.r*mapScale,0,Math.PI*2);
    map.strokeStyle='#51ffdc';map.lineWidth=3;map.stroke();
  }
  const teams=state.mode!=='solo';
  for(const p of state.players){
    if(p.id===id || p.back || (!solo && (!teams || p.team!==target.team)))continue;
    map.beginPath();map.arc(toMap(p.x),toMap(p.z),5,0,Math.PI*2);
    map.fillStyle=solo?'#ffbe79':p.color;map.globalAlpha=Math.abs(p.y-me.y)>2.35 ? .5:1;map.fill();map.globalAlpha=1;
  }
  map.save();map.translate(toMap(me.x),toMap(me.z));map.rotate(-me.yaw);
  map.beginPath();map.moveTo(0,-11);map.lineTo(8,8);map.lineTo(0,4);map.lineTo(-8,8);map.closePath();
  map.fillStyle=target.back?'#73839b':'white';map.fill();map.restore();
  $('map-key').textContent='▲ 나 · '+(me.y>=6?'3층':me.y>=2.2?'2층':'1층')+(solo?' · ● 연습 로봇':teams?' · ● 팀원':'');
}
function hud(now){
  const elapsed=solo?0:now-stamp,waiting=state.phase==='wait',result=state.phase==='result';
  champions.hud(target,elapsed,!waiting&&!result&&!target.back&&state.prep<=elapsed);
  const left=waiting?600:Math.max(0,Math.ceil((state.left-elapsed)/1000));
  const pad=n=>String(n).padStart(2,'0');
  $('timer').textContent=pad(Math.floor(left/60))+':'+pad(left%60);
  const prep=Math.max(0,Math.ceil((state.prep-elapsed)/1000));
  $('coins').textContent=target.coins;
  $('utilities').textContent='F '+(target.scope?(zoom?'조준 중':'조준경'):'—')+' · G '+target.flux+' · H '+target.repair;
  Array.from($('slots').children).forEach((slot,i)=>slot.classList.toggle('locked',!(target.owned&(1<<i))));
  if(!$('shop').hidden)shop.update(target,buying);
  $('scope-view').hidden=!zoom||!mode||!!target.back;
  $('phase').textContent=prep?'준비 · '+prep+'초':result?'결과':waiting?'참가 대기':solo?'개인 테스트':state.mode!=='solo'?'팀전 · '+(target.team?'오렌지':'블루'):'개인전';
  const ko=state.mode==='knockout';
  if(ko)$('phase').textContent=waiting?'녹아웃 · 상대 대기':result?'녹아웃 종료':
    'R'+state.stage+' · '+(target.team?'오렌지':'블루')+' · '+(prep?'장벽 '+prep+'초':state.phase==='roundEnd'?'라운드 종료':'교전');
  $('perf').textContent=Math.round(fps)+' FPS';
  $('next').textContent=left+'초 후 다음 경기';
  $('notice').textContent=target.back?'복귀까지 '+Math.max(1,Math.ceil((target.back-elapsed)/1000))+'초':
    waiting?'친구가 참가하면 경기가 시작돼':prep?'장비 준비 · 상점 B':flash>now?hitText:now<toastUntil?toast:
    target.slow>elapsed?'냉각 · 이동 속도 감소':target.burn?'연소 · 지속 피해':
    target.shield>elapsed?'복귀 보호 중':'';
  if(ko&&state.phase==='roundEnd')$('notice').textContent=state.lastWinner===null?'무승부 · 다음 라운드':(state.lastWinner?'오렌지':'블루')+' 라운드 승리';
  else if(ko&&target.back)$('notice').textContent='탈락 · 다음 라운드에 진영에서 복귀';
  $('health').textContent=target.hp;
  $('hp-meter').firstElementChild.style.width=target.hp+'%';
  $('hp').classList.toggle('warning',target.hp<=30);
  $('play').classList.toggle('hurt',hurt>now);
  paintMap();
  $('reticle').classList.toggle('hit',flash>now);
  feed=feed.filter(e=>e.until>now).slice(0,4);
  $('feed').textContent=feed.map(e=>e.text).join('\n');
  $('meter').firstElementChild.style.width=100*Math.max(0,1-Math.max(0,nextTag-now)/weaponDelay())+'%';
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
  const recovery=Math.exp(-Math.max(0,elapsed)/recoilTime);
  recoilUp*=recovery;recoilSide*=recovery;
  const i=input(),moving=!!(i.dx||i.dz)&&!target.back&&state.phase!=='result';
  if(solo){
    if(mode||state.phase==='result'||state.phase==='roundEnd')soloTime+=elapsed*1000;
    localStep(i,soloTime,mode?dt:0);
  }
  else if(!target.back&&state.phase!=='result'&&state.phase!=='roundEnd'){
    W.motion(me,i.dx,i.dz,dt,i.run,layout,(target.slow>now-stamp ? .65:1)*target.boost);
    if(state.mode==='knockout'&&(state.phase==='wait'||state.prep>now-stamp))W.holdBase(me,target.team);
    const d=Math.hypot(me.x-target.x,me.z-target.z);
    if(d>3){Object.assign(me,{x:target.x,y:target.y,z:target.z,vy:target.vy,grounded:target.grounded});}
    else if(d>(moving ? .55:.025)){
      const rate=moving?2.1:12;
      W.move(me,(target.x-me.x)*rate/4.4,(target.z-me.z)*rate/4.4,dt,false,layout);
    }
  }
  if(held)activate(now);
  if(now-lastHud>65){hud(now);lastHud=now;}
  me.zoom=zoom&&!!mode;
  gfx.draw(now/1000,dt,selected,{...me,...viewAim(),recoilUp,recoilSide},state.players.filter(p=>p.id!==id),
    state.phase==='play'?1-state.left/M.duration:0,moving,moving&&i.run);
}
try{
  gfx=visuals($('view'));ready();requestAnimationFrame(frame);
  if(new URLSearchParams(location.search).get('test')==='1')practice();
}catch(e){$('message').textContent='3D 초기화 실패 · '+e.message;}
