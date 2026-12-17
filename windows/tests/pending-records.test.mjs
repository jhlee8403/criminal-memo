import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {execFileSync} from 'node:child_process';
import {IndictmentParser,criminalRecordText,disqualificationGlyphs,mandatoryGlyphs} from '../src/core.js';
const names=['김가상','이가상','박가상'];
function draft(h,l=h.map(()=>'형법 제329조')){const header='가상지방검찰청\n2026.12.8.\n검사 최대역\nⅠ. 피고인 관련사항\n'+h.map((_,i)=>`피고인 ${names[i]} (840318-1******)\n죄명 절도\n적용법조 ${l[i]}\n구속여부 불구속\n변호인 없음`).join('\n')+'\nⅡ. 공소사실\n[범죄전력]\n';const pages=(header+h.map((s,i)=>s.replaceAll('{피고인}',`피고인 ${names[i]}은`)).join('\n')+'\n[범죄사실]\n피고인은 항소심 계속 중이다.').split('\f').map(text=>({text}));return IndictmentParser.parse({text:pages.map(p=>p.text).join('\n'),pages,usedOCR:false});}
const record='{피고인} 2025.2.3. 가상법원에서 징역 1년에 집행유예 2년을 선고받고 항소하여 가상법원에서 ';
const positive=['항소심 계속 중이다','항소심 계속중이다','항소심 재판이 계속 중이다','항소심에 계속 중이다','현재 항소심이 계속 중이다','항소심 재판이 계속되고 있다','상고심 계속 중이다','상고심 재판이 계속중이다','현재 상고심에 계속 중이다','상고심 재판이 계속되고 있다','항 소 심 재 판 이 계 속 중 이 다','항소심 재판이 현재 계속 중에 있다','상고심 사건이 아직 계속되고 있다','항소심 재판이 계속 중인 상태이다'];
for(const phrase of positive)test('pending '+phrase,()=>{const d=draft([record+phrase+'.']);assert.equal(criminalRecordText(d),'1.후단경합가능성');assert.equal(disqualificationGlyphs(d)[0].text,'X');assert.equal(mandatoryGlyphs(d)[0].text,'X');assert.ok(!('date'in d.judgmentRecords[0].records[0]));});
for(const phrase of ['항소심에서 판결이 확정되었다','항소를 취하하였다','상고가 기각되었다','항소심 계속 중이지 않다','항소심 계속 중이었다','항소심 계속 중이다가 항소를 취하하였다','항소심 계속 중이라고 주장하였다','항소심 계속 중이다는 소문이다','항소심이 계속될 예정이다','항소심 계속 중이다면 가정이다','상고심 재판이 계속되고 있다고 주장하였다'])test('not pending '+phrase,()=>assert.equal(criminalRecordText(draft([record+phrase+'.'])),''));
test('no date or article39',()=>assert.equal(criminalRecordText(draft(['{피고인} 상고심 계속 중이다.'])),'1.후단경합가능성'));
test('cross-page evidence',()=>{const d=draft([record+'항소심 재판이 계\f열람복사용 다운로드일시 2026.12.15.\n속 중이다.']);assert.equal(criminalRecordText(d),'1.후단경합가능성');assert.deepEqual(d.judgmentRecords[0].records[0].evidence.pages,[1,2]);});
for(const n of [2,3])for(let o=0;o<n;o++)test(`owner ${n}/${o}`,()=>{const h=Array.from({length:n},(_,i)=>i===o?record+'상고심 계속 중이다.':'{피고인} 해당 전력 없음.');const d=draft(h);assert.deepEqual(d.judgmentRecords.map(e=>e.records.length),h.map((_,i)=>i===o?1:0));assert.equal(criminalRecordText(d),`1.피고인 ${names[o]} 후단경합가능성`);});
test('ambiguous owner warns',()=>{const d=draft(['피고인들은 항소심 계속 중이다.','해당 전력 없음.']);assert.equal(criminalRecordText(d),'');assert.ok(d.judgmentRecords.every(e=>e.warnings.some(w=>w.includes('후단경합가능성'))));});
test('numbered owner',()=>assert.equal(criminalRecordText(draft(['피고인 2는 항소심 계속 중이다.',''])),'1.피고인 이가상 후단경합가능성'));
test('repeat same record',()=>{const h=record+'항소심 계속 중이다.';assert.equal(criminalRecordText(draft([h+' '+h])),'1.후단경합가능성');});
test('repeat assertion',()=>assert.equal(criminalRecordText(draft([record+'항소심 계속 중이며 상고심 계속 중이다.'])),'1.후단경합가능성'));
test('distinct judgments',()=>{const h=record+'항소심 계속 중이다.';assert.equal(draft([h+' '+h.replace('2025.2.3.','2024.1.2.')]).judgmentRecords[0].records.length,2);});
test('body excluded',()=>assert.equal(criminalRecordText(draft(['해당 전력 없음.'])),''));
test('unknown named owner',()=>assert.equal(criminalRecordText(draft(['피고인 정가상은 상고심 계속 중이다.'])),''));
test('coexist and old O',()=>{const h='{피고인} 2025.2.3. 징역 1년에 집행유예 2년을 선고받고 2025.10.31. 위 판결이 확정되어 현재 집행유예 기간 중이다. {피고인} 2024.8.15. 그 형의 집행을 종료하였다. '+record+'항소심 계속 중이다.';const d=draft([h],['형법 제35조, 제39조 제1항']);assert.deepEqual(d.judgmentRecords[0].records.map(r=>r.type),['probation','concurrent','pendingConcurrent']);assert.equal(disqualificationGlyphs(d)[0].text,'O');assert.equal(criminalRecordText(d),'1.누범: 2024.8.15. 집행종료\n2.집유중: 2025.10.31. 확정\n3.후단경합: 2025.10.31.확정\n4.후단경합가능성');});
test('old triangle',()=>{const d=draft(['{피고인} 2025.2.3. 징役 1년을 선고받고 2025.10.31. 위 판결이 확정되어 현재 집행유예 기간 중이다. '+record+'상고심 계속 중이다.']);assert.equal(disqualificationGlyphs(d)[0].text,'△');});
for(const path of ['src/core.js','src/detention-layout.js','src/services.js','src/mark-layout.js','src/individual-laws.js','src/date-display.js','src/app.js'])test('unchanged '+path,()=>assert.equal(fs.readFileSync(new URL('../'+path,import.meta.url),'utf8'),execFileSync('git',['show','1e53b12:windows/'+path],{encoding:'utf8'})));

for(const phrase of ['항소심 계속 중이다. 이후 항소를 취하하였다.','상고심 계속 중이다. 이후 판결이 확정되었다.','과거 항소심 계속 중이다.'])test('resolved or historical '+phrase,()=>assert.equal(criminalRecordText(draft([record+phrase])),''));
test('recidivism source only adds exports',()=>assert.equal(fs.readFileSync(new URL('../src/recidivism.js',import.meta.url),'utf8').split('\n// Read-only boundary helpers')[0],execFileSync('git',['show','1e53b12:windows/src/recidivism.js'],{encoding:'utf8'})));

test('different wording repeats same pending judgment',()=>assert.equal(criminalRecordText(draft([record+'현재 항소심 계속 중이다. 현재 항소심 재판이 계속되고 있다.'])),'1.후단경합가능성'));
test('neutral court and adverb inserted between stage and current predicate',()=>assert.equal(criminalRecordText(draft([record+'항소심 재판이 가상지방법원에서 아직 계속 중이다.'])),'1.후단경합가능성'));
test('multiple history headings keep defendants separate',()=>{const h=['피고인 1\n{피고인} 항소심 계속 중이다.\n[범죄사실]\n무관한 본문.\n피고인 2\n[범죄전력]\n{피고인} 해당 전력 없음.',''];assert.equal(criminalRecordText(draft(h)),'1.피고인 김가상 후단경합가능성');});

for(const heading of ['범죄사실','1. 범죄사실','가. 범죄사실'])test('unbracketed body boundary '+heading,()=>assert.equal(criminalRecordText(draft(['전력 없음.\n'+heading+'\n피고인 김가상은 상고심 계속 중이다.'])),''));
