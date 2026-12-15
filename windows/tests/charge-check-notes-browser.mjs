import {chromium}from'playwright-core';import {PDFDocument}from'pdf-lib';import fontkit from'@pdf-lib/fontkit';import fs from'node:fs/promises';import{resolve}from'node:path';import{pathToFileURL}from'node:url';import{execFileSync}from'node:child_process';import{createHash}from'node:crypto';import assert from'node:assert/strict';
const root=resolve(import.meta.dirname,'..'),out=resolve(process.env.CM_CHECK_ARTIFACTS||'/tmp/charge-check-proof');await fs.mkdir(out,{recursive:true});
const html=resolve(root,'distribution/CriminalMemo/CriminalMemo.html'),before=resolve(out,'before.html');await fs.writeFile(before,execFileSync('git',['show','b9fd707:windows/distribution/CriminalMemo/CriminalMemo.html'],{cwd:root,maxBuffer:32*1024*1024}));
const browser=await chromium.launch({executablePath:process.env.CM_CHROMIUM||'/usr/bin/chromium',headless:true,args:['--disable-dev-shm-usage',...(process.env.CM_SOFTWARE_GL==='1'?['--use-gl=angle','--use-angle=swiftshader']:[])]});const ctx=await browser.newContext({offline:true,acceptDownloads:true});
const report={browser:browser.version(),fileMode:true,windowsEdge104Verified:false,htmlSHA256:createHash('sha256').update(await fs.readFile(html)).digest('hex'),externalRequests:[],errors:[],cases:[],uploads:[]};ctx.on('request',r=>{if(/^https?:/.test(r.url()))report.externalRequests.push(r.url());});
const first=['신상정보','공개고지','취업제한'];
const cases=[
 {id:'assault',lists:[['강제추행']],want:[...first,'수강이수']},{id:'child',lists:[['아동에대한음행강요']],want:first},{id:'media',lists:[['통신매체이용음란']],want:first},
 {id:'public',lists:[['공연음란']],want:['취업제한']},{id:'drugs',lists:[['마약류관리에관한법률위반(향정)']],want:['몰수추징']},{id:'quasi',lists:[['준강제추행']],want:[...first,'수강이수']},
 {id:'spaces',lists:[['강 제\n추 행','마약류관리에관한법률위반(향 정)']],want:[...first,'수강이수','몰수추징']},
 {id:'all',lists:[['강제추행','공연음란','마약류관리에관한법률위반(향정)']],want:[...first,'수강이수','몰수추징']},
 {id:'multiple',lists:[['공연음란'],['향정'],['준강제추행']],want:[...first,'수강이수','몰수추징']},
 {id:'duplicates',lists:[['강제추행','공연음란'],['강제추행','통신매체이용음란']],want:[...first,'수강이수']},
 {id:'legacy-marks',lists:[['강제추행','공연음란','향정','폭행','모욕','특수상해']],want:[...first,'수강이수','몰수추징']},
 {id:'none',lists:[['절도']],want:[]},{id:'unassigned',lists:[[],[]],unassigned:['강제추행'],want:[...first,'수강이수']},
 ];
const person=(charges,i)=>({id:'fake-'+i,name:['김가상','이가상','박가상'][i],birthDigits:i?'840318':'080318',birthCenturyDigit:i?'1':'3',birthReview:false,detention:i?'released':'detained',charges,chargesComplete:!!charges.length,chargeAttribution:'confirmed',counsel:{status:'absentMissing',name:''}});
try{const p=await ctx.newPage(),old=await ctx.newPage();for(const[page,path]of[[p,html],[old,before]]){page.on('pageerror',e=>report.errors.push(e.message));await page.goto(pathToFileURL(path).href);await page.waitForFunction(()=>!!window.CM&&document.querySelector('#templateInfo').textContent.includes('최종 2페이지'));}
 for(const c of cases){const defs=c.lists.map(person),draft={prosecutor:'최가상',filingDate:'2026-12-08',defendants:defs,unassignedCharges:c.unassigned||[],warnings:[],recidivism:defs.map(p=>({defendantId:p.id,defendantName:p.name,status:'yes',records:[{date:'2025-01-03',label:'집행종료',sourceOrder:0}]}))};const snapshot=JSON.stringify(draft);
  for(const [label,page]of [['after',p],['before',old]]){const data=await page.evaluate(async draft=>Array.from(await CM.MemoPDFRenderer.render(draft,{caseNumber:'2026고단9900',firstHearing:{date:'20261216',time:'1000'}})),draft);await fs.writeFile(resolve(out,c.id+'-'+label+'.pdf'),Buffer.from(data));}
  assert.equal(JSON.stringify(draft),snapshot);report.cases.push({id:c.id,want:c.want});
 }
 // Actual PDF file selection, extraction, batch generation and individual downloads.
 const fontBytes=await fs.readFile(resolve(root,'vendor/NanumGothic-Regular.ttf'));
 async function source(charges){const text='가상지방검찰청\n2026.12.08.\n검사 최가상\nⅠ. 피고인 관련사항\n피고인 김가상 (080318-3******)\n죄명 '+charges+'\n적용법조 형법 제35조\n구속여부 구속\n변호인 없음\nⅡ. 공소사실\n[범죄전력]\n피고인은 2025.1.3. 그 형의 집행을 종료하였다.\n[범죄사실]\n본문에만 강제추행 공연음란 향정이 나오는 가상 문장';const d=await PDFDocument.create();d.registerFontkit(fontkit);const f=await d.embedFont(fontBytes),page=d.addPage([595,842]);text.split('\n').forEach((line,i)=>page.drawText(line,{x:20,y:810-i*17,size:8,font:f}));return Buffer.from(await d.save());}
 const inputs=[['all','강제추행, 공연음란, 마약류관리에관한법률위반(향정)',[...first,'수강이수','몰수추징']],['public','공연음란',['취업제한']],['spaces','강 제 추 행',[...first,'수강이수']],['none','절도',[]]];
 const files=[];for(const[i,[id,charges]]of inputs.entries())files.push({name:`2026고단${9800+i}.pdf`,mimeType:'application/pdf',buffer:await source(charges)});
 await p.locator('#file').setInputFiles(files);await p.locator('[data-field=date]').nth(0).fill('20261216');for(let i=0;i<files.length;i++)await p.locator('[data-field=time]').nth(i).fill('1000');await p.locator('#analyze').click();await p.waitForFunction(()=>!document.querySelector('#analyze').disabled,{}, {timeout:240000});
 const entries=await p.evaluate(()=>CM.getEntries());assert.ok(entries.every(e=>e.generated));
 for(const[i,[id,charges,want]]of inputs.entries()){assert.equal(entries[i].draft.filingDate,'2026-12-08');assert.equal(entries[i].draft.recidivism[0].records[0].date,'2025-01-03');const pending=p.waitForEvent('download');await p.locator('.download-pdf').nth(i).click();const download=await pending;assert.equal(download.suggestedFilename(),`1000 2026고단${9800+i}.pdf`);const file='upload-'+id+'.pdf';await download.saveAs(resolve(out,file));report.uploads.push({file,want});}
 assert.deepEqual(report.externalRequests,[]);assert.deepEqual(report.errors,[]);report.passed=true;
}finally{await fs.writeFile(resolve(out,'browser-report.json'),JSON.stringify(report,null,2));await browser.close();}
console.log(JSON.stringify({passed:report.passed,cases:report.cases.length,uploads:report.uploads.length}));
