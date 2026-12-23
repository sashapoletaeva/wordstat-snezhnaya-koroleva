'use strict';
const textOf=s=>String(s??'').trim(),norm=s=>textOf(s).toLowerCase().replace(/ё/g,'е').replace(/[^a-zа-я0-9]/g,''),number=s=>Number(textOf(s).replace(/[\s₽]/g,'').replace(',','.'))||0;
function xml(data){if(!data)return null;return new DOMParser().parseFromString(new TextDecoder().decode(data),'application/xml')}
function unzip(buffer){let total=0;return fflate.unzipSync(new Uint8Array(buffer),{filter:f=>{if(!/^(xl\/(worksheets\/sheet\d+|sharedStrings|workbook)\.xml|xl\/_rels\/workbook\.xml.rels|word\/document.xml)$/.test(f.name))return false;total+=f.originalSize;if(total>70000000)throw Error('Слишком большая книга. Оставьте только нужные листы.');return true}})}
function book(buffer){
 const z=unzip(buffer),wb=xml(z['xl/workbook.xml']),rels=xml(z['xl/_rels/workbook.xml.rels']),s=xml(z['xl/sharedStrings.xml']);
 if(!wb||!rels)throw Error('Выберите книгу Excel .xlsx без пароля.');
 const strings=Array.from(s?.getElementsByTagName('si')||[],n=>n.textContent),out={};
 for(let sh of wb.getElementsByTagName('sheet')){
 const name=sh.getAttribute('name');if(/пересечен|запас|селебрити/i.test(name))continue;
 const r=[...rels.getElementsByTagName('Relationship')].find(x=>x.getAttribute('Id')===sh.getAttribute('r:id'));if(!r)continue;
 const tab=xml(z[('xl/'+r.getAttribute('Target')).replace(/^xl\/\/?xl\//,'xl/')]);if(!tab)continue;
 const rows=[];for(let row of tab.getElementsByTagName('row')){
 let ar=[];for(let c of row.getElementsByTagName('c')){
 const letter=c.getAttribute('r')?.match(/[A-Z]+/)?.[0];if(!letter)continue;
 const col=[...letter].reduce((a,v)=>26*a+v.charCodeAt(0)-64,0)-1;if(col>=100)continue;
 const type=c.getAttribute('t'),v=c.getElementsByTagName('v')[0]?.textContent;
 ar[col]=type==='s'?strings[+v]:type==='inlineStr'?c.textContent:type==='e'?'':v??''
 }if(ar.some(Boolean))rows.push(ar)
 }out[name]=rows
 }return out
}
async function fileTabs(file){if(!file||file.size>20000000)throw Error('Выберите файл до 20 МБ');if(/\.csv$/i.test(file.name))return {CSV:Papa.parse(await file.text(),{skipEmptyLines:true}).data};return book(await file.arrayBuffer())}
function parseDate(value,yr){
 const s=textOf(value);if(!s)return '';
 if(/^\d{5}(?:\.0+)?$/.test(s)&&+s>35000&&+s<80000)return new Date((Number(s)-25569)*86400000).toISOString().slice(0,10);
 let iso=s.match(/^(\d{4})-(\d\d)-(\d\d)(?:T.*)?$/),r=s.match(/^(\d{1,2})[./](\d{1,2})(?:[./](\d{2,4}))?\.?(?:\s+\d\d?:\d\d)?$/);
 if(!iso&&!r)return '';
 const d=iso?iso[0].slice(0,10):[r[3]?+r[3]<100?2000+(+r[3]):+r[3]:yr,pad(+r[2]),pad(+r[1])].join('-');
 return isNaN(Date.parse(d))||new Date(d).toISOString().slice(0,10)!==d?'':d
}
const monthWords=['январ','феврал','март','апрел','мая','июн','июл','август','сентябр','октябр','ноябр','декабр'];
function mFrom(s,base){s=textOf(s).toLowerCase().replace('май','мая');let mi=monthWords.findIndex(w=>s.includes(w));return mi<0?base:(s.match(/20\d{2}/)?.[0]||base.slice(0,4))+'-'+pad(mi+1)}
function headers(ar){let names=ar.map(norm),find=re=>names.findIndex(n=>re.test(n||''));
return {items:find(/^списоквещей/),name:find(/^(блогер|имяблогера|автор|инфлюенсер|ник|канал|blogger|name|блогерканал|названиеканала)$/),pl:find(/^(площадка|платформа|соцсеть|platform)/),v:find(/^(прогнозпросмотр|просмотр|охватпрогноз|планпросмотр|прогнозохват|охват$|views|reach|прогноз$)/),plan:find(/^(датавыходаплан|дата$|плановаядата|датаформат|датапубликации|датаразмещения|датавыхода$|датаплан|date$|план$|пландата|датаинтеграции)/),fact:find(/^(датавыходафакт|датапубликациифакт|датaфакт|датафакт|фактическаядата|факт$)/),status:find(/^статуспубликации/)>=0?find(/^статуспубликации/):find(/^(статус|status)$/),script:find(/^(текстсценария|сценарий|текст|бриф|тезисы|посыл|ключеваямысль)$/)}}
// Факт просмотров и охвата по каждой публикации из листа «Отчет».
function factReport(tabs,base){
 const out=new Map();
 for(const [tab,rr] of Object.entries(tabs)){
 if(!/^отч[её]т/i.test(tab)||!Array.isArray(rr))continue;
 let m=base,last='',col=-1;
 for(const row of rr){
 const n=textOf(row[0]),pl=textOf(row[1]);
 if(/^[а-я]+ 20\d\d$/i.test(n)&&!pl){m=mFrom(n,m);continue}
 if(/^блогер$/i.test(n)){col=Array.from(row,norm).indexOf('факт');continue}
 if(n)last=n;
 if(col<0||!last||!pl)continue;
 const fv=number(row[col]),fr=number(row[col+3]);
 if(fv>0||fr>0){const k=m+norm(last)+'|'+norm(pl);(out.get(k)||out.set(k,[]).get(k)).push({...(fv>0?{fv}:{}),...(fr>0?{fr}:{})})}
 }
 }
 return out
}
function combine(tabs,base){
 let block=new Set(),plans=new Map(),placement=[],seen=new Set(),counts={},hasStatus=Object.keys(tabs).some(k=>/статус реализации/i.test(k));
 for(let [tab,rr] of Object.entries(tabs)){
 if(!Array.isArray(rr))continue;
 let i=rr.slice(0,30).findIndex(r=>headers(r).name>=0);if(i<0)continue;
 let h=headers(rr[i]),m=mFrom(tab,base),last='',parentDate='',isStatus=/статус реализации/i.test(tab),mp=/^мп|медиаплан/i.test(tab),skip=false;
 if(/отч[её]т|резерв/i.test(tab))continue;
 if(hasStatus&&/^мп( #\d+)?$/i.test(tab)&&Object.keys(tabs).some(t=>/^мп /i.test(t)&&mFrom(t,'0000-00')!=='0000-00'))continue;
 if(hasStatus&&!isStatus&&!mp&&h.v<0)continue;
 if(h.plan<0&&h.fact<0&&h.v<0)continue;
 for(let row of rr.slice(i+1)){
 const n=textOf(row[h.name]),pl=textOf(row[h.pl]),v=number(row[h.v]),st=textOf(row[h.status]),raw=textOf(row[h.plan]),fr=textOf(row[h.fact]);
 if(/^(перенос на|запас|итого|только 20|добор на|несогласованн)/i.test(n)){last='';if(mp&&!isStatus){skip=!/^добор на/i.test(n);continue}if(isStatus)break;continue}
 if(skip)continue;
 if(!pl&&!v&&!raw&&!fr&&n){m=mFrom(n,m);last='';continue}
 if(n){last=n;parentDate=raw;block=new Set()}
 if(isStatus&&last&&h.items>=0)for(const [,code] of textOf(row[h.items]).matchAll(/\/product\/[^\s\/?#]*-(\d{8,10})/g))block.add(code);
 if(!last||/^блогер$/i.test(last)||(!n&&!pl&&(!v||isStatus)))continue;
 if(!n&&!pl&&v&&!row.some((cell,k)=>k!==h.v&&/https:\/\//.test(cell||'')))continue;
 const key=m+norm(last);
 if((h.plan<0&&h.fact<0)||(hasStatus&&!isStatus)){if(v>0){let a=plans.get(key)||[];a.push({pl,v});plans.set(key,a)}continue}
 if(/отмен|отказ|не состоится/i.test(st))continue;
 const fact=parseDate(fr,m.slice(0,4)),txt=raw||parentDate,slot=txt.match(/(?:ютуб|youtube)[^\n]{0,80}?слот\s+(\d{1,2}\.\d{1,2})/i);
 const plan=parseDate(slot&&/^(YT|VK)$/i.test(pl)?slot[1]:txt,m.slice(0,4)),d=fact||plan;
 // Заполненная «Дата ФАКТ выхода» (не из будущего) означает, что пост вышел: статус и ссылку вносят позже.
 const done=/^(опубликован|выш|да$|размещен|готово|published)/i.test(st)||!!fact&&fact<=new Date(Date.now()+108e5).toISOString().slice(0,10);
 const check=!!(fact&&!done||done&&!fact&&h.fact>=0);
 const when=d?d.slice(0,7):m;
 let group=when+norm(last)+'|'+d+'|'+done+'|'+check;
 if(!isStatus&&n)group+='|'+placement.length;
 let rec=placement.find(x=>x.group===group);
 if(!rec){
 let ident=norm(last).slice(0,40)+when.replace('-',''),idx=counts[ident]=(counts[ident]||0)+1;
 rec={id:'r'+ident.slice(0,54)+'-'+idx,group,key:when+norm(last),n:last,pl:'',v:0,month:when,d,done,check,note:[!plan&&!fact?txt:'',check?'Сверьте дату факта и статус публикации.':'',fact&&plan!==fact&&plan?'План — '+dateLabel(plan):''].filter(Boolean).join(' · ').slice(0,180),sc:textOf(row[h.script]).slice(0,600)};
 placement.push(rec)
 }
 if(isStatus)(rec.wares??=new Set()).add(block);
 for(const one of pl.split('+').filter(Boolean))(rec.parts??=[]).push({pl:one.trim()});
 rec.pl=[...new Set([...rec.pl.split('+'),pl].filter(Boolean))].join('+');rec.v+=Math.max(0,v);
 }
 }
 for(const [key,items] of plans){
 const rr=placement.filter(x=>x.key===key);if(!rr.length||rr.some(x=>x.v))continue;
 for(const {pl,v} of items){const part=rr.flatMap(x=>x.parts||[]).find(y=>!y.v&&norm(y.pl)===norm(pl));if(part&&v>0)part.v=v}
 for(const {pl,v} of items){let hit=rr.find(x=>x.pl.split('+').includes(pl));if(hit||rr.length===1)(hit||rr[0]).v+=v}
 }
 if(!placement.length)throw Error('Нет строк для календаря. Добавьте столбцы «Блогер» и «Дата выхода ПЛАН» или «Дата».');
 const facts=factReport(tabs,base);
 for(const x of placement)for(const part of x.parts||[])Object.assign(part,facts.get(x.key+'|'+norm(part.pl))?.shift());
 // Постов в отчёте больше, чем строк в статусах: добавляем их к публикациям того же автора и площадки.
 for(const [k,left] of facts)for(const one of left){const x=placement.find(x=>k.startsWith(x.key+'|')&&x.parts?.some(y=>k===x.key+'|'+norm(y.pl)));if(x)x.parts.push({pl:x.parts.find(y=>k===x.key+'|'+norm(y.pl)).pl,...one})}
 return placement.map(({group,key,wares,...x})=>{const items=[...new Set([...(wares||[])].flatMap(set=>[...set]))].slice(0,60);return items.length?{...x,items}:x})
}
async function briefText(file){
 if(file.size>20000000)throw Error('Файл больше 20 МБ.');
 let parts=[],named=[];
 if(/\.(xlsx|csv)$/i.test(file.name)){
 for(let rr of Object.values(await fileTabs(file))){
 let h=rr.findIndex(r=>headers(r).script>=0);
 if(h<0){parts.push(...rr.map(r=>r.join(' ')));continue}
 let {name,script}=headers(rr[h]);
 for(let r of rr.slice(h+1)){if(!r[script])continue;parts.push(r[script]);if(r[name])named.push([r[name],r[script]])}
 }
 }else if(/\.docx$/i.test(file.name)){
 const doc=xml(unzip(await file.arrayBuffer())['word/document.xml']);if(doc)parts=[...doc.getElementsByTagNameNS('*','p')].map(e=>e.textContent)
 }else if(/\.pdf$/i.test(file.name)){
 let pdf=await import('./lib/pdf.min.mjs');pdf.GlobalWorkerOptions.workerSrc=new URL('lib/pdf.worker.min.mjs',location.href).href;
 const doc=await pdf.getDocument({data:await file.arrayBuffer(),isEvalSupported:false}).promise;for(let i=1;i<=Math.min(100,doc.numPages);i++)parts.push((await(await doc.getPage(i)).getTextContent()).items.map(x=>x.str).join(' '));await doc.destroy()
 }else parts.push(await file.text());
 let body=parts.join('\n').trim().slice(0,450000);if(!body)throw Error('Текст не найден. Для скана приложите текстовую версию.');
 return {body,named}
}
function keyPoints(body,max=4){
 const s=body.replace(/https?:\/\/\S+/gi,'').split(/\n+|(?<=[.!?])\s+/).map(x=>x.replace(/^[\d.•#* —:-]+/,'').trim()).filter(x=>x.length>=15&&!/токен|erid|ооо |инн |возраст|35\+|номер договора|реквизит|^сценарий/i.test(x));
 const rules=[/главн|задач|цель|ключев|коллекци|идея|позиционир|бренд/i,/показ|пример|материал|сочет|преимущ|детал|ассортимент|посадк|качеств/i,/покуп|заказ|цен[ауые]|скидк|ссылк|перей|промокод|магазин|призыв/i,/обязат|нельзя|важно|огранич|упомян|срок/i];
 const chosen=[];for(let re of rules){let hit=s.find(x=>re.test(x)&&!chosen.includes(x));if(hit)chosen.push(hit)}
 return [...new Set([...chosen,...s])].slice(0,max).map(x=>x.length>210?x.slice(0,205).replace(/\s\S*$/,'')+'…':x)
}
