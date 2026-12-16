import type { MonsterCost, NamedEntry, SkillEntry } from '../types';

export function toHalfWidthDigits(input: string): string {
  return input.replace(/[０-９]/g, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) - 0xfee0)
  );
}

export function parseRankInput(raw: string): { value: number | null; error?: string } {
  const trimmed = raw.trim();
  if (trimmed === '') {
    return { value: null };
  }
  const normalized = toHalfWidthDigits(trimmed);
  if (!/^\d+$/.test(normalized)) {
    return { value: null, error: 'ランクは1〜99の整数で入力してください。' };
  }
  const num = Number(normalized);
  if (!Number.isInteger(num) || num < 1 || num > 99) {
    return { value: null, error: 'ランクは1〜99の整数で入力してください。' };
  }
  return { value: num };
}

export function parseCostInput(
  raw: string,
  isVariableX: boolean
): { value: MonsterCost; error?: string } {
  const trimmed = raw.trim();
  if (isVariableX || /^[xXｘＸ]$/.test(trimmed)) {
    return { value: 'X' };
  }
  if (trimmed === '') {
    return { value: null };
  }
  const normalized = toHalfWidthDigits(trimmed);
  if (!/^\d+$/.test(normalized)) {
    return { value: null, error: 'コストは0以上の整数または X で入力してください。' };
  }
  const num = Number(normalized);
  if (!Number.isSafeInteger(num) || num < 0) {
    return { value: null, error: 'コストは0以上の整数または X で入力してください。' };
  }
  return { value: num };
}

export function parseHpInput(raw: string): { value: number | null; error?: string } {
  const trimmed = raw.trim();
  if (trimmed === '') {
    return { value: null };
  }
  const normalized = toHalfWidthDigits(trimmed);
  if (!/^\d+$/.test(normalized)) {
    return { value: null, error: 'HPは0以上の整数で入力してください。' };
  }
  const num = Number(normalized);
  if (!Number.isSafeInteger(num) || num < 0) {
    return { value: null, error: 'HPは0以上の整数で入力してください。' };
  }
  return { value: num };
}

export interface MonsterDraftInput {
  name: string;
  rankInput: string;
  costInput: string;
  costIsX: boolean;
  hpInput: string;
  traits: NamedEntry[];
  skills: SkillEntry[];
}

export interface MonsterValidationErrors {
  name?: string;
  rank?: string;
  cost?: string;
  hp?: string;
  traits?: string;
  skills?: string;
}

export function sanitizeNamedEntries(entries: NamedEntry[]): NamedEntry[] {
  return entries
    .map((entry) => ({
      id: entry.id,
      name: entry.name.trim(),
      description: entry.description.trim(),
    }))
    .filter((entry) => entry.name !== '' || entry.description !== '');
}

export function sanitizeSkillEntries(entries: SkillEntry[]): SkillEntry[] {
  return entries
    .map((entry) => ({
      id: entry.id,
      name: entry.name.trim(),
      baseDamage: entry.baseDamage.trim(),
      description: entry.description.trim(),
    }))
    .filter(
      (entry) =>
        entry.name !== '' || entry.baseDamage !== '' || entry.description !== ''
    );
}

export function validateMonsterDraft(draft: MonsterDraftInput): {
  valid: boolean;
  errors: MonsterValidationErrors;
  rankValue: number | null;
  costValue: MonsterCost;
  hpValue: number | null;
} {
  const errors: MonsterValidationErrors = {};

  if (draft.name.trim() === '') {
    errors.name = 'モンスター名は必須です。';
  }

  const rankResult = parseRankInput(draft.rankInput);
  if (rankResult.error) {
    errors.rank = rankResult.error;
  }

  const costResult = parseCostInput(draft.costInput, draft.costIsX);
  if (costResult.error) {
    errors.cost = costResult.error;
  }

  const hpResult = parseHpInput(draft.hpInput);
  if (hpResult.error) {
    errors.hp = hpResult.error;
  }

  const hasTraitWithoutName = draft.traits.some(
    (t) => t.name.trim() === '' && t.description.trim() !== ''
  );
  if (hasTraitWithoutName) {
    errors.traits = '説明文を入力した特性には特性名も入力してください。';
  }

  const hasSkillWithoutName = draft.skills.some(
    (s) =>
      s.name.trim() === '' &&
      (s.baseDamage.trim() !== '' || s.description.trim() !== '')
  );
  if (hasSkillWithoutName) {
    errors.skills = '基礎ダメージや説明文を入力した技には技名も入力してください。';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    rankValue: rankResult.value,
    costValue: costResult.value,
    hpValue: hpResult.value,
  };
}
