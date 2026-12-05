# My Mail (MM)

여러 메일 계정을 한곳에서 관리

**My Mail (MM)**은 개인 개발 프로젝트입니다. GitHub 저장소 이름은 `My-Mail`입니다.

Gmail, 네이버, 카카오메일 등 여러 서비스의 메일을 모아 보고, 같은 서비스의 계정을 여러 개 연결해 계정별로도 확인하는 것을 목표로 합니다.

## 현재 상태

홈에서 My Mail을 소개하고 이메일과 비밀번호로 가입하거나 로그인할 수 있습니다. 로그인하면 홈에서 계정 이메일을 확인하고 로그아웃할 수 있습니다. My Mail 계정과 외부 메일 계정 연결은 별도입니다.

Next.js와 MongoDB를 사용합니다. DB 리전은 AWS 서울(`ap-northeast-2`)이며, 향후 Vercel 배포 시 서버 함수가 실행될 리전도 서울(`icn1`)로 지정했습니다. 메일 서비스 연결과 Vercel 배포는 후속 작업입니다.

## 만들 기능

- 여러 서비스와 여러 메일 계정 연결
- 연결한 계정의 메일을 한곳에서 조회
- 서비스별·계정별 메일 필터링
- 메일 검색과 상세 내용 확인

## 로컬 실행

Node.js 24와 MongoDB 연결 주소를 준비합니다. Atlas를 사용할 때는 앱을 실행할 IP를 허용하고, 앱 전용 DB 사용자에게 `My-Mail` 데이터베이스의 `readWrite` 권한을 부여합니다.

```bash
git clone https://github.com/do-hyng/My-Mail.git
cd My-Mail
npm ci
```

프로젝트 루트에 `.env.example`을 복사해 `.env.local`을 만들고 `MONGODB_URI`에 연결 주소를 설정합니다. 로컬 MongoDB를 쓴다면 예시의 주소를 그대로 사용할 수 있습니다. 앱이 사용하는 DB 이름은 `My-Mail`입니다.

```bash
npm run db:init
npm run dev
```

[로컬 홈](http://localhost:3000)에서 회원가입과 로그인을 확인합니다. DB 초기화 명령은 회원, 세션, 인증 시도 컬렉션과 인덱스를 생성합니다. 비밀번호는 사용자별 salt를 적용한 scrypt 해시로 저장하고, 세션은 7일 후 만료됩니다.

## 검증

```bash
npm test
npm run build
```

인증 통합 테스트는 임시 MongoDB에서 실행됩니다. 첫 실행 시 테스트용 MongoDB 실행 파일을 다운로드할 수 있습니다.

## 작업 방식

최신 `main`에서 작업 브랜치를 만들고, 변경 내용과 검증 결과를 PR에 기록합니다. 직접 확인한 뒤 `Squash and merge`로 병합합니다. 자세한 명령과 규칙은 [CONTRIBUTING.md](CONTRIBUTING.md)를 참고하세요.

GitHub Actions는 `main` 대상 PR과 병합된 커밋에서 인증 통합 테스트와 프로덕션 빌드를 실행합니다.
