import{chromium}from'playwright-core';import{PDFDocument}from'pdf-lib';import fontkit from'@pdf-lib/fontkit';import fs from'node:fs/promises';import{resolve}from'node:path';import{pathToFileURL}from'node:url';import{execFileSync}from'node:child_process';import{createHash}from'node:crypto';import assert from'node:assert/strict';
const root=resolve(import.meta.dirname,'..'),out=resolve(process.env.CM_PENDING_ARTIFACTS||'/workspace/pending-proof');await fs.mkdir(out,{recursive:true});const html=resolve(root,'distribution/CriminalMemo/CriminalMemo.html'),before=resolve(out,'before.html');await fs.writeFile(before,execFileSync('git',['show','1e53b12:windows/distribution/CriminalMemo/CriminalMemo.html'],{cwd:root,maxBuffer:32*1024*1024}));
const names=['김가상','이가상','박가상'];
const intro=i=>`피고인 ${names[i]}은 2025.2.3. 가상법원에서 징역 1년에 집행유예 2년을 선고받고 항소하여 가상법원에서 `;
const cases=[
{id:'appeal',history:intro(0)+'항소심 계속 중이다.',want:'1.후단경합가능성'},
{id:'supreme',history:intro(0)+'현재 상고심 재판이 계속되고 있다.',want:'1.후단경합가능성'},
{id:'no-date',history:'피고인 김가상은 항소심 계속 중이다.',want:'1.후단경합가능성'},
{id:'cross-page',history:intro(0)+'현재 항소심에 계\f열람복사용 다운로드일시 2026.12.15.\n속 중이다.',want:'1.후단경합가능성',cross:true},
{id:'first-only',n:2,history:intro(0)+'항소심 계속 중이다.',want:'1.피고인 김가상 후단경합가능성'},
{id:'second-only',n:2,history:intro(1)+'상고심 계속 중이다.',want:'1.피고인 이가상 후단경합가능성'},
{id:'three',n:3,history:intro(0)+'항소심 계속 중이다. '+intro(2)+'상고심 계속 중이다.',want:'1.피고인 김가상 후단경합가능성\n2.피고인 박가상 후단경합가능성'},
{id:'duplicate',history:intro(0)+'항소심 계속 중이다. '+intro(0)+'항소심 계속 중이다.',want:'1.후단경합가능성'},
{id:'withdrawn',history:intro(0)+'항소심 계속 중이다가 항소를 취하하였다.',want:''},
{id:'finalized',history:intro(0)+'항소심에서 판결이 확정되었다.',want:''},
{id:'dismissed',history:intro(0)+'상고가 기각되었다.',want:''},
{id:'body-only',history:'해당 전력 없음.',want:''},
{id:'combined',laws:'형법 제35조, 제39조 제1항',history:'피고인 김가상은 2025.1.2. 가상법원에서 징역 1년을 선고받고 2025.10.31. 위 판결이 확정되어 현재 집행유예 기간 중이다. 피고인 김가상은 2024.8.15. 그 형의 집행을 종료하였다. '+intro(0)+'항소심 계속 중이다.',wantTypes:['probation','concurrent','pendingConcurrent']},
{id:'special-layout',n:3,history:intro(1)+'상고심 계속 중이다.',want:'1.피고인 이가상 후단경합가능성',special:true},
];
function pagesFor(c){return ('가상지방검찰청\n2026.12.8.\n검사 최대역\nⅠ. 피고인 관련사항\n'+Array.from({length:c.n||1},(_,i)=>`피고인 ${names[i]} (840318-1******)\n죄명 절도\n적용법조 ${c.laws||'형법 제329조'}\n구속여부 ${c.special?(i===0?'구속':i===1?'불구속(형기종료예정일:2027.1.25.)':'불구속(별건구속 중)'):'불구속'}\n변호인 없음`).join('\n')+'\nⅡ. 공소사실\n[범죄전력]\n'+c.history+'\n[범죄사실]\n피고인은 항소심 계속 중이다.').split('\f');}
const fbytes=await fs.readFile(resolve(root,'vendor/NanumGothic-Regular.ttf'));
async function source(pages){const d=await PDFDocument.create();d.registerFontkit(fontkit);const font=await d.embedFont(fbytes);for(const text of pages){let page=d.addPage([595,842]),y=812;for(const line of text.split('\n')){let chunk='';for(const ch of line){if(font.widthOfTextAtSize(chunk+ch,8)>550){page.drawText(chunk,{x:20,y,size:8,font});y-=12;chunk='';if(y<25){page=d.addPage([595,842]);y=812;}}chunk+=ch;}page.drawText(chunk,{x:20,y,size:8,font});y-=12;if(y<25){page=d.addPage([595,842]);y=812;}}}return Buffer.from(await d.save());}
const browser=await chromium.launch({executablePath:process.env.CM_CHROMIUM||'/usr/bin/chromium',headless:true,args:['--disable-dev-shm-usage',...(process.env.CM_SOFTWARE_GL==='1'?['--use-gl=angle','--use-angle=swiftshader']:[])]}),ctx=await browser.newContext({offline:true,acceptDownloads:true});ctx.setDefaultTimeout(90000);
const report={browser:browser.version(),fileMode:true,windowsEdge104Verified:false,htmlSHA256:createHash('sha256').update(await fs.readFile(html)).digest('hex'),cases:[],realSamples:[],externalRequests:[],errors:[]};ctx.on('request',r=>{if(/^https?:/.test(r.url()))report.externalRequests.push(r.url());});
const stable=v=>JSON.parse(JSON.stringify(v,(k,v)=>['id','defendantId'].includes(k)?undefined:v));
try{const p=await ctx.newPage(),old=await ctx.newPage();for(const[page,path]of[[p,html],[old,before]]){page.on('pageerror',e=>report.errors.push(e.message));await page.goto(pathToFileURL(path).href);await page.waitForFunction(()=>!!window.CM&&document.querySelector('#templateInfo').textContent.includes('최종 2페이지'));}
 if(process.env.CM_PENDING_REAL_SOURCE)cases.push({id:'actual-sample',path:JSON.parse(await fs.readFile(process.env.CM_PENDING_REAL_SOURCE,'utf8')),want:'1.후단경합가능성',private:true});
 const inputs=[];for(const[i,c]of cases.entries())inputs.push({name:`2026고단${9600+i}.pdf`,mimeType:'application/pdf',buffer:c.path?await fs.readFile(c.path):await source(pagesFor(c))});
 await p.locator('#file').setInputFiles(inputs);await p.locator('[data-field=date]').first().fill('20261216');for(let i=0;i<inputs.length;i++)await p.locator('[data-field=time]').nth(i).fill('1000');await p.locator('#analyze').click();await p.waitForFunction(()=>!document.querySelector('#analyze').disabled,{}, {timeout:300000});const entries=await p.evaluate(()=>CM.getEntries());
 for(const[i,c]of cases.entries()){
  const e=entries[i],d=e.draft;assert.ok(e.generated,c.id);const current=await p.evaluate(i=>{const d=CM.getEntries()[i].draft;return{text:CM.criminalRecordText(d),glyphs:CM.disqualificationGlyphs(d),mandatory:CM.mandatoryGlyphs(d),detention:CM.detentionGlyphs(d.defendants)};},i);
  if(c.want!==undefined)assert.equal(current.text,c.want,c.id);const records=d.judgmentRecords.flatMap(e=>e.records);if(c.wantTypes)assert.deepEqual(records.map(r=>r.type),c.wantTypes);for(const r of records.filter(r=>r.type==='pendingConcurrent'))assert.ok(!('date'in r));if(c.cross)assert.deepEqual(records[0].evidence.pages,[1,2]);
  // Run the preserved parser on the same PDF extraction, including the private sample.
  const prior=await old.evaluate(async data=>{const pdf=await CM.PDFInputService.fromBytes(new Uint8Array(data));try{const extracted=await CM.analyze(pdf);return CM.IndictmentParser.parse(extracted);}finally{await pdf.destroy();}},Array.from(inputs[i].buffer));
  for(const field of ['defendants','prosecutor','filingDate','recidivism'])assert.deepEqual(stable(d[field]),stable(prior[field]),c.id+' unchanged '+field);
  const priorInfo=await old.evaluate(d=>({text:CM.criminalRecordText(d),glyphs:CM.disqualificationGlyphs(d),mandatory:CM.mandatoryGlyphs(d),detention:CM.detentionGlyphs(d.defendants)}),prior);
  for(const field of ['glyphs','mandatory','detention'])assert.deepEqual(current[field],priorInfo[field],c.id+' unchanged '+field);
  assert.deepEqual(stable(d.judgmentRecords.map(e=>({...e,records:e.records.filter(r=>r.type!=='pendingConcurrent')}))),stable(prior.judgmentRecords),c.id+' old records unchanged');
  const pending=p.waitForEvent('download');await p.locator('.download-pdf').nth(i).click();const dl=await pending;assert.equal(dl.suggestedFilename(),`1000 2026고단${9600+i}.pdf`);await dl.saveAs(resolve(out,c.id+'-after.pdf'));
  const data=await old.evaluate(async({d,number})=>Array.from(await CM.MemoPDFRenderer.render(d,{caseNumber:number,firstHearing:{date:'20261216',time:'1000'}})),{d:prior,number:`2026고단${9600+i}`});await fs.writeFile(resolve(out,c.id+'-before.pdf'),Buffer.from(data));
  const safe={id:c.id,recordTypes:records.map(r=>r.type),pendingCount:records.filter(r=>r.type==='pendingConcurrent').length,unchangedGlyphs:current.glyphs.map(g=>g.text).join(''),evidencePages:records.filter(r=>r.type==='pendingConcurrent').map(r=>r.evidence.pages),pages:2};
  if(c.private)report.realSamples.push({...safe,exactExpectedText:true});else report.cases.push({...safe,text:current.text,beforeText:priorInfo.text});
 }
 assert.deepEqual(report.errors,[]);assert.deepEqual(report.externalRequests,[]);report.passed=true;
}finally{await fs.writeFile(resolve(out,'browser-report.json'),JSON.stringify(report,null,2));await browser.close();}
console.log(JSON.stringify({passed:report.passed,cases:report.cases.length,actualSamples:report.realSamples.length}));
