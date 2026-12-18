import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownAZ,
  ArrowLeft,
  ArrowUpAZ,
  Download,
  GitMerge,
  LayoutGrid,
  LayoutList,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type {
  DisplayMode,
  MonsterFilter,
  MonsterSort,
  Project,
  SortField,
} from '../types';
import {
  buildMonsterDetailPath,
  buildMonsterNewPath,
  buildProjectPath,
  navigate,
} from '../router';
import {
  calculateMonsterRates,
  getUsedAsMaterialIds,
} from '../utils/breeding';
import {
  countActiveFilters,
  defaultFilter,
  filterMonsters,
  formatCompactSortValue,
  sortMonsters,
} from '../utils/filterSort';
import { collectAllSpecies } from '../utils/suggest';
import {
  createExportProjectJson,
  downloadJsonFile,
  loadProjectViewState,
  saveProjectViewState,
} from '../utils/storage';
import { FilterDrawer } from '../components/FilterDrawer';
import { ProjectModal } from '../components/ProjectModal';

interface ProjectDetailPageProps {
  project: Project;
  initialSpeciesFilter?: string;
  onUpdateProject: (id: string, name: string, description: string) => void;
  onToast: (message: string) => void;
}

const SORT_OPTIONS: Array<{ value: SortField; label: string }> = [
  { value: 'updatedAt', label: '更新日時' },
  { value: 'createdAt', label: '作成日時' },
  { value: 'name', label: '名前' },
  { value: 'rank', label: 'ランク' },
  { value: 'cost', label: 'コスト' },
  { value: 'hp', label: 'HP' },
  { value: 'rate', label: 'レート' },
  { value: 'species', label: '種族' },
  { value: 'traitsCount', label: '特性数' },
  { value: 'skillsCount', label: '技数' },
];

export const ProjectDetailPage: React.FC<ProjectDetailPageProps> = ({
  project,
  initialSpeciesFilter,
  onUpdateProject,
  onToast,
}) => {
  const [viewState, setViewState] = useState<{
    projectId: string;
    filter: MonsterFilter;
    sort: MonsterSort;
    displayMode: DisplayMode;
  }>(() => {
    const saved = loadProjectViewState(project.id);
    return {
      projectId: project.id,
      filter: initialSpeciesFilter
        ? { ...saved.filter, species: [initialSpeciesFilter] }
        : saved.filter,
      sort: saved.sort,
      displayMode: saved.displayMode,
    };
  });
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);

  const filter = viewState.filter;
  const sort = viewState.sort;
  const displayMode = viewState.displayMode;

  const setFilter = (
    updater: MonsterFilter | ((prev: MonsterFilter) => MonsterFilter)
  ) => {
    setViewState((prev) => ({
      ...prev,
      filter: typeof updater === 'function' ? updater(prev.filter) : updater,
    }));
  };

  const setSort = (
    updater: MonsterSort | ((prev: MonsterSort) => MonsterSort)
  ) => {
    setViewState((prev) => ({
      ...prev,
      sort: typeof updater === 'function' ? updater(prev.sort) : updater,
    }));
  };

  const setDisplayMode = (mode: DisplayMode) => {
    setViewState((prev) => ({
      ...prev,
      displayMode: mode,
    }));
  };

  useEffect(() => {
    const saved = loadProjectViewState(project.id);
    setViewState({
      projectId: project.id,
      filter: initialSpeciesFilter
        ? { ...saved.filter, species: [initialSpeciesFilter] }
        : saved.filter,
      sort: saved.sort,
      displayMode: saved.displayMode,
    });
    if (initialSpeciesFilter) {
      window.history.replaceState(
        null,
        '',
        `#${buildProjectPath(project.id)}`
      );
    }
  }, [project.id, initialSpeciesFilter]);

  useEffect(() => {
    if (viewState.projectId !== project.id) return;
    saveProjectViewState(project.id, {
      filter: viewState.filter,
      sort: viewState.sort,
      displayMode: viewState.displayMode,
    });
  }, [project.id, viewState]);

  const allSpecies = useMemo(
    () => collectAllSpecies(project.monsters),
    [project.monsters]
  );

  const ratesMap = useMemo(
    () => calculateMonsterRates(project.monsters),
    [project.monsters]
  );

  const usedAsMaterialIds = useMemo(
    () => getUsedAsMaterialIds(project.monsters),
    [project.monsters]
  );

  const filteredMonsters = useMemo(() => {
    const filtered = filterMonsters(project.monsters, filter, ratesMap);
    return sortMonsters(filtered, sort, ratesMap);
  }, [project.monsters, filter, sort, ratesMap]);

  const activeFilterCount = countActiveFilters(filter);

  const handleExportProject = () => {
    const json = createExportProjectJson(project);
    const safeName = project.name.replace(/[\\/:*?"<>|]/g, '_') || 'project';
    downloadJsonFile(`${safeName}.json`, json);
    onToast('プロジェクトをJSONでエクスポートしました');
  };

  return (
    <div className="page-shell">
      <header className="app-header">
        <div className="app-header-main">
          <div className="header-left-nav">
            <button
              type="button"
              className="icon-btn"
              aria-label="プロジェクト一覧に戻る"
              onClick={() => navigate('/')}
            >
              <ArrowLeft size={20} />
            </button>
            <div className="header-title-block">
              <h1 className="header-title header-title-ellipsis">{project.name}</h1>
              {project.description && (
                <p className="header-subtitle header-title-ellipsis">
                  {project.description}
                </p>
              )}
            </div>
          </div>

          <div className="header-actions">
            <button
              type="button"
              className="icon-btn"
              aria-label="プロジェクトを編集"
              onClick={() => setEditOpen(true)}
            >
              <Pencil size={18} />
            </button>
            <button
              type="button"
              className="icon-btn"
              aria-label="プロジェクトをJSONエクスポート"
              onClick={handleExportProject}
            >
              <Download size={18} />
            </button>
          </div>
        </div>
      </header>

      <main className="page-content">
        {/* Search / Sort / Filter toolbar */}
        <section className="toolbar-card">
          <div className="search-box-wrap">
            <Search size={18} className="search-icon" />
            <input
              type="search"
              className="form-input search-input"
              placeholder="名前・種族・特性・技・素材を検索"
              value={filter.query}
              onChange={(e) =>
                setFilter((prev) => ({ ...prev, query: e.target.value }))
              }
            />
            {filter.query !== '' && (
              <button
                type="button"
                className="input-clear-btn"
                aria-label="検索をクリア"
                onClick={() => setFilter((prev) => ({ ...prev, query: '' }))}
              >
                <X size={16} />
              </button>
            )}
          </div>

          <div className="toolbar-controls">
            <div className="sort-control">
              <select
                aria-label="並び替え項目"
                className="form-select"
                value={sort.field}
                onChange={(e) =>
                  setSort((prev) => ({
                    ...prev,
                    field: e.target.value as SortField,
                  }))
                }
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    並び: {opt.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="btn-sort-dir"
                aria-label={sort.direction === 'asc' ? '昇順' : '降順'}
                onClick={() =>
                  setSort((prev) => ({
                    ...prev,
                    direction: prev.direction === 'asc' ? 'desc' : 'asc',
                  }))
                }
              >
                {sort.direction === 'asc' ? (
                  <>
                    <ArrowUpAZ size={16} />
                    <span>昇順</span>
                  </>
                ) : (
                  <>
                    <ArrowDownAZ size={16} />
                    <span>降順</span>
                  </>
                )}
              </button>
            </div>

            <button
              type="button"
              className={`btn-filter ${activeFilterCount > 0 ? 'has-active' : ''}`}
              onClick={() => setDrawerOpen(true)}
            >
              <SlidersHorizontal size={16} />
              <span>絞込</span>
              {activeFilterCount > 0 && (
                <span className="filter-badge">{activeFilterCount}</span>
              )}
            </button>
          </div>

          {/* Active filter chips */}
          {activeFilterCount > 0 && (
            <div className="active-filters-bar">
              {filter.species.map((sp) => (
                <button
                  key={sp}
                  type="button"
                  className="active-chip"
                  onClick={() =>
                    setFilter((prev) => ({
                      ...prev,
                      species: prev.species.filter((item) => item !== sp),
                    }))
                  }
                >
                  <span>種族: {sp}</span>
                  <X size={13} />
                </button>
              ))}
              {filter.seedFilter !== 'all' && (
                <button
                  type="button"
                  className="active-chip"
                  onClick={() =>
                    setFilter((prev) => ({ ...prev, seedFilter: 'all' }))
                  }
                >
                  <span>
                    {filter.seedFilter === 'seed' ? '種のみ' : '種以外'}
                  </span>
                  <X size={13} />
                </button>
              )}
              {(filter.rankUnsetOnly ||
                filter.rankMin.trim() !== '' ||
                filter.rankMax.trim() !== '') && (
                <button
                  type="button"
                  className="active-chip"
                  onClick={() =>
                    setFilter((prev) => ({
                      ...prev,
                      rankMin: '',
                      rankMax: '',
                      rankUnsetOnly: false,
                    }))
                  }
                >
                  <span>
                    ランク:{' '}
                    {filter.rankUnsetOnly
                      ? '未設定'
                      : `${filter.rankMin || '1'}〜${filter.rankMax || '99'}`}
                  </span>
                  <X size={13} />
                </button>
              )}
              {filter.costMode !== 'all' && (
                <button
                  type="button"
                  className="active-chip"
                  onClick={() =>
                    setFilter((prev) => ({
                      ...prev,
                      costMode: 'all',
                      costMin: '',
                      costMax: '',
                    }))
                  }
                >
                  <span>
                    コスト:{' '}
                    {filter.costMode === 'x'
                      ? 'X'
                      : filter.costMode === 'unset'
                        ? '未設定'
                        : `${filter.costMin || '0'}〜${filter.costMax || '∞'}`}
                  </span>
                  <X size={13} />
                </button>
              )}
              {(filter.hpUnsetOnly ||
                filter.hpMin.trim() !== '' ||
                filter.hpMax.trim() !== '') && (
                <button
                  type="button"
                  className="active-chip"
                  onClick={() =>
                    setFilter((prev) => ({
                      ...prev,
                      hpMin: '',
                      hpMax: '',
                      hpUnsetOnly: false,
                    }))
                  }
                >
                  <span>
                    HP:{' '}
                    {filter.hpUnsetOnly
                      ? '未設定'
                      : `${filter.hpMin || '0'}〜${filter.hpMax || '∞'}`}
                  </span>
                  <X size={13} />
                </button>
              )}
              {(filter.rateUnsetOnly ||
                filter.rateMin.trim() !== '' ||
                filter.rateMax.trim() !== '') && (
                <button
                  type="button"
                  className="active-chip"
                  onClick={() =>
                    setFilter((prev) => ({
                      ...prev,
                      rateMin: '',
                      rateMax: '',
                      rateUnsetOnly: false,
                    }))
                  }
                >
                  <span>
                    レート:{' '}
                    {filter.rateUnsetOnly
                      ? '不定'
                      : `${filter.rateMin || '1'}〜${filter.rateMax || '∞'}`}
                  </span>
                  <X size={13} />
                </button>
              )}
              {filter.traitQuery.trim() !== '' && (
                <button
                  type="button"
                  className="active-chip"
                  onClick={() =>
                    setFilter((prev) => ({ ...prev, traitQuery: '' }))
                  }
                >
                  <span>特性: {filter.traitQuery}</span>
                  <X size={13} />
                </button>
              )}
              {filter.skillQuery.trim() !== '' && (
                <button
                  type="button"
                  className="active-chip"
                  onClick={() =>
                    setFilter((prev) => ({ ...prev, skillQuery: '' }))
                  }
                >
                  <span>技: {filter.skillQuery}</span>
                  <X size={13} />
                </button>
              )}
              {filter.materialQuery.trim() !== '' && (
                <button
                  type="button"
                  className="active-chip"
                  onClick={() =>
                    setFilter((prev) => ({ ...prev, materialQuery: '' }))
                  }
                >
                  <span>素材: {filter.materialQuery}</span>
                  <X size={13} />
                </button>
              )}
              {filter.hasBreeding !== 'all' && (
                <button
                  type="button"
                  className="active-chip"
                  onClick={() =>
                    setFilter((prev) => ({ ...prev, hasBreeding: 'all' }))
                  }
                >
                  <span>
                    {filter.hasBreeding === 'yes' ? '配合あり' : '配合なし'}
                  </span>
                  <X size={13} />
                </button>
              )}
              <button
                type="button"
                className="clear-all-link"
                onClick={() =>
                  setFilter((prev) => ({
                    ...defaultFilter(),
                    query: prev.query,
                  }))
                }
              >
                すべて解除
              </button>
            </div>
          )}
        </section>

        <div className="list-meta-row">
          <span className="result-count">
            表示: <strong>{filteredMonsters.length}</strong> /{' '}
            {project.monsters.length} 体
          </span>
          <div
            className="view-mode-toggle"
            role="group"
            aria-label="表示モード"
          >
            <button
              type="button"
              className={`view-mode-btn ${displayMode === 'detail' ? 'is-active' : ''}`}
              onClick={() => setDisplayMode('detail')}
            >
              <LayoutList size={14} />
              <span>通常</span>
            </button>
            <button
              type="button"
              className={`view-mode-btn ${displayMode === 'compact' ? 'is-active' : ''}`}
              onClick={() => setDisplayMode('compact')}
            >
              <LayoutGrid size={14} />
              <span>コンパクト</span>
            </button>
          </div>
        </div>

        {/* Monster list */}
        {project.monsters.length === 0 ? (
          <section className="empty-card">
            <h2 className="empty-title">モンスターがまだ登録されていません</h2>
            <p className="empty-desc">
              右下の「モンスター追加」ボタンから最初のモンスターを作成しましょう。
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => navigate(buildMonsterNewPath(project.id))}
            >
              <Plus size={18} />
              <span>モンスターを追加</span>
            </button>
          </section>
        ) : filteredMonsters.length === 0 ? (
          <section className="empty-card">
            <h2 className="empty-title">条件に一致するモンスターがいません</h2>
            <p className="empty-desc">検索キーワードや絞り込み条件を変更してみてください。</p>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setFilter(defaultFilter())}
            >
              条件をリセット
            </button>
          </section>
        ) : displayMode === 'compact' ? (
          <div className="monster-compact-grid">
            {filteredMonsters.map((monster) => {
              const rate = ratesMap.get(monster.id) ?? null;
              const isUsedAsMaterial = usedAsMaterialIds.has(monster.id);
              const compactSort = formatCompactSortValue(
                monster,
                sort.field,
                rate
              );

              return (
                <button
                  key={monster.id}
                  type="button"
                  className="monster-compact-card"
                  onClick={() =>
                    navigate(buildMonsterDetailPath(project.id, monster.id))
                  }
                >
                  <div className="compact-card-name">
                    {isUsedAsMaterial && (
                      <span
                        className="compact-used-mark"
                        title="他のモンスターの配合素材に使用されています"
                      >
                        ✅
                      </span>
                    )}
                    <span>{monster.name}</span>
                  </div>
                  {compactSort && (
                    <span
                      className={`badge compact-card-key ${compactSort.badgeClass}`}
                    >
                      {compactSort.text}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="card-list">
            {filteredMonsters.map((monster) => {
              const mat0 = monster.breedingMaterials[0].trim();
              const mat1 = monster.breedingMaterials[1].trim();
              const hasMaterials = !monster.isSeed && (mat0 !== '' || mat1 !== '');
              const rate = ratesMap.get(monster.id) ?? null;
              const isUsedAsMaterial = usedAsMaterialIds.has(monster.id);

              return (
                <article
                  key={monster.id}
                  className="monster-card"
                  onClick={() =>
                    navigate(buildMonsterDetailPath(project.id, monster.id))
                  }
                >
                  <div className="monster-card-header-flow">
                    <h2 className="monster-card-name">
                      {isUsedAsMaterial && (
                        <span
                          className="material-used-mark"
                          title="他のモンスターの配合素材に使用されています"
                        >
                          ✅
                        </span>
                      )}
                      <span>{monster.name}</span>
                    </h2>

                    {monster.rank !== null && (
                      <span
                        className="badge badge-rank badge-compact"
                        title="ランク"
                      >
                        👑{monster.rank}
                      </span>
                    )}
                    {rate !== null ? (
                      <span
                        className="badge badge-rate badge-compact"
                        title="レート"
                      >
                        ⚔️{rate}
                      </span>
                    ) : (
                      <span
                        className="badge badge-rate-undef badge-compact"
                        title="レート"
                      >
                        ⚔️不定
                      </span>
                    )}
                    {monster.species.map((sp) => (
                      <span key={sp} className="species-chip species-chip-compact">
                        {sp}
                      </span>
                    ))}
                  </div>

                  {hasMaterials && (
                    <div className="breeding-preview">
                      <GitMerge size={14} />
                      <span>
                        {mat0 || '未設定'} × {mat1 || '未設定'}
                      </span>
                    </div>
                  )}

                  {(monster.cost !== null || monster.hp !== null) && (
                    <div className="monster-card-battle-stats">
                      {monster.cost !== null && (
                        <span
                          className={`badge badge-compact ${
                            monster.cost === 'X' ? 'badge-cost-x' : 'badge-cost'
                          }`}
                          title="コスト"
                        >
                          💰{monster.cost}
                        </span>
                      )}
                      {monster.hp !== null && (
                        <span
                          className="badge badge-hp badge-compact"
                          title="HP"
                        >
                          🩷{monster.hp}
                        </span>
                      )}
                    </div>
                  )}

                  {(monster.traits.length > 0 || monster.skills.length > 0) && (
                    <div className="monster-card-entries">
                      {monster.traits.map((trait) => (
                        <div
                          key={trait.id}
                          className="card-entry-item card-entry-item-trait"
                        >
                          <div className="card-entry-name">{trait.name}</div>
                          {trait.description && (
                            <p className="card-entry-desc">
                              {trait.description}
                            </p>
                          )}
                        </div>
                      ))}

                      {monster.skills.map((skill) => (
                        <div key={skill.id} className="card-entry-item">
                          <div className="card-entry-head">
                            <span className="card-entry-name">
                              {skill.name}
                            </span>
                            {skill.baseDamage && (
                              <span
                                className="badge badge-damage badge-compact"
                                title="基礎ダメージ"
                              >
                                {skill.baseDamage}
                              </span>
                            )}
                          </div>
                          {skill.description && (
                            <p className="card-entry-desc">
                              {skill.description}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </main>

      <button
        type="button"
        className="fab"
        onClick={() => navigate(buildMonsterNewPath(project.id))}
      >
        <Plus size={20} />
        <span>モンスター追加</span>
      </button>

      <FilterDrawer
        open={drawerOpen}
        filter={filter}
        allSpecies={allSpecies}
        onClose={() => setDrawerOpen(false)}
        onApply={setFilter}
      />

      <ProjectModal
        open={editOpen}
        mode="edit"
        initialName={project.name}
        initialDescription={project.description}
        onClose={() => setEditOpen(false)}
        onSubmit={(name, desc) => {
          onUpdateProject(project.id, name, desc);
          onToast('プロジェクト情報を更新しました');
        }}
      />
    </div>
  );
};
