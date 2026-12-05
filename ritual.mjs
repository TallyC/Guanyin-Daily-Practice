export const steps = [
 ['楊枝淨水讚','4','楊枝淨水　遍灑三千｜性空八德利人天　福壽廣增延｜滅罪消愆　火燄化紅蓮'],
 ['稱名・各三稱','4',[...Array(3).fill('南無清涼地菩薩摩訶薩'),...Array(3).fill('南無般若會上佛菩薩')].join('｜')],
 ['般若波羅蜜多心經','5–7','觀自在菩薩。行深般若波羅蜜多時。照見五蘊皆空。度一切苦厄。｜舍利子。色不異空。空不異色。色即是空。空即是色。受想行識。亦復如是。｜舍利子。是諸法空相。不生不滅。不垢不淨。不增不減。｜是故空中無色。無受想行識。無眼耳鼻舌身意。無色聲香味觸法。無眼界。乃至無意識界。｜無無明。亦無無明盡。乃至無老死。亦無老死盡。無苦集滅道。無智亦無得。｜以無所得故。菩提薩埵。依般若波羅蜜多故。心無罣礙。無罣礙故。無有恐怖。遠離顛倒夢想。究竟涅槃。｜三世諸佛。依般若波羅蜜多故。得阿耨多羅三藐三菩提。｜故知般若波羅蜜多。是大神咒。是大明咒。是無上咒。是無等等咒。能除一切苦。真實不虛。｜故說般若波羅蜜多咒。即說咒曰。揭諦。揭諦。波羅揭諦。波羅僧揭諦。菩提薩婆訶。'],
 ['三唱','7',Array(3).fill('摩訶般若波羅蜜多').join('｜')],
 ['觀音偈','8','觀音菩薩妙難酬　清淨莊嚴累劫修｜三十二應徧塵剎　百千萬劫化閻浮｜瓶中甘露常時灑　手內楊枝不計秋｜千處祈求千處現　苦海常作度人舟｜南無普陀山琉璃世界　大慈大悲觀世音菩薩'],
 ['觀世音菩薩聖號・七字轉四字','9','南無觀世音菩薩｜觀音菩薩'],
 ['發願','9–12',['經云。若有比丘。比丘尼。優婆塞。優婆夷。童男。童女。欲誦持者。於諸眾生。起慈悲心。先當從我發如是願。',...'速知一切法 早得智慧眼 速度一切眾 早得善方便 速乘般若船 早得越苦海 速得戒定道 早登涅槃山 速會無為舍 早同法性身'.split(' ').map(v=>'南無大悲觀世音　願我'+v),'我若向刀山　刀山自摧折','我若向火湯　火湯自枯竭','我若向地獄　地獄自消滅','我若向餓鬼　餓鬼自飽滿','我若向修羅　惡心自調伏','我若向畜生　自得大智慧'].join('｜')],
 ['稱名・十稱','12',Array(10).fill('南無觀世音菩薩').join('｜')],
 ['三皈依','13','自皈依佛　當願眾生　體解大道　發無上心｜自皈依法　當願眾生　深入經藏　智慧如海｜自皈依僧　當願眾生　統理大眾　一切無礙'],
 ['迴向偈','14','願消三障諸煩惱　願得智慧真明了｜普願罪障悉消除　世世常行菩薩道']
];
// Published anchors remain stable when a previously joined sentence is separated.
function anchor(step, paragraph, line) {
 const inserted = step === 2 && paragraph === 8 ? 3 : step === 6 && paragraph === 0 ? 9 : -1;
 const prefix = 's' + step + '-p' + paragraph + '-l';
 if (line === inserted) return prefix + (line - 1) + '-b';
 return prefix + (inserted >= 0 && line > inserted ? line - 1 : line);
}
export const lines = steps.flatMap(([title, page, body], step) =>
 body.split('｜').flatMap((p, paragraph) =>
  (p.match(/[^。]+。?/gu) || []).map((text, line) =>
   ({title, page, step, paragraph, text, id: anchor(step, paragraph, line)}))));

import {lotus,dharani} from './texts.mjs';
const atPage=(i,page)=>[steps[i][0],page,steps[i][2]];
const opening=page=>[atPage(0,page),[steps[1][0],page,steps[1][2].replaceAll('南無般若會上佛菩薩','南無大悲觀世音菩薩')]];
const ending=(pages)=>pages.map((p,i)=>atPage(i+4,p));
const ceremony={
 heart:steps,
 lotus:[...opening('16'),['開經偈','17','無上甚深微妙法　百千萬劫難遭遇｜我今見聞得受持　願解如來真實義'],['妙法蓮華經觀世音菩薩普門品','18–39',lotus.join('｜')],...ending(['40','41','41–44','44','45','46'])],
 compassion:[...opening('48'),['大悲咒','49–54',dharani.join('｜')],...ending(['55','56','56–59','59','60','61'])],
 ten:[['延命十句觀音經','78–80','觀世音｜南無佛｜與佛有因｜與佛有緣｜佛法相緣｜常樂我淨｜朝念觀世音｜暮念觀世音｜念念從心起｜念念不離心']]
};
export const labels={heart:'心經定課',lotus:'普門品定課',compassion:'大悲咒定課',ten:'延命十句觀音經'};
export function book(key){
 const sections=ceremony[key];
 if(key==='heart')return {steps:sections,lines};
 return {steps:sections,lines:sections.flatMap(([title,page,body],step)=>body.split('｜').flatMap((p,paragraph)=>
 (p.match(/[^。！？]+[。！？]*[」』]*|[。！？]+/gu)||[]).map((text,line)=>({title,page,step,paragraph,text,id:(key==='compassion'&&title==='大悲咒'?'ddm-':'')+'s'+step+'-p'+paragraph+'-l'+line}))))};
}
