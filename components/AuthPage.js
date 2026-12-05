import Link from 'next/link';
import Brand from './Brand';
import AuthForm from './AuthForm';
import '../app/auth.css';

export default function AuthPage({ mode }) {
  const isSignup = mode === 'signup';
  return (
    <div className="auth-page">
      <header className="auth-header">
        <div className="auth-header-inner">
          <Brand />
          <Link className="auth-back" href="/"><span aria-hidden="true">←</span> 홈으로</Link>
        </div>
      </header>
      <main className="auth-main">
        <div className="auth-layout">
          <div className="auth-illustration" aria-hidden="true">
            <div className="auth-postcard">
              <span className="auth-edge" />
              <span className="auth-stamp"><img src="/mm.svg" alt="" /></span>
              <span className="auth-inkring" />
              <span className="auth-inklines" />
              <span className="auth-script">My Mail</span>
              <span className="auth-address" />
            </div>
            <div className="auth-envelope"><span /></div>
          </div>
          <div className="auth-form-panel">
            <h1>{isSignup ? '회원가입' : '로그인'}</h1>
            <p className="auth-lead">{isSignup ? 'My Mail에서 사용할 계정을 만들어 주세요.' : 'My Mail 아이디와 비밀번호를 입력해 주세요.'}</p>
            <AuthForm key={mode} mode={mode} />
            <p className="auth-switch">
              {isSignup ? '이미 계정이 있나요?' : '처음 방문하셨나요?'}
              <Link href={isSignup ? '/login' : '/signup'}>{isSignup ? '로그인' : '회원가입'}</Link>
            </p>
          </div>
        </div>
      </main>
      <footer className="auth-footer"><span>© My Mail</span></footer>
    </div>
  );
}
