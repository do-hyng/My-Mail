import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FOLDERS, PREVIEW_ACCOUNTS, findAccount, findFolder, folderMessages, mailDate, unreadCount } from '../lib/mailbox-preview.js';

test('every sample account offers the same folders, starting with the combined folder', () => {
  assert.deepEqual(FOLDERS.map((folder) => folder.name),
    ['전체메일', '받은메일함', '보낸메일함', '내게쓴메일함', '임시보관함', '스팸메일함', '휴지통']);
  assert.deepEqual(PREVIEW_ACCOUNTS.map((account) => account.id), ['gmail', 'naver', 'kakao']);
  assert.equal(findAccount('naver').address, 'example@naver.com');
  assert.equal(findFolder('self').name, '내게쓴메일함');
  assert.equal(findAccount('missing'), null);
  assert.equal(findFolder('missing'), null);
});

test('a folder lists only its own account and folder, newest first', () => {
  const inbox = folderMessages('gmail', 'inbox');
  assert.ok(inbox.length > 1);
  assert.ok(inbox.every((message) => message.account === 'gmail' && message.folder === 'inbox'));
  const times = inbox.map((message) => Date.parse(message.sentAt));
  assert.deepEqual(times, [...times].sort((a, b) => b - a));
  assert.deepEqual(folderMessages('kakao', 'spam'), []);
});

test('the combined folder holds every message of the account except spam and trash', () => {
  for (const account of PREVIEW_ACCOUNTS) {
    const all = folderMessages(account.id, 'all');
    const expected = FOLDERS.filter((folder) => !['all', 'spam', 'trash'].includes(folder.id))
      .flatMap((folder) => folderMessages(account.id, folder.id));
    assert.deepEqual(new Set(all.map((message) => message.id)), new Set(expected.map((message) => message.id)));
    assert.ok(all.every((message) => !['spam', 'trash'].includes(message.folder)));
  }
});

test('unread counts and dates come from the sample messages', () => {
  assert.equal(unreadCount('gmail', 'inbox'), 2);
  assert.equal(unreadCount('gmail', 'all'), 2);
  assert.equal(unreadCount('gmail', 'spam'), 1);
  assert.equal(unreadCount('naver', 'trash'), 0);
  assert.equal(mailDate('2026-12-11T00:30:00+09:00'), '12월 11일');
});
