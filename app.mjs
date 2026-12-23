import {mountUpdater} from './updater.mjs';
import {roundState,finishChantPage,repeatChant,ROUND_MAX,CHANT_GROUPS} from './chant-rounds.mjs';
import {dailyPractice} from './daily-practice.mjs';
import {mountShifu} from './shifu.mjs';
import {load,save,newSession,advance,finish,exportCSV,merge,importBackup} from './session.mjs';
import {book,labels} from './ritual.mjs';
const $=id=>document.getElementById(id);
const initial=load(localStorage);
let state=initial.data,reading=false;
try{
 if(!initial.error&&!localStorage.getItem('guanyin-stream-v1')){
  const next={...state,settings:{...state.settings,group:'flow'}};
  if(save(localStorage,next)){state=next;localStorage.setItem('guanyin-stream-v1','1');}
 }
}catch{}
try{
 if(!initial.error&&!localStorage.getItem('guanyin-font-v2')){
  if(state.settings.font===23){const next={...state,settings:{...state.settings,font:25}};if(save(localStorage,next))state=next;}
  localStorage.setItem('guanyin-font-v2','1');
 }
}catch{}
let toolsShown=false;
let pane='landing',bookChosen=false,historyLimit=30,completionVisible=false;
const picks=new Map();
let shortReading=false,shortPosition=0,shortMemo=null;
const shortKey='guanyin-short-v2';
try{shortMemo=JSON.parse(sessionStorage.getItem(shortKey)||'null')}catch{}
function rememberShort(){try{sessionStorage.setItem(shortKey,JSON.stringify(shortMemo))}catch{}}
const dateLabel=new Intl.DateTimeFormat('zh-TW',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
let selected=state.draft?.lesson??Object.keys(state.paused??{})[0]??'heart';
if(!Object.hasOwn(labels,selected))selected='heart';
let {steps,lines}=book(selected);
let sectionSizes=[];
function measureSections(){sectionSizes=Array(steps.length).fill(0);for(const l of lines)sectionSizes[l.step]++;}
measureSections();
function syncToc(){
 const included=new Set(lines.map(l=>l.step));
 $('toc').replaceChildren();
 steps.forEach(([name],i)=>{if(included.has(i))$('toc').add(new Option(name,i));});
}
function choose(lesson){
 selected=lesson;({steps,lines}=book(lesson));measureSections();syncToc();
}
const index=()=>shortReading?shortPosition:lines.findIndex(l=>l.id===state.draft?.anchor);
const chant=()=>!shortReading&&selected==='compassion'&&state.draft?.lesson===selected?state.draft.rounds:null;
const chantStart=()=>lines.findIndex(row=>row.title==='大悲咒');
const lastView=i=>i>=0&&(state.settings.group==='paragraph'?pageBounds(i).end:i)===lines.length-1;
function commit(candidate){
 if(initial.error){$('status').textContent='本機儲存資料無法讀取，已暫停寫入。';return false}
 if(!save(localStorage,candidate)){$('status').textContent='儲存失敗，請檢查裝置空間。';return false}
 state=candidate;return true;
}
// Layout-only boundaries: keep the stored sentence, verse and progress anchor intact.
const clauseEnd=/[、，。；：！？！？,.!?;:]+[」』）】〉》”’]*/gu;
const han=c=>/\p{Script=Han}/u.test(c);
function clauses(text){
 const parts=[];let start=0;
 for(const m of text.matchAll(clauseEnd)){
  const end=m.index+m[0].length;parts.push(text.slice(start,end));start=end;
 }
 if(start<text.length)parts.push(text.slice(start));
 return parts;
}
function appendClause(parent,text){
 const unit=document.createElement('span');unit.className='recitation-clause';
 const chars=Array.from(text), hanAt=chars.flatMap((c,i)=>han(c)?[i]:[]);
 const kept=new Array(chars.length).fill(false);
 const mark=(start,end)=>{for(let i=start;i<=end;i++)kept[i]=true};
 if(hanAt.length>1){
  mark(0,hanAt[1]);mark(hanAt.at(-2),chars.length-1);
 }
 for(let i=0;i<chars.length-1;i++)if(chars[i]==='菩'&&chars[i+1]==='薩')mark(i,i+1);
 for(let i=0;i<chars.length;){
  const start=i,keep=kept[i++];
  while(i<chars.length&&kept[i]===keep)i++;
  const segment=chars.slice(start,i).join('');
  if(keep){const pair=document.createElement('span');pair.className='recitation-keep';pair.textContent=segment;unit.append(pair)}
  else unit.append(document.createTextNode(segment));
 }
 parent.append(unit);
}
function layoutRow(target,row,vertical){
 const long=row.text.replaceAll('　','')==='南無普陀山琉璃世界大慈大悲觀世音菩薩';
 const columns=row.title==='三皈依'||(vertical&&['觀音偈','迴向偈','楊枝淨水讚'].includes(row.title)&&row.text.includes('　'))||long;
 if(columns)target.classList.add('recitation-stack');
 const portions=long?['南無普陀山琉璃世界','大慈大悲觀世音菩薩']:row.text.split('　');
 portions.forEach((part,i)=>{
  if(i&&!long){const space=document.createElement('span');space.className=columns?'recitation-gap recitation-gap-hidden':'recitation-gap';space.textContent='　';target.append(space)}
  for(const clause of clauses(part))appendClause(target,clause);
 });
 target.setAttribute('aria-label',row.text);
}
let flowRepeat=false;
let flowRows=[],flowEnd=0,flowClaim=0,flowPin=null;
function drawFlow(i){
 document.body.classList.remove('at-end');
 const article=$('verses'), vertical=state.settings.writing==='vertical';
 const r=chant()??(shortReading?shortMemo?.rounds:null);
 const start=chantStart(),end=lines.findLastIndex(row=>row.title==='大悲咒');
 const gated=r&&start>=0&&i<=end;
 const first=gated&&r.count>0?start:r&&i>end?end+1:0;
 flowEnd=gated?end:lines.length-1;
 flowClaim=r?.seen??0;
 article.className=vertical?'stream vertical':'stream';article.replaceChildren();flowRows=[];flowPin=null;
 article.style.fontSize=state.settings.font+'px';article.style.lineHeight=state.settings.leading;article.style.setProperty('--para',state.settings.para+'em');
 article.style.setProperty('--expanded',Math.max(36,state.settings.font+8)+'px');
 let chantBody,vowBody,vowGroup;
 for(let j=first;j<=flowEnd;j++){
  if(j===first||lines[j].step!==lines[j-1].step){const h=document.createElement('h3');h.textContent=lines[j].title;article.append(h)}
  const chantLine=lines[j].title==='大悲咒';
  if(chantLine&&!chantBody){chantBody=document.createElement('div');chantBody.className='continuous-chant';article.append(chantBody)}
  const vowLine=lines[j].title==='發願';
  if(vowLine){
   const paragraph=lines[j].paragraph, group=paragraph===0?0:paragraph<=10?1:2;
   if(group!==vowGroup){
    vowGroup=group;vowBody=document.createElement('p');vowBody.className='continuous-vow';
    vowBody.dataset.group=String(group);article.append(vowBody);
   }
  }
  const row=document.createElement(chantLine||vowLine?'span':'p');row.dataset.index=j;const parts=lines[j].text.split('　');
  parts.forEach((part,k)=>{
   if(k){const gap=document.createElement('span');gap.hidden=true;gap.textContent='　';row.append(gap)}
   const phrase=document.createElement('span');phrase.className='stream-phrase';phrase.textContent=part;row.append(phrase);
  });(chantLine?chantBody:vowLine?vowBody:article).append(row);flowRows.push(row);
 }
 $('prev').hidden=true;$('swipe-finish-tip').hidden=true;$('round-status').hidden=true;$('round-actions').hidden=true;
 if(gated&&r.target===null){$('round-actions').hidden=false;$('round-note').textContent='本次未預設遍數';$('round-repeat').hidden=false;$('round-repeat').textContent='誦完再誦一遍';$('round-continue').textContent='誦完接續定課';}
 $('next').disabled=false;$('next').textContent=gated?'誦完這一遍':'確認完成定課';
 $('flow-count').hidden=!gated;
 if(gated)$('flow-count').textContent='大悲咒　第 '+(r.count+1)+' 遍'+(r.target?'／共 '+r.target+' 遍':'');
 article.scrollLeft=0;article.scrollTop=0;
 const el=flowRows.find(el=>+el.dataset.index===i);
 if(el){
  const vow=el.parentElement.classList.contains('continuous-vow');
  const a=article.getBoundingClientRect(),b=el.getClientRects()[0]??el.getBoundingClientRect();
  if(vertical)article.scrollLeft+=b.right-a.right;else article.scrollTop+=b.top-a.top;
  if(vow)flowPin={el,offset:vertical?article.scrollLeft:article.scrollTop};
 }
 syncFlow();
}
function syncFlow(){
 if(!reading||state.settings.group!=='flow'||!flowRows.length)return;
 const article=$('verses'),box=article.getBoundingClientRect(),vertical=state.settings.writing==='vertical';
 const visible=flowRows.filter(el=>{return [...el.getClientRects()].some(r=>vertical?r.right>box.left+1&&r.left<box.right-1:r.bottom>box.top+1&&r.top<box.bottom-1)});
 if(!visible.length)return;
 if(flowPin&&Math.abs(flowPin.offset-(vertical?article.scrollLeft:article.scrollTop))>1)flowPin=null;
 const current=flowPin&&visible.includes(flowPin.el)?flowPin.el:visible[0];
 const i=Number(current.dataset.index), row=lines[i], start=chantStart();
 let rounds=chant()??(shortReading?shortMemo?.rounds:null);
 if(rounds&&start>=0&&i<=start+flowClaim){flowClaim=Math.min(CHANT_GROUPS,Math.max(flowClaim,+visible.at(-1).dataset.index-start+1));rounds={...rounds,seen:Math.min(flowClaim,(CHANT_GROUPS-1))};}
 if(shortReading){shortPosition=i;shortMemo={...shortMemo,index:i,rounds};rememberShort()}
 else if(index()!==i||rounds&&rounds.seen!==chant()?.seen)commit({...state,draft:{...state.draft,anchor:row.id,...(rounds?{rounds}:{})}});
 $('toc').value=String(row.step);$('heading').textContent=row.title.split('・')[0];$('position').textContent='第 '+(row.step+1)+'／'+steps.length+' 節';renderRail(row.step);
 $('next').disabled=+visible.at(-1).dataset.index!==flowEnd;document.body.classList.toggle('at-end',!$('next').disabled);
 for(const id of ['round-repeat','round-continue'])$(id).disabled=$('next').disabled;
}
$('verses').addEventListener('scroll',syncFlow,{passive:true});
// Fade the left edge only while more vertical text waits beyond it, so a column cut by the screen edge reads as "continues".
const edge=()=>{const v=$('verses');v.classList.toggle('more-left',v.classList.contains('vertical')&&v.scrollWidth-v.clientWidth+v.scrollLeft>4)};
$('verses').addEventListener('scroll',edge,{passive:true});new ResizeObserver(edge).observe($('verses'));new MutationObserver(edge).observe($('verses'),{childList:true});
$('pick-all').onclick=()=>{const all=steps.flatMap(([name],i)=>name==='迴向偈'?[]:[i]);picks.set(selected,new Set(picks.get(selected)?.size===all.length?[]:all));renderOverview()};
function render(){
 const settings=state.settings;
 for(const k of ['font','leading','para','group','writing'])$(k).value=settings[k];
 for(const [k,unit] of [['font','px'],['leading',''],['para','em']])$(k+'-value').textContent=settings[k]+unit;
 $('illustration').checked=settings.art;$('art').hidden=!settings.art;
 $('home').hidden=reading;$('reader').hidden=!reading;
 if(!reading)toolsShown=false;
 document.body.classList.toggle('calm',reading&&!toolsShown);
 $('landing').hidden=pane!=='landing';
 $('daily-pane').hidden=pane!=='daily';
 $('history-pane').hidden=pane!=='history';
 const prefs=$('prefs'), drawer=$('controls-home');
 if(reading&&prefs.parentElement===drawer){$('home-tools').open=false;prefs.open=false;$('reader').after(prefs)}
 if(!reading&&prefs.parentElement!==drawer){prefs.open=false;drawer.append(prefs)}

 const resumable=state.draft?.lesson===selected||state.paused?.[selected];
 $('runningTitle').textContent=labels[selected]+(shortReading?' · 選段':'');
 if(!reading&&pane==='daily')renderOverview();
 $('start').hidden=!resumable;
 $('fresh-practice').classList.toggle('primary',!resumable);
 if(!reading&&pane==='history')renderHistory();
 {const n=k=>state.history.filter(h=>h.lesson===k).length;$('count').textContent='三套定課共完成 '+(n('heart')+n('lotus')+n('compassion'))+' 次（心經 '+n('heart')+'、普門品 '+n('lotus')+'、大悲咒 '+n('compassion')+'）；另持延命十句觀音經 '+n('ten')+' 次。';}
 if(!reading)return;
 const i=index(),active=lines[i];
 const [heading,cue]=active.title.split('・');
 $('toc').value=String(active.step);
 const vertical=settings.writing==='vertical', first=vertical?$('next'):$('prev');
 const nav=first.parentElement;if(nav.firstElementChild!==first)nav.insertBefore(first,nav.firstElementChild);
 $('heading').textContent=heading;
 $('rubric').textContent=cue??'';
 $('position').textContent='第 '+(active.step+1)+'／'+steps.length+' 節　·　第 '+(i+1)+' 句';
 renderRail(active.step);
 $('prev').disabled=i===0;$('next').textContent=i===lines.length-1?'確認完成定課':'下一句';
 if(settings.group==='flow'){drawFlow(i);return}
 for(const id of ['round-repeat','round-continue'])$(id).disabled=false;
 $('verses').classList.remove('stream');$('prev').hidden=false;$('flow-count').hidden=true;
 const bounds=pageBounds(i);
 const paged=settings.group==='paragraph';
 $('prev').textContent=paged?'上一頁':'上一句';
 $('prev').disabled=paged?bounds.start===0:i===0;
 const atEnd=lastView(i);document.body.classList.toggle('at-end',atEnd);
 $('next').textContent=atEnd?'確認完成定課':paged?'下一頁':'下一句';
 $('next').disabled=false;
 const round=chant(), inChant=!!round&&heading==='大悲咒', waiting=inChant&&round.choice;
 $('round-status').hidden=!inChant;
 const lastChantPage=inChant&&(paged?bounds.end:i)===chantStart()+(CHANT_GROUPS-1);
 const forwardDirection=vertical?'右':'左';
 $('round-status').textContent=inChant?(waiting?'已誦 '+round.count+' 遍':'第 '+(round.count+1)+' 遍'+(round.target===null?'':'／原訂 '+round.target+' 遍')):'';
 $('round-actions').hidden=!waiting;
 for(const key of ['toc','back','forward'])$(key).disabled=waiting;
 if(waiting){
  $('round-note').textContent=round.credited?'這一遍已記錄。':'這一遍有跳過的句子，未計入遍數。';
  $('round-repeat').hidden=round.count>=ROUND_MAX;
  const proceed=roundAdvanceAction(round)==='round-continue';
  $('round-continue').classList.toggle('primary',proceed);
  $('round-repeat').classList.toggle('primary',!proceed);
  $('next').disabled=true;$('prev').disabled=true;
 }else if(lastChantPage)$('next').textContent='誦完這一遍';
 $('swipe-finish-tip').hidden=false;
 $('swipe-finish-tip').textContent=waiting?'再向'+forwardDirection+'滑：'+$(roundAdvanceAction(round)).textContent
   :atEnd?'誦完後向'+forwardDirection+'滑一下，即可完成。'
   :lastChantPage?'誦完這遍後向'+forwardDirection+'滑，即可記一遍。'
   :'向'+forwardDirection+'滑'+(paged?'到下一頁':'到下一句')+'。';
 const article=$('verses');article.classList.toggle('vertical',vertical);article.classList.toggle('dharani-reader',selected==='compassion');article.classList.toggle('verse-spread',vertical);article.replaceChildren();article.style.setProperty('--expanded',Math.max(36,settings.font+8)+'px');article.style.fontSize=settings.font+'px';article.style.lineHeight=settings.leading;article.style.setProperty('--para',settings.para+'em');
 let previous=null;
 for(const [j,row] of lines.entries()){

  if(settings.group==='line'&&j!==i || settings.group==='paragraph'&&(j<bounds.start||j>bounds.end))continue;
  if(!previous||vertical||row.step!==previous.step||row.paragraph!==previous.paragraph){if(settings.group==='all'&&row.step!==previous?.step){let h=document.createElement('h3');h.textContent=row.title;article.append(h)} const para=document.createElement('p');if(row.title==='大悲咒')para.className='chant-flow dharani-flow';else if(row.title==='延命十句觀音經')para.className='chant-flow';article.append(para)}
  const b=document.createElement('span');
  b.className='recitation-row';layoutRow(b,row,vertical);
  b.tabIndex=0;b.setAttribute('role','button');b.setAttribute('aria-current',String(j===i));b.onclick=()=>move(j);b.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();move(j)}};article.lastChild.append(b);previous=row;
 }
 if(settings.writing==='vertical'){
  const target=article.querySelector('[aria-current=true]').getClientRects()[0];
  if(target){const box=article.getBoundingClientRect();if(settings.group==='all'||target.left<box.left||target.right>box.right)article.scrollLeft+=target.right-box.right+8;}
 }else if(settings.group==='all'){
  const active=article.querySelector('[aria-current=true]');
  if(article.scrollHeight>article.clientHeight+1){
   const rect=active.getBoundingClientRect(),box=article.getBoundingClientRect();
   article.scrollTop+=rect.top-box.top-(article.clientHeight-rect.height)/2;
  }else active.scrollIntoView({block:'center'});
 }
}
function pageBounds(i){
 const row=lines[i],size=row.title==='大悲咒'?12:row.title.endsWith('普門品')?3:8;
 const inPage=l=>l.step===row.step&&Math.floor(l.paragraph/size)===Math.floor(row.paragraph/size);
 let start=i,end=i;
 while(start>0&&inPage(lines[start-1]))start--;
 while(end+1<lines.length&&inPage(lines[end+1]))end++;
 return {start,end};
}
function move(j){if(!lines[j]||chant()?.choice)return;if(shortReading){shortPosition=j;shortMemo={...shortMemo,index:j};rememberShort();render()}else if(commit(advance(state,lines[j].id)))render()}
const numerals='〇一二三四五六七八九';
function chineseDay(n){return n<10?numerals[n]:[(n>=20?numerals[Math.floor(n/10)]:'')+'十',n%10?numerals[n%10]:''].join('');}
const ritualDate=new Intl.DateTimeFormat('zh-TW',{timeZone:'Asia/Taipei',month:'numeric',day:'numeric'});
function renderOverview(){
 const dateParts=Object.fromEntries(ritualDate.formatToParts(new Date()).map(({type,value})=>[type,value]));
 $('practice-date').textContent=chineseDay(Number(dateParts.month))+'月'+chineseDay(Number(dateParts.day))+'日';
 for(const item of document.querySelectorAll('[data-book]'))item.setAttribute('aria-pressed',String(bookChosen&&item.dataset.book===selected));
 $('book-intro').hidden=bookChosen;$('practice-overview').hidden=!bookChosen;if(!bookChosen)return;
 $('round-setup').hidden=selected!=='compassion';
 const core=lines.findIndex(l=>selected==='heart'?l.title==='般若波羅蜜多心經':selected==='lotus'?l.title.endsWith('普門品'):l.title===labels[selected].replace('定課',''));
 const remembered=state.draft?.lesson===selected?state.draft:state.paused?.[selected];
 const chosen=picks.get(selected)??new Set();
 $('pick-all').textContent=chosen.size===steps.filter(([name])=>name!=='迴向偈').length?'取消全選':'全選';
 const resumeShort=shortMemo?.lesson===selected&&Array.isArray(shortMemo.steps)&&shortMemo.steps.length>0;
 $('start-selection').hidden=chosen.size===0&&!resumeShort;
 $('fresh-practice').classList.toggle('primary',$('start-selection').hidden&&!(state.draft?.lesson===selected||state.paused?.[selected]));
 $('start-selection').textContent=chosen.size?'開始選段誦讀':'接續選段誦讀';
 const step=lines.find(l=>l.id===remembered?.anchor)?.step??lines[core]?.step??0;
 const list=document.createDocumentFragment();
 for(const [index,[title]] of steps.entries()){
  const row=document.createElement('li');
  const fixed=title==='迴向偈';
  const count=document.createElement('span'), bar=document.createElement('span'), name=document.createElement(fixed?'span':'button');
  count.className='section-count';count.textContent=sectionSizes[index];
  bar.className='section-rule';bar.setAttribute('aria-hidden','true');
  name.className='section-name';
  name.textContent=title.startsWith('稱名・十稱')?'十稱':title.startsWith('稱名')?'稱名':title.startsWith('觀世音菩薩聖號')?'聖號':title;
  if(selected==='heart'&&index===lines[core]?.step)row.classList.add('heart-core');
  if(index===step){row.classList.add('current');row.style.setProperty('--feature-height',Math.min(8,2.8+Math.sqrt(sectionSizes[index])*.68)+'rem');}
  if(fixed){const note=document.createElement('span');note.className='dedication-label';note.textContent='選段必附';name.append(note);}
  else {row.classList.add('selectable');name.type='button';name.setAttribute('aria-pressed',String(chosen.has(index)));
   if(chosen.has(index)){row.classList.add('selected');const badge=document.createElement('span');badge.className='selected-label';badge.textContent='已選';badge.setAttribute('aria-hidden','true');name.append(badge);}
   name.addEventListener('click',()=>{if(chosen.has(index))chosen.delete(index);else chosen.add(index);picks.set(selected,chosen);const top=$('practice-sections').scrollTop;renderOverview();$('practice-sections').scrollTop=top;document.querySelectorAll('#practice-sections li')[index]?.querySelector('button')?.focus({preventScroll:true});});}
  if(fixed&&chosen.size)row.classList.add('selected');
  row.append(count,bar,name);list.append(row);
 }
 $('practice-sections').replaceChildren(list);
 $('practice-totals').textContent=steps.length+' 節 · '+lines.length+' 句';
 $('single-note').hidden=selected!=='ten';
}
let railKey='';
function renderRail(step){
 const key=selected+':'+step+':'+sectionSizes.join(',');if(key===railKey)return;railKey=key;
 const rail=document.createDocumentFragment();
 for(const [index,count] of sectionSizes.entries()){
  if(!count)continue;
  const segment=document.createElement('span');
  segment.style.setProperty('--rail-weight',String(Math.sqrt(count)));
  segment.className=index===step?'current':index<step?'past':'future';
  rail.append(segment);
 }
 $('section-rail').replaceChildren(rail);
}
function renderHistory(){
 const completed=[...state.history].sort((a,b)=>b.completed.localeCompare(a.completed));
 $('history-overview').textContent=completed.length?'共完成 '+completed.length+' 次定課':'還沒有完成的定課。誦完並確認完成後，紀錄會出現在這裡。';
 const counted=completed.filter(x=>x.mantraReps!==undefined);
 if(counted.length)$('history-overview').textContent+='；已記錄大悲咒持誦 '+counted.reduce((n,x)=>n+x.mantraReps,0)+' 遍。';
 const rows=document.createDocumentFragment();
 for(const entry of completed.slice(0,historyLimit)){
  const item=document.createElement('li'), label=document.createElement('span'), time=document.createElement('time');
  label.textContent=labels[entry.lesson]??entry.lesson;
  if(entry.mantraReps!==undefined)label.textContent+=' 1 次｜持咒 '+entry.mantraReps+' 遍';
  time.dateTime=entry.completed;time.textContent=dateLabel.format(new Date(entry.completed));
  item.append(label,time);rows.append(item);
 }
 $('history-list').replaceChildren(rows);
 $('history-more').hidden=completed.length<=historyLimit;
}
function showPane(target){
 if(completionVisible){$('completion-feedback').textContent='';completionVisible=false;}
 pane=target;render();scrollTo(0,0);
 $(target==='history'?'history-title':target==='daily'?'daily-title':'today-entry').focus({preventScroll:true});
}
$('today-entry').onclick=()=>{bookChosen=false;showPane('daily')};
$('history-entry').onclick=()=>{historyLimit=30;showPane('history')};
$('history-more').onclick=()=>{historyLimit+=30;renderHistory()};
for(const btn of document.querySelectorAll('[data-home]'))btn.onclick=()=>showPane('landing');
$('round-target').onchange=()=>{
 const custom=$('round-target').value==='custom';$('round-custom-wrap').hidden=!custom;
 if(custom)$('round-custom').focus();
};
function targetForNew(){
 const choice=$('round-target').value;
 if(choice==='open')return null;
 if(choice==='custom'){
  const field=$('round-custom');
  if(!field.reportValidity())return undefined;
  return field.valueAsNumber;
 }
 return Number(choice);
}
function begin(forceNew=false){
 if(!bookChosen)return;
 if(shortReading)return;
 if(forceNew||state.draft?.lesson!==selected){
  const paused={...state.paused};const draft=paused[selected];delete paused[selected];
  if(state.draft&&state.draft.lesson!==selected)paused[state.draft.lesson]=state.draft;
  const base={...state,paused,draft:null};
  const target=selected==='compassion'&&(forceNew||!draft)?targetForNew():null;
  if(target===undefined)return;
  if(!commit(!forceNew&&draft?{...base,draft}:newSession(base,{lesson:selected,id:crypto.randomUUID(),anchor:lines[0].id,started:new Date().toISOString(),rounds:selected==='compassion'?roundState(target):undefined})))return;
 }
 const oldRound=chant();
 if(state.settings.group==='flow'&&oldRound?.choice){
  const more=!oldRound.credited||oldRound.target===null||oldRound.count<oldRound.target;
  const to=chantStart()+(more?0:CHANT_GROUPS);
  if(!commit({...state,draft:{...state.draft,anchor:lines[to].id,rounds:repeatChant(oldRound)}}))return;
 }
 if(index()<0){$('status').textContent='這份進度所需的句子版本尚未載入。';return}
 reading=true;completionVisible=false;$('status').textContent='';render();scrollTo(0,0)
}
$('start').onclick=()=>begin();
$('start-selection').onclick=()=>{
 const chosen=picks.get(selected)??new Set();
 if(chosen.size===steps.filter(([title])=>title!=='迴向偈').length&&selected!=='ten'){ $('fresh-practice').click();return }
 const restore=chosen.size===0&&shortMemo?.lesson===selected;
 const wanted=new Set(restore&&Array.isArray(shortMemo.steps)?shortMemo.steps:chosen);
 choose(selected);
 const kept=lines.filter(l=>wanted.has(l.step)&&l.title!=='迴向偈');
 if(!kept.length)return;
 let closing=lines.filter(l=>l.title==='迴向偈');
 if(!closing.length){
  const standard=book('heart').lines.filter(l=>l.title==='迴向偈');
  const i=steps.length;
  steps=[...steps,['迴向偈','14','']];
  closing=standard.map(l=>({...l,step:i}));
 }
 lines=[...kept,...closing];measureSections();syncToc();
 shortPosition=restore&&Number.isInteger(shortMemo.index)?Math.min(Math.max(0,shortMemo.index),lines.length-1):0;
 const target=selected==='compassion'&&wanted.has(2)?targetForNew():null;
 if(target===undefined){choose(selected);return}
 shortMemo={lesson:selected,steps:[...wanted],index:shortPosition,rounds:restore?shortMemo.rounds:selected==='compassion'&&wanted.has(2)?roundState(target):null};rememberShort();
 picks.delete(selected);shortReading=true;reading=true;completionVisible=false;
 $('status').textContent='';render();scrollTo(0,0);
};
const restart=$('restart-dialog');
$('fresh-practice').onclick=()=>{
 if(state.draft?.lesson===selected||state.paused?.[selected]){restart.returnValue='';restart.showModal();}
 else begin(true);
};
restart.addEventListener('close',()=>{if(restart.returnValue==='restart')begin(true);});
$('pause').onclick=()=>{reading=false;if(shortReading){shortReading=false;choose(selected);}setFocus(false);$('film').open=false;render();scrollTo(0,0)};
$('prev').onclick=()=>{if(state.settings.group!=='paragraph')return move(index()-1);move(pageBounds(pageBounds(index()).start-1).start);scrollTo(0,0)};
function roundAdvanceAction(r){
 return r.credited&&(r.target===null||r.count<r.target)&&r.count<ROUND_MAX?'round-repeat':'round-continue';
}
function moveRound(rounds,to){
 if(!lines[to])return;
 if(commit({...state,draft:{...state.draft,anchor:lines[to].id,rounds}})){render();scrollTo(0,0);}
}
$('round-repeat').onclick=()=>{if(state.settings.group==='flow'){flowRepeat=true;$('next').click();return}const r=chant();if(r?.choice&&r.count<ROUND_MAX)moveRound(repeatChant(r),chantStart());};
$('round-continue').onclick=()=>{if(state.settings.group==='flow'){flowRepeat=false;$('next').click();return}const r=chant();if(r?.choice)moveRound(repeatChant(r),chantStart()+CHANT_GROUPS);};
$('next').onclick=()=>{
 if(!reading)return;
 let i=index();
 if(state.settings.group==='flow'){
  syncFlow();if($('next').disabled)return;
  const r=chant()??(shortReading?shortMemo?.rounds:null);
  if(r&&lines[flowEnd].title==='大悲咒'){
   const count=r.count+(flowClaim===CHANT_GROUPS?1:0);
   const again=flowClaim!==CHANT_GROUPS||r.target!==null&&count<r.target||r.target===null&&flowRepeat;
   flowRepeat=false;
   const to=again?chantStart():flowEnd+1, rounds={...roundState(r.target),count};
   if(shortReading){shortPosition=to;shortMemo={...shortMemo,index:to,rounds};rememberShort();render()}
   else moveRound(rounds,to);
   return;
  }
  i=flowEnd;
 }
 const paged=state.settings.group==='paragraph';
 const bounds=paged?pageBounds(i):{start:i,end:i}, next=bounds.end+1;
 const r=chant();
 if(r?.choice)return;
 if(state.settings.group!=='flow'&&r&&lines[i].title==='大悲咒'){
  const start=chantStart();
  const progressed=finishChantPage(r,bounds.start-start,i-start,bounds.end-start);
  moveRound(progressed,progressed.choice?bounds.end:next);
  if(progressed.choice&&chant()?.choice){
   $(roundAdvanceAction(progressed)).focus({preventScroll:true});
  }
  return;
 }
 if(next<lines.length){move(next);if(state.settings.group==='paragraph')scrollTo(0,0);return}
 const wasShort=shortReading;
 if(wasShort){shortReading=false;shortMemo=null;rememberShort();choose(selected);}
 else if(!commit(finish(state,new Date().toISOString())))return;
 reading=false;pane='landing';setFocus(false);$('film').open=false;render();updater.contextChanged();completionVisible=true;
 $('completion-feedback').textContent=(wasShort?'選段誦讀與迴向已完成。未計入完整定課次數。':'定課已完成。')+'今日練習：'+dailyPractice();
 scrollTo(0,0);
};
choose(selected);for(const item of document.querySelectorAll('[data-book]'))item.onclick=()=>{const value=item.dataset.book;if(!Object.hasOwn(labels,value))return;bookChosen=true;choose(value);render()};
$('toc').onchange=()=>move(lines.findIndex(l=>l.step===Number($('toc').value)));
$('settings-entry').onclick=()=>{$('home-tools').open=!$('home-tools').open};
$('home-tools').addEventListener('toggle',()=>{$('settings-entry').setAttribute('aria-expanded',String($('home-tools').open))});
const paragraphs=()=>lines.map((r,i)=>r.id.endsWith('-l0')?i:-1).filter(i=>i>=0);
$('back').onclick=()=>move(paragraphs().filter(i=>i<index()).at(-1));
$('forward').onclick=()=>move(paragraphs().find(i=>i>index()));
for(const [k,unit] of [['font','px'],['leading',''],['para','em']])$(k).addEventListener('input',()=>{$(k+'-value').textContent=$(k).value+unit});
for(const k of ['font','leading','para','group','writing','illustration'])$(k).onchange=()=>{
 let settings={...state.settings,[k==='illustration'?'art':k]:k==='illustration'?$(k).checked:(k==='group'||k==='writing')?$(k).value:Number($(k).value)};
 if(commit({...state,settings}))render()
};
function download(name,type,text){const url=URL.createObjectURL(new Blob([text],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000)}
$('csv').onclick=()=>download('觀音定課紀錄.csv','text/csv;charset=utf-8',exportCSV(state,labels));
$('json').onclick=()=>download('觀音定課備份.json','application/json',JSON.stringify(state,null,2));
$('restore').onchange=async e=>{try{const file=e.target.files[0];if(!file)return;if(file.size>6000000)throw Error('備份太大');const imported=importBackup(await file.text());if([imported.draft,...Object.values(imported.paused??{})].some(d=>d&&(!Object.hasOwn(labels,d.lesson)||!book(d.lesson).lines.some(l=>l.id===d.anchor))))throw Error('備份的經本或句子版本不符');if(commit(merge(state,imported))){render();$('status').textContent='已還原備份並合併紀錄。'}}catch(error){$('status').textContent='匯入失敗。'+error.message}finally{e.target.value=''}};
const recordings={
 heart:{title:'《心經》念誦',id:'5YQBjX8O1Qo',official:'2465'},
 lotus:{title:'〈普門品〉念誦',id:'3UyZFJXQ5Is',official:'2467'},
 compassion:{title:'〈大悲咒〉念誦',id:'NFWMSwfr4to',official:'2466'}
};
$('film').addEventListener('toggle',()=>{
 const slot=$('player');slot.replaceChildren();if(!$('film').open)return;
 const entry=recordings[selected];
 const note=$('film-note');
 if(!entry){note.textContent='尚未找到可核對的單經唱誦；可直接誦讀下方經文。';return;}
 note.textContent='法鼓山網路電視台・'+entry.title+'。錄音的版本與次第可能和本頁不同。';
 const frame=document.createElement('iframe');
 frame.src='https://www.youtube-nocookie.com/embed/'+entry.id+'?playsinline=1';
 frame.title=entry.title;frame.allow='encrypted-media; picture-in-picture';frame.allowFullscreen=true;
 frame.referrerPolicy='strict-origin-when-cross-origin';
 const fallback=document.createElement('a');fallback.href='https://ddmtv.ddm.org.tw/VideoOnDemand.aspx?cid=307&vid='+entry.official;
 fallback.textContent='播放器無法播放？開啟法鼓山原頁';fallback.target='_blank';fallback.rel='noopener noreferrer';
 slot.append(frame,fallback);
});
// Reading starts with only the text on screen; a tap on the page brings the tools back.
const calmSheet=$('reading-sheet'),calmHint=$('calm-hint');
document.addEventListener('click',e=>{
 if(!reading||e.target.closest('button,a,input,select,summary,label,[role=button],iframe,dialog,#aa-box'))return;
 toolsShown=!toolsShown;document.body.classList.toggle('calm',!toolsShown);calmHint.hidden=true;
});
const showCalmHint=()=>{let n=0;try{n=+localStorage.getItem('guanyin-calm-hint')||0}catch{}
 if(n>=3)return;calmHint.hidden=false;setTimeout(()=>{calmHint.hidden=true},3500);try{localStorage.setItem('guanyin-calm-hint',String(n+1))}catch{}};
new MutationObserver(()=>{if(!$('reader').hidden&&document.body.classList.contains('calm'))showCalmHint()}).observe($('reader'),{attributes:true,attributeFilter:['hidden']});
function setFocus(enabled){
 document.body.classList.toggle('focused',enabled);
 $('focusMode').setAttribute('aria-pressed',String(enabled));
 $('focusMode').textContent=enabled?'退出專注':'放大專注';
}
$('focusMode').onclick=()=>setFocus(!document.body.classList.contains('focused'));
const guide=$('intro');$('guide').onclick=()=>guide.showModal();$('dismiss').onclick=()=>guide.close();
guide.addEventListener('close',()=>{try{localStorage.setItem('guanyin-guide-v1','seen')}catch{}});
let gesture=null;
const verses=$('verses'), sheet=$('reading-sheet');
const findTouch=(touches,id)=>Array.from(touches).find(t=>t.identifier===id);
const xRoom=dx=>{
 if(verses.scrollWidth<=verses.clientWidth+2)return false;
 const rightToLeft=state.settings.writing==='vertical';
 const min=rightToLeft?verses.clientWidth-verses.scrollWidth:0;
 const max=rightToLeft?0:verses.scrollWidth-verses.clientWidth;
 return dx>0?verses.scrollLeft>min+2:verses.scrollLeft<max-2;
};
sheet.addEventListener('touchstart',e=>{
 const touch=e.touches[0];
 gesture=reading&&state.settings.group!=='flow'&&e.touches.length===1&&!e.target.closest('button,input,select,a')
  ?{id:touch.identifier,x:touch.clientX,y:touch.clientY,left:verses.scrollLeft,mode:null}:null;
},{passive:true});
sheet.addEventListener('touchmove',e=>{
 const g=gesture;if(!g||e.touches.length!==1){gesture=null;return}
 const touch=findTouch(e.touches,g.id);if(!touch)return;
 const dx=touch.clientX-g.x,dy=touch.clientY-g.y;
 if(!g.mode&&Math.hypot(dx,dy)>=11){
  if(Math.abs(dx)<1.25*Math.abs(dy))g.mode='vertical';
  else g.mode=!chant()?.choice&&xRoom(dx)?'pan':'turn';
 }
 if(g.mode==='pan'||g.mode==='turn'){
  if(e.cancelable)e.preventDefault();
  if(g.mode==='pan')verses.scrollLeft=g.left-dx;
 }
},{passive:false});
sheet.addEventListener('touchcancel',()=>gesture=null);
sheet.addEventListener('touchend',e=>{
 const g=gesture;gesture=null;
 if(!reading||!g||e.touches.length!==0)return;
 const touch=findTouch(e.changedTouches,g.id);if(!touch)return;
 const dx=touch.clientX-g.x,dy=touch.clientY-g.y;
 if(g.mode==='vertical'||g.mode==='pan'||Math.abs(dx)<45||Math.abs(dx)<1.35*Math.abs(dy))return;
 const forward=state.settings.writing==='vertical'?dx>0:dx<0, r=chant();
 if(r?.choice){
  if(!forward||Math.abs(dx)<65)return;
  if(e.cancelable)e.preventDefault();
  $(roundAdvanceAction(r)).click();
  return;
 }
 if(!g.mode&&xRoom(dx)){verses.scrollLeft=g.left-dx;return}
 if(forward&&lastView(index())&&Math.abs(dx)<65)return;
 const button=$(forward?'next':'prev');
 if(!button.disabled){if(e.cancelable)e.preventDefault();button.click();}
},{passive:false});
const updater=mountUpdater({
 serviceWorker:navigator.serviceWorker,doc:document,win:window,isReading:()=>reading,
 view({release,message,ready,applying,supported,defer}){
  $('app-version').textContent=release;
  $('update-note').textContent=message;
  $('update-check').disabled=applying||!supported;
  $('update-now').hidden=!ready;$('update-now').disabled=applying||defer;
  $('update-banner').hidden=!ready||defer;
  $('update-banner-action').disabled=applying;
 }
});
$('update-check').onclick=()=>updater.check(true);
$('update-now').onclick=()=>updater.apply();
$('update-banner-action').onclick=()=>updater.apply();
$('pause').addEventListener('click',()=>updater.contextChanged());
render();updater.start();
mountShifu();
