import React, { useState } from "react";
import type { SavedSession } from "../types/spreadsheet";
import { CloseIcon } from "./Icons";

interface SavedSessionsModalProps {
  isOpen: boolean;
  sessions: SavedSession[];
  error: string;
  onSave: (name: string) => void;
  onOverwrite: (id: string) => void;
  onLoad: (session: SavedSession) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}

const formatSavedAt = (timestamp: number) => new Intl.DateTimeFormat("ja-JP", {
  dateStyle: "medium",
  timeStyle: "short",
}).format(timestamp);

export const SavedSessionsModal: React.FC<SavedSessionsModalProps> = ({
  isOpen,
  sessions,
  error,
  onSave,
  onOverwrite,
  onLoad,
  onDelete,
  onClose,
}) => {
  const [name, setName] = useState("");
  if (!isOpen) return null;

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onSave(trimmed);
    setName("");
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <section className="modal-card sessions-modal" onClick={(event) => event.stopPropagation()}>
        <div className="modal-header">
          <h2>保存セッション</h2>
          <button type="button" className="icon-btn-sm" aria-label="閉じる" onClick={onClose}>
            <CloseIcon size={16} />
          </button>
        </div>

        <form className="modal-body" onSubmit={save}>
          {error && <div role="alert" className="storage-error">{error}</div>}
          <div className="form-field">
            <label htmlFor="session-name">現在の表を新しいセッションとして保存</label>
            <div className="session-save-row">
              <input
                id="session-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={80}
                placeholder="例: 12月の売上表"
                required
              />
              <button type="submit" className="btn btn-primary">保存</button>
            </div>
            <p className="field-hint">このブラウザに保存されます。共有相手や別端末には表示されません。</p>
          </div>

          <div className="sessions-list" aria-label="保存済みセッション">
            {sessions.length === 0 ? (
              <p className="sessions-empty">保存したセッションはありません。</p>
            ) : [...sessions].sort((a, b) => b.updatedAt - a.updatedAt).map((session) => (
              <article className="session-item" key={session.id}>
                <div className="session-info">
                  <strong>{session.name}</strong>
                  <span>更新: {formatSavedAt(session.updatedAt)}</span>
                </div>
                <div className="session-actions">
                  <button type="button" className="btn btn-primary" onClick={() => onLoad(session)}>開く</button>
                  <button type="button" className="btn btn-secondary" onClick={() => onOverwrite(session.id)}>上書き</button>
                  <button type="button" className="btn btn-secondary" onClick={() => {
                    if (window.confirm(`「${session.name}」を削除しますか？`)) onDelete(session.id);
                  }}>削除</button>
                </div>
              </article>
            ))}
          </div>
        </form>

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>閉じる</button>
        </div>
      </section>
    </div>
  );
};
