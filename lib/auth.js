import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { ObjectId } from 'mongodb';
import { getAuthDb } from './mongodb.js';

const hashPassword = promisify(scrypt);
const scryptOptions = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const sessionLifetime = 7 * 24 * 60 * 60;
const cookieName = 'my_mail_session';
const windowMs = 15 * 60 * 1000;
const bodyLimit = 4096;

class AuthError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function sha256(value) {
  return createHash('sha256').update(value).digest('hex');
}

function json(body, status = 200, cookie) {
  const headers = { 'Cache-Control': 'private, no-store' };
  if (cookie) headers['Set-Cookie'] = cookie;
  return Response.json(body, { status, headers });
}

function checkOrigin(request) {
  const url = new URL(request.url);
  const host = request.headers.get('host') || url.host;
  const protocol = process.env.VERCEL === '1' ? 'https:' : url.protocol;
  if (request.headers.get('origin') !== protocol + '//' + host) {
    throw new AuthError(403, '같은 사이트에서 다시 시도해 주세요.');
  }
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
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    throw new AuthError(415, 'JSON 형식으로 입력해 주세요.');
  }
  if (Number(request.headers.get('content-length')) > bodyLimit) {
    throw new AuthError(413, '입력한 내용이 너무 깁니다.');
  }
  const reader = request.body?.getReader();
  const chunks = [];
  let size = 0;
  if (reader) {
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > bodyLimit) {
          await reader.cancel();
          throw new AuthError(413, '입력한 내용이 너무 깁니다.');
        }
        chunks.push(value);
      }
    } finally {
      reader.releaseLock();
    }
  }
  let input;
  try {
    input = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new AuthError(400, '입력 내용을 확인해 주세요.');
  }
  const email = typeof input?.email === 'string' ? input.email.trim().toLowerCase() : '';
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new AuthError(400, '올바른 이메일 주소를 입력해 주세요.');
  }
  if (typeof input.password !== 'string' || input.password.length > 128 || input.password.length < (signup ? 10 : 1)) {
    throw new AuthError(400, signup ? '비밀번호는 10~128자로 입력해 주세요.' : '비밀번호를 확인해 주세요.');
  }
  return { email, password: input.password };
}

async function countAttempt(db, key, limit) {
  const period = Math.floor(Date.now() / windowMs);
  const attempt = await db.collection('auth_attempts').findOneAndUpdate(
    { _id: sha256(key) + ':' + period },
    { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date((period + 1) * windowMs) } },
    { upsert: true, returnDocument: 'after', includeResultMetadata: false },
  );
  if (attempt.count > limit) throw new AuthError(429, '시도 횟수가 많습니다. 15분 후 다시 시도해 주세요.');
}

async function limitAttempts(db, request, action, email) {
  // Vercel sets this header at its network edge. Other deployments share a process-independent site limit.
  const source = process.env.VERCEL === '1' ? request.headers.get('x-vercel-forwarded-for') : 'site';
  await countAttempt(db, action + ':source:' + (source || 'site'), action === 'signup' ? 30 : 120);
  if (action === 'login') await countAttempt(db, 'login:email:' + email, 12);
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

async function signup(request, db, email, password) {
  const salt = randomBytes(16).toString('hex');
  const hash = await hashPassword(password, salt, 64, scryptOptions);
  const userId = new ObjectId();
  // Reserve a session before creating the user so a signup can be retried if session creation fails.
  const token = await createSession(db, userId);
  try {
    await db.collection('users').insertOne({
      _id: userId, email, salt, passwordHash: hash.toString('hex'), createdAt: new Date(),
    });
  } catch (error) {
    await db.collection('sessions').deleteOne({ _id: sha256(token) });
    if (error.code === 11000) throw new AuthError(409, '이미 가입한 이메일입니다. 로그인해 주세요.');
    throw error;
  }
  return json({ user: { email } }, 201, sessionCookie(request, token));
}

async function login(request, db, email, password) {
  const user = await db.collection('users').findOne({ email });
  // Run one scrypt operation for both known and unknown addresses.
  const hash = await hashPassword(password, user?.salt || '0'.repeat(32), 64, scryptOptions);
  const expected = user ? Buffer.from(user.passwordHash, 'hex') : Buffer.alloc(64);
  if (!timingSafeEqual(hash, expected) || !user) {
    throw new AuthError(401, '이메일 또는 비밀번호를 확인해 주세요.');
  }
  const token = await createSession(db, user._id);
  return json({ user: { email } }, 200, sessionCookie(request, token));
}

async function currentUser(request) {
  const id = sessionId(request);
  if (!id) return json({ user: null });
  const db = await getAuthDb();
  const session = await db.collection('sessions').findOne({ _id: id, expiresAt: { $gt: new Date() } });
  const user = session && await db.collection('users').findOne(
    { _id: session.userId }, { projection: { email: 1, _id: 0 } },
  );
  return json({ user }, 200, user ? undefined : sessionCookie(request, ''));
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
    const { email, password } = await credentials(request, action === 'signup');
    const db = await getAuthDb();
    await limitAttempts(db, request, action, email);
    if (action === 'signup') return await signup(request, db, email, password);
    return await login(request, db, email, password);
  } catch (error) {
    if (error instanceof AuthError) return json({ error: error.message }, error.status);
    return json({ error: '지금은 계정 서비스에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.' }, 503);
  }
}
