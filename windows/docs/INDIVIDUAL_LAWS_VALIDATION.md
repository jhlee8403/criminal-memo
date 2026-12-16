# 피고인별 적용법조 귀속 개선

기준 `ad7c083`, 새 브랜치 `experiment/v1-individual-applicable-laws`. 기존 정상 브랜치는 보존했습니다.

## 원인과 변경

기존 후단경합 처리는 누범과 같은 법조 귀속 함수를 사용했습니다. 이 함수는 마지막 피고인의 법조가 공통 법조일 가능성을 고려하여, 다른 피고인의 법조가 빠지면 마지막 피고인의 명확한 법조도 보류할 수 있었습니다.

후단경합 경로를 `individual-laws.js`의 피고인 구역별 수집으로 교체했습니다. 각 피고인의 이름·번호가 확인된 구역에서만 적용법조를 수집하고, 다음 피고인 또는 다른 항목에서 종료합니다. `draft.defendants[i].charges`와 같은 피고인 객체에 `applicableLaws` 배열을 연결하고, `judgmentRecords[i].article39`에 판정·근거 위치·실패 원인을 보존합니다.

다른 피고인에게 법조가 없다는 이유로 정상 구역의 판정을 보류하지 않습니다. 공통 법조 배분, 법조 값 안에서 대상 피고인을 바꾸는 처리, 전체 피고인 필드의 완전성을 요구하는 분기는 후단경합에서 사용하지 않습니다. 명시적인 공통/전원/대상별 묶음 표기가 들어오면 비정상 입력으로 경고하며 여러 피고인에게 복사하지 않습니다.

판독 불명 이름, 피고인 표식 유실, 같은 구역의 중복 법조·반복 죄명 등 구역이 섞인 증거가 있으면 해당 법조를 임의 배정하지 않습니다. 구분이 명확한 다른 피고인의 법조는 계속 사용합니다.

**후단경합은 본인의 법조에 형법 제39조 제1항이 있고, 본인의 범죄전력에 확정일이 확인된 경우에만 출력합니다.**

요청대로 기존 누범 판정 경로와 그 호환 동작은 유지했습니다. 판결확정일 추출, 집유중, 기존 O/X/△ 우선순위, 죄명 파서·통합 출력은 변경하지 않았습니다. 이번 변경은 후단경합의 법조 수집·연결과 경고에 한정합니다.

## 수정 전후

가상 2인 사건에서 첫 피고인의 적용법조만 추출되지 않고, 두 번째 피고인의 `형법 제298조, 제39조 제1항`과 확정일이 명확한 경우:

| 항목 | ad7c083 | 수정 후 |
| --- | --- | --- |
| 첫 피고인 법조 | 판정불가 | 판정불가·경고 유지 |
| 두 번째 피고인 제39조 제1항 | 다른 피고인의 누락 때문에 판정불가 | 본인 법조로 확인 |
| 후단경합 출력 | 없음 | 두 번째 피고인의 후단경합만 출력 |

![수정 전](individual-laws/missing-first-before-records.png)

![수정 후](individual-laws/missing-first-records.png)

[3인 사건의 중간 법조 누락](individual-laws/missing-middle-records.png) · [2인 사건 첫 피고인만 해당](individual-laws/two-first-records.png) · [두 번째만 해당](individual-laws/two-second-records.png) · [3인 사건](individual-laws/three-records.png)

기존 누범·집유중·미해당 혼합 표시 `O△X`:

![혼합 표시 유지](individual-laws/mixed-marks.png)

[첫 페이지 전체](individual-laws/first-page.png) · [원본 그대로인 두 번째 페이지](individual-laws/second-page.png)

모든 공개 이미지는 개인정보 없는 가상 자료입니다.

## 검증

- 기존 단위 테스트 **458개 + 신규 23개 = 481개 통과**.
- 최종 단일 HTML 호환성 검사 **3개 통과**.
- 1·2·3·4명 피고인의 죄명/법조 배열, 제39조 제1항·확정일의 개별 귀속, 타 피고인 법조/확정일 혼입 방지, 구역 유실·판독 불명·중복 필드, 페이지 머리말과 여러 줄 법조를 검증했습니다.
- 기존 집유중·후단경합: 가상 19사례와 이전 실제 단일 피고인 샘플 2건, **수정 전후 40 PDF / 254검사 통과**. 실제 샘플의 확정일 `2025.10.31.` 및 집유중 페이지 경계 연결, 기존 O/X/△ 우선순위를 유지했습니다. 원본·개인정보 출력은 공개하지 않았습니다.
- 새 PDF 시험: 실제 공소장 파일 선택·일괄 분석·사건별 다운로드 **8사례 / 수정 전후 16 PDF / 62검사 통과**.
- 정상 입력은 첫 페이지 전체 픽셀이 `ad7c083`과 같습니다. 수정 효과가 있는 사건도 전과란 밖의 픽셀은 동일하며 O/X/△, 죄명·날짜·첫기일·다른 표시의 위치는 유지됩니다.
- 두 번째 페이지의 원본 내용·폰트·좌표·렌더링 픽셀을 비교했습니다. 최종 PDF는 모두 2페이지이며 전과 글씨는 빨강, 기존 전과란 안에 들어갑니다. 렌더링 이미지를 직접 확인했습니다.

[피고인별 반환값·브라우저 결과](individual-laws/browser-report.json) · [PDF 검사 결과](individual-laws/pdf-report.json) · [기존 전과 PDF 회귀](individual-laws/judgment-pdf-report.json)

최종 HTML SHA256: `6d4bb8757702744bf50531cd9fe1a791ba2c48d0324e15e13512008e09eb8f8f`.

## 범위와 한계

복수 피고인 적용법조의 실제 공소장 원본은 추가로 제공되지 않아 가상 문서로 재현했습니다. 판독 실패로 구역을 확인할 수 없는 경우에는 경고하며 보류합니다. 모든 실제 PDF 구조의 정확성을 보장하지 않습니다.

Linux Chromium 103에서 인터넷 없는 실제 `file://` 실행을 검증했습니다. 기존 Edge 104 빌드·폴리필, OCR, 원본 양식, 출력 좌표, UI, 저장 코드는 그대로입니다. 실제 회사 Windows Edge 104 및 회사 보안 정책은 직접 검증하지 않았습니다.

## 변경 파일 및 재현

`src/individual-laws.js`, `src/judgment-records.js`, `src/core.js`, `src/recidivism.js`의 문서 구역 전달 부분, 단위·브라우저·PDF 검증, 보고서와 배포 HTML/manifest를 갱신했습니다. 새 의존성은 없습니다. 기존 브라우저 비교 테스트는 신규 `applicableLaws` 속성을 제외한 기존 반환값을 계속 비교합니다.

```sh
npm test --prefix windows
npm run build --prefix windows
npm run test:built-compatibility --prefix windows
CM_CHROMIUM=/path/to/chromium CM_SOFTWARE_GL=1 CM_INDIVIDUAL_ARTIFACTS=/tmp/individual-laws-proof node windows/tests/individual-laws-browser.mjs
CM_INDIVIDUAL_ARTIFACTS=/tmp/individual-laws-proof python windows/scripts/verify_individual_laws.py
```
