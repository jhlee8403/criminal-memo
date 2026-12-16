// Special status tokens require the existing embedded Korean font. Keep each
// defendant's entire token on one line; the original Courier O/X path is separate.
export function fitDetentionTokens(items,measure,rect){
  const [x,y,w,h]=rect,padding=1,unitGap=.5;
  const widths=items.map(g=>measure(g.text,1));
  const units=widths.reduce((a,b)=>a+b,0)+unitGap*Math.max(0,items.length-1);
  if(!items.length||units<=0)return {fontSize:0,gap:0,runs:[]};
  const fontSize=Math.min(14,(w-padding*2)/units,(h-padding*2)/1.249);
  const gap=unitGap*fontSize,width=units*fontSize;
  const baseline=y+(h-fontSize*1.249)/2+fontSize*.932;
  let dx=x+(w-width)/2;
  const runs=items.map((g,i)=>{const run={...g,x:dx,baseline,width:widths[i]*fontSize};dx+=run.width+gap;return run;});
  return {fontSize,gap,runs};
}
