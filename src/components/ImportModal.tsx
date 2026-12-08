import React from 'react';
import { FileUp, X } from 'lucide-react';
import type { Project } from '../types';

interface ImportModalProps {
  open: boolean;
  projects: Project[];
  onClose: () => void;
  onConfirm: (mode: 'merge' | 'replace') => void;
}

export const ImportModal: React.FC<ImportModalProps> = ({
  open,
  projects,
  onClose,
  onConfirm,
}) => {
  if (!open) return null;

  const totalMonsters = projects.reduce((sum, p) => sum + p.monsters.length, 0);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-label="JSONインポート"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2 className="modal-title">JSONインポートの確認</h2>
          <button
            type="button"
            className="icon-btn"
            aria-label="閉じる"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>

        <div className="modal-body">
          <div className="import-summary-box">
            <FileUp size={22} className="import-icon" />
            <div>
              <p className="import-summary-main">
                <strong>{projects.length}</strong> プロジェクト / 合計{' '}
                <strong>{totalMonsters}</strong> 体のモンスターを読み込みました
              </p>
              <ul className="import-project-list">
                {projects.slice(0, 5).map((p, idx) => (
                  <li key={`${p.id}-${idx}`}>
                    {p.name} ({p.monsters.length}体)
                  </li>
                ))}
                {projects.length > 5 && <li>…ほか {projects.length - 5} 件</li>}
              </ul>
            </div>
          </div>

          <p className="confirm-message">インポート方法を選択してください：</p>

          <div className="modal-actions-stack">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onConfirm('merge')}
            >
              既存データに追加する
            </button>
            <button
              type="button"
              className="btn btn-danger-outline"
              onClick={() => onConfirm('replace')}
            >
              既存データをすべて置き換える
            </button>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              キャンセル
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
