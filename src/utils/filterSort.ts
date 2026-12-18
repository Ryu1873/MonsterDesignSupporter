import type { Monster, MonsterFilter, MonsterSort, SortField } from '../types';
import { calculateMonsterRates } from './breeding';
import { hiraganaToKatakana, normalizeText } from './suggest';
import { toHalfWidthDigits } from './validation';

export function defaultFilter(): MonsterFilter {
  return {
    query: '',
    species: [],
    speciesMatchMode: 'or',
    rankMin: '',
    rankMax: '',
    rankUnsetOnly: false,
    costMode: 'all',
    costMin: '',
    costMax: '',
    hpMin: '',
    hpMax: '',
    hpUnsetOnly: false,
    rateMin: '',
    rateMax: '',
    rateUnsetOnly: false,
    seedFilter: 'all',
    traitQuery: '',
    skillQuery: '',
    materialQuery: '',
    hasBreeding: 'all',
  };
}

export function defaultSort(): MonsterSort {
  return {
    field: 'updatedAt',
    direction: 'desc',
  };
}

export function countActiveFilters(filter: MonsterFilter): number {
  let count = 0;
  if (filter.species.length > 0) count += 1;
  if (filter.seedFilter !== 'all') count += 1;
  if (filter.rankUnsetOnly || filter.rankMin.trim() !== '' || filter.rankMax.trim() !== '') {
    count += 1;
  }
  if (filter.costMode !== 'all') count += 1;
  if (filter.hpUnsetOnly || filter.hpMin.trim() !== '' || filter.hpMax.trim() !== '') {
    count += 1;
  }
  if (filter.rateUnsetOnly || filter.rateMin.trim() !== '' || filter.rateMax.trim() !== '') {
    count += 1;
  }
  if (filter.traitQuery.trim() !== '') count += 1;
  if (filter.skillQuery.trim() !== '') count += 1;
  if (filter.materialQuery.trim() !== '') count += 1;
  if (filter.hasBreeding !== 'all') count += 1;
  return count;
}

function includesNormalized(target: string, query: string): boolean {
  const normQ = normalizeText(query);
  if (normQ === '') return true;
  const normT = normalizeText(target);
  if (normT.includes(normQ)) return true;
  return hiraganaToKatakana(normT).includes(hiraganaToKatakana(normQ));
}

function parseOptionalInt(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  const normalized = toHalfWidthDigits(trimmed);
  if (!/^\d+$/.test(normalized)) return null;
  return Number(normalized);
}

export function filterMonsters(
  monsters: Monster[],
  filter: MonsterFilter,
  ratesMap?: Map<string, number | null>
): Monster[] {
  const rates = ratesMap ?? calculateMonsterRates(monsters);
  const rankMin = parseOptionalInt(filter.rankMin);
  const rankMax = parseOptionalInt(filter.rankMax);
  const costMin = parseOptionalInt(filter.costMin);
  const costMax = parseOptionalInt(filter.costMax);
  const hpMin = parseOptionalInt(filter.hpMin);
  const hpMax = parseOptionalInt(filter.hpMax);
  const rateMin = parseOptionalInt(filter.rateMin);
  const rateMax = parseOptionalInt(filter.rateMax);

  return monsters.filter((monster) => {
    if (filter.query.trim() !== '') {
      const q = filter.query;
      const haystack = [
        monster.name,
        ...monster.species,
        ...monster.traits.flatMap((t) => [t.name, t.description]),
        ...monster.skills.flatMap((s) => [s.name, s.baseDamage, s.description]),
        ...monster.breedingMaterials,
      ].join('\n');
      if (!includesNormalized(haystack, q)) {
        return false;
      }
    }

    if (filter.species.length > 0) {
      const monsterSpecies = new Set(monster.species.map((s) => normalizeText(s)));
      const selected = filter.species.map((s) => normalizeText(s));
      const matched =
        filter.speciesMatchMode === 'and'
          ? selected.every((sp) => monsterSpecies.has(sp))
          : selected.some((sp) => monsterSpecies.has(sp));
      if (!matched) return false;
    }

    if (filter.seedFilter === 'seed' && !monster.isSeed) {
      return false;
    }
    if (filter.seedFilter === 'non-seed' && monster.isSeed) {
      return false;
    }

    if (filter.rankUnsetOnly) {
      if (monster.rank !== null) return false;
    } else if (rankMin !== null || rankMax !== null) {
      if (monster.rank === null) return false;
      if (rankMin !== null && monster.rank < rankMin) return false;
      if (rankMax !== null && monster.rank > rankMax) return false;
    }

    if (filter.costMode === 'x') {
      if (monster.cost !== 'X') return false;
    } else if (filter.costMode === 'unset') {
      if (monster.cost !== null) return false;
    } else if (filter.costMode === 'range') {
      if (typeof monster.cost !== 'number') return false;
      if (costMin !== null && monster.cost < costMin) return false;
      if (costMax !== null && monster.cost > costMax) return false;
    }

    if (filter.hpUnsetOnly) {
      if (monster.hp !== null) return false;
    } else if (hpMin !== null || hpMax !== null) {
      if (monster.hp === null) return false;
      if (hpMin !== null && monster.hp < hpMin) return false;
      if (hpMax !== null && monster.hp > hpMax) return false;
    }

    const rate = rates.get(monster.id) ?? null;
    if (filter.rateUnsetOnly) {
      if (rate !== null) return false;
    } else if (rateMin !== null || rateMax !== null) {
      if (rate === null) return false;
      if (rateMin !== null && rate < rateMin) return false;
      if (rateMax !== null && rate > rateMax) return false;
    }

    if (filter.traitQuery.trim() !== '') {
      const hasTrait = monster.traits.some(
        (t) =>
          includesNormalized(t.name, filter.traitQuery) ||
          includesNormalized(t.description, filter.traitQuery)
      );
      if (!hasTrait) return false;
    }

    if (filter.skillQuery.trim() !== '') {
      const hasSkill = monster.skills.some(
        (s) =>
          includesNormalized(s.name, filter.skillQuery) ||
          includesNormalized(s.baseDamage, filter.skillQuery) ||
          includesNormalized(s.description, filter.skillQuery)
      );
      if (!hasSkill) return false;
    }

    if (filter.materialQuery.trim() !== '') {
      const hasMat = monster.breedingMaterials.some(
        (m) => m.trim() !== '' && includesNormalized(m, filter.materialQuery)
      );
      if (!hasMat) return false;
    }

    if (filter.hasBreeding !== 'all') {
      const hasAnyMaterial = monster.breedingMaterials.some((m) => m.trim() !== '');
      if (filter.hasBreeding === 'yes' && !hasAnyMaterial) return false;
      if (filter.hasBreeding === 'no' && hasAnyMaterial) return false;
    }

    return true;
  });
}

function compareNullableNumbers(
  a: number | null,
  b: number | null,
  direction: 'asc' | 'desc'
): number {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return direction === 'asc' ? a - b : b - a;
}

export function sortMonsters(
  monsters: Monster[],
  sort: MonsterSort,
  ratesMap?: Map<string, number | null>
): Monster[] {
  const rates = ratesMap ?? calculateMonsterRates(monsters);
  const copy = [...monsters];
  const dir = sort.direction === 'asc' ? 1 : -1;

  copy.sort((a, b) => {
    let cmp = 0;

    switch (sort.field) {
      case 'name':
        cmp = a.name.localeCompare(b.name, 'ja') * dir;
        break;
      case 'rank':
        cmp = compareNullableNumbers(a.rank, b.rank, sort.direction);
        break;
      case 'cost': {
        const numA = a.cost === null ? null : a.cost === 'X' ? Infinity : a.cost;
        const numB = b.cost === null ? null : b.cost === 'X' ? Infinity : b.cost;
        cmp = compareNullableNumbers(numA, numB, sort.direction);
        break;
      }
      case 'hp':
        cmp = compareNullableNumbers(a.hp, b.hp, sort.direction);
        break;
      case 'rate': {
        const rateA = rates.get(a.id) ?? null;
        const rateB = rates.get(b.id) ?? null;
        cmp = compareNullableNumbers(rateA, rateB, sort.direction);
        break;
      }
      case 'species': {
        const spA = a.species[0] ?? '';
        const spB = b.species[0] ?? '';
        if (spA === '' && spB === '') cmp = 0;
        else if (spA === '') cmp = 1;
        else if (spB === '') cmp = -1;
        else cmp = spA.localeCompare(spB, 'ja') * dir;
        break;
      }
      case 'traitsCount':
        cmp = (a.traits.length - b.traits.length) * dir;
        break;
      case 'skillsCount':
        cmp = (a.skills.length - b.skills.length) * dir;
        break;
      case 'createdAt':
        cmp = a.createdAt.localeCompare(b.createdAt) * dir;
        break;
      case 'updatedAt':
      default:
        cmp = a.updatedAt.localeCompare(b.updatedAt) * dir;
        break;
    }

    if (cmp !== 0) return cmp;
    return a.name.localeCompare(b.name, 'ja');
  });

  return copy;
}

export interface CompactSortDisplay {
  text: string;
  badgeClass: string;
}

function formatShortMonthDay(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '-';
  return `${date.getMonth() + 1}/${date.getDate()}`;
}

export function formatCompactSortValue(
  monster: Monster,
  sortField: SortField,
  rate: number | null
): CompactSortDisplay | null {
  switch (sortField) {
    case 'name':
      return null;
    case 'rank':
      return monster.rank !== null
        ? { text: `👑${monster.rank}`, badgeClass: 'badge-rank' }
        : { text: '👑-', badgeClass: 'badge-muted' };
    case 'rate':
      return rate !== null
        ? { text: `⚔️${rate}`, badgeClass: 'badge-rate' }
        : { text: '⚔️不定', badgeClass: 'badge-rate-undef' };
    case 'cost':
      return monster.cost !== null
        ? {
            text: `💰${monster.cost}`,
            badgeClass: monster.cost === 'X' ? 'badge-cost-x' : 'badge-cost',
          }
        : { text: '💰-', badgeClass: 'badge-muted' };
    case 'hp':
      return monster.hp !== null
        ? { text: `🩷${monster.hp}`, badgeClass: 'badge-hp' }
        : { text: '🩷-', badgeClass: 'badge-muted' };
    case 'species':
      return monster.species.length > 0
        ? {
            text: `${monster.species[0]}${monster.species.length > 1 ? '+' : ''}`,
            badgeClass: 'compact-species-pill',
          }
        : { text: '未設定', badgeClass: 'badge-muted' };
    case 'traitsCount':
      return { text: `特性 ${monster.traits.length}`, badgeClass: 'badge-muted' };
    case 'skillsCount':
      return { text: `技 ${monster.skills.length}`, badgeClass: 'badge-muted' };
    case 'createdAt':
      return {
        text: formatShortMonthDay(monster.createdAt),
        badgeClass: 'badge-muted',
      };
    case 'updatedAt':
    default:
      return {
        text: formatShortMonthDay(monster.updatedAt),
        badgeClass: 'badge-muted',
      };
  }
}
