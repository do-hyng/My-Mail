import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CAPABILITIES, MAIL_PROVIDERS, findProvider } from '../lib/mail-providers.js';

test('the add-account screen offers Gmail, Naver, Kakao Mail and Daum mail with their address domains', () => {
  assert.deepEqual(MAIL_PROVIDERS.map((provider) => provider.id), ['gmail', 'naver', 'kakao', 'daum']);
  assert.deepEqual(findProvider('daum').domains, ['daum.net', 'hanmail.net']);
  assert.deepEqual(findProvider('kakao').domains, ['kakao.com']);
  assert.equal(findProvider('missing'), null);
});

test('Gmail uses Google sign-in and never asks My Mail for a password or mail server', () => {
  const gmail = findProvider('gmail');
  assert.equal(gmail.method, 'oauth');
  assert.equal(gmail.servers, undefined);
  assert.equal(gmail.passwordName, undefined);
  assert.equal(gmail.connectLabel, 'Google 계정으로 연결');
});

test('IMAP services list encrypted receive and send servers and the password they need', () => {
  for (const provider of MAIL_PROVIDERS.filter((entry) => entry.method === 'imap')) {
    const { imap, smtp } = provider.servers;
    assert.equal(imap.port, 993, provider.id);
    assert.equal(smtp.port, provider.id === 'naver' ? 587 : 465, provider.id);
    assert.equal(imap.security, 'SSL', provider.id);
    assert.equal(smtp.security, provider.id === 'naver' ? 'TLS' : 'SSL', provider.id);
    assert.match(imap.host, /^imap\./);
    assert.match(smtp.host, /^smtp\./);
    assert.ok(provider.passwordName, provider.id);
    assert.ok(provider.steps.some((step) => step.includes(provider.passwordName)), provider.id);
    assert.match(provider.steps[1], /2단계 인증을 켜고.*둘 다 필수/, provider.id);
    assert.ok(provider.steps[2].includes(provider.passwordName), provider.id);
  }
});

test('every service describes each capability and a three-step connection', () => {
  assert.deepEqual(CAPABILITIES.map((capability) => capability.id), ['folders', 'read', 'organize', 'send', 'search', 'updates']);
  for (const provider of MAIL_PROVIDERS) {
    assert.deepEqual(Object.keys(provider.capabilities).sort(), CAPABILITIES.map((capability) => capability.id).sort(), provider.id);
    assert.ok(Object.values(provider.capabilities).every((text) => typeof text === 'string' && text.length > 0), provider.id);
    assert.equal(provider.steps.length, 3, provider.id);
  }
});
