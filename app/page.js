"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Brand from "../components/Brand";
import "./home.css";

const features = [
  { icon: "stack", title: "통합 메일함", body: "여러 서비스에서 받은 메일을 시간순으로 살펴보세요." },
  { icon: "accounts", title: "계정별 보기", body: "개인용, 학교용, 업무용 계정을 구분해서 볼 수 있어요." },
  { icon: "folder", title: "메일 정리", body: "읽음 표시부터 폴더 이동까지, 메일을 한곳에서 정리하세요." },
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
        <span className="postmark-circle">MM</span>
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

  return (
    <div className="mm-home">
      <a className="home-skip" href="#home-main">본문으로 이동</a>
      <header className="home-header">
        <div className="home-wrap home-header-inner">
          <Brand />
          <nav className="home-nav" aria-label="주 메뉴">
            <a href="#service">서비스 소개</a>
            {user ? (
              <button className="header-action" type="button" disabled={loggingOut} onClick={logout}>
                {loggingOut ? "로그아웃 중…" : "로그아웃"}
              </button>
            ) : <Link className="header-action" href="/login">로그인 <span aria-hidden="true">↗</span></Link>}
          </nav>
        </div>
      </header>

      <main className="home-wrap" id="home-main">
        <section className="home-hero" aria-labelledby="hero-title">
          <div className="hero-copy">
            <h1 id="hero-title">{user ? <>나의 메일<br />홈<span>.</span></> : <>흩어진 메일을<br />한곳에<span>.</span></>}</h1>
            <p className="hero-description">
              {user ? <>My Mail에 로그인했어요.<br />내 계정 정보와 준비 중인 기능을 확인하세요.</> :
                <>Gmail, 네이버, 카카오메일까지.<br />여러 계정을 한 화면에서 보는 나만의 메일 공간.</>}
            </p>
            <div className="hero-actions">
              {user ?
                <a className="hero-primary" href="#account">내 계정 보기 <span aria-hidden="true">↓</span></a> :
                <Link className="hero-primary" href="/signup">My Mail 시작하기 <span aria-hidden="true">→</span></Link>}
              <a className="hero-secondary" href="#service">기능 둘러보기 <span aria-hidden="true">↓</span></a>
            </div>
            <p className="home-notice" role="status">
              {notice || (sessionStatus === "error" ? "로그인 상태를 확인하지 못했어요. 페이지를 새로고침해 주세요." : "")}
            </p>
          </div>
          <EnvelopeArt />
        </section>

        {user && (
          <section className="home-account" id="account" aria-labelledby="account-title">
            <h2 id="account-title">내 계정</h2>
            <div><span>로그인 이메일</span><strong>{user.email}</strong></div>
          </section>
        )}
        <section className="home-service" id="service" aria-labelledby="service-title">
          <div className="service-heading">
            <h2 id="service-title">My Mail에서 준비 중인 기능</h2>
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
        </section>
      </main>
      <footer className="home-footer"><div className="home-wrap"><span>My Mail</span><span>© My Mail</span></div></footer>
    </div>
  );
}
