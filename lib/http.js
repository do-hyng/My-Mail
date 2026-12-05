const bodyLimit = 4096;

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function json(body, status = 200, cookie) {
  const headers = { 'Cache-Control': 'private, no-store' };
  if (cookie) headers['Set-Cookie'] = cookie;
  return Response.json(body, { status, headers });
}

export function checkOrigin(request) {
  const url = new URL(request.url);
  const host = request.headers.get('host') || url.host;
  const protocol = process.env.VERCEL === '1' ? 'https:' : url.protocol;
  if (request.headers.get('origin') !== protocol + '//' + host) {
    throw new HttpError(403, '같은 사이트에서 다시 시도해 주세요.');
  }
}

export async function readJson(request) {
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    throw new HttpError(415, 'JSON 형식으로 입력해 주세요.');
  }
  if (Number(request.headers.get('content-length')) > bodyLimit) {
    throw new HttpError(413, '입력한 내용이 너무 깁니다.');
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
          throw new HttpError(413, '입력한 내용이 너무 깁니다.');
        }
        chunks.push(value);
      }
    } finally {
      reader.releaseLock();
    }
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new HttpError(400, '입력 내용을 확인해 주세요.');
  }
}
