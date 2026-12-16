import {ownersIn,location} from './recidivism.js';
const compact=s=>String(s).normalize('NFC').replace(/\s/g,'');
const stop=/^(?:죄명|구속여부|변호인|변호사|국선변호인|의견|가납명령청구|직업|주거|주소|등록기준지|주민등록번호|생년월일|제목|사건번호|수신자|발신자)/;

// Normal input has one identity/charge/law block per defendant. No shared-law
// inference, fan-out, or dependency on other defendants having complete fields.
export function individualLawAssessments(header,defs,assessLaw){
  const fields=defs.map(()=>[]);let owner=null,pending=false,current=null,chargeSeen=false;
  const finish=()=>{if(current){if(current.owner!==null)fields[current.owner].push(current);current=null;}};
  const identify=value=>{
    if(/판독|불명|미상|불상|미확인|확인필요|[?□�]/.test(compact(value)))return null;
    const refs=ownersIn(value,defs);
    const mentioned=defs.filter(p=>p.name&&compact(value).includes(compact(p.name)));
    return refs.length===1&&mentioned.length<=1?refs[0]:null;
  };
  for(const row of header){
    const c=compact(row.text).replace(/^\d+[.)]/,'');
    if(/^피고인관련사항/.test(c)||/^[ⅠⅡⅢIVX.．]*피고인관련사항/.test(c))continue;
    if(/^피고인/.test(c)){
      finish();owner=identify(c);pending=/^피고인[:：]?$/.test(c);chargeSeen=false;continue;
    }
    if(pending||c.startsWith('성명')){
      finish();owner=identify(c.replace(/^성명[:：]?/,''));pending=/^성명[:：]?$/.test(c);chargeSeen=false;
      // An unreadable identity must never inherit the preceding defendant.
      continue;
    }
    const bareIdentity=defs.some(p=>p.name&&c.startsWith(compact(p.name)+'('));
    if(bareIdentity){finish();owner=/^\s*\d+[.)]/.test(row.text)?identify(c):null;chargeSeen=false;continue;}
    if(c.startsWith('죄명')){finish();if(chargeSeen)owner=null;chargeSeen=true;continue;}
    if(c.startsWith('적용법조')){
      finish();current={owner,rows:[row],parts:[row.text.replace(/^\s*(?:\d+[.)]\s*)?적\s*용\s*법\s*조\s*[:：]?\s*/,'')]};
    }else if(stop.test(c)){finish();}
    else if(current){current.rows.push(row);current.parts.push(row.text);}
  }
  finish();
  return defs.map((_,i)=>{
    const own=fields[i];
    if(own.length!==1)return {state:'unknown',values:[],evidence:own.map(f=>location(f.rows)),reason:own.length?'한 피고인 구역에 적용법조 항목이 여러 개 있어 경계를 확인하지 못했습니다.':'해당 피고인 구역의 적용법조를 확인하지 못했습니다.'};
    const value=own[0].parts.join('\n').trim(),evidence=[location(own[0].rows)];
    // Explicit multi-owner/scoped text is malformed input here, never a request
    // to copy a law to all defendants or to switch owners inside a law field.
    if(/피고인|전원|공통|모두|[:：]/.test(compact(value))||ownersIn(value,defs).length)
      return {state:'unknown',values:[],evidence,reason:'피고인 구역 안 적용법조의 경계 또는 대상 표기가 불명확합니다.'};
    const state=assessLaw(value);
    return {state,values:value?[value]:[],evidence,...(state==='unknown'?{reason:'해당 피고인의 적용법조를 명확하게 판독하지 못했습니다.'}:{})};
  });
}
