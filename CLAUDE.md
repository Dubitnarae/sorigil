# 소리길 (sorigil)

교회 방송실 봉사자용 음향 도우미 PWA다. 예배 준비 체크리스트, 증상별 문제 해결(결정 트리), 우리 장비 안내, EQ 지도, 기록·인수인계를 제공한다. 대상 믹서는 Behringer X32 Compact다. 전체 계획과 단계별 완료 기준은 docs/PLAN.md를 따른다.

## 명령어

- npm run dev: 개발 서버
- npm run content:check: content/ YAML 검사
- npm run build: 콘텐츠 검사 후 빌드
- npm test: Vitest 단위 테스트
- npm run test:e2e: Playwright 화면 테스트(360x740)
- npm run import:x32: x32/의 씬 파일로 channels.yaml 초안 만들기(Phase 2)

## 기술 스택

Vite, React, TypeScript(strict), Tailwind CSS, React Router(HashRouter), vite-plugin-pwa, js-yaml, zod, idb-keyval, es-hangul, Vitest, Playwright.
새 의존성은 꼭 필요할 때만 추가하고, 확인을 기다리지 않되 이유를 커밋 메시지와 단계 보고에 적는다.

## 꼭 지킬 규칙

1. 교회별 정보(채널, 장비, 씬, 문구)는 코드에 넣지 않는다. 모두 content/ YAML에서 읽는다.
2. 화면 문구는 쉬운 한국어로 쓴다. 전문용어는 glossary.yaml에 있는 것만 쓰고 용어 팝업을 연결한다.
3. X32 용어(레이어, 뮤트 그룹, DCA, 메인 LR, 씬, RTA, SELECT)는 장비 표기를 그대로 쓰고 용어 사전에 설명을 둔다.
4. 모바일 우선: 360px 폭 기준, 터치 영역 48px 이상, 다크 모드 기본, 글자 크기 3단계.
5. 오프라인 동작이 기본이다. 실행 중 외부 네트워크(CDN 폰트, 분석 도구 등)를 쓰지 않는다.
6. src/engine/은 React에 의존하지 않는 순수 함수로 쓰고, 단위 테스트를 함께 만든다.
7. 문제 해결 안내의 첫 조치는 사고를 키우지 않는 것(볼륨 살짝 내리기 등)이어야 한다.
8. 앱에서 X32에 값을 쓰는(조작하는) 기능은 만들지 않는다. Phase 4 연동도 읽기 전용으로 시작한다.
9. 저장소에 개인정보(전화번호, 실명 목록)와 X32 씬 원본(x32/ 폴더)을 넣지 않는다.
10. content:check 오류 메시지는 한국어로, 파일 이름과 위치를 넣는다.

## 작업 방식

- 각 Phase는 docs/PLAN.md의 작업 목록과 완료 기준을 따른다.
- 확인을 기다리지 않는다. 짧은 계획만 적고 바로 진행하며, 한 단계(예: 2-2)를 마치면 묻지 않고 다음 단계(2-3, 2-4 …)로 이어서 가고, Phase 2가 끝나도 Phase 3, Phase 4까지 이어서 간다. Phase 3의 공유 기록(구글 시트·NAS 선택, 접속 정보 필요)은 건너뛰고 마지막에 묻는다. Phase 4는 가짜 X32로 시험하고 읽기 전용만 만든다. 모든 Phase가 끝나면 현장에서 확인할 일을 한 목록으로 정리한다.
- 단계마다 테스트가 통과하면 커밋하고 push한다(push하면 Pages에 자동 배포된다).
- 멈추고 묻는 경우는 이것뿐이다: 사용자 자료가 없어 진행할 수 없을 때(사진, x32/ 씬 파일 등 — 할 수 있는 부분은 먼저 하고 빠진 것만 묻는다), 저장소·공개 범위를 바꿀 때, 데이터를 지울 때.
- 작은 단위로 커밋하고, 커밋 메시지는 한국어 한 줄로 무엇을 왜 했는지 쓴다.
- 기능을 마치면 npm test와 npm run content:check를 실행해 통과를 확인한다.
- Phase를 마치면 완료 기준별 확인 결과를 표로 보고한다.
