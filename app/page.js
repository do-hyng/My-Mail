"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import Brand from "../components/Brand";
import SavedMail from "../components/SavedMail";
import "./home.css";

const features = [
  { icon: "stack", title: "메일 링크 저장", body: "다시 볼 메일의 제목과 웹 주소를 내 보관함에 남겨요." },
  { icon: "accounts", title: "원본 메일 열기", body: "저장한 제목을 누르면 원본 메일이 새 탭에서 열려요." },
  { icon: "folder", title: "확인 완료 표시", body: "처리한 항목에 체크해 남은 메일을 구분해요." },
];

function EnvelopeArt() {
  return (
    <div className="mail-art" aria-hidden="true">
      <div className="art-orbit" />
      <div className="paper-shadow" />
      <div className="sage-envelope">
        <div className="sage-flap" />
        <div className="sage-bottom" />
      </div>
      <div className="coral-interior" />
      <div className="mail-note">
        <div className="note-stamp"><i /><i /><i /></div>
        <div className="note-wordmark">My Mail</div>
        <span className="note-rule" /><span className="note-rule short" />
        <span className="note-rule" />
      </div>
      <div className="coral-envelope">
        <div className="coral-left" />
        <div className="coral-right" />
        <div className="coral-bottom" />
        <div className="envelope-stripe" />
      </div>
      <div className="art-postmark">
        <span className="postmark-circle"><img src="/mm.png" alt="" /></span>
        <div className="postmark-lines"><i /><i /><i /></div>
      </div>
    </div>
  );
}

function FeatureIcon({ name }) {
  return <span aria-hidden="true" className={`feature-icon icon-${name}`}><i /><i /><i /></span>;
}

export default function Home() {
  const [user, setUser] = useState(null);
  const [sessionStatus, setSessionStatus] = useState("loading");
  const [loggingOut, setLoggingOut] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    async function refresh() {
      try {
        const response = await fetch("/api/auth/me", { cache: "no-store", signal: controller.signal });
        if (!response.ok) throw new Error();
        const session = await response.json();
        setUser(session.user);
        setSessionStatus("ready");
      } catch {
        if (!controller.signal.aborted) setSessionStatus("error");
      }
    }
    refresh();
    function onShow(event) {
      if (event.persisted) refresh();
    }
    window.addEventListener("pageshow", onShow);
    return () => {
      controller.abort();
      window.removeEventListener("pageshow", onShow);
    };
  }, []);

  async function logout() {
    setNotice("");
    setLoggingOut(true);
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error();
      setUser(null);
      setNotice("로그아웃했어요.");
    } catch {
      setNotice("로그아웃하지 못했어요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setLoggingOut(false);
    }
  }

  const sessionExpired = useCallback(() => {
    setUser(null);
    setNotice("로그인 시간이 만료됐어요. 다시 로그인해 주세요.");
  }, []);

  return (
    <div className="mm-home">
      <a className="home-skip" href="#home-main">본문으로 이동</a>
      <header className="home-header">
        <div className="home-wrap home-header-inner">
          <Brand />
          <nav className="home-nav" aria-label="주 메뉴">
            <a href={user ? "#saved-mail" : "#service"}>{user ? "내 보관함" : "서비스 소개"}</a>
            {user ? (
              <button className="header-action" type="button" disabled={loggingOut} onClick={logout}>
                {loggingOut ? "로그아웃 중…" : "로그아웃"}
              </button>
            ) : <Link className="header-action" href="/login">로그인 <span aria-hidden="true">↗</span></Link>}
          </nav>
        </div>
      </header>

      <main className="home-wrap" id="home-main">
        <section className={user ? "home-hero home-hero-member" : "home-hero"} aria-labelledby="hero-title">
          <div className="hero-copy">
            <h1 id="hero-title">{user ? <>나의 메일 홈<span>.</span></> : <>흩어진 메일을<br />한곳에<span>.</span></>}</h1>
            <p className="hero-description">
              {user ? <><strong>{user.username}</strong> 계정으로 로그인했어요.</> :
                <>Gmail, 네이버, 카카오메일까지.<br />다시 볼 메일의 링크를 나만의 보관함에 모아 두세요.</>}
            </p>
            <div className="hero-actions">
              {user ?
                <a className="hero-primary" href="#saved-mail">보관함으로 이동 <span aria-hidden="true">↓</span></a> :
                <Link className="hero-primary" href="/signup">My Mail 시작하기 <span aria-hidden="true">→</span></Link>}
              {!user && <a className="hero-secondary" href="#service">기능 둘러보기 <span aria-hidden="true">↓</span></a>}
            </div>
            <p className="home-notice" role="status">
              {notice || (sessionStatus === "error" ? "로그인 상태를 확인하지 못했어요. 페이지를 새로고침해 주세요." : "")}
            </p>
          </div>
          {!user && <EnvelopeArt />}
        </section>

        {user ? <SavedMail key={user.username} onSessionExpired={sessionExpired} /> :
          <section className="home-service" id="service" aria-labelledby="service-title">
          <div className="service-heading">
            <h2 id="service-title">내 메일 보관함 사용법</h2>
          </div>
          <div className="home-features">
            {features.map((feature) => (
              <article className="home-feature" key={feature.icon}>
                <FeatureIcon name={feature.icon} />
                <h3>{feature.title}</h3>
                <p>{feature.body}</p>
              </article>
            ))}
          </div>
          </section>}
      </main>
      <footer className="home-footer"><div className="home-wrap"><span>My Mail</span><span>© My Mail</span></div></footer>
    </div>
  );
}
