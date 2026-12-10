import React, { useState } from 'react';
import { CloseIcon } from './Icons';

interface HelpModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type HelpTab = 'basics' | 'formulas' | 'format' | 'ai';

export const HelpModal: React.FC<HelpModalProps> = ({ isOpen, onClose }) => {
  const [tab, setTab] = useState<HelpTab>('basics');

  if (!isOpen) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card help-modal-card"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2>MS Spreadsheet 機能ガイド</h2>
          <button type="button" className="icon-btn-sm" onClick={onClose} title="閉じる">
            <CloseIcon size={16} />
          </button>
        </div>

        <div className="help-tabs">
          <button
            type="button"
            className={`help-tab ${tab === 'basics' ? 'active' : ''}`}
            onClick={() => setTab('basics')}
          >
            基本操作・ショートカット
          </button>
          <button
            type="button"
            className={`help-tab ${tab === 'formulas' ? 'active' : ''}`}
            onClick={() => setTab('formulas')}
          >
            数式・対応関数
          </button>
          <button
            type="button"
            className={`help-tab ${tab === 'format' ? 'active' : ''}`}
            onClick={() => setTab('format')}
          >
            書式・CSV・保存
          </button>
          <button
            type="button"
            className={`help-tab ${tab === 'ai' ? 'active' : ''}`}
            onClick={() => setTab('ai')}
          >
            Google AI・開発連携
          </button>
        </div>

        <div className="modal-body help-modal-body">
          {tab === 'basics' && (
            <div className="help-section">
              <h3>グリッド操作</h3>
              <ul className="help-list">
                <li>
                  <strong>セル入力・編集:</strong> セルを選択してそのまま文字入力（日本語IME対応）、またはダブルクリック / <kbd>Enter</kbd> / <kbd>F2</kbd> で編集モードに入ります。
                </li>
                <li>
                  <strong>範囲選択:</strong> ドラッグ、または <kbd>Shift</kbd>＋クリック / 矢印キーで複数セルを選択。列番号・行番号クリックで列/行全体、左上角クリックで全選択できます。
                </li>
                <li>
                  <strong>列幅変更 &amp; 行追加:</strong> 列ヘッダーの右端をドラッグして幅を調整でき、表の下の「+ 20行追加」ボタンで行を増やせます。
                </li>
                <li>
                  <strong>即時集計:</strong> 複数の数値セルを選択すると、画面下のステータスバーに「個数・平均・合計」が自動表示されます。
                </li>
              </ul>

              <h3>キーボードショートカット</h3>
              <table className="help-table">
                <thead>
                  <tr>
                    <th>キー</th>
                    <th>動作</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><kbd>Enter</kbd> / <kbd>Tab</kbd></td>
                    <td>確定して下のセルへ / 右のセルへ移動</td>
                  </tr>
                  <tr>
                    <td><kbd>Esc</kbd></td>
                    <td>編集中の内容を破棄してキャンセル</td>
                  </tr>
                  <tr>
                    <td><kbd>Delete</kbd> / <kbd>Backspace</kbd></td>
                    <td>選択範囲の値をクリア</td>
                  </tr>
                  <tr>
                    <td><kbd>Ctrl</kbd> + <kbd>Z</kbd> / <kbd>Ctrl</kbd> + <kbd>Y</kbd></td>
                    <td>元に戻す / やり直し（AIの変更も戻せます・最大50回）</td>
                  </tr>
                  <tr>
                    <td><kbd>Ctrl</kbd> + <kbd>C</kbd> / <kbd>X</kbd> / <kbd>V</kbd></td>
                    <td>コピー / 切り取り / 貼り付け（Excel等とも互換）</td>
                  </tr>
                  <tr>
                    <td><kbd>Ctrl</kbd> + <kbd>B</kbd> / <kbd>Ctrl</kbd> + <kbd>I</kbd></td>
                    <td>太字 / 斜体の切り替え</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}

          {tab === 'formulas' && (
            <div className="help-section">
              <h3>数式の基本</h3>
              <p className="help-desc">
                セルまたは上部の数式バー（<code>fx</code>）に <code>=</code> から始まる式を入力すると自動計算されます。
                四則演算（<code>+ - * / ^</code>）、括弧、比較演算（<code>= &lt;&gt; &lt; &lt;= &gt; &gt;=</code>）、<code>$A$1</code> 形式の参照にも対応しています。
              </p>

              <h3>サポートしている関数一覧</h3>
              <table className="help-table">
                <thead>
                  <tr>
                    <th>関数</th>
                    <th>例</th>
                    <th>説明</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><code>SUM</code></td>
                    <td><code>=SUM(E2:E6)</code></td>
                    <td>範囲内の数値の合計</td>
                  </tr>
                  <tr>
                    <td><code>AVERAGE</code> / <code>AVG</code></td>
                    <td><code>=AVERAGE(C2:C6)</code></td>
                    <td>範囲内の数値の平均</td>
                  </tr>
                  <tr>
                    <td><code>COUNT</code> / <code>COUNTA</code></td>
                    <td><code>=COUNT(A2:A10)</code></td>
                    <td>数値セルの個数 / 空でないセルの個数</td>
                  </tr>
                  <tr>
                    <td><code>MIN</code> / <code>MAX</code></td>
                    <td><code>=MAX(D2:D6)</code></td>
                    <td>範囲内の最小値 / 最大値</td>
                  </tr>
                  <tr>
                    <td><code>IF</code></td>
                    <td><code>=IF(E2&gt;=50000,&quot;達成&quot;,&quot;未達成&quot;)</code></td>
                    <td>条件分岐</td>
                  </tr>
                  <tr>
                    <td><code>ROUND</code> / <code>ABS</code> / <code>SQRT</code></td>
                    <td><code>=ROUND(A1, 1)</code></td>
                    <td>四捨五入 / 絶対値 / 平方根</td>
                  </tr>
                  <tr>
                    <td><code>CONCAT</code> / <code>LEN</code> / <code>UPPER</code> / <code>LOWER</code></td>
                    <td><code>=CONCAT(A1,&quot;様&quot;)</code></td>
                    <td>文字列連結 / 文字数 / 大文字・小文字変換</td>
                  </tr>
                  <tr>
                    <td><code>TODAY</code> / <code>NOW</code></td>
                    <td><code>=TODAY()</code></td>
                    <td>今日の日付 / 現在の日時</td>
                  </tr>
                </tbody>
              </table>

              <h3>主なエラー表示</h3>
              <p className="help-desc">
                <code>#DIV/0!</code>（0除算）、<code>#CYCLE!</code>（循環参照）、<code>#NAME?</code>（未定義関数）、<code>#VALUE!</code>（型の不一致）、<code>#REF!</code>（無効な範囲）
              </p>
            </div>
          )}

          {tab === 'format' && (
            <div className="help-section">
              <h3>ツールバー &amp; 書式設定</h3>
              <ul className="help-list">
                <li>
                  <strong>文字スタイル:</strong> 太字（<code>B</code>）・斜体（<code>I</code>）・文字の配置（左・中央・右）をセルや選択範囲に適用できます。
                </li>
                <li>
                  <strong>数値の表示形式:</strong> 「自動」「<code>¥ 通貨</code>」「<code>% パーセント</code>」「<code>1,234 数値</code>」を切り替えられます。
                </li>
                <li>
                  <strong>背景色:</strong> 6色のパレットからセル背景色を設定できます（<code>×</code> で解除）。
                </li>
              </ul>

              <h3>CSV入出力 &amp; 自動保存</h3>
              <ul className="help-list">
                <li>
                  <strong>新規 / サンプル:</strong> ツールバーの「新規」で白紙シートに、「サンプル」で初期のカフェ売上表に戻せます。
                </li>
                <li>
                  <strong>CSV読込 / CSV出力:</strong> 既存のCSVを読み込んだり、Excelで文字化けしない UTF-8 BOM付きCSV としてダウンロードできます。
                </li>
                <li>
                  <strong>ブラウザ自動保存:</strong> 編集内容と列幅はブラウザの <code>localStorage</code> に自動保存されるため、次回開いたときも続きから作業できます。
                </li>
              </ul>
            </div>
          )}

          {tab === 'ai' && (
            <div className="help-section">
              <h3>Google AI (Gemini) アシスタントの使い方</h3>
              <ul className="help-list">
                <li>
                  <strong>APIキー設定:</strong> ヘッダー右上の「設定」（または「Google AI 未設定」）から <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">Google AI Studio</a> のAPIキーを入力して保存します。
                </li>
                <li>
                  <strong>指示の例:</strong>
                  <br />・「この表の売上傾向と改善ポイントを分析して」
                  <br />・「シンプルな月次家計簿シートを作って」
                  <br />・「空いている行に最大・最小・平均の行を追加して」
                </li>
                <li>
                  <strong>安全な編集:</strong> AIが書き込んだ値・数式・書式も、通常の編集と同じく <kbd>Ctrl</kbd>+<kbd>Z</kbd> で元に戻せます。
                </li>
              </ul>

              <h3>Zed × GitHub Desktop 連携</h3>
              <ul className="help-list">
                <li>
                  <strong>Zed:</strong> <code>.zed/settings.json</code> と <code>.zed/tasks.json</code> により、自動整形やタスクからのサーバー起動が可能です。
                </li>
                <li>
                  <strong>GitHub Desktop:</strong> <code>.gitignore</code> により <code>node_modules/</code> と <code>.env.local</code>（APIキー）は自動で除外されるため、安全にコミット・Pushできます。
                </li>
              </ul>
            </div>
          )}
        </div>

        <div className="modal-footer help-modal-footer">
          <button type="button" className="btn btn-primary" onClick={onClose}>
            閉じる
          </button>
        </div>
      </div>
    </div>
  );
};
