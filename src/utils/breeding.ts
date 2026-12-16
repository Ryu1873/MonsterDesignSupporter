import type { Monster } from '../types';

export interface DerivedMonsterEntry {
  monster: Monster;
  partnerName: string;
}

export function findMonsterByName(
  monsters: Monster[],
  name: string
): Monster | undefined {
  const target = name.trim();
  if (target === '') return undefined;
  return monsters.find((m) => m.name.trim() === target);
}

export function getDerivedMonsters(
  monsters: Monster[],
  targetMonsterName: string
): DerivedMonsterEntry[] {
  const target = targetMonsterName.trim();
  if (target === '') return [];

  const result: DerivedMonsterEntry[] = [];
  const seenIds = new Set<string>();

  for (const monster of monsters) {
    const mat0 = (monster.breedingMaterials[0] ?? '').trim();
    const mat1 = (monster.breedingMaterials[1] ?? '').trim();

    const matches0 = mat0 === target;
    const matches1 = mat1 === target;
    if (!matches0 && !matches1) {
      continue;
    }
    if (seenIds.has(monster.id)) {
      continue;
    }
    seenIds.add(monster.id);

    const partnerName = matches0 ? mat1 : mat0;
    result.push({ monster, partnerName });
  }

  return result.sort((a, b) => a.monster.name.localeCompare(b.monster.name, 'ja'));
}

export function propagateMonsterRename(
  monsters: Monster[],
  oldName: string,
  newName: string
): Monster[] {
  const oldTrimmed = oldName.trim();
  const newTrimmed = newName.trim();
  if (oldTrimmed === '' || oldTrimmed === newTrimmed) {
    return monsters;
  }

  let changed = false;
  const updated = monsters.map((monster) => {
    const m0 = monster.breedingMaterials[0];
    const m1 = monster.breedingMaterials[1];
    const next0 = m0.trim() === oldTrimmed ? newTrimmed : m0;
    const next1 = m1.trim() === oldTrimmed ? newTrimmed : m1;
    if (next0 === m0 && next1 === m1) {
      return monster;
    }
    changed = true;
    return {
      ...monster,
      breedingMaterials: [next0, next1] as [string, string],
    };
  });

  return changed ? updated : monsters;
}

/**
 * Computes breeding rates for every monster using iterative fixed-point propagation.
 * - Seed monsters (`isSeed: true`) have rate 1.
 * - Non-seed monsters have rate = parent1Rate + parent2Rate when both breeding
 *   materials are registered monsters with defined numeric rates.
 * - Otherwise (missing parent, unregistered parent, undefined parent rate, or cycle)
 *   the rate is `null` (不定).
 */
export function calculateMonsterRates(
  monsters: Monster[]
): Map<string, number | null> {
  const rates = new Map<string, number | null>();
  const nameToMonster = new Map<string, Monster>();

  for (const m of monsters) {
    rates.set(m.id, m.isSeed ? 1 : null);
    const trimmed = m.name.trim();
    if (trimmed !== '' && !nameToMonster.has(trimmed)) {
      nameToMonster.set(trimmed, m);
    }
  }

  let changed = true;
  while (changed) {
    changed = false;
    for (const m of monsters) {
      if (m.isSeed || rates.get(m.id) !== null) {
        continue;
      }
      const mat0 = (m.breedingMaterials[0] ?? '').trim();
      const mat1 = (m.breedingMaterials[1] ?? '').trim();
      if (mat0 === '' || mat1 === '') {
        continue;
      }
      const p0 = nameToMonster.get(mat0);
      const p1 = nameToMonster.get(mat1);
      if (!p0 || !p1) {
        continue;
      }
      const r0 = rates.get(p0.id) ?? null;
      const r1 = rates.get(p1.id) ?? null;
      if (r0 !== null && r1 !== null) {
        rates.set(m.id, r0 + r1);
        changed = true;
      }
    }
  }

  return rates;
}

export function previewDraftMonsterRate(
  monsters: Monster[],
  draft: {
    id?: string;
    isSeed: boolean;
    breedingMaterials: [string, string];
  }
): { rate: number | null; parentRates: [number | null, number | null] } {
  if (draft.isSeed) {
    return { rate: 1, parentRates: [null, null] };
  }

  const ratesMap = calculateMonsterRates(monsters);
  const mat0 = draft.breedingMaterials[0].trim();
  const mat1 = draft.breedingMaterials[1].trim();

  const resolveParentRate = (parentName: string): number | null => {
    if (parentName === '') return null;
    const parent = findMonsterByName(monsters, parentName);
    if (!parent) return null;
    if (draft.id && parent.id === draft.id) return null;
    return ratesMap.get(parent.id) ?? null;
  };

  const r0 = resolveParentRate(mat0);
  const r1 = resolveParentRate(mat1);
  return {
    rate: r0 !== null && r1 !== null ? r0 + r1 : null,
    parentRates: [r0, r1],
  };
}

/**
 * Returns the set of monster IDs that are referenced as a breeding material
 * by at least one other monster in the project.
 */
export function getUsedAsMaterialIds(monsters: Monster[]): Set<string> {
  const materialUsers = new Map<string, Set<string>>();

  for (const m of monsters) {
    if (m.isSeed) continue;
    for (const rawMat of m.breedingMaterials) {
      const trimmed = rawMat.trim();
      if (trimmed === '') continue;
      let users = materialUsers.get(trimmed);
      if (!users) {
        users = new Set<string>();
        materialUsers.set(trimmed, users);
      }
      users.add(m.id);
    }
  }

  const usedIds = new Set<string>();
  for (const m of monsters) {
    const users = materialUsers.get(m.name.trim());
    if (!users) continue;
    if (users.size > 1 || (users.size === 1 && !users.has(m.id))) {
      usedIds.add(m.id);
    }
  }
  return usedIds;
}
