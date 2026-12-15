import {chromium}from'playwright-core';import {PDFDocument}from'pdf-lib';import fontkit from'@pdf-lib/fontkit';import fs from'node:fs/promises';import{resolve}from'node:path';import{pathToFileURL}from'node:url';import{createHash}from'node:crypto';import assert from'node:assert/strict';
const root=resolve(import.meta.dirname,'..'),out=resolve(process.env.CM_RECID_ARTIFACTS||'/tmp/recidivism-output');await fs.mkdir(out,{recursive:true});
const html=resolve(root,'distribution/CriminalMemo/CriminalMemo.html'),fixtures=JSON.parse(await fs.readFile(resolve(root,'tests/fixtures/recidivism-samples.json'),'utf8'));
const browser=await chromium.launch({executablePath:process.env.CM_CHROMIUM||'/usr/bin/chromium',headless:true,args:['--disable-dev-shm-usage',...(process.env.CM_SOFTWARE_GL==='1'?['--use-gl=angle','--use-angle=swiftshader']:[])]});
const ctx=await browser.newContext({offline:true,acceptDownloads:true}),report={browser:browser.version(),fileMode:true,windowsEdge104Verified:false,htmlSHA256:createHash('sha256').update(await fs.readFile(html)).digest('hex'),externalRequests:[],errors:[],cases:[],realSamples:[]};ctx.on('request',r=>{if(/^https?:/.test(r.url()))report.externalRequests.push(r.url());});
const law='형법 제261조, 제260조 제1항, 제35조';const names=['김가상','이가상','박가상'];
function bodyCase(id,seq,{sharedLaw=false,sharedHistory=false,many=false,numbered=false,badDate=false}={}){
 const identities=[...seq].map((c,i)=>`피고인 ${names[i]} (840318-1******)\n죄명 절도\n${sharedLaw?'':'적용법조 '+(c==='X'?'형법 제260조':law)+'\n'}구속여부 불구속\n변호인 없음`).join('\n');
 const history=many?['2025.10.31.','2024.8.15.','2023.7.14.','2022.6.13.','2021.5.12.','2020.4.11.'].map(date=>`피고인은 ${date} 그 형의 집행을 종료하였다.`).join('\n'):[...seq].map((c,i)=>c===' '?'종료일을 확인하지 못했다.':`${sharedHistory?'피고인은':numbered?'피고인 '+(i+1)+'은':'피고인 '+names[i]+'은'} ${badDate?'2025.2.3. 징역 1년을 선고받고':'2025.10.31.'} 그 형의 집행을 종료하였다.`).join('\n');
 return {id,pages:['가상지방검찰청\n2026.11.17.\n검사 최가상\nⅠ. 피고인 관련사항\n'+identities+(sharedLaw?'\n적용법조 '+law:'')+'\nⅡ. 공소사실\n[범죄전력]\n'+history+'\n[범죄사실]\n가상 본문'],seq:sharedLaw||sharedHistory?' '.repeat(seq.length):badDate?' ':seq,records:many?6:sharedLaw||sharedHistory||badDate?0:[...seq].filter(c=>c==='O').length};
}
const fontBytes=await fs.readFile(resolve(root,'vendor/NanumGothic-Regular.ttf'));
async function makeSource(pages){const d=await PDFDocument.create();d.registerFontkit(fontkit);const font=await d.embedFont(fontBytes);for(const text of pages){const p=d.addPage([595,842]);let y=810;for(const line of text.split('\n')){let chunk='';for(const c of line){if(font.widthOfTextAtSize(chunk+c,8)>550){p.drawText(chunk,{x:20,y,size:8,font});y-=12;chunk='';}chunk+=c;}p.drawText(chunk,{x:20,y,size:8,font});y-=12;}}return Buffer.from(await d.save());}
try{
 const p=await ctx.newPage();p.on('pageerror',e=>report.errors.push(e.message));await p.goto(pathToFileURL(html).href);await p.waitForFunction(()=>!!window.CM&&document.querySelector('#templateInfo').textContent.includes('최종 2페이지'));
 const cases=[...fixtures.map(f=>({...f,seq:'O',records:1})),...['OO','OX','XO','XX',' OX'].map(seq=>bodyCase(seq.replaceAll(' ','_'),seq)),bodyCase('many','O',{many:true}),bodyCase('law-unknown','OO',{sharedLaw:true}),bodyCase('history-unknown','OO',{sharedHistory:true}),bodyCase('numbered','OX',{numbered:true}),bodyCase('wrong-date','O',{badDate:true})];
 const quoted=bodyCase('quoted','O');quoted.pages=quoted.pages.map(text=>text.replace('종료하였다.','종료하였다고 주장하였다.'));quoted.seq=' ';quoted.records=0;cases.push(quoted);
 const realPaths=process.env.CM_RECID_REAL_SOURCES?JSON.parse(await fs.readFile(process.env.CM_RECID_REAL_SOURCES,'utf8')):[];if(process.env.CM_REQUIRE_REAL==='1')assert.equal(realPaths.length,2);
 for(const[i,path]of realPaths.entries())cases.push({id:'real-'+(i+1),path,seq:'O',records:1,expected:fixtures[i].expected,type:fixtures[i].type,private:true});
 if(process.env.CM_RECID_SMOKE==='1')cases.splice(2);
 const files=[];for(const[i,c]of cases.entries())files.push({name:`2026고단${9600+i}.pdf`,mimeType:'application/pdf',buffer:c.path?await fs.readFile(c.path):await makeSource(c.pages)});
 await p.locator('#file').setInputFiles(files);await p.locator('[data-field=date]').nth(0).fill('20261218');for(let i=0;i<files.length;i++)await p.locator('[data-field=time]').nth(i).fill('1000');await p.locator('#analyze').click();await p.waitForFunction(()=>!document.querySelector('#analyze').disabled,{}, {timeout:300000});
 for(const[i,c]of cases.entries()){
  const e=await p.evaluate(i=>CM.getEntries()[i],i);assert.equal(e.generated,true,c.id+' generated');
  const seq=await p.evaluate(i=>CM.recidivismGlyphs(CM.getEntries()[i].draft).map(g=>g.text).join(''),i);if(seq!==c.seq){await fs.writeFile(resolve(out,'private-debug.json'),JSON.stringify({recidivism:e.draft.recidivism,warning:e.warning,raw:await p.locator('#rawText').textContent()},null,2));}assert.equal(seq,c.seq,c.id+' OX ownership');
  const text=await p.evaluate(i=>CM.recidivismText(CM.getEntries()[i].draft),i);const records=e.draft.recidivism.flatMap(e=>e.records);assert.equal(records.length,c.records,c.id+' record count');
  if(c.expected){assert.equal(records[0].date,c.expected);assert.equal(records[0].type,c.type);}
  const pending=p.waitForEvent('download');await p.locator('.download-pdf').nth(i).click();const download=await pending;assert.equal(download.suggestedFilename(),e.filename);const file=c.id+'-after.pdf';await download.saveAs(resolve(out,file));assert.equal((await PDFDocument.load(await fs.readFile(resolve(out,file)))).getPageCount(),2);
  const safe={id:c.id,file,seq,recordCount:records.length,dates:records.map(r=>r.date),types:records.map(r=>r.type),law:e.draft.recidivism.map(e=>e.article35.state),statuses:e.draft.recidivism.map(e=>e.status),historyPages:e.draft.recidivism.map(e=>[...new Set(e.historyEvidence.flatMap(h=>h.pages))]),evidencePages:records.map(r=>r.evidence.pages)};
  if(c.private){assert.equal(e.draft.defendants.length,1);report.realSamples.push(safe);continue;}
  const control=await p.evaluate(async i=>{const d=CM.getEntries()[i].draft;return Array.from(await CM.MemoPDFRenderer.render({...d,recidivism:undefined},{caseNumber:CM.getEntries()[i].caseNumber,firstHearing:{date:'20261218',time:'1000'}}));},i);await fs.writeFile(resolve(out,c.id+'-control.pdf'),Buffer.from(control));report.cases.push({...safe,text,warningPresent:!!e.warning});
 }
 assert.deepEqual(report.errors,[]);assert.deepEqual(report.externalRequests,[]);report.passed=true;
}finally{await fs.writeFile(resolve(out,'browser-report.json'),JSON.stringify(report,null,2));await browser.close();}
console.log(JSON.stringify({passed:report.passed,cases:report.cases.length,realSamples:report.realSamples.map(s=>({id:s.id,dates:s.dates,historyPages:s.historyPages}))}));
