(function(root){
  const multi=['','','더블킬','트리플킬','쿼드라킬','펜타킬'];
  const spree=['학살자','추격자','전장 지배자','폭풍의 핵','궤도 파괴자','초신성'];
  function resetRound(p){
    p.multi=0;p.lastKill=-Infinity;p.streak=0;
    p.contributions=new Map();p.support=new Map();
  }
  function contribution(target,id){
    let entry=target.contributions.get(id);
    if(!entry){entry={damage:0,hit:-Infinity,control:-Infinity};target.contributions.set(id,entry);}
    return entry;
  }
  function control(source,target,now){
    if(target&&!target.back&&source!==target)contribution(target,source.id).control=now;
  }
  function support(source,ally,now){
    if(ally!==source&&source.team!==null&&source.team===ally.team)ally.support.set(source.id,now);
  }
  function award(p,kind,name,tier,icon){
    return {type:'medal',owner:p.id,nick:p.name,team:p.team,kind,name,tier,icon};
  }
  function kill(room,p,target,now,health,reward){
    const assists=[];
    for(const helper of room.players.values()){
      if(helper===p||helper===target||helper.team!==p.team)continue;
      const entry=target.contributions.get(helper.id);
      const damage=entry&&now-entry.hit<=10000?entry.damage:0;
      const controlled=entry&&now-entry.control<=5000;
      const aided=p.team!==null&&now-(p.support.get(helper.id)??-Infinity)<=5000;
      if(damage<health*.2&&!controlled&&!aided)continue;
      const coins=Math.round(reward*(damage>=health*.5?.6:.4));
      helper.coins+=coins;helper.assists++;assists.push({id:helper.id,coins});
    }
    target.contributions.clear();target.support.clear();target.streak=0;
    const window=p.multi===4?30000:10000;
    p.multi=p.multi<5&&now-p.lastKill<=window?p.multi+1:1;p.lastKill=now;
    let medal;
    if(room.mode==='knockout'){
      room.roundKills.set(target.id,{id:p.id,name:p.name,team:p.team});
    }else if(!p.back){
      p.streak++;
      if(p.streak>=3){
        const index=Math.min(5,p.streak-3);
        medal=award(p,'spree',spree[index],index+1,['✦','⟫','♜','ϟ','✹','✺'][index]);medal.count=p.streak;
      }
    }
    if(p.multi>=2)medal=award(p,'multi',multi[p.multi],p.multi-1,['','','Ⅱ','Ⅲ','Ⅳ','Ⅴ'][p.multi]);
    return {assists,medal};
  }
  function ace(room,team){
    if(team===null)return;
    const rivals=[...room.roster].filter(([,side])=>side!==team);
    if(rivals.length!==5)return;
    const kills=rivals.map(([id])=>room.roundKills.get(id));
    if(kills.some(k=>!k||k.team!==team))return;
    const distinct=new Set(kills.map(k=>k.id));
    if(distinct.size===1)return award(kills[0],'ace','에이스',6,'♛');
    if(distinct.size===5)return {type:'medal',team,kind:'ace',nick:team?'오렌지 팀':'블루 팀',name:'팀 에이스',tier:6,icon:'✪'};
  }
  const api={resetRound,contribution,control,support,kill,ace};
  if(typeof module==='object')module.exports=api;else root.Awards=api;
})(globalThis);
