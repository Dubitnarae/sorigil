@echo off
chcp 65001 >nul
title 소리길 X32 시험
cd /d "%~dp0"
if not exist node_modules (
  echo 처음 실행이라 필요한 파일을 받는 중이에요. 몇 분 걸려요...
  call npm ci || goto fail
)
rem start lines must stay ASCII: cmd misreads Korean inside them
start "FAKE X32 - type: mute 1" cmd /k "chcp 65001 >nul & node relay\fake-x32.mjs 10023"
ping -n 2 127.0.0.1 >nul
start "X32 RELAY" cmd /k "chcp 65001 >nul & set X32_PORT=10023& node relay\server.mjs 127.0.0.1 8080"
start "" cmd /c "ping -n 5 127.0.0.1 >nul & start http://localhost:5173/sorigil/#/live?relay=127.0.0.1:8080"
echo.
echo 창이 3개 열려요: FAKE X32(가짜 X32), X32 RELAY(중계), 그리고 이 창(개발 서버).
echo FAKE X32 창에 mute 1, unmute 1, group 2, scene 1 을 치면 브라우저 화면이 바뀌어요.
echo 끝낼 때는 창 3개를 모두 닫으세요.
echo.
call npm run dev
goto end
:fail
echo 문제가 생겼어요. 이 창의 글을 Claude 에게 보여 주세요.
:end
pause
