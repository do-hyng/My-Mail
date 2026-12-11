// Sample accounts and messages for the mailbox layout. My Mail does not connect to any
// mail provider yet, so the interface labels everything from this module as an example.

export const FOLDERS = [
  { id: 'all', name: '전체메일' },
  { id: 'inbox', name: '받은메일함' },
  { id: 'sent', name: '보낸메일함' },
  { id: 'self', name: '내게쓴메일함' },
  { id: 'drafts', name: '임시보관함' },
  { id: 'spam', name: '스팸메일함' },
  { id: 'trash', name: '휴지통' },
];

export const PREVIEW_ACCOUNTS = [
  { id: 'gmail', provider: 'Gmail', mark: 'G', address: 'example@gmail.com' },
  { id: 'naver', provider: '네이버', mark: 'N', address: 'example@naver.com' },
  { id: 'kakao', provider: '카카오', mark: 'K', address: 'example@kakao.com' },
];

// Spam and trash stay out of the combined folder, as they do in most mail services.
const outsideAll = new Set(['spam', 'trash']);

const messages = [
  { id: 'g1', account: 'gmail', folder: 'inbox', from: '김서연', subject: '토요일 모임 장소 정리했어요', preview: '역 앞 카페가 공사 중이라 두 블록 옆으로 옮겼어요. 지도 링크 같이 보내요.', sentAt: '2026-12-11T09:42:00+09:00', unread: true },
  { id: 'g2', account: 'gmail', folder: 'inbox', from: '디자인 스터디', subject: '12월 발표 순서 공유드려요', preview: '이번 달은 세 명이 발표합니다. 자료는 전날 저녁까지 올려 주세요.', sentAt: '2026-12-10T18:05:00+09:00', unread: true },
  { id: 'g3', account: 'gmail', folder: 'inbox', from: '온라인 서점', subject: '주문하신 책이 오늘 출발해요', preview: '책 2권이 포장을 마치고 출발했어요. 내일 오후 도착 예정이에요.', sentAt: '2026-12-09T11:20:00+09:00', unread: false },
  { id: 'g4', account: 'gmail', folder: 'inbox', from: '클라우드 저장소', subject: '저장 공간의 80%를 사용하고 있어요', preview: '사진 백업이 멈추기 전에 필요 없는 파일을 정리해 보세요.', sentAt: '2026-12-06T08:00:00+09:00', unread: false },
  { id: 'g5', account: 'gmail', folder: 'sent', to: '김서연', subject: 'Re: 토요일 모임 장소 정리했어요', preview: '확인했어요. 저는 10분 정도 늦을 것 같아요.', sentAt: '2026-12-11T10:03:00+09:00', unread: false },
  { id: 'g6', account: 'gmail', folder: 'drafts', to: '디자인 스터디', subject: '발표 자료 초안', preview: '목차만 먼저 정리했어요. 사례는 두 개 정도 더 찾아볼게요.', sentAt: '2026-12-10T22:47:00+09:00', unread: false },
  { id: 'g7', account: 'gmail', folder: 'spam', from: '이벤트 당첨 안내', subject: '상품권 수령 대상자로 선정되었습니다', preview: '아래 링크에서 개인정보를 입력하면 바로 지급됩니다.', sentAt: '2026-12-08T03:12:00+09:00', unread: true },
  { id: 'n1', account: 'naver', folder: 'inbox', from: '동네 도서관', subject: '예약하신 도서가 도착했어요', preview: '12월 17일까지 대출 창구에서 찾아가 주세요.', sentAt: '2026-12-11T08:30:00+09:00', unread: true },
  { id: 'n2', account: 'naver', folder: 'inbox', from: '관리사무소', subject: '12월 관리비 고지서', preview: '이번 달 관리비 내역과 납부 기한을 안내해 드려요.', sentAt: '2026-12-10T09:00:00+09:00', unread: true },
  { id: 'n3', account: 'naver', folder: 'inbox', from: '건강검진센터', subject: '검진 결과를 확인해 주세요', preview: '지난달 받으신 검진의 결과지가 준비됐어요.', sentAt: '2026-12-07T14:10:00+09:00', unread: false },
  { id: 'n4', account: 'naver', folder: 'sent', to: '관리사무소', subject: '방문 차량 주차 등록 신청합니다', preview: '12월 20일 하루 방문 차량 한 대 등록 부탁드려요.', sentAt: '2026-12-10T09:40:00+09:00', unread: false },
  { id: 'n5', account: 'naver', folder: 'self', subject: '12월 가계부 메모', preview: '고정 지출 정리, 연말 모임 회비, 도서관 연체료 확인하기.', sentAt: '2026-12-09T21:15:00+09:00', unread: false },
  { id: 'n6', account: 'naver', folder: 'self', subject: '여권 사본 보관 위치', preview: '서랍 두 번째 칸 파일철, 사진 파일은 휴대폰 앨범에 있음.', sentAt: '2026-12-02T19:02:00+09:00', unread: false },
  { id: 'n7', account: 'naver', folder: 'trash', from: '쇼핑 알림', subject: '장바구니에 담은 상품을 잊지 마세요', preview: '담아 두신 상품의 재고가 얼마 남지 않았어요.', sentAt: '2026-12-05T12:00:00+09:00', unread: false },
  { id: 'k1', account: 'kakao', folder: 'inbox', from: '이민호', subject: '지난 주말 사진 보내요', preview: '용량이 커서 두 번에 나눠 보낼게요. 첫 번째 묶음이에요.', sentAt: '2026-12-10T20:21:00+09:00', unread: true },
  { id: 'k2', account: 'kakao', folder: 'inbox', from: '항공권 예약', subject: '예약이 확정되었어요', preview: '1월 출발 항공권의 예약 번호와 탑승 안내를 확인해 주세요.', sentAt: '2026-12-08T16:45:00+09:00', unread: false },
  { id: 'k3', account: 'kakao', folder: 'sent', to: '이민호', subject: 'Re: 지난 주말 사진 보내요', preview: '잘 받았어요. 두 번째 묶음도 기다릴게요.', sentAt: '2026-12-10T21:02:00+09:00', unread: false },
  { id: 'k4', account: 'kakao', folder: 'self', subject: '이사 체크리스트', preview: '인터넷 이전 신청, 전입 신고, 우편물 주소 변경.', sentAt: '2026-12-04T23:30:00+09:00', unread: false },
];

export function findAccount(accountId) {
  return PREVIEW_ACCOUNTS.find((account) => account.id === accountId) || null;
}

export function findFolder(folderId) {
  return FOLDERS.find((folder) => folder.id === folderId) || null;
}

export function folderMessages(accountId, folderId) {
  return messages
    .filter((message) => message.account === accountId &&
      (folderId === 'all' ? !outsideAll.has(message.folder) : message.folder === folderId))
    .sort((a, b) => Date.parse(b.sentAt) - Date.parse(a.sentAt));
}

export function unreadCount(accountId, folderId) {
  return folderMessages(accountId, folderId).filter((message) => message.unread).length;
}

const dateFormat = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', timeZone: 'Asia/Seoul' });

export function mailDate(sentAt) {
  return dateFormat.format(new Date(sentAt));
}
