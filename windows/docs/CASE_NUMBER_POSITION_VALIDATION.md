# 사건번호 세로 위치 조정

기준 `44679e3`, 새 브랜치 `experiment/v1-case-number-position`. 원본 PDF와 기존 브랜치를 보존했다.

## 변경 수치

운영 코드 변경은 `windows/src/services.js`의 사건번호 박스 Y 좌표 한 곳뿐이다.

|항목|수정 전|수정 후|
|---|---:|---:|
|사건번호 박스 `[x,y,w,h]`|`[74,61,97,27]`|`[74,47.7,97,27]`|
|세로 이동|—|위로 **13.3pt** (약 4.69mm)|
|표준 11pt 사건번호의 첫 줄 기준선, 페이지 위 기준|72.0pt|58.7pt|
|표준 사건번호 실제 잉크 상단, 페이지 위 기준|약 62.92pt|약 49.58pt|
|사건번호 윗선→실제 잉크 상단|약 **19.04pt**|약 **5.71pt**|
|죄명 칸 윗선→실제 잉크 상단|약 6.32pt|약 6.32pt|
|피고인 칸 윗선→실제 잉크 상단|약 5.13pt|약 5.13pt|

원본 PDF의 벡터 테두리를 확인했다. 사건번호 칸의 상단선은 y=43.872pt, 죄명 입력부 상단선은 y=73.599pt, 피고인 입력부 상단선은 y=124.784pt다. 수정 후 사건번호 여백을 죄명·피고인 여백 사이 수준으로 맞췄다. 글자와 테두리는 겹치지 않는다.

폰트의 추상적인 bbox가 아니라, 원본 양식과 생성 PDF를 12배(864dpi) 렌더링해 추가된 실제 글자 잉크의 상단 픽셀을 측정했다. 표의 여백은 상단선 중심을 기준으로 동일하게 비교했다. 잉크 수치는 약 0.083pt 단위의 래스터 측정값이므로 반올림 오차가 있다. 실제 텍스트 기준선의 이동은 PDF 좌표로 정확히 -13.3pt다.

## 수정 전후 확대 이미지

수정 전: ![사건번호·죄명·피고인 여백 비교](case-number-position/standard-before-top.png)

수정 후: ![사건번호 위쪽 여백 조정](case-number-position/standard-after-top.png)

사건번호 칸 6배 확대: [수정 전](case-number-position/standard-before-case.png) · [수정 후](case-number-position/standard-after-case.png)

## 검증

- 기존 단위·회귀 테스트 **705개 통과**. 이전 버전의 렌더러 소스 동일성 검사는 허용한 Y 좌표 변경 하나만 보정하여 나머지 소스 보호를 유지했다.
- 최종 HTML 호환성 검사 **3개 통과**.
- Chromium 103의 오프라인 `file://`에서 기준/수정 HTML로 고단·고정·긴 사건번호 3사례를 생성했다. 전후 PDF **6개**, 검사 **55개 통과**. 같은 입력의 파서 반환값도 동일하다.
- 글꼴·크기·색상·글자·가로 기준점·줄바꿈 개수가 같고 모든 사건번호 줄이 정확히 13.3pt 위로 이동했다. 표준/고정 사건번호는 11pt, 긴 사건번호는 기존과 동일한 10.5pt·2줄이다. 글자 크기를 바꾸지 않았다.
- 세 사례 모두 실제 잉크 여백이 죄명/피고인과 비슷한 범위에 있고 사건번호 칸의 위·아래 테두리를 침범하지 않는다.
- 사건번호 칸 이외 첫 페이지의 픽셀이 기준과 완전히 동일하다. 따라서 다른 자동 기재 위치와 전과·구속·소년·국참·필요적국선 등의 표시가 그대로 유지됐다.
- 모든 PDF가 정확히 2페이지이고, 두 번째 페이지의 원본 내용·텍스트 좌표·픽셀이 동일하다.
- `services.js`에서 Y 좌표 변경을 되돌리면 기준 소스와 전체가 동일하며, 다른 모든 `src/*.js`도 기준과 바이트 단위로 동일하다. OCR·파서·추출·저장·날짜·법조문 판단은 변경하지 않았다.
- 실제 회사 Windows Edge 104에서는 직접 실행하지 않았다. 기존 Edge 104 legacy 빌드 및 오프라인 단일 HTML 구조를 유지하고 Chromium 103에서 외부 네트워크 요청·브라우저 오류가 없음을 확인했다.

[브라우저 결과](case-number-position/browser-report.json) · [좌표·여백 실측 결과](case-number-position/pdf-report.json) · [긴 사건번호](case-number-position/long-after-case.png) · [첫 페이지 전체](case-number-position/first-page.png) · [두 번째 페이지](case-number-position/second-page.png)

재현: `npm test`, `npm run build`, `npm run test:built-compatibility`; `CM_CASE_POSITION_OUT=<결과 폴더> node tests/case-number-position-browser.mjs`; 동일 결과 폴더로 `CM_CASE_POSITION_OUT=... python scripts/verify_case_number_position.py`. 필요한 경우 `CM_CHROMIUM`으로 브라우저 경로를 지정한다. 공개 이미지는 가상 이름·가상 사건 자료다.

최종 HTML SHA-256: `50b5b053804d9658fb8e07b00c8a272a169f35b0de146b25cb0fd28531c290ab`

원본 양식 SHA-256: `79e17a5375a286f23b383ae95752b0b8247c98b5b7d5d05396f1ba78b22d92df`
