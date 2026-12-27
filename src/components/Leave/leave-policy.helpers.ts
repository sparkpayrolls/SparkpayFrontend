import {
  EmploymentType,
  LeavePolicy,
  LeavePolicyRules,
  LeaveType,
} from 'src/api/types';

/** Limits the API also checks (M04-01). */
export const LEAVE_LIMITS = {
  nameMax: 60,
  daysPerYearMax: 366,
  noticeDaysMax: 365,
  serviceMonthsMax: 120,
  carryOverExpiryMonthsMax: 24,
} as const;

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
});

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
  };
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
