"use client";

import { useState } from "react";
import ConnectAccount from "./ConnectAccount";
import ProviderIcon from "./ProviderIcon";
import SavedMail from "./SavedMail";
import { FOLDERS, PREVIEW_ACCOUNTS, findAccount, findFolder, folderMessages, mailDate, unreadCount } from "../lib/mailbox-preview";
import "./Mailbox.css";

const SAVED = "saved";
const CONNECT = "connect";

function correspondent(message) {
  if (message.folder === "self") return "나에게";
  if (message.to) return "받는 사람 " + message.to;
  return message.from;
}

function MailList({ accountId, folderId }) {
  const account = findAccount(accountId);
  const folder = findFolder(folderId);
  const list = folderMessages(accountId, folderId);
  const unread = list.filter((message) => message.unread).length;

  return (
    <section className="mail-pane" aria-labelledby="mail-pane-title">
      <header className="mail-pane-head">
        <div>
          <h2 id="mail-pane-title">{folder.name}</h2>
          <p className="mail-pane-account">
            <span>{account.provider}</span> {account.address} <span className="mail-sample-tag">예시</span>
          </p>
        </div>
        <p className="mail-pane-count">메일 {list.length}개{unread > 0 && <>, 안 읽음 {unread}개</>}</p>
      </header>
      {list.length ? (
        <ul className="mail-list">
          {list.map((message) => (
            <li key={message.id} className={message.unread ? "mail-row is-unread" : "mail-row"}>
              <span className="mail-dot" aria-hidden="true" />
              <span className="mail-who">{correspondent(message)}</span>
              <span className="mail-main">
                <strong className="mail-subject">{message.subject}</strong>
                <span className="mail-preview">{message.preview}</span>
              </span>
              {folderId === "all" && <span className="mail-folder">{findFolder(message.folder).name}</span>}
              <time className="mail-date" dateTime={message.sentAt}>{mailDate(message.sentAt)}</time>
              {message.unread && <span className="mailbox-sr-only">안 읽음</span>}
            </li>
          ))}
        </ul>
      ) : (
        <div className="mail-empty">
          <strong>이 메일함에 메일이 없어요.</strong>
          <span>다른 메일함을 선택해 보세요.</span>
        </div>
      )}
    </section>
  );
}

export default function Mailbox({ username, onSessionExpired }) {
  const [selection, setSelection] = useState({ account: "gmail", folder: "inbox" });
  const [collapsed, setCollapsed] = useState(() => new Set());
  const [navOpen, setNavOpen] = useState(false);
  const savedSelected = selection.account === SAVED;
  const connectSelected = selection.account === CONNECT;
  const currentLabel = savedSelected ? "링크 보관함, 저장한 링크" : connectSelected ? "메일 계정 추가" :
    findAccount(selection.account).provider + ", " + findFolder(selection.folder).name;

  function select(account, folder) {
    setSelection({ account, folder });
    setNavOpen(false);
  }

  function toggleAccount(id) {
    setCollapsed((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function folderButton(account, folder, label, count = 0) {
    const current = selection.account === account && selection.folder === folder;
    return (
      <button type="button" className="folder-link" aria-current={current ? "true" : undefined} onClick={() => select(account, folder)}>
        <span>{label}</span>
        {count > 0 && <span className="folder-count"><span className="mailbox-sr-only">안 읽은 메일 </span>{count}<span className="mailbox-sr-only">개</span></span>}
      </button>
    );
  }

  return (
    <section className="mailbox" aria-labelledby="mailbox-title">
      <div className="mailbox-top">
        <h1 id="mailbox-title">메일 목록</h1>
        <p className="mailbox-note">
          {username}님, 아직 실제 메일 계정은 연결할 수 없어요.
          지금 보이는 계정과 메일은 화면 구성을 보여 주는 예시예요.
        </p>
      </div>
      <div className="mailbox-body">
        <button type="button" className="mailbox-nav-toggle" aria-expanded={navOpen} aria-controls="mailbox-nav" onClick={() => setNavOpen(!navOpen)}>
          <span>메일함 선택</span>
          <strong>{currentLabel}</strong>
        </button>
        <nav id="mailbox-nav" className={navOpen ? "mailbox-nav is-open" : "mailbox-nav"} aria-label="메일함">
          <ul className="mailbox-accounts">
            {PREVIEW_ACCOUNTS.map((account) => {
              const open = !collapsed.has(account.id);
              return (
                <li key={account.id} className="mailbox-account">
                  <button type="button" className="account-toggle" aria-expanded={open} aria-controls={"folders-" + account.id} onClick={() => toggleAccount(account.id)}>
                    <ProviderIcon provider={account.id} />
                    <span className="account-name"><strong>{account.provider} 예시</strong><small>{account.address}</small></span>
                    <span className="account-chevron" aria-hidden="true" />
                  </button>
                  <ul className="mailbox-folders" id={"folders-" + account.id} hidden={!open}>
                    {FOLDERS.map((folder) => (
                      <li key={folder.id}>{folderButton(account.id, folder.id, folder.name, unreadCount(account.id, folder.id))}</li>
                    ))}
                  </ul>
                </li>
              );
            })}
            <li className="mailbox-account">
              <button type="button" className="account-toggle account-add" aria-current={connectSelected ? "true" : undefined} onClick={() => select(CONNECT, CONNECT)}>
                <span className="account-mark mark-add" aria-hidden="true">+</span>
                <span className="account-name"><strong>메일 계정 추가</strong><small>Gmail, 네이버, 카카오, 다음</small></span>
              </button>
            </li>
            <li className="mailbox-account">
              <div className="account-toggle account-static">
                <span className="account-mark mark-archive" aria-hidden="true"><img src="/mm.png" alt="" /></span>
                <span className="account-name"><strong>링크 보관함</strong><small>내가 저장한 메일 링크</small></span>
              </div>
              <ul className="mailbox-folders">
                <li>{folderButton(SAVED, SAVED, "저장한 링크")}</li>
              </ul>
            </li>
          </ul>
        </nav>
        <div className="mailbox-pane">
          {savedSelected ? <SavedMail onSessionExpired={onSessionExpired} /> : connectSelected ? <ConnectAccount /> :
            <MailList accountId={selection.account} folderId={selection.folder} />}
        </div>
      </div>
    </section>
  );
}
