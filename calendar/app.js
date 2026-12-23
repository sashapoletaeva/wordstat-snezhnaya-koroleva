// Старая ссылка на GitHub ведёт на новый адрес.
if(location.hostname==='sashapoletaeva.github.io')location.replace('https://volna-influence.ru/sq');
'use strict';
const $=q=>document.querySelector(q),esc=s=>String(s??'').replace(/[<>"'&]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let projects,owner=false,admin=true,active='sq',p,month,mode='plan',view='wave',timer,busy=false;
const pages=location.origin==='https://sashapoletaeva.github.io';
const apiRoot=pages?'https://cy641608.tw1.ru/volna/':new URL('.',location.href).href;
let sessionKey='';
async function api(action,data={}){
 const headers={'X-Volna':'1','Content-Type':'application/json'};
 if(pages&&sessionKey&&action!=='login')headers['X-Volna-Session']=sessionKey;
 const res=await fetch(apiRoot+'api.php?do='+action,{method:'POST',headers,credentials:pages?'omit':'same-origin',redirect:'error',body:JSON.stringify({id:active,...data})});
 if(pages&&res.ok&&action==='login'){
  sessionKey=res.headers.get('X-Volna-Session');
  if(!sessionKey)throw Error('Не удалось открыть сессию. Перезагрузите страницу.');
 }
 if(res.ok){const scope=res.headers.get('X-Volna-Scope');if(scope){admin=scope!=='project';owner=scope==='admin'}}
 if(res.status===401||action==='logout')sessionKey='';
 if(res.ok&&action==='public')return res.arrayBuffer();
 const out=await res.json().catch(()=>({error:'Сервер не ответил. Повторите попытку.'}));
 if(!res.ok||out.error){if(res.status===401){$('#gate').hidden=false;$('#root').hidden=true;$('#modal').close()}throw Error(out.error||'Ошибка сервера')}return out
}
function notice(msg){clearTimeout(timer);$('#toast').textContent=msg;timer=setTimeout(()=>$('#toast').textContent='',5200)}
async function start(pw){
 if(pages&&!pw)return;
 try{projects=await api(pw?'login':'load',pw?{pw}:{});$('#pw').value='';$('#gate').hidden=true;$('#root').hidden=false;choose(projects.sq?'sq':Object.keys(projects)[0]??'',true);refreshMarket()}
 catch(e){if(pw||!e.message.includes('Войдите'))$('#error').textContent=e.message}
}
let registering=false;
$('#regtoggle').onclick=()=>{
 registering=!registering;$('#error').textContent='';$('#regfields').hidden=!registering;
 $('#pwlabel').textContent=registering?'Придумайте пароль · не короче 10 символов':'Пароль';
 $('#pw').autocomplete=registering?'new-password':'current-password';
 $('#login .blue').firstChild.textContent=registering?'Создать календарь ':'Войти в календарь ';
 $('#regtoggle').textContent=registering?'У меня уже есть пароль':'Создать календарь';
};
$('#login').onsubmit=async e=>{e.preventDefault();$('#error').textContent='';const buttons=document.querySelectorAll('#login button');buttons.forEach(b=>b.disabled=true);
 try{const pw=$('#pw').value;
  if(registering){await api('register',{name:$('#regname').value,owner:$('#regowner').value,pw});$('#regtoggle').onclick()}
  await start(pw)
 }catch(e){$('#error').textContent=e.message}
 buttons.forEach(b=>b.disabled=false)};

const tiers=['Крупные','Средние','Малые','Без прогноза'],roles=['Знакомство','Выбор','Покупка','Уточнить'],colors=['#2154fa','#008c7d','#e65734','#7a849a'];
const tier=x=>!x.v?3:x.v>=250000?0:x.v>=50000?1:2,fmt=n=>Math.round(n).toLocaleString('ru-RU'),short=n=>n>=1e6?(n/1e6).toLocaleString('ru',{maximumFractionDigits:2})+' млн':n>=1000?(n/1000).toLocaleString('ru',{maximumFractionDigits:1})+' тыс.':fmt(n);
const pad=n=>String(n).padStart(2,'0'),dateLabel=d=>d?d.slice(8)+'.'+d.slice(5,7):'Без даты',monthLabel=m=>new Date(m+'-01T12:00:00').toLocaleString('ru',{month:'long',year:'numeric'}).replace(' г.','').replace(/^./,s=>s.toUpperCase()),moscowDate=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Moscow'}),today=()=>moscowDate.format(new Date());
const months=()=>[...new Set(p.rows.map(x=>x.month))].sort();
const rows=()=>p.rows.filter(x=>x.month===month&&(!x.extra||mode==='suggest'));
const earliestDay=()=>today()>day(1)?today():day(1);
const published=x=>!!(x.done&&!x.check&&x.d&&x.d<=today());
function planEnd(x){
 if(x.d)return x.d;
 // A planning window can expire, but it never proves publication.
 const a=(x.note||'').trim().match(/^(\d{1,2})\s*[-–—\/]\s*(\d{1,2})\s+(января|февраля|марта|апреля|мая|июня|июля|августа|сентября|октября|ноября|декабря)(?:\s+(20\d\d))?$/i);
 if(!a||+a[1]>+a[2]||+a[1]<1)return '';
 const m=mFrom(a[3]+(a[4]||''),x.month);
 return parseDate(m+'-'+pad(a[2]),m.slice(0,4))
}
function needsFact(x){
 if(published(x)||x.draft||x.extra)return false;
 const limit=planEnd(x)||p.moves[x.id];
 return !!(x.check||x.done||x.month<today().slice(0,7)||limit&&limit<today())
}
const canMove=x=>!x.done&&!x.check&&!needsFact(x)&&x.month>=today().slice(0,7);
const validMove=x=>canMove(x)&&p.moves[x.id]>=today()&&p.moves[x.id].slice(0,7)===x.month?p.moves[x.id]:'';
function proposed(x){
 if(published(x))return x.d;
 if(!canMove(x))return '';
 return validMove(x)||(x.d>=today()?x.d:'')
}
const dateOf=x=>mode==='suggest'?proposed(x):x.d||'';
const waitingForDate=x=>canMove(x)&&!dateOf(x);
const status=x=>published(x)?'Вышло':needsFact(x)?'Сверить факт':x.extra?'Кандидат':x.draft?'Черновик':!dateOf(x)?'Без даты':'План';
const factList=()=>rows().filter(needsFact).sort((a,b)=>(planEnd(b)||p.moves[b.id]||'').localeCompare(planEnd(a)||p.moves[a.id]||'')||b.v-a.v);
const factHint=x=>x.check||x.done?'Сверьте статус и дату факта в таблице блогеров.': 'Уточните, вышла ли публикация. Если да, отметьте статус и дату факта в таблице блогеров. Если нет, согласуйте новую дату и обновите план в таблице блогеров.';
let renderedOn='';
const fv=x=>Number.isFinite(p.fact?.[x.id])?p.fact[x.id]:x.v,sum=l=>l.reduce((s,x)=>s+fv(x),0),nDays=()=>new Date(+month.slice(0,4),+month.slice(5),0).getDate(),day=d=>month+'-'+pad(d);
const opts=(list,x)=>list.map(([id,n])=>'<option value="'+esc(id)+'" '+(id===x?'selected':'')+'>'+esc(n)+'</option>').join('');
const btn=(a,t,c='')=>'<button class="'+c+'" data-a="'+esc(a)+'">'+t+'</button>',dot=(i)=>'<i class="sw" style="--c:'+colors[i]+'"></i>';
const aliases={nov:['2026-11','plan'],dec:['2026-12','plan'],decp:['2026-12','suggest'],jan:['2027-01','suggest']};
function fromAddress(){
 const hash=location.hash.slice(1)||(pages?'decp':'');
 const route=Object.hasOwn(aliases,hash)&&aliases[hash];
 if(!route||!months().includes(route[0]))return;
 [month,mode]=route;
}
function reflectAddress(){
 const tag=active==='sq'&&Object.keys(aliases).find(k=>aliases[k][0]===month&&aliases[k][1]===mode);
 const hash=tag?'#'+tag:'';
 if(hash!==location.hash)history.replaceState(null,'',location.pathname+location.search+hash);
}
window.addEventListener('hashchange',()=>{
 if(!p||$('#root').hidden||active!=='sq')return;
 $('#modal').close();focusMove=null;scrollLeft=0;view='wave';fromAddress();render();
});
function choose(id,initial=false){focusMove=null;scrollLeft=0;undoState=null;active=id;p=projects[id];if(p)p.moves??={};month=!p?.rows.length||months().includes(today().slice(0,7))?today().slice(0,7):months().at(-1);mode='plan';if(initial&&id==='sq')fromAddress();render();checkPending().catch(()=>{})}
function openBox(title,body){let m=$('#modal');m.innerHTML='<header><h2>'+esc(title)+'</h2><button aria-label="Закрыть" data-a="close">×</button></header><section>'+body+'</section>';if(!m.open)m.showModal();m.scrollTop=0}
async function save(next,msg='Изменения сохранены',id=active){
 if(busy)throw Error('Сохранение уже идёт');busy=true;
 try{const r=await api('save',{id,project:next});next.version=r.version;projects[id]=next;$('#modal').close();if(id!==active||!next.rows.some(x=>x.month===month)){choose(id)}else{p=next;render()}notice(msg)}
 finally{busy=false}
}
function warn(l){
 let out=[];for(let i=1;i<=nDays();i++){
 if(day(i)<today())continue;
 const xs=l.filter(x=>dateOf(x)===day(i)&&!needsFact(x));
 if(!xs.some(canMove))continue;
 const b=xs.filter(x=>tier(x)===0);
 if(b.length>1&&b.some(canMove))out.push([i,'Два крупных выхода в один день',xs]);
 else if(b.length&&xs.some(x=>tier(x)===2&&(canMove(x)||b.some(canMove))))out.push([i,'Крупные и малые выходят вместе',xs])
 }return out
}
function chip(x){const i=tier(x);return '<button class="event '+(published(x)?'done ':'')+(dateOf(x)!==x.d?'moved ':'')+'" data-a="item:'+x.id+'" draggable="'+canMove(x)+'" style="--c:'+colors[i]+'" title="'+esc(x.n+' · '+x.pl+' · '+status(x)+' · '+(x.v?fmt(x.v):'нет прогноза'))+'">'+(published(x)?'✓ ':needsFact(x)?'? ':'')+esc(x.n)+'</button>'}
function calendar(l){
 const count=nDays(),first=(new Date(month+'-01T12:00:00').getDay()+6)%7,max=Math.max(1,...Array.from({length:count},(_,i)=>sum(l.filter(x=>dateOf(x)===day(i+1)))));
 let html='<div class="grid">'+['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(d=>'<div class="weekday">'+d+'</div>').join('');
 for(let i=1-first;i<=Math.ceil((first+count)/7)*7-first;i++){
 if(i<1||i>count){html+='<div class="blank"></div>';continue}
 let d=day(i),list=l.filter(x=>dateOf(x)===d).sort((a,b)=>fv(b)-fv(a)),v=sum(list);
 html+='<div class="day '+(d===today()?'now':'')+'" data-day="'+d+'"><div class="daytop"><b>'+i+'</b><small>'+(v?short(v):'')+'</small></div>'+(v?'<div class="volume" style="width:'+100*v/max+'%"></div>':'')+list.map(chip).join('')+'</div>'
 }return html+'</div>'
}
function listing(l){return '<div class="list">'+[...l].sort((a,b)=>(dateOf(a)||'9').localeCompare(dateOf(b)||'9')).map(x=>'<button class="record" data-a="item:'+x.id+'"><b>'+dateLabel(dateOf(x))+'</b><span>'+dot(tier(x))+esc(x.n)+'</span><small>'+esc(x.pl)+'</small><span>'+(x.v?fmt(x.v):'—')+'</span><small>'+status(x)+'</small></button>').join('')+'</div>'}
function emptyProject(){
 $('#root').innerHTML='<nav><div class="wrap"><span class="brand"><img src="shushuki/volna.svg" alt="Volna Influence" width="126" height="45"></span><div class="actions">'+btn('help','Как пользоваться','bare')+(owner?btn('adminpanel','Админка'):'')+(admin?btn('import','＋ План','blue'):'')+btn('logout','Выйти','bare')+'</div></div></nav>'+
 '<div class="wrap page">'+(p?'<div class="line"><select class="name" aria-label="Проект" id="project">'+opts(Object.entries(projects).map(([id,o])=>[id,o.name]),active)+'</select></div><div class="advice"><h3>Загрузите таблицу блогеров</h3><p>Нужны столбцы «Блогер», «Дата выхода ПЛАН» или «Дата» и «Прогноз просмотров». Подойдёт ссылка на Google Таблицу, файл XLSX или CSV.</p><div class="actions">'+btn('source','Загрузить таблицу','blue')+btn('help','Как это сделать')+'</div></div>':'<div class="advice"><h3>Пока нет ни одного календаря</h3></div>')+'</div>';
 if(p)$('#project').onchange=e=>choose(e.target.value);
}
function render(){
 renderedOn=today();reflectAddress();
 if(!p)return emptyProject();
 if(!p.rows.length)return emptyProject();
 let l=rows(),waiting=l.filter(waitingForDate),needs=factList(),alerts=warn(l),done=l.filter(published),planned=l.filter(x=>dateOf(x)&&!needsFact(x)&&!published(x)),draft=l.every(x=>x.draft);
 $('#root').innerHTML='<nav><div class="wrap"><span class="brand"><img src="shushuki/volna.svg" alt="Volna Influence" width="126" height="45"></span><div class="actions">'+btn('help','Как пользоваться','bare')+btn('source','Источники')+(owner?btn('adminpanel','Админка'):'')+(admin?btn('import','＋ План','blue'):'')+btn('logout','Выйти','bare')+'</div></div></nav>'+
 '<div class="wrap page"><div class="line"><select class="name" aria-label="Проект" id="project">'+opts(Object.entries(projects).map(([id,o])=>[id,o.name]),active)+'</select><div class="actions">'+btn('brief','Бриф и сценарии')+(active==='sq'?btn('sales','Товары и продажи'):'')+btn('status','Сводка за месяц')+(admin&&active==='sq'?btn('autosync','Автообновление'):'')+btn('csv','Скачать CSV ↓')+'</div></div>'+
 '<details class="idea"><summary>Планируем размещения волнами: с паузами реклама продаёт лучше, чем в один день. <strong>О подходе</strong></summary>'+method+'</details>'+
 '<div class="board"><div class="line tools">'+tabs()+'<div class="actions"><select class="modepick" id="view" aria-label="Вид">'+opts([['wave','Кружки'],['grid','Календарь'],['list','Список']],view)+'</select>'+(l.some(canMove)&&(draft||active!=='sq')?btn('auto','Собрать волну','blue'):'')+'</div></div>'+
 '<div class="metrics">'+(draft?'<b>Черновик · '+l.length+' '+plural(l.length,'слот','слота','слотов')+'</b>':'<b>Вышло '+done.length+' из '+l.filter(x=>!x.extra).length+'</b>')+'<span>Впереди <b>'+planned.filter(x=>!x.extra).length+'</b>'+(planned.some(x=>x.extra)?' + '+planned.filter(x=>x.extra).length+' '+plural(planned.filter(x=>x.extra).length,'кандидат','кандидата','кандидатов'):'')+' · прогноз просмотров <b>'+short(sum(planned))+'</b>'+(done.some(x=>Number.isFinite(p.fact?.[x.id]))?' · факт <b>'+short(sum(done))+'</b>':'')+'</span>'+btn('waiting','Без даты · '+waiting.length)+(needs.length?btn('facts','Сверить факт · '+needs.length,'att'):'')+(alerts.length?btn('review','В один день · '+alerts.length,'att'):'')+(mode==='suggest'&&l.some(moved)?btn('reset','Сбросить переносы'):'')+'</div>'+
 (view==='wave'?waves(l):view==='grid'?calendar(l):listing(mode==='suggest'?l.filter(x=>!needsFact(x)):l))+
 (view==='wave'&&waiting.length?'<div class="tray"><small>Без даты</small>'+waiting.map(x=>btn('item:'+x.id,dot(tier(x))+esc(mini(x)))).join('')+'</div>':'')+
 '<div class="line foot"><div>'+(view==='wave'&&l.some(canMove)?'Нажмите на волну для брифа. Переносить можно с '+dateLabel(earliestDay())+'.':tiers.map((t,i)=>l.some(x=>tier(x)===i)?dot(i)+t:'').join(''))+'</div><small>'+(view==='wave'?'Размер — прогноз · ✓ факт · ? сверить'+(mode==='suggest'?' · контур — перенос · пунктир — кандидат':''):'✓ Вышло · Сумма за день — прогноз просмотров')+'</small></div></div>'+recommendations()+
 '<div class="line below"><button data-a="source" class="bare">'+esc(p.stamp)+' ↗</button>'+'</div></div>';
 $('#project').onchange=e=>choose(e.target.value);$('#month').onchange=e=>{month=e.target.value;mode=active==='sq'&&month==='2027-01'?'suggest':'plan';focusMove=null;scrollLeft=0;render()};
 $('#view').onchange=e=>{view=e.target.value;render()};attachWaves();
 document.querySelectorAll('.event[draggable=true]').forEach(el=>el.ondragstart=e=>e.dataTransfer.setData('text/plain',el.dataset.a.slice(5)));
 document.querySelectorAll('.day').forEach(el=>{el.ondragover=e=>{if(el.dataset.day<today())return;e.preventDefault();el.classList.add('over')};el.ondragleave=()=>el.classList.remove('over');el.ondrop=e=>{e.preventDefault();el.classList.remove('over');const x=l.find(x=>x.id===e.dataTransfer.getData('text/plain'));if(x&&canMove(x)&&el.dataset.day>=today())item(x,el.dataset.day)}})
}
function item(x,d){
 let i=tier(x);openBox(x.n,'<p>'+dot(i)+tiers[i]+' · '+esc(x.pl||'Площадка не задана')+' · '+status(x)+'</p><h3>'+(x.v?fmt(x.v)+' просмотров по прогнозу':'Прогноз пока не указан')+'</h3><p>'+(x.extra||x.draft?'Предложенная дата':'Дата в источнике')+' — '+(x.d?dateLabel(x.d):planEnd(x)?esc(x.note):'не указана')+'</p>'+(x.note&&(!planEnd(x)||x.d)?'<p>'+esc(x.note)+'</p>':'')+
 (canMove(x)?'<label>Дата в предложении<input id="date" type="date" min="'+earliestDay()+'" max="'+day(nDays())+'" value="'+(d||proposed(x))+'"></label><div class="actions">'+btn('move:'+x.id,'Сохранить в предложении','blue')+(validMove(x)?btn('undo:'+x.id,'Вернуть исходную'):'')+'</div>':needsFact(x)?'<p class="task">'+factHint(x)+'</p>':'<p>Для корректировки факта обновите исходную таблицу блогеров.</p>')+
 (needsFact(x)?'':periodTip(x,d))+'<details><summary>Что сказать в публикации</summary><p>'+esc(x.sc||p.points?.[Math.min(i,2)]||'Прикрепите бриф или сценарий.')+'</p></details>')
}
function autoWave(){
 const list=rows().filter(canMove),facts=rows().filter(published);
 if(!list.length){notice('В этом месяце нет будущих выходов для переноса');return}
 let earliest=month===today().slice(0,7)?today():day(1);
 openBox('Собрать волну','<p>Распределим '+list.length+' будущих выходов. Учитываем уже вышедшие публикации и нагрузку по дням. Выходы на проверке не переносим.</p><div class="actions"><label>Начало<input id="from" type="date" min="'+earliest+'" max="'+day(nDays())+'" value="'+earliest+'"></label><label>Конец<input id="to" type="date" min="'+earliest+'" max="'+day(nDays())+'" value="'+day(nDays())+'"></label></div><div id="preview"></div>'+btn('apply','Сохранить предложение','blue'));
 function compute(){
 let a=$('#from').value,b=$('#to').value;if(renderedOn!==today())throw Error('День сменился. Откройте расчёт заново.');if(!a||!b||a<earliest||b>day(nDays())||b<a)throw Error('Выберите период внутри месяца.');
 let start=+a.slice(-2),len=+b.slice(-2)-start+1;
 let moves={...p.moves},load=Array(len).fill(0),major=Array(len).fill(false);
 const anchors=facts.filter(x=>tier(x)===0);
 for(const x of facts){
  const pos=+x.d.slice(-2)-start;
  if(pos>=0&&pos<len){load[pos]+=Math.max(1,x.v);major[pos]||=tier(x)===0}
 }
 const started=anchors.some(x=>x.d<=a&&+a.slice(-2)-isoNum(x.d)<=6&&periodOf(x.d)===periodOf(a));
 for(const x of [...list].sort((x,y)=>tier(x)-tier(y)||y.v-x.v)){
 let t=tier(x),lo=(started?[0,0,.2,0]:[0,.25,.5,0])[t],hi=[.26,.72,1,1][t],slots=load.map((v,i)=>i).filter(i=>i>=Math.floor(len*lo)&&i<Math.ceil(len*hi));
 const allDays=load.map((_,i)=>i);
 if(t===0||t===2){
  const available=slots.filter(i=>!major[i]);
  slots=available.length?available:allDays.filter(i=>!major[i]);
  if(!slots.length)throw Error('Все выбранные дни заняты крупными выходами. Расширьте период.');
 }
 let index=slots.sort((i,j)=>load[i]-load[j]||i-j)[0];load[index]+=Math.max(1,x.v);major[index]||=t===0;moves[x.id]=day(start+index)
 }return moves
 }
 function show(){try{const m=compute();$('#preview').innerHTML='<p>Проверьте даты с авторами. Таблица блогеров останется прежней.</p>'+list.map(x=>'<div class="preview">'+dot(tier(x))+esc(x.n)+' <small>'+dateLabel(x.d)+' → '+dateLabel(m[x.id])+'</small></div>').join('');$('#preview').nextElementSibling.disabled=false}catch(e){$('#preview').textContent=e.message;$('#preview').nextElementSibling.disabled=true}}
 $('#from').onchange=$('#to').onchange=show;show();$('#preview').nextElementSibling.onclick=async()=>{try{focusMove=null;undoState=null;mode='suggest';await save({...p,moves:compute()})}catch(e){notice(e.message)}}
}
const method='<p>Намерение купить растёт, когда человек видит бренд 3–4 раза у разных авторов. Для этого подбираем авторов с высокой аффинитивностью по целевой аудитории.</p><p>Источники: <a href="https://www.gsb.stanford.edu/faculty-research/publications/effect-temporal-spacing-between-advertising-exposures-evidence-online" target="_blank" rel="noreferrer">Stanford о паузах ↗</a> · <a href="https://advertising.roku.com/learn/resources/how-many-ad-exposures-is-enough-key-takeaways-from-magna-and-rokus-frequency-study" target="_blank" rel="noreferrer">Roku и Magna о частоте ↗</a></p><p>Блогеров делим по прогнозу просмотров одной публикации: крупные — от 250 тыс., средние — 50–250 тыс., малые — до 50 тыс.</p>';


const winterSnapshot={"что надеть +на корпоратив":{"2023-11-06":997,"2023-11-13":1411,"2023-11-20":1469,"2023-11-27":1830,"2023-12-04":2324,"2023-12-11":2656,"2023-12-18":2476,"2023-12-25":996,"2024-01-01":95,"2024-01-08":180,"2024-01-15":124,"2024-01-22":103,"2024-01-29":137,"2024-11-04":846,"2024-11-11":1227,"2024-11-18":1294,"2024-11-25":1666,"2024-12-02":2189,"2024-12-09":2665,"2024-12-16":2548,"2024-12-23":1611,"2024-12-30":108,"2025-01-06":128,"2025-01-13":149,"2025-01-20":107,"2025-01-27":101,"2025-11-03":619,"2025-11-10":1046,"2025-11-17":1317,"2025-11-24":1557,"2025-12-01":1899,"2025-12-08":2120,"2025-12-15":2213,"2025-12-22":1405,"2025-12-29":131,"2026-01-05":94,"2026-01-12":94,"2026-01-19":77,"2026-01-26":66,"2026-11-02":604,"2026-11-09":984,"2026-11-16":1322,"2026-11-23":1591,"2026-11-30":2112},"платье +на корпоратив":{"2023-11-06":5257,"2023-11-13":6661,"2023-11-20":7338,"2023-11-27":9066,"2023-12-04":10365,"2023-12-11":10140,"2023-12-18":9379,"2023-12-25":3564,"2024-01-01":813,"2024-01-08":764,"2024-01-15":642,"2024-01-22":456,"2024-01-29":483,"2024-11-04":4129,"2024-11-11":5236,"2024-11-18":5846,"2024-11-25":6940,"2024-12-02":8031,"2024-12-09":8169,"2024-12-16":7412,"2024-12-23":4150,"2024-12-30":623,"2025-01-06":509,"2025-01-13":900,"2025-01-20":1091,"2025-01-27":510,"2025-11-03":3000,"2025-11-10":3903,"2025-11-17":4652,"2025-11-24":5158,"2025-12-01":6049,"2025-12-08":6869,"2025-12-15":6389,"2025-12-22":4426,"2025-12-29":629,"2026-01-05":376,"2026-01-12":362,"2026-01-19":273,"2026-01-26":271,"2026-11-02":1921,"2026-11-09":2745,"2026-11-16":3691,"2026-11-23":4275,"2026-11-30":5166},"что подарить маме +на новый год":{"2023-11-06":5829,"2023-11-13":7310,"2023-11-20":9856,"2023-11-27":16327,"2023-12-04":25446,"2023-12-11":35394,"2023-12-18":48703,"2023-12-25":65058,"2024-01-01":3753,"2024-01-08":925,"2024-01-15":339,"2024-01-22":238,"2024-01-29":150,"2024-11-04":4441,"2024-11-11":5733,"2024-11-18":7355,"2024-11-25":12142,"2024-12-02":18760,"2024-12-09":27455,"2024-12-16":41027,"2024-12-23":57624,"2024-12-30":19658,"2025-01-06":1128,"2025-01-13":437,"2025-01-20":266,"2025-01-27":208,"2025-11-03":4519,"2025-11-10":5684,"2025-11-17":7843,"2025-11-24":10010,"2025-12-01":18201,"2025-12-08":27014,"2025-12-15":37953,"2025-12-22":52274,"2025-12-29":27991,"2026-01-05":1255,"2026-01-12":383,"2026-01-19":183,"2026-01-26":185,"2026-11-02":3080,"2026-11-09":4038,"2026-11-16":5831,"2026-11-23":7257,"2026-11-30":13362},"новогодние подарки":{"2023-11-06":98015,"2023-11-13":124495,"2023-11-20":138502,"2023-11-27":175761,"2023-12-04":243119,"2023-12-11":269962,"2023-12-18":306930,"2023-12-25":276987,"2024-01-01":59640,"2024-01-08":42954,"2024-01-15":25767,"2024-01-22":19949,"2024-01-29":15343,"2024-11-04":93110,"2024-11-11":121272,"2024-11-18":123607,"2024-11-25":163141,"2024-12-02":227092,"2024-12-09":267812,"2024-12-16":327811,"2024-12-23":339258,"2024-12-30":107872,"2025-01-06":45446,"2025-01-13":33468,"2025-01-20":24975,"2025-01-27":19346,"2025-11-03":74487,"2025-11-10":99415,"2025-11-17":127893,"2025-11-24":140569,"2025-12-01":196711,"2025-12-08":243026,"2025-12-15":292837,"2025-12-22":313244,"2025-12-29":146354,"2026-01-05":40764,"2026-01-12":37333,"2026-01-19":23782,"2026-01-26":18876,"2026-11-02":78847,"2026-11-09":115771,"2026-11-16":137376,"2026-11-23":148820,"2026-11-30":221221},"+в чем встречать новый год":{"2023-11-06":23655,"2023-11-13":27632,"2023-11-20":34475,"2023-11-27":44974,"2023-12-04":51173,"2023-12-11":49568,"2023-12-18":53399,"2023-12-25":97142,"2024-01-01":5582,"2024-01-08":1754,"2024-01-15":732,"2024-01-22":591,"2024-01-29":508,"2024-11-04":22376,"2024-11-11":28266,"2024-11-18":28791,"2024-11-25":35289,"2024-12-02":42374,"2024-12-09":43511,"2024-12-16":41794,"2024-12-23":53110,"2024-12-30":45517,"2025-01-06":1464,"2025-01-13":1280,"2025-01-20":793,"2025-01-27":1179,"2025-11-03":28786,"2025-11-10":32523,"2025-11-17":40703,"2025-11-24":42637,"2025-12-01":53453,"2025-12-08":50465,"2025-12-15":50588,"2025-12-22":57340,"2025-12-29":67507,"2026-01-05":1989,"2026-01-12":1612,"2026-01-19":779,"2026-01-26":533,"2026-11-02":19757,"2026-11-09":24015,"2026-11-16":29148,"2026-11-23":30966,"2026-11-30":39491},"платье +на новый год":{"2023-11-06":25684,"2023-11-13":33284,"2023-11-20":43331,"2023-11-27":59832,"2023-12-04":72344,"2023-12-11":71626,"2023-12-18":66847,"2023-12-25":41780,"2024-01-01":5235,"2024-01-08":2234,"2024-01-15":1327,"2024-01-22":1048,"2024-01-29":904,"2024-11-04":21329,"2024-11-11":28745,"2024-11-18":33181,"2024-11-25":43769,"2024-12-02":52153,"2024-12-09":53114,"2024-12-16":51237,"2024-12-23":37093,"2024-12-30":14552,"2025-01-06":3018,"2025-01-13":2010,"2025-01-20":1357,"2025-01-27":890,"2025-11-03":17227,"2025-11-10":22493,"2025-11-17":29824,"2025-11-24":33257,"2025-12-01":41801,"2025-12-08":42488,"2025-12-15":40406,"2025-12-22":30743,"2025-12-29":13392,"2026-01-05":2116,"2026-01-12":1181,"2026-01-19":626,"2026-01-26":546,"2026-11-02":7659,"2026-11-09":10971,"2026-11-16":14163,"2026-11-23":15897,"2026-11-30":21220},"подарки +в последний момент":{"2023-11-06":8,"2023-11-13":62,"2023-11-20":12,"2023-11-27":12,"2023-12-04":19,"2023-12-11":22,"2023-12-18":26,"2023-12-25":76,"2024-01-01":8,"2024-01-08":12,"2024-01-15":7,"2024-01-29":7,"2024-11-04":17,"2024-11-11":7,"2024-11-18":6,"2024-11-25":10,"2024-12-02":15,"2024-12-09":20,"2024-12-16":20,"2024-12-23":41,"2024-12-30":37,"2025-01-06":11,"2025-01-13":13,"2025-01-27":12,"2025-11-03":14,"2025-11-10":32,"2025-11-17":7,"2025-11-24":15,"2025-12-01":27,"2025-12-08":26,"2025-12-15":28,"2025-12-22":26,"2025-12-29":41,"2026-01-05":16,"2026-01-12":7,"2026-01-19":9,"2026-11-02":9,"2026-11-09":7,"2026-11-16":13,"2026-11-23":14,"2026-11-30":28},"подарки +с доставкой сегодня":{"2023-11-06":20,"2023-11-13":14,"2023-11-20":37,"2023-11-27":16,"2023-12-04":15,"2023-12-11":22,"2023-12-18":21,"2023-12-25":53,"2024-01-01":11,"2024-01-08":28,"2024-01-15":16,"2024-01-22":8,"2024-01-29":9,"2024-11-04":6,"2024-11-11":9,"2024-11-18":12,"2024-11-25":8,"2024-12-02":8,"2024-12-09":12,"2024-12-16":15,"2024-12-23":88,"2024-12-30":56,"2025-01-06":5,"2025-01-13":13,"2025-01-20":14,"2025-01-27":10,"2025-11-03":11,"2025-11-17":4,"2025-11-24":7,"2025-12-01":11,"2025-12-08":2,"2025-12-15":15,"2025-12-22":28,"2025-12-29":33,"2026-01-19":11,"2026-01-26":8,"2026-11-02":5,"2026-11-09":9,"2026-11-16":7,"2026-11-23":19,"2026-11-30":6},"зимняя распродажа":{"2023-11-06":9905,"2023-11-13":12380,"2023-11-20":18047,"2023-11-27":16537,"2023-12-04":16222,"2023-12-11":18700,"2023-12-18":27913,"2023-12-25":8995,"2024-01-01":10416,"2024-01-08":7919,"2024-01-15":7579,"2024-01-22":7636,"2024-01-29":7390,"2024-11-04":9281,"2024-11-11":8728,"2024-11-18":7816,"2024-11-25":12786,"2024-12-02":16702,"2024-12-09":21490,"2024-12-16":45205,"2024-12-23":12832,"2024-12-30":10624,"2025-01-06":6628,"2025-01-13":7554,"2025-01-20":6401,"2025-01-27":4816,"2025-11-03":6553,"2025-11-10":8308,"2025-11-17":10838,"2025-11-24":10671,"2025-12-01":17192,"2025-12-08":27702,"2025-12-15":57967,"2025-12-22":10984,"2025-12-29":10232,"2026-01-05":6978,"2026-01-12":5078,"2026-01-19":4447,"2026-01-26":3760,"2026-11-02":4670,"2026-11-09":6052,"2026-11-16":6730,"2026-11-23":9302,"2026-11-30":13800},"купить шубу":{"2023-11-06":51547,"2023-11-13":60773,"2023-11-20":94381,"2023-11-27":87074,"2023-12-04":112671,"2023-12-11":95553,"2023-12-18":60589,"2023-12-25":48655,"2024-01-01":75019,"2024-01-08":69784,"2024-01-15":57767,"2024-01-22":45810,"2024-01-29":34742,"2024-11-04":59468,"2024-11-11":61818,"2024-11-18":53928,"2024-11-25":64794,"2024-12-02":63266,"2024-12-09":70970,"2024-12-16":69175,"2024-12-23":53682,"2024-12-30":47472,"2025-01-06":41377,"2025-01-13":32222,"2025-01-20":33675,"2025-01-27":22629,"2025-11-03":42835,"2025-11-10":42655,"2025-11-17":49714,"2025-11-24":42233,"2025-12-01":40398,"2025-12-08":51294,"2025-12-15":50707,"2025-12-22":56380,"2025-12-29":50887,"2026-01-05":54670,"2026-01-12":50688,"2026-01-19":49396,"2026-01-26":45553,"2026-11-02":42461,"2026-11-09":46365,"2026-11-16":53378,"2026-11-23":68181,"2026-11-30":82958},"купить пуховик":{"2023-11-06":83640,"2023-11-13":99517,"2023-11-20":135125,"2023-11-27":98276,"2023-12-04":99746,"2023-12-11":73235,"2023-12-18":45614,"2023-12-25":33401,"2024-01-01":56120,"2024-01-08":54576,"2024-01-15":46405,"2024-01-22":39791,"2024-01-29":33584,"2024-11-04":97137,"2024-11-11":90192,"2024-11-18":73293,"2024-11-25":82054,"2024-12-02":70047,"2024-12-09":65921,"2024-12-16":56124,"2024-12-23":40266,"2024-12-30":32436,"2025-01-06":34080,"2025-01-13":28585,"2025-01-20":28659,"2025-01-27":23248,"2025-11-03":59371,"2025-11-10":59869,"2025-11-17":65360,"2025-11-24":52316,"2025-12-01":43302,"2025-12-08":52116,"2025-12-15":40406,"2025-12-22":35606,"2025-12-29":26588,"2026-01-05":31245,"2026-01-12":29395,"2026-01-19":27815,"2026-01-26":26321,"2026-11-02":59822,"2026-11-09":64692,"2026-11-16":64355,"2026-11-23":69840,"2026-11-30":62392},"платье +в офис":{"2023-11-06":607,"2023-11-13":576,"2023-11-20":516,"2023-11-27":488,"2023-12-04":507,"2023-12-11":485,"2023-12-18":394,"2023-12-25":426,"2024-01-01":435,"2024-01-08":515,"2024-01-15":483,"2024-01-22":513,"2024-01-29":533,"2024-11-04":433,"2024-11-11":454,"2024-11-18":418,"2024-11-25":442,"2024-12-02":397,"2024-12-09":422,"2024-12-16":342,"2024-12-23":363,"2024-12-30":335,"2025-01-06":377,"2025-01-13":501,"2025-01-20":585,"2025-01-27":472,"2025-11-03":332,"2025-11-10":356,"2025-11-17":335,"2025-11-24":365,"2025-12-01":305,"2025-12-08":282,"2025-12-15":321,"2025-12-22":274,"2025-12-29":255,"2026-01-05":313,"2026-01-12":293,"2026-01-19":314,"2026-01-26":269,"2026-11-02":275,"2026-11-09":355,"2026-11-16":491,"2026-11-23":346,"2026-11-30":636},"женская дубленка":{"2023-11-06":42678,"2023-11-13":49167,"2023-11-20":59237,"2023-11-27":45666,"2023-12-04":46153,"2023-12-11":34437,"2023-12-18":24679,"2023-12-25":18070,"2024-01-01":28439,"2024-01-08":25600,"2024-01-15":22232,"2024-01-22":19096,"2024-01-29":16006,"2024-11-04":46102,"2024-11-11":45545,"2024-11-18":37379,"2024-11-25":41372,"2024-12-02":36906,"2024-12-09":32628,"2024-12-16":27659,"2024-12-23":21082,"2024-12-30":18724,"2025-01-06":19856,"2025-01-13":15899,"2025-01-20":14660,"2025-01-27":11405,"2025-11-03":32108,"2025-11-10":32657,"2025-11-17":34304,"2025-11-24":29299,"2025-12-01":26010,"2025-12-08":28486,"2025-12-15":22938,"2025-12-22":20234,"2025-12-29":15957,"2026-01-05":18828,"2026-01-12":15903,"2026-01-19":15278,"2026-01-26":13702,"2026-11-02":25416,"2026-11-09":26518,"2026-11-16":28743,"2026-11-23":31643,"2026-11-30":30275},"снежная королева самовывоз":{"2024-11-04":5,"2024-11-18":7,"2025-11-03":12,"2025-11-10":18,"2025-11-17":10,"2025-11-24":5,"2025-12-01":9,"2025-12-22":14,"2025-12-29":9,"2026-01-05":10,"2026-01-12":5,"2026-01-19":11}};

// Weeks are keyed by Monday. Missing observations stay missing.
const marketUrl=location.hostname.endsWith('volna-influence.ru')?'/data.json':'https://sashapoletaeva.github.io/wordstat-snezhnaya-koroleva/data.json';
const searchTerms=Object.keys(winterSnapshot);
const demandSets={
 '2026-12':[
 [[1,0,5],'Выбор платья начинается раньше, чем поиск готового образа. В первой волне покажите примерку и добавьте вариант для новогодней ночи.','Сверьте переходы на платья и жакеты и добавления в корзину.'],
 [[3,2,6],'С 9 декабря дайте идеи по бюджету. Сохраните подарки в брифах 19–25 декабря, когда интерес к ним ещё высок.','Сверьте визиты в подборку подарков и заказы аксессуаров.'],
 [[4,5,3],'К 19 декабря акцент смещаем с выбора платья на готовый образ. Покажите одну вещь дома и в ресторане, добавьте аксессуар в подарок. В последние дни предлагайте самовывоз только после проверки наличия и часов работы.','Сравните покупки платьев и аксессуаров с переходами из примерок.']
 ],
 '2027-01':[
 [[8,3,5],'Спрос на зимнюю распродажу достигает пика в середине декабря (58 тыс. запросов в неделю), в январе снижается с 7 до 3,8 тыс. Запросы «распродажа одежды» и «скидки на одежду» на графике не показаны: они вдвое выше к 19 января, чем 29 декабря. Публикации в начале месяца готовят покупателя к ним.','Сверьте заказы по товарам со скидкой до 9 января и самовывоз.'],
 [[9,10,12],'Спрос на верхнюю одежду в январе почти не падает: шуба — 46–55 тыс. запросов в неделю, пуховик — 26–31 тыс., женская дублёнка — 14–19 тыс.','Сверьте переходы на категории, размеры в наличии и заказы по ссылкам.'],
 [[8,9,10],'Запрос «зимняя распродажа» к концу января падает с 7 до 3,8 тыс. в неделю, а «распродажа одежды» держится около 3 тыс. Выходы привязываем к срокам скидок СК, которые ещё не подтверждены.','Сверьте даты скидок, остатки по размерам и повторные визиты в каталог.']
 ]
};
let market=winterSnapshot,lastMarket=0,brand=[];
// Те же пять фраз бренда за зиму 2025/26, по неделям, Россия. Дневной ряд считает точную фразу и даёт около 52% недельного, поэтому фон приблизительный.
const brandPrev={"2025-10-27":43045,"2025-11-03":50731,"2025-11-10":60314,"2025-11-17":63986,"2025-11-24":47240,"2025-12-01":41447,"2025-12-08":46815,"2025-12-15":43950,"2025-12-22":40495,"2025-12-29":36177,"2026-01-05":42320,"2026-01-12":36110,"2026-01-19":31680,"2026-01-26":29760};
function prevYearDay(d){const x=new Date(Date.parse(d)-364*86400000),mon=new Date(x-((x.getUTCDay()+6)%7)*86400000).toISOString().slice(0,10);return brandPrev[mon]?brandPrev[mon]*.52/7:null}
async function refreshMarket(){
 if(!projects||Date.now()-lastMarket<3600000)return;
 lastMarket=Date.now();
 try{
  const res=await fetch(marketUrl,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(12000)});
  if(!res.ok)return;
  const json=await res.json(),data=json.volna_weekly;
  const first=!brand.length;
  brand=(json.series||[]).filter(s=>typeof s?.phrase==='string'&&s.phrase.startsWith('Снежная королева')&&s.daily);
  const updated={};
  for(const q of searchTerms){
   updated[q]={...market[q]};
   for(const [d,n] of Object.entries(data?.[q]?.weeks||{})){
    if(/^20\d\d-(11|12|01)-\d\d$/.test(d)&&Number.isSafeInteger(n)&&n>=0)updated[q][d]=n;
   }
  }
  market=updated;
  if(first&&brand.length&&p&&!$('#root').hidden&&!$('#modal').open&&!document.querySelector('.bubble.dragging'))render();
 }catch{lastMarket=Date.now()-3300000}
}
const seasonYears=[2023,2024,2025,2026];
const dayPlus=(d,n)=>new Date(Date.parse(d)+86400000*n).toISOString().slice(0,10);
const weekLabel=d=>dateLabel(d)+'–'+dateLabel(dayPlus(d,6));
const termName=q=>q.replaceAll('+','');
const yearTag=y=>y+'/'+String(y+1).slice(2);
function seriesFor(q,y){
 const start=y+'-11-01',end=(y+1)+'-01-31',weeks=[];
 for(let d=dayPlus(start,(8-new Date(start).getUTCDay())%7);d<=end;d=dayPlus(d,7)){
  const n=market[q]?.[d];
  weeks.push({d,n:Number.isFinite(n)?n:null})
 }
 const known=weeks.filter(v=>v.n!==null);
 const peak=known.reduce((r,x)=>!r||x.n>r.n?x:r,null);
 const complete=known.length===weeks.length;
 return {y,weeks,known,peak,complete}
}
function trend(q){
 const seasons=seasonYears.map(y=>seriesFor(q,y));
 const peaks=seasons.slice(0,3).filter(s=>s.complete&&s.peak?.n>0).map(s=>{
  const d=dayPlus(s.peak.d,3);
  return (2026+Number(d.slice(0,4))-s.y)+d.slice(4)
 }).sort();
 const spread=peaks.length===3?(Date.parse(peaks[2])-Date.parse(peaks[0]))/86400000:Infinity;
 return {seasons,peaks,spread,stable:spread<=14}
}
function weekChart(s,w){
 const data=s.weeks,max=Math.max(1,...s.known.map(x=>x.n));
 const first=Date.parse(data[0].d),days=7*data.length;
 const from=s.y+(month.endsWith('01')?1:0)+month.slice(4)+'-'+pad(w[0]);
 const left=(Date.parse(from)-first)/86400000/days*100;
 const width=(w[1]-w[0]+1)/days*100;
 const latest=s.known.at(-1),selected=s.complete?s.peak:latest;
 const label=x=>x?weekLabel(x.d)+' · '+(x.n===null?'нет данных':fmt(x.n)+' запросов'):'Нет данных за сезон';
 const bars=data.map(x=>'<button type="button" class="weekbar '+(x.n===null?'missing':x===s.peak?'maximum':'')+'" aria-label="'+label(x)+'" title="'+label(x)+'"><i style="height:'+(x.n===null?0:Math.max(x.n?2:0,100*x.n/max))+'%"></i></button>').join('');
 return '<div class="plotHead"><b id="readWeek">'+label(selected)+'</b><small>'+(s.complete?'Максимум сезона':latest?'Последняя доступная неделя':'Нет ряда')+'</small></div><div class="weekPlot"><i class="window" style="left:'+left+'%;width:'+width+'%"></i>'+bars+'</div><div class="plotMonths"><span>Ноябрь</span><span>Декабрь</span><span>Январь</span></div><div class="plotKey"><span>Даты волны</span><span>Самая высокая частота</span>'+(s.complete?'':'<span>Нет данных</span>')+'</div>'
}
function evidence(i){
 const [ids,reason,verify]=demandSets[month][i],w=periods()[i],src=reading[w[9]];
 return '<details class="evidence" open><summary>Почему именно сейчас?</summary><p>'+esc(reason)+'</p><label class="termLabel">Яндекс Вордстат · Россия · запросы за неделю<select id="query">'+opts(ids.map(n=>[String(n),termName(searchTerms[n])]),String(ids[0]))+'</select></label><div id="trend"></div>'+
 '<details class="research"><summary>Источники и методика</summary><p>Показаны запросы с указанными словами, включая словоформы и дополнительные слова. Ряды могут пересекаться. Каждая неделя идёт с понедельника по воскресенье. Учитываем недели, начавшиеся с 1 ноября по 31 января. Пропуски не заменяем нулями.</p><p>Сезонность считаем повторяемой, если во всех трёх полных сезонах середины пиковых недель укладываются в 14 календарных дней. Это рабочий критерий Volna. Для ориентира переносим середины трёх пиковых недель на календарь этой зимы, берём медиану и по три дня с каждой стороны. Поиск не измеряет продажи, частоту контактов или эффект блогеров. Даты волны и роли авторов — гипотеза.</p><p><a id="rawTrend" target="_blank" rel="noopener" href="'+marketUrl+'">Выгрузка Вордстата</a> · <a target="_blank" rel="noopener" href="'+src[1]+'">'+esc(src[0])+'</a></p></details>'+
 '<div class="brandCheck"><strong>Проверка по данным СК</strong><p>'+esc(verify)+'</p><div id="brandStats"></div>'+btn('measure:'+i,'Загрузить показатели и промо','bare')+'</div></details>'
}
function paintTrend(i,year=2025){
 const q=searchTerms[+$('#query').value],w=periods()[i],t=trend(q),s=t.seasons.find(x=>x.y===year);
 const current=t.seasons.at(-1).known.at(-1);
 const score=t.stable?'Пик повторяется 3 сезона':t.peaks.length<3?'Неполная история':'Пик меняется по годам';
 $('#trend').innerHTML='<div class="signals"><b class="'+(t.stable?'stable':'low')+'">'+score+'</b><small>'+(current?'Последняя неделя · '+weekLabel(current.d)+' · '+fmt(current.n):'Нет данных за зиму 2026/27')+'</small></div>'+
 '<div class="yearPills">'+t.seasons.map(a=>'<button type="button" data-season="'+a.y+'" aria-pressed="'+(a===s)+'">'+yearTag(a.y)+'</button>').join('')+'</div>'+weekChart(s,w)+
 '<div class="peakRows">'+t.seasons.slice(0,3).map(a=>'<div><small>'+yearTag(a.y)+' · '+(a.complete?'пик':'пробелы')+'</small><b>'+(a.complete?weekLabel(a.peak.d):'Нет полного ряда')+'</b><small>'+(a.complete?fmt(a.peak.n)+' запросов':a.known.length+' из '+a.weeks.length+' недель')+'</small></div>').join('')+'</div>'+
 '<p class="roleGuide">'+esc(timingNote(i,q,t))+'</p>';
 const plan=demandPlan(i);if(plan)typeof plan==='string'?$('#trend').insertAdjacentHTML('beforeend',plan):$('#trend').append(plan);
 for(const b of document.querySelectorAll('[data-season]'))b.onclick=()=>paintTrend(i,+b.dataset.season);
 for(const b of document.querySelectorAll('.weekbar')){
  b.onfocus=b.onmouseenter=b.onclick=()=>{$('#readWeek').textContent=b.getAttribute('aria-label');$('.plotHead small').textContent='Выбранная неделя'};
 }
}
function timingNote(i,q,t){
 if(day(periods()[i][1])<today())return 'Волна завершена. Сопоставьте фактические выходы с поисковым интересом и заказами за эти дни.';
 if(!t.stable)return 'Единого ориентира для дат нет. Сверьте динамику выбранной категории с заказами и промокалендарём.';
 const center=t.peaks[1],w=periods()[i],a=day(w[0]),b=day(w[1]);
 const label=weekLabel(dayPlus(center,-3));
 const msg=center<a?'Обычно максимум раньше этой волны. Покажите товар заранее, здесь напомните о нём.':center>b?'Максимум обычно позже этой волны. Начните знакомство сейчас и повторите тему ближе к пику.':'Волна захватывает типичный максимум. Сначала покажите идею, затем примерку и ссылку на товар.';
 return 'Ориентир по трём зимам — '+label+'. '+msg
}
const metricCols=['Дата','Просмотры карточек','Добавления в корзину','Заказы','Самовывоз','Промо'];
const metricKey=i=>month+'-'+i;
function metricFile(tabs){
 const tables=Object.values(tabs).filter(rows=>rows?.some(r=>r.some(x=>norm(x)==='дата')));
 if(tables.length!==1)throw Error('Нужен один лист с заголовком «Дата».');
 const r=tables[0],h=r.findIndex(row=>row.some(v=>norm(v)==='дата'));
 const names=r[h].map(norm),cols=metricCols.map(c=>names.indexOf(norm(c)));
 if(cols.slice(1).every(i=>i<0))throw Error('Добавьте столбцы из шаблона, например «Заказы».');
 const result={};
 for(const [j,row] of r.slice(h+1).entries()){
  if(!row.some(x=>textOf(x)))continue;
  const d=parseDate(row[cols[0]],month.slice(0,4)),line=h+j+2;
  if(!d||d.slice(5,7)!==month.slice(5,7)||d>day(nDays())||d.slice(0,4)<String(+month.slice(0,4)-3))throw Error('Строка '+line+' · нужна дата выбранного месяца за один из четырёх сезонов.');
  if(result[d])throw Error('Повтор даты '+d+'. Суммируйте данные за день.');
  const nums=cols.slice(1,5).map(k=>{
   const value=textOf(row[k]).replace(/\s/g,'');if(!value)return null;
   if(!/^\d+$/.test(value)||!Number.isSafeInteger(+value))throw Error('Строка '+line+' · укажите целое количество или оставьте поле пустым.');
   if(d>today())throw Error('Строка '+line+' · для будущих дат можно указать только промо.');
   return +value;
  });
  const promo=textOf(row[cols[5]]).slice(0,100);
  if(nums[2]!=null&&nums[3]!=null&&nums[3]>nums[2])throw Error('Строка '+line+' · самовывозов больше, чем заказов.');
  if(promo||nums.some(v=>v!==null))result[d]=[...nums,promo]
 }
 if(!Object.keys(result).length)throw Error('Нет заполненных показателей или промо.');
 return result
}
function insightSummary(i,data){
 if(!data)return '<small>Дневные показатели и промо пока не загружены.</small>';
 const w=periods()[i],a=w[0],b=w[1],years=[...new Set(Object.keys(data).map(d=>d.slice(0,4)))].sort().reverse();
 const blocks=years.map(y=>{
  const list=Object.entries(data).filter(([d])=>d.startsWith(y)&&isoNum(d)>=a&&isoNum(d)<=b).sort(([a],[b])=>a.localeCompare(b));
  if(!list.length)return '';
  const measures=metricCols.slice(1,5).map((name,k)=>{
   const vals=list.filter(([,v])=>v[k]!=null);if(!vals.length)return '';
   const total=vals.reduce((s,[,v])=>s+v[k],0);
   return '<div><small>'+name+'</small><b>'+fmt(total)+'</b><small>'+vals.length+' из '+(b-a+1)+' дн.</small></div>'
  }).join('');
  const promos=list.filter(([,v])=>v[4]).map(([d,v])=>dateLabel(d)+' · '+esc(v[4]));
  const orders=list.filter(([,v])=>v[2]!=null),best=orders.slice().sort((a,b)=>b[1][2]-a[1][2])[0];
  const note=best&&orders.length>=2&&orders.some(r=>r[1][2]!==best[1][2])?'Среди загруженных дней максимум заказов — '+dateLabel(best[0])+' ('+fmt(best[1][2])+').':'';
  return '<h4>'+a+'–'+b+' '+(month.endsWith('12')?'декабря':'января')+' '+y+'</h4><div class="brandGrid">'+measures+'</div><p>'+note+'</p>'+(promos.length?'<p><b>Промо</b><br>'+promos.join('<br>')+'</p>':'')
 });
 return blocks.join('')||'<small>В файле нет данных на даты этой волны.</small>'
}
function measurements(i){
 const w=periods()[i],id=metricKey(i);
 openBox('Данные бренда','<p><b>'+esc(w[2])+'</b> · '+dateLabel(day(w[0]))+'–'+dateLabel(day(w[1]))+'</p><p>Загрузите дневные итоги за выбранный месяц по товарам этой волны. Можно включить три прошлых года. Одна строка на дату. Для будущих дней укажите только промо. Оставляйте неизвестные значения пустыми.</p>'+
 btn('templateMetrics','Скачать шаблон CSV')+'<label>Excel или CSV<input id="measureFile" type="file" accept=".xlsx,.csv"></label><small>Без номеров заказов и персональных данных. Сохраняются только показатели из шаблона и название промо. Они доступны команде этого проекта.</small><div id="previewMetrics"></div><div class="actions"><button id="submitMetrics" class="blue" disabled>Сохранить</button>'+btn('period:'+i,'К волне')+'</div>');
 let prepared=null;
 $('[data-a=templateMetrics]').onclick=()=>download('\ufeff'+Papa.unparse([metricCols,...Array.from({length:w[1]-w[0]+1},(_,j)=>[day(w[0]+j),'','','','',''])],{delimiter:';'}),'Volna '+id+'.csv','text/csv');
 const apply=$('#submitMetrics'),file=$('#measureFile'),preview=$('#previewMetrics');
 file.onchange=async()=>{
  apply.disabled=true;prepared=null;preview.textContent='';
  const f=file.files[0];if(!f)return;
  try{
   const next=metricFile(await fileTabs(f));
   if(file.files[0]!==f)return;
   if(!Object.keys(next).some(d=>isoNum(d)>=w[0]&&isoNum(d)<=w[1]))throw Error('В таблице нет значений для этой волны.');
   prepared={...(p.measurements?.[id]||{}),...next};
   preview.innerHTML='<p>Дней в файле · '+Object.keys(next).length+'. Строки за совпавшие даты будут заменены.</p>'+insightSummary(i,prepared);
   apply.disabled=false
  }catch(e){if(file.files[0]===f)preview.textContent=e.message}
 };
 apply.onclick=async()=>{if(!prepared||busy)return;try{await save({...p,measurements:{...p.measurements,[id]:prepared}},'Данные волны сохранены');periodPanel(i)}catch(e){showError(e)}}
}
function connectEvidence(i){
 const query=$('#query');if(!query)return;
 query.onchange=()=>paintTrend(i);paintTrend(i);
 $('#brandStats').innerHTML=insightSummary(i,p.measurements?.[metricKey(i)])
}
function demandPlan(i){
 const w=periods()[i],query=searchTerms[+$('#query').value],t=trend(query);
 const expired=day(w[1])<today();
 const eligible=rows().filter(x=>canMove(x)&&periodOf(proposed(x))===w);
 if(expired||!eligible.length||!t.stable)return '';
 const center=t.peaks[1];
 if(center<dayPlus(day(w[0]),-6)||center>dayPlus(day(w[1]),10))return '';
 const start=earliestDay()>day(w[0])?earliestDay():day(w[0]),end=day(w[1]);
 const days=[];
 for(let d=start;d<=end;d=dayPlus(d,1))days.push(d);
 const anchor=center>end?end:center,load={},scheduled={},big=new Set(),small=new Set(),proposal={...p.moves},changes=[];
 const log=(d,x)=>{
  load[d]=(load[d]||0)+Math.max(x.v||0,1);
  scheduled[d]=(scheduled[d]||0)+1;
  if(tier(x)===0)big.add(d);
  if(tier(x)===2)small.add(d)
 };
 for(const x of p.rows.filter(x=>x.month===month&&!eligible.includes(x)&&proposed(x)))log(proposed(x),x);
 for(const x of eligible.slice().sort((x,y)=>tier(x)-tier(y)||y.v-x.v)){
  const role=tier(x),target=dayPlus(anchor,-([7,3,0,3][role]));
  const possible=days.filter(d=>!(role===0&&(big.has(d)||small.has(d))||role===2&&big.has(d)));
  if(!possible.length)return '';
  const best=target<start?start:target>end?end:target;
  const cost=d=>Math.abs(Date.parse(d)-Date.parse(best))/86400000+Math.min(3,(load[d]||0)/90000)+1.4*(scheduled[d]||0)+(d===proposed(x)?0:.55);
  const d=possible.sort((a,b)=>cost(a)-cost(b)||Number(b===proposed(x))-Number(a===proposed(x))||a.localeCompare(b))[0];
  log(d,x);
  if(d===proposed(x))continue;
  if(x.d===d)delete proposal[x.id];else proposal[x.id]=d;
  changes.push({x,d})
 }
 if(!changes.length)return '<p>По выбранной фразе менять даты внутри волны не требуется.</p>';
 const preview=document.createElement('details');
 preview.className='research';preview.innerHTML='<summary>Предложение по спросу · '+changes.length+' '+plural(changes.length,'перенос','переноса','переносов')+'</summary><p>Проверяем гипотезу. За ориентир берём середину типичной пиковой недели или конец волны, если пик позже. Крупные выходы планируем за 7 дней до ориентира, средние за 3 дня, малые ближе к выбранной дате. Учитываем занятые дни и границы волны. Вышедшие публикации и даты на сверке остаются без изменений.</p>'+changes.map(({x,d})=>'<div class="preview">'+dot(tier(x))+esc(mini(x))+'<small>'+dateLabel(proposed(x))+' → '+dateLabel(d)+'</small></div>').join('')+'<p>Изменятся только даты в предложении для команды. Таблица блогеров останется прежней.</p><button class="blue">Применить к предложению</button>';
 const state=p,version=p.version;
 preview.querySelector('button').onclick=async()=>{
  if(p!==state||p.version!==version||renderedOn!==today()||changes.some(({x,d})=>!canMove(x)||d<today()))return showError(Error('Обновите календарь и проверьте даты ещё раз.'));
  const before=mode;focusMove=null;mode='suggest';
  undoState={id:active,month,version:version+1,moves:{...p.moves}};
  try{await save({...p,moves:proposal},'Даты предложения обновлены')}catch(e){mode=before;undoState=null;showError(e)}
 };
 return preview
}

const reading={
 occasion:['Участники рынка об интересе к вечерним образам в декабре','https://www.kommersant.ru/doc/9164637'],
 gifts:['Опрос о сроках покупки подарков','https://rb.ru/news/6-iz-10-rossiyan-pokupayut-novogodnie-podarki-zaranee-tolko-19-priobretayut-ih-spontanno/'],
 late:['ДРТ · когда покупают подарки к Новому году, стр. 30','https://storage.delret.ru/research/new-year-and-christmas-2025.pdf#page=30'],
 fashion:['Календарь спроса на одежду по данным 12 брендов','https://www.retail.ru/tovar_na_polku/kalendar-sprosa-v-fashion-e-commerce-kogda-i-kakie-tovary-vybirayut-pokupateli/']
};
const byPeriod={
 '2026-12':[
 [1,8,'Что надеть на корпоратив?','Примерка к корпоративу','В календаре появляются вечеринки. Хочется выглядеть нарядно и потом носить покупку в обычной жизни.','Превратить офисный комплект в вечерний. Показать, как использовать ту же вещь в новогоднюю ночь.','Примерить один жакет с двумя низами и показать, как он сидит в движении.','Показать цену комплекта и дать ссылку на отдельные вещи.','Сохранения образов и переходы на карточки жакета и брюк.','occasion'],
 [9,18,'Что подарить близким?','Подарки по бюджету','Покупатель составляет список подарков, сравнивает цены и боится промахнуться с размером.','Собрать три идеи подарков под разный бюджет. Вернуть лучшие варианты в подборку 19–25 декабря.','Сравнить материалы и показать аксессуары, для которых не нужна примерка.','Показать выбранный подарок, упаковку, цену и ссылку на него.','Переходы в подборку и заказы аксессуаров по ссылкам авторов.','gifts'],
 [19,31,'В чём встречать Новый год?','Образ на Новый год','Планы на вечер становятся конкретнее. Для ужина дома и для ресторана нужны разные образы. С 26 декабря важно, где забрать вещь сегодня: наличие, режим работы и срок выдачи сверяем перед публикацией.','Собрать два образа с одной вещью и добавить идею подарка из предыдущей волны.','На примерке разобрать посадку, длину и сочетание с уже знакомыми вещами.','Показать свой выбор, артикул и где можно примерить комплект.','Добавления в корзину и заказы вещей из примерки и самовывоза.','occasion']
 ],
 '2027-01':[
 [1,8,'Выгодные предложения и скидки','Скидки в начале месяца','Основные публикации месяца выходят в начале января, поэтому в них рассказываем о выгодных предложениях и скидках СК. Условия и даты скидок нужно подтвердить до брифа. Запросы «распродажа одежды» и «скидки на одежду» к 19 января вдвое выше, чем 29 декабря: ранние публикации готовят покупателя к этому спросу.','Рассказать, какие вещи СК можно взять со скидкой и до какого срока. Только после подтверждения условий.','Примерить 2–3 вещи со скидкой, показать цену до и после, посадку и сочетания.','Показать свою покупку со скидкой, цену до и после, дать ссылку. До 8 января призыв купить, 9 января — только примерка или самовывоз.','Заказы по товарам со скидкой, переходы по ссылкам авторов до 9 января, самовывоз.','fashion'],
 [9,17,'Шуба, пуховик или дублёнка: что выбрать?','Верхняя одежда','В январе спрос на верхнюю одежду почти не падает: шуба — 46–55 тыс. запросов в неделю, пуховик — 26–31 тыс., женская дублёнка — 14–19 тыс. 10 января, последний день каникул, платные выходы не планируем.','Сравнить шубу, пуховик и дублёнку для одной задачи: город, мороз, длина. Показать плюсы и минусы каждой.','Примерить 2–3 модели и разобрать посадку, длину, вес и тепло.','Показать свою покупку, цену и артикул, дать ссылку на карточку.','Переходы на шубы, пуховики и дублёнки, размеры и заказы по ссылкам авторов.','fashion'],
 [18,31,'Финал распродажи','Что успеть до конца скидок','Спрос на скидки на одежду остаётся выше декабрьского минимума до конца января: «распродажа одежды» держится около 3 тыс. запросов в неделю. В последние дни показываем, что осталось. Условия и сроки распродажи СК нужно подтвердить до брифа.','Напомнить об окончании скидок и показать, какие вещи ещё можно взять. Только после подтверждения условий.','Показать вещи, которые остались, проверить размеры и наличие.','Показать вещь со скидкой, цену до и после, дать ссылку и срок.','Заказы по товарам со скидкой, остатки по размерам, повторные визиты в каталог.','fashion']
 ]
};
function periods(){return active==='sq'?byPeriod[month]||[]:[]}
function periodOf(d){return d&&periods().find(w=>isoNum(d)>=w[0]&&isoNum(d)<=w[1])}
function periodBar(){
 if(!periods().length)return '';
 return '<div class="track periods"><div class="axis"><b>Волны</b><small>спрос и бриф ↗</small></div>'+periods().map(([a,b,label],i)=>'<button data-a="period:'+i+'" class="period period'+i+'" style="grid-column:span '+(b-a+1)+'"><small>'+a+'–'+b+' '+(month.endsWith('12')?'дек':'янв')+' · '+rows().filter(x=>dateOf(x)&&isoNum(dateOf(x))>=a&&isoNum(dateOf(x))<=b).length+' '+plural(rows().filter(x=>dateOf(x)&&isoNum(dateOf(x))>=a&&isoNum(dateOf(x))<=b).length,'выход','выхода','выходов')+'</small><b>'+esc(label)+'</b></button>').join('')+'</div>'
}
function periodPanel(i){
 const w=periods()[i],l=rows().filter(x=>periodOf(dateOf(x))===w),details=evidence(i);
 openBox(w[2],'<small>'+dateLabel(day(w[0]))+' — '+dateLabel(day(w[1]))+' · '+l.length+' '+plural(l.length,'выход','выхода','выходов')+' · факт '+l.filter(published).length+' · впереди '+l.filter(canMove).length+' · прогноз на оставшиеся выходы '+short(sum(l.filter(canMove)))+' просмотров</small>'+details+'<p>'+esc(w[4])+'</p><h3>Задача для блогеров</h3>'+[0,1,2].map(t=>'<p>'+dot(t)+'<b>'+tiers[t]+' · '+l.filter(x=>tier(x)===t).length+'</b><br>'+esc(w[5+t])+'</p>').join('')+'<h3>Что проверить после волны</h3><p>'+esc(w[8])+'</p>'+(l.length?'<details><summary>Кто выходит в эту волну</summary>'+listing(l)+'</details>':day(w[1])<today()?'<p>Подтверждённых выходов нет.</p>':'<p>Пока нет выходов. Перетащите в этот период кружок из другой волны.</p>'))
 connectEvidence(i);
}
function periodTip(x,d){
 const w=periodOf(d||dateOf(x));if(!w)return '';
 return '<div class="task"><small>Волна · '+dateLabel(day(w[0]))+'–'+dateLabel(day(w[1]))+'</small><h3>'+esc(w[2])+'</h3><p>'+esc(w[5+Math.min(tier(x),2)])+'</p>'+btn('period:'+periods().indexOf(w),'Посмотреть бриф волны','bare')+'</div>'
}


let focusMove=null,undoState=null,scrollLeft=0;
function tabs(){
 const keys=months(),feature=active==='sq'&&keys.includes('2026-12')&&keys.includes('2027-01');
 const choices=feature?[['2026-12','plan','Декабрь · сейчас'],['2026-12','suggest','Декабрь · предложение'],['2027-01','suggest','Январь · предложение']]:[[month,'plan','Сейчас'],[month,'suggest','Предложение']];
 let t=choices.map(([m,v,name])=>btn('scenario:'+m+':'+v,name,m===month&&v===mode?'on':'')).join('');
 return '<div class="switch tabs">'+t+'</div><select id="month" aria-label="Месяц">'+opts(keys.map(m=>[m,monthLabel(m)]),month)+'</select>'
}
const moved=x=>!!validMove(x)&&validMove(x)!==x.d;
const isoNum=d=>Number(d?.slice(-2)),mini=x=>x.n.split(' |')[0].replace(' (YT+VK)',' · YT+VK').replace(' (TG)',' · TG');
const formatDays=xs=>[...new Set(xs.filter(Boolean).sort().map(dateLabel))].join(', ');
function movement(x){return mini(x)+' — '+(x.d&&x.d>=today()?'с '+dateLabel(x.d)+' на ':'назначить на ')+dateLabel(p.moves[x.id])}
function dayGroups(items,name,note){
 const days=[...new Set(items.map(proposed))].sort();
 return days.map(d=>'<div class="dayrow"><time>'+dateLabel(d)+'<small>'+['вс','пн','вт','ср','чт','пт','сб'][new Date(d+'T12:00:00').getDay()]+'</small></time><ul>'+items.filter(x=>proposed(x)===d).map(x=>'<li>'+esc(name(x))+(note&&note(x)?'<small>'+esc(note(x))+'</small>':'')+'</li>').join('')+'</ul></div>').join('')
}
function actionBlock(title,count,body,wide){return '<div class="block'+(wide?' wide':'')+'"><h4>'+title+(count?'<span>'+count+'</span>':'')+'</h4>'+body+'</div>'}
function shushukiState(list,clashes,uncertain,first,changed){
 if(clashes.length)return ['busy','Проверьте выходы на '+dateLabel(day(clashes[0][0]))];
 if(mode==='suggest'&&first&&moved(first))return ['move','Новая дата в предложении · '+dateLabel(proposed(first))];
 if(uncertain.length)return ['wait','Ждём подтверждения выходов'];
 if(list.some(waitingForDate))return ['wait','Осталось согласовать даты'];
 if(mode==='suggest'&&changed.length)return ['move','Есть изменения в датах'];
 if(list.some(x=>canMove(x)&&dateOf(x)===today()))return ['wait','Ждём сегодняшние публикации'];
 if(list.length&&list.every(published))return ['good','Все публикации вышли'];
 if(list.some(x=>canMove(x)&&dateOf(x)))return ['good','Даты расставлены без конфликтов'];
 return ['whisper',''];
}
function recommendations(){
 const all=p.rows.filter(x=>x.month===month),list=rows(),changed=all.filter(moved).sort((a,b)=>p.moves[a.id].localeCompare(p.moves[b.id])),extras=all.filter(x=>x.extra&&proposed(x)),future=list.filter(x=>canMove(x)&&proposed(x)),draft=future.length&&list.every(x=>x.draft);
 const points=[],text=[],push=s=>points.push(s);
 const eventDay=proposed;
 let first=focusMove&&future.find(x=>x.id===focusMove);
 if(mode==='suggest'&&first)push(moved(first)?'Согласовать перенос. '+movement(first)+'.':'Вернули '+mini(first)+' на '+dateLabel(first.d)+'.');
 const origin=first&&periodOf(first.d),destination=first&&periodOf(dateOf(first));
 if(first&&destination&&origin!==destination)push('Обновить бриф под волну «'+destination[2]+'» '+destination[5+Math.min(tier(first),2)]);
 const clashes=warn(list);
 const uncertain=factList();
 if(uncertain.length)push('Сверить в таблице блогеров '+uncertain.length+' '+plural(uncertain.length,'выход','выхода','выходов')+'. '+uncertain.slice(0,2).map(mini).join(', ')+(uncertain.length>2?' и ещё '+(uncertain.length-2):'')+'. До проверки не переносить.');
 const current=periods().length&&today().slice(0,7)===month&&periodOf(today());
 if(current&&mode==='suggest'&&!first){
  const done=list.filter(x=>published(x)&&periodOf(x.d)===current);
  const ahead=future.filter(x=>periodOf(proposed(x))===current);
  const next=done.some(x=>tier(x)===0)?(done.some(x=>tier(x)===1)?2:1):0;
  if(ahead.length){
   const lead=ahead.filter(x=>tier(x)===next).sort((a,b)=>proposed(a).localeCompare(proposed(b)))[0];
   if(lead)push('«'+current[2]+'» · '+done.length+' '+plural(done.length,'выход подтверждён','выхода подтверждены','выходов подтверждено')+'. '+dateLabel(proposed(lead))+' · '+mini(lead)+'. '+current[5+next]);
  }
 }
 if(mode==='plan'){
 if(periods().length&&periodOf(today())&&month===today().slice(0,7)){const w=periodOf(today());push('До '+dateLabel(day(w[1]))+' — «'+w[2]+'» '+w[5])}
 if(clashes.length){const [i,t,xs]=clashes[0];const keep=xs.filter(x=>tier(x)===0).sort((a,b)=>Number(published(b))-Number(published(a))),others=xs.filter(x=>tier(x)===2&&canMove(x));
 push('Разгрузить '+dateLabel(day(i))+'. '+(others.length?'Оставить '+mini(keep[0])+', малые выходы разнести по следующим дням.':'Подобрать другой день для '+keep.filter(canMove).map(mini).join(', ')+'.'))}
 if(changed.length)push('Согласовать предложение: '+changed.length+' '+plural(changed.length,'новая дата','новые даты','новых дат')+(extras.length?' и '+extras.length+' '+plural(extras.length,'блогер','блогера','блогеров')+' из добора':'')+'. Подробности — во вкладке «Предложение».');

 if(!points.length)push('Проверьте даты с авторами и отметьте фактические выходы в таблице блогеров.');
 }else{
 let upcoming=changed.filter(x=>x!==first&&!x.extra&&!x.draft);
 if(upcoming.length){
 const shifts=upcoming.filter(x=>x.d&&x.d>=today()),from=shifts.map(x=>x.d).sort((a,b)=>shifts.filter(x=>x.d===b).length-shifts.filter(x=>x.d===a).length)[0];
 const group=from?shifts.filter(x=>x.d===from):upcoming.filter(x=>eventDay(x)===eventDay(upcoming[0]));
 const actions=group.slice(0,4).map(x=>mini(x)+' → '+dateLabel(eventDay(x))).join(', ');
 push((from?'Перенести с '+dateLabel(from):'Согласовать даты')+' — '+actions+(group.length>4?' и ещё '+(group.length-4):'')+'.');
 }
 if(draft){
 let stages=[0,1,2].map(t=>future.filter(x=>tier(x)===t&&eventDay(x)).sort((a,b)=>eventDay(a).localeCompare(eventDay(b))));
 if(stages.every(g=>g.length))push('Подобрать авторов на '+future.length+' '+plural(future.length,'слот','слота','слотов')+'. Начать с крупных '+dateLabel(eventDay(stages[0][0]))+', подключить средних с '+dateLabel(eventDay(stages[1][0]))+', малых с '+dateLabel(eventDay(stages[2][0]))+'.');
 if(periods().length&&month==='2027-01'&&today()<'2027-01-09')push('Выходы с призывом купить поставить до 8 января: крупные 2–4, средние 4–7, небольшие 6–8. 9 января — только примерка или самовывоз, 10 января без платных выходов.');
 const repeats=future.filter(x=>x.n.startsWith('Повтор'));if(repeats.length)push('Для повторов выбрать лучших по переходам и заказам за декабрь. Даты — '+formatDays(repeats.map(eventDay))+'.')
 }
 if(clashes.length)push('Развести по разным дням выходы '+formatDays(clashes.map(([i])=>day(i)))+'.');
 if(extras.length){let times=extras.map(eventDay).sort();push('На '+dateLabel(times[0])+'–'+dateLabel(times.at(-1))+' согласовать '+extras.length+' дополнительных авторов и бюджет. В брифах 19–25 декабря совместить новогодние образы и подарки.')}
 const additions=upcoming.filter(x=>!x.d);
 if(additions.length&&upcoming.some(x=>x.d))push('Подтвердить даты — '+additions.slice(0,3).map(x=>mini(x)+' '+dateLabel(eventDay(x))).join(', ')+(additions.length>3?' и ещё '+(additions.length-3):'')+'.');
 const unplaced=list.filter(waitingForDate);if(unplaced.length)push('Запросить дату у '+unplaced.slice(0,2).map(mini).join(', ')+(unplaced.length>2?' и ещё '+(unplaced.length-2):'')+'.');
 if(!points.length)push('Предложение совпадает с таблицей блогеров. Перетащите кружок или соберите волну автоматически.');
 }
 if(mode==='suggest'&&!draft&&!first&&(extras.length||changed.length)){
 const wave=points.find(t=>t.startsWith('«')),fact=points.find(t=>t.startsWith('Сверить в таблице'));
 const dates=changed.filter(x=>!x.extra).sort((a,b)=>proposed(a).localeCompare(proposed(b)));
 points.length=0;
 if(extras.length)push('Запустить добор: '+extras.length+' '+plural(extras.length,'блогер','блогера','блогеров')+', первый выход '+dateLabel(extras.map(eventDay).sort()[0])+'. Отправить бриф, согласовать даты и доставку вещей.');
 if(dates.length)push('Согласовать новые даты: '+dates.slice(0,3).map(x=>mini(x)+' '+dateLabel(proposed(x))).join(', ')+(dates.length>3?' и ещё '+(dates.length-3):'')+'.');
 if(fact)push(fact);
 if(clashes.length)push('Развести по разным дням выходы '+formatDays(clashes.map(([i])=>day(i)))+'.');
 if(wave)push(wave);
 }
 if(!list.some(canMove)&&!uncertain.length){points.length=0;push('Публикации завершены. Новых переносов нет.')}
 text.push(...points);if(uncertain.length)text.push('Сверить факт',...uncertain.map(x=>mini(x)+(x.pl?' · '+x.pl:'')));if(changed.length)text.push('Изменения по датам',...changed.map(movement));if(extras.length)text.push('Добор',...extras.map(x=>mini(x)+' — '+dateLabel(eventDay(x))));
 if(draft)text.push('Слоты по дням',...future.slice().sort((a,b)=>eventDay(a).localeCompare(eventDay(b))).map(x=>dateLabel(eventDay(x))+' — '+x.n));
 const blocks=[];
 if(points.length>3)blocks.push(actionBlock('Что ещё решить','',' <ul class="todo">'+points.slice(3).map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul>',true));
 if(uncertain.length)blocks.push(actionBlock('Сверить факт в таблице блогеров',uncertain.length,'<div class="chips">'+uncertain.map(x=>'<span>'+esc(mini(x))+(x.pl?'<small>'+esc(x.pl)+'</small>':'')+'</span>').join('')+'</div>',true));
 if(changed.length)blocks.push(actionBlock('Переносы и новые даты',changed.length,dayGroups(changed,mini,x=>{if(x.d)return 'было '+dateLabel(x.d);const n=String(x.note||'').split('\n')[0].trim();return 'нет даты в таблице'+(n&&!/трекер/i.test(n)?' · в пометке: «'+(n.length>60?n.slice(0,59).trim()+'…':n)+'»':'')})));
 if(extras.length)blocks.push(actionBlock('Добор',extras.length,dayGroups(extras,mini)));
 if(draft)blocks.push(actionBlock('Слоты по дням',future.length,dayGroups(future,x=>x.n),true));
 const visible=points.slice(0,3);
 const [mood,caption]=shushukiState(list,clashes,uncertain,first,changed);
 return '<aside class="advice"><div class="line"><div class="mascot-title"><img src="shushuki/'+mood+'.webp" width="81" height="54" data-mood="'+mood+'" alt=""><div><h3>Что сделать</h3>'+(caption?'<small>'+esc(caption)+'</small>':'')+'</div></div><div class="actions">'+(mode==='suggest'&&undoState?.id===active&&undoState?.month===month&&undoState.version===p.version?btn('backmove','Отменить перенос','bare'):'')+btn('copy','Скопировать','bare')+'</div></div><div class="pointset">'+visible.map(t=>'<p>'+esc(t)+'</p>').join('')+'</div>'+(text.length>visible.length?'<details><summary>Все действия по датам</summary><div class="plan">'+blocks.join('')+'</div></details>':'')+'<textarea id="copyText" hidden>'+esc(monthLabel(month)+' · '+p.name+'\n'+text.map(t=>['Сверить факт','Изменения по датам','Добор','Слоты по дням'].includes(t)?'\n'+t:t).join('\n'))+'</textarea></aside>'
}
function plural(n,a,b,c){return n%100>=11&&n%100<=14?c:n%10===1?a:[2,3,4].includes(n%10)?b:c}
function brandTrack(days,cell,axis){
 if(active!=='sq')return '';
 const num=(s,d)=>Number.isSafeInteger(s.daily[d])&&s.daily[d]>=0?s.daily[d]:null;
 const sums=days.map(d=>{const v=brand.map(s=>num(s,d)).filter(n=>n!==null);return v.length&&num(brand[0],d)!==null?v.reduce((a,b)=>a+b,0):null});
 const last=days.filter((d,i)=>sums[i]!==null).at(-1),before=days.map(prevYearDay);
 if(!last&&!before.some(n=>n))return '';
 const top=Math.max(1,...sums.filter(n=>n!==null),...before.filter(n=>n!==null)),thousands=n=>(n/1000).toFixed(1).replace('.',',')+'т',height=n=>Math.max(3,62*n/top);
 return axis('Запросы бренда',(last?'Вордстат · по '+dateLabel(last):'Вордстат')+'<br><i class="prevkey"></i>фон — год назад',days.map((d,i)=>{const n=sums[i],was=before[i];
  const yearAgo=was?'Год назад в эту неделю ≈ '+fmt(Math.round(was))+' в день':'';
  const back=was?'<i class="prevyear" title="'+esc(yearAgo)+'" style="height:'+height(was)+'px"></i>':'';
  if(n===null)return cell(d,back);
  const hint=dateLabel(d)+' · '+fmt(n)+' запросов\n'+(yearAgo?yearAgo+'\n':'')+brand.map(s=>s.phrase+': '+(num(s,d)===null?'нет данных':fmt(num(s,d)))).join('\n');
  return cell(d,back+'<div class="bar brandbar" title="'+esc(hint)+'" style="height:'+height(n)+'px"><small>'+thousands(n)+'</small></div>')}).join(''),'bars queries')
}
function waves(list){
 const days=Array.from({length:nDays()},(_,i)=>day(i+1)),groups=days.map(d=>list.filter(x=>dateOf(x)===d)),top=Math.max(1,...groups.map(sum));
 let ticks='',bars='',bands='',marked=warn(list).map(a=>a[0]);
 const cell=(d,html,c='')=>'<div data-date="'+d+'" class="cell '+(new Date(d+'T12:00:00').getDay()%6===0?'weekend ':'')+(d===today()?'current ':'')+c+'">'+html+'</div>';
 days.forEach((d,i)=>{
 let l=groups[i],v=sum(l);
 ticks+=cell(d,'<span>'+(i+1)+'</span>',marked.includes(i+1)?'flag':'');
 bars+=cell(d,(v?'<div class="bar" title="'+dateLabel(d)+' · '+fmt(v)+' просмотров" style="height:'+Math.max(3,68*v/top)+'px">'+(v/top>.09?'<small>'+(v>=1000000?(v/1000000).toFixed(1).replace('.',',')+'м':Math.round(v/1000)+'т')+'</small>':'')+colors.map((c,t)=>'<i style="background:'+c+';height:'+100*sum(l.filter(x=>tier(x)===t))/v+'%"></i>').join('')+'</div>':''))}
 );
 const axis=(title,desc,rest,c='')=>'<div class="track '+c+'"><div class="axis"><b>'+title+'</b><small>'+desc+'</small></div>'+rest+'</div>';
 for(let t=0;t<4;t++){
 let lane=list.filter(x=>tier(x)===t&&dateOf(x));if(t===3&&!lane.length)continue;
 let max=Math.max(1,...list.map(fv)),last=-10;
 bands+=axis(dot(t)+tiers[t],lane.length+' · '+(t===3?'нет данных':short(sum(lane))),days.map((d,i)=>{
 let xs=groups[i].filter(x=>tier(x)===t).sort((a,b)=>fv(b)-fv(a)),label=xs.length&&t===0&&i-last>=4;if(label)last=i;
 return cell(d,xs.map((x,j)=>{
 let size=Math.max(12,Math.round(9+26*Math.sqrt(fv(x)/max))),can=canMove(x);
 const hint=[x.n,dateLabel(dateOf(x)),x.pl,(Number.isFinite(p.fact?.[x.id])?fmt(fv(x))+' просмотров по факту, в плане '+fmt(x.v):fmt(x.v)+' просмотров'),status(x)].filter(Boolean).join(' · ');
 return '<button class="bubble '+(can?'free':'fixed')+(published(x)?' posted':'')+(moved(x)&&mode==='suggest'?' changed':'')+(x.extra?' extra':'')+(focusMove===x.id?' focusdot':'')+'" data-b="'+x.id+'" aria-label="'+esc(hint)+'" style="--s:'+size+'px;--c:'+colors[t]+'">'+(published(x)?'✓':needsFact(x)?'?':'')+'</button>'+(j===0&&label?'<small class="bname '+(i<2?'start':i>days.length-3?'end':'')+'">'+esc(x.draft?x.n.split(' · ').at(-1):mini(x))+'</small>':'')
 }).join(''),'slot')
 }).join(''),'lane lane'+t)
 }
 return '<div class="pan"><div class="wavegrid" style="--cols:'+days.length+'">'+periodBar()+axis('Просмотры',list.some(x=>Number.isFinite(p.fact?.[x.id]))?'факт и прогноз по публикациям':'прогноз по публикациям',bars,'bars')+axis('День месяца','',ticks,'ticks')+bands+brandTrack(days,cell,axis)+'</div></div><div class="tip" hidden></div>'
}
function attachWaves(){
 const pan=$('.pan');if(!pan)return;
 pan.scrollLeft=scrollLeft;pan.onscroll=()=>{scrollLeft=pan.scrollLeft};
 let tip=$('.tip'),grid=$('.wavegrid'),drag=null;
 function hint(b,d,e){
  tip.textContent=d||b.getAttribute('aria-label');tip.hidden=false;
  const r=b.getBoundingClientRect();tip.style.left=Math.max(5,Math.min(innerWidth-tip.offsetWidth-5,(e?.clientX||r.left+r.width/2)-tip.offsetWidth/2))+'px';tip.style.top=Math.max(4,r.top-tip.offsetHeight-9)+'px'
 }
 function stop(b){drag=null;tip.hidden=true;b.style.transform='';b.classList.remove('dragging');grid.querySelectorAll('.drop').forEach(c=>c.classList.remove('drop'))}
 for(const b of grid.querySelectorAll('.bubble')){
 const x=rows().find(x=>x.id===b.dataset.b);
 b.onmouseenter=()=>{if(!drag)hint(b)};b.onmouseleave=()=>{if(!drag)tip.hidden=true};
 b.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();tip.hidden=true;item(x)}};
 b.onpointerdown=e=>{
 if(busy||e.button!==0||!e.isPrimary)return;
 e.preventDefault();b.setPointerCapture(e.pointerId);drag={x:e.clientX,scroll:pan.scrollLeft,from:isoNum(dateOf(x)),next:isoNum(dateOf(x)),delta:false};hint(b);
 };
 b.onpointermove=e=>{
 if(!drag||!b.hasPointerCapture(e.pointerId)||!canMove(x))return;
 const dx=e.clientX-drag.x+pan.scrollLeft-drag.scroll;if(!drag.delta&&Math.abs(dx)<4)return;
 drag.delta=true;b.classList.add('dragging');
 const bounds=pan.getBoundingClientRect();
 if(e.clientX>bounds.right-28)pan.scrollLeft+=12;if(e.clientX<bounds.left+115)pan.scrollLeft-=12;
 const w=$('.ticks .cell').getBoundingClientRect().width;
 let next=Math.min(nDays(),Math.max(1,drag.from+Math.round(dx/w)));drag.next=next;
 b.style.transform='translateX('+((next-drag.from)*w)+'px) scale(1.14)';
 for(let c of grid.querySelectorAll('.cell'))c.classList.toggle('drop',c.dataset.date===day(next));
 hint(b,day(next)<today()?'Эта дата уже прошла':mini(x)+' · '+dateLabel(dateOf(x))+' → '+dateLabel(day(next))+(periodOf(day(next))?' · '+periodOf(day(next))[3]:''),e)
 };
 b.onpointercancel=()=>stop(b);
 b.onpointerup=async e=>{
 if(!drag)return;let {next,delta,from}=drag;stop(b);
 if(!delta){item(x);return}if(next===from||busy)return;
 await changeDay(x,day(next))
 }
 }
}
async function changeDay(x,d){
 if(!x||busy)return;
 if(!canMove(x)){notice('Сначала сверьте факт в таблице блогеров');return}
 if(d&&(d<earliestDay()||d>day(nDays()))){notice('Выберите дату с '+dateLabel(earliestDay())+' до конца месяца');return}
 const moves={...p.moves},before=mode,oldFocus=focusMove;
 if(!d||d===x.d)delete moves[x.id];else moves[x.id]=d;
 undoState={id:active,month,version:p.version+1,moves:{...p.moves}};
 focusMove=x.id;mode='suggest';
 try{await save({...p,moves},'Предложение обновлено · '+mini(x)+' → '+dateLabel(d||x.d))}
 catch(e){mode=before;focusMove=oldFocus;undoState=null;showError(e)}
}

function showError(e){const target=$('#modal[open] section');if(!target)return notice(e.message);let el=target.querySelector('.error');if(!el){el=document.createElement('p');el.className='error';el.role='alert';target.append(el)}el.textContent=e.message;el.scrollIntoView({block:'nearest'})}
function getId(s){const id=s?.match(/^https:\/\/docs\.google\.com\/spreadsheets\/d\/([\w-]{25,100})(?:\/|$)/)?.[1];if(!id)throw Error('Нужна ссылка на Google Таблицы');return id}
function download(data,name,type){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
function toCSV(){let csv=Papa.unparse([['Блогер','Площадка','Дата выхода ПЛАН','Дата выхода ФАКТ','Статус публикации','Прогноз просмотров','Размер','Исходная дата','Примечание'],...rows().map(x=>[x.n,x.pl,dateOf(x),published(x)?x.d:'',published(x)?'Опубликовано':status(x),x.v||'',tiers[tier(x)],x.d,x.note])],{delimiter:';',escapeFormulae:true});download('\ufeff'+csv,p.name+' '+month+' '+mode+'.csv','text/csv')}
async function adminPanel(){
 const r=await api('admin'),when=t=>t?new Date(t*1000).toLocaleString('ru-RU',{timeZone:'Europe/Moscow',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}):'не входили';
 const list=r.projects.slice().sort((a,b)=>(b.created||0)-(a.created||0));
 openBox('Админка','<p>Проектов: '+list.length+' · создано самостоятельно: '+list.filter(x=>x.created).length+' · вход команды: '+esc(when(r.team?.last))+'</p>'+list.map(x=>'<div class="preview"><b>'+esc(x.name)+'</b><br><small>'+esc(x.owner)+' · '+(x.created?'создан '+esc(when(x.created)):'проект команды')+'<br>последний вход: '+esc(when(x.last))+' · входов: '+Number(x.count)+' · строк: '+Number(x.rows)+' · '+(x.password?'свой пароль есть':'без своего пароля')+'</small></div>').join(''));
}
const guide='<details><summary>Как создать календарь для другого бренда</summary><ol><li>Нажмите «Создать календарь» на экране входа: название, ваше имя и контакт, пароль. Команда MG может вместо этого нажать «＋ План» внутри сервиса.</li><li>Напишите название бренда и месяц для строк, где нет даты.</li><li>Подготовьте таблицу со столбцами «Блогер», «Дата выхода ПЛАН» или «Дата» и «Прогноз просмотров». Если уже есть факт, добавьте «Дата выхода ФАКТ» и «Статус публикации». Образец CSV скачивается в окне «Новый план».</li><li>Вставьте ссылку на Google Таблицу, открытую по ссылке, и нажмите «Проверить ссылку». Или загрузите файл XLSX или CSV.</li><li>Посмотрите, сколько строк прочитано, сколько без даты и без прогноза, и сохраните проект.</li><li>Пароль, который вы придумали при создании, открывает только ваш календарь. Для проекта, заведённого командой MG, отдельный пароль задаётся в «Источники» → «Отдельный вход для этого проекта».</li></ol><p>У нового проекта есть календарь, перенос выходов, пересечения, «Что сделать», «Бриф и сценарии» и скачивание CSV. Волны с брифами, спрос по Вордстату, запросы бренда и «Товары и продажи» настроены только для Снежной Королевы.</p></details>';
function help(){openBox('Как пользоваться','<p>Volna Influence показывает, кто из блогеров и когда выходит. Данные берутся из медиаплана и таблицы блогеров со статусами. Сервис подсвечивает дни, где крупные выходы накладываются друг на друга или на малые, чтобы развести их по датам.</p><p>Нажмите на название волны, чтобы сравнить спрос по неделям за три зимы. В «Почему именно сейчас?» можно выбрать запрос и сезон, загрузить показатели бренда и проверить предлагаемые переносы до сохранения.</p><p>В предложении ✓ означает подтверждённый выход. Прогноз охватывает только оставшиеся публикации, включая кандидатов. Прошедшие даты без факта собраны в разделе «Сверить факт». Внесите факт или новый план в таблицу блогеров, и календарь учтёт его при обновлении.</p><ol><li>Через «＋ План» создайте проект. Вставьте ссылку Google Sheets или выберите Excel. Для существующего проекта открывайте «Источники».</li><li>Выберите «Декабрь · сейчас» или предложение. Нажмите на название волны, чтобы увидеть ситуацию покупателя и бриф. Под ним — прогноз просмотров: столбик складывает прогнозы всех публикаций этого дня. Это прогноз на публикацию целиком, а не просмотры за сутки. Ниже каждый кружок обозначает выход. Нажмите на него для деталей. Январские слоты и дополнительные кандидаты требуют согласования.</li><li>В «Бриф и сценарии» загрузите файлы и отредактируйте выделенные тезисы.</li><li>Нажмите «Собрать волну» или перетащите кружок на нужный день. На телефоне меняйте дату в карточке. Изменения в «Предложении» общие для команды.</li><li>Сравните с таблицей блогеров и скачайте нужную версию в CSV. Исходная таблица остаётся без изменений.</li></ol>'+guide+(active==='sq'?'<details><summary>Откуда берутся данные</summary><ul class="src"><li><b>Блогеры, площадки, прогноз просмотров.</b> Листы «МП ноябрь» и «МП декабрь» таблицы блогеров. По прогнозу просмотров одной публикации блогер попадает в крупные, средние или малые, от прогноза зависит размер кружка.</li><li><b>«Вышло», даты и «Сверить факт».</b> Лист «Статус реализации» той же таблицы: плановая и фактическая дата, статус публикации.</li><li><b>«Декабрь · сейчас».</b> Список и даты как в таблице блогеров. Сервис ничего в неё не записывает.</li><li><b>«Декабрь · предложение».</b> Те же данные плюс то, что команда меняет в сервисе: новые даты и кандидаты. Кандидаты — блогеры из раздела «Добор на декабрь» листа «МП декабрь». Их даты предложены сервисом и не согласованы.</li><li><b>«Январь · предложение».</b> В таблице блогеров января ещё нет. Слоты и их размеры — черновик команды, авторов и дат в нём нет.</li><li><b>Ноябрь.</b> Список блогеров из таблицы. Просмотры по факту взяты с листа «Отчет» и сложены по всем площадкам одного блогера. Их загрузили один раз, они сами не обновляются. Пока факта нет, показан прогноз.</li><li><b>Как часто обновляется таблица.</b> Раз в час, пока доступен компьютер с автоматизацией. Если данные устарели, дата последнего обновления указана в «Источниках».</li><li><b>Волны, брифы и подсказки.</b> Названия волн и задачи для блогеров написала команда, это гипотезы. Исследования по частоте и интервалам собраны в «О подходе».</li><li><b>Спрос по неделям.</b> Яндекс Вордстат, Россия. Недельные запросы за три зимы сохранены в сервисе и дополняются свежими неделями из файла отчёта по Вордстату.</li><li><b>Строка «Запросы бренда».</b> Вордстат, точные фразы «Снежная королева интернет магазин», «купить», «пуховик», «шуба», «дубленки», сумма по дням. Файл обновляется каждые 6 часов, но Вордстат отдаёт дни с отставанием в 1–2 дня.</li><li><b>«Товары и продажи».</b> Вещи — из ссылок в столбце «Список вещей» листа «Статус реализации». Просмотры, корзины и покупки — из выгрузки Яндекс Метрики, которую вы загружаете сами.</li><li><b>Стоимость.</b> В сервисе её нет, бюджеты и лимиты ведутся в таблице блогеров.</li></ul></details>':'')+'<details><summary>Как устроена волна</summary>'+method+'</details>')}
function briefs(){
 let attached={},files=[...(p.files||[])];
 openBox('Бриф и сценарии','<p>Загрузите один или несколько файлов. Сервис выберет фразы о продукте, его преимуществах и целевом действии. Проверьте формулировки перед сохранением.</p><label>PDF с текстом, DOCX, TXT, XLSX, CSV<input type="file" id="docs" multiple accept=".txt,.md,.docx,.xlsx,.csv,.pdf"></label><small id="docsinfo">'+esc(files.join(', '))+'</small><label>Главные тезисы · по одному на строку<textarea rows="7" id="points">'+esc((p.points||[]).join('\n'))+'</textarea></label><p>Тезисы из строк с именами появятся в карточках блогеров. Команда увидит только сохранённые выдержки и названия файлов.</p>'+btn('savebrief','Сохранить тезисы','blue'));
 $('#docs').onchange=async e=>{
 const b=$('[data-a=savebrief]');b.disabled=true;let texts=[];try{
 for(let f of e.target.files){$('#docsinfo').textContent='Читаю '+f.name;let result=await briefText(f);texts.push(result.body);for(let [n,t] of result.named){let keys=keyPoints(t,2);if(keys.length)attached[norm(n)]=keys.join(' ')}files.push(f.name)}
 let points=texts.flatMap(t=>keyPoints(t));if(!points.length)throw Error('Не удалось выделить фразы. Проверьте текст или заполните тезисы вручную.');
 $('#points').value=[...new Set(points)].slice(0,12).join('\n');$('#docsinfo').textContent=files.join(', ')+' · Совпало по имени: '+new Set(p.rows.filter(x=>attached[norm(x.n)]).map(x=>x.n)).size;
 }catch(e){$('#docsinfo').textContent='Проверьте файл';showError(e)}finally{b.disabled=false}
 };
 $('[data-a=savebrief]').onclick=async()=>{try{await save({...p,files:[...new Set(files)],points:$('#points').value.split('\n').map(s=>s.trim()).filter(Boolean),rows:p.rows.map(x=>attached[norm(x.n)]?{...x,sc:attached[norm(x.n)]}:x)},'Тезисы сохранены')}catch(e){showError(e)}}
}
const stamp=()=>new Date().toLocaleString('ru-RU',{timeZone:'Europe/Moscow',dateStyle:'short',timeStyle:'short'})+' МСК';
function updated(old,rows,patch){
 let prev=new Map(old.rows.map(x=>[norm(x.n.replace(/ *\((TG|YT\+VK)\)$/i,''))+'|'+x.month+'|'+x.pl,x])),moves={};
 for(let x of rows){let y=prev.get(norm(x.n)+'|'+x.month+'|'+x.pl);if(!y)continue;if(!x.sc)x.sc=y.sc;if(!x.done&&!x.check&&old.moves[y.id]&&(!x.d||x.d===y.d))moves[x.id]=old.moves[y.id]}
 const drafts=old.rows.filter(x=>x.draft&&!rows.some(y=>y.month===x.month)||x.extra&&rows.some(y=>y.month===x.month)&&!rows.some(y=>y.month===x.month&&norm(y.n)===norm(x.n)));for(let x of drafts)if(old.moves[x.id])moves[x.id]=old.moves[x.id];
 return {...old,...patch,rows:[...rows,...drafts],moves}
}
const platformNames={IG:'ИГ',TG:'ТГ',VK:'ВК',YT:'Youtube'};
// Охват факт из таблицы, иначе 80% фактических просмотров (ТГ — 100%).
const reachOf=x=>x.fr||(x.fv?Math.round(x.fv*(x.pl==='TG'?1:.8)):0);
// Таблица «план / реализовано / в работе»: одна сетка для окна, копирования и картинки.
// Охват прогноз по тому же правилу, что и факт: 80% просмотров из медиаплана, ТГ — 100%.
const planReach=x=>Math.round((x.v||0)*(x.pl==='TG'?1:.8));
const tableNames={TG:'ТГ',IG:'ИГ',VK:'ВК',YT:'YT',MAX:'MAX',TikTok:'Тик-Ток'};
function statusGrid(r){
 const c=(t,o={})=>({t:String(t),...o}),num=n=>n?n.toLocaleString('ru-RU'):'',gap=c('',{plain:true});
 const pls=[...new Set(['TG','IG','VK','YT',...r.done.map(x=>x.pl),...r.work.map(x=>x.pl)])];
 const cells=(a,reach)=>a.length?[c(a.length),c(new Set(a.map(x=>x.who)).size),c(reach?num(reach(a))||'нет данных':'',{right:true})]:[c(''),c(''),c('')];
 const sum=(f,a)=>a.reduce((s,x)=>s+f(x),0),done=a=>sum(reachOf,a),plannedReach=sum(planReach,r.all);
 // «В работе» по охвату, как у клиента: весь план минус реализованное, только итогом.
 const left=Math.max(0,plannedReach-done(r.done));
 const head=t=>c(t,{bold:true,gray:true}),total=(a,f)=>cells(a,f).map(x=>({...x,bold:true,big:true}));
 const plan=(k,v)=>[gap,gap,c(k,{span:2,right:true}),c(v,{span:2}),gap,gap];
 return [
  [gap,c(p.name+' / план '+r.name,{span:7,bold:true,gray:true,big:true})],
  plan('публикаций',r.all.length),plan('авторов',new Set(r.all.map(x=>x.who)).size),plan('охват*',num(plannedReach)),
  [c('',{span:8,plain:true})],
  [gap,c('РЕАЛИЗОВАНО на '+dateLabel(today()),{span:3,bold:true,gray:true}),gap,c('В РАБОТЕ до '+dateLabel(r.until),{span:3,bold:true,gray:true})],
  [gap,head('Публикации'),head('Авторы'),head('Охват'),gap,head('Публикации'),head('Авторы'),head('Охват*')],
  ...pls.map(pl=>[c(tableNames[pl]||pl||'Без площадки',{plain:true,bold:true}),...cells(r.done.filter(x=>x.pl===pl),done),gap,...cells(r.work.filter(x=>x.pl===pl))]),
  [c('Итого',{plain:true,bold:true}),...total(r.done,done),gap,...total(r.work,()=>left)],
  [gap,c('* план — прогноз по медиаплану (80% просмотров, в ТГ — 100%); в работе — план минус реализованное',{span:7,plain:true,small:true})]
 ]
}
const gridHtml=g=>'<table class="stat">'+g.map(row=>'<tr>'+row.map(x=>'<td'+(x.span?' colspan="'+x.span+'"':'')+' class="'+['plain','gray','bold','big','right','small'].filter(k=>x[k]).join(' ')+'">'+esc(x.t)+'</td>').join('')+'</tr>').join('')+'</table>';
const gridText=g=>g.map(row=>row.flatMap(x=>[x.t,...Array((x.span||1)-1).fill('')]).join('\t')).join('\n');
function gridImage(g){
 const w=[90,112,80,130,26,112,80,130],h=32,pad=16,s=2,cv=document.createElement('canvas');
 const width=w.reduce((a,b)=>a+b)+pad*2,height=g.length*h+pad*2;cv.width=width*s;cv.height=height*s;
 const k=cv.getContext('2d');k.scale(s,s);k.fillStyle='#fff';k.fillRect(0,0,width,height);k.textBaseline='middle';
 g.forEach((row,i)=>{let col=0,x=pad;const y=pad+i*h;
  for(const cell of row){const n=cell.span||1,cw=w.slice(col,col+n).reduce((a,b)=>a+b,0);
   if(cell.gray){k.fillStyle='#d9d9d9';k.fillRect(x,y,cw,h)}
   if(!cell.plain){k.strokeStyle='#222';k.lineWidth=1;k.strokeRect(x+.5,y+.5,cw,h)}
   k.fillStyle='#111';k.font=(cell.bold?'700 ':'400 ')+(cell.small?12:cell.big?17:14)+'px Onest,Arial,sans-serif';
   k.textAlign=cell.right?'right':cell.plain?'left':'center';
   k.fillText(cell.t,cell.right?x+cw-8:cell.plain?x+2:x+cw/2,y+h/2,cw-8);
   col+=n;x+=cw}
 });
 cv.toBlob(b=>download(b,'Сводка '+p.name+' '+today()+'.png','image/png'))
}
function statusReport(until){
 const list=p.rows.filter(x=>x.month===month&&!x.extra&&!x.draft);
 const parts=rr=>rr.flatMap(x=>{const a=x.parts?.length?x.parts:String(x.pl||'').split('+').filter(Boolean).map(pl=>({pl})),own=a.some(y=>y.v);return a.map((y,i)=>({...y,v:own?y.v||0:i?0:x.v,who:norm(x.n.replace(/ *\((TG|YT\+VK)\)$/i,''))}))});
 const all=parts(list),done=parts(list.filter(published)),rest=list.filter(x=>!published(x));
 const near=rest.filter(x=>x.d&&x.d<=until),work=parts(near);
 const count=a=>a.length+' '+plural(a.length,'публикация','публикации','публикаций')+' / '+new Set(a.map(x=>x.who)).size+' '+plural(new Set(a.map(x=>x.who)).size,'автор','автора','авторов');
 const name=new Date(month+'-15T12:00:00').toLocaleDateString('ru-RU',{month:'long'});
 const late=near.filter(x=>x.d<today()),after=parts(rest.filter(x=>x.d>until)),undated=parts(rest.filter(x=>!x.d)),noFact=done.filter(x=>!reachOf(x));
 // Что проверить перед отправкой: по строке на автора.
 const names=(a,extra)=>[...a.reduce((m,x)=>m.set(x.n,[...(m.get(x.n)||[]),x.pl].filter(Boolean)),new Map())].map(([n,pl])=>n+' ('+extra(n,[...new Set(pl)])+')');
 const author=a=>a.map(y=>({...y,n:list.find(x=>norm(x.n.replace(/ *\((TG|YT\+VK)\)$/i,''))===y.who)?.n||y.who}));
 const notes=[
  ['Нет фактических просмотров в листе «Отчет» (в охват не вошли)',names(author(noFact),(n,pl)=>pl.map(x=>platformNames[x]||x).join(', '))],
  ['Дата выхода прошла, а даты факта нет',late.map(x=>x.n+' ('+[[...new Set(parts([x]).map(y=>platformNames[y.pl]||y.pl))].join(', ')||'соцсеть не указана',dateLabel(x.d)].join(' · ')+')')],
  ['Нет даты выхода',names(author(undated),(n,pl)=>pl.map(x=>platformNames[x]||x).join(', '))]
 ].filter(x=>x[1].length);
 const later=after.length?'Запланированы после '+dateLabel(until)+': '+count(after)+'.':'';
 return {all,done,work,name,until,notes,later}
}
function clientStatus(){
 const d=new Date(today()+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+((7-d.getUTCDay())%7||7));
 openBox('Сводка за месяц','<p>'+esc(p.stamp||'')+'</p><label>В работе до<input type="date" id="until" value="'+d.toISOString().slice(0,10)+'"></label><div id="statusTable"></div><div class="actions"><button type="button" class="blue" id="copyStatus">Скопировать</button><button type="button" id="statusImage">Скачать картинкой</button></div><div id="statusNotes"></div>');
 let grid;const paint=()=>{const r=statusReport($('#until').value||today());grid=statusGrid(r);$('#statusTable').innerHTML=gridHtml(grid);$('#copyStatus').textContent='Скопировать';$('#statusNotes').innerHTML=admin?(r.notes.length?'<h3>Что проверить</h3>'+r.notes.map(([title,items])=>'<p><b>'+esc(title)+'</b></p><ul>'+items.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>').join(''):'')+(r.later?'<p><small>'+esc(r.later)+'</small></p>':''):''};
 $('#until').onchange=paint;paint();
 $('#statusImage').onclick=()=>gridImage(grid);
 $('#copyStatus').onclick=async()=>{const text=gridText(grid),html=gridHtml(grid).replace(/<td/g,'<td style="border:1px solid #999;padding:2px 8px"');try{await navigator.clipboard.write([new ClipboardItem({'text/html':new Blob([html],{type:'text/html'}),'text/plain':new Blob([text],{type:'text/plain'})})])}catch{await navigator.clipboard.writeText(text)}$('#copyStatus').textContent='Скопировано'}
}
function sources(isNew=false){
 const url=isNew?'':p.source||'';
 openBox(isNew?'Новый план':'Источники проекта',(isNew?'':'<p>'+esc(p.stamp)+'</p><p>'+(!p.source?'Источник — загруженный файл.':p.remote?'Проверяем ссылку каждые 30 минут при открытом календаре.':p.hourly?'Таблица проверяется раз в час через Codex, пока Mac доступен и в Chrome открыт доступ к Google. Время последней успешной выгрузки указано выше.':p.synced?'Закрытая таблица подключена через Google Apps Script.':'Автообновление не подключено. Выполните настройку ниже для закрытой таблицы.')+'</p>')+
 '<label>Название проекта<input id="name" maxlength="75" value="'+(isNew?'':esc(p.name))+'" placeholder="Бренд или кампания"></label><label>Месяц для строк без даты<input type="month" id="base" value="'+(isNew?today().slice(0,7):month)+'"></label>'+
 '<label>Ссылка на Google Таблицы<input id="source" placeholder="https://docs.google.com/spreadsheets/…" value="'+esc(url)+'"></label><div class="actions">'+btn('readlink','Проверить ссылку','blue')+(url.startsWith('https://docs.google.com/spreadsheets/')?'<a target="_blank" rel="noopener" href="'+esc(url)+'">Открыть таблицу блогеров ↗</a>':'')+'</div>'+
 '<details><summary>Синхронизация закрытой таблицы</summary><p>Если ссылка доступна только в вашем аккаунте, загрузите Excel для первого импорта. Затем в сохранённом проекте подключите скрипт Google. Сервер не получает ваши пароли Google.</p>'+(isNew?'':btn('pair','Подключить Google Apps Script'))+'</details>'+
 '<label>Или загрузите план и статусы · XLSX, CSV<input type="file" multiple id="tracker" accept=".xlsx,.csv"></label><details><summary>Какие столбцы нужны</summary><p>«Блогер», «Дата выхода ПЛАН» или «Дата». Для факта добавьте «Дата выхода ФАКТ» и «Статус публикации», для распределения — «Прогноз просмотров». Распознаются отдельные листы МП и «Статус реализации». Несколько площадок одного автора с одной датой в СК группируются. Для других форматов используйте образец.</p>'+btn('example','Скачать образец CSV')+'</details><div id="importInfo"></div>'+(!isNew&&admin?'<details><summary>Отдельный вход для этого проекта</summary><p>По этому паролю открывается только этот календарь: его можно смотреть и менять. Пароль команды по-прежнему открывает все проекты.</p><label>Новый пароль · не короче 10 символов<input type="password" id="accesspw" autocomplete="new-password"></label><div class="actions">'+btn('setaccess','Сохранить пароль','blue')+btn('dropaccess','Отключить вход')+'</div><p id="accessInfo"></p></details>':''));
 if(!isNew&&admin)api('access').then(r=>{const i=$('#accessInfo');if(i)i.textContent=r.set?'Отдельный пароль задан.':'Отдельного пароля пока нет.'}).catch(()=>{});
 const run=async online=>{
 let block=$('#importInfo');block.textContent='Читаю данные…';let files=[...$('#tracker').files],link=$('#source').value.trim(),base=$('#base').value;
 try{if(!base)throw Error('Выберите месяц.');let tabs={};if(link)getId(link);
 if(online){tabs=book(await api('public',{sheet:getId(link)}))}
 else for(let f of files){let data=await fileTabs(f);for(let [k,v] of Object.entries(data))tabs[k+' #'+Object.keys(tabs).length]=v}
 let rr=combine(tabs,base);let no=rr.filter(x=>!x.d).length,nv=rr.filter(x=>!x.v).length;
 block.innerHTML='<p>Выходов — '+rr.length+' · Без даты — '+no+' · Без прогноза — '+nv+'</p><p>'+esc(rr.slice(0,4).map(x=>x.n).join(', '))+'…</p>'+(isNew?'':'<p>После подтверждения загруженные строки заменят план проекта за все месяцы. Проверьте состав книги.</p>')+btn('approve',isNew?'Создать проект':'Обновить план','blue');
 $('[data-a=approve]').onclick=async()=>{try{
 const name=$('#name').value.trim();if(!name)throw Error('Укажите название проекта');
 let patch={name,source:link,hourly:!online&&link===p?.source&&!!p?.hourly,remote:online,stamp:(online?'Google Sheets':'Excel / CSV')+' · '+stamp(),at:Math.floor(Date.now()/1000)};
 await save(isNew?{...patch,rows:rr,points:[],files:[],moves:{},version:0}:updated(p,rr,patch),'План загружен',isNew?crypto.randomUUID():active)
 }catch(e){showError(e)}}
 }catch(e){block.textContent=e.message}
 };
 $('#tracker').onchange=()=>run(false);$('[data-a=readlink]').onclick=()=>run(true)
}

async function connect(){
 const link=$('#source').value.trim(),sheet=getId(link);if(link!==p.source)throw Error('Сначала сохраните ссылку вместе с планом.');
 openBox('Подключить закрытую таблицу','<p>В аккаунте читателя создайте отдельный проект в <a href="https://script.google.com/home/start" rel="noopener" target="_blank">Google Apps Script</a>. Исходная таблица останется без изменений.</p><ol><li>Скачайте код ниже и вставьте его вместо содержимого Code.gs. Храните файл как пароль. При повторном скачивании прежний ключ перестанет работать.</li><li>Сохраните и запустите функцию connectVolna. Разрешите чтение таблицы и отправку выбранных полей на сервер Volna.</li><li>Скрипт передаст даты, авторов, площадки, просмотры и статусы каждые 30 минут. При следующем открытии календаря или пока он открыт данные обновятся. Для отключения удалите триггер syncVolna в Apps Script.</li></ol>'+btn('getcode','Скачать код для Google','blue'));
 $('[data-a=getcode]').onclick=async()=>{try{const tpl=await(await fetch('sync.txt')).text();const res=await api('pair',{sheet});download(tpl.replace('SHEET_ID',sheet).replace('SYNC_KEY',res.key).replace('PUSH_URL',new URL('api.php?do=push',apiRoot).href),'Volna.gs','text/plain');$('#modal').close()}catch(e){showError(e)}}
}
/* Автообновление: скрипт Google присылает листы на сервер после правок в таблице. */
const autoCode=`/** @OnlyCurrentDoc */
// Volna Influence: таблица сама присылает данные после правок. Храните файл как пароль.
// Вставьте в скрипт самой таблицы: Расширения → Apps Script.
const KEY = 'AUTO_KEY', SHEET = 'SHEET_ID', ENDPOINT = 'PUSH_URL';
// Запустите эту функцию один раз.
function start() {
  ScriptApp.getProjectTriggers().filter(t => ['changed', 'send'].includes(t.getHandlerFunction())).forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('changed').forSpreadsheet(SpreadsheetApp.getActive()).onEdit().create();
  ScriptApp.newTrigger('changed').forSpreadsheet(SpreadsheetApp.getActive()).onChange().create();
  ScriptApp.newTrigger('send').timeBased().everyMinutes(1).create();
  changed();
  send();
}
function changed() { PropertiesService.getScriptProperties().setProperty('dirty', String(Date.now())); }
// Раз в минуту: если после прошлой отправки были правки, отправляем листы.
function send() {
  const props = PropertiesService.getScriptProperties(), dirty = props.getProperty('dirty');
  if (!dirty) return;
  const book = SpreadsheetApp.getActive(), zone = book.getSpreadsheetTimeZone(), tabs = {};
  book.getSheets().forEach(sh => {
    const name = sh.getName(), h = Math.min(sh.getLastRow(), 4000), w = Math.min(sh.getLastColumn(), 60);
    if (!/^(МП |Статус реализации|Отч[её]т$)/i.test(name) || !h || !w) return;
    tabs[name] = sh.getRange(1, 1, h, w).getValues()
      .map(r => r.map(v => v instanceof Date ? Utilities.formatDate(v, zone, 'yyyy-MM-dd') : String(v)))
      .filter(r => r.some(Boolean));
  });
  UrlFetchApp.fetch(ENDPOINT, {method: 'post', contentType: 'application/json', payload: JSON.stringify({key: KEY, sheet: SHEET, tabs: tabs})});
  if (props.getProperty('dirty') === dirty) props.deleteProperty('dirty');
}
`;
// То же слияние, что и при ежечасной выгрузке: правки, тезисы и прогнозы сохраняются.
function refreshed(old,tabs){
 const booked=x=>!x.extra&&!x.draft,same=x=>norm(x.n.replace(/ *\((TG|YT\+VK)\)$/i,''))+'|'+x.month;
 const next=updated(old,combine(tabs,'2026-12'),{}),before=old.rows.filter(booked),after=next.rows.filter(booked);
 if(after.length<before.length*.85||before.some(x=>x.done&&!after.some(y=>y.done&&same(y)===same(x))))throw Error('В таблице стало заметно меньше строк или пропали вышедшие публикации. Календарь не изменён.');
 for(const x of after){
  if(!x.v)x.v=before.find(y=>same(y)===same(x)&&y.pl===x.pl)?.v||0;
  if(/https?:\/\/|@\w+\.|\+7\s?\d/i.test(x.note||''))x.note='Уточнить по трекеру';
  if(x.n==='Ида Галич'&&(x.pl==='TG'||x.pl==='YT+VK'))x.n+=' ('+x.pl+')';
 }
 return next
}
let autoBad=0;
async function autoRefresh(){
 if(!admin||active!=='sq'||!p||busy||document.hidden||$('#root').hidden||$('#modal').open)return;
 const prev=p,r=await api('auto',{at:p.at||0}).catch(()=>({}));
 if(!r.tabs||r.at===autoBad||p!==prev||active!=='sq'||busy||$('#modal').open)return;
 const stamp='Google Sheets · '+new Date(r.at*1000).toLocaleString('ru-RU',{timeZone:'Europe/Moscow',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'})+' МСК · после правки в таблице';
 try{await save({...refreshed(prev,r.tabs),hourly:true,remote:false,synced:false,at:r.at,stamp},'Получены свежие данные из таблицы','sq')}catch(e){autoBad=r.at;notice(e.message)}
}
setTimeout(autoRefresh,5000);setInterval(autoRefresh,60000);
async function autoDialog(){
 const s=await api('autostate');
 openBox('Автообновление из таблицы','<p>'+(s.at?'Подключено. Таблица последний раз присылала данные '+esc(new Date(s.at*1000).toLocaleString('ru-RU',{timeZone:'Europe/Moscow'}))+' МСК.':'Пока не подключено. Настраивается один раз, дальше данные приходят сами через 1–2 минуты после правок в таблице, когда календарь открыт у команды.')+'</p><ol><li>Скачайте код.</li><li>Откройте таблицу блогеров → «Расширения» → «Apps Script», вставьте код вместо пустой функции и сохраните.</li><li>Выберите функцию start, нажмите «Выполнить» и разрешите доступ. Всё, развертывание не нужно.</li></ol>'+btn('getauto','Скачать код','blue')+'<p><small>Повторное скачивание выдаёт новый ключ: старый код перестанет работать.</small></p>');
}
async function getAutoCode(){
 const sheet=getId(p.source),r=await api('autocode',{sheet});
 download(autoCode.replace('AUTO_KEY',r.key).replace('SHEET_ID',sheet).replace('PUSH_URL',new URL('api.php?do=autopush',apiRoot).href),'Volna-auto.gs','text/plain')
}
async function checkPending(force=false){
 if(!p.source||busy||$('#modal').open)return;let prev=p,id=active,tab=await api('pending',{at:p.at||0});if(p!==prev||$('#modal').open)return;
 let tabs=tab?.sheet===getId(p.source)?tab.tabs:null;
 if(!tabs&&p.remote&&(force||Date.now()/1000-(p.at||0)>1800)){tabs=book(await api('public',{sheet:getId(p.source)}))}
 if(!tabs||p!==prev||active!==id||$('#modal').open)return;
 let rr=combine(tabs,today().slice(0,7));
 if(prev.rows.some(x=>!x.draft&&x.done&&!rr.some(y=>y.done&&y.month===x.month&&norm(y.n)===norm(x.n)))){
 notice('В источнике пропали подтверждённые выходы. Проверьте обновление через «Источники».');return}
 await save(updated(prev,rr,{at:tab.at||Math.floor(Date.now()/1000),hourly:false,synced:!!tab.at,stamp:'Google Sheets · '+(tab.at?new Date(tab.at*1000).toLocaleString('ru-RU',{timeZone:'Europe/Moscow'})+' МСК':stamp())}),'Получены свежие данные из таблицы',id)
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-a]');if(!b||busy)return;
 const [act,id,which]=b.dataset.a.split(':'),x=rows().find(x=>x.id===id);
 try{switch(act){
 case 'close':$('#modal').close();break;
 case 'logout':await api('logout');location.reload();break;
 case 'help':help();break;
 case 'adminpanel':await adminPanel();break;
 case 'setaccess':{const pw=$('#accesspw').value;if(pw.length<10)throw Error('Пароль — не короче 10 символов.');await api('access',{pw});$('#accesspw').value='';$('#accessInfo').textContent='Пароль сохранён. Передайте его вместе со ссылкой на календарь.';break}
 case 'dropaccess':await api('access',{pw:''});$('#accessInfo').textContent='Отдельный вход отключён.';break;
 
 case 'measure':measurements(Number(id));break;
 case 'period':periodPanel(Number(id));break;
 case 'scenario':if(month!==id)scrollLeft=0;month=id;mode=which;focusMove=null;view='wave';render();break;
 case 'copy':{const msg=$('#copyText').value;try{await navigator.clipboard.writeText(msg);notice('Рекомендации скопированы')}catch{openBox('Рекомендации','<textarea rows="12">'+esc(msg)+'</textarea>');$('#modal textarea').select()}break}
 case 'backmove':if(undoState?.id===active&&undoState.month===month&&undoState.version===p.version){const moves=undoState.moves;focusMove=null;undoState=null;await save({...p,moves},'Перенос отменён')}break;
 case 'view':view=view==='grid'?'list':'grid';render();break;
 case 'item':if(x)item(x);break;
 case 'move':case 'undo':{
 let d=$('#date').value;if(act==='move'&&d&&d<today())throw Error('Эта дата уже прошла. Выберите сегодня или более поздний день.');if(act==='move'&&(!d||!$('#date').checkValidity()))throw Error('Выберите дату в текущем месяце.');
 await changeDay(x,act==='undo'?x.d:d);break}
 case 'reset':openBox('Сбросить переносы?','<p>Предложение за '+monthLabel(month)+' вернётся к датам из таблицы блогеров у всей команды.</p>'+btn('confirm','Сбросить за месяц','blue'));break;
 case 'confirm':{focusMove=null;undoState=null;const moves={...p.moves};rows().forEach(x=>delete moves[x.id]);await save({...p,moves});break}
 case 'auto':autoWave();break;
 case 'waiting':{const list=rows().filter(waitingForDate);openBox('Без даты',list.length?'<p>Нажмите на имя и назначьте дату в предложении.</p>'+listing(list):'Все даты назначены.');break}
 case 'facts':{
 const items=factList();
 openBox('Сверить факт · '+items.length,'<p>Проверьте, вышли ли эти публикации. Внесите факт или новый план в таблицу блогеров. До сверки они исключены из предложения и прогноза.</p>'+items.map(x=>'<button class="record" data-a="item:'+x.id+'"><b>'+dateLabel(planEnd(x)||p.moves[x.id])+'</b><span>'+dot(tier(x))+esc(x.n)+'</span><small>'+esc(x.pl)+'</small><span>'+esc(!x.d&&planEnd(x)?x.note:!x.d&&p.moves[x.id]?'Дата предложения':x.check?'Сверить статус':'Нет факта')+'</span><small>Открыть →</small></button>').join('')+(p.source&&/^https:\/\/docs\.google\.com\/spreadsheets\//.test(p.source)?'<p><a target="_blank" rel="noopener" href="'+esc(p.source)+'">Открыть таблицу блогеров ↗</a></p>':''));
 break}
 case 'review':{const alerts=warn(rows());
 openBox('Проверить расписание',(alerts.length?'<p>Проверьте, можно ли разнести выходы на разные дни.</p>':'')+alerts.map(([d,t,xs])=>'<h3>'+dateLabel(day(d))+' · '+t+'</h3>'+listing(xs)).join(''));break}
 case 'brief':briefs();break;
 case 'sales':salesBox();break;
 case 'salescsv':salesCsv();break;
 case 'salessort':{const col=Number(id),first=col===0||col===5&&salesBy==='item'?1:-1,x=$('#salesOut .salesScroll').scrollLeft;salesSort=salesSort?.col!==col?{col,dir:first}:salesSort.dir===first?{col,dir:-first}:null;salesTable();$('#salesOut .salesScroll').scrollLeft=x;break}
 case 'salesview':salesBy=id;salesTable();break;
 case 'salesrow':{const g=$('#salesOut').querySelectorAll('tbody.g')[Number(id)];const on=g.classList.toggle('open');g.querySelector('.salesName').setAttribute('aria-expanded',on);break}
 case 'salessave':salesStore();break;
 case 'source':sources();break;
 case 'pair':await connect();break;
 case 'import':sources(true);break;
 case 'csv':toCSV();break;
 case 'status':clientStatus();break;
 case 'autosync':await autoDialog();break;
 case 'getauto':await getAutoCode();break;
 case 'example':download('\ufeffБлогер;Площадка;Прогноз просмотров;Дата выхода ПЛАН;Дата выхода ФАКТ;Статус публикации\nАвтор 1;TG;250000;'+day(5)+';;План\nАвтор 2;VK;75000;'+day(8)+';;План\nАвтор 3;TG;14000;'+day(11)+';;План','Пример плана.csv','text/csv');break;
 }}catch(e){showError(e)}
});
function syncDay(){
 if(!p||busy||$('#root').hidden||document.hidden||renderedOn===today()||$('#modal').open)return;
 focusMove=null;undoState=null;$('#modal').close();render();notice('Календарь обновлён на '+dateLabel(today())+' по Москве')
}
$('#modal').addEventListener('close',syncDay);
document.addEventListener('visibilitychange',syncDay);
window.addEventListener('focus',syncDay);
/* Товары и продажи: выгрузка читается только в браузере и никуда не отправляется. */
let salesShown=null;
function xlsxRows(buffer){
 const raw=unzip(buffer)['xl/worksheets/sheet1.xml'];const xml=raw?new TextDecoder().decode(raw):'';
 if(!xml.includes('inlineStr'))return Object.values(book(buffer))[0]||[];
 const out=[];
 for(const part of xml.split('<row ').slice(1)){
  const row=[];
  for(const [,col,body] of part.matchAll(/<c r="([A-Z])\d+"[^>]*?(?:\/>|>([\s\S]*?)<\/c>)/g)){
   const v=(body||'').match(/<(?:t|v)(?: [^>]*)?>([\s\S]*?)<\/(?:t|v)>/);
   row[col.charCodeAt(0)-65]=v?v[1].replace(/&quot;/g,'"').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&'):'';
  }
  out.push(row)
 }
 return out
}
async function readSales(files){
 const goods=new Map(),site=new Map(),names=new Map(),warnings=[];
 for(const file of files){
  if(file.size>20000000)throw Error(file.name+': файл больше 20 МБ. Выгрузите период покороче.');
  const rows=/\.csv$/i.test(file.name)?Papa.parse(await file.text(),{skipEmptyLines:true}).data:xlsxRows(await file.arrayBuffer());
  const at=rows.findIndex(r=>r.some(c=>/^(id товара|артикул)/i.test(textOf(c))));
  if(at<0)throw Error(file.name+': нет колонки «ID товара» или «Артикул».');
  const head=rows[at].map(c=>textOf(c).toLowerCase()),col=re=>head.findIndex(n=>re.test(n));
  const c={day:col(/^дата/),id:col(/^(id товара|артикул)/),name:col(/^название/),views:col(/^просмотры товар/),cart:col(/корзин/),buy:col(/куплено|купленн|количество/)};
  if(c.day<0||c.buy<0)throw Error(file.name+': нужны колонки «Дата» и «Товаров куплено».');
  let total=null,sum=0;
  for(const r of rows.slice(at+1)){
   if(/^итого/i.test(textOf(r[0]))){total=number(r[c.buy]);continue}
   const id=textOf(r[c.id]),day=parseDate(textOf(r[c.day]).slice(0,10),today().slice(0,4));if(!id||!day)continue;
   const a=[c.views,c.cart,c.buy].map(i=>i<0?0:number(r[i]));sum+=a[2];
   const k=id+'|'+day,old=goods.get(k);
   // Один и тот же день из двух файлов не складываем.
   if(old&&old.file!==file.name)continue;
   goods.set(k,{file:file.name,v:old?old.v.map((n,i)=>n+a[i]):a});
   names.set(id,textOf(r[c.name]))
  }
  if(total!==null&&sum<total*.995)warnings.push(file.name+': выгружены не все строки, покупок '+fmt(sum)+' из '+fmt(total)+'. Выгрузите этот период по частям.');
 }
 for(const [k,x] of goods){const day=k.split('|')[1],s=site.get(day)||[0,0,0];site.set(day,s.map((n,i)=>n+x.v[i]))}
 if(!site.size)throw Error('Не нашлось строк с товарами и датами.');
 return {goods,site,names,warnings,days:[...site.keys()].sort()}
}
function salesRows(data){
 return p.rows.filter(x=>published(x)&&x.items?.length).sort((a,b)=>a.d.localeCompare(b.d)).map(x=>{
  const span=(from,to)=>Array.from({length:to-from+1},(_,i)=>dayPlus(x.d,from+i)),before=span(-7,-1),after=span(0,6);
  const full=[...before,...after].every(d=>data.site.has(d));
  const add=(ids,days)=>days.reduce((s,d)=>{for(const id of ids){const g=data.goods.get(id+'|'+d);if(g)s=s.map((n,i)=>n+g.v[i])}return s},[0,0,0]);
  const whole=days=>days.reduce((s,d)=>s+(data.site.get(d)?.[2]||0),0),sb=whole(before),sa=whole(after);
  return {x,full,before:add(x.items,before),after:add(x.items,after),site:sb?Math.round(100*(sa/sb-1)):null,
   items:x.items.map(id=>({id,name:data.names.get(id)||'нет в выгрузке',before:add([id],before),after:add([id],after)}))}
 })
}
const signed=n=>n===null?'—':(n>0?'+':'')+n+'%';
let salesStatus='';
function salesSnapshot(data){
 return {at:today(),from:data.days[0],to:data.days.at(-1),rows:salesRows(data).map(r=>r.full?{n:r.x.n,d:r.x.d,full:true,before:r.before,after:r.after,site:r.site,items:r.items}:{n:r.x.n,d:r.x.d,full:false})}
}
const readyCount=s=>s?s.rows.filter(r=>r.full).length:0;
let salesBy='blogger';
/* Итог по вещи считаем один раз, от первого выхода с ней: иначе «до» захватывает предыдущего блогера. */
function salesGoods(ready){
 const out=new Map();
 for(const r of [...ready].sort((a,b)=>a.d.localeCompare(b.d)))for(const i of r.items){
  const g=out.get(i.id);
  if(g){if(!g.who.includes(r.n))g.who.push(r.n)}else out.set(i.id,{...i,d:r.d,who:[r.n]})
 }
 return [...out.values()].sort((a,b)=>b.after[2]-a.after[2]||b.before[2]-a.before[2])
}
const salesSum=(list,key)=>list.reduce((s,x)=>s.map((n,i)=>n+x[key][i]),[0,0,0]);
/* Цвет и стрелка только при заметной разнице: от 10% и хотя бы на 5 штук, иначе это шум. */
function salesDelta(a,b){
 const d=b-a,pct=a?Math.round(d/a*100):null,strong=Math.abs(d)>=5&&(pct===null||Math.abs(pct)>=10);
 return '<span class="delta '+(strong?(d>0?'up':'down'):'flat')+'">'+(strong?(d>0?'▲ ':'▼ '):'')+(pct===null?(d?'+'+fmt(d):'0'):(pct>0?'+':'')+pct+'%')+'</span>'
}
/* Сортировка по клику на заголовок. В числовых колонках порядок по изменению в штуках, а не в процентах: 1 → 3 это не рост на 200%. */
let salesSort=null;
function salesOrder(list){
 if(!salesSort)return list;
 const {col,dir}=salesSort,val=x=>col===0?(x.n??x.name):col===1?x.d:col<5?x.after[col-2]-x.before[col-2]:x.who?x.who.join(', '):x.site;
 return [...list].sort((a,b)=>{const u=val(a),v=val(b);if(u==null||v==null)return (u==null)-(v==null);return dir*(typeof u==='string'?u.localeCompare(v,'ru'):u-v)})
}
function salesTable(warnings=[]){
 const s=salesShown,ready=s.rows.filter(r=>r.full),waiting=s.rows.filter(r=>!r.full),saved=p.sales===s;
 const pair=(r,i)=>'<td>'+fmt(r.before[i])+' → <b>'+fmt(r.after[i])+'</b><br>'+salesDelta(r.before[i],r.after[i])+'</td>';
 const byItem=salesBy==='item',goods=salesGoods(ready),sum={before:salesSum(goods,'before'),after:salesSum(goods,'after')};
 const head='<tr>'+[byItem?'Вещь':'Блогер',byItem?'Первый выход':'Выход','Просмотры товаров','В корзину','Куплено',byItem?'Кто показал':'Покупки по всему сайту'].map((t,c)=>{const on=salesSort?.col===c;return '<th aria-sort="'+(on?(salesSort.dir<0?'descending':'ascending'):'none')+'"><button type="button" class="salesSort" data-a="salessort:'+c+'">'+t+' <span>'+(on?(salesSort.dir<0?'↓':'↑'):'↕')+'</span></button></th>'}).join('')+'</tr>';
 const shown=salesOrder(ready);
 const total='<tbody><tr class="total"><td>Итого · '+goods.length+' '+plural(goods.length,'вещь','вещи','вещей')+'</td><td></td>'+pair(sum,0)+pair(sum,1)+pair(sum,2)+'<td></td></tr></tbody>';
 const view=(key,label)=>'<button type="button" data-a="salesview:'+key+'" aria-pressed="'+(salesBy===key)+'">'+label+'</button>';
 $('#salesOut').innerHTML=warnings.map(w=>'<p class="att">'+esc(w)+'</p>').join('')+
  '<p><b>'+(saved?'Расчёт от '+dateLabel(s.at)+', виден всей команде.':'Этот расчёт видите только вы.')+'</b> '+esc(salesStatus)+'</p>'+
  (!saved&&ready.length?btn('salessave',p.sales?'Заменить таблицу команды':'Сохранить для команды','blue'):'')+
  '<p>Данные за '+dateLabel(s.from)+'–'+dateLabel(s.to)+'. Сравниваем 7 дней до выхода и 7 дней начиная с выхода.</p>'+
  (ready.length?'<div class="salesViews">'+view('blogger','По блогерам')+view('item','По вещам')+'</div><div class="salesScroll"><table class="sales">'+head+total+(byItem?'<tbody>'+salesOrder(goods).map(g=>'<tr><td>'+esc(g.name)+' <small>'+esc(g.id)+'</small></td><td>'+dateLabel(g.d)+'</td>'+pair(g,0)+pair(g,1)+pair(g,2)+'<td>'+esc(g.who.join(', '))+'</td></tr>').join('')+'</tbody>':shown.map((r,k)=>'<tbody class="g"><tr><td><button type="button" class="salesName" data-a="salesrow:'+k+'" aria-expanded="false">'+esc(r.n)+' · '+r.items.length+' '+plural(r.items.length,'вещь','вещи','вещей')+'</button></td><td>'+dateLabel(r.d)+'</td>'+pair(r,0)+pair(r,1)+pair(r,2)+'<td>'+signed(r.site)+'</td></tr>'+salesOrder(r.items).map(i=>'<tr class="item"><td>'+esc(i.name)+' <small>'+esc(i.id)+'</small></td><td></td>'+pair(i,0)+pair(i,1)+pair(i,2)+'<td></td></tr>').join('')+'</tbody>').join(''))+'</table></div>'+
   '<p><b>Как читать.</b> Это совпадение по времени, а не доказательство, что купили из-за блогера. Сравнивайте рост покупок вещей блогера с ростом по всему сайту. ▲ и ▼ стоят там, где изменение не меньше 10% и 5 штук; серые цифры — почти без изменений. Нажмите на заголовок колонки, чтобы отсортировать: в цифрах — по изменению в штуках, сначала самый большой рост, повторное нажатие — самое большое падение, третье — исходный порядок. Покупки штучные: разницу в несколько штук выводом не считаем. Каждая вещь в «Итого» и «По вещам» посчитана один раз, за неделю до и после первого выхода с ней.</p>'+btn('salescsv','Скачать CSV')
  :'<p>Нет выходов, для которых есть полная неделя до и после.</p>')+
  (waiting.length?'<p>Пока рано считать: '+waiting.map(r=>esc(r.n)+' ('+dateLabel(r.d)+')').join(', ')+'.</p>':'')
}
async function salesStore(warnings=[]){
 if(busy)return;busy=true;
 try{const next={...p,sales:salesShown},r=await api('save',{id:active,project:next});next.version=r.version;projects[active]=next;p=next;salesStatus=''}
 catch(e){salesStatus='Сохранить не получилось: '+e.message}
 finally{busy=false}
 salesTable(warnings)
}
function salesCsv(){
 if(salesBy==='item'){const goods=salesGoods(salesShown.rows.filter(r=>r.full));download('\ufeff'+Papa.unparse([['ID товара','Товар','Первый выход','Кто показал','Просмотры до','Просмотры после','Корзина до','Корзина после','Куплено до','Куплено после'],...goods.map(g=>[g.id,g.name,g.d,g.who.join(', '),g.before[0],g.after[0],g.before[1],g.after[1],g.before[2],g.after[2]])],{delimiter:';',escapeFormulae:true}),'volna-veshchi.csv','text/csv;charset=utf-8');return}
 const rows=salesShown.rows.filter(r=>r.full).flatMap(r=>r.items.map(i=>[r.n,r.d,i.id,i.name,i.before[0],i.after[0],i.before[1],i.after[1],i.before[2],i.after[2],r.site??'']));
 download('﻿'+Papa.unparse([['Блогер','Дата выхода','ID товара','Товар','Просмотры до','Просмотры после','Корзина до','Корзина после','Куплено до','Куплено после','Покупки по сайту, %'],...rows],{delimiter:';',escapeFormulae:true}),'volna-tovary.csv','text/csv;charset=utf-8')
}
function salesBox(){
 const linked=p.rows.filter(x=>x.items?.length),out=p.rows.filter(published),missing=out.filter(x=>!x.items?.length&&x.month>='2026-11');
 openBox('Товары и продажи','<p>Что происходило с вещами, которые показали блогеры: сколько их смотрели, клали в корзину и покупали на сайте.</p>'+
 '<details'+(p.sales?'':' open')+'><summary>Как выгрузить файл из Яндекс Метрики</summary><ol><li>Откройте метрики бренда: «Отчёты» → «Электронная коммерция» → «Популярные товары».</li><li>Выберите одну неделю. Начните за неделю до первого выхода блогера.</li><li>В группировках оставьте по порядку: дата визита, ID товара, название товара. Группировать по дням.</li><li>В метриках: просмотры товаров, товаров добавлено в корзину, товаров куплено.</li><li>«Экспорт» → XLSX. Повторите для каждой следующей недели.</li></ol><p>Выгружайте по неделе: за месяц отчёт не помещается в 100 000 строк и обрезается. Можно выбрать сразу несколько файлов.</p></details>'+
 '<details><summary>Откуда берутся вещи и даты</summary><p>Из «Статуса реализации»: ссылки на товары из столбца «Список вещей» и даты выхода. Сейчас ссылки есть у '+linked.length+' из '+p.rows.filter(x=>!x.draft&&x.month>='2026-11').length+' размещений.</p>'+(missing.length?'<p>Вышли, но ссылок на вещи нет: '+missing.map(x=>esc(x.n)).join(', ')+'. Добавьте ссылки в таблицу, и они подтянутся.</p>':'')+'</details>'+
 '<label>Файлы из Метрики · XLSX или CSV<input type="file" id="salesFiles" multiple accept=".xlsx,.csv"></label><p><small>Сами файлы читаются только в вашем браузере и никуда не отправляются. Для команды на сервере календаря сохраняется готовая таблица, за паролем.</small></p><div id="salesOut"></div>');
 $('#salesFiles').onchange=async e=>{const files=[...e.target.files];if(!files.length)return;$('#salesOut').textContent='Читаю файлы…';await new Promise(r=>setTimeout(r,30));try{const data=await readSales(files);salesShown=salesSnapshot(data);salesStatus='';if(!data.warnings.length&&readyCount(salesShown)&&readyCount(salesShown)>=readyCount(p.sales))await salesStore();else{salesStatus=data.warnings.length?'Не все строки выгружены, поэтому таблица команды не заменена.':readyCount(p.sales)?'В сохранённой таблице выходов больше, поэтому она не заменена.':'';salesTable(data.warnings)}}catch(err){salesShown=null;$('#salesOut').textContent=err.message}};
 salesShown=p.sales||null;salesStatus='';if(salesShown)salesTable()
}
setInterval(async()=>{syncDay();if(!document.hidden&&!$('#root').hidden)refreshMarket();if(!p||busy||$('#root').hidden||$('#modal').open||document.hidden)return;let id=active;try{const s=await api('load');if(active!==id||busy||$('#modal').open)return;if(s[id]?.version>p.version||Object.keys(s).length!==Object.keys(projects).length){projects=s;p=s[id];if(!months().includes(month))month=months().at(-1);render();notice('Календарь обновлён')}await checkPending()}catch(e){notice(e.message)}},60000);
start();

