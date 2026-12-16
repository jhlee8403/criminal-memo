# 구속여부 수형·별건구속 표시 검증

기준 `3c5a481`, 새 브랜치 `experiment/v1-detention-special-status`. 기존 정상 브랜치와 원본 양식은 보존했습니다.

## 판정과 내부 데이터

`구속여부` 항목 값에 불구속과 형기종료가 확인되면 `X(수형)`, 불구속과 별건구속이 확인되면 `X(별건구속)`을 출력합니다. 두 문구 전체는 검정색입니다. 공백·줄바꿈·괄호·콜론·날짜 형식과 날짜 누락을 허용하며, 형기종료예정일을 추출·계산하거나 출력하지 않습니다. 날짜가 미정이거나 판독되지 않아도 유형과 불구속이 명확하면 날짜 때문에 보류하지 않습니다.

| 경우 | 내부 `detention` | `detentionDetail` | 메모 출력 |
| --- | --- | --- | --- |
| 일반 구속 | detained | null | 빨강 O |
| 일반 불구속 | released | null | 검정 X |
| 불구속 + 형기종료 | released | servingSentence | 검정 X(수형) |
| 불구속 + 별건구속 | released | otherCase | 검정 X(별건구속) |
| 두 유형 동시·상충·불명확 | unknown | null | 빈칸·기존 추출 경고 |

기존 `DetentionParser.parse()`는 상태 문자열 반환을 유지하며, `assess()`가 상태·세부 유형·필요한 경고 사유를 반환합니다. 피고인 객체에는 상태와 별도로 세부 유형 및 경고 사유를 보존합니다. 특수 유형을 일반 불구속보다 먼저 검사하고, 불구속·별건구속 안의 ‘구속’을 제거한 뒤 다른 구속 표기가 남는지 검사하여 상충을 보류합니다. 같은 피고인의 반복 항목도 함께 검증합니다.

검색 대상은 해당 피고인 구역의 `values("구속여부", lines)`뿐입니다. 범죄전력·범죄사실 본문을 검색하지 않습니다. 화면 텍스트 미리보기도 PDF와 같은 `detentionGlyphs()` 표시값을 사용합니다.

## 필요적국선

두 특수 유형 모두 내부적으로 `released`이므로 구속 사유에 따른 필요적국선 O를 만들지 않습니다. 성인·70세 미만·대상 죄명 없음이 확정된 경우 X이고, 70세 이상·소년·지정 죄명 등 다른 사유가 있으면 기존대로 O입니다. 필요적국선 판정 함수와 다른 판정 규칙은 변경하지 않았습니다.

혼합 4명 `O`, `X`, `X(수형)`, `X(별건구속)`의 필요적국선은 `OXXX`로 확인했습니다.

![필요적국선 OXXX](detention-special/mixed-mandatory.png)

## PDF 배치와 비교

일반 O/X만 있으면 기존 Courier 출력 경로를 그대로 사용합니다. 전후 전체 첫 페이지 픽셀 비교에서 위치·크기·간격·색상이 동일했습니다.

| 일반 OX 수정 전 | 일반 OX 수정 후 |
| --- | --- |
| ![전](detention-special/ordinary-OX-before-detention.png) | ![후](detention-special/ordinary-OX-detention.png) |

![수형](detention-special/serving-date-detention.png)

![별건구속](detention-special/other-date-detention.png)

![4명 혼합](detention-special/mixed-four-detention.png)

특수 문구가 있을 때만 기존 내장 NanumGothic으로 전환합니다. 각 피고인의 전체 문자열을 하나의 단위로 다루고, 원래 구속여부 출력 상자 `(537,48,25,22)` pt 안에 한 줄로 자동 맞춥니다. 단위 사이에는 글자 크기에 비례하는 간격을 둡니다. O는 빨강, 나머지 문자·괄호·한글은 검정입니다.

**가독성의 물리적 제한:** 출력 폭이 25pt이고 모든 문구를 한 줄에 넣어야 하므로 긴 문구가 많으면 작아집니다. 실제 크기는 단독 `X(수형)` 7.0293pt, 단독 `X(별건구속)` 4.4643pt, 두 특수 유형 2명 2.5773pt, 4명 혼합 2.0216pt였습니다. 누락·줄바꿈·칸 침범을 피하는 조건을 지켰으며, 혼합 다수 사건의 인쇄 가독성은 제한됩니다. 위 확대 이미지와 [첫 페이지 전체](detention-special/first-page.png)를 함께 검토해야 합니다. 원본 칸이나 다른 항목의 좌표를 임의로 넓히지 않았습니다.

일반 O/X는 단독·2명 14pt, 4명 10pt로 기존과 동일합니다.

새 유형을 인식하면서 기존 판정불가였던 구속 값과 필요적국선 판정이 확정되는 부분 이외에는 첫 페이지 픽셀이 기준 버전과 같습니다. 두 번째 페이지의 내용·폰트·좌표·렌더링 픽셀은 원본과 일치합니다. [보존된 두 번째 페이지](detention-special/second-page.png).

## 테스트 결과

- 기존 481개 + 새 47개 = **단위·회귀 테스트 528개 통과**.
- 최종 단일 HTML 호환성 검사 **3개 통과**.
- 가상 공소장 PDF 19건을 실제 파일 선택·일괄 분석·사건별 다운로드로 시험했습니다. 수정 전후 **38 PDF / 203검사 통과**.
- 기존 집유중·후단경합·누범 및 O/X/△: 가상 19사례와 이전 실제 단일 피고인 샘플 2건의 **40 PDF / 254검사 통과**. 실제 원본과 개인정보 출력은 저장소에 추가하지 않았습니다.
- 일반 구속·불구속, 두 특수 유형의 날짜·공백·괄호·줄바꿈·날짜 미정, 4명 혼합, 두 유형 동시·상충 경고, 본문 유사 문구 무시, 고정사건 항목 누락, 나이·죄명에 따른 필요적국선 유지 등을 검사했습니다.
- PDF의 전체 토큰·문자별 색상·한 줄 baseline·단위 사이 간격·원래 칸 내부 배치·필요적국선 실제 O/X·다른 영역의 픽셀 보존을 검사하고 렌더링 이미지를 직접 확인했습니다.

[파서·브라우저 결과](detention-special/browser-report.json) · [PDF 검사 및 실제 폰트 크기](detention-special/pdf-report.json) · [기존 전과 PDF 회귀](detention-special/judgment-pdf-report.json)

최종 HTML SHA256: `234791d3db37b8be2c87f9f41d36fa50e7e2678af3e2e08c82103f422dc2c4c8`.

## 검증 범위와 변경 파일

새 두 유형은 제공된 문구를 개인정보 없는 가상 PDF에 재현했습니다. 해당 유형이 들어 있는 실제 회사 공소장 원본은 이번에 제공되지 않아 검증하지 않았습니다. 모든 실제 PDF 구조의 정확성을 보장하지 않습니다. 실제 원본·개인정보 출력은 공개 자료에 추가하지 않습니다.

Linux Chromium 103의 실제 `file://`·오프라인 환경을 시험했습니다. 회사 Windows Edge 104 및 회사 보안 정책은 직접 시험하지 않았습니다. Edge 104 빌드·폴리필과 오프라인 단일 HTML을 유지하며 새 의존성은 없습니다.

수정 실행 코드는 `src/core.js`의 구속 상태/세부 유형, `src/detention-layout.js`, `src/services.js`의 특수 표시 분기, `src/app.js`의 표시값 연결입니다. 일반 O/X 분기의 기존 코드는 유지합니다. 테스트·보고서·Actions·배포 HTML/manifest를 갱신했습니다. 기존 브라우저 비교는 새 메타데이터 두 속성을 제외한 기존 반환값을 계속 검증합니다.

적용법조·누범·집유중·후단경합·다른 O/X/△·날짜·죄명별 확인 문구·저장·원본 양식·OCR 엔진의 코드는 변경하지 않았습니다.

```sh
npm test --prefix windows
npm run build --prefix windows
npm run test:built-compatibility --prefix windows
CM_CHROMIUM=/path/to/chromium CM_SOFTWARE_GL=1 CM_DETENTION_ARTIFACTS=/tmp/detention-proof node windows/tests/detention-special-browser.mjs
CM_DETENTION_ARTIFACTS=/tmp/detention-proof python windows/scripts/verify_detention_special.py
```
