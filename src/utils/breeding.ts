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
