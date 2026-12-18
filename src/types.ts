export interface NamedEntry {
  id: string;
  name: string;
  description: string;
}

export interface SkillEntry extends NamedEntry {
  baseDamage: string;
}

export type MonsterCost = number | 'X' | null;

export interface Monster {
  id: string;
  name: string;
  species: string[];
  rank: number | null;
  cost: MonsterCost;
  hp: number | null;
  isSeed: boolean;
  traits: NamedEntry[];
  skills: SkillEntry[];
  breedingMaterials: [string, string];
  createdAt: string;
  updatedAt: string;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  createdAt: string;
  updatedAt: string;
  monsters: Monster[];
}

export interface AppData {
  version: 1;
  projects: Project[];
}

export type SortField =
  | 'updatedAt'
  | 'createdAt'
  | 'name'
  | 'rank'
  | 'cost'
  | 'hp'
  | 'rate'
  | 'species'
  | 'traitsCount'
  | 'skillsCount';

export type SortDirection = 'asc' | 'desc';

export interface MonsterSort {
  field: SortField;
  direction: SortDirection;
}

export interface MonsterFilter {
  query: string;
  species: string[];
  speciesMatchMode: 'or' | 'and';
  rankMin: string;
  rankMax: string;
  rankUnsetOnly: boolean;
  costMode: 'all' | 'range' | 'x' | 'unset';
  costMin: string;
  costMax: string;
  hpMin: string;
  hpMax: string;
  hpUnsetOnly: boolean;
  rateMin: string;
  rateMax: string;
  rateUnsetOnly: boolean;
  seedFilter: 'all' | 'seed' | 'non-seed';
  traitQuery: string;
  skillQuery: string;
  materialQuery: string;
  hasBreeding: 'all' | 'yes' | 'no';
}

export type DisplayMode = 'detail' | 'compact';

export interface ProjectViewState {
  filter: MonsterFilter;
  sort: MonsterSort;
  displayMode: DisplayMode;
}

export type ExportPayload =
  | {
      version: 1;
      exportedAt: string;
      scope: 'all';
      projects: Project[];
    }
  | {
      version: 1;
      exportedAt: string;
      scope: 'project';
      project: Project;
    };
