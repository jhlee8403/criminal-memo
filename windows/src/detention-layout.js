const special=token=>token.text==='X(수형)'||token.text==='X(별건)';

// Contiguous partitions preserve order and keep tokens atomic. For 2+ special
// tokens, consider extra ordinary-only rows when they yield a larger font.
// Prefer fewer rows at equal font size, then the most balanced row widths.
export function detentionTokenRows(items,measure,rect=[537,48,25,22]){
  const n=items.length,count=items.filter(special).length;
  if(!n)return [];
  if(count<2)return [items.map((_,i)=>i)];
  const widths=[0],counts=[0];
  for(const item of items){widths.push(widths.at(-1)+measure(item.text,1));counts.push(counts.at(-1)+(special(item)?1:0));}
  const width=(start,end)=>widths[end]-widths[start]+.5*(end-start-1);
  const dp=Array.from({length:n+1},()=>Array(n+1).fill(Infinity));dp[0][0]=0;
  for(let r=1;r<=n;r++)for(let end=1;end<=n;end++)for(let start=0;start<end;start++){
    if(counts[end]-counts[start]>1||!Number.isFinite(dp[r-1][start]))continue;
    dp[r][end]=Math.min(dp[r][end],Math.max(dp[r-1][start],width(start,end)));
  }
  const [, ,w,h]=rect;let rows=count,best=0;
  for(let r=count;r<=n;r++){
    const size=Math.min(14,(w-2)/dp[r][n],(h-2)/(r*1.249+(r-1)*.2));
    if(size>best+1e-9){best=size;rows=r;}
  }
  const limit=(w-2)/best,cost=Array.from({length:rows+1},()=>Array(n+1).fill(Infinity)),prev=Array.from({length:rows+1},()=>Array(n+1).fill(-1));cost[0][0]=0;
  for(let r=1;r<=rows;r++)for(let end=1;end<=n;end++)for(let start=0;start<end;start++){
    if(counts[end]-counts[start]>1||!Number.isFinite(cost[r-1][start]))continue;
    const v=width(start,end),candidate=cost[r-1][start]+v*v;
    if(v<=limit+1e-9&&candidate<cost[r][end]-1e-9){cost[r][end]=candidate;prev[r][end]=start;}
  }
  const result=[];let end=n;
  for(let r=rows;r>0;r--){const start=prev[r][end];if(start<0)throw Error('구속 표시 줄 배치를 계산하지 못했습니다.');result.unshift(Array.from({length:end-start},(_,i)=>start+i));end=start;}
  return result;
}

// Only special labels use this Korean-font layout. Plain O/X retain their
// original Courier renderer, coordinates, font sizes and spacing.
export function fitDetentionTokens(items,measure,rect){
  const [x,y,w,h]=rect,padding=1,unitGap=.5,rowGap=.2;
  const groups=detentionTokenRows(items,measure,rect);
  if(!groups.length)return {fontSize:0,gap:0,lineGap:0,lines:[],runs:[]};
  const widths=items.map(g=>measure(g.text,1));
  const lineUnits=groups.map(indices=>indices.reduce((sum,i)=>sum+widths[i],0)+unitGap*Math.max(0,indices.length-1));
  const heightUnits=groups.length*1.249+(groups.length-1)*rowGap;
  const fontSize=Math.min(14,(w-padding*2)/Math.max(...lineUnits),(h-padding*2)/heightUnits);
  const gap=unitGap*fontSize,lineGap=rowGap*fontSize,top=y+(h-heightUnits*fontSize)/2;
  const lines=groups.map((indices,row)=>{
    const width=lineUnits[row]*fontSize,baseline=top+row*(1.249+rowGap)*fontSize+fontSize*.932;
    let dx=x+(w-width)/2;
    const runs=indices.map(index=>{const run={...items[index],index,row,x:dx,baseline,width:widths[index]*fontSize};dx+=run.width+gap;return run;});
    return {indices,width,baseline,runs};
  });
  return {fontSize,gap,lineGap,lines,runs:lines.flatMap(line=>line.runs)};
}
