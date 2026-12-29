import { LeavePolicy, LeavePolicyRules } from 'src/api/types';
import {
  appliesToLabel,
  QUIET_RULES,
  EMPTY_FORM,
  formFromPolicy,
  newSuggestions,
  rulesFromForm,
  validateForm,
} from './leave-policy.helpers';

const rules: LeavePolicyRules = {
  name: 'Annual leave',
  type: 'annual',
  paid: true,
  daysPerYear: 20,
  earning: 'upfront',
  newJoiners: 'prorate',
  carryOver: { maxDays: 5, expiresAfterMonths: 3 },
  countDays: 'working',
  minNoticeDays: 14,
  maxConsecutiveDays: null,
  halfDays: true,
  needsApproval: true,
  minServiceMonths: 0,
  appliesTo: {
    scope: 'all',
    departments: [],
    locations: [],
    employmentTypes: [],
    employeeIds: [],
  },
};

describe('leave policy form (M04-01)', () => {
  it('round-trips a policy through the form unchanged', () => {
    expect(rulesFromForm(formFromPolicy(rules))).toEqual({
      ...rules,
      // M04-07: a policy saved before it reads as the quiet rules
      ...QUIET_RULES,
    });
  });

  it('asks for a name and the days', () => {
    expect(validateForm(EMPTY_FORM)).toEqual({
      name: 'Enter a name.',
      daysPerYear: 'Enter whole or half days, up to 366.',
    });
  });

  it('takes half days but not other fractions', () => {
    const form = { ...EMPTY_FORM, name: 'Annual', daysPerYear: '12.5' };
    expect(validateForm(form)).toEqual({});
    expect(validateForm({ ...form, daysPerYear: '12.3' })).toHaveProperty(
      'daysPerYear',
    );
  });

  it('keeps carry-over and the longest request within the year', () => {
    const form = {
      ...EMPTY_FORM,
      name: 'Annual',
      daysPerYear: '10',
      carryOverDays: '11',
      maxConsecutiveDays: '12',
    };
    expect(validateForm(form)).toEqual({
      carryOverDays: 'This cannot be more than the days per year.',
      maxConsecutiveDays: 'This cannot be more than the days per year.',
    });
  });

  it('needs a group or a person for those choices', () => {
    const form = { ...EMPTY_FORM, name: 'Annual', daysPerYear: '10' };
    expect(validateForm({ ...form, scope: 'groups' }).scope).toBe(
      'Choose at least one department, location or employment type.',
    );
    expect(validateForm({ ...form, scope: 'named' }).scope).toBe(
      'Choose at least one person.',
    );
  });

  it('sends lists from comma-separated text, and only for the scope chosen', () => {
    const sent = rulesFromForm({
      ...EMPTY_FORM,
      name: ' Finance ',
      daysPerYear: '10',
      scope: 'groups',
      departments: 'Finance, , Sales ',
      employeeIds: ['someone'],
    });
    expect(sent.name).toBe('Finance');
    expect(sent.appliesTo).toEqual({
      scope: 'groups',
      departments: ['Finance', 'Sales'],
      locations: [],
      employmentTypes: [],
      employeeIds: [],
    });
  });

  it('never sends unpaid leave as paid, and drops an expiry with no carry-over', () => {
    const sent = rulesFromForm({
      ...EMPTY_FORM,
      name: 'Unpaid',
      type: 'unpaid',
      paid: true,
      daysPerYear: '30',
      carryOverDays: '0',
      carryOverExpiryMonths: '3',
    });
    expect(sent.paid).toBe(false);
    expect(sent.carryOver).toEqual({ maxDays: 0, expiresAfterMonths: null });
  });

  it('describes who a policy is for', () => {
    expect(appliesToLabel(rules)).toBe('Everyone');
    expect(
      appliesToLabel({
        ...rules,
        appliesTo: {
          ...rules.appliesTo,
          scope: 'groups',
          departments: ['Finance'],
          employmentTypes: ['full_time'],
        },
      }),
    ).toBe('Finance, full time');
    expect(
      appliesToLabel({
        ...rules,
        appliesTo: { ...rules.appliesTo, scope: 'named', employeeIds: ['a'] },
      }),
    ).toBe('1 person');
  });

  it('offers only suggestions the company does not have yet', () => {
    const have = { ...rules, id: 'p1', status: 'active' } as LeavePolicy;
    const sick = { ...rules, name: 'Sick leave', type: 'sick' as const };
    expect(newSuggestions([rules, sick], [have])).toEqual([sick]);
    expect(
      newSuggestions([rules], [{ ...have, status: 'archived' }]),
    ).toEqual([rules]);
  });
});
