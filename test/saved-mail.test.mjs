import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { POST as signup } from '../app/api/auth/signup/route.js';
import { POST as login } from '../app/api/auth/login/route.js';
import { POST as logout } from '../app/api/auth/logout/route.js';
import { GET, POST } from '../app/api/saved-mail/route.js';
import { PATCH, DELETE } from '../app/api/saved-mail/[id]/route.js';
import { closeAuthDb, getAuthDb } from '../lib/mongodb.js';

const origin = 'https://mail.example.test';
const url = 'https://mail.example.org/inbox?view=one#message';
const originalUri = process.env.MONGODB_URI;
let mongod;
let owner;
let other;

function req(method, cookie, body, path = '/api/saved-mail', requestOrigin = origin) {
  return new Request(origin + path, {
    method,
    headers: { Cookie: cookie, Origin: requestOrigin, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

function routeParams(id) {
  return { params: Promise.resolve({ id }) };
}

async function signUp(username, email) {
  const response = await signup(req('POST', '', { username, email, password: 'fixture-password' }, '/api/auth/signup'));
  assert.equal(response.status, 201);
  assert.deepEqual(await response.json(), { user: { username } });
  return response.headers.get('set-cookie').split(';')[0];
}

before(async () => {
  mongod = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mongod.getUri();
  owner = await signUp('owner_user', 'recovery-one@example.test');
  other = await signUp('other_user', 'recovery-two@example.test');
});

after(async () => {
  await closeAuthDb();
  if (originalUri === undefined) delete process.env.MONGODB_URI;
  else process.env.MONGODB_URI = originalUri;
  await mongod?.stop();
});

test('only the owner can list, complete, reopen and delete a saved mail link', async () => {
  const creation = await POST(req('POST', owner, { title: '  읽을 메일  ', url, done: true, ownerId: 'ignored' }));
  assert.equal(creation.status, 201);
  const { item } = await creation.json();
  assert.equal(item.title, '읽을 메일');
  assert.equal(item.url, url);
  assert.equal(item.done, false);
  assert.equal(typeof item.createdAt, 'string');
  assert.equal(item.ownerId, undefined);
  const params = routeParams(item.id);
  const list = (user) => GET(req('GET', user)).then((response) => response.json());
  assert.deepEqual((await list(owner)).items, [item]);
  assert.deepEqual((await list(other)).items, []);
  const signedOut = await logout(req('POST', owner, undefined, '/api/auth/logout'));
  assert.equal(signedOut.status, 200);
  assert.equal((await GET(req('GET', owner))).status, 401);
  const signedIn = await login(req('POST', '', { username: ' Owner_User ', password: 'fixture-password' }, '/api/auth/login'));
  assert.equal(signedIn.status, 200);
  assert.deepEqual(await signedIn.json(), { user: { username: 'owner_user' } });
  owner = signedIn.headers.get('set-cookie').split(';')[0];
  assert.deepEqual((await list(owner)).items, [item]);

  const outsider = await PATCH(req('PATCH', other, { done: true }), params);
  const missing = await PATCH(req('PATCH', other, { done: true }), routeParams('123456789012345678901234'));
  assert.equal(outsider.status, 404);
  assert.equal(missing.status, 404);
  assert.deepEqual(await outsider.json(), await missing.json());
  assert.equal((await DELETE(req('DELETE', other), params)).status, 404);

  const updated = await PATCH(req('PATCH', owner, { done: true, title: 'ignored' }), params);
  assert.equal(updated.status, 200);
  assert.deepEqual((await updated.json()).item, { ...item, done: true });
  assert.equal((await list(owner)).items[0].done, true);
  const reopened = await PATCH(req('PATCH', owner, { done: false }), params);
  assert.deepEqual((await reopened.json()).item, item);
  assert.equal((await DELETE(req('DELETE', owner), params)).status, 200);
  assert.deepEqual((await list(owner)).items, []);
});

test('mutations require a session, same-origin requests, bounded fields and plain web links', async () => {
  const params = routeParams('123456789012345678901234');
  const valid = { title: 'one', url };
  for (const response of [
    await GET(req('GET', '')), await POST(req('POST', '', valid)),
    await PATCH(req('PATCH', '', { done: true }), params), await DELETE(req('DELETE', ''), params),
  ]) assert.equal(response.status, 401);
  const foreign = (method, body) => req(method, owner, body, '/api/saved-mail', 'https://foreign.example.test');
  assert.equal((await POST(foreign('POST', valid))).status, 403);
  assert.equal((await PATCH(foreign('PATCH', { done: false }), params)).status, 403);
  assert.equal((await DELETE(foreign('DELETE'), params)).status, 403);
  assert.equal((await PATCH(req('PATCH', owner, { done: 'yes' }), params)).status, 400);
  assert.equal((await DELETE(req('DELETE', owner), routeParams('invalid'))).status, 404);
  for (const input of [
    null, {}, { title: ' ', url }, { title: 'a'.repeat(121), url }, { title: 'one', url: 'relative/path' },
    { title: 'one', url: 'ftp://example.test/' }, { title: 'one', url: 'https://name:secret@example.test' },
    { title: 'one', url: 'https://example.test/' + 'a'.repeat(2048) },
  ]) assert.equal((await POST(req('POST', owner, input))).status, 400);
  assert.equal((await POST(req('POST', owner, { title: 'a'.repeat(8000), url }))).status, 413);
  assert.deepEqual((await (await GET(req('GET', owner))).json()).items, []);
});

test('a cursor resumes in stable newest-first order when timestamps match', async () => {
  const db = await getAuthDb();
  const user = await db.collection('users').findOne({ username: 'owner_user' });
  const createdAt = new Date();
  const records = Array.from({ length: 52 }, (_, index) => ({
    title: 'item ' + index, url, done: false, ownerId: user._id, createdAt,
  }));
  records[0].createdAt = new Date(0);
  await db.collection('saved_mail').insertMany(records);
  const first = await (await GET(req('GET', owner))).json();
  assert.equal(first.items.length, 50);
  assert.ok(first.nextCursor);
  const path = '/api/saved-mail?cursor=' + encodeURIComponent(first.nextCursor);
  const second = await (await GET(req('GET', owner, undefined, path))).json();
  assert.deepEqual(second.items.map((item) => item.title), ['item 1', 'item 0']);
  assert.equal(second.nextCursor, null);
  assert.equal(new Set([...first.items, ...second.items].map((item) => item.id)).size, 52);
  assert.deepEqual((await (await GET(req('GET', other, undefined, path))).json()).items, []);
  assert.equal((await GET(req('GET', owner, undefined, '/api/saved-mail?cursor=invalid'))).status, 400);
});
