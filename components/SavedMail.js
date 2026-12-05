"use client";

import { useEffect, useState } from "react";
import "./SavedMail.css";

const api = "/api/saved-mail";

function webAddress(value) {
  try {
    const url = new URL(value);
    if (["https:", "http:"].includes(url.protocol) && !url.username && !url.password) return url;
  } catch {
    // A partially typed or invalid address cannot be opened.
  }
  return null;
}

async function request(path, options, onSessionExpired) {
  const response = await fetch(path, { cache: "no-store", ...options });
  if (response.status === 401) {
    onSessionExpired();
    throw new Error("다시 로그인해 주세요.");
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.error || "요청을 처리하지 못했어요. 다시 시도해 주세요.");
  return data;
}

function errorText(error) {
  return error instanceof TypeError ? "서버에 연결할 수 없어요. 인터넷 연결을 확인해 주세요." : error.message;
}

export default function SavedMail({ onSessionExpired }) {
  const [items, setItems] = useState([]);
  const [cursor, setCursor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [message, setMessage] = useState("");
  const [formError, setFormError] = useState("");
  const [rowError, setRowError] = useState("");
  const [saving, setSaving] = useState(false);
  const [workingId, setWorkingId] = useState(null);
  const [confirmId, setConfirmId] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadError("");
    request(api, { signal: controller.signal }, onSessionExpired).then((data) => {
      if (controller.signal.aborted) return;
      setItems(data.items);
      setCursor(data.nextCursor);
    }).catch((error) => {
      if (!controller.signal.aborted) setLoadError(errorText(error));
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [refreshKey, onSessionExpired]);

  async function save(event) {
    event.preventDefault();
    if (saving || loading || loadError) return;
    const form = event.currentTarget;
    const fields = form.elements;
    const title = fields.title.value.trim();
    const url = fields.url.value.trim();
    setMessage("");
    setFormError("");
    if (!title || !webAddress(url)) {
      setFormError(!title ? "메일 제목을 입력해 주세요." : "http:// 또는 https://로 시작하는 웹 주소를 입력해 주세요. 주소에 아이디나 비밀번호를 포함할 수 없어요.");
      (!title ? fields.title : fields.url).focus();
      return;
    }
    setSaving(true);
    try {
      const { item } = await request(api, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, url }),
      }, onSessionExpired);
      setItems((current) => [item, ...current]);
      form.reset();
      setMessage("링크를 저장했어요.");
    } catch (error) {
      setFormError(errorText(error));
    } finally {
      setSaving(false);
    }
  }

  async function change(item, remove = false) {
    if (workingId) return;
    setWorkingId(item.id);
    setRowError("");
    setMessage("");
    try {
      const result = await request(api + "/" + encodeURIComponent(item.id), remove ? { method: "DELETE" } : {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ done: !item.done }),
      }, onSessionExpired);
      if (remove) {
        setItems((current) => current.filter((entry) => entry.id !== item.id));
        setConfirmId(null);
        setMessage("보관함에서 링크를 삭제했어요.");
      } else {
        setItems((current) => current.map((entry) => entry.id === item.id ? result.item : entry));
        setMessage(result.item.done ? "확인 완료로 표시했어요." : "확인 완료 표시를 해제했어요.");
      }
    } catch (error) {
      setRowError(errorText(error));
    } finally {
      setWorkingId(null);
    }
  }

  async function more() {
    if (!cursor || loadingMore) return;
    setLoadingMore(true);
    setRowError("");
    try {
      const result = await request(api + "?cursor=" + encodeURIComponent(cursor), {}, onSessionExpired);
      setItems((current) => [...current, ...result.items]);
      setCursor(result.nextCursor);
    } catch (error) {
      setRowError(errorText(error));
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <section className="saved-mail" id="saved-mail" aria-labelledby="saved-mail-heading">
      <h2 id="saved-mail-heading">내 메일 보관함</h2>
      <p className="saved-intro">다시 볼 메일을 열고 주소창의 링크를 복사해 주세요. 저장한 링크는 내 계정에서만 보여요.</p>
      <div className="saved-grid">
        <form className="saved-form" onSubmit={save} noValidate>
          <h3>링크 추가</h3>
          <label htmlFor="saved-title">메일 제목</label>
          <input id="saved-title" name="title" required maxLength={120} placeholder="기억하기 쉬운 제목" />
          <label htmlFor="saved-url">원본 메일 주소</label>
          <input id="saved-url" name="url" type="url" required maxLength={2048} spellCheck={false} autoCapitalize="none" placeholder="https://" />
          {formError && <p role="alert" className="saved-error">{formError}</p>}
          <button className="save-button" type="submit" disabled={saving || loading || !!loadError}>{saving ? "저장 중…" : "링크 저장"}</button>
        </form>
        <div className="saved-list-panel">
          <h3>저장한 링크</h3>
          {loading && <p role="status" className="list-state">보관함을 불러오는 중이에요.</p>}
          {loadError && <div className="list-state"><p role="alert" className="saved-error">{loadError}</p><button className="saved-text-button" type="button" onClick={() => setRefreshKey((key) => key + 1)}>다시 불러오기</button></div>}
          {!loading && !loadError && !items.length && <div className="list-state saved-empty"><strong>아직 저장한 링크가 없어요.</strong><span>메일 제목과 원본 주소를 입력해 첫 링크를 저장하세요.</span></div>}
          {!!items.length && <ul className="saved-list">
            {items.map((item) => {
              const url = webAddress(item.url);
              return <li key={item.id} className={item.done ? "saved-entry entry-done" : "saved-entry"}>
                <label className="entry-check">
                  <input type="checkbox" checked={item.done} disabled={!!workingId} onChange={() => change(item)} aria-label={item.title + " 확인 완료"} />
                  <span>확인 완료</span>
                </label>
                <div className="entry-info">
                  {url ? <a href={url.href} target="_blank" rel="noopener noreferrer" aria-label={item.title + " 원본 열기 (새 탭)"}>{item.title} <span aria-hidden="true">↗</span></a> : <strong>{item.title}</strong>}
                  {url && <small>{url.hostname}</small>}
                </div>
                {confirmId === item.id ?
                  <div className="entry-confirm"><span>이 링크를 삭제할까요?</span><button className="saved-text-button" type="button" disabled={!!workingId} onClick={() => setConfirmId(null)}>취소</button><button className="saved-text-button entry-delete" type="button" disabled={!!workingId} onClick={() => change(item, true)}>삭제 확인</button></div> :
                  <button className="saved-text-button entry-delete" type="button" disabled={!!workingId} aria-label={item.title + " 삭제"} onClick={() => { setConfirmId(item.id); setRowError(""); }}>삭제</button>}
              </li>;
            })}
          </ul>}
          {rowError && <p role="alert" className="saved-error">{rowError}</p>}
          {cursor && <button className="saved-text-button load-more" type="button" onClick={more} disabled={loadingMore}>{loadingMore ? "불러오는 중…" : "더 보기"}</button>}
          <p role="status" className="saved-status">{message}</p>
        </div>
      </div>
    </section>
  );
}
