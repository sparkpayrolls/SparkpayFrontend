import {
  LeaveAllowanceAmountType,
  LeaveAllowanceDuePerson,
  LeaveAllowanceProbation,
  LeaveAllowanceSettings,
  LeaveAllowanceSettingsInput,
  LeaveAllowanceTrigger,
} from 'src/api/types';

export const AMOUNT_OPTIONS: {
  value: LeaveAllowanceAmountType;
  label: string;
}[] = [
  { value: 'percent', label: 'A percent of yearly basic pay' },
  { value: 'fixed', label: 'A fixed amount' },
];

export const TRIGGER_OPTIONS: {
  value: LeaveAllowanceTrigger;
  label: string;
}[] = [
  { value: 'leave', label: 'With their first annual leave of the year' },
  { value: 'month', label: 'In one month, for everyone' },
];

export const PROBATION_OPTIONS: {
  value: LeaveAllowanceProbation;
  label: string;
}[] = [
  { value: 'not_paid', label: 'Not paid during probation' },
  {
    value: 'after_confirmation',
    label: 'Paid with the next salary after they are confirmed',
  },
];

export const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export const MONTH_OPTIONS = MONTHS.map((label, index) => ({
  value: String(index + 1),
  label,
}));

/** What the form holds: text as typed, naira for the fixed amount. */
export type AllowanceForm = {
  enabled: boolean;
  amountType: LeaveAllowanceAmountType;
  percent: string;
  fixedNaira: string;
  trigger: LeaveAllowanceTrigger;
  minWorkingDays: string;
  month: string;
  probation: LeaveAllowanceProbation;
};

export type AllowanceErrors = Partial<
  Record<'percent' | 'fixedNaira' | 'minWorkingDays' | 'month', string>
>;

export const formFromSettings = (
  settings: LeaveAllowanceSettings,
): AllowanceForm => ({
  enabled: settings.enabled,
  amountType: settings.amountType,
  percent: String(settings.percent ?? 10),
  fixedNaira:
    settings.fixedAmountKobo != null
      ? String(settings.fixedAmountKobo / 100)
      : '',
  trigger: settings.trigger,
  minWorkingDays: String(settings.minWorkingDays ?? 5),
  month: settings.month ? String(settings.month) : '',
  probation: settings.probation,
});

const MAX_NAIRA = 100_000_000;

/** What to fix, by field; nothing when it can be sent. */
export const allowanceErrors = (form: AllowanceForm): AllowanceErrors => {
  const errors: AllowanceErrors = {};
  if (form.amountType === 'percent') {
    const text = form.percent.trim();
    const value = Number(text);
    if (
      !/^\d+(\.\d{1,2})?$/.test(text) ||
      value < 0.01 ||
      value > 100
    ) {
      errors.percent =
        'Enter a percent from 0.01 to 100, with up to two decimals.';
    }
  } else {
    const text = form.fixedNaira.replace(/,/g, '').trim();
    const value = Number(text);
    if (!text) {
      errors.fixedNaira = 'Enter the fixed amount.';
    } else if (
      !/^\d+(\.\d{1,2})?$/.test(text) ||
      value < 1 ||
      value > MAX_NAIRA
    ) {
      errors.fixedNaira = 'Enter a fixed amount from ₦ 1 to ₦ 100,000,000.';
    }
  }
  if (form.trigger === 'leave') {
    const text = form.minWorkingDays.trim();
    const value = Number(text);
    if (!/^\d+$/.test(text) || value < 1 || value > 60) {
      errors.minWorkingDays =
        'Enter a whole number of working days from 1 to 60.';
    }
  } else if (!form.month) {
    errors.month = 'Choose the month it is paid in.';
  }

  return errors;
};

/** The body to send: only what the chosen way needs. */
export const inputFromForm = (
  form: AllowanceForm,
): LeaveAllowanceSettingsInput => ({
  enabled: form.enabled,
  amountType: form.amountType,
  trigger: form.trigger,
  probation: form.probation,
  ...(form.amountType === 'percent'
    ? { percent: Number(form.percent.trim()) }
    : {
        fixedAmountKobo: Math.round(
          Number(form.fixedNaira.replace(/,/g, '').trim()) * 100,
        ),
      }),
  ...(form.trigger === 'leave'
    ? { minWorkingDays: Number(form.minWorkingDays.trim()) }
    : { month: Number(form.month) }),
});

/** How it is paid, in one sentence. */
export const allowanceSummary = (
  settings: LeaveAllowanceSettings,
  money: (_kobo: number) => string,
) => {
  if (!settings.enabled) return 'Leave allowance is off.';
  const amount =
    settings.amountType === 'percent'
      ? `${settings.percent}% of yearly basic pay`
      : settings.fixedAmountKobo != null
      ? money(settings.fixedAmountKobo)
      : 'a fixed amount';
  const when =
    settings.trigger === 'month' && settings.month
      ? `with ${MONTHS[settings.month - 1]} pay`
      : `with the first annual leave of at least ${
          settings.minWorkingDays
        } working ${settings.minWorkingDays === 1 ? 'day' : 'days'}`;

  return `Leave allowance of ${amount} is paid once a year, ${when}.`;
};

/** Where one person stands, in words. */
export const dueStateLabel = (person: LeaveAllowanceDuePerson) => {
  if (person.problem === 'not_paid') return 'Not paid';
  if (person.state === 'skipped') return 'Skipped';

  return 'Not had it';
};

export const monthsWords = (months: number) =>
  months >= 12 ? 'Full year' : `${months} of 12 months`;
