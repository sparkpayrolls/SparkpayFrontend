import {
  CoverAsk,
  DocumentNeed,
  EmploymentType,
  LeavePolicy,
  LeavePolicyRules,
  LeaveType,
  WhoGender,
} from 'src/api/types';

/** Limits the API also checks (M04-01). */
export const LEAVE_LIMITS = {
  nameMax: 60,
  daysPerYearMax: 366,
  noticeDaysMax: 365,
  serviceMonthsMax: 120,
  carryOverExpiryMonthsMax: 24,
  // M04-07
  documentAfterDaysMax: 366,
  laterWorkDaysMax: 30,
  remindAfterHoursMax: 168,
  belowZeroLimitMax: 366,
} as const;

/** What a policy left out of M04-07 reads as: nobody's leave changes. */
export const QUIET_RULES = {
  whoGender: 'everyone' as WhoGender,
  askCover: 'no' as CoverAsk,
  document: {
    need: 'optional' as DocumentNeed,
    afterDays: 0,
    allowLater: false,
    laterWorkDays: 2,
  },
  remindAfterHours: null as number | null,
  allowBelowZero: false,
  belowZeroLimit: null as number | null,
};

/** The one "Who can take it" choice on the form. */
export type WhoChoice = 'all' | 'women' | 'men' | 'groups' | 'named' | 'mixed';

export const WHO_OPTIONS: { value: WhoChoice; label: string }[] = [
  { value: 'all', label: 'Everyone' },
  { value: 'women', label: 'Women only' },
  { value: 'men', label: 'Men only' },
  { value: 'groups', label: 'Some departments' },
  { value: 'named', label: 'Chosen people' },
];

/** A policy narrowed by gender and by group shows its own choice. */
export const whoChoiceOf = (form: {
  whoGender: WhoGender;
  scope: LeavePolicyRules['appliesTo']['scope'];
}): WhoChoice => {
  if (form.whoGender === 'everyone') return form.scope;
  if (form.scope === 'all') return form.whoGender;

  return 'mixed';
};

export const LEAVE_TYPE_OPTIONS: { value: LeaveType; label: string }[] = [
  { value: 'annual', label: 'Annual' },
  { value: 'sick', label: 'Sick' },
  { value: 'maternity', label: 'Maternity' },
  { value: 'paternity', label: 'Paternity' },
  { value: 'compassionate', label: 'Compassionate' },
  { value: 'study', label: 'Study' },
  { value: 'unpaid', label: 'Unpaid' },
  { value: 'custom', label: 'Other' },
];

export const leaveTypeLabel = (type: LeaveType) =>
  LEAVE_TYPE_OPTIONS.find((option) => option.value === type)?.label || type;

export const daysLabel = (days: number) =>
  days === 1 ? '1 day' : `${days} days`;

/** "Everyone", "Finance, Lagos" or "3 people". */
export const appliesToLabel = ({ appliesTo }: LeavePolicyRules) => {
  if (appliesTo.scope === 'all') return 'Everyone';
  if (appliesTo.scope === 'named') {
    const count = appliesTo.employeeIds.length;
    return count === 1 ? '1 person' : `${count} people`;
  }

  return [
    ...appliesTo.departments,
    ...appliesTo.locations,
    ...appliesTo.employmentTypes.map((type) => type.replace('_', ' ')),
  ].join(', ');
};

/** What the form edits: numbers as typed, lists as comma-separated text. */
export type LeavePolicyForm = {
  name: string;
  type: LeaveType;
  paid: boolean;
  daysPerYear: string;
  earning: LeavePolicyRules['earning'];
  newJoiners: LeavePolicyRules['newJoiners'];
  carryOverDays: string;
  carryOverExpiryMonths: string;
  countDays: LeavePolicyRules['countDays'];
  minNoticeDays: string;
  maxConsecutiveDays: string;
  halfDays: boolean;
  needsApproval: boolean;
  minServiceMonths: string;
  scope: LeavePolicyRules['appliesTo']['scope'];
  departments: string;
  locations: string;
  employmentTypes: EmploymentType[];
  employeeIds: string[];
  // M04-07
  whoGender: WhoGender;
  askCover: CoverAsk;
  documentNeed: DocumentNeed;
  documentAfterDays: string;
  allowLater: boolean;
  laterWorkDays: string;
  remind: boolean;
  remindAfterHours: string;
  allowBelowZero: boolean;
  belowZeroLimit: string;
};

export type LeavePolicyFormErrors = Partial<
  Record<keyof LeavePolicyForm, string>
>;

export const EMPTY_FORM: LeavePolicyForm = {
  name: '',
  type: 'annual',
  paid: true,
  daysPerYear: '',
  earning: 'upfront',
  newJoiners: 'prorate',
  carryOverDays: '0',
  carryOverExpiryMonths: '',
  countDays: 'working',
  minNoticeDays: '0',
  maxConsecutiveDays: '',
  halfDays: true,
  needsApproval: true,
  minServiceMonths: '0',
  scope: 'all',
  departments: '',
  locations: '',
  employmentTypes: [],
  employeeIds: [],
  whoGender: 'everyone',
  askCover: 'no',
  documentNeed: 'optional',
  documentAfterDays: '0',
  allowLater: false,
  laterWorkDays: '2',
  // a new policy reminds the approver after a day
  remind: true,
  remindAfterHours: '24',
  allowBelowZero: false,
  belowZeroLimit: '',
};

export const formFromPolicy = (policy: LeavePolicyRules): LeavePolicyForm => ({
  name: policy.name,
  type: policy.type,
  paid: policy.paid,
  daysPerYear: String(policy.daysPerYear),
  earning: policy.earning,
  newJoiners: policy.newJoiners,
  carryOverDays: String(policy.carryOver.maxDays),
  carryOverExpiryMonths:
    policy.carryOver.expiresAfterMonths === null
      ? ''
      : String(policy.carryOver.expiresAfterMonths),
  countDays: policy.countDays,
  minNoticeDays: String(policy.minNoticeDays),
  maxConsecutiveDays:
    policy.maxConsecutiveDays === null ? '' : String(policy.maxConsecutiveDays),
  halfDays: policy.halfDays,
  needsApproval: policy.needsApproval,
  minServiceMonths: String(policy.minServiceMonths),
  scope: policy.appliesTo.scope,
  departments: policy.appliesTo.departments.join(', '),
  locations: policy.appliesTo.locations.join(', '),
  employmentTypes: [...policy.appliesTo.employmentTypes],
  employeeIds: [...policy.appliesTo.employeeIds],
  ...newRulesForm(policy),
});

/** The M04-07 rules of a policy saved before them read as the quiet ones. */
const newRulesForm = (policy: LeavePolicyRules) => {
  const document = policy.document ?? QUIET_RULES.document;
  const hours = policy.remindAfterHours ?? null;

  return {
    whoGender: policy.whoGender ?? QUIET_RULES.whoGender,
    askCover: policy.askCover ?? QUIET_RULES.askCover,
    documentNeed: document.need,
    documentAfterDays: String(document.afterDays ?? 0),
    allowLater: !!document.allowLater,
    laterWorkDays: String(document.laterWorkDays ?? 2),
    remind: hours !== null,
    remindAfterHours: String(hours ?? 24),
    allowBelowZero: !!policy.allowBelowZero,
    belowZeroLimit:
      policy.belowZeroLimit === null || policy.belowZeroLimit === undefined
        ? ''
        : String(policy.belowZeroLimit),
  };
};

const list = (text: string) =>
  text
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

const isHalfStep = (value: number) => Number.isInteger(value * 2);
const NUMBER = /^\d+(\.\d+)?$/;
const WHOLE = /^\d+$/;

/** Errors by field; empty when the form can be sent. */
export const validateForm = (form: LeavePolicyForm): LeavePolicyFormErrors => {
  const errors: LeavePolicyFormErrors = {};
  const name = form.name.trim();
  if (!name) errors.name = 'Enter a name.';
  else if (name.length > LEAVE_LIMITS.nameMax)
    errors.name = `Use ${LEAVE_LIMITS.nameMax} characters or fewer.`;

  const days = Number(form.daysPerYear);
  if (
    !NUMBER.test(form.daysPerYear.trim()) ||
    days <= 0 ||
    days > LEAVE_LIMITS.daysPerYearMax ||
    !isHalfStep(days)
  ) {
    errors.daysPerYear = `Enter whole or half days, up to ${LEAVE_LIMITS.daysPerYearMax}.`;
  }

  const carry = Number(form.carryOverDays || '0');
  if (
    !NUMBER.test((form.carryOverDays || '0').trim()) ||
    !isHalfStep(carry)
  ) {
    errors.carryOverDays = 'Enter whole or half days.';
  } else if (!errors.daysPerYear && carry > days) {
    errors.carryOverDays = 'This cannot be more than the days per year.';
  }
  const expiry = form.carryOverExpiryMonths.trim();
  if (
    expiry &&
    (!WHOLE.test(expiry) ||
      Number(expiry) < 1 ||
      Number(expiry) > LEAVE_LIMITS.carryOverExpiryMonthsMax)
  ) {
    errors.carryOverExpiryMonths = `Enter 1 to ${LEAVE_LIMITS.carryOverExpiryMonthsMax} months, or leave it empty.`;
  }

  const notice = form.minNoticeDays.trim() || '0';
  if (!WHOLE.test(notice) || Number(notice) > LEAVE_LIMITS.noticeDaysMax) {
    errors.minNoticeDays = `Enter 0 to ${LEAVE_LIMITS.noticeDaysMax} days.`;
  }
  const longest = form.maxConsecutiveDays.trim();
  if (longest) {
    if (!WHOLE.test(longest) || Number(longest) < 1) {
      errors.maxConsecutiveDays = 'Enter whole days, or leave it empty.';
    } else if (!errors.daysPerYear && Number(longest) > days) {
      errors.maxConsecutiveDays =
        'This cannot be more than the days per year.';
    }
  }
  const service = form.minServiceMonths.trim() || '0';
  if (
    !WHOLE.test(service) ||
    Number(service) > LEAVE_LIMITS.serviceMonthsMax
  ) {
    errors.minServiceMonths = `Enter 0 to ${LEAVE_LIMITS.serviceMonthsMax} months.`;
  }

  if (
    form.scope === 'groups' &&
    !list(form.departments).length &&
    !list(form.locations).length &&
    !form.employmentTypes.length
  ) {
    errors.scope =
      'Choose at least one department, location or employment type.';
  }
  if (form.scope === 'named' && !form.employeeIds.length) {
    errors.scope = 'Choose at least one person.';
  }

  if (form.documentNeed === 'required') {
    const after = form.documentAfterDays.trim() || '0';
    if (
      !WHOLE.test(after) ||
      Number(after) > LEAVE_LIMITS.documentAfterDaysMax
    ) {
      errors.documentAfterDays = `Enter 0 to ${LEAVE_LIMITS.documentAfterDaysMax} days. 0 means always.`;
    }
    const later = form.laterWorkDays.trim() || '0';
    if (
      form.allowLater &&
      (!WHOLE.test(later) || Number(later) > LEAVE_LIMITS.laterWorkDaysMax)
    ) {
      errors.laterWorkDays = `Enter 0 to ${LEAVE_LIMITS.laterWorkDaysMax} work days.`;
    }
  }
  if (form.remind) {
    const hours = form.remindAfterHours.trim();
    if (
      !WHOLE.test(hours) ||
      Number(hours) < 1 ||
      Number(hours) > LEAVE_LIMITS.remindAfterHoursMax
    ) {
      errors.remindAfterHours = `Enter 1 to ${LEAVE_LIMITS.remindAfterHoursMax} hours.`;
    }
  }
  if (form.allowBelowZero) {
    const limit = form.belowZeroLimit.trim();
    if (!limit) {
      errors.belowZeroLimit = 'Set how many days below zero are allowed.';
    } else if (
      !NUMBER.test(limit) ||
      Number(limit) < 0.5 ||
      Number(limit) > LEAVE_LIMITS.belowZeroLimitMax ||
      !isHalfStep(Number(limit))
    ) {
      errors.belowZeroLimit = `Enter whole or half days, up to ${LEAVE_LIMITS.belowZeroLimitMax}.`;
    }
  }

  return errors;
};

/** The body the API takes. Call after validateForm finds nothing. */
export const rulesFromForm = (form: LeavePolicyForm): LeavePolicyRules => {
  const carryOverDays = Number(form.carryOverDays || '0');
  const expiry = form.carryOverExpiryMonths.trim();

  return {
    name: form.name.trim(),
    type: form.type,
    paid: form.type === 'unpaid' ? false : form.paid,
    daysPerYear: Number(form.daysPerYear),
    earning: form.earning,
    newJoiners: form.newJoiners,
    carryOver: {
      maxDays: carryOverDays,
      expiresAfterMonths: carryOverDays && expiry ? Number(expiry) : null,
    },
    countDays: form.countDays,
    minNoticeDays: Number(form.minNoticeDays || '0'),
    maxConsecutiveDays: form.maxConsecutiveDays.trim()
      ? Number(form.maxConsecutiveDays)
      : null,
    halfDays: form.halfDays,
    needsApproval: form.needsApproval,
    minServiceMonths: Number(form.minServiceMonths || '0'),
    appliesTo: {
      scope: form.scope,
      departments: form.scope === 'groups' ? list(form.departments) : [],
      locations: form.scope === 'groups' ? list(form.locations) : [],
      employmentTypes: form.scope === 'groups' ? form.employmentTypes : [],
      employeeIds: form.scope === 'named' ? form.employeeIds : [],
    },
    whoGender: form.whoGender,
    askCover: form.askCover,
    // kept as typed even when optional, so turning "required" back on keeps them
    document: {
      need: form.documentNeed,
      afterDays: wholeOr(form.documentAfterDays, 0),
      allowLater: form.allowLater,
      laterWorkDays: wholeOr(form.laterWorkDays, 2),
    },
    remindAfterHours: form.remind ? Number(form.remindAfterHours) : null,
    allowBelowZero: form.allowBelowZero,
    belowZeroLimit: form.allowBelowZero ? Number(form.belowZeroLimit) : null,
  };
};

const wholeOr = (text: string, fallback: number) =>
  WHOLE.test(text.trim()) ? Number(text.trim()) : fallback;

/** Enough of the form to ask the server for its words. */
export const canDescribe = (form: LeavePolicyForm) => {
  const errors = validateForm({ ...form, name: form.name.trim() || 'Policy' });

  return Object.keys(errors).length === 0;
};

/** Suggestions whose name is not already an active policy. */
export const newSuggestions = (
  suggestions: LeavePolicyRules[],
  policies: LeavePolicy[],
) => {
  const taken = new Set(
    policies
      .filter((policy) => policy.status === 'active')
      .map((policy) => policy.name.toLowerCase()),
  );

  return suggestions.filter(
    (suggestion) => !taken.has(suggestion.name.toLowerCase()),
  );
};
