import React, { useState } from 'react';
import {
  GEMINI_MODELS,
  getEnvGeminiApiKey,
  getStoredGeminiApiKey,
} from '../services/gemini';
import { CloseIcon } from './Icons';

interface SettingsModalProps {
  isOpen: boolean;
  currentModel: string;
  onSave: (apiKey: string, model: string) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  currentModel,
  onSave,
  onClose,
}) => {
  const [apiKey, setApiKey] = useState(() => getStoredGeminiApiKey());
  const [model, setModel] = useState(currentModel);
  const envKeyPresent = Boolean(getEnvGeminiApiKey());

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(apiKey, model);
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Google AI &amp; 開発連携設定</h2>
          <button type="button" className="icon-btn-sm" onClick={onClose}>
            <CloseIcon size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-body">
          <div className="form-field">
            <label htmlFor="gemini-key">Google AI Studio (Gemini) APIキー</label>
            <input
              id="gemini-key"
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder={
                envKeyPresent
                  ? '.env.local の VITE_GEMINI_API_KEY を使用中（上書きする場合は入力）'
                  : 'AIza... で始まるAPIキーを入力'
              }
            />
            <p className="field-hint">
              キーはブラウザの <code>localStorage</code> またはローカルの <code>.env.local</code> にのみ保存され、GitHubには送信されません。
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noreferrer"
              >
                Google AI Studio でキーを取得 ↗
              </a>
            </p>
          </div>

          <div className="form-field">
            <label htmlFor="gemini-model">使用モデル</label>
            <select
              id="gemini-model"
              value={model}
              onChange={(e) => setModel(e.target.value)}
            >
              {GEMINI_MODELS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <div className="workflow-box">
            <h3>Zed × GitHub Desktop × Google AI 連携ステータス</h3>
            <ul>
              <li>
                <strong>Zed:</strong> <code>.zed/settings.json</code> と <code>.zed/tasks.json</code> を設定済み（Zedから直接サーバー起動可能）
              </li>
              <li>
                <strong>GitHub Desktop:</strong> <code>mizusho221/ms_spreadsheet</code> に接続済み（<code>.gitignore</code> でAPIキーを保護）
              </li>
              <li>
                <strong>Google AI:</strong> {apiKey || envKeyPresent ? '✅ APIキー設定済み' : '⚠️ APIキー未設定'}
              </li>
            </ul>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              キャンセル
            </button>
            <button type="submit" className="btn btn-primary">
              保存する
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
