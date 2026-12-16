# 집유중·후단경합 전과와 피고인별 세모 표시

기준 `3c7a4c6`, 새 브랜치 `experiment/v1-probation-concurrent-records`. 기존 브랜치와 원본 2페이지 PDF는 보존했습니다.

## 판결확정일과 적용 조건

공통 판결확정일 추출기를 추가했습니다. 기존 범죄전력 구역·페이지 머리말 제거·피고인 귀속 처리를 재사용하고, 날짜와 긍정적인 판결 확정 표현의 연결을 확인합니다. 선고·입소·집행종료·가석방 등의 다른 사건을 거쳐 연결되는 날짜, 선택적인 날짜, 유효하지 않은 날짜, 부정·가정·전언은 확정일로 채우지 않습니다.

집유중은 같은 판결의 확정일과 현재 집행유예 기간 중이라는 긍정적인 문맥이 모두 확인될 때 출력합니다. 선고 사실만으로 표시하지 않습니다. 후단경합은 해당 피고인에게 귀속된 적용법조의 **형법 제39조 제1항**과 해당 피고인의 판결확정일이 확인될 때 출력합니다. 공소사실 본문에 언급된 법조는 사용하지 않습니다. 공백·줄바꿈·조사·어미 변형을 지원합니다.

기존 누범 데이터는 그대로 유지하고 새 전과는 `draft.judgmentRecords`에 유형, 날짜(ISO), 피고인 ID·이름, 근거 페이지·줄, 판결 구분 근거 및 경고를 별도로 보존합니다. 피고인·법조·확정일 귀속이 불명확하면 기재를 보류하고 경고합니다. 동일 유형·확정일·판결 근거의 반복은 제거하지만, 선고일·법원·죄명 등의 근거가 다른 판결과 다른 피고인의 전과는 합치지 않습니다.

## 실제 첨부 샘플 결과

| 자료 | 추출 결과 | 집유결격자 출력 |
| --- | --- | --- |
| 샘플공소장(집유중) | `1.집유중: 2025.10.31. 확정` | 빨간 윤곽 △ |
| 샘플공소장(후단경합) | `1.후단경합: 2025.10.31.확정` | 기존 검정 X, △ 없음 |

`2025.2.3.`은 선고일이므로 두 샘플 모두 전과란에 사용하지 않았습니다. 집유중 샘플의 ‘현재 집행 / 유예 기간 중이다’가 페이지 1~2에 걸쳐 있어도 같은 범죄전력으로 연결했습니다. 실제 PDF를 오프라인 HTML에서 선택하고 PDF.js 텍스트 추출·분석·메모 생성·사건별 다운로드를 시험했습니다. 실제 원본과 해당 출력 PDF·이미지는 저장소에 넣지 않았습니다.

이 두 샘플의 성공은 다른 모든 실제 공소장의 정확도를 보장하지 않습니다. 피고인 귀속이나 판결확정 문맥을 확인할 수 없는 유형은 자동 기재를 보류합니다.

## 표시 우선순위와 실제 좌표

각 피고인의 기존 누범 판정 O는 유지하고, O가 아닌 피고인에게 집유중 전과가 확인된 경우에만 △를 표시합니다. 나머지는 기존 X 또는 공백을 유지합니다. 집유중 전과 문구는 O 우선 표시인 경우에도 전과란에 남습니다. 후단경합만으로 △를 표시하지 않습니다.

원본을 직접 렌더링하고 측정한 ‘집유결격자’ 글자 영역은 좌상단 기준 pt 단위 `(111.299675,493.334290,49.892479,9.951874)`입니다. 기존 `54×12pt` 표시 영역과 동일한 피고인별 슬롯을 재사용합니다. △는 O와 같은 실제 외곽 크기·중심 위치를 사용하여 세 선으로 그리는 빨간색 투명 윤곽입니다. 한 명일 때는 글자 너비에 맞추고, 여러 명일 때는 피고인 순서와 빈칸을 유지하며 자동 축소합니다. 기존 O/X의 크기·색상·좌표 계산은 동일합니다.

전과는 기존 `(340,130,171,106)` 칸 안에 빨간색으로 출력하며 기존 자동 줄바꿈·글자 크기 조절을 유지합니다. 모든 날짜는 기존 `formatMemoDate()`를 통해 `YYYY.M.D.`로 표시합니다.

수정 전후 비교:

![기존 X](judgment-records/single-before-marks.png)

![집유중 △](judgment-records/single-triangle-marks.png)

![집유중 전과](judgment-records/single-triangle-records.png)

복수 피고인 대응:

| 첫 번째만 집유중: △X | 두 번째만 집유중: X△ |
| --- | --- |
| ![△X](judgment-records/first-triangle-marks.png) | ![X△](judgment-records/second-triangle-marks.png) |
| 전원 집유중: △△ | 누범·미해당·집유중: OX△ |
| ![△△](judgment-records/both-triangles-marks.png) | ![OX△](judgment-records/mixed-marks.png) |

[O 우선 표시](judgment-records/priority-marks.png) · [O 우선이어도 전과 모두 기재](judgment-records/priority-records.png) · [후단경합 전과](judgment-records/concurrent-records.png) · [많은 전과](judgment-records/dense-records.png)

[첫 페이지 전체](judgment-records/first-page.png) · [보존된 두 번째 페이지](judgment-records/second-page.png)

공개 이미지는 모두 가상 인명·가상 문서로 생성했습니다.

## 검증과 제한

- 단위·기존 회귀 **458개 통과**, 최종 단일 HTML 호환성 **3개 통과**.
- 새 기능: 가상 19사례와 실제 샘플 2건, 수정 전후 **40 PDF / 254검사 통과**. 완료된 사례와 나머지 사례를 나누어 검증했으며 실행 구분은 브라우저 보고서의 `executionRuns`에 기록했습니다.
- 기존 브라우저 54 PDF와 양식 24 PDF: **912검사 통과**. 일괄 생성·저장, 폴더 모의 쓰기 완료·충돌·실패 후 계속·다운로드 대체 및 OCR을 포함합니다.
- 기존 누범: 실제 원본 2건을 포함한 **30 PDF / 200검사 통과**, 15개 누범 전과·피고인 3명의 `OOO` 출력 유지.
- 기존 죄명별 확인 문구: **30 PDF / 221검사 통과**, 13가지 렌더링과 실제 업로드·분석·다운로드 4건 유지.
- 8개 판결의 집유중·후단경합과 누범을 합친 **17개 전과**가 기존 칸 안에 자동 축소되어 누락 없이 표시되는 것을 확인했습니다.

최종 HTML SHA256: `c5d68a3d6ebd41e593445809aa76461905624ba427aa79cef1fd72de153a2240`.

아래 JSON에 최종 HTML 해시와 PDF 검사 결과를 기록했습니다.

- [신규 브라우저·실제 샘플 결과](judgment-records/browser-report.json)
- [PDF 텍스트·색상·벡터·픽셀 검증](judgment-records/pdf-report.json)
- [기존 OCR·생성·저장·양식 회귀](judgment-records/batch-save-form-pdf-report.json)
- [기존 실제 누범 샘플 회귀](judgment-records/recidivism-pdf-report.json)
- [죄명별 확인 문구 회귀](judgment-records/check-notes-pdf-report.json)

PDF 검사는 새 전과란과 집유결격자 표시 영역 이외의 첫 페이지 픽셀이 `3c7a4c6` 결과와 같은지 비교합니다. 두 번째 페이지는 원본의 내용·폰트·좌표·렌더링 픽셀을 확인합니다. 빨간 윤곽 세모의 선 개수·채움 없음·좌표, 기존 빨간 O/검정 X의 순서·색상, 전과의 누락·날짜·번호·범위 및 다량 전과 자동 축소를 검사하고 렌더링 이미지를 직접 확인했습니다.

Linux Chromium 103의 실제 `file://`·오프라인 환경을 검증했습니다. 기존 Edge 104 빌드와 폴리필, OCR, 양식, 날짜 저장·나이 계산, 파서의 기존 항목 및 저장 코드는 유지합니다. 실제 회사 Windows Edge 104와 회사 폴더 정책은 직접 검증하지 않았습니다.

## 재현

```sh
npm test --prefix windows
npm run build --prefix windows
npm run test:built-compatibility --prefix windows
CM_CHROMIUM=/path/to/chromium CM_SOFTWARE_GL=1 CM_JUDGMENT_ARTIFACTS=/tmp/judgment-proof node windows/tests/judgment-records-browser.mjs
CM_JUDGMENT_ARTIFACTS=/tmp/judgment-proof python windows/scripts/verify_judgment_records.py
```

실제 샘플은 저장소 밖 경로 두 개를 JSON 배열로 보관하고 `CM_JUDGMENT_REAL_SOURCES=/private/paths.json CM_REQUIRE_REAL=1`을 지정합니다. 실제 원본·개인정보 출력은 공개 자료로 복사하지 않습니다.

## 변경 파일

- `src/judgment-records.js`: 공통 판결확정일, 집유중·후단경합 자료, 전과 통합 텍스트 및 표시 우선순위.
- `src/recidivism.js`: 기존 누범 판정은 유지하고 구역·법조 귀속·근거 위치 처리를 재사용할 수 있도록 분리.
- `src/core.js`, `src/app.js`: 새 전과·경고 연결 및 화면 미리보기.
- `src/services.js`, `src/mark-layout.js`: 기존 전과란 출력과 동일 슬롯의 투명 세모 벡터 출력.
- 단위·브라우저·PDF 검증 스크립트, 테스트 내부 모듈 경로 처리, 보고서·이미지, Actions 및 배포 HTML/manifest 갱신. 새 의존성은 없습니다.
