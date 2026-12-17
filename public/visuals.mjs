import {skillArt} from './skill-art.mjs?v=080';
import * as T from '/vendor/three.module.js';
const {gear,orbPosition}=globalThis.Match, W=globalThis.World;
const solid=(color,metalness=.28)=>new T.MeshStandardMaterial({color,metalness,roughness:.35});
const lit=color=>new T.MeshBasicMaterial({color});
function mesh(parent,geometry,material,x=0,y=0,z=0){
  const m=new T.Mesh(geometry,material);
  m.position.set(x,y,z);parent.add(m);return m;
}
function group(parent){const g=new T.Group();parent.add(g);return g;}
function box(parent,mat,w,h,d,...pos){return mesh(parent,new T.BoxGeometry(w,h,d),mat,...pos);}
function ring(parent,mat,r,t,...pos){return mesh(parent,new T.TorusGeometry(r,t,8,64),mat,...pos);}
function dispose(obj){
  obj.removeFromParent();
  const mats=new Set();
  obj.traverse(o=>{if(o.isInstancedMesh)o.dispose();o.geometry?.dispose();if(o.material)mats.add(o.material);});
  for(const m of mats){if(m.userData.ownsMap)m.map.dispose();m.dispose();}
}
function glowTexture(){
  const c=document.createElement('canvas');c.width=c.height=128;
  const ctx=c.getContext('2d'),gradient=ctx.createRadialGradient(64,64,0,64,64,64);
  for(const [x,a] of [[0,1],[.17,.5],[.48,.13],[1,0]])gradient.addColorStop(x,'rgba(255,255,255,'+a+')');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128);return new T.CanvasTexture(c);
}
// Floating energy cores. Each has an independent inner rotor and outer frame.
function device(i,texture){
  const root=new T.Group(),rotor=group(root),shell=group(root);
  const dark=solid(0x253952,.7),pearl=solid(0xdbedff,.54),light=lit(gear[i].color);
  const gem=solid(gear[i].color,.4);gem.emissive.set(gear[i].color);gem.emissiveIntensity=.38;gem.flatShading=true;
  const halo=new T.Sprite(new T.SpriteMaterial({map:texture,color:gear[i].color,blending:T.AdditiveBlending,depthWrite:false,opacity:.75}));
  halo.scale.setScalar(5.2);root.add(halo);
  if(i===0){
    mesh(rotor,new T.OctahedronGeometry(.61),gem).scale.y=1.4;
    ring(shell,light,.93,.024);
    for(let n=0;n<3;n++){
      const arm=group(shell);arm.rotation.z=n*Math.PI*2/3;
      for(const [r,t,m] of [[1.05,.142,pearl],[1.19,.05,dark],[1.26,.018,light]]){
        mesh(arm,new T.TorusGeometry(r,t,6,24,1.44),m);
      }
      const clamp=group(arm);clamp.rotation.z=.72;
      box(clamp,dark,.48,.32,.45,1.09,0,0);
      box(clamp,light,.32,.06,.47,1.09,0,0);
      box(clamp,pearl,.20,.13,.27,1.41,0,0);
    }
    ring(rotor,light,.78,.022).rotation.x=1.2;
  } else if(i===1){
    mesh(rotor,new T.IcosahedronGeometry(.62,1),gem);
    for(let n=0;n<3;n++){
      const orbit=group(shell);orbit.rotation.z=n*2.094;orbit.rotation.x=1.08;
      ring(orbit,dark,1.25,.075);ring(orbit,light,1.16,.024);
      mesh(orbit,new T.IcosahedronGeometry(.2),pearl,1.22);
    }
  } else if(i===2){
    mesh(rotor,new T.DodecahedronGeometry(.65),gem);
    for(let n=0;n<7;n++){
      const blade=group(shell);blade.rotation.z=n*2*Math.PI/7;
      mesh(blade,new T.ConeGeometry(.31,1.1,4),n%2?dark:gem,.92,.3).rotation.z=-.58;
      box(blade,light,.11,.52,.14,.83,.14).rotation.z=-.58;
    }
    ring(rotor,light,.77,.045);
  } else if(i===3){
    for(let n=0;n<6;n++){
      const ray=group(shell);ray.rotation.z=n*Math.PI/3;
      mesh(ray,new T.OctahedronGeometry(.32),gem,0,.81).scale.y=2.18;
      for(const s of [-1,1])box(ray,pearl,.095,.44,.16,s*.19,.78,.12).rotation.z=-s*.72;
    }
    mesh(rotor,new T.IcosahedronGeometry(.49),lit('#efffff'));ring(rotor,light,.69,.02);
  } else if(i===4){
    const bolt=new T.Shape();
    [[.14,1.32],[-.62,-.12],[-.09,-.09],[-.28,-1.27],[.64,.26],[.12,.22]].forEach(([x,y],n)=>n?bolt.lineTo(x,y):bolt.moveTo(x,y));
    mesh(shell,new T.ExtrudeGeometry(bolt,{depth:.22,bevelSize:.035,bevelThickness:.06}),gem);
    for(const s of [-1,1]){
      const coil=group(rotor);coil.rotation.z=s*Math.PI/2;
      for(let j=0;j<6;j++)ring(coil,j%2?light:dark,.31,.067,0,.87,j*.14-.35);
    }
    ring(shell,light,1.27,.02);
  } else if(i===5) {
    mesh(rotor,new T.SphereGeometry(.79,32,20),lit(0x080517));
    ring(shell,light,.84,.06);
    for(let n=0;n<12;n++){
      const arc=group(shell);arc.rotation.z=n*Math.PI/6;
      mesh(arc,new T.TetrahedronGeometry(.31),n%2?dark:gem,1.17).rotation.y=.7;
    }
    ring(rotor,light,1.53,.035).rotation.x=1.25;
  } else {
    box(shell,dark,1.13,.83,1.28,0,-.18,0);
    box(shell,pearl,1.2,.25,1.02,0,.33,.13);
    mesh(rotor,new T.OctahedronGeometry(.46),gem,0,.48,.3).scale.y=.74;
    for(const side of [-1,1]){
      const guard=mesh(shell,new T.BoxGeometry(.24,.36,1.35),dark,side*.65,.12,.21);
      guard.rotation.x=.24;
      box(shell,light,.073,.11,1.07,side*.65,.3,.37);
      mesh(shell,new T.TetrahedronGeometry(.39),gem,side*.59,.35,.9).rotation.z=side*.65;
    }
    ring(rotor,light,.7,.038,0,.37,.32).rotation.x=1.15;
  }
  const pos=new Float32Array(96*3);
  for(let j=0;j<96;j++){
    const a=j*2.4,r=.8+(j%23)/16;
    pos.set([Math.cos(a)*r,Math.sin(a)*r,Math.sin(j*4)*.69],3*j);
  }
  const dust=new T.Points(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(pos,3)),
    new T.PointsMaterial({size:.028,color:gear[i].color}));
  root.add(dust);
  return {root,animate(t,kick){
    dust.rotation.z=-t*.28;rotor.rotation.y=t*(i===4?1.6:1.1);
    shell.rotation.z=i===4?Math.sin(t)*.16:t*[.43,-.54,1,.26,0,-.68,.15][i];
    shell.rotation.y=Math.sin(t*.82)*.41;rotor.rotation.z=Math.sin(t)*.25;
    shell.scale.setScalar(1+kick*.18);halo.material.opacity=.62+.16*Math.sin(t*4)+kick*.3;
  }};
}
function robot(scene,p){
  const g=group(scene),dark=solid(0x142135),armor=solid(p.color),white=solid(0xe9f3f9);
  const profile=globalThis.Champions.get(p.champion);
  const glow=lit(p.color),eyes=lit(profile.color);
  armor.emissive.set(p.color);armor.emissiveIntensity=.28;
  box(g,dark,.46,.71,.36,0,.92,0);
  box(g,armor,.66,.44,.46,0,1.1,0);
  box(g,dark,.54,.34,.49,0,1.1,0);
  box(g,glow,.32,.12,.51,0,1.1,0);
  box(g,white,.58,.44,.5,0,1.59,0);
  box(g,dark,.61,.26,.41,0,1.57,-.09);
  box(g,eyes,.44,.065,.03,0,1.58,-.3);
  const plate=document.createElement('canvas');plate.width=512;plate.height=64;
  const ctx=plate.getContext('2d');
  ctx.font='bold 36px Arial, "Malgun Gothic", sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
  const label=p.name||'ROBOT',width=Math.min(494,ctx.measureText(label).width+26);
  ctx.fillStyle='rgba(5,13,25,.83)';ctx.fillRect((512-width)/2,4,width,56);
  ctx.fillStyle=p.color;ctx.fillRect((512-width)/2,56,width,4);
  ctx.fillStyle='white';ctx.fillText(label,256,32,472);
  const nameTexture=new T.CanvasTexture(plate);nameTexture.colorSpace=T.SRGBColorSpace;
  const nameMaterial=new T.SpriteMaterial({map:nameTexture,transparent:true,depthWrite:false});
  nameMaterial.userData.ownsMap=true;
  const nameplate=new T.Sprite(nameMaterial);nameplate.position.y=2.48;nameplate.scale.set(5,.625,1);g.add(nameplate);
  const legs=[];
  for(const s of [-1,1]){
    const hip=group(g);hip.position.set(s*.18,.69,0);legs.push(hip);
    box(hip,dark,.2,.54,.23,0,-.27,0);
    box(hip,armor,.23,.29,.29,0,-.47,0);
    box(hip,white,.25,.15,.37,0,-.61,-.04);
    box(g,armor,.24,.3,.42,s*.44,1.2,0);
    box(g,dark,.18,.41,.24,s*.44,.89,-.04);
    if(profile.id==='bastion'){
      box(g,white,.29,.25,.45,s*.49,1.32,0);
      box(g,eyes,.25,.045,.09,s*.49,1.31,-.235);
    }else if(profile.id==='glacier'){
      const shard=mesh(g,new T.OctahedronGeometry(.17),eyes,s*.42,1.36,.06);
      shard.scale.y=1.5;shard.rotation.z=s*.35;
    }else if(profile.id==='spark'){
      ring(g,eyes,.16,.027,s*.46,1.21,-.23);
      box(g,white,.19,.14,.22,s*.42,.92,.04);
    }else{
      box(g,eyes,.14,.095,.32,s*.41,1.29,-.11).rotation.z=-s*.39;
    }
  }
  const orb=mesh(g,new T.OctahedronGeometry(.17),lit(gear[p.gear].color),.44,.78,-.32);
  const shield=mesh(g,new T.SphereGeometry(1.05,12,8),new T.MeshBasicMaterial({color:p.color,transparent:true,opacity:.18,wireframe:true}),0,.92,0);
  const health=group(g);health.position.y=2.14;
  box(health,lit(0x132236),.92,.095,.022);
  const healthFill=box(health,lit(p.color),.86,.051,.025,0,0,.014);
  const base=ring(g,glow,.58,.023,0,.03,0);base.rotation.x=Math.PI/2;
  g.position.set(p.x,p.y,p.z);
  return {g,legs,orb,shield,armor,glow,health,healthFill,life:p.life};
}
function arena(scene,layout){
  // Batch the station, runway lights and skyline by material.
  const batches=new Map();
  function block(color,w,h,d,x,y,z){
    if(!batches.has(color))batches.set(color,[]);
    batches.get(color).push(new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z));
  }
  const [frost,amber,navy,wall]=[
    ['#72eaff','#ffad5e',0x1d314c,0x7193ac],
    ['#ffcb62','#ff8f54',0x343347,0x8b664f],
    ['#53ffbe','#9281ff',0x223a44,0x548579]
  ][layout.theme];
  for(const [south,north,west,east] of layout.bands){
    block(0x3a536d,east-west,.2,north-south,(east+west)/2,-.1,(north+south)/2);
    for(let x=Math.ceil(west/2)*2;x<east;x+=2)block(0x334b60,.022,.01,north-south,x,.006,(north+south)/2);
    for(let z=south;z<north;z+=2)block(0x334b60,east-west,.01,.022,(east+west)/2,.006,z);
  }
  if(layout.id==='fault'){
    for(const sign of [-1,1]){
      const tint=sign<0?'#47caff':'#ff9a69';
      for(let i=0;i<4;i++)block(tint,18,.025,.1,0,.016,sign*(23+i*2));
      const gate=mesh(scene,new T.BoxGeometry(20,7,.12),new T.MeshBasicMaterial({
        color:tint,transparent:true,opacity:.29,depthWrite:false}),0,3.5,sign*22);
      gate.name='prep-gate';
      for(let i=0;i<14;i++)box(gate,lit(tint),20,.024,.15,0,i*.5-3.45,0);
    }
  }
  for(const b of layout.blocks){
    const {w,h,d,x,y,z,kind}=b,tint=z<0?amber:frost;
    const material=kind==='deck'||kind==='stair'?navy:wall;
    block(material,w,h,d,x,y+h/2,z);
    if(kind==='deck' || kind==='stair'){
      for(const side of [-1,1]){
        block(tint,.042,.035,d,x+side*(w/2-.06),y+h+.008,z);
        block(tint,w,.035,.042,x,y+h+.008,z+side*(d/2-.06));
      }
      if(kind==='deck')block(tint,w*.6,.04,.1,x,y-.025,z);
      continue;
    }
    block(navy,w+.014,.16,d+.014,x,y+h-.08,z);
    block(navy,w+.014,.23,d+.014,x,y+.12,z);
    block(tint,w+.022,.055,d+.022,x,y+h-.21,z);
    for(const side of [-1,1]){
      block(navy,w*.64,h*.48,.045,x,y+h*.5,z+side*d/2);
      block(tint,w*.42,.05,.062,x,y+h*.54,z+side*d/2);
      block(navy,.045,h*.48,d*.68,x+side*w/2,y+h*.5,z);
      block(tint,.062,.048,d*.52,x+side*w/2,y+h*.54,z);
    }
  }
  for(const p of layout.pads){
    const base=mesh(scene,new T.CylinderGeometry(p.r,p.r,.042,32),solid(navy),p.x,p.y+.024,p.z);
    const mint=lit('#5fffe0');
    ring(base,mint,p.r-.08,.047,0,.032).rotation.x=Math.PI/2;
    ring(base,mint,p.r-.24,.014,0,.032).rotation.x=Math.PI/2;
    for(const side of [-1,1])for(const z of [-.35,.25]){
      box(base,mint,.74,.035,.15,side*.29,.046,z).rotation.y=-side*.55;
    }
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6;
      block('#5fffe0',.035,.15,.035,p.x+Math.cos(a)*1.3,p.y+.19+(i%3)*.1,p.z+Math.sin(a)*1.3);
    }
  }
  for(let n=0;n<100;n++){
    const a=n*2.4,r=52+(n%23),x=Math.cos(a)*r,z=Math.sin(a)*r,h=5+(n*37%19);
    block(navy,5,h,5,x,h/2-1,z);
    block(n%5?frost:amber,5.03,.17,5.03,x,h-2,z);
    block(navy,2,h*.18,2,x,h-1,z);
    for(let j=0;j<3;j++)block(0x537994,5.05,.36,5.05,x,h-4-j*1.4,z);
  }
  for(const [color,items] of batches){
    const b=new T.InstancedMesh(new T.BoxGeometry(),typeof color==='string'?lit(color):solid(color),items.length);
    items.forEach((m,i)=>b.setMatrixAt(i,m));scene.add(b);
  }
}

export function visuals(view){
  const renderer=new T.WebGLRenderer({antialias:true,alpha:false});
  renderer.autoClear=false;
  view.appendChild(renderer.domElement);
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(73,1,.045,240);
  const front=new T.Scene(),lens=new T.PerspectiveCamera(46,1,.03,30);
  const sun=new T.DirectionalLight(0xffe0c3,2.4),skyLight=new T.HemisphereLight(0xc6e6ff,0x7184aa,1.6);
  scene.add(sun,skyLight);
  const key=new T.DirectionalLight(0xe3f7ff,3.3);key.position.set(3,6,4);
  const rim=new T.DirectionalLight(0x599bff,5);rim.position.set(-4,0,-3);
  front.add(key,rim,new T.HemisphereLight(0xffffff,0x60779f,1.9));
  scene.fog=new T.Fog(0x5984ae,32,96);
  const sky=mesh(scene,new T.SphereGeometry(160,48,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{day:{value:0}},
    vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`
    varying vec3 v; uniform float day;
    void main(){
      vec3 p=normalize(v);
      float h=pow(max(p.y,0.),.45);
      vec3 night=mix(vec3(.26,.17,.52),vec3(.007,.022,.08),min(1.,h*1.45));
      vec3 sky=mix(night,mix(vec3(.94,.68,.51),vec3(.07,.42,.86),h),day);
      float d=distance(p,normalize(vec3(.88,.42,-1.)));
      sky+=vec3(.36,.53,.68)*exp(-4.*d);
      sky=mix(sky,vec3(1.,.89,.78),1.-smoothstep(.049,.051,d));
      vec3 cell=floor(p*390.);
      float star=fract(sin(dot(cell,vec3(47.,153.,73.)))*4034.);
      sky+=step(.998,star)*(1.-day)*.6*smoothstep(.01,.35,p.y);
      gl_FragColor=vec4(sky,1.);
    }`
  }));
  let layout=group(scene);
  let mapId=W.maps[0].id;
  arena(layout,W.maps[0]);
  function barriers(visible){
    for(const child of layout.children)if(child.name==='prep-gate')child.visible=visible;
  }
  function setMap(map){
    if(map.id===mapId)return;
    dispose(layout);layout=group(scene);mapId=map.id;arena(layout,map);
  }
  const glow=glowTexture(),models=gear.map((_,i)=>device(i,glow));
  for(const m of models)front.add(m.root);
  const robots=new Map(),effects=[],flights=new Map(),orbs=new Map();
  function flight(e,local){
    const g=gear[e.gear],obj=new T.Group(),spin=group(obj),light=lit(g.color);
    const from=new T.Vector3(...e.from),dir=new T.Vector3(...e.dir);
    obj.position.copy(from);obj.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),dir);
    if(e.gear===0){
      mesh(spin,new T.OctahedronGeometry(.19),light).scale.z=3.2;
      ring(spin,light,.21,.025,0,0,-.4);
    }else if(e.gear===1){
      mesh(spin,new T.IcosahedronGeometry(.32,1),lit(0x31134a));
      ring(spin,light,.46,.053).rotation.y=.85;
      ring(spin,light,.46,.026).rotation.x=1.04;
    }else if(e.gear===2){
      const core=mesh(spin,new T.IcosahedronGeometry(.29),light);
      core.scale.set(.78,.78,2.4);
      for(let j=0;j<6;j++)mesh(spin,new T.TetrahedronGeometry(.14),light,
        .24*Math.sin(j),.24*Math.cos(j),-j*.1);
    }else if(e.gear===3){
      mesh(spin,new T.OctahedronGeometry(.25),light).scale.z=2.6;
      for(let j=0;j<6;j++){
        const branch=group(spin);branch.rotation.z=j*Math.PI/3;
        mesh(branch,new T.OctahedronGeometry(.11),light,0,.3,-.14).scale.y=2.4;
      }
    }else if(e.gear===4){
      const path=[new T.Vector3(0,0,.31),new T.Vector3(-.14,.1,.04),new T.Vector3(.19,0,-.28),
        new T.Vector3(-.12,-.12,-.58),new T.Vector3(0,.08,-.85)];
      const wire=new T.Line(new T.BufferGeometry().setFromPoints(path),new T.LineBasicMaterial({color:g.color}));
      spin.add(wire);
      mesh(spin,new T.OctahedronGeometry(.11),light).scale.z=3;
    }else{
      mesh(spin,new T.SphereGeometry(.2,12,8),lit(0x10071b));
      ring(spin,light,.37,.039);ring(spin,light,.30,.023,0,0,-.42);
    }
    const halo=new T.Sprite(new T.SpriteMaterial({map:glow,color:g.color,depthWrite:false,blending:T.AdditiveBlending,opacity:.85}));
    halo.scale.setScalar(e.gear===1?2.4:1.35);obj.add(halo);
    const trail=mesh(obj,new T.BoxGeometry(.062,.062,1),new T.MeshBasicMaterial({
      color:g.color,transparent:true,opacity:.59,depthWrite:false,blending:T.AdditiveBlending
    }));
    trail.scale.z=.01;
    scene.add(obj);
    if(local)kick=1;
    flights.set(e.id,{obj,spin,trail,from,dir,speed:g.speed,max:e.distance,age:0,gear:e.gear});
  }
  const additive={transparent:true,depthWrite:false,blending:T.AdditiveBlending};
  function addEffect(e){
    if(effects.length>=24)dispose(effects.shift().g);
    effects.push({...e,age:0});
  }
  function ultimate(e){
    const g=group(scene),origin=new T.Vector3(...e.from),end=new T.Vector3(...e.to);
    g.position.copy(end);
    const fx=(color,opacity=1)=>new T.MeshBasicMaterial({color,opacity,side:T.DoubleSide,...additive});
    const tint=fx(e.color),white=fx('#fff9ea'),radius=e.radius;
    const floor=ring(g,tint,1,.009,0,-.92);floor.rotation.x=-Math.PI/2;
    const halo=ring(g,white,1,.006,0,-.88);halo.rotation.x=-Math.PI/2;
    const dust=new Float32Array(180*3);
    for(let i=0;i<180;i++){
      const angle=i*2.4,r=.24+Math.random()*.76;
      dust.set([r*Math.cos(angle),Math.random()*3,r*Math.sin(angle)],3*i);
    }
    const motes=new T.Points(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(dust,3)),
      new T.PointsMaterial({size:.19,map:glow,color:e.color,...additive}));
    g.add(motes);
    let update;
    if(e.champion==='vector'){
      const tunnel=group(g),delta=origin.sub(end),d=delta.length();
      if(d>.001)tunnel.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),delta.normalize());
      const gates=[];
      for(let i=0;i<6;i++){
        const gate=group(tunnel);gates.push(gate);
        for(let j=0;j<3;j++){
          const arc=mesh(gate,new T.RingGeometry(1.28,1.33,22,1,j*2.094,1.48),j===1?white:tint);
          arc.rotation.z=i*.29;
        }
      }
      // Past the exit the broken rings keep moving into view of the caster.
      for(let i=0;i<20;i++){
        const a=i*2.4,r=1.4+i%3*.23;
        box(tunnel,i%4?tint:white,.025,.027,d+4,r*Math.cos(a),r*Math.sin(a),d*.5-1.7);
      }
      update=(u,k)=>gates.forEach((gate,i)=>{
        gate.position.z=(d+3)*(i/5)-k*4.2;
        gate.rotation.z=k*1.6;
        gate.scale.setScalar(.74+k*.65);
      });
    }else if(e.champion==='bastion'){
      const crown=group(g),shell=fx('#ffad3c');
      const dome=mesh(crown,new T.IcosahedronGeometry(1,2),fx(e.color));
      dome.material.wireframe=true;
      for(let i=0;i<12;i++){
        const plate=group(crown);plate.rotation.y=i*Math.PI/6;
        box(plate,shell,.45,.63,.014,0,.12,.97);
        box(plate,tint,.45,.014,.022,0,.44,.97);
        box(plate,white,.012,.54,.022,-.22,.08,.97);
        for(const s of [-1,1])box(plate,tint,.145,.019,.02,s*.058,.16,.99).rotation.z=s*.52;
      }
      update=(u,k)=>{
        crown.scale.set(1+k*6.9,.2+k*4.9,1+k*6.9);crown.rotation.y=u*.32;
        dome.material.opacity=.22*(1-u);shell.opacity=.13*(1-u);
      };
    }else if(e.champion==='glacier'){
      const ice=new T.MeshStandardMaterial({color:'#8cceff',emissive:'#4065a2',transparent:true,flatShading:true,
        depthWrite:false,metalness:.35,roughness:.14});
      const shards=new T.InstancedMesh(new T.OctahedronGeometry(1),ice,48);
      shards.frustumCulled=false;g.add(shards);
      const anchor=new T.Object3D();
      for(let i=0;i<6;i++){
        const branch=group(g);branch.rotation.y=i*Math.PI/3;
        box(branch,white,.055,.03,8,0,-.93,4);
        for(const s of [-1,1])box(branch,tint,.05,.045,3,s,-.93,5.8).rotation.y=s*.72;
      }
      update=(u,k)=>{
        for(let i=0;i<48;i++){
          const angle=i*2.4,r=2+(i*17%48)/7;
          const rise=Math.max(0,Math.min(1,u*6-r*.24));
          anchor.position.set(r*Math.cos(angle),-.97+rise*.6,r*Math.sin(angle));
          anchor.scale.set(.19+rise*.14,.001+rise*(.6+i%7*.39),.26);
          anchor.rotation.set(0,-angle,-.2-(i%5)*.09);
          anchor.updateMatrix();shards.setMatrixAt(i,anchor.matrix);
        }
        shards.instanceMatrix.needsUpdate=true;ice.opacity=.77*(1-u**2);
      };
    }else{
      const bolts=group(g);
      for(let i=0;i<9;i++){
        const angle=i*Math.PI/4,r=i===8?0:4+i%4,points=[];
        for(let j=0;j<=12;j++){
          const u=j/12;
          points.push(new T.Vector3(r*Math.cos(angle)*u+Math.sin(31*j+i)*.53,
            11*(1-u)-.8,r*Math.sin(angle)*u+Math.cos(17*j+i)*.47));
        }
        const curve=new T.CatmullRomCurve3(points);
        mesh(bolts,new T.TubeGeometry(curve,24,.052,4),white);
        mesh(bolts,new T.TubeGeometry(curve,24,.133,5),tint);
        const glowHit=new T.Sprite(new T.SpriteMaterial({map:glow,color:e.color,...additive}));
        glowHit.position.copy(points[12]);glowHit.scale.setScalar(3);bolts.add(glowHit);
      }
      update=(u,k)=>{
        bolts.rotation.y=Math.floor(u*6)*.22;
        bolts.scale.set(k,1,k);
        tint.opacity*=.34;white.opacity*=.8+.2*Math.cos(u*20);
        for(const child of bolts.children)if(child.isSprite)child.material.opacity=1-u;
      };
    }
    // Trace ultimate impacts at the positions validated by the simulation.
    const contacts=[];
    for(const point of (e.contacts||[])){
      const at=new T.Vector3(...point).sub(end);
      const seal=group(g);seal.position.copy(at);contacts.push(seal);
      if(e.champion==='spark'){
        const path=Array.from({length:10},(_,i)=>new T.Vector3(
          i===9?0:Math.sin(i*7)*.6,7-i*7/9,i===9?0:Math.cos(i*11)*.52));
        mesh(seal,new T.TubeGeometry(new T.CatmullRomCurve3(path),18,.11,5),white);
      }else if(e.champion==='glacier'){
        for(let i=0;i<5;i++){
          const a=i*Math.PI*.4;
          mesh(seal,new T.OctahedronGeometry(.38),tint,.55*Math.sin(a),0,.55*Math.cos(a)).scale.y=3.5;
        }
      }else if(e.champion==='vector'){
        for(const sign of [-1,1])box(seal,white,.08,3,.09).rotation.z=sign*.72;
      }else{
        for(let i=0;i<4;i++)ring(seal,tint,1.05,.035,0,i*.42-.7).rotation.x=Math.PI/2;
      }
    }
    addEffect({g,duration:e.champion==='vector'?1.03:1.55,animate(u){
      const k=1-(1-Math.min(1,u*1.65))**3;
      tint.opacity=.86*(1-u*u);white.opacity=.78*(1-u);
      floor.scale.setScalar(.4+k*radius);halo.scale.setScalar(.3+radius*k*.88);
      motes.scale.setScalar(1);
      motes.scale.x=motes.scale.z=.35+radius*k;
      motes.position.y=-1+u*2.2;motes.rotation.y=u*1.7;motes.material.opacity=1-u*u;
      for(const seal of contacts)seal.scale.setScalar(.7+.45*Math.sin(Math.PI*u));
      update(u,k);
    }});
  }
  function skill(e){
    if(e.ultimate)return ultimate(e);
    if(e.slot===4){
      const mine=effects.find(f=>f.mine===e.owner);
      if(mine){dispose(mine.g);effects.splice(effects.indexOf(mine),1);}
    }
    const art=skillArt(e);
    if(e.champion==='glacier'&&e.slot===1)art.mine=e.owner;
    scene.add(art.g);addEffect(art);
  }
  function throwOrb(e){
    const root=group(scene),obj=group(root);
    obj.position.set(...e.from);
    mesh(obj,new T.IcosahedronGeometry(.23),lit('#b8ffe1'));
    ring(obj,lit('#59ffd7'),.37,.048).rotation.x=1.12;
    const halo=new T.Sprite(new T.SpriteMaterial({map:glow,color:'#53ffd0',...additive,opacity:.85}));
    halo.scale.setScalar(1.8);obj.add(halo);
    const count=36,colors=new Float32Array(count*3);
    for(let i=0;i<count;i++){
      const u=i/(count-1);
      colors.set([.1+.72*u,.18+.82*u,.28+.65*u],3*i);
    }
    function trailGeometry(){
      const samples=new Float32Array(count*3);
      for(let i=0;i<count;i++)samples.set(e.from,3*i);
      return new T.BufferGeometry().setAttribute('color',new T.BufferAttribute(colors,3))
        .setAttribute('position',new T.BufferAttribute(samples,3).setUsage(T.DynamicDrawUsage));
    }
    const dots=new T.Points(trailGeometry(),new T.PointsMaterial({
      ...additive,color:'#a5ffed',size:.31,map:glow,vertexColors:true,opacity:.92
    }));
    const line=new T.Line(trailGeometry(),new T.LineBasicMaterial({...additive,vertexColors:true,opacity:.85}));
    // These dynamic buffers cover an arc moving across the arena each frame.
    line.frustumCulled=dots.frustumCulled=false;
    root.add(line,dots);
    orbs.set(e.id,{root,obj,line,dots,count,arc:e,age:0,finished:false});
  }
  function updateOrb(orb,dt){
    orb.age+=dt;
    const head=Math.min(orb.age,orb.arc.time),tail=Math.max(0,head-.72);
    orb.obj.position.set(...orbPosition(orb.arc,head));
    orb.obj.rotation.x+=dt*11;orb.obj.rotation.z+=dt*8;
    for(let i=0;i<orb.count;i++){
      const sample=orbPosition(orb.arc,tail+(head-tail)*i/(orb.count-1));
      orb.line.geometry.attributes.position.setXYZ(i,...sample);
      orb.dots.geometry.attributes.position.setXYZ(i,...sample);
    }
    orb.line.geometry.attributes.position.needsUpdate=true;
    orb.dots.geometry.attributes.position.needsUpdate=true;
    if(orb.finished){
      const fade=Math.max(0,1-(orb.age-orb.arc.time)/.28);
      orb.line.material.opacity=.85*fade;orb.dots.material.opacity=.92*fade;
    }
    return orb.age<orb.arc.time+(orb.finished ? .28:.75);
  }
  function fluxBurst(e){
    const orb=orbs.get(e.id);
    if(orb){orb.obj.visible=false;orb.age=orb.arc.time;orb.finished=true;}
    const g=group(scene);g.position.set(...e.to);
    const flash=new T.Sprite(new T.SpriteMaterial({map:glow,color:'#b4ffeb',...additive}));
    g.add(flash);
    const shock=ring(g,new T.MeshBasicMaterial({color:'#62f9d2',...additive}),1,.026);
    shock.rotation.x=-Math.PI/2;shock.position.y=.038;
    const inner=ring(g,new T.MeshBasicMaterial({color:'#fff1a5',...additive}),1,.015);
    inner.rotation.set(1.12,.33,0);
    const sphere=mesh(g,new T.IcosahedronGeometry(1,1),
      new T.MeshBasicMaterial({color:'#63ffe0',wireframe:true,...additive}));
    const rayCount=46;
    const rays=Array.from({length:rayCount},()=>new T.Vector3().randomDirection().multiplyScalar(.28+Math.random()*.75));
    const streaks=new T.LineSegments(
      new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(new Float32Array(rayCount*6),3).setUsage(T.DynamicDrawUsage)),
      new T.LineBasicMaterial({color:'#afffe9',...additive})
    );
    streaks.frustumCulled=false;g.add(streaks);
    addEffect({g,duration:.72,animate(u){
      const wave=1-(1-u)**3,fade=(1-u)**2;
      flash.scale.setScalar(.9+wave*4.3);flash.material.opacity=1.4*fade;
      shock.scale.setScalar(.12+wave*e.radius);shock.material.opacity=.89*fade;
      inner.scale.setScalar(.08+wave*3.5);inner.material.opacity=.9*fade;inner.rotation.z=u*1.6;
      sphere.scale.setScalar(.28+wave*2.8);sphere.material.opacity=.25*fade;
      const positions=streaks.geometry.attributes.position;
      rays.forEach((dir,i)=>{
        positions.setXYZ(2*i,dir.x*wave*6,Math.max(-e.to[1]+.025,dir.y*wave*5),dir.z*wave*6);
        positions.setXYZ(2*i+1,dir.x*(wave*6+.42),Math.max(-e.to[1]+.025,dir.y*(wave*5+.42)),dir.z*(wave*6+.42));
      });
      positions.needsUpdate=true;streaks.material.opacity=fade;
    }});
  }
  function swing(e,local){
    if(local){
      kick=1;
      handSwing=1;
    }
    const g=group(scene);g.position.set(...e.from);
    const mat=new T.MeshBasicMaterial({color:gear[e.gear].color,...additive,side:T.DoubleSide});
    const wave=mesh(g,new T.RingGeometry(.89,1,48),mat);
    wave.rotation.x=-Math.PI/2;
    addEffect({g,duration:.22,animate(u){
      wave.scale.setScalar(.35+u*2.25);
      wave.position.y=-.45+u*.18;
      mat.opacity=.8*(1-u);
    }});
  }
  function area(e){
    if(e.type==='burst')return fluxBurst(e);
    const color={zone:'#bb84ff',repair:'#6bffc5'}[e.type];
    const obj=group(scene);obj.position.set(...e.to);
    const mat=new T.MeshBasicMaterial({color,transparent:true,opacity:.32,depthWrite:false,
      blending:T.AdditiveBlending});
    const size=e.radius||1.1;
    const band=ring(obj,mat,size,.035);band.rotation.x=Math.PI/2;
    ring(obj,mat,size,.019).rotation.y=Math.PI/3;
    const core=mesh(obj,new T.IcosahedronGeometry(.24,1),new T.MeshBasicMaterial({color}));
    if(effects.length>=24)dispose(effects.shift().g);
    effects.push({g:obj,mat,core,age:0,zone:e.type==='zone'});
  }
  function endFlight(e){
    const old=flights.get(e.id);
    if(old){dispose(old.obj);flights.delete(e.id);}
    effect({...e,from:e.to},false,true);
  }
  let kick=0,bob=0,fov=73,handSwing=0;
  function resize(){
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
    renderer.setSize(innerWidth,innerHeight,false);
    for(const c of [camera,lens]){c.aspect=innerWidth/innerHeight;c.updateProjectionMatrix();}
  }
  resize();addEventListener('resize',resize);
  function effect(e,local,impact=false){
    const color=gear[e.gear].color,g=group(scene);
    const a=new T.Vector3(...e.from),b=new T.Vector3(...e.to);
    if(local){
      kick=1;
      a.copy(camera.position).add(new T.Vector3(.29,-.22,-.55).applyQuaternion(camera.quaternion));
    }
    const points=[a];
    if(e.gear===4&&!impact)for(let n=1;n<16;n++)points.push(a.clone().lerp(b,n/16).add(new T.Vector3().randomDirection().multiplyScalar(.14)));
    points.push(b);
    const mat=new T.MeshBasicMaterial({color,transparent:true,blending:T.AdditiveBlending,depthWrite:false});
    const length=a.distanceTo(b);
    if(length>.02)mesh(g,new T.TubeGeometry(new T.CatmullRomCurve3(points),e.gear===4?32:2,[.027,.061,.085,.046,.031,.074][e.gear],5,false),mat);
    const burst=group(g);burst.position.copy(b);
    const hoop=ring(burst,mat,.34,.022);hoop.lookAt(a);
    const dots=new Float32Array(28*3);
    for(let j=0;j<28;j++){
      const v=new T.Vector3().randomDirection().multiplyScalar(Math.random()*.63);
      if(e.gear===1)v.y*=.18;
      if(e.gear===2)v.y+=.44;
      if(e.gear===3)v.x=Math.round(v.x*4)/4;
      if(e.gear===4)v.y*=2;
      if(e.gear===5)v.z*=.12;
      v.toArray(dots,j*3);
    }
    burst.add(new T.Points(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(dots,3)),
      new T.PointsMaterial({color,transparent:true,size:e.gear===3?.13:.076})));
    if(effects.length>=24)dispose(effects.shift().g);
    effects.push({g,burst,mat,age:0,reverse:e.gear===5||e.gear===1,size:e.gear===1?3.4:1});
  }
  function clear(){
    for(const r of robots.values())dispose(r.g);
    robots.clear();for(const f of flights.values())dispose(f.obj);flights.clear();
    for(const f of orbs.values())dispose(f.root);orbs.clear();
    for(const e of effects)dispose(e.g);effects.length=0;kick=handSwing=0;
  }
  function draw(t,dt,selected,me,others,progress,moving,running){
    const day=me ? .5+.5*Math.cos(progress*4*Math.PI):.03;
    sky.material.uniforms.day.value=day;
    scene.fog.color.setRGB(.088+day*.48,.095+day*.48,.27+day*.36);
    skyLight.intensity=1.23+day*1.05;sun.intensity=.68+day*2.1;
    sun.position.set(15,5+day*25,10);
    if(me){
      bob+=dt*(moving?(running?14:9):2);
      camera.position.set(me.x,me.y+W.eye+(moving?Math.sin(bob)*.024:0),me.z);
      camera.rotation.set(me.pitch,me.yaw,0,'YXZ');
      for(const p of others){
        if(!robots.has(p.id))robots.set(p.id,robot(scene,p));
        const r=robots.get(p.id),g=r.g;
        g.visible=!p.back;r.shield.visible=p.shield>0||p.guarded;
        r.orb.material.color.set(gear[p.gear].color);r.orb.rotation.y=t*3;
        const a=r.life!==p.life?1:1-Math.exp(-dt*18),d=Math.hypot(g.position.x-p.x,g.position.z-p.z);
        r.life=p.life;r.armor.color.set(p.color);r.armor.emissive.set(p.color);
        r.shield.material.color.set(p.color);r.glow.color.set(p.color);g.position.y+=(p.y-g.position.y)*a;g.position.x+=(p.x-g.position.x)*a;g.position.z+=(p.z-g.position.z)*a;
        g.rotation.y+=Math.atan2(Math.sin(p.yaw-g.rotation.y),Math.cos(p.yaw-g.rotation.y))*a;
        r.health.visible=p.hp>0 && p.hp<100;
        if(r.health.visible){
          r.health.rotation.y=Math.atan2(me.x-g.position.x,me.z-g.position.z)-g.rotation.y;
          r.healthFill.scale.x=p.hp/100;r.healthFill.position.x=-.43*(1-p.hp/100);
          r.healthFill.material.color.set(p.color);
        }
        r.legs[0].rotation.x=d>.02?Math.sin(t*(p.run?14:9))*.39:0;
        r.legs[1].rotation.x=-r.legs[0].rotation.x;
      }
      for(const [id,r] of robots)if(!others.some(p=>p.id===id)){dispose(r.g);robots.delete(id);}
    }else{
      camera.position.set(0,17,28);camera.rotation.set(.04,-.09+Math.sin(t*.08)*.1,0,'YXZ');
    }
    const goal=me?(me.zoom?45:running?80:73):53;
    fov+= (goal-fov)*(1-Math.exp(-dt*10));camera.fov=fov;camera.updateProjectionMatrix();
    sky.position.copy(camera.position);
    for(const [id,f] of flights){
      f.age+=dt;
      const distance=f.age*f.speed;
      if(distance>f.max){
        dispose(f.obj);flights.delete(id);continue;
      }
      const length=Math.min(distance,f.speed*.035,4.5);
      f.trail.scale.z=Math.max(.01,length);f.trail.position.z=-length/2;
      f.obj.position.copy(f.from).addScaledVector(f.dir,distance);
      f.spin.rotation.z+=dt*[7,5,19,11,34,15][f.gear];
    }
    for(const [id,orb] of orbs){
      if(!updateOrb(orb,dt)){dispose(orb.root);orbs.delete(id);}
    }
    for(let j=effects.length-1;j>=0;j--){
      const e=effects[j];
      const u=(e.age+=dt)/(e.duration??(e.core ? .58:.38));
      if(u>=1){dispose(e.g);effects.splice(j,1);continue;}
      if(e.animate){e.animate(u);continue;}
      if(e.core){
        e.mat.opacity=(1-u)*.65;
        e.g.scale.setScalar(e.zone?1-.77*u:.1+.9*Math.min(1,u*2));
        e.g.rotation.y+=dt*4;
      }else{
        e.mat.opacity=Math.max(0,1-u*2.2);
        e.burst.scale.setScalar((.15+2*(e.reverse?1-u:u))*e.size);
        e.burst.children[1].material.opacity=1-u;
      }
    }
    kick*=Math.exp(-dt*10);handSwing=Math.max(0,handSwing-dt*4.8);
    models.forEach((m,i)=>m.root.visible=i===selected && (me?!me.back&&!me.zoom:innerWidth>670));
    const m=models[selected],aspect=lens.aspect;
    m.root.position.set(me? .86*aspect:.56*aspect,me?-.66+Math.sin(bob)*.032:.425+Math.sin(t*1.55)*.052,-3);
    m.root.scale.setScalar(me ? .258+kick*.045:Math.min(.423,aspect*.275,innerHeight/1550));
    m.root.rotation.set(.18,me?-.46:-.32,me?-.25:.1);
    if(me){
      m.root.position.z+=me.recoilUp*2.8;
      m.root.rotation.x+=me.recoilUp*3.3;
      m.root.rotation.z-=me.recoilSide*3;
    }
    if(me&&gear[selected].melee&&handSwing>0){
      const thrust=Math.sin(Math.PI*handSwing);
      m.root.position.x-=thrust*.65;m.root.position.z-=thrust*.66;
      m.root.rotation.y+=thrust*.75;m.root.rotation.z-=thrust*.78;
    }
    m.animate(t,kick);
    renderer.clear();renderer.render(scene,camera);renderer.clearDepth();renderer.render(front,lens);
  }
  return {draw,effect,flight,endFlight,throwOrb,area,swing,skill,setMap,barriers,clear,canvas:renderer.domElement};
}
