import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

function newAccount() {
  const username = 'mail_' + randomUUID().slice(0, 8);
  return { username, email: username + '@example.test', password: 'sample-mail-password' };
}

async function register(page, baseURL) {
  const account = newAccount();
  const result = await page.request.post('/api/auth/signup', {
    headers: { Origin: new URL(baseURL).origin },
    data: account,
  });
  expect(result.status()).toBe(201);
  return account;
}

async function openMailboxNav(page) {
  await expect(page.getByRole('heading', { name: '메일 목록', exact: true })).toBeVisible();
  const toggle = page.getByRole('button', { name: /^메일함 선택/ });
  if (await toggle.isVisible()) {
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  }
}

async function openSavedLinks(page) {
  await openMailboxNav(page);
  await page.getByRole('button', { name: '저장한 링크', exact: true }).click();
  await expect(page.getByRole('heading', { name: '내 메일 보관함', exact: true })).toBeVisible();
}

function accountTree(page, provider) {
  return page.locator('.mailbox-account').filter({ has: page.getByRole('button', { name: provider + ' 예시' }) });
}

test('회원가입은 네 칸을 순서대로 표시하고 확인 비밀번호가 일치할 때만 가입한다', async ({ page }) => {
  const account = newAccount();
  const sent = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === '/api/auth/signup' && request.method() === 'POST') {
      sent.push(request.postDataJSON());
    }
  });

  await page.goto('/');
  const logo = page.getByRole('link', { name: 'My Mail 홈' }).locator('img');
  await expect.poll(() => logo.evaluate(image => image.naturalWidth)).toBeGreaterThan(0);
  await page.getByRole('link', { name: 'My Mail 시작하기' }).click();
  await expect(page.getByRole('heading', { name: '회원가입' })).toBeVisible();
  await expect(page.locator('form label')).toHaveText(['아이디', '이메일', '비밀번호', '비밀번호 확인']);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);

  await page.getByLabel('아이디', { exact: true }).fill(account.username);
  await page.getByLabel('이메일', { exact: true }).fill(account.email);
  await page.getByLabel('비밀번호', { exact: true }).fill(account.password);
  const confirm = page.getByLabel('비밀번호 확인', { exact: true });
  const submit = page.getByRole('button', { name: '가입하기' });
  await confirm.fill('another-password');
  await submit.click();
  await expect(confirm).toBeFocused();
  await expect(confirm).toHaveAccessibleDescription('비밀번호가 일치하지 않아요.');
  expect(sent).toHaveLength(0);

  await confirm.fill(account.password);
  await submit.click();
  await expect(page.getByRole('heading', { name: '메일 목록', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: '받은메일함', exact: true })).toBeVisible();
  expect(sent).toEqual([account]);
});

test('가입 후 메일 목록은 계정별 메일함 트리와 선택한 메일함의 예시 메일을 보여 준다', async ({ page, baseURL }) => {
  await register(page, baseURL);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: '메일 목록', exact: true })).toBeVisible();
  await expect(page.getByText('지금 보이는 계정과 메일은 화면 구성을 보여 주는 예시예요.')).toBeVisible();
  const pane = page.locator('.mail-pane');
  await expect(pane.getByRole('heading', { name: '받은메일함', exact: true })).toBeVisible();
  await expect(pane.getByText('example@gmail.com')).toBeVisible();
  await expect(pane.getByText('토요일 모임 장소 정리했어요', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);

  await openMailboxNav(page);
  for (const provider of ['Gmail', '네이버', '카카오']) {
    await expect(accountTree(page, provider).locator('.mailbox-folders button'))
      .toHaveText([/^전체메일/, /^받은메일함/, /^보낸메일함/, /^내게쓴메일함/, /^임시보관함/, /^스팸메일함/, /^휴지통/]);
  }
  const naver = accountTree(page, '네이버');
  await naver.getByRole('button', { name: '내게쓴메일함', exact: true }).click();
  await expect(pane.getByRole('heading', { name: '내게쓴메일함', exact: true })).toBeVisible();
  await expect(pane.getByText('example@naver.com')).toBeVisible();
  await expect(pane.getByText('12월 가계부 메모', { exact: true })).toBeVisible();
  await expect(pane.getByText('토요일 모임 장소 정리했어요', { exact: true })).toHaveCount(0);

  // On narrow screens choosing a folder closes the folder list, so reopen it before checking the tree.
  await openMailboxNav(page);
  await expect(naver.getByRole('button', { name: '내게쓴메일함', exact: true })).toHaveAttribute('aria-current', 'true');
  await expect(page.locator('.mailbox-folders [aria-current]')).toHaveCount(1);
  const kakao = accountTree(page, '카카오');
  await kakao.getByRole('button', { name: '임시보관함', exact: true }).click();
  await expect(pane.getByText('이 메일함에 메일이 없어요.')).toBeVisible();

  await openMailboxNav(page);
  const gmailToggle = page.getByRole('button', { name: /Gmail 예시/ });
  await gmailToggle.click();
  await expect(gmailToggle).toHaveAttribute('aria-expanded', 'false');
  await expect(accountTree(page, 'Gmail').locator('.mailbox-folders')).toBeHidden();
});

test('메일 계정 추가 화면은 서비스별 연결 방법과 기능을 보여 주고 아직 연결하지 않는다', async ({ page, baseURL }) => {
  await register(page, baseURL);
  await page.goto('/');
  await openMailboxNav(page);
  await expect(page.locator('.mailbox-nav .provider-icon svg')).toHaveCount(3);
  const writes = [];
  page.on('request', (request) => {
    if (request.method() !== 'GET') writes.push(request.method() + ' ' + new URL(request.url()).pathname);
  });

  const add = page.getByRole('button', { name: /^메일 계정 추가/ });
  await add.click();
  const screen = page.locator('.connect');
  await expect(screen.getByRole('heading', { name: '메일 계정 추가', exact: true })).toBeVisible();
  await expect(screen.getByRole('radio')).toHaveCount(4);
  await expect(screen.locator('.connect-service')).toHaveText([/^Gmail@gmail\.com$/, /^네이버 메일@naver\.com$/, /^카카오메일@kakao\.com$/, /^다음 메일@daum\.net, @hanmail\.net$/]);
  await expect(screen.locator('.connect-service .provider-icon svg')).toHaveCount(4);
  await expect(screen.getByRole('radio', { name: /^Gmail/ })).toBeChecked();
  const google = screen.getByRole('button', { name: 'Google 계정으로 연결' });
  await expect(google).toBeDisabled();
  await expect(google).toHaveAccessibleDescription('계정 연결은 아직 준비 중이에요. 지금은 연결 방법만 확인할 수 있어요.');
  await expect(screen.getByText('Google 비밀번호는 Google 화면에만 입력해요. My Mail은 비밀번호를 받지 않아요.')).toBeVisible();
  await expect(screen.locator('input[type="password"]')).toHaveCount(0);
  await expect(screen.getByRole('heading', { name: '연동 후 제공할 예정인 기능' })).toBeVisible();
  await expect(screen.getByText('Gmail 푸시 알림과 주기적 확인으로 새 메일 반영')).toBeVisible();
  await expect(screen.getByText('연결 전', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);

  await screen.getByRole('radio', { name: /^네이버 메일/ }).check();
  await expect(screen.getByRole('button', { name: '네이버 메일 연결' })).toBeDisabled();
  await expect(screen.getByLabel('메일 주소')).toBeDisabled();
  await expect(screen.getByLabel('메일 주소')).toHaveAttribute('placeholder', '아이디@naver.com');
  await expect(screen.getByLabel('애플리케이션 비밀번호', { exact: true })).toBeDisabled();
  await expect(screen.getByLabel('애플리케이션 비밀번호', { exact: true })).toHaveAccessibleDescription('2단계 인증과 애플리케이션 비밀번호가 필요해요. 계정 로그인 비밀번호는 사용하지 않아요.');
  await expect(screen.getByText('imap.naver.com, 포트 993, SSL')).toBeVisible();
  await expect(screen.getByText('smtp.naver.com, 포트 587, TLS')).toBeVisible();
  await expect(screen.getByText(/애플리케이션 비밀번호를 만들어요/)).toBeVisible();

  await screen.getByRole('radio', { name: /^다음 메일/ }).check();
  await expect(screen.getByRole('button', { name: '다음 메일 연결' })).toBeDisabled();
  await expect(screen.getByLabel('앱 비밀번호', { exact: true })).toBeDisabled();
  await expect(screen.getByText('imap.daum.net, 포트 993, SSL')).toBeVisible();
  await screen.getByRole('radio', { name: /^카카오메일/ }).check();
  await expect(screen.getByLabel('앱 비밀번호', { exact: true })).toBeDisabled();
  await expect(screen.getByText('smtp.kakao.com, 포트 465, SSL')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  expect(writes).toEqual([]);

  await openMailboxNav(page);
  await expect(add).toHaveAttribute('aria-current', 'true');
  await accountTree(page, 'Gmail').getByRole('button', { name: '보낸메일함', exact: true }).click();
  await expect(page.locator('.mail-pane').getByRole('heading', { name: '보낸메일함', exact: true })).toBeVisible();
  await expect(screen).toHaveCount(0);
});

test('로그아웃 후 아이디·비밀번호로 다시 로그인하면 새로고침해도 세션이 유지된다', async ({ page, baseURL }) => {
  const account = await register(page, baseURL);
  await page.goto('/');
  await page.getByRole('button', { name: '로그아웃' }).click();
  await expect(page.getByText('로그아웃했어요.')).toBeVisible();
  await page.getByRole('link', { name: '로그인', exact: true }).click();
  await expect(page.locator('form label')).toHaveText(['아이디', '비밀번호']);
  await page.getByLabel('아이디').fill(account.username);
  const password = page.getByLabel('비밀번호', { exact: true });
  await password.fill('incorrect-password');
  await page.getByRole('button', { name: '로그인' }).click();
  await expect(page.locator('form').getByRole('alert')).toHaveText('아이디 또는 비밀번호를 확인해 주세요.');
  await password.fill(account.password);
  const request = page.waitForRequest(req => new URL(req.url()).pathname === '/api/auth/login' && req.method() === 'POST');
  await page.getByRole('button', { name: '로그인' }).click();
  expect((await request).postDataJSON()).toEqual({ username: account.username, password: account.password });
  await expect(page.getByRole('heading', { name: '메일 목록', exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText(account.username, { exact: true })).toBeVisible();
});

test('보관함에서 링크를 저장하고 완료 상태를 유지하며 삭제를 취소하거나 확정한다', async ({ page, baseURL }) => {
  await register(page, baseURL);
  await page.goto('/');
  await openSavedLinks(page);
  await expect(page.getByText('아직 저장한 링크가 없어요.')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  const title = '다시 볼 메일';
  const url = 'https://mail.example.test/#inbox/123';
  await page.getByLabel('메일 제목').fill(title);
  await page.getByLabel('원본 메일 주소').fill(url);
  await page.getByRole('button', { name: '링크 저장' }).click();
  const link = page.getByRole('link', { name: title + ' 원본 열기 (새 탭)' });
  await expect(link).toHaveAttribute('href', url);
  await expect(link).toHaveAttribute('target', '_blank');
  const checkbox = page.getByRole('checkbox', { name: title + ' 확인 완료' });
  await checkbox.click();
  await expect(page.getByText('확인 완료로 표시했어요.')).toBeVisible();
  await page.reload();
  await openSavedLinks(page);
  await expect(checkbox).toBeChecked();
  const remove = page.getByRole('button', { name: title + ' 삭제' });
  await remove.click();
  await page.getByRole('button', { name: '취소' }).click();
  await expect(link).toBeVisible();
  await remove.click();
  await page.getByRole('button', { name: '삭제 확인' }).click();
  await expect(link).toHaveCount(0);
  await page.reload();
  await openSavedLinks(page);
  await expect(page.getByText('아직 저장한 링크가 없어요.')).toBeVisible();
});

test('보관함 사용 중 세션이 만료되면 로그인 안내와 공개 홈을 표시한다', async ({ page, context, baseURL }) => {
  await register(page, baseURL);
  await page.goto('/');
  await openSavedLinks(page);
  await expect(page.getByText('아직 저장한 링크가 없어요.')).toBeVisible();
  await context.clearCookies();
  await page.getByLabel('메일 제목').fill('세션 만료 확인');
  await page.getByLabel('원본 메일 주소').fill('https://mail.example.test/');
  await page.getByRole('button', { name: '링크 저장' }).click();
  await expect(page.getByText('로그인 시간이 만료됐어요. 다시 로그인해 주세요.')).toBeVisible();
  await expect(page.getByRole('heading', { name: '내 메일 보관함', exact: true })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: '메일 목록', exact: true })).toHaveCount(0);
  await expect(page.getByRole('link', { name: '로그인', exact: true })).toBeVisible();
});
