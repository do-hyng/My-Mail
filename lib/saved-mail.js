import { ObjectId } from 'mongodb';
import { requireSessionUser } from './auth.js';
import { checkOrigin, HttpError, json, readJson } from './http.js';
import { getAuthDb } from './mongodb.js';

const pageSize = 50;
const notFound = '저장한 메일을 찾을 수 없습니다.';

function publicItem(record) {
  const { title, url, done, createdAt } = record;
  return { id: record._id.toHexString(), title, url, done, createdAt };
}

function validateLink(input) {
  const title = typeof input?.title === 'string' ? input.title.trim() : '';
  if (!title || title.length > 120) throw new HttpError(400, '제목은 1~120자로 입력해 주세요.');
  const url = typeof input?.url === 'string' ? input.url.trim() : '';
  if (!url || url.length > 2048 || !/^https?:\/\//i.test(url) || /[\s\\]/.test(url)) {
    throw new HttpError(400, 'http:// 또는 https://로 시작하는 올바른 링크를 입력해 주세요.');
  }
  const parsed = URL.parse(url);
  if (!parsed || !parsed.hostname || parsed.username || parsed.password) {
    throw new HttpError(400, '계정 정보가 없는 웹 링크를 입력해 주세요.');
  }
  // Preserve the original query string and fragment, which web mail uses to locate a message.
  return { title, url };
}

async function runWithMailbox(request, operation) {
  try {
    const user = await requireSessionUser(request);
    if (request.method !== 'GET') checkOrigin(request);
    const db = await getAuthDb();
    return await operation(db.collection('saved_mail'), user._id);
  } catch (error) {
    if (error instanceof HttpError) return json({ error: error.message }, error.status);
    return json({ error: '저장한 메일을 불러오거나 변경할 수 없습니다. 잠시 후 다시 시도해 주세요.' }, 503);
  }
}

export function listSavedMail(request) {
  return runWithMailbox(request, async (mail, ownerId) => {
    const filter = { ownerId };
    const cursor = new URL(request.url).searchParams.get('cursor');
    if (cursor !== null) {
      const parts = /^(\d{1,13})\.([0-9a-f]{24})$/i.exec(cursor);
      if (!parts) throw new HttpError(400, '목록 위치가 올바르지 않습니다.');
      const createdAt = new Date(Number(parts[1]));
      filter.$or = [{ createdAt: { $lt: createdAt } }, { createdAt, _id: { $lt: new ObjectId(parts[2]) } }];
    }
    const records = await mail.find(filter).sort({ createdAt: -1, _id: -1 }).limit(pageSize + 1).toArray();
    const page = records.slice(0, pageSize);
    const last = page.at(-1);
    const nextCursor = records.length > pageSize ? last.createdAt.getTime() + '.' + last._id.toHexString() : null;
    return json({ items: page.map(publicItem), nextCursor });
  });
}

export function addSavedMail(request) {
  return runWithMailbox(request, async (mail, ownerId) => {
    const { title, url } = validateLink(await readJson(request));
    const record = { _id: new ObjectId(), ownerId, title, url, done: false, createdAt: new Date() };
    await mail.insertOne(record);
    return json({ item: publicItem(record) }, 201);
  });
}

async function itemFilter(context, ownerId) {
  const { id } = await context.params;
  if (!/^[a-f0-9]{24}$/i.test(id)) throw new HttpError(404, notFound);
  return { _id: new ObjectId(id), ownerId };
}

export function setSavedMailDone(request, context) {
  return runWithMailbox(request, async (mail, ownerId) => {
    const filter = await itemFilter(context, ownerId);
    const input = await readJson(request);
    if (typeof input?.done !== 'boolean') throw new HttpError(400, '완료 상태가 올바르지 않습니다.');
    const updated = await mail.findOneAndUpdate(filter, { $set: { done: input.done } }, { returnDocument: 'after' });
    if (!updated) throw new HttpError(404, notFound);
    return json({ item: publicItem(updated) });
  });
}

export function removeSavedMail(request, context) {
  return runWithMailbox(request, async (mail, ownerId) => {
    const filter = await itemFilter(context, ownerId);
    const deleted = await mail.deleteOne(filter);
    if (!deleted.deletedCount) throw new HttpError(404, notFound);
    return json({ ok: true });
  });
}
