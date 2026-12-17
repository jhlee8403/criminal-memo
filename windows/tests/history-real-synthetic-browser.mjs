import{chromium}from'playwright-core';import{PDFDocument}from'pdf-lib';import fontkit from'@pdf-lib/fontkit';import fs from'node:fs/promises';import{resolve}from'node:path';import{pathToFileURL}from'node:url';import{execFileSync}from'node:child_process';import{createHash}from'node:crypto';import assert from'node:assert/strict';
import {historyDocument,reportedHistory,names} from './history-fixtures.mjs';
const root=resolve(import.meta.dirname,'..'),out=resolve(process.env.CM_REAL_SYNTH_ARTIFACTS||'/workspace/history-real-synthetic');await fs.mkdir(out,{recursive:true});const html=resolve(root,'distribution/CriminalMemo/CriminalMemo.html'),before=resolve(out,'before.html');await fs.writeFile(before,execFileSync('git',['show','94604f3:windows/distribution/CriminalMemo/CriminalMemo.html'],{cwd:root,maxBuffer:32*1024*1024}));
const first=i=>`피고인 ${names[i]}은 2026.5.27. 불구속 기소되어 1심 재판 중이고`;
const appeal=i=>`피고인 ${names[i]}은 2026.4.13. 징역 1년을 선고받고 항소심 계속 중이다`;
const final=i=>`피고인 ${names[i]}은 2025.2.3. 징역 1년을 선고받고 2025.10.31. 위 판결이 확정되어 현재 집행유예 기간 중이다`;
const cases=[
{id:'reported',h:reportedHistory,want:'1.피고인 이가상 후단경합가능성',glyphs:'XX',reproduced:true},
{id:'reverse',h:appeal(0).replace(/이다$/,'이며')+', '+first(1)+'.',want:'1.피고인 김가상 후단경합가능성',glyphs:'XX'},
{id:'three',n:3,h:first(0)+', '+appeal(1).replace(/이다$/,'이며')+', '+appeal(2).replace('항소심','상고심')+'.',want:'1.피고인 이가상 후단경합가능성\n2.피고인 박가상 후단경합가능성',glyphs:'XXX'},
{id:'reference',h:'피고인 김가상은 피고인 이가상을 참고인으로 언급한 뒤 2026.4.13. 징역 1년을 선고받고 항소심 계속 중이다.',want:'1.피고인 김가상 후단경합가능성',glyphs:'XX'},
{id:'cross-page',h:first(0)+', 피 고 인\f열람복사용 다운로드일시 2026.12.8.\n이 가 상 은 2026.4.13. 징역 1년을 선고받고 상고심 계속 중이다.',want:'1.피고인 이가상 후단경합가능성',glyphs:'XX'},
{id:'four-types',n:4,laws:['형법 제35조','형법 제329조','형법 제39조 제1항','형법 제329조'],h:'피고인 김가상은 2025.9.24. 그 형의 집행을 종료하였고, '+final(1).replace(/이다$/,'이며')+', '+final(2).replace('현재 집행유예 기간 중이다','전력이 있고')+', '+appeal(3)+'.',glyphs:'O△XX',types:[[],['probation'],['concurrent'],['pendingConcurrent']]},
{id:'single',n:1,h:appeal(0)+'.',want:'1.후단경합가능성',glyphs:'X',same:true},
{id:'none',h:first(0)+', '+first(1)+'.',want:'',glyphs:'XX',same:true},
{id:'numbered',h:'피고인 1은 2026.5.27. 1심 재판 중이고, 피고인 2는 2026.4.13. 징역 1년을 선고받고 상고심 계속 중이다.',want:'1.피고인 이가상 후단경합가능성',glyphs:'XX'},
{id:'unknown-object',h:'피고인 이가상을 참고인으로 언급한 뒤 2026.4.13. 징역 1년을 선고받고 항소심 계속 중이다.',want:'',glyphs:'XX'},
];
const fbytes=await fs.readFile(resolve(root,'vendor/NanumGothic-Regular.ttf'));
async function source(pages){const d=await PDFDocument.create();d.registerFontkit(fontkit);const font=await d.embedFont(fbytes);for(const text of pages){let page=d.addPage([595,842]),y=812;for(const line of text.split('\n')){let chunk='';for(const ch of line){if(font.widthOfTextAtSize(chunk+ch,8)>550){page.drawText(chunk,{x:20,y,size:8,font});y-=12;chunk='';if(y<25){page=d.addPage([595,842]);y=812;}}chunk+=ch;}page.drawText(chunk,{x:20,y,size:8,font});y-=12;if(y<25){page=d.addPage([595,842]);y=812;}}}return Buffer.from(await d.save());}
const browser=await chromium.launch({executablePath:process.env.CM_CHROMIUM||'/usr/bin/chromium',headless:true,args:['--disable-dev-shm-usage',...(process.env.CM_SOFTWARE_GL==='1'?['--use-gl=angle','--use-angle=swiftshader']:[])]}),ctx=await browser.newContext({offline:true,acceptDownloads:true});ctx.setDefaultTimeout(90000);
const report={browser:browser.version(),fileMode:true,windowsEdge104Verified:false,htmlSHA256:createHash('sha256').update(await fs.readFile(html)).digest('hex'),cases:[],realSamples:[],externalRequests:[],errors:[]};ctx.on('request',r=>{if(/^https?:/.test(r.url()))report.externalRequests.push(r.url());});
const stable=v=>JSON.parse(JSON.stringify(v,(k,v)=>['id','defendantId'].includes(k)?undefined:v));
cases.splice(0,cases.length,...cases.filter(c=>['reported','four-types','single','unknown-object'].includes(c.id)));
try{const p=await ctx.newPage(),old=await ctx.newPage();for(const[page,path]of[[p,html],[old,before]]){page.on('pageerror',e=>report.errors.push(e.message));await page.goto(pathToFileURL(path).href);await page.waitForFunction(()=>!!window.CM&&document.querySelector('#templateInfo').textContent.includes('최종 2페이지'));}
 const inputs=[];for(const[i,c]of cases.entries()){c.doc=historyDocument(c.h,c.n||2,c.laws);inputs.push({name:`2026고단${9400+i}.pdf`,mimeType:'application/pdf',buffer:await source(c.doc.pages.map(p=>p.text))});}
 await p.locator('#file').setInputFiles(inputs);await p.locator('[data-field=date]').first().fill('20261216');for(let i=0;i<inputs.length;i++)await p.locator('[data-field=time]').nth(i).fill('1000');await p.locator('#analyze').click();await p.waitForFunction(()=>!document.querySelector('#analyze').disabled,{}, {timeout:300000});const entries=await p.evaluate(()=>CM.getEntries());
 for(const[i,c]of cases.entries()){
  const e=entries[i],d=e.draft;assert.ok(e.generated,c.id);const current=await p.evaluate(i=>{const d=CM.getEntries()[i].draft;return{text:CM.criminalRecordText(d),glyphs:CM.disqualificationGlyphs(d),mandatory:CM.mandatoryGlyphs(d),detention:CM.detentionGlyphs(d.defendants)};},i);
  if(c.want!==undefined)assert.equal(current.text,c.want,c.id);assert.equal(current.glyphs.map(g=>g.text).join(''),c.glyphs,c.id);if(c.types)assert.deepEqual(d.judgmentRecords.map(e=>e.records.map(r=>r.type)),c.types);
  const prior=await old.evaluate(async data=>{const pdf=await CM.PDFInputService.fromBytes(new Uint8Array(data));try{return CM.IndictmentParser.parse(await CM.analyze(pdf));}finally{await pdf.destroy();}},Array.from(inputs[i].buffer));
  for(const field of ['defendants','prosecutor','filingDate'])assert.deepEqual(stable(d[field]),stable(prior[field]),c.id+' unchanged '+field);
  const priorInfo=await old.evaluate(d=>({text:CM.criminalRecordText(d),glyphs:CM.disqualificationGlyphs(d),mandatory:CM.mandatoryGlyphs(d),detention:CM.detentionGlyphs(d.defendants)}),prior);
  for(const field of ['mandatory','detention'])assert.deepEqual(current[field],priorInfo[field],c.id+' unchanged '+field);
  if(c.reproduced){assert.equal(priorInfo.text,c.want);assert.ok(prior.judgmentRecords[0].warnings.some(w=>w.includes('확정')));assert.deepEqual(d.judgmentRecords.map(e=>e.warnings),[[],[]]);}
  const pending=p.waitForEvent('download');await p.locator('.download-pdf').nth(i).click();const dl=await pending;assert.equal(dl.suggestedFilename(),`1000 2026고단${9400+i}.pdf`);await dl.saveAs(resolve(out,c.id+'-after.pdf'));
  const data=await old.evaluate(async({d,number})=>Array.from(await CM.MemoPDFRenderer.render(d,{caseNumber:number,firstHearing:{date:'20261216',time:'1000'}})),{d:prior,number:`2026고단${9400+i}`});await fs.writeFile(resolve(out,c.id+'-before.pdf'),Buffer.from(data));
  report.cases.push({id:c.id,text:current.text,beforeText:priorInfo.text,glyphs:c.glyphs,beforeGlyphs:priorInfo.glyphs.map(g=>g.text).join(''),same:!!c.same,records:d.judgmentRecords.map(e=>e.records.map(r=>r.type)),warnings:d.judgmentRecords.map(e=>e.warnings),beforeWarnings:prior.judgmentRecords.map(e=>e.warnings)});
 }
 assert.deepEqual(report.errors,[]);assert.deepEqual(report.externalRequests,[]);report.passed=true;
}finally{await fs.writeFile(resolve(out,'browser-report.json'),JSON.stringify(report,null,2));await browser.close();}
console.log(JSON.stringify({passed:report.passed,cases:report.cases.length}));
