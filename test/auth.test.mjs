import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { after, before, test } from 'node:test';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { POST as signup } from '../app/api/auth/signup/route.js';
import { POST as login } from '../app/api/auth/login/route.js';
import { POST as logout } from '../app/api/auth/logout/route.js';
import { GET as me } from '../app/api/auth/me/route.js';
import { closeAuthDb, getAuthDb } from '../lib/mongodb.js';

const origin = 'https://example.test';
const password = 'one-time test password';
const username = 'mail_owner7';
const email = 'owner@example.test';
let mongod;
let db;
const originalUri = process.env.MONGODB_URI;

before(async () => {
  mongod = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mongod.getUri();
  db = await getAuthDb();
});

after(async () => {
  await closeAuthDb();
  if (originalUri === undefined) delete process.env.MONGODB_URI;
  else process.env.MONGODB_URI = originalUri;
  await mongod?.stop();
});

function request(action, input, headers = {}) {
  return new Request(origin + '/api/auth/' + action, {
    method: action === 'me' ? 'GET' : 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/json', ...headers },
    body: input === undefined ? undefined : JSON.stringify(input),
  });
}

function cookie(response) {
  return response.headers.get('set-cookie').split(';')[0];
}

test('username sessions survive refresh and never expose the recovery address; expired or revoked cookies stop working', async () => {
  assert.equal(db.databaseName, 'My-Mail');
  const signedUp = await signup(request('signup', { username: ' Mail_Owner7 ', email: ' Owner@Example.Test ', password }));
  assert.equal(signedUp.status, 201);
  assert.deepEqual(await signedUp.json(), { user: { username } });
  const initialCookie = cookie(signedUp);
  for (const attribute of ['HttpOnly', 'SameSite=Lax', 'Secure', 'Path=/']) {
    assert.ok(signedUp.headers.get('set-cookie').includes(attribute));
  }
  assert.match(signedUp.headers.get('cache-control'), /no-store/);

  const storedUser = await db.collection('users').findOne({ username });
  assert.equal(storedUser.email, email);
  assert.equal(storedUser.passwordHash.length, 128);
  assert.ok(!JSON.stringify(storedUser).includes(password));
  const sessions = await db.collection('sessions').find({ userId: storedUser._id }).toArray();
  assert.equal(sessions.length, 1);
  const rawToken = initialCookie.split('=')[1];
  assert.equal(sessions[0]._id, createHash('sha256').update(rawToken).digest('hex'));
  assert.ok(!JSON.stringify(sessions[0]).includes(rawToken));

  const inspect = (value) => me(request('me', undefined, { Cookie: value }));
  assert.deepEqual(await (await inspect(initialCookie)).json(), { user: { username } });
  const foreignLogout = await logout(request('logout', undefined, { Cookie: initialCookie, Origin: 'https://other.test' }));
  assert.equal(foreignLogout.status, 403);
  assert.deepEqual(await (await inspect(initialCookie)).json(), { user: { username } });
  const signedOut = await logout(request('logout', undefined, { Cookie: initialCookie }));
  assert.match(signedOut.headers.get('set-cookie'), /Max-Age=0/);
  assert.deepEqual(await (await inspect(initialCookie)).json(), { user: null });

  for (const input of [{ email, password }, { username: email, password }]) {
    const emailLogin = await login(request('login', input));
    assert.ok([400, 401].includes(emailLogin.status));
    assert.equal(emailLogin.headers.get('set-cookie'), null);
  }
  const invalidLogin = await login(request('login', { username, password: 'wrong password' }));
  const unknownUser = await login(request('login', { username: 'unknown_user', password }));
  assert.equal(invalidLogin.status, 401);
  assert.equal(unknownUser.status, 401);
  assert.deepEqual(await invalidLogin.json(), await unknownUser.json());
  const signedIn = await login(request('login', { username: ' MAIL_OWNER7 ', password }));
  assert.equal(signedIn.status, 200);
  assert.deepEqual(await signedIn.json(), { user: { username } });
  const loginCookie = cookie(signedIn);
  assert.notEqual(loginCookie, initialCookie);
  assert.deepEqual(await (await inspect(loginCookie)).json(), { user: { username } });
  await db.collection('sessions').updateOne({ userId: storedUser._id }, { $set: { expiresAt: new Date(0) } });
  assert.deepEqual(await (await inspect(loginCookie)).json(), { user: null });
});

test('simultaneous signups enforce uniqueness for both normalized usernames and recovery emails', async () => {
  const collisions = [
    [
      { username: 'same_name', email: 'unique1@example.test' },
      { username: ' Same_Name ', email: 'unique2@example.test' },
    ], [
      { username: 'unique_one', email: 'same-address@example.test' },
      { username: 'unique_two', email: ' Same-Address@Example.Test ' },
    ],
  ];
  for (const pair of collisions) {
    const usersBefore = await db.collection('users').countDocuments();
    const sessionsBefore = await db.collection('sessions').countDocuments();
    const results = await Promise.all(pair.map((fields) => signup(request('signup', { ...fields, password }))));
    assert.deepEqual(results.map((res) => res.status).sort(), [201, 409]);
    assert.equal(results.find((res) => res.status === 409).headers.get('set-cookie'), null);
    assert.equal(await db.collection('users').countDocuments(), usersBefore + 1);
    assert.equal(await db.collection('sessions').countDocuments(), sessionsBefore + 1);
  }
});

test('signup rejects invalid values and cross-site submissions before creating users', async () => {
  const initialCount = await db.collection('users').countDocuments();
  const valid = { username, password, email };
  const invalid = [
    null, { email, password }, { username, password }, { ...valid, email: 'invalid' },
    { ...valid, email: { value: email } }, { ...valid, password: 'short' },
    ...['ab1', 'a'.repeat(33), 'name.dot', 'two names', '한글아이디', { value: username }].map((value) => ({ ...valid, username: value })),
  ];
  for (const body of invalid) {
    assert.equal((await signup(request('signup', body))).status, 400);
  }
  assert.equal((await signup(request('signup', valid, { Origin: 'https://other.test' }))).status, 403);
  assert.equal((await signup(request('signup', valid, { 'Content-Type': 'text/plain' }))).status, 415);
  assert.equal((await signup(request('signup', { ...valid, password: 'a'.repeat(8192) }))).status, 413);
  assert.equal(await db.collection('users').countDocuments(), initialCount);
});

test('sign-in limits apply to a normalized username without blocking another username', async () => {
  const target = 'limited_user';
  for (let i = 0; i < 12; i++) {
    assert.equal((await login(request('login', { username: target, password }))).status, 401);
  }
  assert.equal((await login(request('login', { username: ' Limited_User ', password }))).status, 429);
  assert.equal((await login(request('login', { username: 'other_user', password }))).status, 401);
});
