'use strict';
const socket=io();
const $=id=>document.getElementById(id);
const ctx=$('field').getContext('2d');
const keys=new Set();
let myId='',room='',players=[],pending=false;
function ready(){ $('create').disabled=$('join').disabled=!socket.connected||pending; }
function lobby(message=''){myId='';room='';players=[];keys.clear();pending=false;$('play').hidden=true;$('lobby').hidden=false;$('message').textContent=message;ready();}
socket.on('connect',()=>{$('status').textContent='온라인';ready();});
socket.on('disconnect',()=>{$('status').textContent='연결 끊김';lobby('연결이 끊겼습니다. 재연결 후 다시 참가하세요.');});
socket.on('connect_error',()=>{$('status').textContent='재연결 중';ready();});
function enter(create){
 if(pending||!socket.connected||room)return;
 const name=$('name').value.trim();
 if(!name){$('message').textContent='닉네임을 입력하세요.';return;}
 pending=true;ready();$('message').textContent='';
 socket.timeout(8000).emit('enter',{name,create,code:$('code').value},(err,result)=>{
  pending=false;ready();
  if(err){socket.emit('leave');lobby('서버 응답 시간이 초과되었습니다.');return;}
  if(!result?.ok){$('message').textContent=result?.error||'참가 실패';return;}
  myId=result.id;room=result.code;players=result.players;
  $('room').textContent=room;$('lobby').hidden=true;$('play').hidden=false;
 });
}
$('create').onclick=()=>enter(true);
$('join').onclick=()=>enter(false);
$('leave').onclick=()=>{socket.emit('leave');lobby();};
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(room);$('copy').textContent='복사 완료';setTimeout(()=>$('copy').textContent='코드 복사',1200);}catch{$('copy').textContent='코드를 직접 복사하세요';}};
socket.on('state',s=>{if(room){players=s;$('count').textContent=s.length+'/8명';}});
const controls=['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'];
window.addEventListener('keydown',e=>{const k=e.key.toLowerCase();if(room&&controls.includes(k)){e.preventDefault();keys.add(k);}});
window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
window.addEventListener('blur',()=>keys.clear());
document.addEventListener('visibilitychange',()=>keys.clear());
setInterval(()=>{if(room&&socket.connected)socket.emit('input',{up:keys.has('w')||keys.has('arrowup'),down:keys.has('s')||keys.has('arrowdown'),left:keys.has('a')||keys.has('arrowleft'),right:keys.has('d')||keys.has('arrowright')});},50);
function draw(){
 ctx.fillStyle='#0b1525';ctx.fillRect(0,0,960,540);
 ctx.strokeStyle='#1b2b40';ctx.lineWidth=1;
 ctx.beginPath();for(let x=0;x<=960;x+=40){ctx.moveTo(x,0);ctx.lineTo(x,540);}for(let y=0;y<=540;y+=40){ctx.moveTo(0,y);ctx.lineTo(960,y);}ctx.stroke();
 for(const p of players){
  ctx.beginPath();ctx.arc(p.x,p.y,15,0,Math.PI*2);ctx.fillStyle=p.color;ctx.fill();
  if(p.id===myId){ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.stroke();}
  ctx.font='14px system-ui';ctx.textAlign='center';ctx.fillStyle='#e2e8f0';ctx.fillText(p.name,p.x,Math.max(15,p.y-24));
 }
 requestAnimationFrame(draw);
}
draw();