// Display only. Extraction, stored ISO values and legal/age assessments never call this.
export function formatMemoDate(value) {
  const s=String(value??'').replace(/\s/g,'');
  let year,month,day;
  const separated=/^(\d{4})([-.])(\d{1,2})\2(\d{1,2})\.?$/.exec(s);
  const compact=/^(\d{4})(\d{2})(\d{2})$/.exec(s);
  if(separated)[year,month,day]=[separated[1],separated[3],separated[4]];
  else if(compact)[year,month,day]=compact.slice(1);
  else return '';
  const y=Number(year),m=Number(month),d=Number(day),date=new Date(0);
  date.setUTCFullYear(y,m-1,d);
  if(y<1||date.getUTCFullYear()!==y||date.getUTCMonth()!==m-1||date.getUTCDate()!==d)return '';
  return `${year}.${m}.${d}.`;
}
