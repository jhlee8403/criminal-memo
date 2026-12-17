import test from 'node:test';import assert from 'node:assert/strict';
import {assessArticle35,assessRecidivism,recidivismGlyphs,recidivismText}from '../src/recidivism.js';
import {IndictmentParser,mandatoryGlyphs,juryGlyphs,memoChargeLines}from '../src/core.js';
const people=n=>Array.from({length:n},(_,i)=>({id:'fake-'+i,name:['김가상','이가상','박가상'][i]}));
const assess=(law,history,peopleCount=1)=>{const defs=people(peopleCount);const text='가상검찰청\n'+defs.map((p,i)=>`피고인 ${p.name} (840318-1******)\n적용법조 ${Array.isArray(law)?law[i]:law}\n구속여부 불구속`).join('\n')+'\nⅡ. 공소사실\n[범죄전력]\n'+history+'\n[범죄사실]\n무관한 본문';return {defendants:defs,recidivism:assessRecidivism({text,pages:[{text}]},defs)};};
const sample1='피고인은 2025. 2. 3. 가상지방법원에서 가상죄로 징역 1년을 선고받고 2025. 10. 31. 가상교도소에서 그 형의 집행을 종료하였다.';
const sample2='피고인은 2024. 5. 26. 가상지방법원에서 가상죄로 징역 1년을 선고받고 그 형의 집행 중 2025. 5. 24. 가상교도소에서 가석방되어 2025. 9. 24. 가석방 기간을 경과하였다.';
const law='형법 제261조, 제260조 제1항, 제35조';
for(const value of ['형법 제35조','형법 제 35 조','형법 제35조 제1항','형법 제35조 제1항, 제2항',law,'형법 제261조,\n제35조'])test('article yes '+value,()=>assert.equal(assessArticle35(value),'yes'));
for(const value of ['형법 제135조','형법 제350조','형법 제35조의2','형법 제1350조'])test('article no '+value,()=>assert.equal(assessArticle35(value),'no'));
for(const value of ['','형법 제35조 적용되지 않음','형법 제35조, ...'])test('article uncertain '+value,()=>assert.equal(assessArticle35(value),'unknown'));
test('sample 1 excludes sentencing day',()=>{const d=assess(law,sample1);assert.equal(recidivismText(d),'1.누범: 2025.10.31. 집행종료');assert.equal(d.recidivism[0].records.length,1);});
test('sample 2 excludes sentence and parole release dates',()=>{assert.equal(recidivismText(assess(law,sample2)),'1.누범: 2025.9.24. 가석방 경과');});
for(const phrase of ['그 형의 집행을 종료하였다','형의 집행을 마쳤다','징역형의 집행을 종료하였다','그 형의\n집행을\n종료하였다','형의 집행을 모두 종료했다'])test('execution variant '+phrase,()=>assert.equal(assess(law,'피고인은 2025.10.31. '+phrase+'.').recidivism[0].status,'yes'));
for(const phrase of ['가석방 기간을 경과하였다','가석방기간이 경과하였다','가석방 기간이 지났다','가석방 기간이 만료되었다'])test('parole variant '+phrase,()=>assert.equal(assess(law,'피고인은 2025.9.24. '+phrase+'.').recidivism[0].records[0].date,'2025-09-24'));
for(const history of ['피고인은 2025.2.3. 징역 1년을 선고받고 그 형의 집행을 종료하였다.','피고인은 2025.5.24. 가석방되어 가석방 기간을 경과하였다.','피고인은 형의 집행을 종료하였다.','피고인은 2025.2.30. 그 형의 집행을 종료하였다.','피고인은 2025.10.30. 또는 2025.10.31. 그 형의 집행을 종료하였다.','피고인은 2025.10.31. 그 형의 집행을 종료하지 않았다.','피고인은 2025.10.31. 그 형의 집행을 종료하였다는 사실이 없다.','피고인은 2025.10.31. 가석방 기간 경과 예정이다.'])test('never guess date '+history,()=>{const d=assess(law,history);assert.equal(d.recidivism[0].status,'unknown');assert.equal(recidivismText(d),'');assert.ok(d.recidivism[0].warnings.length);});
test('missing 35 cannot be inferred from history',()=>{const d=assess('형법 제260조',sample1);assert.equal(d.recidivism[0].status,'no');assert.equal(recidivismText(d),'');assert.equal(recidivismGlyphs(d)[0].text,'X');});
test('end phrase and split date cross pages; metadata not an end date',()=>{
 const defs=people(1),pages=[{text:'피고인 김가상\n적용법조 형법 제35조\nⅡ. 공소사실\n[범죄전력]\n피고인은 2025.9.'},{text:'열람복사용 다운로드일시: 2026.12.15.\n가상법원 제출일시: 2026.11.20.\n24. 가석방 기간을 경과하였다.\n[범죄사실]'}];
 const d={defendants:defs,recidivism:assessRecidivism({pages,text:pages.map(p=>p.text).join('\n')},defs)};assert.equal(recidivismText(d),'1.누범: 2025.9.24. 가석방 경과');assert.deepEqual(d.recidivism[0].records[0].evidence.pages,[1,2]);
});
for(const [laws,want]of [[[law,law],'OO'],[[law,'형법 제260조'],'OX'],[['형법 제260조',law],'XO'],[['형법 제260조','형법 제260조'],'XX']])test('per person '+want,()=>{
 const d=assess(laws,'피고인 김가상은 2025.10.31. 그 형의 집행을 종료하였다. 피고인 이가상은 2025.9.24. 가석방 기간이 경과하였다.',2);assert.equal(recidivismGlyphs(d).map(g=>g.text).join(''),want);assert.ok(recidivismGlyphs(d).every(g=>g.color===(g.text==='O'?'red':'black')));
});
test('numbered owners, three defendants and unknown slot',()=>{const d=assess([law,law,'형법 제260조'],'피고인 1은 2025.10.31. 그 형의 집행을 종료하였다. 피고인 2는 종료일을 확인할 수 없다.',3);assert.equal(recidivismGlyphs(d).map(g=>g.text).join(''),'O X');assert.equal(d.recidivism[1].status,'unknown');});
test('shared law without allocation is not assigned to last person',()=>{
 const defs=people(2),text='피고인 김가상\n피고인 이가상\n적용법조 형법 제35조\nⅡ. 공소사실\n[범죄전력]\n피고인 김가상은 2025.10.31. 그 형의 집행을 종료하였다.';
 assert.deepEqual(assessRecidivism({text},defs).map(r=>r.status),['unknown','unknown']);
});
test('explicit common legal scopes and mixed history use only own evidence',()=>{
 const defs=people(2),text='피고인 김가상\n피고인 이가상\n적용법조 김가상: 형법 제35조\n이가상: 형법 제260조\nⅡ. 공소사실\n[범죄전력]\n피고인 김가상은 2025.10.31. 그 형의 집행을 종료하였다. 피고인 이가상은 2025.9.24. 가석방 기간이 경과하였다.';
 assert.deepEqual(assessRecidivism({text},defs).map(r=>r.status),['yes','no']);
});
test('ambiguous shared history never becomes the last named person',()=>{for(const h of ['피고인은 2025.10.31. 그 형의 집행을 종료하였다.','피고인 김가상과 피고인 이가상은 2025.10.31. 그 형의 집행을 종료하였다.'])assert.deepEqual(assess(law,h,2).recidivism.map(r=>r.status),['unknown','unknown']);});
test('deduplication, multiple records and source order',()=>{const d=assess(law,'피고인 이가상은 2025.9.24. 가석방 기간이 경과하였다. 피고인 김가상은 2025.10.31. 그 형의 집행을 종료하였다. 피고인 김가상은 2024.8.15. 그 형의 집행을 마쳤다. 피고인 김가상은 2024.8.15. 그 형의 집행을 마쳤다.',2);assert.equal(recidivismText(d),'1.피고인 이가상 누범: 2025.9.24. 가석방 경과\n2.피고인 김가상 누범: 2025.10.31. 집행종료\n3.피고인 김가상 누범: 2024.8.15. 집행종료');});
test('outside history section is excluded and original classifiers preserved',()=>{const text='가상지방검찰청\n2026.11.17.\n검사 최가상\nⅠ. 피고인 관련사항\n피고인 김가상 (840318-1******)\n죄명 특수상해, 절도\n적용법조 형법 제35조\n구속여부 불구속\n변호인 없음\nⅡ. 공소사실\n[범죄전력]\n종료일 불명\n[범죄사실]\n피고인 김가상\n2025.10.31. 그 형의 집행을 종료하였다.';const d=IndictmentParser.parse({text,pages:[{text}],usedOCR:false});assert.equal(d.recidivism[0].status,'unknown');assert.equal(mandatoryGlyphs(d)[0].text,'X');assert.equal(juryGlyphs(d)[0].text,'O');assert.deepEqual(memoChargeLines(d),['특수상해','절도']);});
test('PDF font Roman numeral alias still identifies the body by its title',()=>{const defs=people(1),text='피고인 김가상\n적용법조 형법 제35조\nⅠ. 공소사실\n[범죄전력]\n'+sample1;assert.equal(assessRecidivism({text},defs)[0].records[0].date,'2025-10-31');});
test('explicit law for all and numbered history remain separate',()=>{const defs=people(2),text='피고인 김가상\n피고인 이가상\n적용법조 피고인 전원: 형법 제35조\nⅡ. 공소사실\n[범죄전력]\n피고인 1은 2025.10.31. 그 형의 집행을 종료하였다. 피고인 2는 2025.9.24. 가석방 기간을 경과하였다.';assert.deepEqual(assessRecidivism({text},defs).map(r=>r.status),['yes','yes']);});
for(const date of ['2025-10-31','2025년 10월 31일','2025/10/31'])test('date grammar '+date,()=>assert.equal(assess(law,'피고인은 '+date+' 그 형의 집행을 종료하였다.').recidivism[0].records[0].date,'2025-10-31'));
test('inline next heading is outside criminal history',()=>{const d=assess(law,'종료일 미상\n[범죄사실] 피고인은 2025.10.31. 그 형의 집행을 종료하였다.');assert.equal(d.recidivism[0].status,'unknown');});
test('record ownership follows IDs when presentation order changes',()=>{const d=assess([law,'형법 제260조'],'피고인 김가상은 2025.10.31. 그 형의 집행을 종료하였다.',2);d.defendants.reverse();assert.equal(recidivismGlyphs(d).map(g=>g.text).join(''),'XO');});
test('an unrecognized law-scope label never inherits the previous defendant',()=>{const defs=people(2),text='피고인 김가상\n피고인 이가상\n적용법조 김가상: 형법 제260조\n알수없는대상: 형법 제35조\n이가상: 형법 제260조\nⅡ. 공소사실\n[범죄전력]\n피고인 김가상은 2025.10.31. 그 형의 집행을 종료하였다.';const r=assessRecidivism({text},defs);assert.ok(r.every(e=>e.status!=='yes'));assert.ok(r.every(e=>e.article35.state==='unknown'));});
test('unknown explicit defendant in a local law is not treated as its section owner',()=>{const defs=people(1),text='피고인 김가상\n적용법조 피고인 불명자: 형법 제35조\nⅡ. 공소사실\n[범죄전력]\n'+sample1;assert.equal(assessRecidivism({text},defs)[0].status,'unknown');});
test('unknown history headers do not inherit the previous defendant',()=>{const d=assess(law,'피고인 김가상\n2025.10.31. 그 형의 집행을 종료하였다.\n피고인 불명자\n피고인은 2024.8.15. 그 형의 집행을 종료하였다.',2);assert.equal(d.recidivism[0].records.length,1);assert.equal(d.recidivism[1].status,'unknown');});
test('empty field label before explicitly scoped laws does not destroy confirmed negatives',()=>{const defs=people(2),text='피고인 김가상\n피고인 이가상\n적용법조\n김가상: 형법 제260조\n이가상: 형법 제35조\nⅡ. 공소사실\n[범죄전력]\n피고인 이가상은 2025.10.31. 그 형의 집행을 종료하였다.';assert.deepEqual(assessRecidivism({text},defs).map(e=>e.status),['no','yes']);});
for(const ending of ['종료하였다고 주장하였다','종료하였다면 가정에 따른 것이다','종료하였다는 소문이 있다'])test('indirect or conditional completion is not confirmed '+ending,()=>{const d=assess(law,'피고인은 2025.10.31. 그 형의 집행을 '+ending+'.');assert.equal(d.recidivism[0].status,'unknown');assert.equal(recidivismText(d),'');});

for(const value of ['제35조','형사소송법 제35조','형법 제260조, 도로교통법 제35조'])test('article number independent of law '+value,()=>assert.equal(assessArticle35(value),'yes'));
