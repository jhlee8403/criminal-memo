// Case-level reminders from already extracted titles, not a legal-order assessment.
export const CHECK_NOTE_ORDER=Object.freeze(['신상정보','공개고지','취업제한','수강이수','몰수추징']);
// Measured first-page cell: x=390.510..478.063, y=484.270..532.577 pt.
export const CHECK_NOTE_RECT=Object.freeze([394.510,488.270,79.553,40.307]);
export function chargeCheckNotes(draft) {
  const titles=[...(draft.defendants||[]).flatMap(p=>p.charges||[]),...(draft.unassignedCharges||[])].map(s=>String(s).normalize('NFC').replace(/\s/g,''));
  const has=word=>titles.some(title=>title.includes(word));
  const selected=new Set();
  if(['강제추행','아동에대한음행강요','통신매체이용음란'].some(has))for(const word of CHECK_NOTE_ORDER.slice(0,3))selected.add(word);
  if(has('공연음란'))selected.add('취업제한');
  if(has('강제추행'))selected.add('수강이수');
  if(has('향정'))selected.add('몰수추징');
  return CHECK_NOTE_ORDER.filter(word=>selected.has(word));
}
// Greedy whole-word wrapping at the largest fitting font size; never split a token.
export function fitChargeCheckNotes(words,measure,rect=CHECK_NOTE_RECT) {
  if(!words.length)return {fontSize:0,lineHeight:0,lines:[]};
  const [x,y,width,height]=rect;
  for(let size=11;size>=8;size-=.5){
    const lines=[];let line='';let fits=true;
    for(const word of words){
      if(measure(word,size)>width){fits=false;break;}
      const next=line?line+' '+word:word;
      if(line&&measure(next,size)>width){lines.push(line);line=word;}else line=next;
    }
    if(line)lines.push(line);
    const lineHeight=size*1.2;
    if(fits&&lines.length*lineHeight<=height)return {fontSize:size,lineHeight,lines:lines.map((text,i)=>({text,x,baseline:y+size+i*lineHeight}))};
  }
  throw Error('죄명별 확인 문구가 지정된 왼쪽 칸에 들어가지 않습니다.');
}
