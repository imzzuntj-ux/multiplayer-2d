const express = require('express');
const http = require('node:http');
const { randomBytes } = require('node:crypto');
const { Server } = require('socket.io');
const path = require('node:path');
const World = require('./public/world.js');
const app = express();
const server = http.createServer(app);
const io = new Server(server, {maxHttpBufferSize:4096});
const rooms = new Map();
const colors=['#38bdf8','#fbbf24','#a78bfa','#34d399','#fb7185','#60a5fa','#f97316','#e879f9'];
app.use('/vendor',express.static(path.join(__dirname,'node_modules/three/build')));
app.use(express.static(path.join(__dirname,'public'),{maxAge:0}));
app.get('/health',(_,res)=>res.json({ok:true,version:'0.2.0'}));
function code(){let key;do{key=randomBytes(4).toString('hex').toUpperCase();}while(rooms.has(key));return key;}
function state(room){return [...room.players.values()].map(({id,name,x,z,yaw,color,run})=>({id,name,x,z,yaw,color,run}));}
function leave(socket){
 const key=socket.data.room;if(!key)return;
 const room=rooms.get(key);
 if(room){room.players.delete(socket.id);if(!room.players.size)rooms.delete(key);else io.to(key).emit('state',state(room));}
 socket.leave(key);delete socket.data.room;
}
const finite=(v)=>typeof v==='number'&&Number.isFinite(v);
const axis=v=>finite(v)?Math.max(-1,Math.min(1,v)):0;
io.on('connection',socket=>{
 let lastJoin=0,lastInput=0;
 socket.on('enter',(data,ack)=>{
  if(typeof ack!=='function')return;
  const now=Date.now();if(now-lastJoin<750)return ack({ok:false,error:'잠시 후 다시 시도하세요.'});lastJoin=now;
  const name=typeof data?.name==='string'?data.name.trim().slice(0,16):'';
  if(!name)return ack({ok:false,error:'닉네임을 입력하세요.'});
  if(socket.data.room)return ack({ok:false,error:'이미 참가한 방이 있습니다.'});
  let key,room;
  if(data.create===true){
   if(rooms.size>=64)return ack({ok:false,error:'방이 가득 찼습니다.'});
   key=code();room={players:new Map()};rooms.set(key,room);
  }else{key=typeof data.code==='string'?data.code.trim().toUpperCase():'';room=rooms.get(key);}
  if(!room)return ack({ok:false,error:'방을 찾을 수 없습니다.'});
  if(room.players.size>=8)return ack({ok:false,error:'방이 가득 찼습니다.'});
  const slot=colors.findIndex(c=>![...room.players.values()].some(p=>p.color===c));
  const [x,z]=World.spawn[slot];
  room.players.set(socket.id,{id:socket.id,name,x,z,yaw:0,color:colors[slot],dx:0,dz:0,run:false,last:now});
  socket.data.room=key;socket.join(key);
  ack({ok:true,code:key,id:socket.id,players:state(room)});
  io.to(key).emit('state',state(room));
 });
 socket.on('input',data=>{
  const now=Date.now();if(now-lastInput<15)return;lastInput=now;
  const p=rooms.get(socket.data.room)?.players.get(socket.id);
  if(!p||!data||typeof data!=='object')return;
  p.dx=axis(data.dx);p.dz=axis(data.dz);p.run=data.run===true;
  if(finite(data.yaw))p.yaw=Math.atan2(Math.sin(data.yaw),Math.cos(data.yaw));
  p.last=now;
 });
 socket.on('leave',()=>leave(socket));socket.on('disconnect',()=>leave(socket));
});
setInterval(()=>{
 const now=Date.now();
 for(const [key,room] of rooms){
  for(const p of room.players.values()){
   if(now-p.last>500){p.dx=0;p.dz=0;p.run=false;}
   World.move(p,p.dx,p.dz,.05,p.run);
  }
  io.to(key).volatile.emit('state',state(room));
 }
},50);
server.listen(Number(process.env.PORT)||3000,'0.0.0.0',()=>console.log('AFTERLIGHT v0.2 ready'));
