# 죄명별 확인 문구 검증

기준 `b9fd707`, 새 브랜치 `experiment/v1-charge-check-notes`. 기존 브랜치와 원본 2페이지 양식을 보존했습니다.

## 적용한 최종 조건

이미 추출된 모든 피고인의 죄명과 귀속 미확정 공통 죄명을 대상으로, 공백·줄바꿈을 제거하고 포함 문자열을 검사합니다. 공소사실 본문은 검색하지 않고, 기존 죄명 데이터와 출력은 변경하지 않습니다.

| 포함 문자열 | 확인 문구 |
| --- | --- |
| 강제추행 / 아동에대한음행강요 / 통신매체이용음란 | 신상정보 공개고지 취업제한 |
| 공연음란 | 취업제한 |
| 강제추행 | 수강이수 추가 |
| 향정 | 몰수추징 |

네 글자 문구 단위로 중복을 제거하고 `신상정보 → 공개고지 → 취업제한 → 수강이수 → 몰수추징` 순서를 유지합니다. ‘공연음란’ 자체는 확인란에 출력하지 않습니다. 법적 명령의 필요 여부를 추가 판단하지 않는 확인용 문구입니다.

## 위치와 렌더링

원본 PDF를 렌더링하여 ‘몰수 환부 수강 이수’ 오른쪽의 왼쪽 빈칸을 측정했습니다. 좌상단 기준 pt 좌표는 `(390.510,484.270)~(478.063,532.577)`이며, 사방 4pt 여백을 둡니다. 오른쪽 빈칸은 변경하지 않습니다.

빨간색, 왼쪽 정렬로 출력하며 각 줄의 시작 x는 `394.510`입니다. 11pt부터 공간에 맞는 가장 큰 크기를 선택하고 네 글자 문구 단위로 줄바꿈합니다. 단독 문구는 11pt, 전체 다섯 문구는 9.5pt 세 줄로 들어갑니다.

![전체 조건: 세 줄, 왼쪽 정렬](charge-check-notes/all-notes.png)

![공연음란: 취업제한만 왼쪽 정렬](charge-check-notes/public-notes.png)

[첫 페이지 전체](charge-check-notes/first-page.png) · [변경 없는 두 번째 페이지](charge-check-notes/second-page.png) · [향정 단독](charge-check-notes/drugs-notes.png) · [해당 없음](charge-check-notes/none-notes.png)

수정 전후 동일 입력 PDF의 첫 페이지를 이미지로 비교했을 때 지정한 왼쪽 칸 밖의 변경 픽셀은 0입니다. 오른쪽 빈칸은 원본과 일치하며, 두 번째 페이지의 내용·폰트·좌표·렌더링 픽셀도 원본과 일치합니다. 빨간색, 단어 보존, 고정 시작 좌표 및 실제 글자 외곽의 칸 내부 배치를 검사하고 이미지를 직접 확인했습니다.

## 테스트 결과

- 단위·기존 회귀 테스트 **396개 통과**, 최종 HTML 호환성 검사 **3개 통과**.
- 신규 렌더링 13사례의 수정 전후 PDF, 실제 파일 선택·분석·다운로드 4건: **30 PDF / 221검사 통과**.
- 기존 브라우저 회귀 54 PDF와 양식 레이아웃 24 PDF: **912검사 통과**. OCR, 일괄 생성·저장 대체 동작, 기존 표시를 포함합니다.
- 누범 회귀 **30 PDF / 200검사 통과**. 기존 실제 샘플 2건의 종료일 `2025-10-31`, 가석방 경과일 `2025-09-24` 유지, 페이지 경계 연결 유지. 원본 개인정보 문서와 해당 출력은 저장소에 추가하지 않았습니다.
- 전과 15건/피고인 3명의 조밀한 출력 검사 통과.
- 기존 날짜 포맷·나이·누범·집유결격자·국참·필요적국선·반의사불벌·친고죄·파서·OCR·UI·양식·빌드 로직은 변경하지 않았습니다.

증거: [신규 브라우저 결과](charge-check-notes/browser-report.json), [PDF 결과](charge-check-notes/pdf-report.json), [기존 회귀](charge-check-notes/batch-save-form-pdf-report.json), [누범 회귀](charge-check-notes/recidivism-pdf-report.json).

최종 HTML SHA256: `3e05eb694eb07f964241f22b6d9de898778d8804323f6ae98d3ab88e3145c6b0`.

## 검증 범위

Linux Chromium 103에서 인터넷 없이 실제 `file://` 단일 HTML로 선택·분석·PDF 생성·다운로드를 검증했습니다. 기존 Edge 104 호환 빌드와 폴리필을 유지했습니다. 실제 회사 Windows Edge 104 및 회사 폴더 정책은 직접 검증하지 않았습니다. 죄명별 새 조건은 가상 자료로 시험했으며 모든 실제 공소장의 추출 정확도를 보장하지 않습니다.

## 변경 파일 및 재현

실행 코드: `src/charge-check-notes.js`와 `src/services.js`의 첫 페이지 추가 출력 부분. 테스트와 검증 스크립트, 보고서, 배포 HTML/manifest, Actions 배포 이름을 추가·갱신했습니다. 새 의존성은 없습니다.

```sh
npm test --prefix windows
npm run build --prefix windows
npm run test:built-compatibility --prefix windows
CM_CHROMIUM=/path/to/chromium CM_SOFTWARE_GL=1 CM_CHECK_ARTIFACTS=/tmp/check-notes-release node windows/tests/charge-check-notes-browser.mjs
CM_CHECK_ARTIFACTS=/tmp/check-notes-release python windows/scripts/verify_charge_check_notes.py
```
