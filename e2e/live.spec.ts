import { expect, test } from '@playwright/test'
import { spawn } from 'node:child_process'

test('중계가 꺼져 있으면 안내하고, 다른 화면은 그대로 된다', async ({ page }) => {
  await page.goto('./#/live?relay=127.0.0.1:1')
  await expect(page.getByRole('status')).toContainText('중계 프로그램에 연결되지 않았어요')
  await page.getByRole('link', { name: '문제 해결' }).click()
  await expect(page.getByRole('link', { name: /하울링/ })).toBeVisible()
})

test('가짜 X32 에서 MUTE 를 누르면 1초 안에 화면에 나온다', async ({ page }) => {
  const xPort = 30000 + Math.floor(Math.random() * 10000)
  const wPort = xPort + 1
  const fake = spawn(process.execPath, ['relay/fake-x32.mjs', String(xPort)])
  const relay = spawn(process.execPath, ['relay/server.mjs', '127.0.0.1', String(wPort)], {
    env: { ...process.env, X32_PORT: String(xPort) },
  })
  try {
    await page.goto(`./#/live?relay=127.0.0.1:${wPort}`)
    await expect(page.getByRole('status')).toContainText('X32 연결됨 · 지금 씬: 주일예배')
    await expect(page.getByText('이상한 곳이 안 보여요')).toBeVisible()

    const t0 = Date.now()
    fake.stdin.write('mute 1\n')
    await expect(page.getByText('1번 채널(강대상 구즈넥 마이크)이 MUTE 상태예요')).toBeVisible({
      timeout: 1000,
    })
    console.log(`MUTE 반영 ${Date.now() - t0}ms`)
    fake.stdin.write('group 2\n')
    await expect(page.getByText('뮤트 그룹 2가 켜져 있어요')).toBeVisible({ timeout: 1000 })
  } finally {
    relay.kill()
    fake.kill()
  }
})
