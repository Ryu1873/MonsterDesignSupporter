import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';

interface ProjectModalProps {
  open: boolean;
  mode: 'create' | 'edit';
  initialName?: string;
  initialDescription?: string;
  onClose: () => void;
  onSubmit: (name: string, description: string) => void;
}

export const ProjectModal: React.FC<ProjectModalProps> = ({
  open,
  mode,
  initialName = '',
  initialDescription = '',
  onClose,
  onSubmit,
}) => {
  const [name, setName] = useState(initialName);
  const [description, setDescription] = useState(initialDescription);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setName(initialName);
      setDescription(initialDescription);
      setError('');
    }
  }, [open, initialName, initialDescription]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim() === '') {
      setError('プロジェクト名を入力してください。');
      return;
    }
    onSubmit(name, description);
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-label={mode === 'create' ? 'プロジェクト作成' : 'プロジェクト編集'}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2 className="modal-title">
            {mode === 'create' ? '新規プロジェクト作成' : 'プロジェクト編集'}
          </h2>
          <button
            type="button"
            className="icon-btn"
            aria-label="閉じる"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-body">
          <div className="form-group">
            <label className="form-label" htmlFor="project-name-input">
              プロジェクト名 <span className="badge-required">必須</span>
            </label>
            <input
              id="project-name-input"
              type="text"
              className={`form-input ${error ? 'is-error' : ''}`}
              placeholder="例: オリジナルモンスターズ新作"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
              autoFocus
            />
            {error && <p className="error-text">{error}</p>}
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="project-desc-input">
              メモ・概要
            </label>
            <textarea
              id="project-desc-input"
              rows={3}
              className="form-textarea"
              placeholder="世界観や配合ルールのメモなど（任意）"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              キャンセル
            </button>
            <button type="submit" className="btn btn-primary">
              {mode === 'create' ? '作成する' : '保存する'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
