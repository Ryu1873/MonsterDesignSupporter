import type {
  AppData,
  ExportPayload,
  Monster,
  MonsterCost,
  MonsterFilter,
  MonsterSort,
  NamedEntry,
  Project,
  ProjectViewState,
  SkillEntry,
  SortField,
} from '../types';
import { defaultFilter, defaultSort } from './filterSort';

export const STORAGE_KEY = 'monster_design_supporter_v1';
export const VIEW_STATE_STORAGE_KEY = 'monster_design_supporter_view_state_v1';

const VALID_SORT_FIELDS: ReadonlySet<SortField> = new Set<SortField>([
  'updatedAt',
  'createdAt',
  'name',
  'rank',
  'cost',
  'hp',
  'rate',
  'species',
  'traitsCount',
  'skillsCount',
]);

export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `id_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function nowIso(): string {
  return new Date().toISOString();
}

function isRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function normalizeNamedEntries(raw: unknown): NamedEntry[] {
  if (!Array.isArray(raw)) return [];
  const result: NamedEntry[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const name = typeof item.name === 'string' ? item.name.trim() : '';
    const description =
      typeof item.description === 'string' ? item.description.trim() : '';
    if (name === '' && description === '') continue;
    result.push({
      id: typeof item.id === 'string' && item.id.trim() !== '' ? item.id : generateId(),
      name,
      description,
    });
  }
  return result;
}

function normalizeSkillEntries(raw: unknown): SkillEntry[] {
  if (!Array.isArray(raw)) return [];
  const result: SkillEntry[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const name = typeof item.name === 'string' ? item.name.trim() : '';
    const baseDamage =
      typeof item.baseDamage === 'string'
        ? item.baseDamage.trim()
        : typeof item.baseDamage === 'number' && Number.isFinite(item.baseDamage)
          ? String(item.baseDamage)
          : '';
    const description =
      typeof item.description === 'string' ? item.description.trim() : '';
    if (name === '' && baseDamage === '' && description === '') continue;
    result.push({
      id: typeof item.id === 'string' && item.id.trim() !== '' ? item.id : generateId(),
      name,
      baseDamage,
      description,
    });
  }
  return result;
}

function normalizeRank(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isInteger(raw) && raw >= 1 && raw <= 99) {
    return raw;
  }
  return null;
}

function normalizeCost(raw: unknown): MonsterCost {
  if (raw === 'X' || raw === 'x') return 'X';
  if (typeof raw === 'number' && Number.isSafeInteger(raw) && raw >= 0) {
    return raw;
  }
  return null;
}

function normalizeHp(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isSafeInteger(raw) && raw >= 0) {
    return raw;
  }
  return null;
}

function normalizeMonster(raw: unknown, fallbackNow: string): Monster | null {
  if (!isRecord(raw)) return null;
  const name = typeof raw.name === 'string' ? raw.name.trim() : '';
  if (name === '') return null;

  const species = Array.isArray(raw.species)
    ? Array.from(
        new Set(
          raw.species
            .filter((s): s is string => typeof s === 'string')
            .map((s) => s.trim())
            .filter((s) => s !== '')
        )
      )
    : [];

  const rawMaterials = Array.isArray(raw.breedingMaterials)
    ? raw.breedingMaterials
    : [];
  const mat0 = typeof rawMaterials[0] === 'string' ? rawMaterials[0].trim() : '';
  const mat1 = typeof rawMaterials[1] === 'string' ? rawMaterials[1].trim() : '';

  return {
    id: typeof raw.id === 'string' && raw.id.trim() !== '' ? raw.id : generateId(),
    name,
    species,
    rank: normalizeRank(raw.rank),
    cost: normalizeCost(raw.cost),
    hp: normalizeHp(raw.hp),
    isSeed: raw.isSeed === true,
    traits: normalizeNamedEntries(raw.traits),
    skills: normalizeSkillEntries(raw.skills),
    breedingMaterials: [mat0, mat1],
    createdAt:
      typeof raw.createdAt === 'string' && raw.createdAt.trim() !== ''
        ? raw.createdAt
        : fallbackNow,
    updatedAt:
      typeof raw.updatedAt === 'string' && raw.updatedAt.trim() !== ''
        ? raw.updatedAt
        : fallbackNow,
  };
}

function normalizeProject(raw: unknown, fallbackNow: string): Project | null {
  if (!isRecord(raw)) return null;
  const name = typeof raw.name === 'string' ? raw.name.trim() : '';
  if (name === '') return null;

  const rawMonsters = Array.isArray(raw.monsters) ? raw.monsters : [];
  const monsters: Monster[] = [];
  for (const m of rawMonsters) {
    const normalized = normalizeMonster(m, fallbackNow);
    if (normalized) {
      monsters.push(normalized);
    }
  }

  return {
    id: typeof raw.id === 'string' && raw.id.trim() !== '' ? raw.id : generateId(),
    name,
    description:
      typeof raw.description === 'string' ? raw.description.trim() : '',
    createdAt:
      typeof raw.createdAt === 'string' && raw.createdAt.trim() !== ''
        ? raw.createdAt
        : fallbackNow,
    updatedAt:
      typeof raw.updatedAt === 'string' && raw.updatedAt.trim() !== ''
        ? raw.updatedAt
        : fallbackNow,
    monsters,
  };
}

export function loadAppData(): AppData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { version: 1, projects: [] };
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || !Array.isArray(parsed.projects)) {
      return { version: 1, projects: [] };
    }
    const now = nowIso();
    const projects: Project[] = [];
    for (const p of parsed.projects) {
      const normalized = normalizeProject(p, now);
      if (normalized) projects.push(normalized);
    }
    return { version: 1, projects };
  } catch {
    return { version: 1, projects: [] };
  }
}

export function saveAppData(data: AppData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors cleanly in restricted environments
  }
}

export function createExportAllJson(projects: Project[]): string {
  const payload: ExportPayload = {
    version: 1,
    exportedAt: nowIso(),
    scope: 'all',
    projects,
  };
  return JSON.stringify(payload, null, 2);
}

export function createExportProjectJson(project: Project): string {
  const payload: ExportPayload = {
    version: 1,
    exportedAt: nowIso(),
    scope: 'project',
    project,
  };
  return JSON.stringify(payload, null, 2);
}

export function downloadJsonFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function parseImportJson(rawText: string): {
  projects: Project[];
  error?: string;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return {
      projects: [],
      error: 'JSONの解析に失敗しました。ファイル形式を確認してください。',
    };
  }

  if (!isRecord(parsed)) {
    return {
      projects: [],
      error: '有効なプロジェクトJSONデータではありません。',
    };
  }

  const now = nowIso();

  if (parsed.scope === 'project' && isRecord(parsed.project)) {
    const project = normalizeProject(parsed.project, now);
    if (!project) {
      return {
        projects: [],
        error: 'プロジェクトデータに必要な「name」が含まれていません。',
      };
    }
    return { projects: [project] };
  }

  if (Array.isArray(parsed.projects)) {
    const projects: Project[] = [];
    for (const item of parsed.projects) {
      const normalized = normalizeProject(item, now);
      if (normalized) projects.push(normalized);
    }
    if (projects.length === 0) {
      return {
        projects: [],
        error: '有効なプロジェクトが含まれていませんでした。',
      };
    }
    return { projects };
  }

  // Fallback: single project object directly
  if (typeof parsed.name === 'string' && Array.isArray(parsed.monsters)) {
    const project = normalizeProject(parsed, now);
    if (project) {
      return { projects: [project] };
    }
  }

  return {
    projects: [],
    error: '対応していないJSON形式です。エクスポートされたJSONを指定してください。',
  };
}

function cloneWithFreshIds(project: Project): Project {
  return {
    ...project,
    id: generateId(),
    monsters: project.monsters.map((m) => ({
      ...m,
      id: generateId(),
      traits: m.traits.map((t) => ({ ...t, id: generateId() })),
      skills: m.skills.map((s) => ({ ...s, id: generateId() })),
    })),
  };
}

export function mergeProjects(
  existing: Project[],
  incoming: Project[]
): Project[] {
  const existingIds = new Set(existing.map((p) => p.id));
  const merged = [...existing];

  for (const proj of incoming) {
    if (existingIds.has(proj.id)) {
      const cloned = cloneWithFreshIds(proj);
      existingIds.add(cloned.id);
      merged.push(cloned);
    } else {
      existingIds.add(proj.id);
      merged.push(proj);
    }
  }

  return merged;
}

export function createSampleProject(): Project {
  const t = nowIso();
  return {
    id: generateId(),
    name: 'サンプル配合プロジェクト',
    description: '配合ツリーや特性・技の参考用サンプルデータです。',
    createdAt: t,
    updatedAt: t,
    monsters: [
      {
        id: generateId(),
        name: 'スライム',
        species: ['スライム'],
        rank: 5,
        cost: 1,
        hp: 30,
        isSeed: true,
        traits: [
          {
            id: generateId(),
            name: 'ぷるぷるボディ',
            description: '物理ダメージを少し軽減する。',
          },
        ],
        skills: [
          {
            id: generateId(),
            name: 'たいあたり',
            baseDamage: '2',
            description: '敵単体に無属性の物理攻撃。',
          },
          {
            id: generateId(),
            name: 'ホイミ',
            baseDamage: '回復2',
            description: '味方単体のHPを少し回復する。',
          },
        ],
        breedingMaterials: ['', ''],
        createdAt: t,
        updatedAt: t,
      },
      {
        id: generateId(),
        name: 'ドラキー',
        species: ['悪魔', '飛行'],
        rank: 8,
        cost: 2,
        hp: 40,
        isSeed: true,
        traits: [
          {
            id: generateId(),
            name: 'みかわしアップ',
            description: '敵の物理攻撃を回避しやすくなる。',
          },
        ],
        skills: [
          {
            id: generateId(),
            name: 'ドルマ',
            baseDamage: '3',
            description: '敵単体に闇属性の呪文ダメージ。',
          },
        ],
        breedingMaterials: ['', ''],
        createdAt: t,
        updatedAt: t,
      },
      {
        id: generateId(),
        name: 'ゴーレム',
        species: ['物質'],
        rank: 25,
        cost: 4,
        hp: 180,
        isSeed: true,
        traits: [
          {
            id: generateId(),
            name: 'ハードボディ',
            description: '防御力が大幅に上昇する。',
          },
          {
            id: generateId(),
            name: 'AI1〜2回行動',
            description: '1ターンに1〜2回行動することがある。',
          },
        ],
        skills: [
          {
            id: generateId(),
            name: 'ちからため',
            baseDamage: '',
            description: '次の攻撃の威力を大きく高める。',
          },
          {
            id: generateId(),
            name: '岩石落とし',
            baseDamage: '4',
            description: '敵全体に地属性の大ダメージ。',
          },
        ],
        breedingMaterials: ['', ''],
        createdAt: t,
        updatedAt: t,
      },
      {
        id: generateId(),
        name: 'キングスライム',
        species: ['スライム'],
        rank: 35,
        cost: 5,
        hp: 220,
        isSeed: false,
        traits: [
          {
            id: generateId(),
            name: 'スモールボディキラー',
            description: '小型モンスターへのダメージが増加する。',
          },
          {
            id: generateId(),
            name: 'ベホマラーの心得',
            description: '回復呪文の回復量が上昇する。',
          },
        ],
        skills: [
          {
            id: generateId(),
            name: 'キングプレス',
            baseDamage: '5',
            description: '巨大な体で敵全体を押しつぶす。',
          },
          {
            id: generateId(),
            name: 'ベホマラー',
            baseDamage: '全体回復3',
            description: '味方全体のHPを回復する。',
          },
        ],
        breedingMaterials: ['スライム', 'スライム'],
        createdAt: t,
        updatedAt: t,
      },
      {
        id: generateId(),
        name: 'ドラゴスライム',
        species: ['スライム', 'ドラゴン'],
        rank: 28,
        cost: 3,
        hp: 140,
        isSeed: false,
        traits: [
          {
            id: generateId(),
            name: '火炎の息吹',
            description: '炎ブレスの威力が上がる。',
          },
        ],
        skills: [
          {
            id: generateId(),
            name: 'かえんのいき',
            baseDamage: '2x2',
            description: '敵全体に炎のブレス攻撃。',
          },
        ],
        breedingMaterials: ['スライム', 'ドラキー'],
        createdAt: t,
        updatedAt: t,
      },
      {
        id: generateId(),
        name: 'ゴールデンゴーレム',
        species: ['物質', '神獣'],
        rank: 72,
        cost: 'X',
        hp: 450,
        isSeed: false,
        traits: [
          {
            id: generateId(),
            name: '黄金の輝き',
            description: '状態異常耐性と全属性耐性が上昇する。',
          },
          {
            id: generateId(),
            name: 'AI2回行動',
            description: '毎ターン確実に2回行動する。',
          },
        ],
        skills: [
          {
            id: generateId(),
            name: 'ギガブレイク',
            baseDamage: '8',
            description: '敵全体に雷光の斬撃ダメージ。',
          },
          {
            id: generateId(),
            name: 'ゴールドシャワー',
            baseDamage: '3x3',
            description: '敵全体に防御力無視の特技ダメージ。',
          },
        ],
        breedingMaterials: ['ゴーレム', 'キングスライム'],
        createdAt: t,
        updatedAt: t,
      },
    ],
  };
}

function readAllViewStates(): Record<string, unknown> {
  try {
    const raw = window.localStorage.getItem(VIEW_STATE_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    return isRecord(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function writeAllViewStates(states: Record<string, unknown>): void {
  try {
    window.localStorage.setItem(VIEW_STATE_STORAGE_KEY, JSON.stringify(states));
  } catch {
    // Ignore storage errors cleanly
  }
}

function normalizeViewFilter(raw: unknown): MonsterFilter {
  const base = defaultFilter();
  if (!isRecord(raw)) return base;

  return {
    query: typeof raw.query === 'string' ? raw.query : base.query,
    species: Array.isArray(raw.species)
      ? raw.species.filter((s): s is string => typeof s === 'string')
      : base.species,
    speciesMatchMode:
      raw.speciesMatchMode === 'and' || raw.speciesMatchMode === 'or'
        ? raw.speciesMatchMode
        : base.speciesMatchMode,
    rankMin: typeof raw.rankMin === 'string' ? raw.rankMin : base.rankMin,
    rankMax: typeof raw.rankMax === 'string' ? raw.rankMax : base.rankMax,
    rankUnsetOnly:
      typeof raw.rankUnsetOnly === 'boolean'
        ? raw.rankUnsetOnly
        : base.rankUnsetOnly,
    costMode:
      raw.costMode === 'all' ||
      raw.costMode === 'range' ||
      raw.costMode === 'x' ||
      raw.costMode === 'unset'
        ? raw.costMode
        : base.costMode,
    costMin: typeof raw.costMin === 'string' ? raw.costMin : base.costMin,
    costMax: typeof raw.costMax === 'string' ? raw.costMax : base.costMax,
    hpMin: typeof raw.hpMin === 'string' ? raw.hpMin : base.hpMin,
    hpMax: typeof raw.hpMax === 'string' ? raw.hpMax : base.hpMax,
    hpUnsetOnly:
      typeof raw.hpUnsetOnly === 'boolean' ? raw.hpUnsetOnly : base.hpUnsetOnly,
    rateMin: typeof raw.rateMin === 'string' ? raw.rateMin : base.rateMin,
    rateMax: typeof raw.rateMax === 'string' ? raw.rateMax : base.rateMax,
    rateUnsetOnly:
      typeof raw.rateUnsetOnly === 'boolean'
        ? raw.rateUnsetOnly
        : base.rateUnsetOnly,
    seedFilter:
      raw.seedFilter === 'all' ||
      raw.seedFilter === 'seed' ||
      raw.seedFilter === 'non-seed'
        ? raw.seedFilter
        : base.seedFilter,
    traitQuery:
      typeof raw.traitQuery === 'string' ? raw.traitQuery : base.traitQuery,
    skillQuery:
      typeof raw.skillQuery === 'string' ? raw.skillQuery : base.skillQuery,
    materialQuery:
      typeof raw.materialQuery === 'string'
        ? raw.materialQuery
        : base.materialQuery,
    hasBreeding:
      raw.hasBreeding === 'all' ||
      raw.hasBreeding === 'yes' ||
      raw.hasBreeding === 'no'
        ? raw.hasBreeding
        : base.hasBreeding,
  };
}

function normalizeViewSort(raw: unknown): MonsterSort {
  const base = defaultSort();
  if (!isRecord(raw)) return base;
  const field =
    typeof raw.field === 'string' && VALID_SORT_FIELDS.has(raw.field as SortField)
      ? (raw.field as SortField)
      : base.field;
  const direction =
    raw.direction === 'asc' || raw.direction === 'desc'
      ? raw.direction
      : base.direction;
  return { field, direction };
}

export function loadProjectViewState(projectId: string): ProjectViewState {
  const all = readAllViewStates();
  const entry = all[projectId];
  if (!isRecord(entry)) {
    return {
      filter: defaultFilter(),
      sort: defaultSort(),
      displayMode: 'detail',
    };
  }
  return {
    filter: normalizeViewFilter(entry.filter),
    sort: normalizeViewSort(entry.sort),
    displayMode: entry.displayMode === 'compact' ? 'compact' : 'detail',
  };
}

export function saveProjectViewState(
  projectId: string,
  state: ProjectViewState
): void {
  const all = readAllViewStates();
  all[projectId] = state;
  writeAllViewStates(all);
}

export function deleteProjectViewState(projectId: string): void {
  const all = readAllViewStates();
  if (projectId in all) {
    delete all[projectId];
    writeAllViewStates(all);
  }
}
