import moment from 'moment';
import * as XLSX from 'xlsx';
import {
  LoanPeriod,
  StaffLoanEntry,
  StaffLoanImportRow,
  StaffLoanMonth,
  StaffLoanStatus,
} from 'src/api/types';
import { Util } from 'src/helpers/util';
import { IStatusChip } from '../types';

export const MONTHS = moment.localeData('en').months();

/** 25515500 kobo is ₦ 255,155. */
export const loanMoney = (kobo: number) =>
  `${kobo < 0 ? '-' : ''}₦\u00a0${Util.formatMoneyNumber(
    Math.abs(kobo) / 100,
    2,
  )}`;

/** "150,000.50" as kobo, or null when it is not an amount above zero. */
export const toKobo = (typed: string): number | null => {
  const text = typed.replace(/[₦,\s]/g, '');
  if (!/^\d{1,12}(\.\d{1,2})?$/.test(text)) return null;
  const [naira, kobo = ''] = text.split('.');
  const amount = Number(naira) * 100 + Number(kobo.padEnd(2, '0'));

  return amount > 0 ? amount : null;
};

export const periodLabel = ({ month, year }: LoanPeriod) => `${month} ${year}`;

export const samePeriod = (a: LoanPeriod, b: LoanPeriod) =>
  a.month === b.month && a.year === b.year;

export const STATUS_OPTIONS: { value: StaffLoanStatus; label: string }[] = [
  { value: 'requested', label: 'Requested' },
  { value: 'approved', label: 'Waiting for signature' },
  { value: 'signed', label: 'Ready to pay out' },
  { value: 'active', label: 'Being repaid' },
  { value: 'paused', label: 'Paused' },
  { value: 'closed', label: 'Repaid' },
  { value: 'written_off', label: 'Written off' },
  { value: 'declined', label: 'Declined' },
  { value: 'cancelled', label: 'Cancelled' },
];

export const statusLabel = (status: StaffLoanStatus) =>
  STATUS_OPTIONS.find(({ value }) => value === status)?.label ?? '';

export const LOAN_CHIPS: Record<StaffLoanStatus, IStatusChip['status']> = {
  requested: 'pending',
  approved: 'pending',
  signed: 'pending',
  active: 'processing',
  paused: 'draft',
  closed: 'completed',
  written_off: 'draft',
  declined: 'rejected',
  cancelled: 'draft',
};

export const isRunning = (status: StaffLoanStatus) =>
  status === 'active' || status === 'paused';

const MONTH_REASONS: Record<string, string> = {
  deduction_removed: 'The deduction was removed from payroll',
  line_missing: 'The payslip did not have the deduction',
  not_in_payroll: 'They were not in that payroll',
  no_payroll: 'There was no payroll that month',
  over_limit: 'It would pass the share of pay that can be deducted',
  payroll_created_first: 'The payroll was created before the repayment',
  payroll_cycles: 'This payroll is paid in parts, so record it by hand',
};

export const missedReason = (reason: string | null) =>
  MONTH_REASONS[reason ?? ''] ?? 'Not taken';

/** One payroll month in words. Empty for a month still being worked out. */
export const monthLabel = (month: StaffLoanMonth): string => {
  switch (month.state) {
    case 'taken':
      if (month.overtakenKobo > 0) {
        return `Taken, with ${loanMoney(
          month.overtakenKobo,
        )} too much. Give this back to the employee`;
      }
      return month.takenMoreThanOnce
        ? 'Taken twice. Both count as repaid'
        : 'Taken';
    case 'posted':
    case 'posting':
      return month.amountKobo < month.wantedKobo
        ? 'Will be taken, lowered to fit the deduction limit'
        : 'Will be taken in this payroll';
    case 'missed':
      return `Missed. ${missedReason(month.reason)}`;
    case 'held':
      return `Nothing will be taken. ${MONTH_REASONS.over_limit}`;
    case 'skipped':
      return 'Skipped by HR';
    default:
      return '';
  }
};

export const entryLabel = ({ type, period }: StaffLoanEntry) =>
  ({
    payout: 'Loan paid out',
    repayment: period
      ? `${periodLabel(period)} payroll repayment`
      : 'Payroll repayment',
    early_repayment: 'Early repayment',
    adjustment: 'Correction',
    write_off: 'Written off',
  }[type]);

/** Made once for each payment, so pressing twice records one. */
export const newRequestId = () => {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  // the two marks of a random (version 4) UUID
  bytes[6] = (bytes[6] % 16) + 64;
  bytes[8] = (bytes[8] % 64) + 128;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0'));

  return [
    hex.slice(0, 4),
    hex.slice(4, 6),
    hex.slice(6, 8),
    hex.slice(8, 10),
    hex.slice(10),
  ]
    .map((part) => part.join(''))
    .join('-');
};

// ------------------------------------------------------------------ import

export const IMPORT_HEADERS = [
  'employeeEmail',
  'amountBorrowed',
  'leftToRepay',
  'monthlyRepayment',
  'nextRepaymentMonth',
  'startedOn',
] as const;
type Column = (typeof IMPORT_HEADERS)[number];
export type ImportDraft = Record<Column, string>;

export const emptyDraft = (): ImportDraft => ({
  employeeEmail: '',
  amountBorrowed: '',
  leftToRepay: '',
  monthlyRepayment: '',
  nextRepaymentMonth: '',
  startedOn: '',
});

/** One row checked in the browser. The server checks the rest. */
export const readDraft = (
  draft: ImportDraft,
  employeeId?: string,
): { row: StaffLoanImportRow | null; problems: Partial<ImportDraft> } => {
  const problems: Partial<ImportDraft> = {};
  const amount = (column: Column) => {
    const kobo = toKobo(draft[column]);
    if (kobo === null) problems[column] = 'Enter an amount, such as 150,000.';
    return kobo ?? 0;
  };
  const originalKobo = amount('amountBorrowed');
  const balanceKobo = amount('leftToRepay');
  const instalmentKobo = amount('monthlyRepayment');
  const next = moment(draft.nextRepaymentMonth.trim(), 'YYYY-MM', true);
  if (!next.isValid()) {
    problems.nextRepaymentMonth = 'Write the month like 2027-04.';
  }
  const started = moment(draft.startedOn.trim(), 'YYYY-MM-DD', true);
  if (!started.isValid()) {
    problems.startedOn = 'Write the date like 2026-01-15.';
  }
  const email = draft.employeeEmail.trim();
  if (!employeeId && !/^\S+@\S+\.\S+$/.test(email)) {
    problems.employeeEmail = "Enter the employee's email address.";
  }
  if (!problems.leftToRepay && !problems.amountBorrowed) {
    if (balanceKobo > originalKobo) {
      problems.leftToRepay = 'This is more than was borrowed.';
    }
  }
  if (Object.keys(problems).length) return { row: null, problems };

  return {
    problems,
    row: {
      ...(employeeId ? { employeeId } : { email }),
      originalKobo,
      balanceKobo,
      instalmentKobo,
      startMonth: MONTHS[next.month()],
      startYear: next.year(),
      startedOn: started.format('YYYY-MM-DD'),
    },
  };
};

/** The rows of a CSV or Excel file, by column name in any order. */
export const readImportFile = async (file: File): Promise<ImportDraft[]> => {
  const isSheet = /\.xlsx?$/i.test(file.name);
  const workbook = isSheet
    ? XLSX.read(await file.arrayBuffer(), { type: 'array' })
    : // raw: a date stays as it was typed
      XLSX.read(await file.text(), { type: 'string', raw: true });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const rows = sheet
    ? XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
        defval: '',
        raw: false,
        blankrows: false,
      })
    : [];

  return rows.map((row) => {
    const cells = new Map(
      Object.entries(row).map(([name, value]) => [
        name.trim().toLowerCase(),
        String(value ?? '').trim(),
      ]),
    );
    return IMPORT_HEADERS.reduce(
      (draft, name) => ({
        ...draft,
        [name]: cells.get(name.toLowerCase()) ?? '',
      }),
      emptyDraft(),
    );
  });
};

const PROBLEMS: Record<string, string> = {
  employee_not_found: 'We could not find this employee.',
  employee_not_unique: 'More than one employee has this email.',
  employee_not_active: 'This employee is not active.',
  open_loan_exists: 'This employee already has an open loan.',
  already_imported: 'This loan was already brought in.',
  balance_above_original: 'What is left is more than was borrowed.',
  started_in_future: 'The start date is in the future.',
  start_in_past: 'The next repayment month has already passed.',
  bad_amounts: 'The amounts do not work together. Check the monthly repayment.',
};
const WARNINGS: Record<string, string> = {
  over_deduction_limit:
    'The repayment passes the share of pay that can be deducted, so less will be taken.',
  no_net_pay: 'They have no payslip yet, so we could not check the limit.',
};

export const problemWords = (codes: string[]) =>
  codes.map((code) => PROBLEMS[code] ?? 'This row cannot be used.').join(' ');

/** Rules for new loans do not apply to old ones, so most are left out. */
export const warningWords = (codes: string[]) =>
  codes
    .map((code) => WARNINGS[code])
    .filter(Boolean)
    .join(' ');
