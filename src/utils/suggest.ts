import type { Monster } from '../types';

export function normalizeText(value: string): string {
  return value.trim().normalize('NFKC').toLowerCase();
}

export function hiraganaToKatakana(value: string): string {
  return value.replace(/[\u3041-\u3096]/g, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) + 0x60)
  );
}

/**
 * Returns match rank:
 *  0 = exact normalized prefix match
 *  1 = kana-converted (hiragana <-> katakana) prefix match
 * -1 = no match
 */
function getPrefixMatchRank(candidate: string, query: string): number {
  const normCandidate = normalizeText(candidate);
  const normQuery = normalizeText(query);
  if (normQuery === '') return -1;
  if (normCandidate.startsWith(normQuery)) {
    return 0;
  }
  const kanaCandidate = hiraganaToKatakana(normCandidate);
  const kanaQuery = hiraganaToKatakana(normQuery);
  if (kanaCandidate.startsWith(kanaQuery)) {
    return 1;
  }
  return -1;
}

export function collectAllSpecies(monsters: Monster[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const monster of monsters) {
    for (const sp of monster.species) {
      const trimmed = sp.trim();
      if (trimmed !== '' && !seen.has(trimmed)) {
        seen.add(trimmed);
        result.push(trimmed);
      }
    }
  }
  return result.sort((a, b) => a.localeCompare(b, 'ja'));
}

export function getSpeciesSuggestions(
  query: string,
  monsters: Monster[],
  excludeSpecies: string[] = []
): string[] {
  if (query.trim() === '') {
    return [];
  }
  const excluded = new Set(excludeSpecies.map((s) => normalizeText(s)));
  const candidates = collectAllSpecies(monsters).filter(
    (sp) => !excluded.has(normalizeText(sp))
  );

  const matched: Array<{ value: string; rank: number }> = [];
  for (const candidate of candidates) {
    const rank = getPrefixMatchRank(candidate, query);
    if (rank >= 0) {
      matched.push({ value: candidate, rank });
    }
  }

  matched.sort((a, b) => {
    if (a.rank !== b.rank) return a.rank - b.rank;
    return a.value.localeCompare(b.value, 'ja');
  });

  return matched.map((m) => m.value);
}

export function getMonsterSuggestions(
  query: string,
  monsters: Monster[],
  excludeMonsterId?: string
): Monster[] {
  if (query.trim() === '') {
    return [];
  }

  const matched: Array<{ monster: Monster; rank: number }> = [];
  for (const monster of monsters) {
    if (excludeMonsterId && monster.id === excludeMonsterId) {
      continue;
    }
    const rank = getPrefixMatchRank(monster.name, query);
    if (rank >= 0) {
      matched.push({ monster, rank });
    }
  }

  matched.sort((a, b) => {
    if (a.rank !== b.rank) return a.rank - b.rank;
    return a.monster.name.localeCompare(b.monster.name, 'ja');
  });

  return matched.map((m) => m.monster);
}
