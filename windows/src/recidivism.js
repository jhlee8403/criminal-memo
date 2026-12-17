import {historySubjectScopes} from './history-subjects.js';
import {formatMemoDate} from './date-display.js';
// Separate, conservative evidence extraction. No changes to the indictment parsers.
const compact=s=>String(s).normalize('NFC').replace(/\s/g,'');
const escape=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const datePattern=()=>/(20\d{2}|19\d{2})\s*[.년/-]\s*(\d{1,2})\s*[.월/-]\s*(\d{1,2})\s*(?:[.일])?/g;
function validDate(y,m,d){const t=new Date(0);t.setUTCFullYear(y,m-1,d);return t.getUTCFullYear()===y&&t.getUTCMonth()===m-1&&t.getUTCDate()===d;}
function rowsOf(document){
  const pages=document.pages?.length?document.pages:[{text:document.text||''}];
  return pages.flatMap((p,i)=>(p.text||'').normalize('NFC').split(/\r?\n/).flatMap((text,line)=>{
    const c=compact(text);
    if(!c||/열람복사용|출력자|다운로드일시|제출일시/.test(c)||/^[-–—]?\d+[-–—]$|^\d+[/／]\d+$|^\d+(?:쪽|페이지)$/.test(c))return [];
    return [{text:text.trim(),page:i+1,line:line+1}];
  }));
}
const location=rows=>({pages:[...new Set(rows.map(r=>r.page))],startLine:rows[0]?.line,endLine:rows.at(-1)?.line});
function ownersIn(text,defs){
  const c=compact(text),owners=new Set();
  for(const [i,p]of defs.entries())if(p.name){
    const n=escape(compact(p.name));
    if(new RegExp('(?:피고인|^|[\\[（(,:：;])'+n+'(?=은|는|이|가|에|을|를|과|와|및|[\\]）（(),:：;]|$)').test(c))owners.add(i);
  }
  for(const m of c.matchAll(/피고인(?:제)?(\d+)(?!\d)/g)){const i=Number(m[1])-1;if(i>=0&&i<defs.length)owners.add(i);}
  return [...owners];
}
const bodyHeading=text=>/^(?:[ⅠⅡⅢⅣⅤIVX0-9]+[.．]?)?공소사실/.test(compact(text));
const historyHeading=text=>/^[\[［【]?범죄전력[\]］】]?$/.test(compact(text));
const anyHeading=text=>/^[\[［【][^\]］】]+[\]］】]/.test(compact(text))||/^(?:[ⅠⅡⅢⅣⅤIVX0-9]+[.．]?)?첨부/.test(compact(text));
export function assessArticle35(value){
  const s=compact(value);let law=null,article=false,any=false;
  for(const m of s.matchAll(/([가-힣]*(?:법률|법))|제(\d+)조(의\d+)?/g)){
    if(m[1])law=m[1];else {if(law)any=true;if(law==='형법'&&m[2]==='35'&&!m[3])article=true;}
  }
  if(/[?□�]|판독|불명|미상|생략|적용(?:하지|되지)|제외|삭제|\.{2,}|…|등$/.test(s))return 'unknown';
  return article?'yes':any?'no':'unknown';
}
function legalAssessments(header,defs,assessLaw=assessArticle35){
  const fields=[];let owner=null,current=null;
  const finish=()=>{if(current){fields.push(current);current=null;}};
  for(const row of header){
    const c=compact(row.text).replace(/^\d+[.)]/,'');
    if(/^피고인/.test(c)&&!/^피고인관련사항/.test(c)){finish();const refs=ownersIn(c,defs);owner=refs.length===1?refs[0]:null;}
    if(c.startsWith('적용법조')){finish();current={owner,rows:[row],parts:[row.text.replace(/^\s*(?:\d+[.)]\s*)?적\s*용\s*법\s*조\s*[:：]?\s*/,'')]};}
    else if(/^(?:피고인|죄명|구속여부|변호인|변호사|국선변호인|의견|가납명령청구|직업|주거|등록기준지|성명|제목)/.test(c)){finish();}
    else if(current){current.rows.push(row);current.parts.push(row.text);}
  }
  finish();
  const assigned=defs.map(()=>[]);let ambiguous=false;
  const allHaveLocal=defs.every((_,i)=>fields.some(f=>f.owner===i));
  for(const f of fields){
    const value=f.parts.join('\n'),refs=ownersIn(value,defs);
    const all=/^(?:피고인)?(?:전원|모두|공통)[:：]/.test(compact(value));
    const scoped=f.parts.some(p=>ownersIn(p,defs).length&&/[:：]/.test(p));
    if(scoped){
      let scope=[];let parts=[];
      const flush=()=>{if(!parts.length)return;if(scope.length)for(const i of scope)assigned[i].push({state:assessLaw(parts.join('\n')),evidence:location(f.rows)});else ambiguous=true;parts=[];};
      for(const part of f.parts.filter(p=>p.trim())){const r=ownersIn(part,defs);if(/[:：]/.test(part)){flush();scope=r;parts.push(part.replace(/^.*?[:：]/,''));}else parts.push(part);}flush();continue;
    }
    if(!all&&!refs.length&&(/[:：]|피\s*고\s*인/.test(value))){ambiguous=true;continue;}
    const indices=all?defs.map((_,i)=>i):refs.length===1?refs:defs.length===1?[0]:f.owner!==null&&(f.owner<defs.length-1||allHaveLocal)?[f.owner]:[];
    if(!indices.length){ambiguous=true;continue;}
    for(const i of indices)assigned[i].push({state:assessLaw(value.replace(/^.*?[:：]/,'')),evidence:location(f.rows)});
  }
  return defs.map((_,i)=>{const entries=assigned[i];return {state:entries.some(e=>e.state==='yes')?'yes':entries.length&&!ambiguous&&entries.every(e=>e.state==='no')?'no':'unknown',evidence:entries.map(e=>e.evidence)};});
}
function historyBlocks(body,defs){
  const blocks=[];let current=null,active=false,owner=defs.length===1?0:null;
  const finish=()=>{if(current?.rows.length)blocks.push(current);current=null;};
  for(const row of body){
    // Permit a heading followed by text on the same line, without losing offsets.
    const split=row.text.match(/^\s*[\[［【]\s*범\s*죄\s*전\s*력\s*[\]］】]\s*(.*)$/);
    if(split){finish();active=true;current={owner,rows:[]};if(split[1])current.rows.push({...row,text:split[1]});continue;}
    if(historyHeading(row.text)){finish();active=true;current={owner,rows:[]};continue;}
    if(anyHeading(row.text)){finish();active=false;const refs=ownersIn(row.text,defs);owner=refs.length===1?refs[0]:defs.length===1?0:null;continue;}
    const refs=ownersIn(row.text,defs);
    const title=refs.length===1&&!/\d{4}\s*[.년/-]/.test(row.text)&&compact(row.text).length<35;
    const unknownHeader=/^(?:[가-힣IVXⅠⅡⅢ\d]+[.)．])?피고인(?:제?\d+|[가-힣]{2,10})[:：]?$/.test(compact(row.text))&&!refs.length;
    if(title||unknownHeader){finish();owner=title?refs[0]:null;if(active)current={owner,rows:[]};continue;}
    if(current)current.rows.push(row);
  }
  finish();return blocks;
}
const endPatterns=[
  {type:'executionEnd',label:'집행종료',re:/(?:그)?(?:징역형|형)의?집행(?:을|이)?(?:모두)?(?:종료하였다|종료했다|종료되었다|종료됐다|종료하였고|종료하였으며|마쳤다|마치었다|마쳤고)/g},
  {type:'paroleExpiry',label:'가석방 경과',re:/가석방기간(?:을|이)?(?:경과하였다|경과했다|경과하였고|경과하였으며|지났다|만료되었다|만료됐다|끝났다)/g},
];
function candidates(block,defs){
  const results=historySubjectScopes(block,defs).map(b=>scopedCandidates(b,defs));
  return {found:results.flatMap(r=>r.found),warnings:results.flatMap(r=>r.warnings)};
}
function scopedCandidates(block,defs){
  // Dates and finite completion predicates must be in the same grammatical clause.
  // Keep an index map for page/line provenance after whitespace normalization.
  let s='',map=[];
  for(const row of block.rows){for(const ch of row.text){if(!/\s/.test(ch)){s+=ch;map.push(row);}}}
  const found=[],warnings=[];
  const dates=[...s.matchAll(datePattern())];
  const events=endPatterns.flatMap(pattern=>[...s.matchAll(pattern.re)].map(m=>({...pattern,index:m.index,end:m.index+m[0].length}))).sort((a,b)=>a.index-b.index);
  for(const event of events){
    let sentenceStart=0;for(const m of s.slice(0,event.index).matchAll(/다[.。]/g))sentenceStart=m.index+2;
    const prefix=s.slice(sentenceStart,event.index),refs=ownersIn(prefix,defs);
    const badSubject=/피고인들/.test(prefix)||[...prefix.matchAll(/피고인([가-힣]{2,5})(?:은|는)/g)].some(m=>!defs.some(p=>compact(p.name)===m[1]))||[...prefix.matchAll(/피고인(?:제)?(\d+)/g)].some(m=>Number(m[1])<1||Number(m[1])>defs.length);
    const owner=block.subjectScoped?block.owner:badSubject?null:refs.length===1?refs[0]:refs.length>1?null:block.owner;
    const tail=s.slice(event.end,event.end+25).split(/[.。]/)[0];
    const negated=/^(?:고|는|면|며|던)/.test(tail)||/않|아니|없|예정|추정|불명|못|주장|전언|소문|추측|불확실|미확인|확인필요|가정|여부/.test(tail);
    const preceding=dates.filter(d=>d.index>=sentenceStart&&d.index+d[0].length<=event.index),date=preceding.at(-1);
    const bridge=date?s.slice(date.index+date[0].length,event.index):'';
    const competing=/선고|확정|입소|가석방(?:되어|되었|되었다|일)|[.。!?]|또는|내지/.test(bridge);
    const alternatives=preceding.length>1&&/또는|내지|부터|사이/.test(s.slice(preceding.at(-2).index,date.index));
    if(owner===null||negated||!date||competing||alternatives||bridge.length>100||!validDate(Number(date?.[1]),Number(date?.[2]),Number(date?.[3]))){warnings.push({owner,reason:owner===null?'범죄전력 피고인 귀속 불명확':'종료 표현에 직접 연결된 유효한 날짜를 확인하지 못했습니다.',evidence:location(block.rows)});continue;}
    const evidenceRows=map.slice(date.index,event.end).filter((r,i,a)=>i===0||a[i-1]!==r);
    found.push({owner,type:event.type,label:event.label,date:[date[1],date[2].padStart(2,'0'),date[3].padStart(2,'0')].join('-'),evidence:location(evidenceRows)});
  }
  return {found,warnings};
}
export function assessRecidivism(document,defs){
  const rows=rowsOf(document),start=rows.findIndex(r=>bodyHeading(r.text));
  const laws=legalAssessments(start<0?rows:rows.slice(0,start),defs);
  const blocks=start<0?[]:historyBlocks(rows.slice(start+1),defs);
  const extracted=blocks.map(b=>candidates(b,defs));const raw=extracted.flatMap(x=>x.found).map((rec,sourceOrder)=>({...rec,sourceOrder})),issues=extracted.flatMap(x=>x.warnings);
  return defs.map((p,i)=>{
    const unique=new Map();for(const rec of raw.filter(r=>r.owner===i))!unique.has(rec.date+'|'+rec.type)&&unique.set(rec.date+'|'+rec.type,rec);
    const records=laws[i].state==='yes'&&(defs.length===1||p.name?.trim())?[...unique.values()].map(({owner,...rec})=>({...rec,defendantId:p.id,defendantName:p.name})):[];
    const status=records.length?'yes':laws[i].state==='no'?'no':'unknown';
    const warnings=issues.filter(w=>laws[i].state==='yes'&&(w.owner===null||w.owner===i)).map(w=>w.reason);
    if(defs.length>1&&!p.name?.trim()&&laws[i].state==='yes')warnings.push('피고인 이름을 확인하지 못해 전과 기재를 보류합니다.');
    if(status==='unknown')warnings.push(laws[i].state==='unknown'?'적용법조의 형법 제35조 적용·귀속을 확인하지 못했습니다.':'형법 제35조는 확인되었으나 범죄전력의 종료·경과일을 확정하지 못했습니다.');
    return {defendantId:p.id,defendantName:p.name,article35:laws[i],status,records,warnings:[...new Set(warnings)],historyEvidence:blocks.map(b=>location(b.rows))};
  });
}
export function recidivismGlyphs(draft){return draft.defendants.map(p=>{const status=draft.recidivism?.find(e=>e.defendantId===p.id)?.status;return {text:status==='yes'?'O':status==='no'?'X':' ',color:status==='yes'?'red':'black'};});}
export function recidivismText(draft){
  return (draft.recidivism||[]).flatMap(entry=>entry.status==='yes'?entry.records.map(r=>({entry,r})):[]).sort((a,b)=>a.r.sourceOrder-b.r.sourceOrder).map(({entry,r},i)=>{
    return `${i+1}.${draft.defendants.length>1?'피고인 '+entry.defendantName+' ':''}누범: ${formatMemoDate(r.date)} ${r.label}`;
  }).join('\n');
}

// Shared evidence boundaries and ownership; existing recidivism decisions stay independent.
export function recordContext(document,defs,assessLaw=assessArticle35){
  const rows=rowsOf(document),start=rows.findIndex(r=>bodyHeading(r.text));
  const header=start<0?rows:rows.slice(0,start);
  return {header,laws:assessLaw?legalAssessments(header,defs,assessLaw):undefined,blocks:start<0?[]:historyBlocks(rows.slice(start+1),defs)};
}
export {ownersIn,location,datePattern,validDate};

// Read-only boundary helpers for independent history consumers.
export {rowsOf,bodyHeading,historyHeading,anyHeading};
