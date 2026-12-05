import { closeAuthDb, getAuthDb } from '../lib/mongodb.js';

try {
  const db = await getAuthDb();
  console.log(`${db.databaseName} 인증·보관함 컬렉션과 인덱스를 준비했습니다.`);
} catch {
  console.error('DB 초기화 실패. MONGODB_URI, Atlas 네트워크 허용 목록, DB 사용자 권한을 확인하세요.');
  process.exitCode = 1;
} finally {
  await closeAuthDb();
}
