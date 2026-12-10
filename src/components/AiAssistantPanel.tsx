import React, { useRef, useState } from 'react';
import type { ChatMessage } from '../types/spreadsheet';
import { CloseIcon, SendIcon, SettingsIcon, SparklesIcon } from './Icons';

interface AiAssistantPanelProps {
  messages: ChatMessage[];
  isLoading: boolean;
  hasApiKey: boolean;
  modelName: string;
  onSendPrompt: (prompt: string) => void;
  onOpenSettings: () => void;
  onClose: () => void;
  onClearChat: () => void;
}

const QUICK_PROMPTS = [
  'この表の売上傾向と改善ポイントを分析して',
  '1週間のカフェ売上管理表を数式付きで作って',
  'シンプルな月次家計簿シートを作って',
  '空いている行に最大・最小・平均の行を追加して',
];

export const AiAssistantPanel: React.FC<AiAssistantPanelProps> = ({
  messages,
  isLoading,
  hasApiKey,
  modelName,
  onSendPrompt,
  onOpenSettings,
  onClose,
  onClearChat,
}) => {
  const [input, setInput] = useState('');
  const listRef = useRef<HTMLDivElement | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isLoading) return;
    setInput('');
    onSendPrompt(trimmed);
    setTimeout(() => {
      listRef.current?.scrollTo({
        top: listRef.current.scrollHeight,
        behavior: 'smooth',
      });
    }, 50);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  return (
    <aside className="ai-panel">
      <div className="ai-panel-header">
        <div className="ai-panel-title">
          <SparklesIcon size={16} />
          <span>Google AI アシスタント</span>
        </div>
        <div className="ai-panel-actions">
          {messages.length > 0 && (
            <button
              type="button"
              className="icon-btn-sm"
              onClick={onClearChat}
              title="会話履歴をクリア"
            >
              クリア
            </button>
          )}
          <button
            type="button"
            className="icon-btn-sm"
            onClick={onClose}
            title="パネルを閉じる"
          >
            <CloseIcon size={15} />
          </button>
        </div>
      </div>

      <div className="ai-model-bar">
        <span>モデル: <code>{modelName}</code></span>
        <button type="button" className="link-btn" onClick={onOpenSettings}>
          <SettingsIcon size={13} />
          <span>変更</span>
        </button>
      </div>

      {!hasApiKey && (
        <div className="ai-key-banner">
          <p>
            Google AI (Gemini) を使うには API キーの設定が必要です。
          </p>
          <button type="button" className="btn btn-primary" onClick={onOpenSettings}>
            APIキーを設定する
          </button>
        </div>
      )}

      <div ref={listRef} className="ai-messages">
        {messages.length === 0 ? (
          <div className="ai-empty-state">
            <p className="ai-empty-title">自然言語で表を操作できます</p>
            <p className="ai-empty-desc">
              数式の生成、表の作成、データ分析などを日本語で指示してください。AIの変更は <code>Ctrl+Z</code> で元に戻せます。
            </p>
            <div className="quick-prompts">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  className="quick-prompt-chip"
                  disabled={!hasApiKey || isLoading}
                  onClick={() => onSendPrompt(q)}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`ai-message ${msg.role} ${msg.error ? 'error' : ''}`}
            >
              <div className="ai-message-bubble">
                <p className="ai-message-text">{msg.text}</p>
                {msg.updates && msg.updates.length > 0 && (
                  <div className="ai-update-badge">
                    ✅ {msg.updates.length} セルをシートに反映しました
                  </div>
                )}
              </div>
            </div>
          ))
        )}

        {isLoading && (
          <div className="ai-message assistant">
            <div className="ai-message-bubble loading">
              <span>Google AI が考えています...</span>
            </div>
          </div>
        )}
      </div>

      <form className="ai-input-form" onSubmit={handleSubmit}>
        <textarea
          className="ai-textarea"
          rows={2}
          value={input}
          placeholder={
            hasApiKey
              ? '指示を入力 (例: D列の合計をD8に入れて / 売上分析して)'
              : '先にAPIキーを設定してください'
          }
          disabled={!hasApiKey || isLoading}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
        />
        <button
          type="submit"
          className="btn btn-primary ai-send-btn"
          disabled={!hasApiKey || isLoading || !input.trim()}
          title="送信 (Enter)"
        >
          <SendIcon size={15} />
        </button>
      </form>
    </aside>
  );
};
