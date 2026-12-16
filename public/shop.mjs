const $=id=>document.getElementById(id);
const {gear,items}=globalThis.Match;
const utilityKeys={scope:'F',flux:'G',repair:'H'};
export function createShop(buy){
  const cards=[];
  for(const [i,g] of gear.entries()){
    cards.push(card($('shop-gear'),{id:'gear'+i,index:i,label:g.name,tint:g.color,
      badge:'키 '+(i+1),price:g.cost,stats:g.damage+' 피해 · '+g.range+' m · '+(g.delay/1000)+'초 간격',detail:g.special}));
  }
  for(const [id,item] of Object.entries(items)){
    cards.push(card($('shop-items'),{id,label:item.name,badge:utilityKeys[id],tint:'#8fffc9',
      price:item.cost,stats:item.limit===1?(id==='scope'?'경기 중 계속 사용':'최대 1개 보유'):'최대 '+item.limit+'개 보유',
      detail:item.description,limit:item.limit}));
  }
  function card(parent,product){
    const node=document.createElement('article');node.className='shop-card';
    node.style.setProperty('--item-color',product.tint);
    const tag=document.createElement('kbd');tag.textContent=product.badge;
    const title=document.createElement('h4');title.textContent=product.label;
    const stats=document.createElement('small');stats.textContent=product.stats;
    const detail=document.createElement('p');detail.textContent=product.detail;
    const button=document.createElement('button');
    button.type='button';button.setAttribute('aria-label',product.label+' 구매');
    button.onclick=()=>buy(product.id,product.index);
    node.append(tag,title,stats,detail,button);parent.append(node);
    return {...product,button,node};
  }
  let last='';
  return {
    update(p,busy){
      const hash=[p.coins,p.owned,p.scope,p.flux,p.repair,p.gear,busy].join('/');
      if(hash===last)return;
      last=hash;$('shop-balance').textContent=p.coins;
      for(const c of cards){
        const owned=c.index===undefined?p[c.id]:Number(!!(p.owned&(1<<c.index)));
        const full=owned>=(c.limit??1);
        const equip=c.index!==undefined&&p.gear===c.index;
        c.node.classList.toggle('equipped',equip);
        c.button.textContent=full?(equip?'장착 중':c.index===undefined&&c.limit>1?'보유 '+owned+'/'+c.limit:'보유 중'):
          c.price+' 코인'+(owned?' · '+owned+'/'+c.limit:'');
        c.button.disabled=busy||full||p.coins<c.price;
      }
    }
  };
}
