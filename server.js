const express = require('express');
const http = require('node:http');
const { randomBytes } = require('node:crypto');
const { Server } = require('socket.io');
const path = require('node:path');
const World = require('./public/world.js');
const Match = require('./public/match.js');
const app = express();
const server = http.createServer(app);
const io = new Server(server, {maxHttpBufferSize:4096});
const rooms = new Map();
app.use('/vendor',express.static(path.join(__dirname,'node_modules/three/build')));
app.use(express.static(path.join(__dirname,'public'),{maxAge:0}));
app.get('/health',(_,res)=>res.json({ok:true,version:require('./package.json').version}));
function code(){let key;do{key=randomBytes(4).toString('hex').toUpperCase();}while(rooms.has(key));return key;}
function leave(socket){
  const key=socket.data.room;
  if(!key)return;
  const room=rooms.get(key);
  if(room){
    if(room.roster&&Date.now()<room.start)room.roster.delete(socket.id);
    for(const p of room.players.values()){p.contributions.delete(socket.id);p.support.delete(socket.id);}
    room.players.delete(socket.id);
    if(!room.players.size)rooms.delete(key);
  }
  socket.leave(key);
  delete socket.data.room;
}
io.on('connection',socket=>{
  let lastJoin=0,lastInput=0,lastTag=0,lastAction=0,lastBuy=0,lastSkill=0;
  function session(){
    const key=socket.data.room,room=rooms.get(key);
    return {key,room,p:room?.players.get(socket.id)};
  }
  socket.on('enter',(data,ack)=>{
    if(typeof ack!=='function')return;
    const now=Date.now();
    if(now-lastJoin<600)return ack({ok:false,error:'잠시 후 다시 시도하세요.'});
    lastJoin=now;
    const name=typeof data?.name==='string'?data.name.trim().slice(0,16):'';
    if(!name)return ack({ok:false,error:'닉네임을 입력하세요.'});
    if(socket.data.room)return ack({ok:false,error:'이미 참가한 방이 있습니다.'});
    let key,room;
    if(data.create===true){
      if(rooms.size>=64)return ack({ok:false,error:'방이 가득 찼습니다.'});
      key=code();room=Match.create(data.mode);rooms.set(key,room);
    }else{
      key=typeof data.code==='string'?data.code.trim().toUpperCase():'';
      room=rooms.get(key);
    }
    if(!room)return ack({ok:false,error:'방을 찾을 수 없습니다.'});
    if(!Match.add(room,socket.id,name,now,data.champion))return ack({ok:false,error:'방이 가득 찼습니다.'});
    socket.data.room=key;socket.join(key);
    ack({ok:true,code:key,id:socket.id,state:Match.snapshot(room,now)});
  });
  socket.on('input',data=>{
    const now=Date.now();
    if(now-lastInput<15)return;
    lastInput=now;
    Match.control(rooms.get(socket.data.room)?.players.get(socket.id),data,now);
  });
  socket.on('tag',data=>{
    const now=Date.now();
    if(now-lastTag<80 || !data)return;
    lastTag=now;
    const key=socket.data.room,room=rooms.get(key),p=room?.players.get(socket.id);
    if(!p || p.life!==data.life || room.round!==data.round)return;
    Match.control(p,data,now);
    const event=Match.launch(room,p,now);
    if(event)io.to(key).emit('effect',event);
  });
  socket.on('buy',(data,ack)=>{
    if(typeof ack!=='function')return;
    const now=Date.now();
    if(now-lastBuy<125)return ack({ok:false,error:'잠시 후 다시 구매해 줘.'});
    lastBuy=now;
    const {room,p}=session();
    const result=Match.buy(room,p,data?.item,data?.round);
    ack(result.ok?{...result,state:Match.snapshot(room,now)}:result);
  });
  socket.on('action',data=>{
    const now=Date.now();
    if(!data||now-lastAction<70)return;
    const {room,p,key}=session();
    if(!p||p.back||p.life!==data.life||room.round!==data.round||(room.phase==='result'||room.phase==='roundEnd'))return;
    lastAction=now;
    Match.control(p,data,now);
    if(data.action==='jump'){
      World.jump(p,room.map);
      return;
    }
    const effect=Match.use(room,p,data.action,now);
    if(effect)io.to(key).emit('effect',effect);
  });
  socket.on('skill',data=>{
    const now=Date.now(),{room,p,key}=session();
    if(!data||now-lastSkill<90||!p||data.round!==room.round||data.life!==p.life)return;
    lastSkill=now;
    Match.control(p,data,now);
    for(const effect of Match.cast(room,p,data.index,now))io.to(key).emit('effect',effect);
  });
  socket.on('leave',()=>leave(socket));
  socket.on('disconnect',()=>leave(socket));
});
let previous=Date.now();
const ticker=setInterval(()=>{
  const now=Date.now(),dt=Math.min(.1,Math.max(0,(now-previous)/1000));
  previous=now;
  for(const [key,room] of rooms){
    const effects=Match.step(room,now,dt);
    for(const event of effects)io.to(key).emit('effect',event);
    io.to(key).volatile.emit('state',Match.snapshot(room,now));
  }
},50);
server.on('close',()=>clearInterval(ticker));
if(require.main===module){
  server.listen(Number(process.env.PORT)||3000,'0.0.0.0',()=>console.log('AFTERLIGHT '+require('./package.json').version+' ready'));
}
module.exports={server,io};
