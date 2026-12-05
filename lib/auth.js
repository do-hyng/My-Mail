import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { ObjectId } from 'mongodb';
import { getAuthDb } from './mongodb.js';
import { HttpError, checkOrigin, json, readJson } from './http.js';

const hashPassword = promisify(scrypt);
const scryptOptions = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const sessionLifetime = 7 * 24 * 60 * 60;
const cookieName = 'my_mail_session';
const windowMs = 15 * 60 * 1000;

function sha256(value) {
  return createHash('sha256').update(value).digest('hex');
}

function sessionCookie(request, token) {
  const secure = process.env.VERCEL === '1' || new URL(request.url).protocol === 'https:';
  return cookieName + '=' + token + '; HttpOnly; Path=/; SameSite=Lax; Max-Age='
    + (token ? sessionLifetime : 0) + (secure ? '; Secure' : '');
}

function sessionId(request) {
  for (const part of (request.headers.get('cookie') || '').split(';')) {
    const [name, token] = part.trim().split('=');
    if (name === cookieName && /^[a-f0-9]{64}$/.test(token)) return sha256(token);
  }
  return null;
}

async function credentials(request, signup) {
  const input = await readJson(request);
  const enteredUsername = typeof input?.username === 'string' ? input.username.trim() : '';
  if (!/^[A-Za-z0-9_]{4,32}$/.test(enteredUsername)) {
    throw new HttpError(400, '아이디는 영문, 숫자, 밑줄(_)로 4~32자까지 입력해 주세요.');
  }
  if (typeof input.password !== 'string' || input.password.length > 128 || input.password.length < (signup ? 10 : 1)) {
    throw new HttpError(400, signup ? '비밀번호는 10~128자로 입력해 주세요.' : '비밀번호를 확인해 주세요.');
  }
  const username = enteredUsername.toLowerCase();
  if (!signup) return { username, password: input.password };
  const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new HttpError(400, '올바른 복구용 이메일 주소를 입력해 주세요.');
  }
  return { username, password: input.password, email };
}

async function countAttempt(db, key, limit) {
  const period = Math.floor(Date.now() / windowMs);
  const attempt = await db.collection('auth_attempts').findOneAndUpdate(
    { _id: sha256(key) + ':' + period },
    { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date((period + 1) * windowMs) } },
    { upsert: true, returnDocument: 'after', includeResultMetadata: false },
  );
  if (attempt.count > limit) throw new HttpError(429, '시도 횟수가 많습니다. 15분 후 다시 시도해 주세요.');
}

async function limitAttempts(db, request, action, username) {
  // Vercel sets this header at its network edge. Other deployments share a process-independent site limit.
  const source = process.env.VERCEL === '1' ? request.headers.get('x-vercel-forwarded-for') : 'site';
  await countAttempt(db, action + ':source:' + (source || 'site'), action === 'signup' ? 30 : 120);
  if (action === 'login') await countAttempt(db, 'login:username:' + username, 12);
}

async function createSession(db, userId) {
  const token = randomBytes(32).toString('hex');
  await db.collection('sessions').insertOne({
    _id: sha256(token),
    userId,
    expiresAt: new Date(Date.now() + sessionLifetime * 1000),
  });
  return token;
}

async function signup(request, db, { username, email, password }) {
  const salt = randomBytes(16).toString('hex');
  const hash = await hashPassword(password, salt, 64, scryptOptions);
  const userId = new ObjectId();
  // Reserve a session before creating the user so a signup can be retried if session creation fails.
  const token = await createSession(db, userId);
  try {
    await db.collection('users').insertOne({
      _id: userId, username, email, emailVerifiedAt: null, salt, passwordHash: hash.toString('hex'), createdAt: new Date(),
    });
  } catch (error) {
    await db.collection('sessions').deleteOne({ _id: sha256(token) });
    if (error.code === 11000 && error.keyPattern?.username) throw new HttpError(409, '이미 사용 중인 아이디입니다.');
    if (error.code === 11000 && error.keyPattern?.email) throw new HttpError(409, '이미 등록된 복구용 이메일입니다.');
    throw error;
  }
  return json({ user: { username } }, 201, sessionCookie(request, token));
}

async function login(request, db, { username, password }) {
  const user = await db.collection('users').findOne({ username });
  // Run one scrypt operation for both known and unknown usernames.
  const hash = await hashPassword(password, user?.salt || '0'.repeat(32), 64, scryptOptions);
  const expected = user ? Buffer.from(user.passwordHash, 'hex') : Buffer.alloc(64);
  if (!timingSafeEqual(hash, expected) || !user) {
    throw new HttpError(401, '아이디 또는 비밀번호를 확인해 주세요.');
  }
  const token = await createSession(db, user._id);
  return json({ user: { username } }, 200, sessionCookie(request, token));
}

async function findSessionUser(id) {
  const db = await getAuthDb();
  const session = await db.collection('sessions').findOne({ _id: id, expiresAt: { $gt: new Date() } });
  return session && db.collection('users').findOne(
    { _id: session.userId, username: { $type: 'string' } }, { projection: { username: 1 } },
  );
}

export async function requireSessionUser(request) {
  const id = sessionId(request);
  const user = id && await findSessionUser(id);
  if (!user) throw new HttpError(401, '로그인 후 이용해 주세요.');
  return user;
}

async function currentUser(request) {
  const id = sessionId(request);
  if (!id) return json({ user: null });
  const user = await findSessionUser(id);
  return json({ user: user ? { username: user.username } : null }, 200, user ? undefined : sessionCookie(request, ''));
}

export async function authRequest(action, request) {
  try {
    if (action === 'me') return await currentUser(request);
    checkOrigin(request);
    if (action === 'logout') {
      const id = sessionId(request);
      if (id) await (await getAuthDb()).collection('sessions').deleteOne({ _id: id });
      return json({ user: null }, 200, sessionCookie(request, ''));
    }
    const account = await credentials(request, action === 'signup');
    const db = await getAuthDb();
    await limitAttempts(db, request, action, account.username);
    if (action === 'signup') return await signup(request, db, account);
    return await login(request, db, account);
  } catch (error) {
    if (error instanceof HttpError) return json({ error: error.message }, error.status);
    return json({ error: '지금은 계정 서비스에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.' }, 503);
  }
}
