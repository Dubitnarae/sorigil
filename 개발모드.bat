@echo off
chcp 65001 >nul
title 소리길 개발모드
cd /d "%~dp0"
if not exist node_modules (
  echo 처음 실행이라 필요한 파일을 받는 중이에요. 몇 분 걸려요...
  call npm ci || goto fail
)
echo.
echo 소리길 개발모드를 켭니다. 잠시 뒤 브라우저가 열려요.
echo 폰에서는 아래 Network 주소로 들어가세요. 끝낼 때는 이 창을 닫으세요.
echo.
start "" cmd /c "ping -n 4 127.0.0.1 >nul & start http://localhost:5173/sorigil/"
call npm run dev -- --host
goto end
:fail
echo 문제가 생겼어요. 이 창의 글을 Claude 에게 보여 주세요.
:end
pause
