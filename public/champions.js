(function (root) {
  const keys=['Q','E','C','X'];
  const skill=(name,detail,seconds,style,apply)=>({name,detail,cooldown:seconds*1000,style,apply});
  const champions=[
    {id:'vector',name:'VECTOR',trait:'위상 이동',color:'#59ddff',skills:[
      skill('귀환 표식','6m 돌진. 출발점에 4초간 귀환 표식 설치',7,'dash',a=>{a.anchor();a.dash(6);}),
      skill('위상 귀환','표식이 있으면 즉시 출발점으로 귀환. 3초간 이동 속도 +35%, 1.5초간 받는 피해 40% 감소',11,'buff',a=>{a.recall();a.speed(1.35,3000);a.guard(a.p,.4,1500);}),
      skill('궤도 절단','16m 직선상 첫 상대에게 26 피해. 표식 유지 중 38 피해',9,'beam',a=>a.hit(a.aim(16),a.marked()?38:26)),
      skill('광속 절단','7m 돌진하며 경로의 상대에게 38 피해. 5초간 이동 속도 +45%, 받는 피해 35% 감소',58,'dash',a=>{
        a.dash(7,false,38);a.speed(1.45,5000);a.guard(a.p,.35,5000);
      })
    ]},
    {id:'bastion',name:'BASTION',trait:'충격 반발',color:'#ffc56a',skills:[
      skill('축압 장갑','3초간 피해 45% 감소. 막은 피해를 최대 24까지 저장',11,'guard',a=>a.guard(a.p,.45,3000)),
      skill('압력 방출','저장한 충격을 소비해 반경 5m에 18~42 피해를 주고 최대 2.5m 밀어냄',10,'wave',a=>{
        const power=a.release();for(const q of a.near(5)){a.push(q,2.5);a.hit(q,18+power);}
      }),
      skill('압력 용접','축압량을 소모해 자신 HP 26~50, 6m 내 팀원 HP 16~40 회복',13,'heal',a=>{
        const power=a.release();a.heal(a.p,26+power);for(const q of a.near(6,true))if(q!==a.p)a.heal(q,16+power);
      }),
      skill('성채 강하','반경 8m의 상대에게 24 피해와 밀치기. 자신과 범위 내 팀원은 5초간 받는 피해 55% 감소',66,'guard',a=>{
        for(const q of a.near(8)){a.push(q,3.5);a.hit(q,24);}
        for(const q of a.near(8,true))a.guard(q,.55,5000);
      })
    ]},
    {id:'glacier',name:'GLACIER',trait:'빙정 결정화',color:'#a8cfff',skills:[
      skill('냉각 광선','정면 18m 내 상대에게 18 피해와 2.5초 감속',8,'beam',a=>{
        const q=a.aim(18);a.hit(q,18);a.slow(q,2500);
      }),
      skill('결정 지뢰','발밑에 5초 지속 지뢰 설치. 상대가 5m 안에 들어오면 14 피해와 3초 감속',12,'wave',a=>{
        a.mine();
      }),
      skill('빙정 탈피','주변 4m에 2초 감속을 남기고 4.5m 후퇴. 2초간 받는 피해 40% 감소',9,'dash',a=>{
        for(const q of a.near(4))a.slow(q,2000);
        a.dash(4.5,true);a.guard(a.p,.4,2000);
      }),
      skill('빙하 파쇄','반경 9m에 36 피해와 5초 감속. 이미 감속된 상대는 16 추가 피해',64,'wave',a=>{
        for(const q of a.near(9)){a.hit(q,a.chilled(q)?52:36);a.slow(q,5000);}
      })
    ]},
    {id:'spark',name:'SPARK',trait:'연쇄 방전',color:'#ff8e9c',skills:[
      skill('연쇄 스파크','정면 16m 내 상대에게 20 피해, 5m 안 두 번째 상대에게 12 피해',8,'beam',a=>{
        const q=a.aim(16);
        if(q){a.hit(q,20);a.chain(q,5,12);}
      }),
      skill('회로 재점화','연쇄 스파크를 즉시 재충전하고 4초간 장비 재사용 시간 30% 감소',12,'buff',a=>{a.recharge();a.rapid(4000);}),
      skill('절연 펄스','자신과 7m 내 팀원의 감속·연소 해제, HP 18 회복, 2초간 받는 피해 25% 감소',14,'heal',a=>{
        for(const q of a.near(7,true)){a.heal(q,18);a.cleanse(q);a.guard(q,.25,2000);}
      }),
      skill('천뢰 연결','반경 8m에 42 피해. 범위 밖으로 5m까지 한 번 연쇄해 22 피해. 6초간 장비 재사용 시간 30% 감소',68,'wave',a=>{
        const targets=a.near(8);
        for(const q of targets)a.hit(q,42);
        for(const q of targets)if(a.chain(q,5,22,targets))break;
        a.rapid(6000);
      })
    ]}
  ];
  const get=id=>champions.find(champion=>champion.id===id)||champions[0];
  const api={champions,keys,get,ultDelay:30000};
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.Champions=api;
})(globalThis);
