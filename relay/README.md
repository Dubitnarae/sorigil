# 소리길 X32 중계 프로그램 (Phase 4, 읽기 전용)

방송실 PC(또는 라즈베리파이)에서 돌리면, 같은 와이파이의 폰·태블릿에서 X32 상태(채널 이름·MUTE·페이더·미터·뮤트 그룹·DCA·현재 씬)를 볼 수 있습니다. **X32 값을 바꾸는 메시지는 보내지 않습니다**(x32.mjs의 `isReadOnly` 가 막음).

## 준비

1. Node.js 22 이상을 설치합니다. 다른 패키지는 필요 없습니다.
2. 저장소를 받아 `npm ci` 후 `npm run build` 로 앱을 빌드합니다(`dist/` 폴더가 생김).
3. X32 화면 **SETUP → network** 에서 X32의 IP 주소를 확인합니다. PC와 X32가 같은 네트워크에 있어야 합니다.

## 실행

```sh
node relay/server.mjs 192.168.0.64        # X32 IP
node relay/server.mjs 192.168.0.64 8080   # 웹 포트를 바꿀 때(기본 8080)
```

방송실 기기에서 `http://방송실PC의IP:8080/sorigil/#/live` 를 엽니다. 홈의 **X32 실시간** 버튼도 같은 화면입니다.
GitHub Pages 주소(https)에서는 보안 규칙 때문에 방송실 PC에 붙을 수 없으니, 꼭 위 주소로 여세요.

## 시험(X32 없이)

```sh
node relay/fake-x32.mjs 10023               # 가짜 X32. 'mute 3', 'unmute 3', 'group 2', 'scene 1' 입력
X32_PORT=10023 node relay/server.mjs 127.0.0.1
npm run test:relay                          # 단위 시험 + 가짜 X32 끝까지 시험
```

## 빼기

이 폴더, `src/pages/Live.tsx`, `src/engine/live.ts`(+테스트), `e2e/live.spec.ts`, `App.tsx` 의 `/live` 줄, `Home.tsx` 의 'X32 실시간' 줄을 지우면 됩니다.
