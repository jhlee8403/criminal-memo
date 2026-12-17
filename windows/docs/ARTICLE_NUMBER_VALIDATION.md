# 누범·후단경합 적용법조를 조문 번호로 비교

기준 `a6fb2db`, 새 브랜치 `experiment/v1-article-number-matching`. 기존 정상 브랜치를 보존한다. 첨부 실제 PDF를 기준·수정 HTML에 직접 선택해 전후 메모 생성·개별 다운로드를 검증했다.

## 원인과 수정 범위

기존 `assessArticle35()`와 `assessArticle39()`는 적용법조 텍스트에서 법률명을 추적하고 현재 법률명이 정확히 `형법`일 때만 해당 조항을 인정했다. 실제 첨부의 `구 형법(…법률 제21231호…)`에서는 두 피고인의 제39조 제1항이 모두 미해당으로 반환됐다. 적용법조·피고인별 범죄전력·확정일은 존재했지만 전과란은 빈칸으로 생성됐다.

두 함수에서 법률명 추적을 제거했다. 공백·줄바꿈을 제거한 해당 피고인의 적용법조에서 조/가지번호를 읽어 비교한다.

- 제35조이며 가지번호가 없음 → 누범의 적용법조 조건 충족.
- 제39조이며 가지번호가 없고 바로 연결된 항이 제1항 → 후단경합의 적용법조 조건 충족.
- 법률명, 구법, 개정일·법률번호는 판단에 사용하지 않는다.
- 제350조·제135조·제35조의2, 제139조 제1항·제39조 제2항·제39조의2 제1항·제39조 제10항은 일치하지 않는다.
- 법률명 없이 다른 조문 번호만 정상적으로 추출됐으면 해당 조항 없음(`no`)으로 판단한다. 적용법조가 없거나 판독·적용 여부가 불명확하면 기존 `unknown` 및 필요한 경고를 유지한다.

운영 코드 변경은 `recidivism.js`의 `assessArticle35()`와 `judgment-records.js`의 `assessArticle39()` 두 함수뿐이다. 두 함수를 제외한 모듈 전체가 기준과 동일함을 테스트로 확인했다. 피고인별 적용법조 구역 추출, 범죄전력 분리·귀속, 날짜 연결, 기록 생성, 불필요한 날짜 경고 제거, PDF 렌더러 및 기존 표시 규칙은 변경하지 않았다.

기존에 법률명 일치를 요구하던 테스트 기대값은 이번 명시적 요구사항에 맞게 갱신했다. 예를 들어 다른 법률명이 있더라도 정확한 제35조 또는 제39조 제1항이면 조문 조건을 충족한다. 새로운 법률 해석·개정 이력 분석 기능은 추가하지 않았다.

## 실제 첨부 PDF의 전후 결과

공개 보고서에서는 두 피고인을 D1/D2로 표시한다. 원문, 실제 이름, 주민등록번호·주소, 원시 텍스트·진단 JSON, 실제 출력 PDF·이미지는 저장소 밖 비공개 폴더에만 보관했다.

|경로|D1/D2 제39조 제1항 판단|D1 전과|D2 전과|
|---|---|---|---|
|기준 HTML 텍스트 추출|no / no|없음|없음|
|기준 HTML 강제 OCR|no / no|없음|없음|
|수정 HTML 텍스트 추출|yes / yes|후단경합, 2025.10.13.확정|후단경합, 2025.10.17.확정|
|수정 HTML 강제 OCR|yes / yes|후단경합, 2025.10.13.확정|후단경합, 2025.10.17.확정|

수정 후 최종 PDF 텍스트는 원래 피고인 순서와 각자의 이름을 사용해 다음 두 항목으로 출력됐다. 빨간색·번호·날짜 표기를 검사했다.

```
1.피고인 [D1 이름] 후단경합: 2025.10.13.확정
2.피고인 [D2 이름] 후단경합: 2025.10.17.확정
```

선고일이나 다른 피고인의 확정일을 사용하지 않았다. PDF의 기존 자동 줄바꿈은 유지하므로 화면의 물리적인 줄 수와 논리적 전과 항목 수는 다를 수 있다. 출력 영역과 폰트·줄바꿈 코드를 변경하지 않았다.

## 검증 결과

- 전체 단위·회귀 **705개 통과**, 최종 HTML 호환성 **3개 통과**.
- 법률명 없음, 여러 조문 연속, 구 형법·개정 이력, 조문 내부 공백·줄바꿈, 유사 조문, 피고인별 독립 적용, 법조문이 본문에만 있는 경우, 적용법조 누락·판독 불명, 기존 네 전과 유형을 검사했다.
- 실제 PDF 1건을 기준/수정 × 텍스트/강제 OCR의 네 조합으로 분석·생성·다운로드했다. 실제 출력 PDF **4개, 검사 30개 통과**.
- 가상 공소장 6건을 기준/수정에서 분석했다. 전후 PDF **12개, 검사 65개 통과**. 구법·법률명 없는 제35조·제39조, 유사 조문 제외, 본문 조문 제외, 집유중·후단경합가능성 유지 등을 대조했다.
- 실제 결과는 전과란 이외의 첫 페이지 픽셀이 기준과 동일하다. 모든 PDF는 정확히 2페이지이며 두 번째 페이지의 원본 내용·좌표·픽셀이 동일하다.
- O/X/△ 색상·순서, 기존 단일 O 렌더링을 검사했다. 단일 큰 O의 글자 기준점이 잉크 영역 밖에 놓일 수 있어 새 PDF 검사기의 글자 선택 범위를 보완했다. 프로그램의 표시 방식은 변경하지 않았다.
- `core.js`, `individual-laws.js`, `history-subjects.js`, `pending-records.js`, `services.js`, `app.js`, `mark-layout.js`, `detention-layout.js`, `date-display.js`가 기준과 동일하다. 따라서 기존 구속여부 특수 표시·필요적국선·집유결격자·날짜·OCR·저장 구조를 유지한다.
- Chromium 103의 로컬 `file://` 오프라인에서 외부 네트워크 요청·브라우저 오류 없이 검증했다. 회사 Windows Edge 104에서는 직접 실행하지 못했다. 기존 Edge 104 legacy 빌드와 단일 HTML 내장 자산 구조는 유지한다.

[실제 자료 익명 실행 요약](article-number/actual-browser-report.json) · [실제 PDF 검사](article-number/actual-pdf-report.json) · [가상 자료 실행 결과](article-number/synthetic-browser-report.json) · [가상 자료 PDF 검사](article-number/synthetic-pdf-report.json)

## 공개 출력 비교

이미지는 가상 인명·가상 사건 자료이며 실제 개인정보 포함 출력물이 아니다.

기준: ![기준 빈 전과란](article-number/old-law-two-before.png)

수정 후: ![피고인별 확정일 두 항목](article-number/old-law-two-after.png)

법률명 없는 제35조: ![누범 출력](article-number/bare35-after.png)

[첫 페이지 전체](article-number/first-page.png) · [두 번째 페이지 원본 유지](article-number/second-page.png)

재현: `npm test`, `npm run build`, `npm run test:built-compatibility`. 실제 자료는 `CM_ARTICLE_REAL_SOURCE=<비공개 PDF 경로 JSON> node tests/article-number-real-browser.mjs`, `python scripts/verify_article_number_pdf.py`. 공개 가상 자료는 `node tests/article-number-synthetic-browser.mjs`, `python scripts/verify_article_number_synthetic.py`. 브라우저 실행에는 `CM_CHROMIUM`, 필요시 `CM_SOFTWARE_GL=1`을 지정한다.

최종 HTML SHA-256: `85b1971246238e71b748e84b2dffd9cedd404a29bf4fa4e6b86f89844f7cffcb`

원본 양식 SHA-256: `79e17a5375a286f23b383ae95752b0b8247c98b5b7d5d05396f1ba78b22d92df`
