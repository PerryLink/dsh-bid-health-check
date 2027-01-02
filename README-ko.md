# dsh-bid-health-check

[简体中文](README.md) · [繁體中文](README-zh-TW.md) · [English](README-en.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

`RequirementsPack`과 입찰서 `.docx`를 읽어 결정론적 최장 공통 부분 문자열(LCS) 매칭으로 각 요구사항을 `responded`, `weak`, `not-located`, `blockedByPack`으로 분류해 누락 및 취약 응답 문단을 빠르게 찾아냅니다.

![dsh-bid-health-check 도구 카드](docs/assets/dsh-bid-health-check-tool-card-2026-12-13.png)

## 개요

`dsh-bid-health-check`는 입찰 작성자와 제안서 검토자를 위한 DeepSeek Harness(DSH) 로컬 읽기 전용 플러그인입니다. `dsh-tender-requirements`가 생성한 `RequirementsPack`을 `dsh-table-ingest`로 추출한 `.docx` 본문 문단과 대조하여, "위치 미확인(`not-located`)"과 "미작성"을 명확히 구분하면서 응답 현황을 보고합니다.

## 빠른 시작

### 1. 플러그인 설치

```bash
dsh plugin --profile <name> add dsh-bid-health-check
```

### 2. 내장 샘플로 실행

DeepSeek Harness 대화창에 다음을 입력합니다:

> 用自带样例跑一次投标响应定位，告诉我多少条要求定位到了、多少条可疑、多少条定位不到。

또는 저장소의 빠른 검증 스크립트를 실행합니다:

```bash
node samples/quickstart/run.mjs --check
```

`samples/quickstart/input/bid-sample.docx`와 `samples/quickstart/input/pack.json`을 읽어 `responded`, `weak`, `not-located`, `blockedByPack` 통계를 출력합니다.

![dsh-bid-health-check 빠른 시작 예시](docs/assets/quickstart.png)

## 핵심 기능

- **3단계 위치 분류 + 팩 차단 항목 전달**: 각 요구사항을 `responded`, `weak`, `not-located`로 분류하며, 입찰공고 측 미해결 Queue-C 조항은 입찰자에게 불이익 없이 `blockedByPack`으로 전달합니다.
- **오탐 방지 어휘 임계값**: 제목과 본문 문단의 LCS가 5자 이상이면 매칭(동점 시 더 긴 문단 우선), 4자 미만이면 원문 `quote`로 폴백(6자 이상 시 `weak` 상한), 짧은 제목(구두점 없는 12자 이하)과 실격 조항(`reject-clause`)도 `weak` 상한을 적용합니다.
- **정직한 `not-located` 보고**: 미확인 항목을 별도로 묶고 표·첨부·스캔 이미지·다른 표현에 있을 수 있음을 명시합니다.
- **빈 팩 보호**: `items`가 비어 있는 `RequirementsPack`은 거짓 통과 대신 오류로 거부합니다.

## 작동 방식

네트워크나 외부 LLM 호출 없이 오프라인으로 실행되며, `dsh-table-ingest`로 `.docx` 문단을 추출해 LCS를 계산하고 상한 규칙을 적용한 뒤 문단 번호, 앞 200자 발췌, 중첩 길이가 포함된 보고서를 반환합니다.

![dsh-bid-health-check 워크플로](docs/assets/dsh-bid-health-check-flow-v5-light.svg)

## 명령어, 도구 및 UI

| 도구 이름 | 위험 등급 | 역할 |
|---|---|---|
| `bid_health_check` | R0(읽기 전용) | `RequirementsPack`(`pack`)과 입찰서 `.docx`(`file`)를 비교해 3단계 위치 보고서 반환 |

임계값, 상태 정의 및 설정 키는 [docs/configuration.md](docs/configuration.md)를 참조하세요.

## 설정

`cordis.patch.yml`에서 조정 가능한 유일한 런타임 키는 `timeoutMs`(기본값 `120000` ms)입니다. 내장 `rules/bid-health-check.yaml`(`rules: []`)은 내부적으로 로드됩니다. 자세한 내용은 [docs/configuration.md](docs/configuration.md)를 확인하세요.

## 보안 경계, 권한 및 알려진 제한 사항

- **오프라인 읽기 전용**: 지정된 `pack`과 `file` 경로만 읽으며 디렉터리 스캔, 디스크 쓰기, 네트워크 통신을 수행하지 않습니다.
- **후보 포인터이며 적합 판정 아님**: `responded`는 후보 문단 위치이며 `not-located`는 미작성을 의미하지 않습니다. 실질적 충족 여부는 검토자가 원문을 보고 판단해야 합니다.
- **본문 문단 범위 제한**: 현재 버전은 `dsh-table-ingest`를 통해 `.docx` 본문 문단만 읽으며, 내장 표나 스캔 이미지는 검사하지 않습니다.
- **기밀 유지 안내**: 보고서에 일치 문단의 앞 200자 발췌가 포함되므로 입찰서와 동일한 보안 등급으로 보관하세요.

## 호환성

DeepSeek Harness `>=0.4.0-rc.1 <0.5.0-0`(`0.4.1-alpha.1` PTC 기본 모드 지원) · Node.js `^24.22.3 || >=26.13.1` · 오프라인 읽기 전용 어휘 매처

## 확장 및 고급 사용법

- `dsh-tender-requirements`로 `RequirementsPack`을 생성한 뒤 제출 전 `bid_health_check`로 입찰서 `.docx`를 일괄 점검하세요.
- 수백 페이지의 대형 입찰서는 `cordis.patch.yml`에서 `timeoutMs`를 늘릴 수 있습니다(예: `180000`).

## FAQ

**Q: `not-located`는 입찰서에 누락되었다는 뜻인가요?**
A: 아니요. 본문 문단 임계값에 걸리지 않았다는 의미일 뿐이며, 표·첨부파일·스캔본 또는 다른 표현으로 작성되어 있을 수 있습니다.

**Q: 실격 조항(`reject-clause`)은 왜 최대 `weak`까지만 분류되나요?**
A: 실격 조항은 그대로 복창하는 문장이 아니라 준수해야 할 제약이므로 사람이 직접 확인하도록 `weak`로 상한을 두었습니다.

**Q: 입찰 파일이 외부 서버로 업로드되나요?**
A: 아니요. 네트워크 요청 없이 100% 로컬 문자열 비교로 실행됩니다.

## 생태계 및 상호운용성

- `dsh-tender-requirements`의 `RequirementsPack`을 입력으로 사용하며 `.docx` 문단 추출에 `dsh-table-ingest`를 활용합니다.
- 전체 PerryLink 플러그인 목록은 [docs/family.md](docs/family.md)를 참조하세요.

## 개발 및 라이선스

```bash
pnpm install
pnpm run check
```

`pnpm run check`는 `pnpm run typecheck && pnpm test && pnpm run check:citations && pnpm run check:readmes && pnpm run verify:self-contained && pnpm run check:lockfile`을 실행합니다.

[Apache-2.0](LICENSE) 라이선스를 따릅니다.
