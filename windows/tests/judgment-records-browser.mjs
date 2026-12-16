import{chromium}from'playwright-core';import{PDFDocument}from'pdf-lib';import fontkit from'@pdf-lib/fontkit';import fs from'node:fs/promises';import{resolve}from'node:path';import{pathToFileURL}from'node:url';import{execFileSync}from'node:child_process';import{createHash}from'node:crypto';import assert from'node:assert/strict';
const root=resolve(import.meta.dirname,'..'),out=resolve(process.env.CM_JUDGMENT_ARTIFACTS||'/tmp/judgment-proof');await fs.mkdir(out,{recursive:true});const html=resolve(root,'distribution/CriminalMemo/CriminalMemo.html'),before=resolve(out,'before.html');await fs.writeFile(before,execFileSync('git',['show','3c7a4c6:windows/distribution/CriminalMemo/CriminalMemo.html'],{cwd:root,maxBuffer:32*1024*1024}));
const names=['김가상','이가상','박가상'];
const final=(i=0,date='2025.10.31.',sent='2025.2.3.')=>`피고인 ${names[i]}은 ${sent} 가상법원에서 가상죄로 징역 1년에 집행유예 2년을 선고받고 ${date} 위 판결이 확정되어`;
const active=(i=0)=>final(i)+' 현재 집행유예 기간 중이다.';
const ended=(i=0)=>`피고인 ${names[i]}은 2024.8.15. 그 형의 집행을 종료하였다.`;
const cases=[
{id:'single-triangle',laws:['형법 제298조'],history:active(),seq:'△',types:['probation']},
{id:'concurrent',laws:['형법 제298조, 제39조 제1항'],history:final()+' 그 후 별다른 전력이 없다.',seq:'X',types:['concurrent']},
{id:'cross-page',laws:['형법 제298조'],history:final()+' 현재 집행\f유예 기간 중이다.',seq:'△',types:['probation'],cross:true},
{id:'first-triangle',laws:['형법 제298조','형법 제298조'],history:active(),seq:'△X',types:['probation']},
{id:'second-triangle',laws:['형법 제298조','형법 제298조'],history:active(1),seq:'X△',types:['probation']},
{id:'both-triangles',laws:['형법 제298조','형법 제298조'],history:active()+' '+active(1),seq:'△△',types:['probation','probation']},
{id:'mixed',laws:['형법 제35조','형법 제298조','형법 제298조'],history:ended()+' '+active(2),seq:'OX△',types:['probation']},
{id:'priority',laws:['형법 제35조, 제39조 제1항'],history:active()+' '+ended(),seq:'O',types:['probation','concurrent']},
{id:'no-active',laws:['형법 제298조'],history:final()+' 집행유예를 선고받았다.',seq:'X',types:[]},
{id:'no-finality',laws:['형법 제39조 제1항'],history:'피고인 김가상은 2025.2.3. 징역 1년을 선고받고 현재 집행유예 기간 중이다.',seq:'X',types:[],warning:true},
{id:'no39',laws:['형법 제298조'],history:final()+' 그 후 별다른 전력이 없다.',seq:'X',types:[]},
{id:'article-spacing',laws:['형법 제298조, 제 39 조\n제 1 항'],history:final().replace('위 판결이 확정되어','위 판결이 확정되었으며')+' 전력이 있다.',seq:'X',types:['concurrent']},
{id:'second-concurrent',laws:['형법 제298조','형법 제39조 제1항'],history:final()+' 전력이 있다. '+final(1)+' 전력이 있다.',seq:'XX',types:['concurrent']},
{id:'unknown-slot',laws:['','형법 제298조'],history:active(1),seq:' △',types:['probation']},
{id:'multiple',laws:['형법 제39조 제1항'],history:final()+' 전력이 있다. '+final(0,'2024.9.1.','2024.1.2.')+' 전력이 있다.',seq:'X',types:['concurrent','concurrent']},
{id:'same-date-distinct',laws:['형법 제39조 제1항'],history:final()+' 전력이 있다. '+final(0,'2025.10.31.','2024.1.2.')+' 전력이 있다.',seq:'X',types:['concurrent','concurrent']},
{id:'none',laws:['형법 제298조'],history:'해당 전력 없음.',seq:'X',types:[]},
{id:'shared-unknown',laws:['형법 제298조','형법 제298조'],shared:'형법 제39조 제1항',history:final()+' 전력이 있다.',seq:'  ',types:[],warning:true},
{id:'dense',laws:['형법 제35조, 제39조 제1항'],history:Array.from({length:8},(_,i)=>final(0,`2025.${i+1}.3.`,`2024.${i+1}.1.`)+' 현재 집행유예 기간 중이다.').join('\n')+' '+ended(),seq:'O',types:Array.from({length:8},()=>['probation','concurrent']).flat()},
];
function pagesFor(c){const header='가상지방검찰청\n2026.12.8.\n검사 최가상\nⅠ. 피고인 관련사항\n'+c.laws.map((law,i)=>`피고인 ${names[i]} (${i?'840318-1******':'080318-3******'})\n죄명 ${i?'절도':'강제추행, 공연음란, 향정, 폭행, 모욕, 특수상해'}\n${c.shared?'':'적용법조 '+law+'\n'}구속여부 불구속\n변호인 변호사 최대역`).join('\n')+(c.shared?'\n적용법조 '+c.shared:'')+'\nⅡ. 공소사실\n[범죄전력]\n';return(header+c.history+'\n[범죄사실]\n2026.1.1. 형법 제39조 제1항. 판결이 확정되었다.').split('\f').map((s,i)=>(i?'열람복사용 다운로드일시 2026.12.15.\n가상법원 제출일시 2026.12.12.\n':'')+s);}
const fbytes=await fs.readFile(resolve(root,'vendor/NanumGothic-Regular.ttf'));
async function source(pages){const d=await PDFDocument.create();d.registerFontkit(fontkit);const font=await d.embedFont(fbytes);for(const text of pages){let page=d.addPage([595,842]),y=812;for(const line of text.split('\n')){let chunk='';for(const ch of line){if(font.widthOfTextAtSize(chunk+ch,8)>550){page.drawText(chunk,{x:20,y,size:8,font});y-=12;chunk='';if(y<25){page=d.addPage([595,842]);y=812;}}chunk+=ch;}page.drawText(chunk,{x:20,y,size:8,font});y-=12;if(y<25){page=d.addPage([595,842]);y=812;}}}return Buffer.from(await d.save());}
const browser=await chromium.launch({executablePath:process.env.CM_CHROMIUM||'/usr/bin/chromium',headless:true,args:['--disable-dev-shm-usage',...(process.env.CM_SOFTWARE_GL==='1'?['--use-gl=angle','--use-angle=swiftshader']:[])]}),ctx=await browser.newContext({offline:true,acceptDownloads:true});
const report={browser:browser.version(),fileMode:true,windowsEdge104Verified:false,htmlSHA256:createHash('sha256').update(await fs.readFile(html)).digest('hex'),cases:[],realSamples:[],externalRequests:[],errors:[]};ctx.on('request',r=>{if(/^https?:/.test(r.url()))report.externalRequests.push(r.url());});
try{const p=await ctx.newPage(),old=await ctx.newPage();for(const[page,path]of[[p,html],[old,before]]){page.on('pageerror',e=>report.errors.push(e.message));await page.goto(pathToFileURL(path).href);await page.waitForFunction(()=>!!window.CM&&document.querySelector('#templateInfo').textContent.includes('최종 2페이지'));}
 const real=process.env.CM_JUDGMENT_REAL_SOURCES?JSON.parse(await fs.readFile(process.env.CM_JUDGMENT_REAL_SOURCES,'utf8')):[];if(process.env.CM_REQUIRE_REAL==='1')assert.equal(real.length,2);for(const[i,path]of real.entries())cases.push({id:'real-'+i,path,seq:i?'X':'△',types:[i?'concurrent':'probation'],private:true});
 if(process.env.CM_JUDGMENT_CASE_IDS){const ids=new Set(process.env.CM_JUDGMENT_CASE_IDS.split(','));for(let i=cases.length-1;i>=0;i--)if(!ids.has(cases[i].id))cases.splice(i,1);}
 if(process.env.CM_JUDGMENT_REAL_ONLY==='1')cases.splice(0,cases.length-real.length);
 const inputs=[];for(const[i,c]of cases.entries())inputs.push({name:`2026고단${9700+i}.pdf`,mimeType:'application/pdf',buffer:c.path?await fs.readFile(c.path):await source(pagesFor(c))});
 await p.locator('#file').setInputFiles(inputs);await p.locator('[data-field=date]').nth(0).fill('20261216');for(let i=0;i<inputs.length;i++)await p.locator('[data-field=time]').nth(i).fill('1000');await p.locator('#analyze').click();await p.waitForFunction(()=>!document.querySelector('#analyze').disabled,{}, {timeout:300000});
 const entries=await p.evaluate(()=>CM.getEntries());
 for(const[i,c]of cases.entries()){
  const e=entries[i];assert.ok(e.generated,c.id+' generation');const d=e.draft,records=d.judgmentRecords.flatMap(e=>e.records),seq=await p.evaluate(i=>CM.disqualificationGlyphs(CM.getEntries()[i].draft).map(g=>g.text).join(''),i);assert.equal(seq,c.seq,c.id+' glyphs');assert.deepEqual(records.map(r=>r.type),c.types,c.id+' record types');if(c.warning)assert.ok(d.judgmentRecords.some(e=>e.warnings.length));if(c.cross)assert.deepEqual(records[0].probationEvidence.pages,[1,2]);
  if(c.private)assert.equal(records[0].date,'2025-10-31');
  const text=await p.evaluate(i=>CM.criminalRecordText(CM.getEntries()[i].draft),i);
  const pending=p.waitForEvent('download');await p.locator('.download-pdf').nth(i).click();const download=await pending;assert.equal(download.suggestedFilename(),`1000 2026고단${9700+i}.pdf`);await download.saveAs(resolve(out,c.id+'-after.pdf'));
  const safe={id:c.id,seq,types:records.map(r=>r.type),dates:records.map(r=>r.date),records:records.length,evidencePages:records.map(r=>r.probationEvidence?.pages||r.evidence.pages),warnings:d.judgmentRecords.map(e=>e.warnings.length)};
  if(c.private){report.realSamples.push(safe);continue;}
  const control=await old.evaluate(async d=>Array.from(await CM.MemoPDFRenderer.render(d,{caseNumber:'2026고단9700',firstHearing:{date:'20261216',time:'1000'}})),d); // same case number below for exact outside-area comparison
  const current=await p.evaluate(async d=>Array.from(await CM.MemoPDFRenderer.render(d,{caseNumber:'2026고단9700',firstHearing:{date:'20261216',time:'1000'}})),d);
  await fs.writeFile(resolve(out,c.id+'-before.pdf'),Buffer.from(control));await fs.writeFile(resolve(out,c.id+'-after.pdf'),Buffer.from(current));
  const oldParsed=await old.evaluate(doc=>CM.IndictmentParser.parse(doc),{text:pagesFor(c).join('\n'),pages:pagesFor(c).map(text=>({text})),usedOCR:false});const newParsed=await p.evaluate(doc=>CM.IndictmentParser.parse(doc),{text:pagesFor(c).join('\n'),pages:pagesFor(c).map(text=>({text})),usedOCR:false});const stable=value=>JSON.parse(JSON.stringify(value,(key,value)=>['id','defendantId','applicableLaws','detentionDetail','detentionIssue'].includes(key)?undefined:value));for(const field of ['defendants','prosecutor','filingDate','recidivism'])assert.deepEqual(stable(newParsed[field]),stable(oldParsed[field]),c.id+' old parser '+field);
  report.cases.push({...safe,text,oldSeq:await p.evaluate(i=>CM.recidivismGlyphs(CM.getEntries()[i].draft).map(g=>g.text).join(''),i)});
 }
 assert.deepEqual(report.externalRequests,[]);assert.deepEqual(report.errors,[]);report.passed=true;
}finally{await fs.writeFile(resolve(out,'browser-report.json'),JSON.stringify(report,null,2));await browser.close();}
console.log(JSON.stringify({passed:report.passed,cases:report.cases.length,actualSamples:report.realSamples.length}));
