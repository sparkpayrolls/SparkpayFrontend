import moment from 'moment';
import {
  ClaimAppliesTo,
  ClaimBasis,
  ClaimDayRule,
  ClaimFlag,
  ClaimPay,
  ClaimState,
  ClaimType,
  EmployeeClaim,
} from 'src/api/types';
import { IStatusChip } from '../types';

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

export const CLAIM_STATUSES: Record<
  ClaimState,
  { status: IStatusChip['status']; label: string }
> = {
  submitted: { status: 'pending', label: 'Waiting' },
  approved: { status: 'approved', label: 'Approved' },
  rejected: { status: 'rejected', label: 'Declined' },
  withdrawn: { status: 'draft', label: 'Withdrawn' },
};

export const claimDay = (date: string) => moment(date).format('ddd D MMM YYYY');

/** One day, or the first and the last. */
export const claimDays = ({ lines }: Pick<EmployeeClaim, 'lines'>) =>
  lines.length > 1
    ? `${lines.length} days from ${claimDay(lines[0].date)}`
    : claimDay(lines[0]?.date);

const TIME_ZONE = 'Africa/Lagos';

/** YYYY-MM in Nigeria, whatever the computer is set to. */
export const thisMonth = () =>
  new Date().toLocaleDateString('en-CA', { timeZone: TIME_ZONE }).slice(0, 7);

export const moveMonth = (month: string, by: number) =>
  moment(`${month}-01`).add(by, 'months').format('YYYY-MM');

export const monthLabel = (month: string) =>
  moment(`${month}-01`).format('MMMM YYYY');

/** Where the money for an approved claim is. */
export const payLabel = (pay: ClaimPay | null, now = thisMonth()) => {
  if (!pay) return '';
  if (pay.state === 'waiting') return 'Not on a payslip yet';
  const month = `${pay.month} ${pay.year}`;
  if (pay.state === 'paid') return `Paid with the ${month} payroll`;
  const isLate = moment(`1 ${month}`, 'D MMMM YYYY').format('YYYY-MM') < now;

  return isLate
    ? `Not paid in ${month}. Check that payroll.`
    : `On the ${month} payslip`;
};

const UNITS: Record<ClaimBasis, [one: string, many: string]> = {
  hourly: ['hour', 'hours'],
  per_day: ['day', 'days'],
  per_night: ['night', 'nights'],
  per_km: ['km', 'km'],
};

/** "8 hours" */
export const quantityLabel = (basis: ClaimBasis, quantity: number) =>
  `${quantity.toLocaleString('en-NG')} ${UNITS[basis][quantity === 1 ? 0 : 1]}`;

/** "₦1,875 an hour, times 2", or "" for an expense */
export const claimRateLabel = ({
  basis,
  hourlyRateKobo,
  multiplier,
  rateKobo,
}: Pick<
  EmployeeClaim,
  'basis' | 'hourlyRateKobo' | 'multiplier' | 'rateKobo'
>) => {
  if (!basis) return '';
  if (basis === 'hourly') {
    return `${naira(hourlyRateKobo ?? 0)} an hour, times ${multiplier}`;
  }

  return rateLabel({ basis, multiplier, rateKobo });
};

/** What to look at before deciding. */
export const flagLabel = (
  flag: ClaimFlag,
  {
    monthlyLimitKobo,
    claimLimitKobo,
  }: Pick<EmployeeClaim, 'monthlyLimitKobo' | 'claimLimitKobo'>,
) =>
  ({
    over_monthly_limit: `It takes them over the monthly limit of ${naira(
      monthlyLimitKobo ?? 0,
    )}.`,
    over_claim_limit: `It is over the limit of ${naira(
      claimLimitKobo ?? 0,
    )} for one claim.`,
    duplicate_receipt: 'The same receipt is on another claim.',
    duplicate_details: 'It looks the same as another claim they sent.',
  })[flag];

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
