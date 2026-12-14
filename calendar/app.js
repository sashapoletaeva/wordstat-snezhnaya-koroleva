'use strict';
const $=q=>document.querySelector(q),esc=s=>String(s??'').replace(/[<>"'&]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
$('.sea').innerHTML='<svg viewBox="0 0 1440 860" preserveAspectRatio="xMidYMid slice" fill="none">'+Array.from({length:36},(_,i)=>'<path d="M-140 '+(150+i*17)+' C 230 '+(-140+i*18)+' 290 '+(960-i*9)+' 680 '+(560+i*8)+' S 1230 '+(60+i*20)+' 1600 '+(420+i*12)+'" stroke="'+(i%9?'#9db9fb':'#3262ff')+'" stroke-width="'+(i%9?1.1:2.1)+'"/>').join('')+'</svg>';
let projects,active='sq',p,month,mode='plan',view='wave',timer,busy=false;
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
 if(res.status===401||action==='logout')sessionKey='';
 if(res.ok&&action==='public')return res.arrayBuffer();
 const out=await res.json().catch(()=>({error:'Сервер не ответил. Повторите попытку.'}));
 if(!res.ok||out.error){if(res.status===401){$('#gate').hidden=false;$('#root').hidden=true;$('#modal').close()}throw Error(out.error||'Ошибка сервера')}return out
}
function notice(msg){clearTimeout(timer);$('#toast').textContent=msg;timer=setTimeout(()=>$('#toast').textContent='',5200)}
async function start(pw){
 if(pages&&!pw)return;
 try{projects=await api(pw?'login':'load',pw?{pw}:{});$('#pw').value='';$('#gate').hidden=true;$('#root').hidden=false;choose('sq',true)}
 catch(e){if(pw||!e.message.includes('Войдите'))$('#error').textContent=e.message}
}
$('#login').onsubmit=async e=>{e.preventDefault();$('#error').textContent='';$('#login button').disabled=true;await start($('#pw').value);$('#login button').disabled=false};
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
const factHint=x=>x.check||x.done?'Сверьте статус и дату факта в трекере.': 'Уточните, вышла ли публикация. Если да, отметьте статус и дату факта в трекере. Если нет, согласуйте новую дату и обновите план в трекере.';
let renderedOn='';
const sum=l=>l.reduce((s,x)=>s+x.v,0),nDays=()=>new Date(+month.slice(0,4),+month.slice(5),0).getDate(),day=d=>month+'-'+pad(d);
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
function choose(id,initial=false){focusMove=null;scrollLeft=0;undoState=null;active=id;p=projects[id];p.moves??={};month=months().includes(today().slice(0,7))?today().slice(0,7):months().at(-1);mode='plan';if(initial&&id==='sq')fromAddress();render();checkPending().catch(()=>{})}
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
 let d=day(i),list=l.filter(x=>dateOf(x)===d).sort((a,b)=>b.v-a.v),v=sum(list);
 html+='<div class="day '+(d===today()?'now':'')+'" data-day="'+d+'"><div class="daytop"><b>'+i+'</b><small>'+(v?short(v):'')+'</small></div>'+(v?'<div class="volume" style="width:'+100*v/max+'%"></div>':'')+list.map(chip).join('')+'</div>'
 }return html+'</div>'
}
function listing(l){return '<div class="list">'+[...l].sort((a,b)=>(dateOf(a)||'9').localeCompare(dateOf(b)||'9')).map(x=>'<button class="record" data-a="item:'+x.id+'"><b>'+dateLabel(dateOf(x))+'</b><span>'+dot(tier(x))+esc(x.n)+'</span><small>'+esc(x.pl)+'</small><span>'+(x.v?fmt(x.v):'—')+'</span><small>'+status(x)+'</small></button>').join('')+'</div>'}
function render(){
 renderedOn=today();reflectAddress();
 let l=rows(),waiting=l.filter(waitingForDate),needs=factList(),alerts=warn(l),done=l.filter(published),planned=l.filter(x=>dateOf(x)&&!needsFact(x)&&!published(x)),draft=l.every(x=>x.draft);
 $('#root').innerHTML='<nav><div class="wrap"><button data-a="logos" class="brand" title="Варианты логотипа"><img src="wave.svg" width="46" alt="">volna <em>influence</em></button><div class="actions">'+btn('help','Как пользоваться','bare')+btn('source','Источники')+btn('import','＋ План','blue')+btn('logout','Выйти','bare')+'</div></div></nav>'+
 '<div class="wrap page"><div class="line"><select class="name" aria-label="Проект" id="project">'+opts(Object.entries(projects).map(([id,o])=>[id,o.name]),active)+'</select><div class="actions">'+btn('brief','Бриф и сценарии')+btn('csv','Скачать CSV ↓')+'</div></div>'+
 '<details class="idea"><summary>Крупные знакомят с брендом, средние помогают выбрать, малые подводят к покупке. <strong>О подходе</strong></summary>'+method+'</details>'+
 '<div class="board"><div class="line tools">'+tabs()+'<div class="actions"><select class="modepick" id="view" aria-label="Вид">'+opts([['wave','Кружки'],['grid','Календарь'],['list','Список']],view)+'</select>'+(l.some(canMove)?btn('auto','Собрать волну','blue'):'')+'</div></div>'+
 '<div class="metrics">'+(draft?'<b>Черновик · '+l.length+' '+plural(l.length,'слот','слота','слотов')+'</b>':'<b>Вышло '+done.length+' из '+l.filter(x=>!x.extra).length+'</b>')+'<span>Впереди <b>'+planned.filter(x=>!x.extra).length+'</b>'+(planned.some(x=>x.extra)?' + '+planned.filter(x=>x.extra).length+' '+plural(planned.filter(x=>x.extra).length,'кандидат','кандидата','кандидатов'):'')+' · прогноз просмотров <b>'+short(sum(planned))+'</b></span>'+btn('waiting','Без даты · '+waiting.length)+(needs.length?btn('facts','Сверить факт · '+needs.length,'att'):'')+(alerts.length?btn('review','Совпадения · '+alerts.length,'att'):'')+(mode==='suggest'&&l.some(moved)?btn('reset','Сбросить переносы'):'')+'</div>'+
 (view==='wave'?waves(l):view==='grid'?calendar(l):listing(mode==='suggest'?l.filter(x=>!needsFact(x)):l))+
 (view==='wave'&&waiting.length?'<div class="tray"><small>Без даты</small>'+waiting.map(x=>btn('item:'+x.id,dot(tier(x))+esc(mini(x)))).join('')+'</div>':'')+
 '<div class="line foot"><div>'+(view==='wave'&&l.some(canMove)?'Нажмите на волну для брифа. Переносить можно с '+dateLabel(earliestDay())+'.':tiers.map((t,i)=>l.some(x=>tier(x)===i)?dot(i)+t:'').join(''))+'</div><small>'+(view==='wave'?'Размер — прогноз · ✓ факт · ? сверить'+(mode==='suggest'?' · контур — перенос · пунктир — кандидат':''):'✓ Вышло · Сумма за день — прогноз просмотров')+'</small></div></div>'+recommendations()+
 '<div class="line below"><button data-a="source" class="bare">'+esc(p.stamp)+' ↗</button>'+btn('logos','Варианты логотипа','bare')+'</div></div>';
 $('#project').onchange=e=>choose(e.target.value);$('#month').onchange=e=>{month=e.target.value;mode=active==='sq'&&month==='2027-01'?'suggest':'plan';focusMove=null;scrollLeft=0;render()};
 $('#view').onchange=e=>{view=e.target.value;render()};attachWaves();
 document.querySelectorAll('.event[draggable=true]').forEach(el=>el.ondragstart=e=>e.dataTransfer.setData('text/plain',el.dataset.a.slice(5)));
 document.querySelectorAll('.day').forEach(el=>{el.ondragover=e=>{if(el.dataset.day<today())return;e.preventDefault();el.classList.add('over')};el.ondragleave=()=>el.classList.remove('over');el.ondrop=e=>{e.preventDefault();el.classList.remove('over');const x=l.find(x=>x.id===e.dataTransfer.getData('text/plain'));if(x&&canMove(x)&&el.dataset.day>=today())item(x,el.dataset.day)}})
}
function item(x,d){
 let i=tier(x);openBox(x.n,'<p>'+dot(i)+tiers[i]+' · '+esc(x.pl||'Площадка не задана')+' · '+status(x)+'</p><h3>'+(x.v?fmt(x.v)+' просмотров по прогнозу':'Прогноз пока не указан')+'</h3><p>'+(x.extra||x.draft?'Предложенная дата':'Дата в источнике')+' — '+(x.d?dateLabel(x.d):planEnd(x)?esc(x.note):'не указана')+'</p>'+(x.note&&(!planEnd(x)||x.d)?'<p>'+esc(x.note)+'</p>':'')+
 (canMove(x)?'<label>Дата в предложении<input id="date" type="date" min="'+earliestDay()+'" max="'+day(nDays())+'" value="'+(d||proposed(x))+'"></label><div class="actions">'+btn('move:'+x.id,'Сохранить в предложении','blue')+(validMove(x)?btn('undo:'+x.id,'Вернуть исходную'):'')+'</div>':needsFact(x)?'<p class="task">'+factHint(x)+'</p>':'<p>Для корректировки факта обновите исходный трекер.</p>')+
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
 function show(){try{const m=compute();$('#preview').innerHTML='<p>Проверьте даты с авторами. Трекер останется прежним.</p>'+list.map(x=>'<div class="preview">'+dot(tier(x))+esc(x.n)+' <small>'+dateLabel(x.d)+' → '+dateLabel(m[x.id])+'</small></div>').join('');$('#preview').nextElementSibling.disabled=false}catch(e){$('#preview').textContent=e.message;$('#preview').nextElementSibling.disabled=true}}
 $('#from').onchange=$('#to').onchange=show;show();$('#preview').nextElementSibling.onclick=async()=>{try{focusMove=null;undoState=null;mode='suggest';await save({...p,moves:compute()})}catch(e){notice(e.message)}}
}
const method='<p>Сначала выберите авторов с подходящей аудиторией. В одной волне показывайте одни и те же товары с разных сторон. Разнесите выходы на несколько дней, чтобы дать людям время вернуться к выбору.</p><p>По прогнозу просмотров крупные — от 250 тыс., средние — от 50 до 250 тыс., малые — до 50 тыс. Границы и порядок ролей — гипотеза команды. Цель в 3–4 контакта проверяется по пересечениям и фактическим показам. Сумма просмотров не показывает, сколько людей увидели бренд повторно.</p><p>Проверяйте переходы и покупки по UTM и промокодам, сравнивайте периоды с учётом распродаж. Материалы для проверки гипотезы — <a target="_blank" rel="noopener" href="https://www.gsb.stanford.edu/faculty-research/publications/effect-temporal-spacing-between-advertising-exposures-evidence-online">Sahni о паузах между показами</a> и <a target="_blank" rel="noopener" href="https://adindex.ru/case/2026/11/26/351600.phtml">кейс Zarina</a>.</p>';

const reading={
 occasion:['Участники рынка об интересе к вечерним образам в декабре','https://www.kommersant.ru/doc/9164637'],
 gifts:['Опрос о сроках покупки подарков','https://rb.ru/news/6-iz-10-rossiyan-pokupayut-novogodnie-podarki-zaranee-tolko-19-priobretayut-ih-spontanno/'],
 late:['ДРТ · когда покупают подарки к Новому году, стр. 30','https://storage.delret.ru/research/new-year-and-christmas-2025.pdf#page=30'],
 fashion:['Календарь спроса на одежду по данным 12 брендов','https://www.retail.ru/tovar_na_polku/kalendar-sprosa-v-fashion-e-commerce-kogda-i-kakie-tovary-vybirayut-pokupateli/']
};
const byPeriod={
 '2026-12':[
 [1,8,'Что надеть на корпоратив?','Примерка к корпоративу','В календаре появляются вечеринки. Хочется выглядеть нарядно и потом носить покупку в обычной жизни.','Показать, как за пять минут превратить офисный комплект в вечерний.','Примерить один жакет с двумя низами и показать, как он сидит в движении.','Показать цену комплекта и дать ссылку на отдельные вещи.','Сохранения образов и переходы на карточки жакета и брюк.','occasion'],
 [9,18,'Что подарить близким?','Подарки по бюджету','Покупатель составляет список подарков, сравнивает цены и боится промахнуться с размером.','Собрать три идеи подарков для разных людей и сумм.','Сравнить материалы и показать аксессуары, для которых не нужна примерка.','Показать выбранный подарок, упаковку, цену и ссылку на него.','Переходы в подборку и заказы аксессуаров по ссылкам авторов.','gifts'],
 [19,25,'В чём встречать Новый год?','Образ на Новый год','Планы на вечер становятся конкретнее. Для ужина дома и для ресторана нужны разные образы.','Показать два сценария новогодней ночи с одной ключевой вещью.','На примерке разобрать посадку, длину и сочетание с уже знакомыми вещами.','Показать свой выбор, артикул и где можно примерить комплект.','Добавления в корзину и заказы вещей из примерки.','occasion'],
 [26,31,'Где забрать сегодня?','Покупка в последний момент','До праздника мало времени. Выбор зависит от того, есть ли нужная вещь поблизости и когда её можно получить.','Показать маршрут за подарком или недостающей деталью образа.','Предложить замену на случай отсутствия размера или цвета.','Дать ссылку на проверку наличия. Перед публикацией сверить режим работы и сроки выдачи.','Переходы к карте магазинов, оформленные и полученные заказы с самовывозом.','late']
 ],
 '2027-01':[
 [1,5,'Что выбрать для себя?','Подарок себе','На каникулах есть время вернуться к вещам, которые запомнились в декабре.','Вернуться к декабрьскому образу и показать, что хочется оставить себе.','Объяснить, что из подборки подходит и для будней.','Сравнить актуальные цены и показать свой выбор.','Возвраты на карточки декабрьской подборки и заказы.','fashion'],
 [6,10,'Что примерить на каникулах?','Примерка на каникулах','Есть возможность спокойно сравнить несколько моделей в магазине.','Показать поход в магазин с конкретной задачей.','Сравнить размеры, посадку и ткань на примерке.','Показать покупку и поделиться ссылкой на модель.','Просмотры размеров и добавления в корзину.','fashion'],
 [11,17,'В чём вернуться в офис?','Возвращение в офис','После каникул нужны готовые сочетания на рабочую неделю.','Собрать несколько образов с одним жакетом.','Показать, как сочетать покупку с базовым гардеробом.','Показать полный образ, его стоимость и артикулы.','Переходы и заказы по каждому комплекту.','fashion'],
 [18,31,'Что буду носить до весны?','Покупки до весны','Покупатель оценивает, какие вещи пригодятся в ближайшие месяцы.','Показать любимую вещь в трёх ситуациях.','Разобрать состав, уход и сочетаемость.','Уточнить наличие, дать артикулы и показать цену.','Повторные переходы и покупки в течение двух недель.','fashion']
 ]
};
function periods(){return active==='sq'?byPeriod[month]||[]:[]}
function periodOf(d){return d&&periods().find(w=>isoNum(d)>=w[0]&&isoNum(d)<=w[1])}
function periodBar(){
 if(!periods().length)return '';
 return '<div class="track periods"><div class="axis"><b>Волны</b><small>идея и бриф</small></div>'+periods().map(([a,b,label],i)=>'<button data-a="period:'+i+'" class="period period'+i+'" style="grid-column:span '+(b-a+1)+'"><small>'+a+'–'+b+' '+(month.endsWith('12')?'дек':'янв')+' · '+rows().filter(x=>dateOf(x)&&isoNum(dateOf(x))>=a&&isoNum(dateOf(x))<=b).length+' '+plural(rows().filter(x=>dateOf(x)&&isoNum(dateOf(x))>=a&&isoNum(dateOf(x))<=b).length,'выход','выхода','выходов')+'</small><b>'+esc(label)+'</b></button>').join('')+'</div>'
}
function periodPanel(i){
 const w=periods()[i],l=rows().filter(x=>periodOf(dateOf(x))===w),src=reading[w[9]];
 openBox(w[2],'<small>'+dateLabel(day(w[0]))+' — '+dateLabel(day(w[1]))+' · '+l.length+' '+plural(l.length,'выход','выхода','выходов')+' · факт '+l.filter(published).length+' · впереди '+l.filter(canMove).length+' · прогноз на оставшиеся выходы '+short(sum(l.filter(canMove)))+' просмотров</small><p>'+esc(w[4])+'</p><h3>Задача для блогеров</h3>'+[0,1,2].map(t=>'<p>'+dot(t)+'<b>'+tiers[t]+' · '+l.filter(x=>tier(x)===t).length+'</b><br>'+esc(w[5+t])+'</p>').join('')+'<h3>Что проверить после волны</h3><p>'+esc(w[8])+'</p><details><summary>Обоснование и даты</summary><p>Это гипотеза для СК. Границы выбраны для планирования. Одна и та же покупательница может искать подарок и выбирать наряд одновременно.</p><p><a target="_blank" rel="noopener" href="'+src[1]+'">'+esc(src[0])+'</a></p><p>Перед согласованием сверьте недельный спрос, поисковые запросы на сайте, продажи по категориям и сроки доставки.</p></details>'+(l.length?'<details><summary>Кто выходит в эту волну</summary>'+listing(l)+'</details>':day(w[1])<today()?'<p>Подтверждённых выходов нет.</p>':'<p>Пока нет выходов. Перетащите в этот период кружок из другой волны.</p>'))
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
 if(uncertain.length)push('Сверить в трекере '+uncertain.length+' '+plural(uncertain.length,'выход','выхода','выходов')+'. '+uncertain.slice(0,2).map(mini).join(', ')+(uncertain.length>2?' и ещё '+(uncertain.length-2):'')+'. До проверки не переносить.');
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
 if(changed.length)push('В предложении '+changed.length+' '+plural(changed.length,'изменение','изменения','изменений')+' по датам. '+(extras.length?'Отдельно оценить бюджет на '+extras.length+' дополнительных авторов.':'Согласовать новые даты с авторами.'));

 if(!points.length)push('Проверьте даты с авторами и отметьте фактические выходы в трекере.');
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
 if(periods().length&&month==='2027-01'&&today()<'2027-01-10')push('Связать первые выходы с примеркой на каникулах, а после 10 января показать комплекты для работы.');
 const repeats=future.filter(x=>x.n.startsWith('Повтор'));if(repeats.length)push('Для повторов выбрать лучших по переходам и заказам за декабрь. Даты — '+formatDays(repeats.map(eventDay))+'.')
 }
 if(clashes.length)push('Развести совпавшие выходы '+formatDays(clashes.map(([i])=>day(i)))+'.');
 if(extras.length){let times=extras.map(eventDay).sort();push('На '+dateLabel(times[0])+'–'+dateLabel(times.at(-1))+' согласовать '+extras.length+' дополнительных авторов и бюджет. В брифах перейти от подарков к новогодним образам.')}
 const additions=upcoming.filter(x=>!x.d);
 if(additions.length&&upcoming.some(x=>x.d))push('Подтвердить даты — '+additions.slice(0,3).map(x=>mini(x)+' '+dateLabel(eventDay(x))).join(', ')+(additions.length>3?' и ещё '+(additions.length-3):'')+'.');
 const unplaced=list.filter(waitingForDate);if(unplaced.length)push('Запросить дату у '+unplaced.slice(0,2).map(mini).join(', ')+(unplaced.length>2?' и ещё '+(unplaced.length-2):'')+'.');
 if(!points.length)push('Предложение совпадает с трекером. Перетащите кружок или соберите волну автоматически.');
 }
 if(!list.some(canMove)&&!uncertain.length){points.length=0;push('Публикации завершены. Новых переносов нет.')}
 text.push(...points);if(uncertain.length)text.push('Сверить факт',...uncertain.map(x=>mini(x)+(x.pl?' · '+x.pl:'')));if(changed.length)text.push('Изменения по датам',...changed.map(movement));if(extras.length)text.push('Дополнительные авторы',...extras.map(x=>mini(x)+' — '+dateLabel(eventDay(x))));
 if(draft)text.push('Слоты по дням',...future.slice().sort((a,b)=>eventDay(a).localeCompare(eventDay(b))).map(x=>dateLabel(eventDay(x))+' — '+x.n));
 const visible=points.slice(0,3);
 return '<aside class="advice"><div class="line"><h3>Что сделать</h3><div class="actions">'+(mode==='suggest'&&undoState?.id===active&&undoState?.month===month&&undoState.version===p.version?btn('backmove','Отменить перенос','bare'):'')+btn('copy','Скопировать','bare')+'</div></div><div class="pointset">'+visible.map(t=>'<p>'+esc(t)+'</p>').join('')+'</div>'+(text.length>visible.length?'<details><summary>Все действия по датам</summary><div class="alltext">'+esc(text.slice(visible.length).join('\n'))+'</div></details>':'')+'<textarea id="copyText" hidden>'+esc(monthLabel(month)+' · '+p.name+'\n'+text.join('\n'))+'</textarea></aside>'
}
function plural(n,a,b,c){return n%100>=11&&n%100<=14?c:n%10===1?a:[2,3,4].includes(n%10)?b:c}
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
 let max=Math.max(1,...list.map(x=>x.v)),last=-10;
 bands+=axis(dot(t)+tiers[t],lane.length+' · '+(t===3?'нет данных':short(sum(lane))),days.map((d,i)=>{
 let xs=groups[i].filter(x=>tier(x)===t).sort((a,b)=>b.v-a.v),label=xs.length&&t===0&&i-last>=4;if(label)last=i;
 return cell(d,xs.map((x,j)=>{
 let size=Math.max(12,Math.round(9+26*Math.sqrt(x.v/max))),can=canMove(x);
 const hint=[x.n,dateLabel(dateOf(x)),x.pl,fmt(x.v)+' просмотров',status(x)].filter(Boolean).join(' · ');
 return '<button class="bubble '+(can?'free':'fixed')+(published(x)?' posted':'')+(moved(x)&&mode==='suggest'?' changed':'')+(x.extra?' extra':'')+(focusMove===x.id?' focusdot':'')+'" data-b="'+x.id+'" aria-label="'+esc(hint)+'" style="--s:'+size+'px;--c:'+colors[t]+'">'+(published(x)?'✓':needsFact(x)?'?':'')+'</button>'+(j===0&&label?'<small class="bname '+(i<2?'start':i>days.length-3?'end':'')+'">'+esc(x.draft?x.n.split(' · ').at(-1):mini(x))+'</small>':'')
 }).join(''),'slot')
 }).join(''),'lane lane'+t)
 }
 return '<div class="pan"><div class="wavegrid" style="--cols:'+days.length+'">'+periodBar()+axis('Просмотры','прогноз в день',bars,'bars')+axis('День месяца','',ticks,'ticks')+bands+'</div></div><div class="tip" hidden></div>'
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
 if(!canMove(x)){notice('Сначала сверьте факт в трекере');return}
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
function help(){openBox('Как пользоваться','<p>Volna Influence собирает календарь блогеров из медиаплана и статусов. Команда видит, где выходы совпали и как распределить рассказ о продукте.</p><p>В предложении ✓ означает подтверждённый выход. Прогноз охватывает только оставшиеся публикации, включая кандидатов. Прошедшие даты без факта собраны в разделе «Сверить факт». Внесите факт или новый план в трекер, и календарь учтёт его при обновлении.</p><ol><li>Через «＋ План» создайте проект. Вставьте ссылку Google Sheets или выберите Excel. Для существующего проекта открывайте «Источники».</li><li>Выберите «Декабрь · сейчас» или предложение. Нажмите на название волны, чтобы увидеть ситуацию покупателя и бриф. Под ним — прогноз просмотров по дням. Ниже каждый кружок обозначает выход. Нажмите на него для деталей. Январские слоты и дополнительные кандидаты требуют согласования.</li><li>В «Бриф и сценарии» загрузите файлы и отредактируйте выделенные тезисы.</li><li>Нажмите «Собрать волну» или перетащите кружок на нужный день. На телефоне меняйте дату в карточке. Изменения в «Предложении» общие для команды.</li><li>Сравните с трекером и скачайте нужную версию в CSV. Исходная таблица остаётся без изменений.</li></ol><details><summary>Как устроена волна</summary>'+method+'</details>'+btn('logos','Варианты логотипа'))}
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
function sources(isNew=false){
 const url=isNew?'':p.source||'';
 openBox(isNew?'Новый план':'Источники проекта',(isNew?'':'<p>'+esc(p.stamp)+'</p><p>'+(!p.source?'Источник — загруженный файл.':p.remote?'Проверяем ссылку каждые 30 минут при открытом календаре.':p.hourly?'Трекер проверяется раз в час через Codex, пока Mac доступен и в Chrome открыт доступ к Google. Время последней успешной выгрузки указано выше.':p.synced?'Закрытый трекер подключён через Google Apps Script.':'Автообновление не подключено. Выполните настройку ниже для закрытой таблицы.')+'</p>')+
 '<label>Название проекта<input id="name" maxlength="75" value="'+(isNew?'':esc(p.name))+'" placeholder="Бренд или кампания"></label><label>Месяц для строк без даты<input type="month" id="base" value="'+(isNew?today().slice(0,7):month)+'"></label>'+
 '<label>Ссылка на Google Таблицы<input id="source" placeholder="https://docs.google.com/spreadsheets/…" value="'+esc(url)+'"></label><div class="actions">'+btn('readlink','Проверить ссылку','blue')+(url.startsWith('https://docs.google.com/spreadsheets/')?'<a target="_blank" rel="noopener" href="'+esc(url)+'">Открыть трекер ↗</a>':'')+'</div>'+
 '<details><summary>Синхронизация закрытой таблицы</summary><p>Если ссылка доступна только в вашем аккаунте, загрузите Excel для первого импорта. Затем в сохранённом проекте подключите скрипт Google. Сервер не получает ваши пароли Google.</p>'+(isNew?'':btn('pair','Подключить Google Apps Script'))+'</details>'+
 '<label>Или загрузите план и статусы · XLSX, CSV<input type="file" multiple id="tracker" accept=".xlsx,.csv"></label><details><summary>Какие столбцы нужны</summary><p>«Блогер», «Дата выхода ПЛАН» или «Дата». Для факта добавьте «Дата выхода ФАКТ» и «Статус публикации», для распределения — «Прогноз просмотров». Распознаются отдельные листы МП и «Статус реализации». Несколько площадок одного автора с одной датой в СК группируются. Для других форматов используйте образец.</p>'+btn('example','Скачать образец CSV')+'</details><div id="importInfo"></div>');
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
 openBox('Подключить закрытый трекер','<p>В аккаунте читателя создайте отдельный проект в <a href="https://script.google.com/home/start" rel="noopener" target="_blank">Google Apps Script</a>. Исходная таблица останется без изменений.</p><ol><li>Скачайте код ниже и вставьте его вместо содержимого Code.gs. Храните файл как пароль. При повторном скачивании прежний ключ перестанет работать.</li><li>Сохраните и запустите функцию connectVolna. Разрешите чтение таблицы и отправку выбранных полей на сервер Volna.</li><li>Скрипт передаст даты, авторов, площадки, просмотры и статусы каждые 30 минут. При следующем открытии календаря или пока он открыт данные обновятся. Для отключения удалите триггер syncVolna в Apps Script.</li></ol>'+btn('getcode','Скачать код для Google','blue'));
 $('[data-a=getcode]').onclick=async()=>{try{const tpl=await(await fetch('sync.txt')).text();const res=await api('pair',{sheet});download(tpl.replace('SHEET_ID',sheet).replace('SYNC_KEY',res.key).replace('PUSH_URL',new URL('api.php?do=push',apiRoot).href),'Volna.gs','text/plain');$('#modal').close()}catch(e){showError(e)}}
}
async function checkPending(force=false){
 if(!p.source||busy||$('#modal').open)return;let prev=p,id=active,tab=await api('pending',{at:p.at||0});if(p!==prev||$('#modal').open)return;
 let tabs=tab?.sheet===getId(p.source)?tab.tabs:null;
 if(!tabs&&p.remote&&(force||Date.now()/1000-(p.at||0)>1800)){tabs=book(await api('public',{sheet:getId(p.source)}))}
 if(!tabs||p!==prev||active!==id||$('#modal').open)return;
 let rr=combine(tabs,today().slice(0,7));
 if(prev.rows.some(x=>!x.draft&&x.done&&!rr.some(y=>y.done&&y.month===x.month&&norm(y.n)===norm(x.n)))){
 notice('В источнике пропали подтверждённые выходы. Проверьте обновление через «Источники».');return}
 await save(updated(prev,rr,{at:tab.at||Math.floor(Date.now()/1000),hourly:false,synced:!!tab.at,stamp:'Google Sheets · '+(tab.at?new Date(tab.at*1000).toLocaleString('ru-RU',{timeZone:'Europe/Moscow'})+' МСК':stamp())}),'Получены свежие данные трекера',id)
}
function logoScreen(){
 openBox('Логотипы volna influence','<p>Три варианта для обсуждения. Нажмите на вариант, чтобы скачать SVG.</p>'+[1,2,3].map(i=>'<a class="logoOption" href="logo'+i+'.svg" download><img alt="volna influence, вариант '+i+'" src="logo'+i+'.svg"></a>').join(''))
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-a]');if(!b||busy)return;
 const [act,id,which]=b.dataset.a.split(':'),x=rows().find(x=>x.id===id);
 try{switch(act){
 case 'close':$('#modal').close();break;
 case 'logout':await api('logout');location.reload();break;
 case 'help':help();break;
 case 'logos':logoScreen();break;
 case 'period':periodPanel(Number(id));break;
 case 'scenario':if(month!==id)scrollLeft=0;month=id;mode=which;focusMove=null;view='wave';render();break;
 case 'copy':{const msg=$('#copyText').value;try{await navigator.clipboard.writeText(msg);notice('Рекомендации скопированы')}catch{openBox('Рекомендации','<textarea rows="12">'+esc(msg)+'</textarea>');$('#modal textarea').select()}break}
 case 'backmove':if(undoState?.id===active&&undoState.month===month&&undoState.version===p.version){const moves=undoState.moves;focusMove=null;undoState=null;await save({...p,moves},'Перенос отменён')}break;
 case 'view':view=view==='grid'?'list':'grid';render();break;
 case 'item':if(x)item(x);break;
 case 'move':case 'undo':{
 let d=$('#date').value;if(act==='move'&&d&&d<today())throw Error('Эта дата уже прошла. Выберите сегодня или более поздний день.');if(act==='move'&&(!d||!$('#date').checkValidity()))throw Error('Выберите дату в текущем месяце.');
 await changeDay(x,act==='undo'?x.d:d);break}
 case 'reset':openBox('Сбросить переносы?','<p>Предложение за '+monthLabel(month)+' вернётся к датам трекера у всей команды.</p>'+btn('confirm','Сбросить за месяц','blue'));break;
 case 'confirm':{focusMove=null;undoState=null;const moves={...p.moves};rows().forEach(x=>delete moves[x.id]);await save({...p,moves});break}
 case 'auto':autoWave();break;
 case 'waiting':{const list=rows().filter(waitingForDate);openBox('Без даты',list.length?'<p>Нажмите на имя и назначьте дату в предложении.</p>'+listing(list):'Все даты назначены.');break}
 case 'facts':{
 const items=factList();
 openBox('Сверить факт · '+items.length,'<p>Проверьте, вышли ли эти публикации. Внесите факт или новый план в трекер. До сверки они исключены из предложения и прогноза.</p>'+items.map(x=>'<button class="record" data-a="item:'+x.id+'"><b>'+dateLabel(planEnd(x)||p.moves[x.id])+'</b><span>'+dot(tier(x))+esc(x.n)+'</span><small>'+esc(x.pl)+'</small><span>'+esc(!x.d&&planEnd(x)?x.note:!x.d&&p.moves[x.id]?'Дата предложения':x.check?'Сверить статус':'Нет факта')+'</span><small>Открыть →</small></button>').join('')+(p.source&&/^https:\/\/docs\.google\.com\/spreadsheets\//.test(p.source)?'<p><a target="_blank" rel="noopener" href="'+esc(p.source)+'">Открыть трекер ↗</a></p>':''));
 break}
 case 'review':{const alerts=warn(rows());
 openBox('Проверить расписание',(alerts.length?'<p>Проверьте, можно ли разнести выходы на разные дни.</p>':'')+alerts.map(([d,t,xs])=>'<h3>'+dateLabel(day(d))+' · '+t+'</h3>'+listing(xs)).join(''));break}
 case 'brief':briefs();break;
 case 'source':sources();break;
 case 'pair':await connect();break;
 case 'import':sources(true);break;
 case 'csv':toCSV();break;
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
setInterval(async()=>{syncDay();if(!p||busy||$('#root').hidden||$('#modal').open||document.hidden)return;let id=active;try{const s=await api('load');if(active!==id||busy||$('#modal').open)return;if(s[id]?.version>p.version||Object.keys(s).length!==Object.keys(projects).length){projects=s;p=s[id];if(!months().includes(month))month=months().at(-1);render();notice('Календарь обновлён')}await checkPending()}catch(e){notice(e.message)}},60000);
start();
