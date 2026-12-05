'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

export default function AuthForm({ mode }) {
  const isSignup = mode === 'signup';
  const router = useRouter();
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [message, setMessage] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    async function checkSession() {
      try {
        const response = await fetch('/api/auth/me', { cache: 'no-store', signal: controller.signal });
        if (response.ok && (await response.json()).user && !controller.signal.aborted) {
          router.replace('/');
        }
      } catch {
        // A session check can fail while offline. The form still allows a fresh sign-in.
      }
    }
    checkSession();
    return () => controller.abort();
  }, [router]);

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const fields = event.currentTarget.elements;
    const username = fields.username.value.trim();
    const password = fields.password.value;
    const email = isSignup ? fields.email.value.trim() : '';
    const errors = {};
    if (!username) errors.username = '아이디를 입력해 주세요.';
    else if (!/^[A-Za-z0-9_]{4,32}$/.test(username)) {
      errors.username = '영문, 숫자, 밑줄(_)로 4~32자의 아이디를 입력해 주세요.';
    }
    if (isSignup) {
      if (!email) errors.email = '비밀번호 찾기용 이메일을 입력해 주세요.';
      else if (!fields.email.validity.valid || !email.split('@')[1]?.includes('.')) {
        errors.email = '이메일 주소를 확인해 주세요.';
      }
    }
    if (!password) errors.password = '비밀번호를 입력해 주세요.';
    else if (isSignup && password.length < 10) errors.password = '비밀번호는 10자 이상 입력해 주세요.';
    if (isSignup) {
      const confirmation = fields.passwordConfirm.value;
      if (!confirmation) errors.passwordConfirm = '비밀번호를 한 번 더 입력해 주세요.';
      else if (confirmation !== password) errors.passwordConfirm = '비밀번호가 일치하지 않아요.';
    }
    setMessage('');
    setFieldErrors(errors);
    const firstInvalid = Object.keys(errors)[0];
    if (firstInvalid) {
      fields[firstInvalid].focus();
      return;
    }

    setBusy(true);
    try {
      const response = await fetch('/api/auth/' + mode, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(isSignup ? { username, password, email } : { username, password }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.user) {
        setMessage(result?.error || '요청을 처리하지 못했어요. 잠시 후 다시 시도해 주세요.');
        setBusy(false);
        return;
      }
      router.replace('/');
      router.refresh();
    } catch {
      setMessage('서버에 연결하지 못했어요. 연결 상태를 확인하고 다시 시도해 주세요.');
      setBusy(false);
    }
  }

  function clearError(event) {
    const name = event.target.name;
    if (fieldErrors[name]) setFieldErrors((current) => ({ ...current, [name]: undefined }));
    if (name === 'password' && fieldErrors.passwordConfirm && event.target.value &&
        event.currentTarget.elements.passwordConfirm.value === event.target.value) {
      setFieldErrors((current) => ({ ...current, passwordConfirm: undefined }));
    }
    if (message) setMessage('');
  }

  return (
    <form className="auth-form" method="post" onSubmit={submit} onChange={clearError} noValidate aria-busy={busy}>
      <div className="auth-control">
        <label htmlFor="auth-username">아이디</label>
        <input id="auth-username" name="username" type="text" required autoComplete="username"
          minLength={4} maxLength={32} autoCapitalize="none" spellCheck={false} readOnly={busy}
          aria-invalid={Boolean(fieldErrors.username)}
          aria-describedby={fieldErrors.username ? 'username-error' : isSignup ? 'username-hint' : undefined} />
        {fieldErrors.username
          ? <p id="username-error" className="auth-field-error">{fieldErrors.username}</p>
          : isSignup && <p id="username-hint" className="auth-hint">영문·숫자·밑줄(_) 4~32자. 대소문자는 구분하지 않아요.</p>}
      </div>
      {isSignup && (
        <div className="auth-control">
          <label htmlFor="auth-email">이메일</label>
          <input id="auth-email" name="email" type="email" required autoComplete="email" maxLength={254}
            autoCapitalize="none" spellCheck={false} placeholder="name@example.com" readOnly={busy}
            aria-invalid={Boolean(fieldErrors.email)} aria-describedby={fieldErrors.email ? 'email-error' : 'email-hint'} />
          {fieldErrors.email
            ? <p id="email-error" className="auth-field-error">{fieldErrors.email}</p>
            : <p id="email-hint" className="auth-hint">비밀번호를 찾을 때 사용할 이메일이에요.</p>}
        </div>
      )}
      <div className="auth-control">
        <label htmlFor="auth-password">비밀번호</label>
        <div className="auth-secret">
          <input id="auth-password" name="password" type={visible ? 'text' : 'password'} required
            autoComplete={isSignup ? 'new-password' : 'current-password'} maxLength={128}
            minLength={isSignup ? 10 : undefined} readOnly={busy} spellCheck={false} autoCapitalize="none"
            aria-invalid={Boolean(fieldErrors.password)}
            aria-describedby={fieldErrors.password ? 'password-error' : isSignup ? 'password-hint' : undefined} />
          <button type="button" className="auth-reveal" aria-pressed={visible} aria-label="비밀번호 표시"
            onClick={() => setVisible(!visible)} aria-controls="auth-password">{visible ? '숨기기' : '보기'}</button>
        </div>
        {fieldErrors.password
          ? <p id="password-error" className="auth-field-error">{fieldErrors.password}</p>
          : isSignup && <p id="password-hint" className="auth-hint">10자 이상 입력해 주세요.</p>}
      </div>
      {isSignup && (
        <div className="auth-control">
          <label htmlFor="auth-password-confirm">비밀번호 확인</label>
          <input id="auth-password-confirm" name="passwordConfirm" type="password" required autoComplete="new-password"
            maxLength={128} readOnly={busy} spellCheck={false} autoCapitalize="none"
            aria-invalid={Boolean(fieldErrors.passwordConfirm)}
            aria-describedby={fieldErrors.passwordConfirm ? 'password-confirm-error' : undefined} />
          {fieldErrors.passwordConfirm && <p id="password-confirm-error" className="auth-field-error">{fieldErrors.passwordConfirm}</p>}
        </div>
      )}
      {message && <p role="alert" className="auth-message">{message}</p>}
      <button className="auth-submit" type="submit" disabled={busy}>
        {busy ? '잠시만 기다려 주세요…' : isSignup ? '가입하기' : '로그인'}
        {!busy && <span aria-hidden="true">→</span>}
      </button>
    </form>
  );
}
