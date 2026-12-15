import test from'node:test';import assert from'node:assert/strict';import fs from'node:fs';import fontkit from'@pdf-lib/fontkit';
import {chargeCheckNotes,fitChargeCheckNotes,CHECK_NOTE_RECT}from'../src/charge-check-notes.js';
const draft=(...lists)=>({defendants:lists.map(charges=>({charges}))});
const first=['신상정보','공개고지','취업제한'];
for(const [title,want]of[
 ['강제추행',[...first,'수강이수']],['준강제추행',[...first,'수강이수']],['강제추행미수',[...first,'수강이수']],['아동에대한음행강요',first],['통신매체이용음란',first],['공연음란',['취업제한']],['마약류관리에관한법률위반(향정)',['몰수추징']],['강 제\n추 행',[...first,'수강이수']],['아동에 대한\n음행 강요',first],['통신 매체 이용 음란',first],['공연\n음란',['취업제한']],['마약류관리에관한법률위반 ( 향 정 )',['몰수추징']],['절도',[]],['향수',[]],['',[]]
])test('keyword rule '+JSON.stringify(title),()=>assert.deepEqual(chargeCheckNotes(draft([title])),want));
test('fixed word order and deduplication across people/charges',()=>{
 const d=draft(['향정','공연음란'],['강제추행','통신매체이용음란','강제추행'],['아동에대한음행강요','향정']);const before=JSON.stringify(d);
 assert.deepEqual(chargeCheckNotes(d),[...first,'수강이수','몰수추징']);assert.equal(JSON.stringify(d),before);assert.ok(!chargeCheckNotes(d).includes('공연음란'));
});
test('never search indictment body or join different title entries into a keyword',()=>{assert.deepEqual(chargeCheckNotes({...draft(['절도']),text:'강제추행 공연음란 향정'}),[]);assert.deepEqual(chargeCheckNotes(draft(['강제','추행'])),[]);assert.deepEqual(chargeCheckNotes(draft()),[]);});
test('existing unassigned common title can supply a case-level reminder without guessing an owner',()=>assert.deepEqual(chargeCheckNotes({...draft([],[]),unassignedCharges:['강제 추행']}),[...first,'수강이수']));
const font=fontkit.create(fs.readFileSync(new URL('../vendor/NanumGothic-Regular.ttf',import.meta.url)));
const measure=(text,size)=>font.layout(text).glyphs.reduce((n,g)=>n+g.advanceWidth,0)*size/font.unitsPerEm;
for(const words of [[],['취업제한'],['수강이수'],['몰수추징'],first,[...first,'수강이수'],[...first,'수강이수','몰수추징']])test('whole words left aligned and contained '+words.join('/'),()=>{
 const layout=fitChargeCheckNotes(words,measure),[x,y,w,h]=CHECK_NOTE_RECT;
 if(!words.length){assert.deepEqual(layout.lines,[]);return;}
 assert.ok(layout.fontSize>=8&&layout.fontSize<=11);assert.deepEqual(layout.lines.flatMap(l=>l.text.split(' ')),words);
 for(const l of layout.lines){assert.equal(l.x,x);assert.ok(measure(l.text,layout.fontSize)<=w);assert.ok(l.baseline-layout.fontSize>=y&&l.baseline<=y+h);}
 if(words.length===1)assert.equal(layout.fontSize,11);
});
