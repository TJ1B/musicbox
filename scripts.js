'use strict';
const $ = id => document.getElementById(id);
const icons = {
  x:'<path d="m6 6 12 12M6 18 18 6"/>',
  check:'<path d="m4 12 5 5L20 6"/>',
  copy:'<rect x="8" y="8" width="13" height="13" rx="2.5"/><path d="M15.5 5V4a2 2 0 0 0-2-2H5a3 3 0 0 0-3 3v8.5a2 2 0 0 0 2 2h1"/>',
  search:'<circle cx="10.4" cy="10.4" r="7.3"/><path d="m16 16 5 5"/>',
  dice:'<rect x="3" y="3" width="18" height="18" rx="4"/><path stroke-width="3" d="M8 8h.01M16 8h.01M12 12h.01M8 16h.01M16 16h.01"/>',
  sort:'<path d="M7 19V4L3 8m14-4v15l4-4"/>',asc:'<path d="M12 20V4l-6 6m6-6 6 6"/>',
  desc:'<path d="M12 4v16l-6-6m6 6 6-6"/>',down:'<path d="m6 9 6 6 6-6"/>',
};
function icon(name){
  if(name==='wave')return '<svg viewBox="0 0 68 30" aria-hidden="true"><path opacity=".35" d="M2 15h9M17 13v4M23 11v8"/><path opacity=".72" d="M29 14v2M35 9v12M41 3v24"/><path d="M47 7v16M53 12v6M59 9v12M65 14v2"/></svg>';
  return '<svg viewBox="0 0 24 24" aria-hidden="true">'+icons[name]+'</svg>';
}
document.querySelectorAll('[data-i]').forEach(i=>i.innerHTML=icon(i.dataset.i));
function element(tag,content,cls){
  const node=document.createElement(tag);
  if(content!==undefined) node.textContent=content;
  if(cls) node.className=cls;
  return node;
}
function button(label,action,symbol){
  const b=element('button');
  b.title=label;b.setAttribute('aria-label',label);b.onclick=action;
  if(symbol)b.innerHTML=icon(symbol);
  return b;
}
function showToast(text){
  clearTimeout(showToast.timer);
  $('toast').textContent=text;$('toast').hidden=false;
  showToast.timer=setTimeout(()=>$('toast').hidden=true,2050);
}
async function copy(song){
  const value=song.songName;
  try{await navigator.clipboard.writeText(value)}
  catch{
    const prev=document.activeElement,area=element('textarea');
    area.value=value;area.style.cssText='position:fixed;top:0;left:0;opacity:0';
    document.body.append(area);area.select();
    let ok=false;
    try{ok=document.execCommand('copy')}catch{}
    area.remove();prev?.focus({preventScroll:true});
    if(!ok){
      const field=$('manual').querySelector('input');
      field.value=value;$('manual').showModal();field.select();return;
    }
  }
  showToast('已复制《'+value+'》');
}

const collator=new Intl.Collator('zh-CN-u-co-pinyin',{numeric:true,sensitivity:'base'});
const normalize=s=>s.normalize('NFKC').toLowerCase().replace(/\s+/g,'');
const filters={singerName:'',language:''};
const labels={singerName:'歌手',language:'语言'};
let all=[],shown=[],sort='',ascending=true,pick=null;
let openKey='',choices=[],activeIndex=-1;
const menu=$('menu'),list=$('options'),match=$('match'),viewport=$('viewport');

function currentSearch(){
  return $('search').value.trim().split(/\s+/).map(normalize).filter(Boolean);
}
function filterSongs(except=''){
  const terms=currentSearch();
  return all.filter(song=>
    (except==='singerName'||!filters.singerName||song.singerName===filters.singerName)&&
    (except==='language'||!filters.language||song.language===filters.language)&&
    terms.every(t=>song.text.includes(t)));
}
function updateTrigger(key){
  const trigger=$(key), value=filters[key];
  trigger.firstElementChild.textContent=value||'全部';
  trigger.classList.toggle('active',!!value);
  trigger.title=labels[key]+'：'+(value||'全部');
  trigger.setAttribute('aria-label',trigger.title);
}
function closeMenu(restoreFocus=false){
  if(!openKey)return;
  const trigger=$(openKey);
  trigger.setAttribute('aria-expanded','false');
  menu.hidden=true;openKey='';
  list.removeAttribute('aria-activedescendant');
  match.removeAttribute('aria-activedescendant');
  if(restoreFocus)trigger.focus({preventScroll:true});
}
function moveTo(index,scroll=true){
  const old=list.children[activeIndex];
  if(old)old.classList.remove('current');
  const target=openKey==='singerName'&&document.activeElement!==list?match:list;
  (target===match?list:match).removeAttribute('aria-activedescendant');
  if(!choices.length){
    activeIndex=-1;target.removeAttribute('aria-activedescendant');return;
  }
  activeIndex=Math.max(0,Math.min(index,choices.length-1));
  const item=list.children[activeIndex];
  item.classList.add('current');
  target.setAttribute('aria-activedescendant',item.id);
  if(scroll){
    const y=item.offsetTop-list.offsetTop;
    if(y<list.scrollTop)list.scrollTop=y;
    else if(y+item.offsetHeight>list.scrollTop+list.clientHeight)
      list.scrollTop=y+item.offsetHeight-list.clientHeight;
  }
}
function choose(value){
  filters[openKey]=value;
  closeMenu(true);render();
}
function drawChoices(){
  const q=normalize(match.value);
  const available=filterSongs(openKey);
  const counts=new Map();
  for(const song of available)counts.set(song[openKey],(counts.get(song[openKey])||0)+1);
  const names=Array.from(counts.keys());
  if(filters[openKey]&&!counts.has(filters[openKey]))names.push(filters[openKey]);
  names.sort(collator.compare);
  choices=q?names.filter(v=>normalize(v).includes(q)):['',...names];
  list.replaceChildren();
  activeIndex=-1;
  choices.forEach((v,i)=>{
    const row=element('div',undefined,'choice');
    row.id='choice-'+i;
    row.setAttribute('role','option');
    row.setAttribute('aria-selected',String(filters[openKey]===v));
    const check=element('i');check.innerHTML=icon('check');
    row.append(element('span',v||'全部'+labels[openKey]),element('small',v?(counts.get(v)||0):available.length),check);
    row.onclick=()=>choose(v);
    row.onpointermove=e=>{if(e.pointerType==='mouse'&&activeIndex!==i)moveTo(i,false)};
    list.append(row);
  });
  $('noMatch').hidden=!!choices.length;
  list.scrollTop=0;
  moveTo(q?choices.findIndex(v=>normalize(v)===q):choices.indexOf(filters[openKey]));
}
const compactScreen=()=>window.matchMedia('(max-width:720px), (pointer:coarse), (max-height:500px)').matches;

// Keep both the search input and the list in the visual viewport when the keyboard opens.
function menuLayout(box,t,view,width,language,compact){
  const gap=8;
  const preferredX=language?t.right-width:t.left;
  const minX=Math.max(box.left+gap,view.left+gap);
  const maxX=Math.min(box.right-gap,view.left+view.width-gap)-width;
  const x=Math.max(minX,Math.min(preferredX,maxX));
  const below=t.bottom+7;
  let y=below;
  let height=Math.min(352,box.bottom-below-10);
  if(compact){
    const upper=view.top+gap;
    const lower=view.top+view.height-gap;
    const available=Math.max(1,lower-upper);
    const ideal=language?196:352;
    const minimum=language?150:205;
    height=Math.min(available,ideal);
    if(lower-below>=minimum){
      height=Math.min(height,lower-below);
    }else if(t.top-7-upper>=height){
      y=t.top-7-height;
    }else{
      // A short landscape screen can have less space than the list on either side.
      height=Math.min(height,Math.max(minimum,lower-below));
      y=lower-height;
    }
    y=Math.max(upper,Math.min(y,lower-height));
  }
  return {top:y-box.top-1,left:x-box.left-1,height};
}
function placeMenu(){
  if(!openKey)return;
  const box=$('panel').getBoundingClientRect(),t=$(openKey).getBoundingClientRect();
  const vv=window.visualViewport;
  const view={top:vv?.offsetTop||0,left:vv?.offsetLeft||0,
              height:vv?.height||window.innerHeight,width:vv?.width||window.innerWidth};
  const compact=compactScreen();
  menu.classList.toggle('tight',compact&&view.height<155);
  menu.style.maxWidth=compact?Math.max(1,view.width-16)+'px':'';
  const layout=menuLayout(box,t,view,menu.offsetWidth,openKey==='language',compact);
  menu.style.left=layout.left+'px';
  menu.style.top=layout.top+'px';
  menu.style.maxHeight=layout.height+'px';
}
function toggleMenu(key,touch=false){

  const wasOpen=openKey===key;
  closeMenu();
  if(wasOpen)return;
  openKey=key;
  const artists=key==='singerName';
  $(key).setAttribute('aria-expanded','true');
  $('lookup').hidden=!artists;
  menu.classList.toggle('compact',!artists);
  menu.hidden=false;
  match.value='';
  list.setAttribute('aria-label',labels[key]+'筛选');
  placeMenu();
  (artists&&!touch?match:list).focus({preventScroll:true});
  drawChoices();
  if(!compactScreen())menu.scrollIntoView({block:'nearest'});
}
for(const key of Object.keys(filters)){
  $(key).onclick=e=>toggleMenu(key,compactScreen()&&(e.pointerType==='touch'||e.detail!==0));
  $(key).onkeydown=e=>{
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){
      e.preventDefault();
      if(!openKey)toggleMenu(key);
      if(e.key==='ArrowUp')moveTo(choices.length-1);
    }
  };
}
$('dismissMenu').onclick=()=>closeMenu(true);
match.onfocus=()=>{if(activeIndex>=0)moveTo(activeIndex)};
match.oninput=drawChoices;
menu.onkeydown=e=>{
  if(e.isComposing||e.keyCode===229||!openKey)return;
  if(e.key==='Tab'){closeMenu(true);return}
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeMenu(true);return}
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
    e.preventDefault();moveTo(activeIndex+(e.key==='ArrowDown'?1:-1));
  }else if(e.key==='Enter'||(e.key===' '&&openKey==='language')){
    e.preventDefault();if(activeIndex>=0)choose(choices[activeIndex]);
  }else if(openKey==='language'&&(e.key==='Home'||e.key==='End')){
    e.preventDefault();moveTo(e.key==='Home'?0:choices.length-1);
  }
};
document.addEventListener('pointerdown',e=>{
  if(openKey&&!menu.contains(e.target)&&!$(openKey).contains(e.target))closeMenu();
});
function adjustMenu(){
  if(!openKey)return;
  placeMenu();
  if(activeIndex>=0)moveTo(activeIndex);
}
window.addEventListener('resize',adjustMenu);
window.visualViewport?.addEventListener('resize',adjustMenu);
window.visualViewport?.addEventListener('scroll',placeMenu);
window.addEventListener('scroll',()=>{
  if(!openKey||!compactScreen())return;
  const anchor=$(openKey).getBoundingClientRect();
  if(document.activeElement!==match && (anchor.bottom<0||anchor.top>window.innerHeight)){
    closeMenu();return;
  }
  placeMenu();
},{passive:true});

function render(){
  pick=null;$('result').hidden=true;
  shown=filterSongs();
  if(sort)shown.sort((a,b)=>(ascending?1:-1)*collator.compare(a[sort],b[sort])||collator.compare(a.songName,b.songName));
  $('pick').disabled=!shown.length;
  $('clear').hidden=!$('search').value;
  document.querySelector('kbd').hidden=!$('clear').hidden;
  const filtered=!!(currentSearch().length||filters.singerName||filters.language);
  $('reset').hidden=!filtered;
  $('count').textContent=filtered?'匹配 '+shown.length+' / '+all.length+' 首':'总收录曲目数量：'+all.length;
  $('empty').hidden=!!shown.length;
  $('empty').textContent='没有匹配的歌曲，请更换关键词或重置筛选。';
  for(const key of Object.keys(filters))updateTrigger(key);
  for(const b of document.querySelectorAll('[data-sort]')){
    const on=b.dataset.sort===sort,head=b.closest('th');
    if(on)head.setAttribute('aria-sort',ascending?'ascending':'descending');
    else head.removeAttribute('aria-sort');
    b.querySelector('i').innerHTML=icon(on?(ascending?'asc':'desc'):'sort');
  }
  const fragment=document.createDocumentFragment();
  for(const song of shown){
    const row=element('tr');
    const title=button('复制歌名 '+song.songName,()=>copy(song));
    title.className='songname';
    const symbol=element('i');symbol.innerHTML=icon('copy');
    title.append(element('span',song.songName),symbol);
    row.insertCell().append(title);
    row.insertCell().textContent=song.singerName;
    row.insertCell().textContent=song.language;
    fragment.append(row);
  }
  $('rows').replaceChildren(fragment);viewport.scrollTop=0;
}
$('search').oninput=render;
$('search').onkeydown=e=>{
  if(e.key==='Enter'&&!e.isComposing&&e.keyCode!==229){
    e.preventDefault();
    $('search').blur();
  }
};
$('clear').onclick=()=>{$('search').value='';render();$('search').focus()};
$('reset').onclick=()=>{
  $('search').value=filters.singerName=filters.language='';render();$('search').focus({preventScroll:true});
};
document.querySelectorAll('[data-sort]').forEach(b=>b.onclick=()=>{
  ascending=sort!==b.dataset.sort||!ascending;sort=b.dataset.sort;render();
});
$('pick').onclick=()=>{
  if(!shown.length)return;
  const pool=shown.length>1?shown.filter(s=>s!==pick):shown;
  pick=pool[Math.floor(Math.random()*pool.length)];
  const row=$('rows').rows[shown.indexOf(pick)];
  $('rows').querySelector('.marked')?.classList.remove('marked');
  row.classList.add('marked');
  const rowBox=row.getBoundingClientRect(),container=viewport.getBoundingClientRect();
  const heading=document.querySelector('thead').getBoundingClientRect().height;
  viewport.scrollTop+=rowBox.top-container.top-(viewport.clientHeight+heading-rowBox.height)/2;
  $('picked').textContent=pick.songName+' · '+pick.singerName;
  $('result').hidden=false;$('result').title='复制歌名 '+pick.songName;
};
$('result').onclick=()=>pick&&copy(pick);
document.addEventListener('keydown',e=>{
  if(e.isComposing||e.metaKey||e.altKey||e.ctrlKey||$('manual').open||openKey)return;
  if(e.key==='Escape'&&e.target===$('search'))$('clear').click();
  if(e.key==='/'&&!e.target.matches('input,textarea')){
    e.preventDefault();$('search').focus();$('search').select();
  }
});
const cities=[['北京','Asia/Shanghai'],['纽约','America/New_York'],['旧金山','America/Los_Angeles'],['巴黎','Europe/Paris'],['伦敦','Europe/London'],['东京','Asia/Tokyo']].map(([city,timeZone])=>
  [city,new Intl.DateTimeFormat('en-GB',{timeZone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})]);
function updateTimes(now=new Date()){
  let base;
  $('times').replaceChildren();
  cities.forEach(([city,fmt],i)=>{
    const p=Object.fromEntries(fmt.formatToParts(now).map(item=>[item.type,item.value]));
    const date=Date.UTC(+p.year,p.month-1,+p.day);
    const value=p.hour+':'+p.minute;
    if(i===0)base=date;
    const item=element('div',undefined,'city');
    const diff=element('small',date===base?'':date<base?'−1':'+1');
    if(date!==base)diff.title=date<base?'比北京早一天':'比北京晚一天';
    item.append(element('span',city),diff,element('b',value));
    $('times').append(item);
  });
}
function tick(){updateTimes();setTimeout(tick,60100-Date.now()%60000)}
async function load(){
  $('pick').disabled=true;
  try{
    const bundled=$('catalog');
    let data;
    if(bundled?.textContent && (bundled.hasAttribute('data-offline') || location.protocol==='file:'))data=JSON.parse(bundled.textContent);
    else{
      const response=await fetch('./songs.json');
      if(!response.ok)throw Error('歌曲数据不可用');
      data=await response.json();
    }
    const known=new Set();
    for(const s of data){
      const key=JSON.stringify([s.songName,s.singerName,s.language]);
      if(known.has(key))continue;
      known.add(key);
      all.push({...s,text:normalize(s.songName)+' '+normalize(s.singerName)});
    }
    for(const key of Object.keys(filters))$(key).disabled=false;
    render();
  }catch(error){
    $('empty').hidden=false;$('empty').textContent='歌单加载失败，请刷新页面重试。';
    console.error(error);
  }
}
tick();load();
