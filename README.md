# My Mail (MM)

여러 메일 계정을 한곳에서 관리

**My Mail (MM)**은 개인 개발 프로젝트입니다. GitHub 저장소 이름은 `My-Mail`입니다.

Gmail, 네이버, 카카오메일 등 여러 서비스의 메일을 모아 보고, 같은 서비스의 계정을 여러 개 연결해 계정별로도 확인하는 것을 목표로 합니다.

## 현재 상태

아이디와 비밀번호로 로그인하면 개인 메일 보관함이 열립니다. 회원가입 양식은 아이디, 복구 이메일, 비밀번호, 비밀번호 확인 순서입니다. 아이디는 영문, 숫자, 밑줄을 조합한 4~32자이며 대소문자를 구분하지 않습니다. 복구 이메일 인증과 비밀번호 재설정 메일 발송은 Vercel 배포 시 Google SMTP를 연결할 때 추가할 예정입니다.

보관함에는 다시 볼 메일의 제목과 원본 링크를 저장할 수 있습니다. 저장한 계정으로 원본을 열고, 확인 완료로 표시하거나 보관함에서 삭제할 수 있습니다.

Next.js와 MongoDB를 사용합니다. DB 리전은 AWS 서울(`ap-northeast-2`)이며 Vercel 서버 함수 리전은 서울(`icn1`)로 설정했습니다.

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

[로컬 홈](http://127.0.0.1:3180)에서 가입하고 보관함에 메일 제목과 링크를 입력합니다. 개발 서버와 프로덕션 빌드의 로컬 실행 명령은 모두 이 PC의 루프백 주소에 바인딩됩니다. DB 초기화 명령은 회원, 세션, 인증 시도 및 보관함 컬렉션과 인덱스를 생성합니다. 비밀번호는 사용자별 salt를 적용한 scrypt 해시로 저장하고, 세션은 7일 후 만료됩니다.

## Vercel 설정

프로젝트 루트를 Next.js 앱으로 연결하고 Production 환경의 `MONGODB_URI`에 앱 전용 Atlas 연결 주소를 설정합니다. Atlas IP 허용 목록에는 실제 서버가 사용하는 발신 주소가 포함되어야 합니다. `vercel.json`의 `icn1`은 서버 함수 리전 설정입니다.

## 검증

Node.js 24를 사용합니다. 화면 테스트는 Chromium과 프로덕션 빌드로 실행합니다.

```bash
npm test
npx playwright install chromium
npm run build
npm run test:e2e
```

인증, 보관함, DB 초기화 및 브라우저 테스트는 각각 테스트용 MongoDB에서 실행됩니다. 첫 실행 시 테스트용 MongoDB 실행 파일을 다운로드할 수 있습니다.

## 화면과 명령

페이지나 npm 명령을 바꾸면 PR에서 아래 목록이 자동으로 갱신됩니다. 로컬에서는 `npm run readme:sync`로 미리 확인할 수 있습니다.

<!-- mm:usage:start -->

**화면 경로**

`/` (홈) · `/login` (로그인) · `/signup` (회원가입)

**실행 명령**

| 명령 | 용도 |
| --- | --- |
| `npm run build` | 프로덕션 빌드 |
| `npm run db:init` | MongoDB 컬렉션과 인덱스 준비 |
| `npm run dev` | 로컬 개발 서버 시작 |
| `npm run readme:sync` | 프로젝트 스크립트 |
| `npm start` | 빌드한 앱 실행 |
| `npm test` | 서버 및 DB 초기화 테스트 |
| `npm run test:e2e` | 브라우저 테스트 |

<!-- mm:usage:end -->

## 작업 방식

최신 `main`에서 작업 브랜치를 만들고, 변경 내용과 검증 결과를 PR에 기록합니다. 직접 확인한 뒤 `Squash and merge`로 병합합니다. Codex가 함께 작성한 변경은 최종 커밋에 공동 작성자로 표시합니다. [작업 규칙](CONTRIBUTING.md)

GitHub Actions는 `main` 대상 PR과 `main`에 들어온 커밋에서 저장소 문서, 서버 테스트, 프로덕션 빌드와 브라우저 테스트를 검사합니다. 세 작업이 모두 성공해야 필수 검사 `check`가 통과합니다. 운영 배포는 별도로 진행합니다.
