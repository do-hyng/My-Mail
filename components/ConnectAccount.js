"use client";

import { useState } from "react";
import ProviderIcon from "./ProviderIcon";
import { CAPABILITIES, MAIL_PROVIDERS, findProvider } from "../lib/mail-providers";
import "./ConnectAccount.css";

// Shows how each mail service will be connected and what My Mail can do with it.
// Account connection is not built yet, so the inputs and connect button stay disabled
// and nothing on this screen sends data anywhere.

function serverText(server) {
  return server.host + ", 포트 " + server.port + ", " + server.security;
}

export default function ConnectAccount() {
  const [providerId, setProviderId] = useState(MAIL_PROVIDERS[0].id);
  const provider = findProvider(providerId);
  const oauth = provider.method === "oauth";

  return (
    <section className="connect" aria-labelledby="connect-title">
      <h2 id="connect-title">메일 계정 추가</h2>
      <p className="connect-intro">연결할 메일 서비스를 고르면 연결 순서와 My Mail에서 제공할 예정인 기능을 볼 수 있어요.</p>

      <fieldset className="connect-services">
        <legend className="mailbox-sr-only">메일 서비스</legend>
        {MAIL_PROVIDERS.map((option) => (
          <label key={option.id} className="connect-service">
            <input type="radio" name="connect-provider" value={option.id} checked={option.id === providerId} onChange={() => setProviderId(option.id)} />
            <ProviderIcon provider={option.id} />
            <span className="connect-service-name">
              <strong>{option.name}</strong>
              <small>{option.domains.map((domain) => "@" + domain).join(", ")}</small>
            </span>
          </label>
        ))}
      </fieldset>

      <div className="connect-route">
        <p className="mailbox-sr-only">My Mail과 {provider.name}은 {provider.methodName} 방식으로 연결해요. 아직 연결하지 않았어요.</p>
        <span className="route-end" aria-hidden="true">
          <span className="account-mark mark-archive"><img src="/mm.png" alt="" /></span>
          <span>My Mail</span>
        </span>
        <span className="route-link" aria-hidden="true">
          <span className="route-method">{provider.methodName}</span>
          <span className="route-wire" />
          <span className="route-state">연결 전</span>
        </span>
        <span className="route-end route-provider" aria-hidden="true">
          <span>{provider.name}</span>
          <ProviderIcon provider={provider.id} />
        </span>
      </div>

      <div className="connect-grid">
        <section className="connect-how" aria-labelledby="connect-steps-title">
          <h3 id="connect-steps-title">연결 순서</h3>
          <ol className="connect-steps">
            {provider.steps.map((step) => <li key={step}>{step}</li>)}
          </ol>
          {oauth ? <p className="connect-aside">{provider.privacy}</p> : (
            <dl className="connect-servers" aria-label="My Mail이 사용할 메일 서버">
              <div><dt>받는 메일 서버 (IMAP)</dt><dd>{serverText(provider.servers.imap)}</dd></div>
              <div><dt>보내는 메일 서버 (SMTP)</dt><dd>{serverText(provider.servers.smtp)}</dd></div>
            </dl>
          )}
          <form key={provider.id} className="connect-form" noValidate onSubmit={(event) => event.preventDefault()}>
            {!oauth && (
              <fieldset className="connect-fields" disabled>
                <legend className="mailbox-sr-only">{provider.name} 계정 정보</legend>
                <label htmlFor="connect-address">메일 주소</label>
                <input id="connect-address" type="email" autoComplete="off" placeholder={"아이디" + "@" + provider.domains[0]} />
                <label htmlFor="connect-password">{provider.passwordName}</label>
                <input id="connect-password" type="password" autoComplete="off" aria-describedby="connect-password-hint" />
                <p id="connect-password-hint" className="connect-hint">2단계 인증과 {provider.passwordName}가 필요해요. 계정 로그인 비밀번호는 사용하지 않아요.</p>
              </fieldset>
            )}
            <button className={oauth ? "connect-button is-oauth" : "connect-button"} type="submit" disabled aria-describedby="connect-pending">
              {oauth && <ProviderIcon provider={provider.id} />}
              {provider.connectLabel}
            </button>
            <p id="connect-pending" className="connect-pending">계정 연결은 아직 준비 중이에요. 지금은 연결 방법만 확인할 수 있어요.</p>
          </form>
        </section>

        <section className="connect-features" aria-labelledby="connect-features-title">
          <h3 id="connect-features-title">연동 후 제공할 예정인 기능</h3>
          <dl>
            {CAPABILITIES.map((capability) => (
              <div key={capability.id}>
                <dt>{capability.name}</dt>
                <dd>{provider.capabilities[capability.id]}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </section>
  );
}
