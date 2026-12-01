@echo off
chcp 65001 >nul
title 소리길 X32 중계
cd /d "%~dp0"
echo X32 화면 SETUP - network 탭에 있는 IP 주소를 넣어 주세요. (예: 192.168.0.64)
set /p X32IP=X32 IP: 
if "%X32IP%"=="" goto end
if not exist node_modules (
  echo 처음 실행이라 필요한 파일을 받는 중이에요. 몇 분 걸려요...
  call npm ci || goto fail
)
if not exist dist\index.html (
  echo 앱을 만드는 중이에요...
  call npm run build || goto fail
)
echo.
echo 방송실 폰·태블릿에서 아래 주소 중 하나 뒤에 :8080/sorigil/#/live 를 붙여 여세요.
ipconfig | findstr /c:"IPv4"
echo 예) http://192.168.0.10:8080/sorigil/#/live
echo 끝낼 때는 이 창을 닫으세요. (X32 값은 읽기만 하고 바꾸지 않아요)
echo.
node relay\server.mjs %X32IP% 8080
goto end
:fail
echo 문제가 생겼어요. 이 창의 글을 Claude 에게 보여 주세요.
:end
pause
