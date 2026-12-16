(function (root) {
  const keys=['Q','E','C','X'];
  const skill=(name,detail,seconds,style,apply)=>({name,detail,cooldown:seconds*1000,style,apply});
  const champions=[
    {id:'vector',name:'VECTOR',role:'기동',color:'#59ddff',skills:[
      skill('위상 돌진','이동 방향으로 최대 6m 돌진',7,'dash',a=>a.dash(6)),
      skill('가속 회로','3초간 이동 속도 35% 증가',10,'buff',a=>a.speed(1.35,3000)),
      skill('정밀 펄스','정면 16m 내 상대에게 26 피해',9,'beam',a=>a.hit(a.aim(16),26)),
      skill('초과 가속','7m 돌진 후 5초간 이동 45% 증가, 받는 피해 35% 감소',58,'dash',a=>{
        a.dash(7);a.speed(1.45,5000);a.guard(a.p,.35,5000);
      })
    ]},
    {id:'bastion',name:'BASTION',role:'방어',color:'#ffc56a',skills:[
      skill('장갑 전개','3초간 받는 피해 45% 감소',11,'guard',a=>a.guard(a.p,.45,3000)),
      skill('반발 충격파','반경 5m의 상대에게 18 피해를 주고 최대 2.5m 밀어냄',10,'wave',a=>{
        for(const q of a.near(5)){a.push(q,2.5);a.hit(q,18);}
      }),
      skill('현장 수리','자신은 HP 26, 반경 6m의 팀원은 HP 16 회복',13,'heal',a=>{
        a.heal(a.p,26);for(const q of a.near(6,true))if(q!==a.p)a.heal(q,16);
      }),
      skill('요새 전개','자신과 반경 8m 팀원의 받는 피해를 5초간 55% 감소',66,'guard',a=>{
        for(const q of a.near(8,true))a.guard(q,.55,5000);
      })
    ]},
    {id:'glacier',name:'GLACIER',role:'제어',color:'#a8cfff',skills:[
      skill('냉각 광선','정면 18m 내 상대에게 18 피해와 2.5초 감속',8,'beam',a=>{
        const q=a.aim(18);a.hit(q,18);a.slow(q,2500);
      }),
      skill('서리 파동','반경 5m의 상대에게 14 피해와 3초 감속',12,'wave',a=>{
        for(const q of a.near(5)){a.hit(q,14);a.slow(q,3000);}
      }),
      skill('빙결 후퇴','출발점 반경 4m의 상대를 2초 감속시키고 4.5m 후퇴',9,'dash',a=>{
        for(const q of a.near(4))a.slow(q,2000);
        a.dash(4.5,true);
      }),
      skill('백야 폭풍','반경 9m의 상대에게 36 피해와 5초 감속',64,'wave',a=>{
        for(const q of a.near(9)){a.hit(q,36);a.slow(q,5000);}
      })
    ]},
    {id:'spark',name:'SPARK',role:'공격·지원',color:'#ff8e9c',skills:[
      skill('연쇄 스파크','정면 16m 내 상대에게 20 피해, 5m 안 두 번째 상대에게 12 피해',8,'beam',a=>{
        const q=a.aim(16);
        if(q){a.hit(q,20);a.chain(q,5,12);}
      }),
      skill('장비 과충전','4초간 장비 재사용 시간 30% 감소',12,'buff',a=>a.rapid(4000)),
      skill('정화 펄스','자신과 반경 7m 팀원의 HP 18 회복 및 감속·연소 해제',14,'heal',a=>{
        for(const q of a.near(7,true)){a.heal(q,18);a.cleanse(q);}
      }),
      skill('아크 폭풍','반경 8m의 상대에게 42 피해. 자신은 6초간 장비 재사용 시간 30% 감소',68,'wave',a=>{
        for(const q of a.near(8))a.hit(q,42);
        a.rapid(6000);
      })
    ]}
  ];
  const get=id=>champions.find(champion=>champion.id===id)||champions[0];
  const api={champions,keys,get,ultDelay:30000};
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.Champions=api;
})(globalThis);
