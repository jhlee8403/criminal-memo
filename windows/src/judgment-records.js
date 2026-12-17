import {historySubjectScopes} from './history-subjects.js';
import {recordContext,ownersIn,location,datePattern,validDate,recidivismGlyphs} from './recidivism.js';
import {pendingProceedings,pendingHistoryBlocks} from './pending-records.js';
import {formatMemoDate} from './date-display.js';
import {individualLawAssessments} from './individual-laws.js';
const compact=s=>String(s).normalize('NFC').replace(/\s/g,'');
export function assessArticle39(value){
  const s=compact(value);let law=null,any=false,yes=false;
  for(const m of s.matchAll(/([가-힣]*(?:법률|법))|제(\d+)조(의\d+)?/g)){
    if(m[1])law=m[1];else {if(law)any=true;if(law==='형법'&&m[2]==='39'&&!m[3]&&/^제1항(?!\d)/.test(s.slice(m.index+m[0].length)))yes=true;}
  }
  if(/[?□�]|판독|불명|미상|생략|적용(?:하지|되지)|제외|삭제|\.{2,}|…|등$/.test(s))return 'unknown';
  return yes?'yes':any?'no':'unknown';
}
const finality=/확정(?:되었으며|되었으므로|되었는데|되었다|되었고|되었음|되어|된후|됨)/g;
const probation=/(?:현재)?집행유예(?:기간)?중(?:이다|에있다|에있으며|에있고|이며|이고)/g;
const doubtful=/(?:않|아니|없|예정|추정|불명|못|주장|전언|소문|추측|불확실|미확인|가정|여부)/;
function normalized(block){let text='',map=[];for(const row of block.rows)for(const ch of row.text)if(!/\s/.test(ch)){text+=ch;map.push(row);}return {text,map};}
function subject(prefix,block,defs){
  if(block.subjectScoped)return block.owner;
  const refs=ownersIn(prefix,defs);
  const bad=/피고인들/.test(prefix)||[...prefix.matchAll(/피고인([가-힣]{2,5})(?:은|는)/g)].some(m=>!defs.some(p=>compact(p.name)===m[1]))||[...prefix.matchAll(/피고인(?:제)?(\d+)/g)].some(m=>Number(m[1])<1||Number(m[1])>defs.length);
  return bad?null:refs.length===1?refs[0]:refs.length>1?null:block.owner;
}
// Only dates directly connected to an affirmative, completed judgment-finality predicate.
export function judgmentFinalities(block,defs){
  const results=historySubjectScopes(block,defs).map(b=>scopedJudgmentFinalities(b,defs));
  return {found:results.flatMap(r=>r.found),warnings:results.flatMap(r=>r.warnings)};
}
function scopedJudgmentFinalities(block,defs){
  const {text:s,map}=normalized(block),dates=[...s.matchAll(datePattern())],found=[],warnings=[];
  for(const m of s.matchAll(finality)){
    let start=0;for(const b of s.slice(0,m.index).matchAll(/다[.。]/g))start=b.index+2;
    const end=m.index+m[0].length,prefix=s.slice(start,m.index),owner=subject(prefix,block,defs);
    const date=dates.filter(d=>d.index>=start&&d.index+d[0].length<=m.index).at(-1);
    const bridge=date?s.slice(date.index+date[0].length,m.index):'';
    const tail=s.slice(end).split(/다[.。]/)[0];
    const affirmative=!/^(?:고|는|면|던|있지않|있다고)/.test(tail);
    const linked=date&&/^(?:(?:위|그|같은)?판결(?:이|은)?|에|자로)*$/.test(bridge)&&/(?:판결|선고)/.test(prefix);
    const previous=dates.filter(d=>d.index>=start&&d.index<date?.index).at(-1);
    const alternatives=previous&&/또는|내지|부터|사이/.test(s.slice(previous.index,date.index));
    if(owner===null||!linked||!affirmative||alternatives||!validDate(+date?.[1],+date?.[2],+date?.[3])){
      const following=s.slice(end).split(/다[.。]/)[0];
      const probationRelevant=[...following.matchAll(probation)].some(p=>!/선고|확정|가석방|종료|(?:19|20)\d{2}[.년/-]/.test(following.slice(0,p.index))&&!doubtful.test(following.slice(p.index+p[0].length,p.index+p[0].length+20).split(/[.。]/)[0]));
      warnings.push({owner,probationRelevant,reason:owner===null?'판결확정 전력의 피고인 귀속을 확인하지 못했습니다.':'판결 확정 표현과 직접 연결된 유효한 확정일을 확인하지 못했습니다.',evidence:location(block.rows)});continue;
    }
    // Distinct sentencing dates/courts/offenses keep different judgments separate,
    // while a repeated transcription of the same judgment is deduplicated.
    const priorEnd=[...s.slice(start,date.index).matchAll(finality)].at(-1);
    const judgmentStart=priorEnd?start+priorEnd.index+priorEnd[0].length:start;
    const identity=s.slice(judgmentStart,date.index).replace(/^피고인[^\d]*?(?=\d{4})/,'').replace(/^[,;]+/,'');
    const scopeEnd=(()=>{const rest=s.slice(end);const sentence=rest.search(/다[.。]/);return sentence<0?s.length:end+sentence+2;})();
    const nextVerdict=[...s.slice(end,scopeEnd).matchAll(finality)][0];
    let after=s.slice(end,nextVerdict?end+nextVerdict.index:scopeEnd);
    if(after.startsWith('.')){const continuation=after.slice(1);if(!/^(?:현재)?집행유예/.test(continuation))after='';}
    const active=subject(prefix+after,block,defs)===owner&&[...after.matchAll(probation)].some(p=>!/선고|확정|가석방|종료|(?:19|20)\d{2}[.년/-]/.test(after.slice(0,p.index))&&!doubtful.test(after.slice(p.index+p[0].length,p.index+p[0].length+20).split(/[.。]/)[0])&&!/^(?:고|는|면|던)/.test(after.slice(p.index+p[0].length)));
    const evidenceRows=map.slice(date.index,end).filter((r,i,a)=>i===0||a[i-1]!==r);
    const activeRows=map.slice(date.index,scopeEnd).filter((r,i,a)=>i===0||a[i-1]!==r);
    found.push({owner,date:[date[1],date[2].padStart(2,'0'),date[3].padStart(2,'0')].join('-'),judgmentKey:identity,active,index:(block.sourceOffset||0)+date.index,evidence:location(evidenceRows),probationEvidence:active?location(activeRows):undefined});
  }
  // A stated active probation without a connected finality date is a warning, not a guessed date.
  if([...s.matchAll(probation)].length&&!found.some(f=>f.active))warnings.push({owner:subject(s,block,defs),probationRelevant:true,reason:'집행유예 기간 중 문구는 있으나 해당 판결의 확정일을 확인하지 못했습니다.',evidence:location(block.rows)});
  return {found,warnings};
}
export function assessJudgmentRecords(document,defs){
  const {header,blocks}=recordContext(document,defs,null);
  const laws=individualLawAssessments(header,defs,assessArticle39);
  const extracted=blocks.map((b,blockIndex)=>{const e=judgmentFinalities(b,defs);return {...e,warnings:e.warnings.map(w=>({...w,source:'finality'})),found:e.found.map(r=>({...r,blockIndex}))};});
  const pending=pendingHistoryBlocks(document,defs).map((b,blockIndex)=>{const e=pendingProceedings(b,defs);return {...e,found:e.found.map(r=>({...r,blockIndex}))};});
  const raw=extracted.flatMap(e=>e.found),issues=[...extracted,...pending].flatMap(e=>e.warnings);
  return defs.map((p,i)=>{
    const records=[],seen=new Set(),warnings=issues.filter(w=>(w.owner===null||w.owner===i)&&(w.source!=='finality'||laws[i].state==='yes'||w.probationRelevant)).map(w=>w.reason);
    for(const r of raw.filter(r=>r.owner===i)){
      if(defs.length>1&&!p.name?.trim()){warnings.push('피고인 이름 불명으로 판결확정 전력 기재를 보류합니다.');continue;}
      for(const type of [...(r.active?['probation']:[]),...(laws[i].state==='yes'?['concurrent']:[])]){
        const key=[type,r.date,r.judgmentKey].join('|');if(seen.has(key))continue;seen.add(key);
        records.push({...r,type,defendantId:p.id,defendantName:p.name});
      }
    }
    for(const r of pending.flatMap(e=>e.found).filter(r=>r.owner===i)){
      if(defs.length>1&&!p.name?.trim()){warnings.push('피고인 이름 불명으로 후단경합가능성 기재를 보류합니다.');continue;}
      const key='pendingConcurrent|'+r.judgmentKey;if(seen.has(key))continue;seen.add(key);
      records.push({...r,defendantId:p.id,defendantName:p.name});
    }
    if(laws[i].state==='yes'&&!records.some(r=>r.type==='concurrent'))warnings.push('형법 제39조 제1항은 확인되었으나 해당 피고인의 판결확정일을 확인하지 못했습니다.');
    if(laws[i].state==='unknown')warnings.push(laws[i].reason+' 후단경합 기재를 보류합니다.');
    return {defendantId:p.id,defendantName:p.name,article39:laws[i],records,warnings:[...new Set(warnings)]};
  });
}
export function disqualificationGlyphs(draft){
  return recidivismGlyphs(draft).map((g,i)=>g.text==='O'?g:draft.judgmentRecords?.find(e=>e.defendantId===draft.defendants[i].id)?.records.some(r=>r.type==='probation')?{text:'△',color:'red'}:g);
}
export function criminalRecordText(draft){
  const old=(draft.recidivism||[]).flatMap(e=>e.status==='yes'?e.records.map(r=>({entry:e,r,type:'recidivism'})):[]);
  const added=(draft.judgmentRecords||[]).flatMap(e=>e.records.map(r=>({entry:e,r,type:r.type})));
  const evidenceKey=r=>{const e=r.evidence;return (e?.pages?.[0]||0)*100000+(e?.startLine||0)*100;};
  return [...old,...added].sort((a,b)=>evidenceKey(a.r)-evidenceKey(b.r)||(a.r.index??a.r.sourceOrder??0)-(b.r.index??b.r.sourceOrder??0)).map(({entry,r,type},i)=>{
    const prefix=`${i+1}.${draft.defendants.length>1?'피고인 '+entry.defendantName+' ':''}`;
    return prefix+(type==='pendingConcurrent'?'후단경합가능성':type==='recidivism'?`누범: ${formatMemoDate(r.date)} ${r.label}`:type==='probation'?`집유중: ${formatMemoDate(r.date)} 확정`:`후단경합: ${formatMemoDate(r.date)}확정`);
  }).join('\n');
}
