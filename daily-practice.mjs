// Original prompts for everyday practice; not scripture quotations.
const practices=[
 '先聽完對方的一句話，再回應。',
 '等紅燈或排隊時，感覺雙腳踩在地上，慢慢吐一口氣。',
 '今天向一個人道謝，說清楚是哪一件小事幫到了你。',
 '有人看起來心事重重時，先問「你想說說嗎？」不急著給建議。',
 '喝第一口水時，先不看手機，留意水的溫度。',
 '想替別人做決定時，先問他希望怎麼做。',
 '要傳出帶著火氣的訊息時，先放下手機，吐一口氣，再讀一遍。',
 '留意身邊一件沒人想做的小事，順手做完，不必特別說。',
 '累的時候，先放鬆肩膀，給自己一分鐘什麼都不用做。',
 '今天遇到意見不同的人，先試著說出一點你聽懂的地方。',
 '對常見面的人打聲招呼，抬起眼睛看看他。',
 '遇到自己做不到的請託，溫和說明界線，不勉強答應。',
 '吃第一口飯前，想一想這頓飯經過了哪些人的手。',
 '有人做錯一件小事時，只說那件事，不急著替那個人下結論。',
 '做錯事時，先承認一件能補救的事，今天就做一小步。',
 '看到有人提著重物，先問一句「需要幫忙嗎？」',
 '今天選一件正做著的小事，把手機放下，專心把它做完。',
 '聽見有人分享好消息時，停一下，好好替他高興。',
 '快要打斷別人時，停一停，讓他把話說完。',
 '睡前回想今天誰讓你少費了一點力，心裡向他道聲謝。',
 '今天有一件事沒照計畫走時，先問「現在還能做哪一小步？」'
];
const taipei=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'numeric',day:'numeric'});
const origin=Date.UTC(2026,11,3)/864e5;
export function dailyPractice(now=new Date()){
 const parts=Object.fromEntries(taipei.formatToParts(now).map(({type,value})=>[type,value]));
 const day=Date.UTC(+parts.year,+parts.month-1,+parts.day)/864e5;
 const n=practices.length;
 return practices[((day-origin)%n+n)%n];
}
