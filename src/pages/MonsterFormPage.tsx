import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { Monster, NamedEntry, Project, SkillEntry } from '../types';
import type { MonsterInput } from '../state/useAppStore';
import {
  buildMonsterDetailPath,
  buildProjectPath,
  navigate,
} from '../router';
import { previewDraftMonsterRate } from '../utils/breeding';
import { moveArrayItem } from '../utils/list';
import { getMonsterSuggestions, getSpeciesSuggestions } from '../utils/suggest';
import {
  sanitizeNamedEntries,
  sanitizeSkillEntries,
  validateMonsterDraft,
} from '../utils/validation';
import { generateId } from '../utils/storage';
import {
  PrefixSuggestInput,
  type SuggestionItem,
} from '../components/PrefixSuggestInput';

interface MonsterFormPageProps {
  project: Project;
  mode: 'create' | 'edit';
  monster?: Monster;
  initialName?: string;
  onSave: (input: MonsterInput) => Monster | void;
  onToast: (message: string) => void;
}

export const MonsterFormPage: React.FC<MonsterFormPageProps> = ({
  project,
  mode,
  monster,
  initialName,
  onSave,
  onToast,
}) => {
  const [name, setName] = useState(() => monster?.name ?? initialName ?? '');
  const [species, setSpecies] = useState<string[]>(() => monster?.species ?? []);
  const [speciesDraft, setSpeciesDraft] = useState('');
  const [rankInput, setRankInput] = useState(() =>
    monster?.rank !== null && monster?.rank !== undefined
      ? String(monster.rank)
      : ''
  );
  const [costIsX, setCostIsX] = useState(() => monster?.cost === 'X');
  const [costInput, setCostInput] = useState(() => {
    if (!monster || monster.cost === null || monster.cost === 'X') return '';
    return String(monster.cost);
  });
  const [hpInput, setHpInput] = useState(() =>
    monster?.hp !== null && monster?.hp !== undefined ? String(monster.hp) : ''
  );
  const [isSeed, setIsSeed] = useState(() => monster?.isSeed ?? false);
  const [traits, setTraits] = useState<NamedEntry[]>(
    () => monster?.traits ?? []
  );
  const [skills, setSkills] = useState<SkillEntry[]>(
    () => monster?.skills ?? []
  );
  const [material1, setMaterial1] = useState(
    () => monster?.breedingMaterials[0] ?? ''
  );
  const [material2, setMaterial2] = useState(
    () => monster?.breedingMaterials[1] ?? ''
  );
  const [errors, setErrors] = useState<Record<string, string>>({});

  const speciesSuggestions: SuggestionItem[] = useMemo(() => {
    return getSpeciesSuggestions(speciesDraft, project.monsters, species).map(
      (sp) => ({
        key: sp,
        label: sp,
      })
    );
  }, [speciesDraft, project.monsters, species]);

  const toMonsterSuggestions = (query: string): SuggestionItem[] => {
    return getMonsterSuggestions(query, project.monsters, monster?.id).map(
      (m) => {
        const metaParts: string[] = [];
        if (m.rank !== null) metaParts.push(`R${m.rank}`);
        if (m.species.length > 0) metaParts.push(m.species.join('・'));
        return {
          key: m.id,
          label: m.name,
          meta: metaParts.join(' / '),
        };
      }
    );
  };

  const material1Suggestions = useMemo(
    () => toMonsterSuggestions(material1),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [material1, project.monsters, monster?.id]
  );

  const material2Suggestions = useMemo(
    () => toMonsterSuggestions(material2),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [material2, project.monsters, monster?.id]
  );

  const ratePreview = useMemo(
    () =>
      previewDraftMonsterRate(project.monsters, {
        id: monster?.id,
        isSeed,
        breedingMaterials: isSeed ? ['', ''] : [material1, material2],
      }),
    [project.monsters, monster?.id, isSeed, material1, material2]
  );

  const addSpeciesValue = (raw: string) => {
    const trimmed = raw.trim();
    if (trimmed === '') return;
    setSpecies((prev) => (prev.includes(trimmed) ? prev : [...prev, trimmed]));
    setSpeciesDraft('');
  };

  const removeSpeciesValue = (target: string) => {
    setSpecies((prev) => prev.filter((item) => item !== target));
  };

  const handleBack = () => {
    if (mode === 'edit' && monster) {
      navigate(buildMonsterDetailPath(project.id, monster.id));
    } else {
      navigate(buildProjectPath(project.id));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    // Commit any uncommitted species text on submit for smooth mobile UX
    const finalSpecies = [...species];
    const pendingSp = speciesDraft.trim();
    if (pendingSp !== '' && !finalSpecies.includes(pendingSp)) {
      finalSpecies.push(pendingSp);
    }

    const validation = validateMonsterDraft({
      name,
      rankInput,
      costInput,
      costIsX,
      hpInput,
      traits,
      skills,
    });

    if (!validation.valid) {
      setErrors(validation.errors as Record<string, string>);
      onToast('入力内容を確認してください');
      return;
    }

    const payload: MonsterInput = {
      name: name.trim(),
      species: finalSpecies,
      rank: validation.rankValue,
      cost: validation.costValue,
      hp: validation.hpValue,
      isSeed,
      traits: sanitizeNamedEntries(traits),
      skills: sanitizeSkillEntries(skills),
      breedingMaterials: isSeed ? ['', ''] : [material1.trim(), material2.trim()],
    };

    const saved = onSave(payload);
    if (mode === 'create' && saved) {
      onToast(`「${saved.name}」を追加しました`);
      navigate(buildMonsterDetailPath(project.id, saved.id));
    } else if (mode === 'edit' && monster) {
      onToast(`「${payload.name}」を更新しました`);
      navigate(buildMonsterDetailPath(project.id, monster.id));
    }
  };

  return (
    <div className="page-shell">
      <header className="app-header">
        <div className="app-header-main">
          <div className="header-left-nav">
            <button
              type="button"
              className="icon-btn"
              aria-label="戻る"
              onClick={handleBack}
            >
              <ArrowLeft size={20} />
            </button>
            <div className="header-title-block">
              <h1 className="header-title">
                {mode === 'create' ? 'モンスター新規作成' : 'モンスター編集'}
              </h1>
              <p className="header-subtitle header-title-ellipsis">
                {project.name}
              </p>
            </div>
          </div>

          <button type="submit" form="monster-form" className="btn btn-primary btn-sm">
            <Check size={16} />
            <span>保存</span>
          </button>
        </div>
      </header>

      <main className="page-content">
        <form id="monster-form" className="form-stack" onSubmit={handleSubmit}>
          {/* 名前 */}
          <section className="form-card">
            <div className="form-group">
              <label className="form-label" htmlFor="monster-name">
                モンスター名 <span className="badge-required">必須</span>
              </label>
              <input
                id="monster-name"
                type="text"
                className={`form-input ${errors.name ? 'is-error' : ''}`}
                placeholder="例: キングスライム"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (errors.name) {
                    setErrors((prev) => ({ ...prev, name: '' }));
                  }
                }}
              />
              {errors.name && <p className="error-text">{errors.name}</p>}
            </div>

            {/* 種族 */}
            <div className="form-group">
              <label className="form-label" htmlFor="monster-species-input">
                種族（複数可・任意）
              </label>
              {species.length > 0 && (
                <div className="species-edit-chips">
                  {species.map((sp) => (
                    <span key={sp} className="species-chip-removable">
                      <span>{sp}</span>
                      <button
                        type="button"
                        aria-label={`${sp}を削除`}
                        onClick={() => removeSpeciesValue(sp)}
                      >
                        <X size={14} />
                      </button>
                    </span>
                  ))}
                </div>
              )}
              <div className="inline-add-row">
                <div className="inline-add-input">
                  <PrefixSuggestInput
                    id="monster-species-input"
                    value={speciesDraft}
                    onChange={setSpeciesDraft}
                    suggestions={speciesSuggestions}
                    onSelectSuggestion={(item) => addSpeciesValue(item.label)}
                    onEnterKey={() => addSpeciesValue(speciesDraft)}
                    placeholder="例: スライム（入力でサジェスト表示）"
                    ariaLabel="種族を追加"
                  />
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-add-chip"
                  onClick={() => addSpeciesValue(speciesDraft)}
                >
                  追加
                </button>
              </div>
            </div>

            {/* ランク・コスト */}
            <div className="two-col-grid">
              <div className="form-group">
                <label className="form-label" htmlFor="monster-rank">
                  ランク (1〜99)
                </label>
                <input
                  id="monster-rank"
                  type="text"
                  inputMode="numeric"
                  className={`form-input ${errors.rank ? 'is-error' : ''}`}
                  placeholder="空欄可 (1〜99)"
                  value={rankInput}
                  onChange={(e) => {
                    setRankInput(e.target.value);
                    if (errors.rank) {
                      setErrors((prev) => ({ ...prev, rank: '' }));
                    }
                  }}
                />
                {errors.rank && <p className="error-text">{errors.rank}</p>}
              </div>

              <div className="form-group">
                <div className="label-with-toggle">
                  <label className="form-label" htmlFor="monster-cost">
                    コスト (0以上 / X)
                  </label>
                  <button
                    type="button"
                    className={`chip-toggle chip-toggle-sm ${costIsX ? 'is-selected' : ''}`}
                    onClick={() => {
                      setCostIsX((prev) => !prev);
                      if (errors.cost) {
                        setErrors((prev) => ({ ...prev, cost: '' }));
                      }
                    }}
                  >
                    X (不定)
                  </button>
                </div>
                <input
                  id="monster-cost"
                  type="text"
                  inputMode="text"
                  disabled={costIsX}
                  className={`form-input ${errors.cost ? 'is-error' : ''}`}
                  placeholder={costIsX ? 'X (不定)' : '空欄可 (0以上 / X)'}
                  value={costIsX ? 'X' : costInput}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (/^[xXｘＸ]$/.test(val.trim())) {
                      setCostIsX(true);
                      setCostInput('');
                    } else {
                      setCostInput(val);
                    }
                    if (errors.cost) {
                      setErrors((prev) => ({ ...prev, cost: '' }));
                    }
                  }}
                />
                {errors.cost && <p className="error-text">{errors.cost}</p>}
              </div>
            </div>

            {/* HP */}
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label" htmlFor="monster-hp">
                HP (0以上の整数・任意)
              </label>
              <input
                id="monster-hp"
                type="text"
                inputMode="numeric"
                className={`form-input ${errors.hp ? 'is-error' : ''}`}
                placeholder="空欄可 (例: 120)"
                value={hpInput}
                onChange={(e) => {
                  setHpInput(e.target.value);
                  if (errors.hp) {
                    setErrors((prev) => ({ ...prev, hp: '' }));
                  }
                }}
              />
              {errors.hp && <p className="error-text">{errors.hp}</p>}
            </div>
          </section>

          {/* 特性 */}
          <section className="form-card">
            <div className="section-head-between">
              <h2 className="form-section-title">特性（複数可・任意）</h2>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() =>
                  setTraits((prev) => [
                    ...prev,
                    { id: generateId(), name: '', description: '' },
                  ])
                }
              >
                <Plus size={16} />
                <span>特性を追加</span>
              </button>
            </div>
            {errors.traits && <p className="error-text">{errors.traits}</p>}

            {traits.length === 0 ? (
              <p className="muted-hint">「特性を追加」から特性と説明文を追加できます</p>
            ) : (
              <div className="repeater-list">
                {traits.map((trait, idx) => (
                  <div key={trait.id} className="repeater-item">
                    <div className="repeater-head">
                      <span className="repeater-index">特性 {idx + 1}</span>
                      <div className="repeater-actions">
                        <button
                          type="button"
                          className="icon-btn"
                          aria-label={`特性${idx + 1}を上に移動`}
                          disabled={idx === 0}
                          onClick={() =>
                            setTraits((prev) => moveArrayItem(prev, idx, -1))
                          }
                        >
                          <ArrowUp size={16} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          aria-label={`特性${idx + 1}を下に移動`}
                          disabled={idx === traits.length - 1}
                          onClick={() =>
                            setTraits((prev) => moveArrayItem(prev, idx, 1))
                          }
                        >
                          <ArrowDown size={16} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn icon-btn-danger"
                          aria-label={`特性${idx + 1}を削除`}
                          onClick={() =>
                            setTraits((prev) =>
                              prev.filter((item) => item.id !== trait.id)
                            )
                          }
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="特性名（例: AI2回行動）"
                      value={trait.name}
                      onChange={(e) => {
                        const val = e.target.value;
                        setTraits((prev) =>
                          prev.map((item) =>
                            item.id === trait.id ? { ...item, name: val } : item
                          )
                        );
                        if (errors.traits) {
                          setErrors((prev) => ({ ...prev, traits: '' }));
                        }
                      }}
                    />
                    <textarea
                      rows={2}
                      className="form-textarea"
                      placeholder="特性の説明文（任意）"
                      value={trait.description}
                      onChange={(e) => {
                        const val = e.target.value;
                        setTraits((prev) =>
                          prev.map((item) =>
                            item.id === trait.id
                              ? { ...item, description: val }
                              : item
                          )
                        );
                      }}
                    />
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 技 */}
          <section className="form-card">
            <div className="section-head-between">
              <h2 className="form-section-title">技（複数可・任意）</h2>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() =>
                  setSkills((prev) => [
                    ...prev,
                    { id: generateId(), name: '', baseDamage: '', description: '' },
                  ])
                }
              >
                <Plus size={16} />
                <span>技を追加</span>
              </button>
            </div>
            {errors.skills && <p className="error-text">{errors.skills}</p>}

            {skills.length === 0 ? (
              <p className="muted-hint">「技を追加」から技名・基礎ダメージ・説明文を追加できます</p>
            ) : (
              <div className="repeater-list">
                {skills.map((skill, idx) => (
                  <div key={skill.id} className="repeater-item">
                    <div className="repeater-head">
                      <span className="repeater-index">技 {idx + 1}</span>
                      <div className="repeater-actions">
                        <button
                          type="button"
                          className="icon-btn"
                          aria-label={`技${idx + 1}を上に移動`}
                          disabled={idx === 0}
                          onClick={() =>
                            setSkills((prev) => moveArrayItem(prev, idx, -1))
                          }
                        >
                          <ArrowUp size={16} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          aria-label={`技${idx + 1}を下に移動`}
                          disabled={idx === skills.length - 1}
                          onClick={() =>
                            setSkills((prev) => moveArrayItem(prev, idx, 1))
                          }
                        >
                          <ArrowDown size={16} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn icon-btn-danger"
                          aria-label={`技${idx + 1}を削除`}
                          onClick={() =>
                            setSkills((prev) =>
                              prev.filter((item) => item.id !== skill.id)
                            )
                          }
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="技名（例: ギガブレイク）"
                      value={skill.name}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSkills((prev) =>
                          prev.map((item) =>
                            item.id === skill.id ? { ...item, name: val } : item
                          )
                        );
                        if (errors.skills) {
                          setErrors((prev) => ({ ...prev, skills: '' }));
                        }
                      }}
                    />
                    <input
                      type="text"
                      className="form-input"
                      aria-label="基礎ダメージ"
                      placeholder="基礎ダメージ（任意・例: 1x2 / 回復2）"
                      value={skill.baseDamage}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSkills((prev) =>
                          prev.map((item) =>
                            item.id === skill.id
                              ? { ...item, baseDamage: val }
                              : item
                          )
                        );
                        if (errors.skills) {
                          setErrors((prev) => ({ ...prev, skills: '' }));
                        }
                      }}
                    />
                    <textarea
                      rows={2}
                      className="form-textarea"
                      placeholder="技の説明文（任意）"
                      value={skill.description}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSkills((prev) =>
                          prev.map((item) =>
                            item.id === skill.id
                              ? { ...item, description: val }
                              : item
                          )
                        );
                      }}
                    />
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 種属性・配合素材モンスター */}
          <section className="form-card">
            <h2 className="form-section-title">種属性・配合素材モンスター</h2>

            <label className="seed-toggle-card">
              <input
                type="checkbox"
                checked={isSeed}
                onChange={(e) => setIsSeed(e.target.checked)}
              />
              <div className="seed-toggle-text">
                <span className="seed-toggle-title">
                  「種」属性（配合によって作れないモンスター）
                </span>
                <span className="seed-toggle-hint">
                  種のレートは 1 になり、配合素材は設定しません
                </span>
              </div>
            </label>

            <div className="rate-preview-box">
              <span className="rate-preview-label">レート（自動計算）</span>
              {ratePreview.rate !== null ? (
                <span className="badge badge-rate badge-lg">
                  レート {ratePreview.rate}
                  {isSeed
                    ? '（種）'
                    : `（${ratePreview.parentRates[0]} + ${ratePreview.parentRates[1]}）`}
                </span>
              ) : (
                <span className="rate-preview-undef">
                  <span className="badge badge-rate-undef">不定</span>
                  <span className="rate-preview-hint">
                    種にするか、レート確定済みの素材を2つ設定すると計算されます
                  </span>
                </span>
              )}
            </div>

            {!isSeed && (
              <>
                <p className="muted-hint" style={{ marginBottom: 12 }}>
                  途中まで入力すると登録済みモンスターのサジェストが表示されます。未登録のモンスター名もそのまま指定できます。
                </p>

                <div className="form-group">
                  <label className="form-label" htmlFor="material-1">
                    配合素材 1
                  </label>
                  <PrefixSuggestInput
                    id="material-1"
                    value={material1}
                    onChange={setMaterial1}
                    suggestions={material1Suggestions}
                    onSelectSuggestion={(item) => setMaterial1(item.label)}
                    placeholder="例: スライム"
                    ariaLabel="配合素材 1"
                    allowClear
                  />
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" htmlFor="material-2">
                    配合素材 2
                  </label>
                  <PrefixSuggestInput
                    id="material-2"
                    value={material2}
                    onChange={setMaterial2}
                    suggestions={material2Suggestions}
                    onSelectSuggestion={(item) => setMaterial2(item.label)}
                    placeholder="例: ドラキー"
                    ariaLabel="配合素材 2"
                    allowClear
                  />
                </div>
              </>
            )}
          </section>

          <div className="form-submit-footer">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleBack}
            >
              キャンセル
            </button>
            <button type="submit" className="btn btn-primary">
              <Check size={18} />
              <span>{mode === 'create' ? '登録する' : '更新する'}</span>
            </button>
          </div>
        </form>
      </main>
    </div>
  );
};
