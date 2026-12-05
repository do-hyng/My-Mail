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

Codex가 함께 작성한 변경은 해당 커밋 메시지 끝에 빈 줄을 두고 다음 줄을 추가합니다. `Squash and merge`를 할 때도 최종 커밋 메시지 끝에 이 줄이 있는지 확인합니다.

```text
Co-authored-by: Codex <codex@openai.com>
```

## PR과 병합

1. 작업 브랜치에서 `main`으로 PR을 엽니다.
2. PR의 '변경 내용'과 '확인 방법과 결과'에 변경 이유·동작과 실제 검증 결과를 적습니다. 매 PR에서 README를 확인하고 기능, 사용자 흐름, 설정, 실행법이 바뀌면 관련 설명을 함께 수정합니다.
3. `Files changed`에서 변경 사항을 확인하고 GitHub 필수 검사 `check`의 성공을 기다립니다.
4. `Squash and merge`로 병합합니다. 다른 사람의 필수 승인은 요구하지 않습니다.
5. 병합된 원격 작업 브랜치는 자동 삭제됩니다. 다음 작업은 다시 최신 `main`에서 새 브랜치로 시작합니다.

작업 기록은 PR에 남깁니다. 별도 Issue는 필요해서 명시적으로 만들기로 한 경우에만 사용합니다.

## 저장소 설정 기준

- 기본 브랜치: `main`
- 병합 방식: Squash만 허용
- 병합 후 원격 작업 브랜치 자동 삭제: 사용
- 자동 병합: 사용하지 않고 직접 확인 후 병합
- `main` 병합은 최신 기준 브랜치에 대해 GitHub Actions의 `check`가 통과한 PR에서 진행합니다. 관리자에게도 이 규칙이 적용됩니다. 필수 승인 인원은 0명입니다.

## 자동 검사

저장소 문서와 변경 줄의 공백 오류, 서버 및 DB 초기화 테스트, 프로덕션 빌드와 Chromium 화면 테스트를 확인합니다. 서버·브라우저 테스트는 실행 결과에 실패나 생략이 있거나 실행한 테스트가 0개면 통과할 수 없습니다. 실행 명령은 [README](README.md), GitHub에서 실행하는 단계는 [검사 워크플로](.github/workflows/ci.yml)에 있습니다.

README의 '화면과 명령' 표는 소스에서 생성합니다. 로컬에서는 Python 3를 준비하고 `npm run readme:sync`로 갱신합니다. 같은 저장소에서 연 PR의 표가 오래되면 해당 작업 브랜치의 README에 자동 반영한 뒤 새 커밋을 다시 검사합니다. 생성기나 CI 자체를 바꾸는 PR에서는 제안한 생성기를 로컬에서 먼저 실행합니다. 기능 설명과 설정 예시는 변경한 사람이 같은 PR에서 실제 동작에 맞춰 작성합니다.
