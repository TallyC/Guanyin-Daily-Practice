import {dharani} from './texts.mjs';
export const CHANT_GROUPS=dharani.length;
// Persist confirmed rounds independently of the count of completed services.
const whole=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
export const ROUND_MAX=9999;
export function roundState(target=1){return {target,count:0,seen:0,choice:false,credited:false}}
export function validateRound(r){
 if(!r||!(r.target===null||whole(r.target,1,999))||!whole(r.count,0,ROUND_MAX)||
    !whole(r.seen,0,CHANT_GROUPS)||typeof r.choice!=='boolean'||typeof r.credited!=='boolean'||
    (r.credited&&(!r.choice||r.seen!==CHANT_GROUPS||!r.count))||(!r.choice&&r.seen===CHANT_GROUPS))throw Error('持咒遍數或進度格式不正確');
 return {target:r.target,count:r.count,seen:r.seen,choice:r.choice,credited:r.credited};
}
export function finishChantPage(r,start,current,end){
 if(r.choice)return r;
 const seen=start<=r.seen&&current<=r.seen&&end>=r.seen?end+1:r.seen;
 if(end!==(CHANT_GROUPS-1))return {...r,seen};
 const credited=seen===CHANT_GROUPS;
 return {...r,seen,choice:true,credited,count:r.count+(credited?1:0)};
}
export function repeatChant(r){return {...r,seen:0,choice:false,credited:false}}
