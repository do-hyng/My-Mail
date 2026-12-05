import { MongoClient } from 'mongodb';

export const DATABASE_NAME = 'My-Mail';
let connection;

export async function ensureAuthIndexes(db) {
  await Promise.all([
    db.collection('users').createIndex({ email: 1 }, { unique: true, name: 'unique_email' }),
    db.collection('users').createIndex({ username: 1 }, {
      unique: true, name: 'unique_username', partialFilterExpression: { username: { $type: 'string' } },
    }),
    db.collection('sessions').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0, name: 'expire_sessions' }),
    db.collection('auth_attempts').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0, name: 'expire_attempts' }),
    db.collection('saved_mail').createIndex({ ownerId: 1, createdAt: -1, _id: -1 }, { name: 'owner_newest' }),
  ]);
  return db;
}

async function connect() {
  if (!process.env.MONGODB_URI) throw new Error('Missing MongoDB configuration');
  const client = new MongoClient(process.env.MONGODB_URI, {
    appName: 'My-Mail',
    serverSelectionTimeoutMS: 5000,
    maxPoolSize: 10,
  });
  try {
    await client.connect();
    const db = await ensureAuthIndexes(client.db(DATABASE_NAME));
    return { client, db };
  } catch (error) {
    await client.close();
    throw error;
  }
}

export async function getAuthDb() {
  connection ??= connect().catch((error) => {
    connection = undefined;
    throw error;
  });
  return (await connection).db;
}

export async function closeAuthDb() {
  const current = connection;
  connection = undefined;
  if (current) await (await current).client.close();
}
