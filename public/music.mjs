// Original score in D minor. Short sampled voices are tuned and sequenced
// on the audio clock, independently of the WebGL frame rate.
const chords=[
  [38,57,60,65,69],[34,53,57,62,65],[41,57,60,64,69],[36,55,60,62,64],
  [38,53,57,64,69],[34,53,57,60,65],[31,50,55,58,65],[33,52,57,61,64]
];
const motif=[0,2,3,1,4,3,2,1, 0,2,4,3,1,3,2,3];
const tau=Math.PI*2;
export function instrument(kind,rate){
  const duration={felt:2.8,bow:4.2,horn:3.6,drum:1.15,brush:.52,swell:1.6,strings:.55,snare:.38}[kind];
  const data=new Float32Array(Math.round(rate*duration));
  let seed=781,air=0,low=0;
  for(let i=0;i<data.length;i++){
    const t=i/rate,u=t/duration,x=t*tau*220;
    seed=Math.imul(1664525,seed)+1013904223|0;
    const noise=seed/2147483648;
    air+=.48*(noise-air);low+=.064*(noise-low);
    let v;
    if(kind==='felt'){
      v=.5*Math.sin(x)*Math.exp(-2.1*t)+.24*Math.sin(x*2.003)*Math.exp(-3.5*t)
        +.14*Math.sin(x*3.008)*Math.exp(-5*t)+.15*low*Math.exp(-38*t);
    }else if(kind==='bow'||kind==='horn'){
      const phase=x+.09*Math.sin(t*28),brass=kind==='horn';
      const fundamental=.38*Math.sin(phase)+.2*Math.sin(phase*1.004)+.16*Math.sin(phase*.997);
      const detail=.15*Math.sin(phase*2)+.08*Math.sin(phase*3)+.04*Math.sin(phase*4);
      v=(fundamental+detail*(brass?1.6:.65)+.028*low)*Math.min(1,t/(brass?.08:.45))*Math.pow(1-u,1.35);
    }else if(kind==='strings'){
      const scrape=(.35*Math.sin(x)+.22*Math.sin(x*2.006)+.15*Math.sin(x*3)+.1*Math.sin(x*5.01));
      v=(scrape+.12*(air-low)*Math.exp(-45*t))*Math.min(1,t/.013)*Math.exp(-9*t);
    }else if(kind==='snare'){
      v=(.72*(air-low)*Math.exp(-16*t)+.35*Math.sin(x*.83)*Math.exp(-30*t));
    }else if(kind==='drum'){
      v=.78*Math.sin(tau*(55*t+2.1*(1-Math.exp(-38*t))))*Math.exp(-6*t)
        +(.52*low+.18*air)*Math.exp(-19*t);
    }else if(kind==='brush'){
      v=(noise-air+.4*low)*Math.exp(-13*t);
    }else v=(air-low)*Math.sin(Math.PI*Math.pow(u,2))**2;
    data[i]=v*Math.min(1,t/.004,(duration-t)/.04);
  }
  return data;
}

export function scorePlayer(ctx,out,room){
  const library=new Map();
  const echo=ctx.createDelay(1),wet=ctx.createGain();
  echo.delayTime.value=.375;wet.gain.value=.16;
  echo.connect(wet).connect(out);
  function voice(bus,kind,note,at,volume,length,pan=0){
    if(!library.has(kind)){
      const data=instrument(kind,ctx.sampleRate),sample=ctx.createBuffer(1,data.length,ctx.sampleRate);
      sample.copyToChannel(data,0);library.set(kind,sample);
    }
    const src=ctx.createBufferSource(),gain=ctx.createGain();
    src.buffer=library.get(kind);src.playbackRate.value=2**((note-57)/12);
    const stereo=ctx.createStereoPanner?.();
    src.connect(gain);
    if(stereo){stereo.pan.value=pan;gain.connect(stereo).connect(bus);}else gain.connect(bus);
    gain.gain.setValueAtTime(volume,at);
    gain.gain.setTargetAtTime(.00001,at+length*.72,length*.075);
    src.start(at);src.stop(at+length+.07);
  }
  let phase='',bus,timer,beat=0,next=0,volume=.45;
  const level=()=>phase==='final'?.43*volume:phase==='play'?.34*volume:phase==='result'?1:.26*volume;
  function setVolume(v){
    volume=v;
    if(bus&&phase!=='result'){
      bus.gain.cancelScheduledValues(ctx.currentTime);
      bus.gain.setTargetAtTime(level(),ctx.currentTime,.06);
    }
  }
  function duck(){
    if(!bus||phase==='result'||phase==='off')return;
    const t=ctx.currentTime;
    bus.gain.cancelScheduledValues(t);
    bus.gain.setTargetAtTime(level()*.42,t,.025);
    bus.gain.setTargetAtTime(level(),t+.4,.26);
  }
  // Sixteenth-note ostinato with a flat second, displaced accents and tom fills.
  function battleStep(bar,step,final){
    const root=[40,40,41,38,40,43,41,35][bar%8];
    const riff=[0,0,12,0,1,0,7,0,0,12,1,0,7,0,1,7];
    if(step%2===0||[3,9,15].includes(step)||final){
      voice(bus,'strings',root+riff[step],next,step%4===0?.76:.43,.26,step%2?.23:-.23);
    }
    if([0,6,8,11].includes(step)||final&&step===14)voice(bus,'drum',step%4?61:51,next,.72,.65);
    if(step===4||step===12||bar%4===3&&step>12)voice(bus,'snare',step%4?61:55,next,.61,.32,.12);
    if(step%2===0||final)voice(bus,'brush',step%4?71:64,next,.18,.13,-.45);
    if(step===0||bar%2&&step===10){
      voice(bus,'horn',root,next,.51,.6,-.24);
      voice(bus,'horn',root+7,next+.012,.33,.48,.31);
    }
    if(final&&step%4===2)voice(bus,'strings',root+19+riff[step],next,.29,.25,.44);
    if(bar%4===3&&step===8)voice(bus,'swell',65,next,.26,.8);
  }
  function tick(){
    const now=ctx.currentTime;
    if(next<now-.1)next=now+.04;
    while(next<now+.45){
      if(phase==='play'||phase==='final'){
        const final=phase==='final';
        battleStep(Math.floor(beat/16),beat%16,final);
        next+=60/(final?164:148)/4;beat=(beat+1)%256;
        continue;
      }
      const bar=Math.floor(beat/8),step=beat%8,section=Math.floor(bar/8)%4;
      const chord=chords[bar%8];
      if(step===0){
        chord.slice(1,4).forEach((n,i)=>voice(bus,'bow',n,next+.014*i,.29,2.65,(i-1)*.56));
        voice(bus,'bow',chord[0],next,.55,2.2);
      }
      if(step%2===0||section===2){
        const n=motif[(beat+section*3)%motif.length];
        voice(bus,'felt',chord[n]+(n&&section===1?12:0),next+(step%2?.017:0),n?.25:.43,1.55,step%4?.35:-.35);
      }
      if(bar%8===7&&step===3)voice(bus,'swell',57,next,.18,1.65,.3);
      next+=.25;beat=(beat+1)%256;
    }
  }
  function setPhase(value){
    if(phase===value)return;
    clearInterval(timer);
    const t=ctx.currentTime;
    if(bus){
      const old=bus;old.gain.setTargetAtTime(0,t,.058);
      setTimeout(()=>old.disconnect(),550);
    }
    phase=value;bus=ctx.createGain();bus.gain.value=level();
    bus.connect(out);bus.connect(room);bus.connect(echo);
    if(phase==='result'||phase==='off')return;
    next=t+.08;beat=0;tick();timer=setInterval(tick,100);
  }
  function finale(award){
    if(phase!=='result')return;
    const t=ctx.currentTime+.04;
    voice(bus,'swell',78,t,.22,.6);
    voice(bus,'drum',53,t+.31,.56,1.4);
    if(!award){[50,57,62,65].forEach((n,i)=>voice(bus,'felt',n,t+.34+i*.09,.28,2));return;}
    // The short pickup resolves into a D major fanfare on the name reveal.
    for(const [i,n] of [50,57,62,66,69,74].entries())
      voice(bus,'felt',n,t+.31+i*.071,.29,2.4,(i-2)*.23);
    for(const [offset,notes] of [[.32,[38,50,57,62]],[1.13,[36,48,55,64]],[1.68,[34,46,53,65]],[2.35,[38,50,57,66,69]]]){
      voice(bus,'drum',offset===2.35?49:59,t+offset,.3,1.3);
      notes.forEach((n,i)=>voice(bus,i<2?'horn':'bow',n,t+offset,.185,offset===2.35?3.3:1.1,(i-2)*.26));
    }
    for(const [i,n] of [69,73,74,81].entries())voice(bus,'felt',n,t+2.35+i*.16,.25,2.5,.32);
  }
  return {setVolume,setPhase,finale,duck};
}
