import React, { useEffect, useState } from 'react';
import { RotateCcw, X } from 'lucide-react';
import type { MonsterFilter } from '../types';
import { defaultFilter } from '../utils/filterSort';

interface FilterDrawerProps {
  open: boolean;
  filter: MonsterFilter;
  allSpecies: string[];
  onClose: () => void;
  onApply: (next: MonsterFilter) => void;
}

export const FilterDrawer: React.FC<FilterDrawerProps> = ({
  open,
  filter,
  allSpecies,
  onClose,
  onApply,
}) => {
  const [draft, setDraft] = useState<MonsterFilter>(filter);

  useEffect(() => {
    if (open) {
      setDraft(filter);
    }
  }, [open, filter]);

  if (!open) return null;

  const toggleSpecies = (sp: string) => {
    setDraft((prev) => {
      const exists = prev.species.includes(sp);
      return {
        ...prev,
        species: exists
          ? prev.species.filter((item) => item !== sp)
          : [...prev.species, sp],
      };
    });
  };

  const handleReset = () => {
    setDraft((prev) => ({
      ...defaultFilter(),
      query: prev.query,
    }));
  };

  const handleApply = () => {
    onApply(draft);
    onClose();
  };

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <div
        className="drawer-sheet"
        role="dialog"
        aria-modal="true"
        aria-label="絞り込みフィルター"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="drawer-header">
          <h2 className="drawer-title">絞り込みフィルター</h2>
          <button
            type="button"
            className="icon-btn"
            aria-label="閉じる"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>

        <div className="drawer-body">
          {/* 種族 */}
          <div className="filter-section">
            <div className="filter-section-head">
              <span className="filter-label">種族</span>
              {draft.species.length >= 2 && (
                <div className="segmented-mini">
                  <button
                    type="button"
                    className={`seg-btn ${draft.speciesMatchMode === 'or' ? 'is-active' : ''}`}
                    onClick={() =>
                      setDraft((prev) => ({ ...prev, speciesMatchMode: 'or' }))
                    }
                  >
                    いずれか(OR)
                  </button>
                  <button
                    type="button"
                    className={`seg-btn ${draft.speciesMatchMode === 'and' ? 'is-active' : ''}`}
                    onClick={() =>
                      setDraft((prev) => ({ ...prev, speciesMatchMode: 'and' }))
                    }
                  >
                    すべて(AND)
                  </button>
                </div>
              )}
            </div>
            {allSpecies.length === 0 ? (
              <p className="muted-hint">登録されている種族がまだありません</p>
            ) : (
              <div className="chip-select-wrap">
                {allSpecies.map((sp) => {
                  const active = draft.species.includes(sp);
                  return (
                    <button
                      key={sp}
                      type="button"
                      className={`chip-toggle ${active ? 'is-selected' : ''}`}
                      onClick={() => toggleSpecies(sp)}
                    >
                      {sp}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* 種属性 */}
          <div className="filter-section">
            <span className="filter-label">種属性</span>
            <div className="chip-select-wrap">
              {(
                [
                  { id: 'all', label: 'すべて' },
                  { id: 'seed', label: '種のみ' },
                  { id: 'non-seed', label: '種以外' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`chip-toggle ${draft.seedFilter === opt.id ? 'is-selected' : ''}`}
                  onClick={() =>
                    setDraft((prev) => ({ ...prev, seedFilter: opt.id }))
                  }
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* ランク */}
          <div className="filter-section">
            <div className="filter-section-head">
              <span className="filter-label">ランク (1〜99)</span>
              <label className="checkbox-inline">
                <input
                  type="checkbox"
                  checked={draft.rankUnsetOnly}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      rankUnsetOnly: e.target.checked,
                    }))
                  }
                />
                <span>未設定のみ</span>
              </label>
            </div>
            {!draft.rankUnsetOnly && (
              <div className="range-row">
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={99}
                  className="form-input"
                  placeholder="最小 (例: 1)"
                  value={draft.rankMin}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, rankMin: e.target.value }))
                  }
                />
                <span className="range-sep">〜</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={99}
                  className="form-input"
                  placeholder="最大 (例: 99)"
                  value={draft.rankMax}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, rankMax: e.target.value }))
                  }
                />
              </div>
            )}
          </div>

          {/* コスト */}
          <div className="filter-section">
            <span className="filter-label">コスト</span>
            <div className="chip-select-wrap">
              {(
                [
                  { id: 'all', label: 'すべて' },
                  { id: 'range', label: '数値範囲' },
                  { id: 'x', label: 'X (不定)' },
                  { id: 'unset', label: '未設定' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`chip-toggle ${draft.costMode === opt.id ? 'is-selected' : ''}`}
                  onClick={() =>
                    setDraft((prev) => ({ ...prev, costMode: opt.id }))
                  }
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {draft.costMode === 'range' && (
              <div className="range-row" style={{ marginTop: 8 }}>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  className="form-input"
                  placeholder="最小 (0以上)"
                  value={draft.costMin}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, costMin: e.target.value }))
                  }
                />
                <span className="range-sep">〜</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  className="form-input"
                  placeholder="最大"
                  value={draft.costMax}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, costMax: e.target.value }))
                  }
                />
              </div>
            )}
          </div>

          {/* HP */}
          <div className="filter-section">
            <div className="filter-section-head">
              <span className="filter-label">HP</span>
              <label className="checkbox-inline">
                <input
                  type="checkbox"
                  checked={draft.hpUnsetOnly}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      hpUnsetOnly: e.target.checked,
                    }))
                  }
                />
                <span>未設定のみ</span>
              </label>
            </div>
            {!draft.hpUnsetOnly && (
              <div className="range-row">
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  className="form-input"
                  placeholder="最小 (0以上)"
                  value={draft.hpMin}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, hpMin: e.target.value }))
                  }
                />
                <span className="range-sep">〜</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  className="form-input"
                  placeholder="最大"
                  value={draft.hpMax}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, hpMax: e.target.value }))
                  }
                />
              </div>
            )}
          </div>

          {/* レート */}
          <div className="filter-section">
            <div className="filter-section-head">
              <span className="filter-label">レート</span>
              <label className="checkbox-inline">
                <input
                  type="checkbox"
                  checked={draft.rateUnsetOnly}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      rateUnsetOnly: e.target.checked,
                    }))
                  }
                />
                <span>不定のみ</span>
              </label>
            </div>
            {!draft.rateUnsetOnly && (
              <div className="range-row">
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  className="form-input"
                  placeholder="最小 (1以上)"
                  value={draft.rateMin}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, rateMin: e.target.value }))
                  }
                />
                <span className="range-sep">〜</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  className="form-input"
                  placeholder="最大"
                  value={draft.rateMax}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, rateMax: e.target.value }))
                  }
                />
              </div>
            )}
          </div>

          {/* 特性キーワード */}
          <div className="filter-section">
            <label className="filter-label" htmlFor="filter-trait">
              特性名・説明文
            </label>
            <input
              id="filter-trait"
              type="text"
              className="form-input"
              placeholder="例: 2回行動 / 軽減"
              value={draft.traitQuery}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, traitQuery: e.target.value }))
              }
            />
          </div>

          {/* 技キーワード */}
          <div className="filter-section">
            <label className="filter-label" htmlFor="filter-skill">
              技名・説明文
            </label>
            <input
              id="filter-skill"
              type="text"
              className="form-input"
              placeholder="例: ギガブレイク / 回復"
              value={draft.skillQuery}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, skillQuery: e.target.value }))
              }
            />
          </div>

          {/* 配合素材 */}
          <div className="filter-section">
            <label className="filter-label" htmlFor="filter-material">
              配合素材モンスター
            </label>
            <input
              id="filter-material"
              type="text"
              className="form-input"
              placeholder="例: スライム"
              value={draft.materialQuery}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, materialQuery: e.target.value }))
              }
            />
            <div className="chip-select-wrap" style={{ marginTop: 8 }}>
              {(
                [
                  { id: 'all', label: '配合指定: すべて' },
                  { id: 'yes', label: '配合レシピあり' },
                  { id: 'no', label: '配合レシピなし' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`chip-toggle ${draft.hasBreeding === opt.id ? 'is-selected' : ''}`}
                  onClick={() =>
                    setDraft((prev) => ({ ...prev, hasBreeding: opt.id }))
                  }
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="drawer-footer">
          <button type="button" className="btn btn-secondary" onClick={handleReset}>
            <RotateCcw size={16} />
            <span>リセット</span>
          </button>
          <button type="button" className="btn btn-primary" onClick={handleApply}>
            適用する
          </button>
        </div>
      </div>
    </div>
  );
};
