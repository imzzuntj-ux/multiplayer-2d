(function(root){
  const size=64, radius=.38, walk=4.4, run=7;
  const blocks=[
    {x:-15,z:-13,w:9,d:7,h:3.5},{x:15,z:13,w:9,d:7,h:3.5},
    {x:15,z:-13,w:9,d:7,h:3.5},{x:-15,z:13,w:9,d:7,h:3.5},
    {x:0,z:0,w:5,d:5,h:2.5},{x:0,z:-19,w:4,d:3,h:2.1},
    {x:0,z:19,w:4,d:3,h:2.1},{x:-23,z:0,w:3,d:5,h:2.4},
    {x:23,z:0,w:3,d:5,h:2.4}];
  const spawn=[[-26,-26],[26,26],[26,-26],[-26,26],[0,-26],[0,26],[-26,0],[26,0]];
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function clear(x,z){return !blocks.some(b=>Math.abs(x-b.x)<b.w/2+radius&&Math.abs(z-b.z)<b.d/2+radius);}
  function move(p,dx,dz,dt,sprint){
    const n=Math.max(1,Math.hypot(dx,dz)), speed=sprint?run:walk;
    const x=clamp(p.x+dx/n*speed*dt,-size/2+radius,size/2-radius);
    if(clear(x,p.z))p.x=x;
    const z=clamp(p.z+dz/n*speed*dt,-size/2+radius,size/2-radius);
    if(clear(p.x,z))p.z=z;
    return p;
  }
  const api={size,radius,walk,blocks,spawn,move};
  if(typeof module==='object'&&module.exports)module.exports=api;else root.World=api;
})(globalThis);
