import * as THREE from '/vendor/three.module.js';
const W=globalThis.World, socket=io(), $=id=>document.getElementById(id);
const keys=new Set(), robots=new Map();
let solo=false,room='',myId='',pending=false,me=null,target=null,yaw=0,pitch=0,renderer,scene,camera;
const view=$('view');
function init(){
 scene=new THREE.Scene();scene.background=new THREE.Color(0x8eb4c9);scene.fog=new THREE.Fog(0x8eb4c9,35,100);
 camera=new THREE.PerspectiveCamera(70,1,.1,150);camera.rotation.order='YXZ';
 renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
 renderer.outputColorSpace=THREE.SRGBColorSpace;view.appendChild(renderer.domElement);
 scene.add(new THREE.HemisphereLight(0xd8edff,0x52606d,2.4));
 const sun=new THREE.DirectionalLight(0xffe4c4,2.2);sun.position.set(-15,30,10);scene.add(sun);
 const mat=(color,extra={})=>new THREE.MeshStandardMaterial({color,roughness:.8,...extra});
 const floor=mat(0x52616b), frame=mat(0x2d4655), wall=mat(0x728a95), accent=mat(0x55dce3,{emissive:0x258a94,emissiveIntensity:.7});
 function box(w,h,d,x,y,z,material){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);m.position.set(x,y,z);scene.add(m);return m;}
 box(W.size,.2,W.size,0,-.1,0,floor);
 const grid=new THREE.GridHelper(W.size,32,0x334751,0x475963);grid.position.y=.015;scene.add(grid);
 for(const b of W.blocks){
  box(b.w,b.h,b.d,b.x,b.h/2,b.z,wall);
  box(b.w+.08,.24,b.d+.08,b.x,b.h-.12,b.z,frame);
  box(b.w*.7,.12,.04,b.x,b.h*.65,b.z+b.d/2+.025,accent);
  box(b.w*.7,.12,.04,b.x,b.h*.65,b.z-b.d/2-.025,accent);
 }
 const s=W.size/2;
 box(W.size+1,3,.8,0,1.5,-s-.4,frame);box(W.size+1,3,.8,0,1.5,s+.4,frame);
 box(.8,3,W.size, s+.4,1.5,0,frame);box(.8,3,W.size,-s-.4,1.5,0,frame);
 for(const z of [-28,28])for(let x=-24;x<=24;x+=8){box(.6,2.8,.6,x,1.4,z,frame);box(.7,.25,.7,x,2.8,z,accent);}
 new ResizeObserver(resize).observe(view);
}
function resize(){if(!renderer||!view.clientWidth||!view.clientHeight)return;renderer.setSize(view.clientWidth,view.clientHeight,false);camera.aspect=view.clientWidth/view.clientHeight;camera.updateProjectionMatrix();}
function robot(p){
 const g=new THREE.Group(), shell=new THREE.MeshStandardMaterial({color:p.color,roughness:.55}), dark=new THREE.MeshStandardMaterial({color:0x23333e}), glow=new THREE.MeshStandardMaterial({color:0xcafaff,emissive:0x50dfff,emissiveIntensity:.8});
 const part=(w,h,d,x,y,z,mat)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);o.position.set(x,y,z);g.add(o);return o;};
 part(.64,.7,.42,0,.91,0,shell);part(.5,.38,.45,0,1.49,0,dark);part(.38,.11,.02,0,1.51,-.23,glow);
 const legs=[part(.22,.48,.25,-.2,.26,0,dark),part(.22,.48,.25,.2,.26,0,dark)];
 part(.18,.53,.22,-.43,.9,0,shell);part(.18,.53,.22,.43,.9,0,shell);
 g.position.set(p.x,0,p.z);g.rotation.y=p.yaw;scene.add(g);return {g,legs,target:p};
}
function removeRobot(r){scene.remove(r.g);const mats=new Set();r.g.traverse(o=>{if(o.isMesh){o.geometry.dispose();mats.add(o.material);}});for(const m of mats)m.dispose();}
function apply(players){
 if(!Array.isArray(players))return;
 const seen=new Set();
 for(const p of players){
  if(p.id===myId){target=p;if(!me)me={x:p.x,z:p.z};continue;}
  seen.add(p.id);if(!robots.has(p.id))robots.set(p.id,robot(p));robots.get(p.id).target=p;
 }
 for(const [id,r] of robots)if(!seen.has(id)){removeRobot(r);robots.delete(id);}
 $('count').textContent=players.length+'/8명';
}
function ready(){$('create').disabled=$('join').disabled=!renderer||!socket.connected||pending;$('solo').disabled=!renderer||pending;}
function lobby(message=''){
 if(document.pointerLockElement)document.exitPointerLock();
 solo=false;room='';myId='';me=null;target=null;keys.clear();pending=false;$('copy').hidden=false;$('status').textContent=socket.connected?'온라인':'연결 중';
 for(const r of robots.values())removeRobot(r);robots.clear();
 $('play').hidden=true;$('lobby').hidden=false;$('message').textContent=message;ready();
}
function startSolo(){
 if(!renderer||pending||room)return;
 solo=true;room='LOCAL';myId='local';me={x:0,z:26};target=null;yaw=0;pitch=0;keys.clear();
 $('status').textContent='개인 테스트';$('room').textContent='LOCAL TEST';$('copy').hidden=true;$('count').textContent='1명';$('lobby').hidden=true;$('play').hidden=false;$('overlay').hidden=false;resize();
}
function enter(create){
 if(pending||!socket.connected||room||!renderer)return;
 const name=$('name').value.trim();if(!name){$('message').textContent='닉네임을 입력하세요.';return;}
 pending=true;ready();$('message').textContent='';
 socket.timeout(8000).emit('enter',{name,create,code:$('code').value},(err,result)=>{
  pending=false;ready();
  if(err){socket.emit('leave');lobby('서버 응답 시간 초과');return;}
  if(!result?.ok){$('message').textContent=result?.error||'참가 실패';return;}
  myId=result.id;room=result.code;yaw=0;pitch=0;me=null;
  $('room').textContent=room;$('lobby').hidden=true;$('play').hidden=false;$('overlay').hidden=false;
  apply(result.players);resize();
 });
}
socket.on('connect',()=>{if(!solo)$('status').textContent='온라인';ready();});
socket.on('disconnect',()=>{if(!solo){lobby('다시 연결한 후 방에 참가하세요.');$('status').textContent='연결 끊김';}else ready();});
socket.on('connect_error',()=>{if(!solo)$('status').textContent='재연결 중';ready();});
socket.on('state',players=>{if(room&&scene&&!solo)apply(players);});
$('solo').onclick=startSolo;$('create').onclick=()=>enter(true);$('join').onclick=()=>enter(false);
$('leave').onclick=()=>{if(!solo&&socket.connected)socket.emit('leave');lobby();};
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(room);$('copy').textContent='복사 완료';setTimeout(()=>$('copy').textContent='코드 복사',1200);}catch{$('copy').textContent='직접 복사하세요';}};
$('overlay').onclick=()=>{if(room&&renderer){try{const result=renderer.domElement.requestPointerLock();result?.catch(()=>{$('overlay').querySelector('strong').textContent='마우스 잠금 실패 — 다시 클릭';});}catch{$('overlay').querySelector('strong').textContent='마우스 잠금 실패';}}};
const locked=()=>!!renderer&&document.pointerLockElement===renderer.domElement;
document.addEventListener('pointerlockchange',()=>{keys.clear();$('overlay').hidden=locked();});
document.addEventListener('pointerlockerror',()=>{$('overlay').querySelector('strong').textContent='마우스 잠금 실패 — 다시 클릭';});
document.addEventListener('mousemove',e=>{if(room&&locked()){yaw-=e.movementX*.0022;pitch=Math.max(-1.45,Math.min(1.45,pitch-e.movementY*.0022));}});
const controls=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight'];
window.addEventListener('keydown',e=>{if(room&&locked()&&controls.includes(e.code)){e.preventDefault();keys.add(e.code);}});
window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',()=>keys.clear());document.addEventListener('visibilitychange',()=>keys.clear());
function input(){
 const has=(a,b)=>keys.has(a)||keys.has(b);
 const f=locked()?Number(has('KeyW','ArrowUp'))-Number(has('KeyS','ArrowDown')):0;
 const r=locked()?Number(has('KeyD','ArrowRight'))-Number(has('KeyA','ArrowLeft')):0;
 const n=Math.max(1,Math.hypot(f,r));
 return {dx:(r*Math.cos(yaw)-f*Math.sin(yaw))/n,dz:(-f*Math.cos(yaw)-r*Math.sin(yaw))/n,yaw,run:locked()&&has('ShiftLeft','ShiftRight')};
}
setInterval(()=>{if(room&&!solo&&socket.connected)socket.volatile.emit('input',input());},50);
let previous=performance.now(), fps=60, lastHud=0;
function frame(now){
 const elapsed=(now-previous)/1000;const dt=Math.min(.05,elapsed);previous=now;if(elapsed>0)fps=fps*.9+(.1/elapsed);
 if(room&&me&&renderer){
  const i=input();W.move(me,i.dx,i.dz,dt,i.run);
  if(target){
   const dist=Math.hypot(me.x-target.x,me.z-target.z);
   if(dist>2){me.x=target.x;me.z=target.z;}
   else if(dist>.35){const factor=1-Math.exp(-dt*(i.dx||i.dz?2:12));const nx=me.x+(target.x-me.x)*factor,nz=me.z+(target.z-me.z)*factor;W.move(me,(nx-me.x)/Math.max(dt*4.4,.001),(nz-me.z)/Math.max(dt*4.4,.001),dt,false);}
  }
  camera.position.set(me.x,1.65,me.z);camera.rotation.set(pitch,yaw,0,'YXZ');
  for(const {g,legs,target:p} of robots.values()){
   const a=1-Math.exp(-dt*12),d=Math.hypot(g.position.x-p.x,g.position.z-p.z);
   g.position.x+=(p.x-g.position.x)*a;g.position.z+=(p.z-g.position.z)*a;
   const delta=Math.atan2(Math.sin(p.yaw-g.rotation.y),Math.cos(p.yaw-g.rotation.y));g.rotation.y+=delta*a;
   const swing=d>.03?Math.sin(now*(p.run ? .014 : .009))*.32:0;legs[0].rotation.x=swing;legs[1].rotation.x=-swing;
  }
  if(now-lastHud>250){$('ping').textContent=Math.round(fps)+' FPS'+(solo?' · LOCAL':' · ONLINE');lastHud=now;}
  renderer.render(scene,camera);
 }
 requestAnimationFrame(frame);
}
try{init();ready();requestAnimationFrame(frame);if(new URLSearchParams(location.search).get('test')==='1')startSolo();}catch(e){$('message').textContent='3D 초기화 실패: '+e.message;$('status').textContent='WebGL 오류';}
