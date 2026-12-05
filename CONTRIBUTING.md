# My Mail 작업 규칙

혼자 개발하는 프로젝트입니다. 기본 브랜치는 `main`이며, 별도의 `develop` 브랜치는 사용하지 않습니다.

## 작업 시작

최신 `main`에서 작업마다 새 브랜치를 만듭니다. 아래의 `feat/mail-connect`는 예시 이름입니다.

```bash
git switch main
git pull --ff-only origin main
git switch -c feat/mail-connect
```

| 접두사 | 용도 | 예시 |
| --- | --- | --- |
| `feat/` | 새 기능 | `feat/mail-connect` |
| `fix/` | 오류 수정 | `fix/account-filter` |
| `docs/` | 문서 | `docs/setup-guide` |
| `chore/` | 개발 환경·설정 | `chore/initial-setup` |

## 커밋과 업로드

변경 파일을 확인하고, 한 가지 목적의 변경을 커밋합니다. `.env`, 메일 계정 비밀번호, 접근 토큰, 실제 메일 데이터는 커밋하지 않습니다. `.env.example`에는 변수 이름과 비밀값이 없는 예시만 작성합니다.

```bash
git status
git add .
git diff --staged
git commit -m "feat: 메일 계정 연결 추가"
git push -u origin feat/mail-connect
```

커밋 메시지는 `feat:`, `fix:`, `docs:`, `chore:`, `refactor:`, `test:` 등 변경 목적과 짧은 설명으로 작성합니다.

## PR과 병합

1. 작업 브랜치에서 `main`으로 PR을 엽니다.
2. 변경 이유·동작과 실제 확인한 방법·결과를 PR에 적습니다. 실행하지 않은 검사는 실행했다고 기록하지 않습니다.
3. `Files changed`에서 변경 사항을 직접 확인합니다. 자동 검사가 설정되어 있다면 성공 여부도 확인합니다.
4. `Squash and merge`로 병합합니다. 다른 사람의 필수 승인은 요구하지 않습니다.
5. 병합된 원격 작업 브랜치는 자동 삭제됩니다. 다음 작업은 다시 최신 `main`에서 새 브랜치로 시작합니다.

작업 기록은 PR에 남깁니다. 별도 Issue는 필요해서 명시적으로 만들기로 한 경우에만 사용합니다.

## 저장소 설정 기준

- 기본 브랜치: `main`
- 병합 방식: Squash만 허용
- 병합 후 원격 작업 브랜치 자동 삭제: 사용
- 자동 병합: 사용하지 않고 직접 확인 후 병합
- 브랜치 보호·필수 승인·필수 상태 검사: 현재 설정하지 않음

위 작업 순서는 운영 규칙이며 GitHub에서 강제로 적용하는 브랜치 보호 규칙은 아닙니다.

## 자동 검사

PR에서 `npm test`와 `npm run build`를 실행해 확인합니다. [GitHub Actions 워크플로](.github/workflows/ci.yml)는 Node.js 24에서 같은 명령을 실행합니다. 인증 테스트에는 임시 MongoDB를 사용합니다.
