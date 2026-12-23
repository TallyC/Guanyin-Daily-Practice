import {ROUND_MAX,validateRound,roundState} from './chant-rounds.mjs';
// Progress is an independent ledger, not derived from the displayed verse or layout.
export const STORAGE='guanyin-practice-v1';
export const fresh=()=>({version:1,settings:{font:25,leading:1.85,para:0.7,group:'flow',art:true,writing:'vertical'},draft:null,history:[]});
const okID=x=>typeof x==='string'&&/^[a-z0-9][a-z0-9-]{0,79}$/.test(x);
const date=x=>typeof x==='string'&&x.length===24&&/^[0-9T:.Z-]+$/.test(x)&&Number.isFinite(Date.parse(x));
export function validate(x){
 if(!x||x.version!==1||!x.settings||!Array.isArray(x.history)||x.history.length>15000)throw Error('無法辨識備份格式');
 const s=x.settings;
 if(!Number.isFinite(s.font)||s.font<16||s.font>44||!Number.isFinite(s.leading)||s.leading<1.45||s.leading>2.5||!['flow','line','paragraph','all'].includes(s.group)||typeof s.art!=='boolean')throw Error('閱讀設定不正確');
 const writing=s.writing===undefined?'vertical':s.writing;
 if(!['horizontal','vertical'].includes(writing))throw Error('書寫方向不正確');
 const para=s.para===undefined?0.7:s.para;
 if(!Number.isFinite(para)||para<0||para>2.5)throw Error('段落間距不正確');
 const settings={font:s.font,leading:s.leading,para,group:s.group,art:s.art,writing};
 let draft=null;
 if(x.draft!==null){const d=x.draft;if(!d||!okID(d.lesson)||!okID(d.id)||!okID(d.anchor)||!date(d.started))throw Error('尚未完成的進度格式不正確');
  draft={lesson:d.lesson,id:d.id,anchor:d.anchor,started:d.started};
  const oldMantra=d.lesson==='compassion'&&/^s2-p\d+-l\d+$/.test(d.anchor);
  if(d.rounds!==undefined){
   if(d.lesson!=='compassion')throw Error('持咒經本不正確');
   const r=d.rounds;
   if(oldMantra){
    if(!Number.isInteger(r.count)||r.count<0||r.count>ROUND_MAX)throw Error('持咒遍數不正確');
    const done=r.credited===true&&r.target!==null&&r.count>=r.target;
    draft.anchor=done?'s3-p0-l0':'ddm-s2-p0-l0';
    draft.rounds=validateRound({...roundState(r.target),count:r.count});
   }else draft.rounds=validateRound(r);
  }else if(oldMantra)draft.anchor='ddm-s2-p0-l0';
 }
 const used=new Set();
 const history=x.history.map(h=>{
  if(!h||!okID(h.id)||!okID(h.lesson)||!date(h.started)||!date(h.completed)||Date.parse(h.started)>Date.parse(h.completed)||used.has(h.id))throw Error('完成紀錄格式不正確或有重複');
  if(h.mantraReps!==undefined&&(h.lesson!=='compassion'||!Number.isInteger(h.mantraReps)||h.mantraReps<0||h.mantraReps>ROUND_MAX))throw Error('持咒紀錄格式不正確');
  used.add(h.id);return {id:h.id,lesson:h.lesson,started:h.started,completed:h.completed,...(h.mantraReps!==undefined?{mantraReps:h.mantraReps}:{})};
 });
 if(draft&&used.has(draft.id))throw Error('進行中紀錄與已完成紀錄重複');
 const result={version:1,settings,draft,history};
 if(x.paused!==undefined){
  if(!x.paused||typeof x.paused!=='object'||Array.isArray(x.paused)||Object.keys(x.paused).length>8)throw Error('各經本進度格式不正確');
  const paused={};
  for(const [lesson,entry] of Object.entries(x.paused)){
   if(!['heart','lotus','compassion','ten'].includes(lesson)||entry?.lesson!==lesson||draft?.lesson===lesson||draft?.id===entry.id||used.has(entry.id))throw Error('經本進度重複');
   paused[lesson]=validate({version:1,settings,draft:entry,history:[]}).draft;
   used.add(entry.id);
  }
  if(Object.keys(paused).length)result.paused=paused;
 }
 return result;
}
export function newSession(s,{lesson,id,anchor,started,rounds}){return validate({...s,draft:{lesson,id,anchor,started,rounds}})}
export function advance(s,anchor){if(!s.draft)return s;return validate({...s,draft:{...s.draft,anchor}})}
export function finish(s,completed){
 if(!s.draft||s.history.some(h=>h.id===s.draft.id))return s;
 const {id,lesson,started,rounds}=s.draft;return validate({...s,draft:null,history:[...s.history,{id,lesson,started,completed,...(rounds?{mantraReps:rounds.count}:{})}]});
}
export function daily(s,now=new Date()){
 const fmt=new Intl.DateTimeFormat('sv-SE',{year:'numeric',month:'2-digit',day:'2-digit'}),today=fmt.format(now);
 return s.history.filter(h=>fmt.format(new Date(h.completed))===today);
}
export function load(storage){try{const v=storage.getItem(STORAGE);return v?{data:validate(JSON.parse(v)),error:false}:{data:fresh(),error:false};}catch{return {data:fresh(),error:true}}}
export function save(storage,s){try{storage.setItem(STORAGE,JSON.stringify(s));return true}catch{return false;}}
export function importBackup(text){if(typeof text!=='string'||text.length>6_000_000)throw Error('備份太大');return validate(JSON.parse(text))}
export function merge(current,imported){
 const next=validate(imported);const history=new Map(next.history.map(x=>[x.id,x]));
 for(const h of current.history)history.set(h.id,h);
 const draft=current.draft??next.draft;
 const paused={};
 for(const d of [...Object.values(next.paused??{}),next.draft,...Object.values(current.paused??{})]){
  if(d&&d.lesson!==draft?.lesson&&!history.has(d.id))paused[d.lesson]=d;
 }
 return validate({version:1,settings:next.settings,paused,draft:draft&&!history.has(draft.id)?draft:null,history:[...history.values()].sort((a,b)=>a.completed.localeCompare(b.completed))});
}
export function exportCSV(state,labels){
 const cell=s=>{let v=String(s);if(/^[=+\-@\r\n\t]/.test(v))v="'"+v;return '"'+v.replaceAll('"','""')+'"'};
 return '\ufeff'+[['定課','開始時間','完成時間','大悲咒持誦遍數'],...state.history.map(h=>[labels[h.lesson]??h.lesson,h.started,h.completed,h.mantraReps??''])].map(row=>row.map(cell).join(',')).join('\r\n');
}
