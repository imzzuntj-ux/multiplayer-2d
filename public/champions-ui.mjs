const $=id=>document.getElementById(id);
const {champions,keys,get}=globalThis.Champions;
const preference='afterlight.champion';

export function championUI(){
  let picked=champions[0].id;
  try{picked=get(localStorage.getItem(preference)).id;}catch{}
  const dialog=$('champion-select'),cards=[];
  for(const champion of champions){
    const card=document.createElement('button');
    card.type='button';
    card.className='champion-card';
    card.style.setProperty('--champion',champion.color);
    const name=document.createElement('strong');
    const role=document.createElement('span');
    name.textContent=champion.name;role.textContent=champion.trait;
    card.append(name,role);
    card.onclick=()=>{
      picked=champion.id;
      try{localStorage.setItem(preference,picked);}catch{}
      paint();
    };
    cards.push(card);$('champion-cards').append(card);
  }
  function paint(){
    const c=get(picked);
    dialog.style.setProperty('--champion',c.color);
    $('champion-edit').style.setProperty('--champion',c.color);
    $('champion-name').textContent=c.name;
    $('champion-role').textContent=c.trait;
    $('champion-title').textContent=c.name;
    cards.forEach((card,i)=>card.setAttribute('aria-pressed',champions[i].id===picked));
    $('champion-detail').replaceChildren(...c.skills.map((skill,i)=>{
      const row=document.createElement('li');
      if(i===3)row.className='ultimate';
      const key=document.createElement('kbd'),copy=document.createElement('div'),name=document.createElement('strong');
      const description=document.createElement('p');
      key.textContent=keys[i];name.textContent=skill.name+(i===3?' · 궁극기':'');
      description.textContent=skill.detail+' · '+skill.cooldown/1000+'초';
      copy.append(name,description);row.append(key,copy);
      return row;
    }));
  }
  $('champion-edit').onclick=()=>dialog.showModal();
  paint();

  const slots=keys.map((key,i)=>{
    const el=document.createElement('div'),kbd=document.createElement('kbd');
    const time=document.createElement('small');
    el.className='ability-slot'+(i===3?' ultimate':'');
    kbd.textContent=key;el.append(kbd,time);$('skill-slots').append(el);
    return {el,time};
  });
  let lastChampion='';
  function hud(p,elapsed,ready){
    const c=get(p.champion);
    if(lastChampion!==c.id){
      lastChampion=c.id;
      $('skill-slots').style.setProperty('--champion',c.color);
    }
    for(const [i,slot] of slots.entries()){
      const left=Math.max(0,p.skillCool[i]-elapsed);
      slot.el.classList.toggle('charging',!!left||!ready);
      slot.time.textContent=left?Math.ceil(left/1000)+'초':'';
    }
  }
  return {selected:()=>picked,hud};
}
