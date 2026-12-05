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

test('a new account can sign in and out; expired and revoked cookies cannot open a session', async () => {
  assert.equal(db.databaseName, 'My-Mail');
  const duplicates = await Promise.all([
    signup(request('signup', { email: ' Owner@Example.Test ', password })),
    signup(request('signup', { email, password })),
  ]);
  assert.deepEqual(duplicates.map((res) => res.status).sort(), [201, 409]);
  const signedUp = duplicates.find((res) => res.status === 201);
  assert.deepEqual(await signedUp.json(), { user: { email } });
  const initialCookie = cookie(signedUp);
  for (const attribute of ['HttpOnly', 'SameSite=Lax', 'Secure', 'Path=/']) {
    assert.ok(signedUp.headers.get('set-cookie').includes(attribute));
  }
  assert.match(signedUp.headers.get('cache-control'), /no-store/);

  const storedUser = await db.collection('users').findOne({ email });
  assert.equal(storedUser.passwordHash.length, 128);
  assert.ok(!JSON.stringify(storedUser).includes(password));
  const sessions = await db.collection('sessions').find({ userId: storedUser._id }).toArray();
  assert.equal(sessions.length, 1);
  const rawToken = initialCookie.split('=')[1];
  assert.equal(sessions[0]._id, createHash('sha256').update(rawToken).digest('hex'));
  assert.ok(!JSON.stringify(sessions[0]).includes(rawToken));

  const inspect = (value) => me(request('me', undefined, { Cookie: value }));
  assert.deepEqual(await (await inspect(initialCookie)).json(), { user: { email } });
  const foreignLogout = await logout(request('logout', undefined, { Cookie: initialCookie, Origin: 'https://other.test' }));
  assert.equal(foreignLogout.status, 403);
  assert.deepEqual(await (await inspect(initialCookie)).json(), { user: { email } });
  const signedOut = await logout(request('logout', undefined, { Cookie: initialCookie }));
  assert.match(signedOut.headers.get('set-cookie'), /Max-Age=0/);
  assert.deepEqual(await (await inspect(initialCookie)).json(), { user: null });

  const invalidLogin = await login(request('login', { email, password: 'wrong password' }));
  const unknownUser = await login(request('login', { email: 'unknown@example.test', password }));
  assert.equal(invalidLogin.status, 401);
  assert.equal(unknownUser.status, 401);
  assert.deepEqual(await invalidLogin.json(), await unknownUser.json());
  const signedIn = await login(request('login', { email, password }));
  assert.equal(signedIn.status, 200);
  const loginCookie = cookie(signedIn);
  assert.notEqual(loginCookie, initialCookie);
  assert.deepEqual(await (await inspect(loginCookie)).json(), { user: { email } });
  await db.collection('sessions').updateOne({ userId: storedUser._id }, { $set: { expiresAt: new Date(0) } });
  assert.deepEqual(await (await inspect(loginCookie)).json(), { user: null });
});

test('signup rejects invalid values and cross-site submissions before creating users', async () => {
  const initialCount = await db.collection('users').countDocuments();
  for (const body of [{ email: 'invalid', password }, { email, password: 'short' }, { email: { value: email }, password }, null]) {
    assert.equal((await signup(request('signup', body))).status, 400);
  }
  assert.equal((await signup(request('signup', { email, password }, { Origin: 'https://other.test' }))).status, 403);
  assert.equal((await signup(request('signup', { email, password }, { 'Content-Type': 'text/plain' }))).status, 415);
  assert.equal((await signup(request('signup', { email, password: 'a'.repeat(8192) }))).status, 413);
  assert.equal(await db.collection('users').countDocuments(), initialCount);
});

test('repeated sign-in attempts for one email are limited without blocking another email', async () => {
  const target = 'limited@example.test';
  for (let i = 0; i < 12; i++) {
    assert.equal((await login(request('login', { email: target, password }))).status, 401);
  }
  assert.equal((await login(request('login', { email: target, password }))).status, 429);
  assert.equal((await login(request('login', { email: 'other@example.test', password }))).status, 401);
});
