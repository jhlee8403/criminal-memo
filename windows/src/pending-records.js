import {historySubjectScopes} from './history-subjects.js';
import {ownersIn,location,rowsOf,bodyHeading,historyHeading,anyHeading} from './recidivism.js';
const compact=s=>String(s).normalize('NFC').replace(/\s/g,'');
// A present, affirmative proceeding is required; stage keywords alone are not evidence.
const pending=/(항소심|상고심)(?:에서는|에서|에는|에|은|는|이|의|가|재판|사건|심리|절차|현재까지|현재|아직|그대로|법원에서|진행절차상|계속하여|[가-힣]{2,20}(?:법원|지원)(?:에서|에))*계속(?:중(?:에)?(?:이다|있다|있으며|있고|임)|중(?:이며|이고)|되고있(?:다|으며|고)|중인상태(?:이다|에있다))/g;
const uncertain=/아니|않|없|취하|기각|각하|확정|종결|종료|예정|주장|전언|소문|추측|불명|미확인|여부|가정|당시|과거|이전에/;
export function pendingHistoryBlocks(document,defs){
  const rows=rowsOf(document),start=rows.findIndex(r=>bodyHeading(r.text));
  if(start<0)return [];
  const blocks=[];let current=null,active=false,owner=defs.length===1?0:null;
  const finish=()=>{if(current?.rows.length)blocks.push(current);current=null;};
  for(const row of rows.slice(start+1)){
    const c=compact(row.text),split=row.text.match(/^\s*[\[［【]\s*범\s*죄\s*전\s*력\s*[\]］】]\s*(.*)$/);
    if(split||historyHeading(row.text)){finish();active=true;current={owner,rows:[]};if(split?.[1])current.rows.push({...row,text:split[1]});continue;}
    if(anyHeading(row.text)||/^(?:(?:[ⅠⅡⅢⅣⅤIVX0-9]+|[가-힣])[.．)])?(?:범죄사실|공소사실)[:：]?$/.test(c)){finish();active=false;const refs=ownersIn(row.text,defs);owner=refs.length===1?refs[0]:defs.length===1?0:null;continue;}
    // A short complete sentence is evidence, not a defendant section heading.
    if(/^(?:[가-힣IVXⅠⅡⅢ\d]+[.)．])?피고인(?:제?\d+|[가-힣]{2,10})[:：]?$/.test(c)){
      finish();const refs=ownersIn(row.text,defs);owner=refs.length===1?refs[0]:null;if(active)current={owner,rows:[]};continue;
    }
    if(current)current.rows.push(row);
  }
  finish();return blocks;
}
export function pendingProceedings(block,defs){
  const results=historySubjectScopes(block,defs).map(b=>scopedPendingProceedings(b,defs));
  return {found:results.flatMap(r=>r.found),warnings:results.flatMap(r=>r.warnings)};
}
function scopedPendingProceedings(block,defs){
  let text='',map=[];
  for(const row of block.rows)for(const ch of row.text)if(!/\s/.test(ch)){text+=ch;map.push(row);}
  const found=[],warnings=[],latest=new Map();
  // Korean sentence endings avoid splitting the dots in dates; page rows stay joined.
  const boundaries=[0,...[...text.matchAll(/(?:다|됨|임|음|함)[.。!?]|[;；]/g)].map(m=>m.index+m[0].length),text.length];
  for(let k=1;k<boundaries.length;k++){
    const start=boundaries[k-1],end=boundaries[k],sentence=text.slice(start,end);
    const matches=[...sentence.matchAll(pending)];
    if(!matches.length)continue;
    for(const m of matches){
      const before=sentence.slice(0,m.index),after=sentence.slice(m.index+m[0].length);
      // Completed older judgments may precede a new appeal, but a resolution or
      // denial of this pending assertion must never be promoted to a current fact.
      const local=before.slice(Math.max(0,...['선고받고','항소하여','상고하여'].map(word=>{const i=before.lastIndexOf(word);return i<0?0:i+word.length;})));
      const next=text.slice(end,boundaries[k+1]??end),nextRefs=ownersIn(next,defs);
      const resolvedNext=/확정|취하|기각|각하|종결/.test(next)&&!(/선고받|새로운|별건/.test(next))&&(!nextRefs.length||nextRefs.every(i=>ownersIn(before,defs).includes(i)||block.owner===i));
      if(resolvedNext||uncertain.test(local)||uncertain.test(after)||/^(?:고|는|면|던|였다|었다|다가|라는|라고)/.test(after))continue;
      const refs=ownersIn(before,defs);
      const bad=/피고인들/.test(before)||[...before.matchAll(/피고인([가-힣]{2,5})(?:은|는)/g)].some(x=>!defs.some(p=>compact(p.name)===x[1]))||[...before.matchAll(/피고인(?:제)?(\d+)/g)].some(x=>+x[1]<1||+x[1]>defs.length);
      const owner=block.subjectScoped?block.owner:bad?null:refs.length===1?refs[0]:refs.length>1?null:block.owner;
      const rows=map.slice(start+m.index,start+m.index+m[0].length).filter((r,i,a)=>i===0||a[i-1]!==r);
      if(owner===null){warnings.push({owner,reason:'후단경합가능성 범죄전력의 피고인 귀속을 확인하지 못했습니다.',evidence:location(rows)});continue;}
      // One pending flag per judgment, even when the stage assertion is repeated.
      const verdict=sentence.match(/^(.*?선고받(?:고|아|았으며|았고))/);
      const prefixKey=(verdict?verdict[1]:sentence.slice(0,matches[0].index)).replace(/^피고인(?:제?\d+|[가-힣]+?)(?:은|는)/,'').replace(/^(?:현재|아직|그후|또한|그리고|한편)+/,'');
      const judgmentKey=verdict?prefixKey:latest.get(owner)??prefixKey;latest.set(owner,judgmentKey);
      found.push({owner,type:'pendingConcurrent',judgmentKey,index:(block.sourceOffset||0)+start+m.index,evidence:location(rows)});
    }
  }
  return {found,warnings};
}
