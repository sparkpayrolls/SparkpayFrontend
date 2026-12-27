import { HttpError } from 'src/api/repo/http.error';
import {
  Exit,
  FinalPay,
  FinalPayBlock,
  FinalPayInput,
  FinalPayLine,
  FinalPayNote,
  FinalPayStatement,
} from 'src/api/types';

/** Whether this was switched off, so there is nothing to show at all. */
export const isSwitchedOff = (error: unknown) =>
  (error as HttpError | null)?.status === 404;

/** Kobo as "₦ 24,000.00", with the minus in front. */
export const money = (kobo: number) =>
  `${kobo < 0 ? '- ' : ''}₦ ${(Math.abs(kobo) / 100).toLocaleString('en-NG', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const inDays = (days: number | null) =>
  days ? `${days} ${days === 1 ? 'day' : 'days'}` : '';

/** Why the lines cannot be added now, and what to do about it. */
export const BLOCK_WORDS: Record<FinalPayBlock, string> = {
  payroll_started:
    'Payroll for this month was already created, or the month is over, so nothing can be added to it. If that payroll has not been paid, reject it, then come back here. Otherwise pay what is left outside SparkPay.',
  payroll_cycles:
    'Your company pays a month in more than one part. Each part would pay these lines again, so final pay cannot be added here yet. Pay it outside SparkPay.',
  part_month_exists:
    'This person already has a part month in this payroll. Remove it from their salary additions, then come back here.',
  not_active:
    'This person is not active, so payroll will not pay them. Activate them until the final payroll is paid.',
};

/** What HR should know. None of these stops anything. */
export const NOTE_WORDS: Record<FinalPayNote, string> = {
  one_off_taxed_monthly:
    'Payroll taxes a one-off amount as if it came every month, so this can take more tax than they owe over the year.',
  low_salary_no_tax:
    'Payroll takes no tax when the salary is ₦ 70,000 or less, even when the final payment is large. Ask your tax adviser if tax is due.',
  pay_changed:
    'Their pay has changed since you confirmed these figures, so what payroll pays is not the same. Compare them with the payroll.',
  over_limit:
    'Everything taken from their pay comes to more than one third of it, which is the most the Labour Act allows in a month. Check their deductions.',
  lines_missed:
    'Some lines are not in payroll, so they are not paid. They are marked below. If payroll has not been created yet, take final pay out and add it again. If it has, another payroll for the same month can still pay them. To pay them another way, first delete them from their salary additions, so they are not paid twice.',
};

export const STATUS_CHIPS = {
  draft: { status: 'draft', label: 'Not added' },
  posting: { status: 'pending', label: 'Being added' },
  confirmed: { status: 'processing', label: 'In payroll' },
  removing: { status: 'pending', label: 'Being taken out' },
  paid: { status: 'completed', label: 'Paid' },
} as const;

const LINE_LABELS: Record<FinalPayLine['kind'], string> = {
  part_month: 'Part month',
  unused_leave: 'Unused leave',
  notice_paid: 'Notice you pay instead of having it worked',
  severance: 'Severance',
  notice_owed: 'Notice they did not work',
};

export type FinalPayRow = { label: string; note: string; amount: string };

/** One row for each line, in words. A missed one never looks paid. */
export const lineRows = ({ lines, period }: FinalPay): FinalPayRow[] =>
  lines.map((line) => {
    const { kind, days, amountKobo, fullAmountKobo, monthDays, missed } = line;
    const takes = kind === 'notice_owed';
    const notes = [inDays(days)];
    if (kind === 'part_month') {
      notes.push(
        `Paid for ${monthDays?.from} to ${monthDays?.to} ${period.month} only`,
      );
    }
    if (takes && amountKobo < fullAmountKobo) {
      notes.push(
        `It comes to ${money(
          fullAmountKobo,
        )}. The rest is above the one third limit, so settle it outside payroll`,
      );
    }
    let amount = money(takes ? -amountKobo : amountKobo);
    if (kind === 'part_month') amount = '';
    if (missed) amount = 'Not in payroll';

    return {
      label: LINE_LABELS[kind],
      note: notes.filter(Boolean).join('. '),
      amount,
    };
  });

/** Salary to net pay, as the server worked it out. */
export const totalRows = ({ totals }: FinalPay): FinalPayRow[] => {
  if (!totals) return [];

  return [
    { label: 'Salary for the month', kobo: totals.salaryKobo },
    {
      label: 'Extra pay',
      note: 'Leave, notice, severance and their other bonuses',
      kobo: totals.extrasKobo,
    },
    { label: 'Tax', kobo: -totals.taxKobo },
    {
      label: 'Pension, housing fund and health insurance',
      kobo: -totals.otherStatutoryKobo,
    },
    {
      label: 'Deductions',
      note: `At most ${money(totals.limitKobo)}, one third of net pay`,
      kobo: -totals.deductionsKobo,
    },
  ]
    .filter(({ kobo, label }) => kobo || label === 'Tax')
    .map(({ label, note = '', kobo }) => ({
      label,
      note,
      // no "- ₦ 0.00"
      amount: money(kobo || 0),
    }));
};

/** The form while HR is typing. */
export type FinalPayDraft = {
  leave: string;
  noticePaid: string;
  noticeOwed: string;
  allowed: boolean;
  severance: string;
};
export const EMPTY_DRAFT: FinalPayDraft = {
  leave: '',
  noticePaid: '',
  noticeOwed: '',
  allowed: false,
  severance: '',
};

/** The server refuses the same things (G-09). */
export const canPayNotice = ({ reason }: Exit) => reason !== 'resignation';
export const canPaySeverance = ({ reason }: Exit) => reason === 'termination';

const MAX_DAYS = 366;
export const MAX_SEVERANCE = 50_000_000;

/** What to fix, by box. */
export const checkFinalPay = (
  draft: FinalPayDraft,
): Partial<Record<keyof FinalPayDraft, string>> => {
  const problems: Partial<Record<keyof FinalPayDraft, string>> = {};
  (['leave', 'noticePaid', 'noticeOwed'] as const).forEach((box) => {
    const days = Number(draft[box] || 0);
    if (!(days >= 0 && days <= MAX_DAYS) || !Number.isInteger(days * 2)) {
      problems[box] = 'Enter whole or half days.';
    }
  });
  if (Number(draft.noticePaid) > 0 && Number(draft.noticeOwed) > 0) {
    problems.noticeOwed =
      'Notice is either paid by you or owed by them, not both.';
  } else if (Number(draft.noticeOwed) > 0 && !draft.allowed) {
    problems.allowed = 'Confirm this, or take the days out.';
  }
  const severance = Number(draft.severance || 0);
  if (!(severance >= 0)) {
    problems.severance = 'Enter an amount.';
  } else if (severance > MAX_SEVERANCE) {
    problems.severance =
      'Severance above ₦ 50,000,000 needs tax advice. Pay it outside SparkPay.';
  }

  return problems;
};

export const toFinalPayInput = (draft: FinalPayDraft): FinalPayInput => ({
  unusedLeaveDays: Number(draft.leave || 0),
  noticeDaysPaid: Number(draft.noticePaid || 0),
  noticeDaysOwed: Number(draft.noticeOwed || 0),
  ...(Number(draft.noticeOwed) > 0
    ? { contractAllowsNotice: draft.allowed }
    : {}),
  severanceKobo: Math.round(Number(draft.severance || 0) * 100),
});

/** Where the statement has got to, in words. */
export const statementWords = ({ state, request }: FinalPayStatement) => {
  if (request) {
    const again = 'You can send a new one.';

    switch (request.status) {
      case 'awaiting_company':
        return 'It is waiting for the company to sign. They get it after that.';
      case 'sent':
        return 'Sent to them. They have not opened it yet.';
      case 'viewed':
        return 'They have opened it, but not signed yet.';
      case 'signed':
        return 'They have signed that they received it.';
      case 'declined':
        return `They declined to sign it. Open it to see why. ${again}`;
      case 'expired':
        return `The time to sign it is over. ${again}`;
      default:
        return `It was cancelled. ${again}`;
    }
  }
  switch (state) {
    case 'signing_off':
      return 'Signing is not switched on for you yet, so the statement cannot be sent.';
    case 'ready':
      return 'Payroll has paid. Read the statement, then send it. You sign first, and then they do. Signing says only that they received it.';
    default:
      return 'You can send a statement once payroll has paid everything for this month. This can take up to an hour after the payment. If a line is not in payroll, you can send it when the month is over.';
  }
};
