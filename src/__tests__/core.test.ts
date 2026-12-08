import { describe, expect, it } from 'vitest';
import type { Monster, Project } from '../types';
import {
  parseCostInput,
  parseRankInput,
  validateMonsterDraft,
} from '../utils/validation';
import {
  getMonsterSuggestions,
  getSpeciesSuggestions,
} from '../utils/suggest';
import {
  findMonsterByName,
  getDerivedMonsters,
  propagateMonsterRename,
} from '../utils/breeding';
import {
  countActiveFilters,
  defaultFilter,
  filterMonsters,
  sortMonsters,
} from '../utils/filterSort';
import {
  createExportAllJson,
  createExportProjectJson,
  createSampleProject,
  mergeProjects,
  parseImportJson,
} from '../utils/storage';

function makeMonster(overrides: Partial<Monster>): Monster {
  return {
    id: overrides.id ?? 'm1',
    name: overrides.name ?? 'スライム',
    species: overrides.species ?? [],
    rank: overrides.rank ?? null,
    cost: overrides.cost ?? null,
    traits: overrides.traits ?? [],
    skills: overrides.skills ?? [],
    breedingMaterials: overrides.breedingMaterials ?? ['', ''],
    createdAt: overrides.createdAt ?? '2026-01-01T00:00:00.000Z',
    updatedAt: overrides.updatedAt ?? '2026-01-01T00:00:00.000Z',
  };
}

describe('validation', () => {
  it('parses rank correctly (blank, 1..99, full-width, invalid)', () => {
    expect(parseRankInput('')).toEqual({ value: null });
    expect(parseRankInput('  ')).toEqual({ value: null });
    expect(parseRankInput('1')).toEqual({ value: 1 });
    expect(parseRankInput('99')).toEqual({ value: 99 });
    expect(parseRankInput('１２')).toEqual({ value: 12 });
    expect(parseRankInput('0').error).toBeTruthy();
    expect(parseRankInput('100').error).toBeTruthy();
    expect(parseRankInput('1.5').error).toBeTruthy();
    expect(parseRankInput('-5').error).toBeTruthy();
    expect(parseRankInput('abc').error).toBeTruthy();
  });

  it('parses cost correctly (blank, 0+, X/x, full-width, invalid)', () => {
    expect(parseCostInput('', false)).toEqual({ value: null });
    expect(parseCostInput('0', false)).toEqual({ value: 0 });
    expect(parseCostInput('15', false)).toEqual({ value: 15 });
    expect(parseCostInput('２０', false)).toEqual({ value: 20 });
    expect(parseCostInput('x', false)).toEqual({ value: 'X' });
    expect(parseCostInput('X', false)).toEqual({ value: 'X' });
    expect(parseCostInput('Ｘ', false)).toEqual({ value: 'X' });
    expect(parseCostInput('10', true)).toEqual({ value: 'X' });
    expect(parseCostInput('-1', false).error).toBeTruthy();
    expect(parseCostInput('abc', false).error).toBeTruthy();
  });

  it('validates required monster name and trait/skill name rules', () => {
    const invalid = validateMonsterDraft({
      name: '   ',
      rankInput: '10',
      costInput: '2',
      costIsX: false,
      traits: [{ id: 't1', name: '', description: '説明だけ' }],
      skills: [{ id: 's1', name: '', description: '説明だけ' }],
    });
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.name).toBeTruthy();
    expect(invalid.errors.traits).toBeTruthy();
    expect(invalid.errors.skills).toBeTruthy();

    const valid = validateMonsterDraft({
      name: 'スライム',
      rankInput: '',
      costInput: '',
      costIsX: false,
      traits: [{ id: 't1', name: '', description: '' }],
      skills: [],
    });
    expect(valid.valid).toBe(true);
    expect(valid.rankValue).toBeNull();
    expect(valid.costValue).toBeNull();
  });
});

describe('prefix suggestions', () => {
  const monsters: Monster[] = [
    makeMonster({ id: '1', name: 'スライム', species: ['スライム', '水棲'] }),
    makeMonster({ id: '2', name: 'スライムナイト', species: ['スライム', '騎士'] }),
    makeMonster({ id: '3', name: 'ドラキー', species: ['悪魔', '飛行'] }),
    makeMonster({ id: '4', name: 'ドラゴン', species: ['ドラゴン'] }),
  ];

  it('returns empty array when query is empty', () => {
    expect(getSpeciesSuggestions('', monsters, [])).toEqual([]);
    expect(getMonsterSuggestions('  ', monsters)).toEqual([]);
  });

  it('suggests deduplicated species matching prefix and excludes already selected', () => {
    expect(getSpeciesSuggestions('スラ', monsters, [])).toEqual(['スライム']);
    expect(getSpeciesSuggestions('すら', monsters, [])).toEqual(['スライム']);
    expect(getSpeciesSuggestions('スラ', monsters, ['スライム'])).toEqual([]);
    expect(getSpeciesSuggestions('ド', monsters, [])).toEqual(['ドラゴン']);
  });

  it('suggests monsters matching prefix and excludes self', () => {
    const res = getMonsterSuggestions('スラ', monsters, '1');
    expect(res.map((m) => m.name)).toEqual(['スライムナイト']);

    const kanaRes = getMonsterSuggestions('すら', monsters);
    expect(kanaRes.map((m) => m.name)).toEqual(['スライム', 'スライムナイト']);
  });
});

describe('breeding utilities', () => {
  const monsters: Monster[] = [
    makeMonster({ id: 'm1', name: 'スライム' }),
    makeMonster({ id: 'm2', name: 'ドラキー' }),
    makeMonster({
      id: 'm3',
      name: 'キングスライム',
      breedingMaterials: ['スライム', 'スライム'],
    }),
    makeMonster({
      id: 'm4',
      name: 'ドラゴスライム',
      breedingMaterials: ['スライム', 'ドラキー'],
    }),
  ];

  it('finds derived monsters once even when both slots use the same monster', () => {
    const derived = getDerivedMonsters(monsters, 'スライム');
    expect(derived.map((d) => d.monster.name)).toEqual([
      'キングスライム',
      'ドラゴスライム',
    ]);
    expect(derived[0].partnerName).toBe('スライム');
    expect(derived[1].partnerName).toBe('ドラキー');
  });

  it('finds monster by trimmed exact name', () => {
    expect(findMonsterByName(monsters, ' ドラキー ')?.id).toBe('m2');
    expect(findMonsterByName(monsters, '未登録')).toBeUndefined();
  });

  it('propagates monster rename across breeding materials', () => {
    const updated = propagateMonsterRename(monsters, 'スライム', 'ベリースライム');
    expect(updated[2].breedingMaterials).toEqual([
      'ベリースライム',
      'ベリースライム',
    ]);
    expect(updated[3].breedingMaterials).toEqual(['ベリースライム', 'ドラキー']);
  });
});

describe('filter & sort', () => {
  const monsters: Monster[] = [
    makeMonster({
      id: 'a',
      name: 'スライム',
      species: ['スライム'],
      rank: 5,
      cost: 1,
      traits: [{ id: 't1', name: 'ぷるぷる', description: 'ダメージ軽減' }],
      skills: [{ id: 's1', name: 'ホイミ', description: '回復' }],
      breedingMaterials: ['', ''],
    }),
    makeMonster({
      id: 'b',
      name: 'ドラゴスライム',
      species: ['スライム', 'ドラゴン'],
      rank: 28,
      cost: 3,
      traits: [{ id: 't2', name: '炎の息吹', description: 'ブレス強化' }],
      skills: [{ id: 's2', name: 'かえんのいき', description: '全体炎攻撃' }],
      breedingMaterials: ['スライム', 'ドラキー'],
    }),
    makeMonster({
      id: 'c',
      name: 'ゴールデンゴーレム',
      species: ['物質', '神獣'],
      rank: 72,
      cost: 'X',
      traits: [],
      skills: [],
      breedingMaterials: ['ゴーレム', 'キングスライム'],
    }),
    makeMonster({
      id: 'd',
      name: '謎のモンスター',
      species: [],
      rank: null,
      cost: null,
      traits: [],
      skills: [],
      breedingMaterials: ['', ''],
    }),
  ];

  it('filters by species OR/AND, rank, cost, trait, skill, material, and breeding', () => {
    const f1 = { ...defaultFilter(), species: ['スライム', 'ドラゴン'], speciesMatchMode: 'and' as const };
    expect(filterMonsters(monsters, f1).map((m) => m.name)).toEqual(['ドラゴスライム']);

    const f2 = { ...defaultFilter(), costMode: 'x' as const };
    expect(filterMonsters(monsters, f2).map((m) => m.name)).toEqual(['ゴールデンゴーレム']);

    const f3 = { ...defaultFilter(), rankUnsetOnly: true };
    expect(filterMonsters(monsters, f3).map((m) => m.name)).toEqual(['謎のモンスター']);

    const f4 = { ...defaultFilter(), traitQuery: '軽減' };
    expect(filterMonsters(monsters, f4).map((m) => m.name)).toEqual(['スライム']);

    const f5 = { ...defaultFilter(), skillQuery: 'かえん' };
    expect(filterMonsters(monsters, f5).map((m) => m.name)).toEqual(['ドラゴスライム']);

    const f6 = { ...defaultFilter(), hasBreeding: 'yes' as const, materialQuery: 'ゴーレム' };
    expect(filterMonsters(monsters, f6).map((m) => m.name)).toEqual(['ゴールデンゴーレム']);

    expect(countActiveFilters(f6)).toBe(2);
  });

  it('sorts rank and cost placing X above numbers and unset values last', () => {
    const byCostAsc = sortMonsters(monsters, { field: 'cost', direction: 'asc' });
    expect(byCostAsc.map((m) => m.name)).toEqual([
      'スライム',
      'ドラゴスライム',
      'ゴールデンゴーレム',
      '謎のモンスター',
    ]);

    const byCostDesc = sortMonsters(monsters, { field: 'cost', direction: 'desc' });
    expect(byCostDesc.map((m) => m.name)).toEqual([
      'ゴールデンゴーレム',
      'ドラゴスライム',
      'スライム',
      '謎のモンスター',
    ]);

    const byRankAsc = sortMonsters(monsters, { field: 'rank', direction: 'asc' });
    expect(byRankAsc[3].name).toBe('謎のモンスター');
  });
});

describe('storage JSON export & import', () => {
  it('round-trips all projects and single project JSON', () => {
    const sample = createSampleProject();
    const allJson = createExportAllJson([sample]);
    const parsedAll = parseImportJson(allJson);
    expect(parsedAll.error).toBeUndefined();
    expect(parsedAll.projects).toHaveLength(1);
    expect(parsedAll.projects[0].monsters).toHaveLength(sample.monsters.length);

    const singleJson = createExportProjectJson(sample);
    const parsedSingle = parseImportJson(singleJson);
    expect(parsedSingle.error).toBeUndefined();
    expect(parsedSingle.projects[0].name).toBe(sample.name);
  });

  it('rejects invalid JSON cleanly', () => {
    expect(parseImportJson('{bad json').error).toBeTruthy();
    expect(parseImportJson('{"foo": 123}').error).toBeTruthy();
  });

  it('assigns fresh IDs on merge when IDs collide', () => {
    const p1: Project = createSampleProject();
    const p2: Project = { ...p1, name: 'コピー' };
    const merged = mergeProjects([p1], [p2]);
    expect(merged).toHaveLength(2);
    expect(merged[0].id).not.toBe(merged[1].id);
  });
});
