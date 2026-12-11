// Connection plans for the mail services My Mail will support. Each provider uses the most
// capable access its service offers: Gmail through Google sign-in and the Gmail API, the others
// through IMAP/SMTP. Nothing here connects to a provider yet; the add-account screen only shows
// these plans, and the connect buttons stay disabled until account connection is built.

export const CAPABILITIES = [
  { id: 'folders', name: '메일함' },
  { id: 'read', name: '읽기' },
  { id: 'organize', name: '정리' },
  { id: 'send', name: '보내기' },
  { id: 'search', name: '검색' },
  { id: 'updates', name: '새 메일' },
];

const imapCapabilities = {
  folders: '받은메일함, 보낸메일함, 임시보관함, 휴지통 등 서비스가 IMAP으로 제공하는 메일함',
  read: '메일 목록, 본문, 첨부파일',
  organize: '읽음과 안 읽음 표시, 중요 표시, 다른 메일함으로 이동, 휴지통 이동과 삭제',
  send: '새 메일, 답장, 전달을 SMTP로 보내기',
  search: '보낸 사람, 받는 사람, 제목, 본문, 날짜로 메일 서버에서 검색',
  updates: '주기적으로 메일 서버에 새 메일 확인',
};

function imapSteps(settingsPath, passwordName) {
  return [
    settingsPath + '에서 IMAP/SMTP 사용을 ‘사용함’으로 바꿔요.',
    '계정 보안 설정에서 2단계 인증을 켜고 ' + passwordName + '를 만들어요. 둘 다 필수예요.',
    '연결 기능이 준비되면 메일 주소와 ' + passwordName + '로 연결해요.',
  ];
}

export const MAIL_PROVIDERS = [
  {
    id: 'gmail',
    name: 'Gmail',
    mark: 'G',
    domains: ['gmail.com'],
    method: 'oauth',
    methodName: 'Google 로그인',
    connectLabel: 'Google 계정으로 연결',
    steps: [
      '‘Google 계정으로 연결’을 눌러요.',
      'Google 화면에서 연결할 계정을 골라 로그인해요.',
      'My Mail이 요청한 Gmail 권한을 확인하고 허용해요.',
    ],
    privacy: 'Google 비밀번호는 Google 화면에만 입력해요. My Mail은 비밀번호를 받지 않아요.',
    capabilities: {
      folders: '받은편지함, 보낸편지함, 임시보관함, 스팸, 휴지통, 별표, 중요와 직접 만든 라벨',
      read: '메일 목록, 대화별 묶음, 본문, 첨부파일',
      organize: '읽음과 안 읽음 표시, 별표, 라벨 붙이기, 보관처리, 휴지통 이동과 복원',
      send: '새 메일, 답장, 전달, 임시보관함 저장',
      search: 'Gmail 검색 연산자 그대로 검색',
      updates: 'Gmail 푸시 알림과 주기적 확인으로 새 메일 반영',
    },
  },
  {
    id: 'naver',
    name: '네이버 메일',
    mark: 'N',
    domains: ['naver.com'],
    method: 'imap',
    methodName: 'IMAP/SMTP',
    connectLabel: '네이버 메일 연결',
    passwordName: '애플리케이션 비밀번호',
    servers: {
      imap: { host: 'imap.naver.com', port: 993, security: 'SSL' },
      smtp: { host: 'smtp.naver.com', port: 587, security: 'TLS' },
    },
    steps: imapSteps('네이버 메일 환경설정의 POP3/IMAP 설정', '애플리케이션 비밀번호'),
    capabilities: imapCapabilities,
  },
  {
    id: 'kakao',
    name: '카카오메일',
    mark: 'K',
    domains: ['kakao.com'],
    method: 'imap',
    methodName: 'IMAP/SMTP',
    connectLabel: '카카오메일 연결',
    passwordName: '앱 비밀번호',
    servers: {
      imap: { host: 'imap.kakao.com', port: 993, security: 'SSL' },
      smtp: { host: 'smtp.kakao.com', port: 465, security: 'SSL' },
    },
    steps: imapSteps('카카오메일 설정의 IMAP/POP3 메뉴', '앱 비밀번호'),
    capabilities: imapCapabilities,
  },
  {
    id: 'daum',
    name: '다음 메일',
    mark: 'D',
    domains: ['daum.net', 'hanmail.net'],
    method: 'imap',
    methodName: 'IMAP/SMTP',
    connectLabel: '다음 메일 연결',
    passwordName: '앱 비밀번호',
    servers: {
      imap: { host: 'imap.daum.net', port: 993, security: 'SSL' },
      smtp: { host: 'smtp.daum.net', port: 465, security: 'SSL' },
    },
    steps: imapSteps('다음 메일 환경설정의 IMAP/POP3 메뉴', '앱 비밀번호'),
    capabilities: imapCapabilities,
  },
];

export function findProvider(providerId) {
  return MAIL_PROVIDERS.find((provider) => provider.id === providerId) || null;
}
