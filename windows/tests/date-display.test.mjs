import test from 'node:test';import assert from 'node:assert/strict';
import {formatMemoDate} from '../src/date-display.js';
import {assessFirstHearing,normalizeHearingDate}from '../src/first-hearing.js';
import {recidivismText,recidivismGlyphs}from '../src/recidivism.js';
import {birthAssessment,mandatoryGlyphs,juryGlyphs}from '../src/core.js';
import {memoFilename}from '../src/batch.js';
for(const [input,expected]of [
 ['2026.12.08','2026.12.8.'],['2026.\n  12.\n    16.','2026.12.16.'],['2025.\n 1.\n   3.','2025.1.3.'],['2026-01-03','2026.1.3.'],['20260103','2026.1.3.'],['2026.01.03.','2026.1.3.'],['2026.1.3.','2026.1.3.'],['2024-02-29','2024.2.29.'],['2000-02-29','2000.2.29.']
])test('display date '+JSON.stringify(input),()=>{assert.equal(formatMemoDate(input),expected);assert.equal(formatMemoDate(expected),expected);});
for(const value of ['',null,undefined,'2025-02-29','1900-02-29','2026-13-01','2026-01-32','2026-11','판정불가'])test('unconfirmed/invalid date stays blank '+value,()=>assert.equal(formatMemoDate(value),''));
test('first hearing keeps ISO normalization, input values, time and filename rules',()=>{
 const first={date:'2026. 01. 03.',time:'1000'},snapshot=JSON.stringify(first);
 assert.equal(normalizeHearingDate(first.date),'2026-01-03');assert.equal(assessFirstHearing(first).text,'2026.1.3.\n10:00');assert.equal(memoFilename('2026고단1234',first),'1000 2026고단1234.pdf');assert.equal(JSON.stringify(first),snapshot);
});
test('display does not mutate stored dates or alter age/mandatory/jury/recidivism decisions',()=>{
 const person={id:'a',name:'김가상',birthDigits:'070103',birthCenturyDigit:'3',birthReview:false,detention:'released',charges:['특수상해'],chargesComplete:true,chargeAttribution:'confirmed'};
 const draft={filingDate:'2026-01-02',defendants:[person],recidivism:[{defendantId:'a',defendantName:'김가상',status:'yes',records:[{date:'2025-01-03',label:'집행종료',sourceOrder:0}]}]};
 const snapshot=JSON.stringify(draft),decisions=()=>JSON.stringify([birthAssessment(person,draft.filingDate),mandatoryGlyphs(draft),juryGlyphs(draft),recidivismGlyphs(draft)]),before=decisions();
 assert.equal(formatMemoDate(draft.filingDate),'2026.1.2.');assert.equal(recidivismText(draft),'1.누범: 2025.1.3. 집행종료');assert.equal(decisions(),before);assert.equal(JSON.stringify(draft),snapshot);assert.equal(birthAssessment(person,draft.filingDate).age,18);
});
