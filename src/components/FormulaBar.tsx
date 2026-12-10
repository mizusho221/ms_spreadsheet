import React, { useEffect, useState } from 'react';

interface FormulaBarProps {
  rangeLabel: string;
  rawValue: string;
  onCommit: (value: string) => void;
}

export const FormulaBar: React.FC<FormulaBarProps> = ({
  rangeLabel,
  rawValue,
  onCommit,
}) => {
  const [draft, setDraft] = useState(rawValue);

  useEffect(() => {
    setDraft(rawValue);
  }, [rawValue, rangeLabel]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      onCommit(draft);
      (e.target as HTMLInputElement).blur();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setDraft(rawValue);
      (e.target as HTMLInputElement).blur();
    }
  };

  return (
    <div className="formula-bar">
      <div className="name-box" title="選択中のセル / 範囲">
        {rangeLabel}
      </div>
      <div className="fx-badge">fx</div>
      <input
        type="text"
        className="formula-input"
        value={draft}
        placeholder="値または数式を入力 (例: =SUM(A1:A10), =C2*D2)"
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={handleKeyDown}
        onBlur={() => {
          if (draft !== rawValue) {
            onCommit(draft);
          }
        }}
      />
    </div>
  );
};
