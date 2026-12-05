import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { MongoClient } from 'mongodb';
import { MongoMemoryServer } from 'mongodb-memory-server';

const run = promisify(execFile);
const script = fileURLToPath(new URL('../scripts/init-db.mjs', import.meta.url));

function initializeDatabase(uri) {
  return run(process.execPath, [script], {
    env: { ...process.env, MONGODB_URI: uri },
    timeout: 15_000,
    windowsHide: true,
  });
}

test('db:init can run twice on existing accounts and prepares the indexes used by auth and saved mail', async (t) => {
  const mongod = await MongoMemoryServer.create();
  const client = new MongoClient(mongod.getUri());
  t.after(async () => {
    await client.close();
    await mongod.stop();
  });

  const db = client.db('My-Mail');
  const legacyUsers = [
    { _id: 'first', email: 'first@example.test' },
    { _id: 'second', email: 'second@example.test' },
  ];
  await db.collection('users').insertMany(legacyUsers);
  await initializeDatabase(mongod.getUri());
  await initializeDatabase(mongod.getUri());

  assert.deepEqual(await db.collection('users').find().sort({ _id: 1 }).toArray(), legacyUsers);
  const userIndexes = await db.collection('users').indexes();
  assert.partialDeepStrictEqual(userIndexes.find(index => index.key.email), {
    key: { email: 1 }, unique: true,
  });
  assert.partialDeepStrictEqual(userIndexes.find(index => index.key.username), {
    key: { username: 1 }, unique: true, partialFilterExpression: { username: { $type: 'string' } },
  });
  for (const collection of ['sessions', 'auth_attempts']) {
    assert.partialDeepStrictEqual(await db.collection(collection).indexes(), [
      { key: { expiresAt: 1 }, expireAfterSeconds: 0 },
    ]);
  }
  const mailIndexes = await db.collection('saved_mail').indexes();
  const paginationIndex = mailIndexes.find(index => index.key.ownerId);
  assert.ok(paginationIndex, 'saved mail needs the owner and newest-first pagination index');
  assert.deepEqual(Object.entries(paginationIndex.key), [['ownerId', 1], ['createdAt', -1], ['_id', -1]]);
});

test('db:init exits with an error when the connection URI is missing', async () => {
  await assert.rejects(initializeDatabase(''), {
    code: 1,
    stderr: /DB 초기화 실패/,
  });
});
