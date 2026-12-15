const express = require('express');
const http = require('node:http');
const { randomBytes } = require('node:crypto');
const { Server } = require('socket.io');
const path = require('node:path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { maxHttpBufferSize: 4096 });
const rooms = new Map();
const WIDTH = 960, HEIGHT = 540, SPEED = 180, RADIUS = 15;
const MAX_ROOMS = 64, MAX_PLAYERS = 8;
const colors = ['#38bdf8','#fbbf24','#a78bfa','#34d399','#fb7185','#60a5fa','#f97316','#e879f9'];

app.use(express.static(path.join(__dirname,'public')));
app.get('/health', (_, res) => res.json({ok:true}));
function code() {
  let result;
  do { result = randomBytes(4).toString('hex').toUpperCase(); } while (rooms.has(result));
  return result;
}
function state(room) {
  return [...room.players.values()].map(({id,name,x,y,color}) => ({id,name,x,y,color}));
}
function leave(socket) {
  const key = socket.data.room;
  if (!key) return;
  const room = rooms.get(key);
  if (room) {
    room.players.delete(socket.id);
    if (!room.players.size) rooms.delete(key);
    else io.to(key).emit('state', state(room));
  }
  socket.leave(key);
  delete socket.data.room;
}
io.on('connection', socket => {
  let lastJoin = 0, lastInput = 0;
  socket.on('enter', (data, ack) => {
    if (typeof ack !== 'function') return;
    if (Date.now()-lastJoin < 750) return ack({ok:false,error:'잠시 후 다시 시도해 주세요.'});
    lastJoin = Date.now();
    if (!data || typeof data !== 'object' || typeof data.name !== 'string') return ack({ok:false,error:'닉네임을 입력하세요.'});
    const name = data.name.trim().slice(0,16);
    if (!name) return ack({ok:false,error:'닉네임을 입력하세요.'});
    if (socket.data.room) return ack({ok:false,error:'이미 방에 참가했습니다.'});
    let key, room;
    if (data.create === true) {
      if (rooms.size >= MAX_ROOMS) return ack({ok:false,error:'서버의 방이 가득 찼습니다.'});
      key = code(); room = {players:new Map()}; rooms.set(key,room);
    } else {
      key = typeof data.code === 'string' ? data.code.trim().toUpperCase() : '';
      room = rooms.get(key);
      if (!room) return ack({ok:false,error:'방을 찾을 수 없습니다.'});
    }
    if (room.players.size >= MAX_PLAYERS) return ack({ok:false,error:'방이 가득 찼습니다.'});
    const color = colors.find(c => ![...room.players.values()].some(p => p.color === c));
    room.players.set(socket.id, {id:socket.id,name,color,x:80+Math.random()*(WIDTH-160),y:80+Math.random()*(HEIGHT-160),dx:0,dy:0,last:Date.now()});
    socket.data.room = key;
    socket.join(key);
    ack({ok:true,code:key,id:socket.id,players:state(room)});
    io.to(key).emit('state',state(room));
  });
  socket.on('input', data => {
    const now=Date.now();
    if (now-lastInput < 15) return;
    lastInput=now;
    const p=rooms.get(socket.data.room)?.players.get(socket.id);
    if (!p || !data || typeof data !== 'object') return;
    p.dx=(data.right === true ? 1 : 0)-(data.left === true ? 1 : 0);
    p.dy=(data.down === true ? 1 : 0)-(data.up === true ? 1 : 0);
    p.last=now;
  });
  socket.on('leave', () => leave(socket));
  socket.on('disconnect', () => leave(socket));
});
setInterval(() => {
  const now=Date.now();
  for (const [key,room] of rooms) {
    for (const p of room.players.values()) {
      if (now-p.last>500) {p.dx=0;p.dy=0;}
      const n=Math.hypot(p.dx,p.dy)||1;
      p.x=Math.max(RADIUS,Math.min(WIDTH-RADIUS,p.x+p.dx/n*SPEED/20));
      p.y=Math.max(RADIUS,Math.min(HEIGHT-RADIUS,p.y+p.dy/n*SPEED/20));
    }
    io.to(key).emit('state',state(room));
  }
},50);
server.listen(Number(process.env.PORT)||3000,'0.0.0.0',()=>console.log('Game server ready'));
