import {chromium}from'playwright-core';import fs from'node:fs/promises';import{resolve}from'node:path';import{pathToFileURL}from'node:url';import assert from'node:assert/strict';
const root=resolve(import.meta.dirname,'..'),out=resolve(process.env.CM_RECID_ARTIFACTS||'/tmp/recidivism-output');await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CM_CHROMIUM||'/usr/bin/chromium',headless:true,args:['--disable-dev-shm-usage',...(process.env.CM_SOFTWARE_GL==='1'?['--use-gl=angle','--use-angle=swiftshader']:[])]});
try{const context=await browser.newContext({offline:true});const p=await context.newPage();await p.goto(pathToFileURL(resolve(root,'distribution/CriminalMemo/CriminalMemo.html')).href);await p.waitForFunction(()=>!!window.CM);
 const names=['김가상','이가상','박가상'];let text='가상지방검찰청\n2026.11.17.\n검사 최가상\nⅠ. 피고인 관련사항\n'+names.map(name=>`피고인 ${name} (840318-1******)\n죄명 절도\n적용법조 형법 제35조\n구속여부 불구속\n변호인 없음`).join('\n')+'\nⅡ. 공소사실\n[범죄전력]\n';
 for(const[i,name]of names.entries())for(let j=0;j<5;j++)text+=`피고인 ${name}은 ${2025-i}.${j+1}.1. 그 형의 집행을 종료하였다.\n`;
 text+='[범죄사실]';
 const d=await p.evaluate(text=>CM.IndictmentParser.parse({text,pages:[{text}],usedOCR:false}),text);
 assert.equal(d.recidivism.flatMap(e=>e.records).length,15);const seq=await p.evaluate(d=>CM.recidivismGlyphs(d).map(g=>g.text).join(''),d);assert.equal(seq,'OOO');
 for(const [label,draft]of [['after',d],['control',{...d,recidivism:undefined}]]){const data=await p.evaluate(async draft=>Array.from(await CM.MemoPDFRenderer.render(draft,{caseNumber:'2026고단9800',firstHearing:{date:'20261218',time:'1000'}})),draft);await fs.writeFile(resolve(out,'dense-'+label+'.pdf'),Buffer.from(data));}
 const recordText=await p.evaluate(d=>CM.recidivismText(d),d);const result={id:'dense',file:'dense-after.pdf',seq,recordCount:15,text:recordText,statuses:d.recidivism.map(e=>e.status)};await fs.writeFile(resolve(out,'layout-report.json'),JSON.stringify(result,null,2));console.log(JSON.stringify({passed:true,records:15,seq}));
}finally{await browser.close();}
