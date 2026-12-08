import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  GitFork,
  GitMerge,
  Pencil,
  Plus,
  Sparkles,
  Swords,
  Trash2,
} from 'lucide-react';
import type { Monster, Project } from '../types';
import {
  buildMonsterDetailPath,
  buildMonsterEditPath,
  buildMonsterNewPath,
  buildProjectPath,
  navigate,
} from '../router';
import { findMonsterByName, getDerivedMonsters } from '../utils/breeding';
import { ConfirmDialog } from '../components/ConfirmDialog';

interface MonsterDetailPageProps {
  project: Project;
  monster: Monster;
  onDeleteMonster: (projectId: string, monsterId: string) => void;
  onToast: (message: string) => void;
}

export const MonsterDetailPage: React.FC<MonsterDetailPageProps> = ({
  project,
  monster,
  onDeleteMonster,
  onToast,
}) => {
  const [confirmDelete, setConfirmDelete] = useState(false);

  const derivedMonsters = useMemo(
    () => getDerivedMonsters(project.monsters, monster.name),
    [project.monsters, monster.name]
  );

  const materialSlots = monster.breedingMaterials.map((rawName, index) => {
    const trimmed = rawName.trim();
    const linked = trimmed ? findMonsterByName(project.monsters, trimmed) : undefined;
    return { index, name: trimmed, linked };
  });

  return (
    <div className="page-shell">
      <header className="app-header">
        <div className="app-header-main">
          <div className="header-left-nav">
            <button
              type="button"
              className="icon-btn"
              aria-label="プロジェクト一覧に戻る"
              onClick={() => navigate(buildProjectPath(project.id))}
            >
              <ArrowLeft size={20} />
            </button>
            <div className="header-title-block">
              <h1 className="header-title header-title-ellipsis">{monster.name}</h1>
              <p className="header-subtitle header-title-ellipsis">
                {project.name}
              </p>
            </div>
          </div>

          <div className="header-actions">
            <button
              type="button"
              className="btn-icon-label"
              onClick={() =>
                navigate(buildMonsterEditPath(project.id, monster.id))
              }
            >
              <Pencil size={16} />
              <span>編集</span>
            </button>
            <button
              type="button"
              className="icon-btn icon-btn-danger"
              aria-label="モンスターを削除"
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 size={18} />
            </button>
          </div>
        </div>
      </header>

      <main className="page-content detail-stack">
        {/* 基本ステータス */}
        <section className="detail-card">
          <div className="detail-title-row">
            <h2 className="detail-monster-name">{monster.name}</h2>
          </div>

          <div className="stats-grid">
            <div className="stat-box">
              <span className="stat-box-label">ランク</span>
              <span className="stat-box-value">
                {monster.rank !== null ? (
                  <span className="badge badge-rank badge-lg">
                    ランク {monster.rank}
                  </span>
                ) : (
                  <span className="muted-value">未設定</span>
                )}
              </span>
            </div>

            <div className="stat-box">
              <span className="stat-box-label">コスト</span>
              <span className="stat-box-value">
                {monster.cost !== null ? (
                  <span
                    className={`badge badge-lg ${
                      monster.cost === 'X' ? 'badge-cost-x' : 'badge-cost'
                    }`}
                  >
                    {monster.cost === 'X' ? 'X (不定)' : monster.cost}
                  </span>
                ) : (
                  <span className="muted-value">未設定</span>
                )}
              </span>
            </div>
          </div>

          <div className="detail-subblock">
            <span className="detail-sublabel">種族</span>
            {monster.species.length === 0 ? (
              <p className="muted-value">未設定</p>
            ) : (
              <div className="species-row">
                {monster.species.map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    className="species-chip species-chip-link"
                    onClick={() => navigate(buildProjectPath(project.id, sp))}
                    title={`「${sp}」で絞り込む`}
                  >
                    {sp}
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* 特性 */}
        <section className="detail-card">
          <div className="section-heading">
            <Sparkles size={18} className="section-icon" />
            <h3 className="section-title">特性 ({monster.traits.length})</h3>
          </div>
          {monster.traits.length === 0 ? (
            <p className="muted-value">登録されている特性はありません</p>
          ) : (
            <div className="entry-list">
              {monster.traits.map((trait) => (
                <div key={trait.id} className="entry-item">
                  <div className="entry-name">{trait.name}</div>
                  {trait.description && (
                    <p className="entry-desc">{trait.description}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 技 */}
        <section className="detail-card">
          <div className="section-heading">
            <Swords size={18} className="section-icon" />
            <h3 className="section-title">技 ({monster.skills.length})</h3>
          </div>
          {monster.skills.length === 0 ? (
            <p className="muted-value">登録されている技はありません</p>
          ) : (
            <div className="entry-list">
              {monster.skills.map((skill) => (
                <div key={skill.id} className="entry-item">
                  <div className="entry-name">{skill.name}</div>
                  {skill.description && (
                    <p className="entry-desc">{skill.description}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 配合素材モンスター */}
        <section className="detail-card">
          <div className="section-heading">
            <GitMerge size={18} className="section-icon" />
            <h3 className="section-title">配合素材モンスター</h3>
          </div>
          {materialSlots.every((s) => s.name === '') ? (
            <p className="muted-value">配合素材は設定されていません</p>
          ) : (
            <div className="material-slots-list">
              {materialSlots.map((slot) => (
                <div key={slot.index} className="material-slot-row">
                  <span className="slot-badge">素材 {slot.index + 1}</span>
                  {slot.name === '' ? (
                    <span className="muted-value">未設定</span>
                  ) : slot.linked ? (
                    <button
                      type="button"
                      className="linked-monster-btn"
                      onClick={() =>
                        navigate(
                          buildMonsterDetailPath(project.id, slot.linked!.id)
                        )
                      }
                    >
                      <div className="linked-monster-main">
                        <span className="linked-monster-name">
                          {slot.linked.name}
                        </span>
                        <span className="linked-monster-meta">
                          {slot.linked.rank !== null && `R${slot.linked.rank}`}
                          {slot.linked.rank !== null &&
                            slot.linked.species.length > 0 &&
                            ' / '}
                          {slot.linked.species.join('・')}
                        </span>
                      </div>
                      <ArrowRight size={16} />
                    </button>
                  ) : (
                    <div className="unregistered-material">
                      <div className="unregistered-info">
                        <span className="linked-monster-name">{slot.name}</span>
                        <span className="badge badge-muted">未登録</span>
                      </div>
                      <button
                        type="button"
                        className="btn-create-inline"
                        onClick={() =>
                          navigate(buildMonsterNewPath(project.id, slot.name))
                        }
                      >
                        <Plus size={14} />
                        <span>作成</span>
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* このモンスターを配合素材とするモンスター（逆引き配合） */}
        <section className="detail-card">
          <div className="section-heading">
            <GitFork size={18} className="section-icon" />
            <h3 className="section-title">
              このモンスターを配合素材とするモンスター ({derivedMonsters.length})
            </h3>
          </div>
          {derivedMonsters.length === 0 ? (
            <p className="muted-value">
              このモンスターを配合素材とするモンスターはまだ登録されていません
            </p>
          ) : (
            <div className="derived-list">
              {derivedMonsters.map(({ monster: child, partnerName }) => (
                <button
                  key={child.id}
                  type="button"
                  className="derived-card-btn"
                  onClick={() =>
                    navigate(buildMonsterDetailPath(project.id, child.id))
                  }
                >
                  <div className="derived-card-info">
                    <div className="derived-card-top">
                      <span className="derived-name">{child.name}</span>
                      <div className="badge-group">
                        {child.rank !== null && (
                          <span className="badge badge-rank">R{child.rank}</span>
                        )}
                        {child.cost !== null && (
                          <span
                            className={`badge ${
                              child.cost === 'X' ? 'badge-cost-x' : 'badge-cost'
                            }`}
                          >
                            Cost {child.cost}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="derived-formula">
                      {monster.name} × {partnerName || '未設定'}
                    </div>
                  </div>
                  <ArrowRight size={18} className="card-chevron" />
                </button>
              ))}
            </div>
          )}
        </section>
      </main>

      <ConfirmDialog
        open={confirmDelete}
        title="モンスターを削除"
        message={`「${monster.name}」を削除しますか？この操作は取り消せません。`}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          onDeleteMonster(project.id, monster.id);
          onToast(`「${monster.name}」を削除しました`);
          navigate(buildProjectPath(project.id));
        }}
      />
    </div>
  );
};
