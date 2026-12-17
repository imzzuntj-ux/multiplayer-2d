(function(root){
  const size=64, radius=.38, walk=4.4, run=7, height=1.81, eye=1.55;
  const gravity=16,jumpSpeed=6.7,stepHeight=.43;
  const spawn=[[-27,-27],[27,27],[27,-27],[-27,27],[0,-27],[0,27],[-27,0],[27,0]];
  const box=(x,z,w,d,h,y=0,kind='wall')=>({x,z,w,d,h,y,kind});
  const cover=(x,z,w,d,h=1.25,y=0)=>box(x,z,w,d,h,y,'cover');
  const deck=(x,z,w,d,y,h=.36)=>box(x,z,w,d,h,y-h,'deck');
  // Steps rise toward (dx, dz). Their solid bases also block projectiles.
  function stairs(x,z,dx,dz,count,rise=.4,width=3.1){
    return Array.from({length:count},(_,i)=>
      box(x+i*dx,z+i*dz,dx?Math.abs(dx):width,dz?Math.abs(dz):width,
        (i+1)*rise,0,'stair'));
  }
  // Pair routes across the centre, keeping the four outer practice lanes open.
  const pair=fn=>[-1,1].flatMap(fn);
  const pad=(x,z,y=0)=>({x,z,y,r:1.42});
  const helios={id:'helios',name:'헬리오스 전망대',subtitle:'우회 회랑 · 옥상 점프 패드',theme:0,pads:pair(s=>[pad(s*14,s*7)]),blocks:[
    deck(0,0,7,32,4),deck(0,0,32,6,4),
    ...stairs(0,24.55,0,-.9,10),...stairs(24.55,0,-.9,0,10),
    ...stairs(0,-24.55,0,.9,10),...stairs(-24.55,0,.9,0,10),
    cover(0,13,5,.8,1.03,4),cover(0,-13,5,.8,1.03,4),
    cover(12,0,1,4.7,1.03,4),cover(-12,0,1,4.7,1.03,4),
    ...pair(s=>[
      deck(s*7.75,s*9,8.5,3,4),deck(s*10.5,s*5.25,3,4.5,4),
      cover(s*7,s*10.2,3,.52,.95,4),cover(s*11.7,s*6,.5,2.6,1.2,4),
      box(s*5.4,-s*5,1.2,4,3.64),box(s*7.2,-s*6.5,2.4,1,3.64),
      box(s*5.3,s*18,1.1,7,3),cover(s*8,s*21,4.3,1.1),
      box(s*16,-s*4.7,6,1.1,2.7),cover(s*22,-s*13,1.3,5,1.25),
      cover(s*16,s*14,4,1,1,3.4)
    ]),
    box(0,0,2.6,2.6,3.64,0,'column'),
    ...[-1,1].flatMap(x=>[-1,1].flatMap(z=>[
      box(x*15,z*13,7,5,3.4),cover(x*8,z*10,2.6,4),
      cover(x*20,z*19,4,2.15),cover(x*22,z*6,2.1,4.4,1.62)
    ]))
  ]};
  const cargo={id:'cargo',name:'화물 격납고',subtitle:'컨테이너 지붕 · 끊어진 연결교',theme:1,pads:pair(s=>[pad(s*11.3,s*22.5),pad(-s*16.8,s*11.5)]),blocks:[
    box(0,0,14,1.25,3.7),box(0,-15,1.3,9,4.4),box(0,15,1.3,9,4.4),
    deck(0,-7,31,4.2,3.6),deck(0,7,31,4.2,3.6),
    deck(-14,-3,3,8,3.6),deck(14,3,3,8,3.6),
    ...pair(s=>[
      deck(s*14,s*12.55,3,6.9,3.6),deck(s*14,-s*3.9,3,2,3.6),
      deck(s*6,-s*3.2,2.6,3.42,3.6),deck(s*6,s*3.2,2.6,3.42,3.6),
      cover(s*13.2,s*11,.7,2.6,1.1,3.6),
      box(s*4.4,s*21,1.2,6,3.6),box(s*7.1,s*23.4,4.1,1.2,2.1),
      box(s*10.25,s*2.8,4,1.6,2.45,0,'cover'),cover(s*18,-s*2,3.8,2.7),
      box(s*22,s*1.4,2.1,7.2,3.3,0,'cover'),cover(s*18,s*4,3.2,1.5),
      box(s*22,-s*19,2.6,6.2,3.6,0,'cover'),cover(s*12,-s*12.5,4.5,2.5)
    ]),
    ...stairs(-22.725,-7,.85,0,9),...stairs(22.725,7,-.85,0,9),
    cover(-10,-7,1,3.5,1,3.6),cover(10,7,1,3.5,1,3.6),
    ...[-1,1].flatMap(x=>[-1,1].flatMap(z=>[
      box(x*10,z*18,5.6,4,3.1,0,'cover'),
      box(x*16,z*19,4.3,2.8,2.3,0,'cover'),
      cover(x*21,z*12,3.8,2.6),cover(x*7,z*10.8,2.2,2.6)
    ]))
  ]};
  const reactor={id:'reactor',name:'오로라 반응로',subtitle:'3층 코어 링 · 수직 점프 패드',theme:2,pads:pair(s=>[pad(0,s*11,3.2),pad(s*16,-s*6)]),blocks:[
    box(0,0,6,6,8,0,'column'),
    deck(-11,0,5,26,3.2),deck(11,0,5,26,3.2),
    deck(0,-11,17,4,3.2),deck(0,11,17,4,3.2),
    ...pair(s=>[
      deck(s*5.6,0,2.8,14,6.4),deck(0,s*5.6,8.4,2.8,6.4),
      cover(s*6.72,s*2,.48,3.6,1,6.4),cover(s*2,-s*6.7,3.6,.5,1,6.4),
      deck(s*8.6,s*5.6,3.2,2.8,6.4),
      box(s*15,s*4.5,3,.95,3.4),box(s*21,-s*1,6,1.2,2.9),
      box(s*2.8,s*22,7,1.1,3.5),box(s*7,s*23.1,1.4,3.3,2.5),
      cover(s*14,-s*17,4.5,1.4),cover(s*7.7,-s*21,1.5,4),
      box(s*5.8,-s*10.6,1.6,3.6,2.84,0,'column'),
      cover(s*22,s*17,2.8,2.4,1.2)
    ]),
    ...stairs(-11,-19.375,0,.85,8),...stairs(11,19.375,0,-.85,8),
    cover(-11,0,4.4,1.1,1,3.2),cover(11,0,4.4,1.1,1,3.2),
    ...[-1,1].flatMap(x=>[-1,1].flatMap(z=>[
      box(x*19,z*12,1.3,9.5,3.55),box(x*18.8,z*21,6.6,1.2,2.6),
      cover(x*24,z*5,3.5,2.25),cover(x*5,z*18,2.2,3.3),
      cover(x*6.8,z*5.6,3.1,2.3)
    ]))
  ]};
  // [south, north, west, east] floor sections. Edge walls are shared by
  // rendering, projectile collision and movement on both server and client.
  function shape(map,bands){
    const rim=[];
    function rail(x1,z1,x2,z2){
      if(x1===x2&&z1===z2)return;
      rim.push(box((x1+x2)/2,(z1+z2)/2,Math.abs(x2-x1)||.34,Math.abs(z2-z1)||.34,9,0,'rim'));
    }
    bands.forEach(([s,n,w,e],i)=>{
      rail(w,s,w,n);rail(e,s,e,n);
      if(!i)rail(w,s,e,s);
      if(i===bands.length-1)rail(w,n,e,n);
      if(i){rail(w,s,bands[i-1][2],s);rail(e,s,bands[i-1][3],s);}
    });
    const blocks=[...map.blocks,...rim];
    const starts=(map.spawn||spawn).map(([x,z])=>{
      const band=bands.find(b=>z>=b[0]&&z<=b[1]);
      return [Math.min(band[3]-2,Math.max(band[2]+2,x)),z];
    });
    return {...map,bands,size,spawn:starts,blocks};
  }
  // Each flank connects to a different kind of upper route.
  helios.blocks.push(...pair(s=>[deck(s*18,s*11.2,4,3,3.4),deck(s*21,s*10,3,3,3.4)]));
  cargo.blocks.push(...pair(s=>[box(s*17,-s*13,4,3,2.15,0,'cover'),cover(s*17,-s*15.3,3,1.5,1.05)]));
  reactor.blocks.push(...pair(s=>[deck(s*14,s*8.5,4,3,3.2),deck(s*17,s*9.5,3,3,3.2)]));
  const maps=[
    shape(helios,[[-32,-24,-16,16],[-24,-16,-25,25],[-16,16,-32,32],[16,24,-25,25],[24,32,-16,16]]),
    shape(cargo,[[-32,-25,-27,13],[-25,-8,-30,25],[-8,8,-27,27],[8,25,-25,30],[25,32,-13,27]]),
    shape(reactor,[[-32,-25,-13,13],[-25,-14,-26,26],[-14,-8,-30,30],[-8,8,-27,27],[8,14,-30,30],[14,25,-26,26],[25,32,-13,13]])
  ];
  const knockout=shape({id:'fault',name:'단층 협곡',theme:2,subtitle:'쌍둥이 진영 · 중앙 교각',pads:[],
    spawn:[[-6,-28],[-2,-28],[2,-28],[6,-28],[-6,28],[-2,28],[2,28],[6,28]],
    blocks:[
      box(0,0,7,10,8,0,'column'),deck(0,0,33,3.8,3.2),
      ...pair(s=>[box(0,s*16,12,2,7),box(s*9,s*10,2,8,4),box(-s*16,s*6,6,2,4),
        cover(-s*8,s*8,3.5,2),cover(s*17,s*13,2,3),cover(s*20,-s*4,3,2),
        ...stairs(s*16,s*8,0,-s*.85,8),deck(s*16,s*1.8,3.2,3.8,3.2)])
    ]},[[-32,-21,-10,10],[-21,-13,-18,18],[-13,-5,-23,24],[-5,5,-28,28],[5,13,-24,23],[13,21,-18,18],[21,32,-10,10]]);
  function holdBase(p,team){
    p.z=team?Math.max(22.5,p.z):Math.min(-22.5,p.z);
  }
  const getMap=id=>id===knockout.id?knockout:maps.find(map=>map.id===id)||maps[0];
  const randomMap=()=>maps[Math.floor(Math.random()*maps.length)];
  const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
  const overlaps=(b,x,z)=>Math.abs(x-b.x)<b.w/2+radius&&Math.abs(z-b.z)<b.d/2+radius;
  const top=b=>b.y+b.h;
  const solidAt=(b,y)=>top(b)>y+.001 && b.y<y+height-.001;
  function move(p,dx,dz,dt,sprint,map=helios){
    const n=Math.max(1,Math.hypot(dx,dz)),speed=sprint?run:walk;
    function axis(x,z){
      let y=p.y;
      for(const b of map.blocks){
        if(!overlaps(b,x,z)||!solidAt(b,y))continue;
        if(p.grounded && top(b)-p.y<=stepHeight && b.y<=p.y+.005)y=Math.max(y,top(b));
        else return;
      }
      if(map.blocks.some(b=>overlaps(b,x,z)&&solidAt(b,y)))return;
      Object.assign(p,{x,y,z});
    }
    const bound=size/2-radius;
    axis(clamp(p.x+dx/n*speed*dt,-bound,bound),p.z);
    axis(p.x,clamp(p.z+dz/n*speed*dt,-bound,bound));
  }
  function jump(p,map=helios){
    if(!p.grounded)return false;
    if(map.blocks.some(b=>overlaps(b,p.x,p.z)&&b.y>=p.y+height-.002&&b.y<p.y+height+.06))return false;
    p.vy=map.pads?.some(b=>Math.abs(p.y-b.y)<.05&&Math.hypot(p.x-b.x,p.z-b.z)<=b.r)?13.6:jumpSpeed;p.grounded=false;return true;
  }
  function motion(p,dx,dz,dt,sprint,map=helios,speedScale=1){
    move(p,dx,dz,dt*speedScale,sprint,map);
    const blocks=map.blocks.filter(b=>overlaps(b,p.x,p.z));
    const floor=blocks.reduce((y,b)=>top(b)<=p.y+.002?Math.max(y,top(b)):y,0);
    if(p.vy<=0 && p.y<=floor+.002){p.y=floor;p.vy=0;p.grounded=true;return;}
    p.grounded=false;
    const next=p.y+p.vy*dt-.5*gravity*dt*dt;
    p.vy-=gravity*dt;
    if(next<=floor){p.y=floor;p.vy=0;p.grounded=true;return;}
    let ceiling=Infinity;
    for(const b of blocks)if(b.y>=p.y+height-.002)ceiling=Math.min(ceiling,b.y-height);
    if(next>=ceiling){p.y=Math.max(p.y,ceiling-.002);p.vy=Math.min(0,p.vy);return;}
    p.y=next;
  }
  const api={knockout,holdBase,walk,run,height,eye,gravity,spawn,maps,getMap,randomMap,move,jump,motion};
  if(typeof module==='object'&&module.exports)module.exports=api;else root.World=api;
})(globalThis);
