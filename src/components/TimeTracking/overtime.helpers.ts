import {
  OvertimeShortfall,
  OvertimeWeek,
  OvertimeClaimStatus,
  OvertimeClaimType,
  OvertimeDay,
  OvertimeDayKind,
  OvertimeDayState,
} from 'src/api/types';
import { IStatusChip } from '../types';

/** The kinds of day, and the setting that picks each one's type. */
export const DAY_KINDS: {
  kind: OvertimeDayKind;
  field: 'workingDayTypeId' | 'restDayTypeId' | 'holidayTypeId';
  label: string;
}[] = [
  { kind: 'working_day', field: 'workingDayTypeId', label: 'A working day' },
  { kind: 'rest_day', field: 'restDayTypeId', label: 'A rest day' },
  { kind: 'public_holiday', field: 'holidayTypeId', label: 'A public holiday' },
];

export const NOT_CLAIMED = 'Extra hours are shown but not claimed';

/** The types this kind of day may use, and "none" first. */
export const typeOptions = (
  types: OvertimeClaimType[],
  kind: OvertimeDayKind,
) => [
  { value: '', label: 'No type' },
  ...types
    .filter(({ fits }) => fits.includes(kind))
    .map(({ id, name, multiplier }) => ({
      value: id,
      label: `${name}, ${multiplier} times the hourly rate`,
    })),
];

/** Whole quarters from 1 to 24, as typed. */
export const normalHoursProblem = (text: string) => {
  const value = Number(text.trim());
  if (
    !text.trim() ||
    Number.isNaN(value) ||
    value < 1 ||
    value > 24 ||
    !Number.isInteger(value * 4)
  ) {
    return 'Enter the normal hours from 1 to 24, in whole quarters of an hour, such as 7.5 or 8.25.';
  }

  return undefined;
};

export const KIND_WORDS: Record<OvertimeDayKind, string> = {
  working_day: 'Working day',
  rest_day: 'Rest day',
  public_holiday: 'Public holiday',
};

/** What happened to a day's extra hours, in words. */
export const DAY_STATE_WORDS: Record<OvertimeDayState, string> = {
  none: 'No extra hours',
  claim: 'Claimed when the week is approved',
  claimed: 'Claimed',
  left_out: 'Left out',
  already_claimed: 'Already claimed',
  no_type: NOT_CLAIMED,
  not_covered: 'Their overtime type does not cover them',
  no_rate: 'No hourly rate, so it cannot be worked out',
  not_claimable: 'Cannot be claimed',
};

export const dayStateWords = (day: OvertimeDay) =>
  day.state === 'left_out' && day.leftOutReason
    ? `Left out: ${day.leftOutReason}`
    : DAY_STATE_WORDS[day.state] ?? '';

export const HOW_WORDS = {
  timer: 'From the timer',
  typed: 'Typed by hand',
  changed: 'Timer changed by hand',
};

/** The claims' own status words, as in Claims. */
export const OVERTIME_CLAIM_STATUSES: Record<
  OvertimeClaimStatus,
  { status: IStatusChip['status']; label: string }
> = {
  waiting: { status: 'pending', label: 'Waiting' },
  approved: { status: 'approved', label: 'Approved' },
  paid: { status: 'completed', label: 'Paid' },
  declined: { status: 'rejected', label: 'Declined' },
  withdrawn: { status: 'draft', label: 'Withdrawn' },
};

/** "2.5 hours" */
export const hoursWords = (hours: number) =>
  `${Number(hours.toFixed(2))} ${hours === 1 ? 'hour' : 'hours'}`;

/**
 * The shortfalls of a week, whatever the backend ends up calling the hours
 * (M05-11 review). Only this function reads the raw rows.
 */
export const shortfallsOf = (week: OvertimeWeek): OvertimeShortfall[] =>
  (week.shortfalls || []).map((row) => {
    const raw = row as unknown as Record<string, unknown>;
    const pick = (...keys: string[]) =>
      Number(keys.map((key) => raw[key]).find((value) => value != null) ?? 0);

    return {
      date: String(raw.date ?? ''),
      claimedHours: pick('claimedHours', 'hoursClaimed', 'claimed'),
      hoursNow: pick('hoursNow', 'nowHours', 'now'),
    };
  });

export const FEWER_THAN_CLAIMED = 'Fewer hours than were claimed';
