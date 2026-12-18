import { beforeEach, describe, expect, it } from 'vitest';
import type { Monster, Project } from '../types';
import {
  parseCostInput,
  parseHpInput,
  parseRankInput,
  sanitizeSkillEntries,
  validateMonsterDraft,
} from '../utils/validation';
import {
  getMonsterSuggestions,
  getSpeciesSuggestions,
} from '../utils/suggest';
import {
  calculateMonsterRates,
  findMonsterByName,
  getDerivedMonsters,
  getUsedAsMaterialIds,
  previewDraftMonsterRate,
  propagateMonsterRename,
} from '../utils/breeding';
import {
  countActiveFilters,
  defaultFilter,
  filterMonsters,
  formatCompactSortValue,
  sortMonsters,
} from '../utils/filterSort';
import { moveArrayItem } from '../utils/list';
import {
  createExportAllJson,
  createExportProjectJson,
  createSampleProject,
  deleteProjectViewState,
  loadProjectViewState,
  mergeProjects,
  parseImportJson,
  saveProjectViewState,
} from '../utils/storage';

function makeMonster(overrides: Partial<Monster>): Monster {
  return {
    id: overrides.id ?? 'm1',
    name: overrides.name ?? 'スライム',
    species: overrides.species ?? [],
    rank: overrides.rank ?? null,
    cost: overrides.cost ?? null,
    hp: overrides.hp ?? null,
    isSeed: overrides.isSeed ?? false,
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

  it('parses HP correctly (blank, 0+, full-width, invalid)', () => {
    expect(parseHpInput('')).toEqual({ value: null });
    expect(parseHpInput('0')).toEqual({ value: 0 });
    expect(parseHpInput('250')).toEqual({ value: 250 });
    expect(parseHpInput('１５０')).toEqual({ value: 150 });
    expect(parseHpInput('-10').error).toBeTruthy();
    expect(parseHpInput('12.5').error).toBeTruthy();
    expect(parseHpInput('abc').error).toBeTruthy();
  });

  it('validates required monster name and trait/skill name rules', () => {
    const invalid = validateMonsterDraft({
      name: '   ',
      rankInput: '10',
      costInput: '2',
      costIsX: false,
      hpInput: '100',
      traits: [{ id: 't1', name: '', description: '説明だけ' }],
      skills: [{ id: 's1', name: '', baseDamage: '', description: '説明だけ' }],
    });
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.name).toBeTruthy();
    expect(invalid.errors.traits).toBeTruthy();
    expect(invalid.errors.skills).toBeTruthy();

    const invalidDamageOnly = validateMonsterDraft({
      name: 'スライム',
      rankInput: '',
      costInput: '',
      costIsX: false,
      hpInput: '',
      traits: [],
      skills: [{ id: 's1', name: '', baseDamage: '1x2', description: '' }],
    });
    expect(invalidDamageOnly.valid).toBe(false);
    expect(invalidDamageOnly.errors.skills).toBeTruthy();

    const valid = validateMonsterDraft({
      name: 'スライム',
      rankInput: '',
      costInput: '',
      costIsX: false,
      hpInput: '50',
      traits: [{ id: 't1', name: '', description: '' }],
      skills: [],
    });
    expect(valid.valid).toBe(true);
    expect(valid.rankValue).toBeNull();
    expect(valid.costValue).toBeNull();
    expect(valid.hpValue).toBe(50);

    expect(
      sanitizeSkillEntries([
        { id: 's1', name: ' 連続斬り ', baseDamage: ' 1x2 ', description: ' 2回攻撃 ' },
        { id: 's2', name: '  ', baseDamage: '', description: '' },
      ])
    ).toEqual([
      { id: 's1', name: '連続斬り', baseDamage: '1x2', description: '2回攻撃' },
    ]);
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

  it('calculates monster rates for seeds, multi-tier children, undefined cases, and cycles', () => {
    const tree: Monster[] = [
      makeMonster({ id: 's1', name: 'スライム', isSeed: true }),
      makeMonster({ id: 's2', name: 'ドラキー', isSeed: true }),
      makeMonster({ id: 's3', name: 'ゴーレム', isSeed: true }),
      makeMonster({
        id: 'c1',
        name: 'キングスライム',
        isSeed: false,
        breedingMaterials: ['スライム', 'スライム'],
      }),
      makeMonster({
        id: 'c2',
        name: 'ゴールデンゴーレム',
        isSeed: false,
        breedingMaterials: ['ゴーレム', 'キングスライム'],
      }),
      makeMonster({
        id: 'u1',
        name: '未定モンスター',
        isSeed: false,
        breedingMaterials: ['', ''],
      }),
      makeMonster({
        id: 'u2',
        name: '片親のみ',
        isSeed: false,
        breedingMaterials: ['スライム', ''],
      }),
      makeMonster({
        id: 'u3',
        name: '未登録親',
        isSeed: false,
        breedingMaterials: ['スライム', '幻の獣'],
      }),
      makeMonster({
        id: 'u4',
        name: '不定親の子',
        isSeed: false,
        breedingMaterials: ['スライム', '未定モンスター'],
      }),
      makeMonster({
        id: 'cycA',
        name: 'ループA',
        isSeed: false,
        breedingMaterials: ['ループB', 'スライム'],
      }),
      makeMonster({
        id: 'cycB',
        name: 'ループB',
        isSeed: false,
        breedingMaterials: ['ループA', 'ドラキー'],
      }),
    ];

    const rates = calculateMonsterRates(tree);
    expect(rates.get('s1')).toBe(1);
    expect(rates.get('s2')).toBe(1);
    expect(rates.get('s3')).toBe(1);
    expect(rates.get('c1')).toBe(2);
    expect(rates.get('c2')).toBe(3);
    expect(rates.get('u1')).toBeNull();
    expect(rates.get('u2')).toBeNull();
    expect(rates.get('u3')).toBeNull();
    expect(rates.get('u4')).toBeNull();
    expect(rates.get('cycA')).toBeNull();
    expect(rates.get('cycB')).toBeNull();

    expect(
      previewDraftMonsterRate(tree, {
        isSeed: false,
        breedingMaterials: ['キングスライム', 'ドラキー'],
      })
    ).toEqual({ rate: 3, parentRates: [2, 1] });
    expect(
      previewDraftMonsterRate(tree, {
        isSeed: true,
        breedingMaterials: ['', ''],
      }).rate
    ).toBe(1);
  });

  it('detects monsters used as breeding materials by other monsters', () => {
    const sampleMonsters: Monster[] = [
      makeMonster({ id: 'm1', name: 'スライム', isSeed: true }),
      makeMonster({ id: 'm2', name: 'ドラキー', isSeed: true }),
      makeMonster({
        id: 'm3',
        name: 'キングスライム',
        isSeed: false,
        breedingMaterials: ['スライム', 'スライム'],
      }),
      makeMonster({
        id: 'm4',
        name: 'ドラゴスライム',
        isSeed: false,
        breedingMaterials: ['スライム', 'ドラキー'],
      }),
      makeMonster({
        id: 'm5',
        name: '自己参照',
        isSeed: false,
        breedingMaterials: ['自己参照', ''],
      }),
      makeMonster({
        id: 'm6',
        name: '偽種',
        isSeed: true,
        breedingMaterials: ['ドラゴスライム', ''],
      }),
    ];

    const used = getUsedAsMaterialIds(sampleMonsters);
    expect(used.has('m1')).toBe(true);
    expect(used.has('m2')).toBe(true);
    expect(used.has('m3')).toBe(false);
    expect(used.has('m4')).toBe(false);
    expect(used.has('m5')).toBe(false);
    expect(used.has('m6')).toBe(false);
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
      skills: [{ id: 's1', name: 'ホイミ', baseDamage: '回復2', description: '回復' }],
      breedingMaterials: ['', ''],
    }),
    makeMonster({
      id: 'b',
      name: 'ドラゴスライム',
      species: ['スライム', 'ドラゴン'],
      rank: 28,
      cost: 3,
      traits: [{ id: 't2', name: '炎の息吹', description: 'ブレス強化' }],
      skills: [{ id: 's2', name: 'かえんのいき', baseDamage: '1x2', description: '全体炎攻撃' }],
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

    const f5Damage = { ...defaultFilter(), skillQuery: '1x2' };
    expect(filterMonsters(monsters, f5Damage).map((m) => m.name)).toEqual(['ドラゴスライム']);

    const fQueryDamage = { ...defaultFilter(), query: '回復2' };
    expect(filterMonsters(monsters, fQueryDamage).map((m) => m.name)).toEqual(['スライム']);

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

  it('sorts and filters by HP, seed, and rate (placing undefined rate last in both asc and desc)', () => {
    const rateSet: Monster[] = [
      makeMonster({ id: 'seed1', name: 'スライム', isSeed: true, hp: 30 }),
      makeMonster({ id: 'seed2', name: 'ゴーレム', isSeed: true, hp: 180 }),
      makeMonster({
        id: 'child2',
        name: 'キングスライム',
        isSeed: false,
        hp: 220,
        breedingMaterials: ['スライム', 'スライム'],
      }),
      makeMonster({
        id: 'child3',
        name: 'ゴールデンゴーレム',
        isSeed: false,
        hp: 450,
        breedingMaterials: ['ゴーレム', 'キングスライム'],
      }),
      makeMonster({
        id: 'undef',
        name: 'あいうえお',
        isSeed: false,
        hp: null,
        breedingMaterials: ['', ''],
      }),
    ];

    const ratesMap = calculateMonsterRates(rateSet);

    const byRateAsc = sortMonsters(
      rateSet,
      { field: 'rate', direction: 'asc' },
      ratesMap
    );
    expect(byRateAsc.map((m) => m.name)).toEqual([
      'ゴーレム',
      'スライム',
      'キングスライム',
      'ゴールデンゴーレム',
      'あいうえお',
    ]);

    const byRateDesc = sortMonsters(
      rateSet,
      { field: 'rate', direction: 'desc' },
      ratesMap
    );
    expect(byRateDesc.map((m) => m.name)).toEqual([
      'ゴールデンゴーレム',
      'キングスライム',
      'ゴーレム',
      'スライム',
      'あいうえお',
    ]);

    const byHpDesc = sortMonsters(
      rateSet,
      { field: 'hp', direction: 'desc' },
      ratesMap
    );
    expect(byHpDesc.map((m) => m.name)).toEqual([
      'ゴールデンゴーレム',
      'キングスライム',
      'ゴーレム',
      'スライム',
      'あいうえお',
    ]);

    const onlySeeds = filterMonsters(
      rateSet,
      { ...defaultFilter(), seedFilter: 'seed' },
      ratesMap
    );
    expect(onlySeeds.map((m) => m.name)).toEqual(['スライム', 'ゴーレム']);

    const rateRange = filterMonsters(
      rateSet,
      { ...defaultFilter(), rateMin: '2', rateMax: '3' },
      ratesMap
    );
    expect(rateRange.map((m) => m.name)).toEqual([
      'キングスライム',
      'ゴールデンゴーレム',
    ]);

    const rateUndef = filterMonsters(
      rateSet,
      { ...defaultFilter(), rateUnsetOnly: true },
      ratesMap
    );
    expect(rateUndef.map((m) => m.name)).toEqual(['あいうえお']);

    const hpRange = filterMonsters(
      rateSet,
      { ...defaultFilter(), hpMin: '150', hpMax: '250' },
      ratesMap
    );
    expect(hpRange.map((m) => m.name)).toEqual(['ゴーレム', 'キングスライム']);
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
    expect(parsedSingle.projects[0].monsters[0].skills[1].baseDamage).toBe('回復2');

    // Legacy JSON without baseDamage on skills
    const legacyParsed = parseImportJson(
      JSON.stringify({
        version: 1,
        scope: 'project',
        project: {
          name: 'レガシー',
          monsters: [
            {
              name: '旧スライム',
              skills: [{ id: 's1', name: 'たいあたり', description: '攻撃' }],
            },
          ],
        },
      })
    );
    expect(legacyParsed.error).toBeUndefined();
    expect(legacyParsed.projects[0].monsters[0].skills[0].baseDamage).toBe('');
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

describe('project view state persistence', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    Object.defineProperty(globalThis, 'window', {
      value: {
        localStorage: {
          getItem: (key: string) => store.get(key) ?? null,
          setItem: (key: string, value: string) => {
            store.set(key, value);
          },
          removeItem: (key: string) => {
            store.delete(key);
          },
        },
      },
      configurable: true,
    });
  });

  it('saves, loads, and deletes sort, filter, and displayMode state per project', () => {
    const filter = {
      ...defaultFilter(),
      seedFilter: 'seed' as const,
      hpMin: '100',
    };
    const sort = { field: 'rate' as const, direction: 'desc' as const };

    saveProjectViewState('proj-1', { filter, sort, displayMode: 'compact' });
    const loaded = loadProjectViewState('proj-1');
    expect(loaded.filter.seedFilter).toBe('seed');
    expect(loaded.filter.hpMin).toBe('100');
    expect(loaded.sort).toEqual(sort);
    expect(loaded.displayMode).toBe('compact');

    deleteProjectViewState('proj-1');
    const afterDelete = loadProjectViewState('proj-1');
    expect(afterDelete.sort).toEqual({ field: 'updatedAt', direction: 'desc' });
    expect(afterDelete.filter.seedFilter).toBe('all');
    expect(afterDelete.displayMode).toBe('detail');
  });
});

describe('list reordering and compact sort formatting', () => {
  it('moves array items immutably and ignores out-of-bounds moves', () => {
    const items = ['A', 'B', 'C'];
    expect(moveArrayItem(items, 0, -1)).toBe(items);
    expect(moveArrayItem(items, 2, 1)).toBe(items);
    expect(moveArrayItem(items, 1, -1)).toEqual(['B', 'A', 'C']);
    expect(moveArrayItem(items, 0, 1)).toEqual(['B', 'A', 'C']);
    expect(items).toEqual(['A', 'B', 'C']);
  });

  it('formats compact sort key display across all sort fields', () => {
    const m = makeMonster({
      id: 'c1',
      name: 'キングスライム',
      species: ['スライム', '王'],
      rank: 35,
      cost: 'X',
      hp: 220,
      traits: [{ id: 't1', name: 'T', description: '' }],
      skills: [
        { id: 's1', name: 'S1', baseDamage: '5', description: '' },
        { id: 's2', name: 'S2', baseDamage: '', description: '' },
      ],
      updatedAt: '2026-12-18T10:00:00.000Z',
    });

    expect(formatCompactSortValue(m, 'name', 2)).toBeNull();
    expect(formatCompactSortValue(m, 'rank', 2)).toEqual({
      text: '👑35',
      badgeClass: 'badge-rank',
    });
    expect(formatCompactSortValue(m, 'rate', 2)).toEqual({
      text: '⚔️2',
      badgeClass: 'badge-rate',
    });
    expect(formatCompactSortValue(m, 'rate', null)).toEqual({
      text: '⚔️不定',
      badgeClass: 'badge-rate-undef',
    });
    expect(formatCompactSortValue(m, 'cost', 2)).toEqual({
      text: '💰X',
      badgeClass: 'badge-cost-x',
    });
    expect(formatCompactSortValue(m, 'hp', 2)).toEqual({
      text: '🩷220',
      badgeClass: 'badge-hp',
    });
    expect(formatCompactSortValue(m, 'species', 2)).toEqual({
      text: 'スライム+',
      badgeClass: 'compact-species-pill',
    });
    expect(formatCompactSortValue(m, 'traitsCount', 2)?.text).toBe('特性 1');
    expect(formatCompactSortValue(m, 'skillsCount', 2)?.text).toBe('技 2');
    expect(formatCompactSortValue(m, 'updatedAt', 2)?.text).toBe('12/18');
  });
});
