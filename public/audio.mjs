import {scorePlayer} from './music.mjs?v=080';
// Original game sound effects built from transients, filtered noise and resonant bodies.
const attacks=['pulse','gravity','inferno','frost','arc','void','rift'];
const tau=2*Math.PI;

function generator(seed){
  let state=seed|0;
  return ()=>{
    state^=state<<13;state^=state>>>17;state^=state<<5;
    return (state>>>0)/2147483648-1;
  };
}

export function renderSound(name,variant,rate){
  const seed=[...name].reduce((value,letter)=>Math.imul(value,33)+letter.charCodeAt(0),4837);
  const random=generator(seed+131071*variant);
  const samples=new Float32Array(Math.ceil(rate*1.3));
  const pitch=1+random()*.045;
  let end=0;
  function layer(at,length,volume,attack,decay,read){
    const start=Math.round(at*rate);
    const frames=Math.min(Math.round(length*rate),samples.length-start);
    end=Math.max(end,start+frames);
    for(let i=0;i<frames;i++){
      const time=i/rate;
      const fadeIn=Math.min(time/attack,1);
      const fadeOut=Math.min((frames-i)/(rate*.012),1);
      samples[start+i]+=read(time)*volume*fadeIn*fadeOut*Math.exp(-time/decay);
    }
  }
  function air(at,length,volume,low,high,attack=.003,decay=length/3){
    let upper=0,lower=0;
    const a=1-Math.exp(-tau*high/rate),b=1-Math.exp(-tau*low/rate);
    layer(at,length,volume,attack,decay,()=>{
      const n=random();
      upper+=a*(n-upper);lower+=b*(n-lower);
      return upper-lower;
    });
  }
  function body(at,length,volume,high,low,attack=.004){
    let phase=0;
    layer(at,length,volume,attack,length/4,time=>{
      phase+=tau*pitch*(low+(high-low)*Math.exp(-time*18))/rate;
      return Math.sin(phase)+.15*Math.sin(phase*2.03);
    });
  }
  function material(at,volume,partials){
    for(const [hz,decay,level] of partials){
      layer(at,decay*4,volume*level,.0016,decay,t=>Math.sin(tau*pitch*hz*t));
    }
  }
  const glass=[[920,.064,.45],[1667,.082,.27],[2471,.052,.19],[4013,.027,.10]];
  const alloy=[[267,.073,.6],[509,.062,.24],[1230,.036,.12],[2360,.022,.08]];

  switch(name){
    case 'pulse':
      air(0,.085,1.6,650,9100);body(.004,.23,.49,177,55);
      air(.023,.19,.75,260,2100,.013);material(.010,.16,alloy);break;
    case 'gravity':
      air(0,.23,.88,200,1060,.048,.16);body(.042,.42,.52,112,37,.019);
      air(.049,.24,.53,88,560,.022,.1);material(.057,.14,alloy);break;
    case 'inferno':
      air(0,.13,1.5,320,7300);body(.007,.29,.58,130,46);
      air(.023,.37,1.03,120,2600,.016,.12);
      for(let i=0;i<9;i++)air(.034+i*.029,.04,.42-i*.028,540,5300,.002);break;
    case 'frost':
      air(0,.11,1.08,780,8800);material(.008,.58,glass);
      material(.038,.21,[[1140,.09,.66],[2081,.076,.43],[3530,.052,.19]]);
      air(.021,.20,.32,2000,7300,.018);break;
    case 'arc':
      for(let i=0;i<6;i++)air(i*.023,.059,.95-i*.07,440+i*230,9900,.0015);
      body(.013,.25,.35,228,74);air(.035,.26,.50,480,4700,.039,.083);break;
    case 'void':
      air(0,.20,1.1,370,5100,.013);body(.003,.39,.65,146,35,.008);
      air(.043,.43,.72,90,1240,.025,.16);material(.034,.19,alloy);break;
    case 'rift':
      air(0,.29,1.75,550,4500,.059,.10);
      air(.074,.12,.96,140,6000,.003);body(.079,.23,.51,156,53);break;
    case 'wall':
      air(0,.075,1.08,1400,8200);body(0,.14,.31,182,78);
      material(.002,.34,alloy);break;
    case 'hit':
      air(0,.11,.89,300,6200);body(.006,.25,.52,146,55);
      material(0,.32,alloy);break;
    case 'head':
      air(0,.072,1.03,1700,9600);material(0,.85,glass);
      body(.004,.16,.22,210,73);break;
    case 'down':
      air(0,.23,.98,240,4800);body(.008,.35,.60,125,38);
      material(.048,.42,alloy);air(.13,.23,.44,450,6100,.022,.092);break;
    case 'throw':
      air(0,.28,1.32,400,5200,.048,.12);body(.035,.21,.30,145,63,.032);
      material(.09,.17,[[417,.057,.48],[692,.027,.31],[1401,.022,.14]]);break;
    case 'vector':
      air(0,.46,1.4,380,7300,.09,.17);body(.072,.45,.63,248,42);
      air(.17,.43,.7,190,2300,.025,.18);material(.21,.22,glass);break;
    case 'bastion':
      for(const t of [0,.09,.17]){material(t,.55,alloy);air(t,.18,1.3,300,5600);}
      body(.16,.91,.93,125,35);air(.18,.94,1.65,63,1200,.02,.32);break;
    case 'glacier':
      air(0,1.18,1.55,260,3500,.13,.43);body(.08,.64,.58,105,43);
      for(let i=0;i<11;i++)material(.07+i*.047,.47-i*.022,glass.map(([f,d,v])=>[f*(.57+random()*.29),d*2,v]));break;
    case 'spark':
      for(const t of [0,.055,.14,.29,.32]){air(t,.085,1.55,700,10300);body(t,.22,.37,207,64);}
      air(.29,.99,1.65,60,1650,.015,.33);body(.31,.87,.68,131,36);break;
    case 'burst':
      air(0,.12,1.82,320,9400);body(.006,.57,.76,117,31);
      air(.021,.72,1.18,56,1640,.02,.21);air(.063,.58,.55,310,4200,.037,.2);
      for(let i=0;i<8;i++)air(.07+i*.05,.095,.42-i*.035,690,8100,.004);break;
    case 'zone':
      air(0,.36,1.12,92,2000,.058,.14);body(.07,.39,.6,95,31,.065);
      air(.14,.30,.35,240,5100,.056);break;
    case 'chain':
      for(let i=0;i<5;i++)air(i*.017,.056,.89-i*.11,580+i*250,8800,.001);
      material(.014,.22,alloy);break;
    case 'repair':
      air(0,.28,.6,510,4100,.045,.12);
      material(.027,.55,[[390,.097,.43],[585,.112,.29],[973,.082,.12]]);
      material(.106,.41,[[492,.092,.42],[738,.125,.29],[1473,.078,.11]]);break;
    default:{
      const medal=/^medal-(ace|multi|spree)-([1-6])$/.exec(name);
      if(!medal)return null;
      const tier=Number(medal[2]),root={ace:330,multi:392,spree:262}[medal[1]];
      const intervals=medal[1]==='spree'?[0,3,7,10,12,15]:[0,7,12,16,19,24];
      const count=Math.min(6,2+tier);
      for(let i=0;i<count;i++){
        const hz=root*2**(intervals[i]/12);
        material(i*.073,.45,[[hz,.12,.65],[hz*2.002,.09,.24],[hz*3,.04,.08]]);
      }
      if(tier>=3)body(.06,.37,.32,118,53);
      if(tier>=5)air(.01,.44,.56,420,5100,.035,.19);
      break;
    }
  }
  let peak=0;
  for(let i=0;i<end;i++)peak=Math.max(peak,Math.abs(samples[i]));
  const scale=.85/Math.max(peak,.63);
  for(let i=0;i<end;i++)samples[i]*=scale;
  return samples.subarray(0,end);
}

export function createGameAudio(){
  const cache=new Map(),voices=new Set();
  const levels={wall:.21,hit:.42,head:.54,down:.56,throw:.39,burst:.82,zone:.47,chain:.23,repair:.42};
  let music,phase='lobby',volume=.45;
  let ctx,master,limiter,room,enabled=true,variant=0;
  function unlock(){
    if(!enabled)return;
    const Context=globalThis.AudioContext||globalThis.webkitAudioContext;
    if(!Context)return;
    try{
      if(!ctx){
        ctx=new Context();
        master=ctx.createGain();master.gain.value=.74;
        limiter=ctx.createDynamicsCompressor();
        limiter.threshold.value=-15;limiter.ratio.value=5;
        limiter.attack.value=.003;limiter.release.value=.18;
        const reverb=ctx.createConvolver();
        const rate=ctx.sampleRate,frames=Math.floor(rate*.36);
        const random=generator(82741),impulse=ctx.createBuffer(2,frames,rate);
        for(let channel=0;channel<2;channel++){
          const data=impulse.getChannelData(channel);
          for(let i=Math.floor(rate*(.023+channel*.006));i<frames;i++){
            data[i]=random()*Math.exp(-i/(rate*.085));
          }
        }
        reverb.buffer=impulse;
        room=ctx.createGain();room.gain.value=.16;
        room.connect(reverb).connect(limiter);limiter.connect(master).connect(ctx.destination);
        music=scorePlayer(ctx,limiter,room);music.setVolume(volume);music.setPhase(phase);
      }
      if(ctx.state!=='running')ctx.resume().catch(()=>{});
    }catch{}
  }
  function play(name,position,listener,mix=1){
    if(!ctx||!enabled||ctx.state!=='running'||voices.size>=28)return;
    let distance=0,pan=0;
    if(position&&listener){
      const dx=position[0]-listener.x,dy=position[1]-listener.y-1.55,dz=position[2]-listener.z;
      distance=Math.hypot(dx,dy,dz);
      if(distance>49)return;
      pan=Math.max(-.94,Math.min(.94,(dx*Math.cos(listener.yaw)-dz*Math.sin(listener.yaw))/Math.max(3,distance)));
    }
    if(distance<12&&(mix>1||name==='down'||name==='burst'))music?.duck();
    const take=variant++%3,key=name+take;
    if(!cache.has(key)){
      const sample=renderSound(name,take,ctx.sampleRate);
      if(!sample)return;
      const buffer=ctx.createBuffer(1,sample.length,ctx.sampleRate);
      buffer.copyToChannel(sample,0);
      cache.set(key,buffer);
    }
    const source=ctx.createBufferSource(),gain=ctx.createGain(),cut=ctx.createBiquadFilter();
    const stereo=ctx.createStereoPanner?.();
    source.buffer=cache.get(key);
    gain.gain.value=mix*(levels[name]??.51)/(1+Math.pow(distance/11,1.32));
    cut.type='lowpass';cut.frequency.value=15500/(1+distance*.10);cut.Q.value=.34;
    source.connect(cut).connect(gain);
    if(stereo){stereo.pan.value=pan;gain.connect(stereo).connect(limiter);stereo.connect(room);}
    else {gain.connect(limiter);gain.connect(room);}
    voices.add(source);
    source.onended=()=>{
      voices.delete(source);source.disconnect();gain.disconnect();cut.disconnect();stereo?.disconnect();
    };
    source.start();
  }
  return {unlock,play,
    musicPhase(value){phase=value;music?.setPhase(value);},
    volume(value){volume=value;music?.setVolume(value);},
    finale(award){if(enabled)music?.finale(award);},
    attack(index,position,listener){play(attacks[index],position,listener);},
    setEnabled(value){
      enabled=value;
      if(master)master.gain.setTargetAtTime(enabled ? .74:0,ctx.currentTime,.015);
      if(enabled)unlock();
    }};
}
