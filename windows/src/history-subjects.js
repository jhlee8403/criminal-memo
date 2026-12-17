const compact=s=>String(s).normalize('NFC').replace(/\s/g,'');
// Split only explicit defendant topics at clause/row boundaries, never a nearest-name heuristic.
export function historySubjectScopes(block,defs){
  let text='',map=[];
  for(const row of block.rows)for(const ch of row.text)if(!/\s/.test(ch)){text+=ch;map.push(row);}
  const markers=[];let quote=null;
  const quoted=new Set();const pairs={'“':'”','「':'」','『':'』','"':'"',"'":"'"};
  for(let i=0;i<text.length;i++){const c=text[i];if(quote){quoted.add(i);if(c===quote)quote=null;}else if(pairs[c]){quote=pairs[c];quoted.add(i);}}
  const known=defs.map(p=>compact(p.name||'')).filter(Boolean).sort((a,b)=>b.length-a.length).map(s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'));
  const re=new RegExp('피고인(?:(?:제)?(\\d+)|('+(known.length?known.join('|')+'|':'')+'[가-힣]{2,10}?))(은|는)|피고인들(?:은|는)?','g');
  for(const m of text.matchAll(re)){
    if(quoted.has(m.index))continue;
    const before=text.slice(0,m.index),prev=map[m.index-1],row=map[m.index];
    const boundary=m.index===0||/[,.。;；:：!?]$/.test(before)||/(?:이고|이며|있고|받고|되었고|되며|하였고|하였으며|또한|반면|한편|그리고|그러나|다만)$/.test(before)||prev!==row;
    if(!boundary||/(?:참고인인|참고인으로서의|대상인|언급된|관한)$/.test(before))continue;
    const owner=m[1]?Number(m[1])-1:m[2]?defs.findIndex(p=>compact(p.name||'')===m[2]):-1;
    markers.push({start:m.index,owner:owner>=0&&owner<defs.length?owner:null});
  }
  if(!markers.length)return [/피고인/.test(text)?{...block,subjectScoped:true}:block];
  const cuts=markers[0].start?[{start:0,owner:block.owner},...markers]:markers;
  return cuts.map((m,i)=>{
    const end=cuts[i+1]?.start??text.length,rows=[];
    for(let j=m.start;j<end;j++){const original=map[j];let last=rows.at(-1);if(!last||last.original!==original){last={...original,text:'',original};rows.push(last);}last.text+=text[j];}
    return {...block,owner:m.owner,subjectScoped:true,sourceOffset:(block.sourceOffset||0)+m.start,rows:rows.map(({original,...r})=>r)};
  });
}
