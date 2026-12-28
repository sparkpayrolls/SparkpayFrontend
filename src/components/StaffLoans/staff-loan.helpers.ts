import moment from 'moment';
import * as XLSX from 'xlsx';
import {
  LoanPeriod,
  StaffLoan,
  StaffLoanEntry,
  StaffLoanImportRow,
  StaffLoanMonth,
  StaffLoanPayout,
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
  own_loan:
    'This is your own loan. Ask another administrator to bring it in.',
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

/** "Borrowed" only once the employee has had the money. */
export const loanSize = (loan: StaffLoan) =>
  loan.paidOutKobo > 0 || loan.imported
    ? `Borrowed ${loanMoney(loan.imported?.originalKobo ?? loan.principalKobo)}`
    : `Loan of ${loanMoney(loan.principalKobo)}`;

// ------------------------------------------------------- terms of a new loan

const TERM_PROBLEMS: Record<string, string> = {
  employee_not_active: 'This employee is not active.',
  service_unknown:
    'We do not know when they started. Add a start date to their profile.',
  service_too_short: 'They have not worked here long enough for a loan.',
  over_max_principal: 'This is more than your largest loan.',
  under_min_term: 'This is repaid in fewer months than you allow.',
  over_max_term: 'This takes more months to repay than you allow.',
  open_loan_exists: 'They already have an open loan.',
  no_net_pay:
    'They have no payslip yet, so we cannot work out what they can repay.',
  over_deduction_limit:
    'The repayment passes the share of their pay that can be deducted.',
  start_in_past: 'The first repayment month has already passed.',
};
const TERM_WARNINGS: Record<string, string> = {
  over_one_month_pay: 'This is more than one month of their pay.',
};

/** Why terms are refused. Empty when no code is one we know. */
export const termWords = (codes: string[]) =>
  codes
    .map((code) => TERM_PROBLEMS[code])
    .filter(Boolean)
    .join(' ');

export const termWarnings = (codes: string[]) =>
  codes
    .map((code) => TERM_WARNINGS[code])
    .filter(Boolean)
    .join(' ');

/** The next twelve payroll months, starting with next month. */
export const monthChoices = (from = moment()): LoanPeriod[] =>
  Array.from({ length: 12 }, (_, index) => {
    const at = moment(from)
      .startOf('month')
      .add(index + 1, 'months');
    return { month: MONTHS[at.month()], year: at.year() };
  });

/** How many months an amount takes, the last one being what is left. */
export const monthsToRepay = (principalKobo: number, instalmentKobo: number) =>
  Math.ceil(principalKobo / instalmentKobo);

const PAYOUT_WAITS: Record<string, string> = {
  in_two_payrolls:
    'It is in two payrolls. Remove it from one of them before you pay.',
  payroll_in_progress: 'That payroll is being paid now.',
  transfer_not_successful: 'The transfer has not gone through yet.',
  bonus_not_paid_in_payroll: 'The payroll was paid without it.',
  amount_differs: 'The amount in the payroll is not the loan amount.',
  not_in_payroll: 'They are not in that payroll.',
  month_passed: 'That month has passed and it was not paid.',
};

// eslint-disable-next-line no-unused-vars
type WalletWords = (status: StaffLoanPayout) => string;

const addMoney = (shortKobo?: number | null) =>
  shortKobo ? `Add ${loanMoney(shortKobo)}` : 'Add money';

/** Waiting to be paid. Only these end in a promise. */
const BEFORE_PAYING: Record<string, WalletWords | undefined> = {
  wallet_short: ({ shortKobo }) =>
    `There is not enough money in your SparkPay wallet. ${addMoney(
      shortKobo,
    )} and we will pay it.`,
  payroll_first: ({ shortKobo }) =>
    shortKobo
      ? `The money in your SparkPay wallet is being kept for payroll, which comes first. ${addMoney(
          shortKobo,
        )} and we will pay this loan too.`
      : 'A payroll is waiting for money in your SparkPay wallet, and payroll comes first. We will pay this loan once there is enough for both.',
  no_bank_details: () =>
    'We do not have the employee\u2019s bank details. Add them and we will pay it.',
  employee_inactive: () =>
    'This employee is not active, so we have not paid it. Make them active, or cancel the loan.',
  in_line: () =>
    'Another loan is being paid right now. We will pay this one next.',
  try_again: () =>
    'Something went wrong before we could pay it. Nothing left your wallet, and we will try again shortly.',
};
const WHILE_PAYING: Record<string, WalletWords | undefined> = {
  charging: () => 'We are taking the money from your SparkPay wallet.',
  sending: () =>
    'The money has left your wallet and is on its way to the employee. Repayments start once the bank confirms it.',
  refunding: () =>
    'The bank did not pay it. We are putting the money back into your wallet.',
  part_refused: ({ partPaidKobo, partRefusedKobo }) =>
    `The employee has ${loanMoney(
      partPaidKobo ?? 0,
    )} of this loan. The bank refused the other ${loanMoney(
      partRefusedKobo ?? 0,
    )}. Check the employee\u2019s bank details, then send the rest again. Your wallet is not charged again.`,
  being_checked: () =>
    'We are checking this payment. You do not need to do anything.',
};

/** Where a loan paid from the SparkPay wallet is now. */
export const walletPayoutWords = (status: StaffLoanPayout) => {
  const { payout, waiting, paysFromWallet } = status;
  const before = BEFORE_PAYING[waiting ?? ''];
  if (before && !paysFromWallet) {
    return 'It has not been paid. Paying from the SparkPay wallet is switched off, so choose how to pay it.';
  }
  const words = before ?? WHILE_PAYING[waiting ?? ''];
  if (words) return words(status);
  if (payout?.method === 'wallet' && payout.state === 'released') {
    if (payout.endedReason === 'not_charged') {
      return 'It was not paid, and nothing left your wallet. You can try again.';
    }
    return payout.endedReason === 'no_bank_details'
      ? 'We could not send it without bank details. The money is back in your wallet. Add the bank details, then try again.'
      : 'The bank did not pay it. The money is back in your wallet. Check the employee\u2019s bank details, then try again.';
  }

  return 'The money goes from your SparkPay wallet to the employee\u2019s salary account.';
};

export const payoutWait = (code: string | null) =>
  PAYOUT_WAITS[code ?? ''] ?? '';
