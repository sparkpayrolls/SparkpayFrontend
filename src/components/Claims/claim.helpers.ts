import {
  ClaimAppliesTo,
  ClaimBasis,
  ClaimDayRule,
  ClaimType,
} from 'src/api/types';

/** Whole kobo from the server, as naira on a screen: ₦3,000 or ₦187.50. */
export const naira = (kobo: number) =>
  `₦${(kobo / 100).toLocaleString('en-NG', {
    minimumFractionDigits: kobo % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;

/** Kobo as someone would type it in a box. */
export const nairaText = (kobo: number | null) =>
  kobo === null ? '' : String(kobo / 100);

/** Typed naira ("3,000.50") to kobo. Null when it is not an amount. */
export const toKobo = (text: string): number | null => {
  const clean = text.replace(/[₦,\s]/g, '');
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(clean)) return null;
  const [whole, part = ''] = clean.split('.');

  return Number(whole) * 100 + Number(part.padEnd(2, '0'));
};

/** A number with up to two decimals. Null when it is not one. */
export const toDecimal = (text: string): number | null =>
  /^\d{1,4}(\.\d{1,2})?$/.test(text.trim()) ? Number(text) : null;

export const BASES: { value: ClaimBasis; label: string; unit: string }[] = [
  { value: 'hourly', label: 'By the hour', unit: 'an hour' },
  { value: 'per_day', label: 'A fixed amount a day', unit: 'a day' },
  { value: 'per_night', label: 'A fixed amount a night', unit: 'a night' },
  { value: 'per_km', label: 'By the kilometre', unit: 'a kilometre' },
];

export const DAY_RULES: { value: ClaimDayRule; label: string }[] = [
  { value: 'any', label: 'Any day' },
  { value: 'working_day', label: 'Days in your working week' },
  { value: 'rest_day', label: 'Days outside your working week' },
  { value: 'public_holiday', label: 'Your public holidays' },
];

export const dayRuleLabel = (rule: ClaimDayRule) =>
  DAY_RULES.find(({ value }) => value === rule)?.label ?? '';

/** "2 times the hourly rate", or "₦3,000 a night" */
export const rateLabel = ({
  basis,
  multiplier,
  rateKobo,
}: Pick<ClaimType, 'basis' | 'multiplier' | 'rateKobo'>) =>
  basis === 'hourly'
    ? `${multiplier} times the hourly rate`
    : `${naira(rateKobo ?? 0)} ${
        BASES.find(({ value }) => value === basis)?.unit ?? ''
      }`;

export const appliesToLabel = ({
  scope,
  departments,
  locations,
  employmentTypes,
  employeeIds,
}: ClaimAppliesTo) => {
  if (scope === 'all') return 'Everyone';
  if (scope === 'named') {
    return employeeIds.length === 1 ? '1 person' : `${employeeIds.length} people`;
  }

  return [
    ...departments,
    ...locations,
    ...(employmentTypes.length ? ['By employment type'] : []),
  ].join(', ');
};

/** "Sales, Field" to a list, without empty parts. */
export const toList = (text: string) =>
  text
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
