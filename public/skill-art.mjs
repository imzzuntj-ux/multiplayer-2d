import * as T from '/vendor/three.module.js';

// Each cast owns its geometry. The arena disposes it at the end of the animation.
export function skillArt(event){
  const g=new T.Group(), ink=new T.MeshBasicMaterial({color:event.color,transparent:true,
    depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide});
  const pale=ink.clone();pale.color.set('#fff9ed');
  const start=new T.Vector3(...event.from),end=new T.Vector3(...event.to);
  g.position.copy(start);
  const direction=end.clone().sub(start);
  const objects=[];
  function piece(shape,x,y,z,material=ink){
    const obj=new T.Mesh(shape,material);obj.position.set(x,y,z);g.add(obj);objects.push(obj);return obj;
  }
  function rod(a,b,width,material=ink){
    const d=b.clone().sub(a);
    const obj=piece(new T.CylinderGeometry(width,width,d.length(),5),0,0,0,material);
    obj.position.copy(a).lerp(b,.5);obj.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());
    return obj;
  }
  const vec=(x,y,z)=>new T.Vector3(x,y,z);
  const hoop=(r,w,x,y,z)=>piece(new T.TorusGeometry(r,w,5,28),x,y,z);
  const shard=(x,y,z)=>piece(new T.OctahedronGeometry(.22),x,y,z);
  const front=vec(-Math.sin(event.yaw||0),0,-Math.cos(event.yaw||0));
  let duration=.76,animate=()=>{};
  const slot=event.slot;
  if(event.champion==='vector'){
    if(slot===0){
      for(let i=0;i<6;i++){
        const pos=direction.clone().multiplyScalar(i/6);
        const arrow=piece(new T.ConeGeometry(.7,.55,3,1,true),pos.x,pos.y,pos.z);
        arrow.quaternion.setFromUnitVectors(vec(0,1,0),front);
        arrow.material.wireframe=true;
      }
      animate=u=>objects.forEach((o,i)=>o.scale.setScalar(.5+.6*Math.sin(Math.PI*Math.min(1,u+i*.08))));
    }else if(slot===1){
      g.position.copy(end);for(let i=0;i<5;i++){
        const pos=front.clone().multiplyScalar(1+i*.55);hoop(.6+i*.2,.045,pos.x,0,pos.z).lookAt(end.clone().addScaledVector(front,15));
      }
      animate=u=>{g.scale.setScalar(1.4-u);g.rotation.y=u*.35;};
    }else{
      const normal=vec(direction.z,0,-direction.x).normalize().multiplyScalar(.45);
      rod(normal,direction,.045);rod(normal.clone().negate(),direction,.045,pale);
      shard(direction.x,direction.y,direction.z).scale.y=2.8;
      animate=u=>{g.position.copy(start).lerp(end,u*.4);g.scale.setScalar(1-u*.4);};
    }
  }else if(event.champion==='bastion'){
    if(slot===0){
      for(let i=0;i<8;i++){const a=i*Math.PI/4;
        const o=piece(new T.BoxGeometry(.7,1.25,.16),1.4*Math.sin(a),0,1.4*Math.cos(a));o.rotation.y=a;}
      animate=u=>{g.scale.setScalar(1.4-.45*u);objects.forEach(o=>o.position.y=-.9+Math.sin(Math.min(1,u*4)*1.57));};
    }else if(slot===1){
      for(let i=0;i<12;i++){const a=i*Math.PI/6;
        const o=piece(new T.BoxGeometry(.85,.27,.75),Math.sin(a),-.68,Math.cos(a));o.rotation.y=a;}
      animate=u=>{objects.forEach((o,i)=>{const r=1+4*(1-(1-u)**3);o.position.x=r*Math.sin(i*Math.PI/6);o.position.z=r*Math.cos(i*Math.PI/6);});};
    }else{
      for(let i=0;i<3;i++){
        const a=i*2.094;const tip=vec(Math.sin(a)*1.4,.7,Math.cos(a)*1.4);
        rod(tip,tip.clone().multiplyScalar(.53),.09);rod(tip.clone().multiplyScalar(.53),vec(0,-.3,0),.025,pale);
      }
      animate=u=>{g.rotation.y=u*3;g.position.y=start.y-.65+u;};
    }
  }else if(event.champion==='glacier'){
    if(slot===0){
      for(let i=0;i<9;i++){const p=direction.clone().multiplyScalar(i/9);const o=shard(p.x,p.y,p.z);
        o.quaternion.setFromUnitVectors(vec(0,1,0),direction.clone().normalize());o.scale.y=2;}
      animate=u=>g.position.copy(start).addScaledVector(direction,u*.1);
    }else if(slot===1||slot===4){
      const burst=slot===4;duration=burst?.65:5;g.position.y-=.9;
      for(let i=0;i<12;i++){const a=i*Math.PI/6;const o=shard(Math.sin(a),0,Math.cos(a));
        o.rotation.z=.55*Math.sin(a);o.rotation.x=-.55*Math.cos(a);}
      animate=u=>objects.forEach((o,i)=>{const a=i*Math.PI/6,r=burst?.5+4.5*u:1.05;
        o.position.set(r*Math.sin(a),burst?Math.sin(Math.PI*u):.14,r*Math.cos(a));
        o.scale.y=burst?1+3*Math.sin(Math.PI*u):1.5+.4*Math.cos(24*u+i);});
    }else{
      for(let i=0;i<9;i++){const o=shard(Math.sin(i*2.4)*1.1,.1,Math.cos(i*2.4)*1.1);o.scale.set(.8,3,.8);}
      animate=u=>{g.scale.setScalar(.7+2*u);g.rotation.y=u*.8;g.position.y=start.y-u*.6;};
    }
  }else if(slot===0){
    let last=vec(0,0,0);
    for(let i=1;i<=12;i++){const p=direction.clone().multiplyScalar(i/12);
      if(i<12){p.x+=Math.sin(i*17)*.32;p.y+=Math.cos(i*11)*.26;}rod(last,p,.046,i%3?ink:pale);last=p;}
    animate=u=>ink.opacity*=.65+.35*Math.cos(14*u);
  }else if(slot===1){
    for(let i=0;i<3;i++){const o=hoop(1+i*.21,.048,0,.1,0);o.rotation.set(i,1+i,i);}
    animate=u=>{objects.forEach((o,i)=>o.rotation.z=u*7+i);g.scale.setScalar(1.2-u*.55);};
  }else{
    for(let i=0;i<16;i++){const a=i*2.4;const p=vec(Math.sin(a)*1.8,Math.sin(i)*.8,Math.cos(a)*1.8);
      rod(p,p.clone().multiplyScalar(.72).add(vec(.15,.22,0)),.035,i%3?ink:pale);}
    animate=u=>{g.rotation.y=u*2;g.scale.setScalar(1.4-u);};
  }
  // Both materials must be attached for the shared arena disposer.
  if(!objects.some(o=>o.material===pale))pale.dispose();
  return {g,duration,animate(u){ink.opacity=.8*(1-u**3);pale.opacity=.9*(1-u);animate(u);}};
}
