import { FormEvent, useEffect, useState } from 'react';
import { $api } from 'src/api';
import { Employee, EmploymentType, LeavePolicyRules } from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { Button } from '@/components/Button/Button.component';
import { EMPLOYMENT_TYPE_OPTIONS } from '@/components/EmploymentProfile/employment-profile.helpers';
import { FormError } from '@/components/Shared/form-error.component';
import {
  EMPTY_FORM,
  formFromPolicy,
  LEAVE_TYPE_OPTIONS,
  LeavePolicyForm as FormState,
  LeavePolicyFormErrors,
  rulesFromForm,
  validateForm,
} from './leave-policy.helpers';

type Props = {
  /** The policy being changed; empty for a new one. */
  policy?: LeavePolicyRules;
  onSave: (_rules: LeavePolicyRules) => Promise<void>;
  onCancel: () => void;
};

/** Create or change one leave policy (M04-01). */
export const LeavePolicyForm = ({ policy, onSave, onCancel }: Props) => {
  const [form, setForm] = useState<FormState>(
    policy ? formFromPolicy(policy) : EMPTY_FORM,
  );
  const [errors, setErrors] = useState<LeavePolicyFormErrors>({});
  const [failure, setFailure] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);
  const [employees, setEmployees] = useState<Employee[] | null>(null);

  const needsEmployees = form.scope === 'named' && employees === null;
  useEffect(() => {
    if (!needsEmployees) return undefined;
    let current = true;
    $api.employee
      .getEmployees({ all: true })
      .then((res) => current && setEmployees(res.data))
      .catch((error) => {
        if (!current) return;
        setEmployees([]);
        notifyError(error, 'Employees not loaded');
      });

    return () => {
      current = false;
    };
  }, [needsEmployees]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((now) => ({ ...now, [key]: value }));
  const toggle = <T extends string>(values: T[], value: T) =>
    values.includes(value)
      ? values.filter((one) => one !== value)
      : [...values, value];

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const found = validateForm(form);
    setErrors(found);
    setFailure(null);
    if (Object.keys(found).length) return;
    setSaving(true);
    try {
      await onSave(rulesFromForm(form));
    } catch (error) {
      setFailure(error);
    } finally {
      setSaving(false);
    }
  };

  const field = (
    key: keyof FormState,
    label: string,
    hint?: string,
    inputMode: 'decimal' | 'numeric' | 'text' = 'numeric',
  ) => (
    <label className="leave__field">
      {label}
      {hint && <span className="leave__hint">{hint}</span>}
      <input
        name={key}
        inputMode={inputMode}
        value={form[key] as string}
        aria-invalid={!!errors[key]}
        onChange={(e) => set(key, e.target.value as never)}
      />
      {errors[key] && <span className="text__danger">{errors[key]}</span>}
    </label>
  );

  const unpaid = form.type === 'unpaid';

  return (
    <form className="leave__card leave__form" onSubmit={onSubmit} noValidate>
      <h2 className="leave__title">
        {policy ? `Change ${policy.name}` : 'New leave policy'}
      </h2>
      {field('name', 'Name', undefined, 'text')}
      <label className="leave__field">
        Type of leave
        <select
          name="type"
          value={form.type}
          onChange={(e) => set('type', e.target.value as FormState['type'])}
        >
          {LEAVE_TYPE_OPTIONS.map(({ value, label }) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label className="leave__choice">
        <input
          type="checkbox"
          name="paid"
          checked={!unpaid && form.paid}
          disabled={unpaid}
          onChange={(e) => set('paid', e.target.checked)}
        />
        Paid leave
      </label>
      {(unpaid || !form.paid) && (
        <p className="leave__hint">
          This is only recorded for now. Pay does not change until unpaid
          leave in pay is switched on.
        </p>
      )}
      {field(
        'daysPerYear',
        'Days a year',
        'Whole or half days.',
        'decimal',
      )}
      <fieldset className="leave__group">
        <legend className="text__label">How the days are given</legend>
        <label className="leave__choice">
          <input
            type="radio"
            name="earning"
            checked={form.earning === 'upfront'}
            onChange={() => set('earning', 'upfront')}
          />
          All at the start of the year
        </label>
        <label className="leave__choice">
          <input
            type="radio"
            name="earning"
            checked={form.earning === 'monthly'}
            onChange={() => set('earning', 'monthly')}
          />
          A twelfth each month
        </label>
      </fieldset>
      <label className="leave__choice">
        <input
          type="checkbox"
          name="newJoiners"
          checked={form.newJoiners === 'prorate'}
          onChange={(e) =>
            set('newJoiners', e.target.checked ? 'prorate' : 'full')
          }
        />
        Fewer days for people who join during the year
      </label>
      {form.newJoiners === 'prorate' && (
        <p className="leave__hint">
          For example, someone who joins on 1 April with 20 days a year gets
          15 days that year.
        </p>
      )}
      <fieldset className="leave__group">
        <legend className="text__label">Which days a request uses</legend>
        <label className="leave__choice">
          <input
            type="radio"
            name="countDays"
            checked={form.countDays === 'working'}
            onChange={() => set('countDays', 'working')}
          />
          Working days only (weekends and company holidays are not counted)
        </label>
        <label className="leave__choice">
          <input
            type="radio"
            name="countDays"
            checked={form.countDays === 'calendar'}
            onChange={() => set('countDays', 'calendar')}
          />
          Every day, weekends and holidays included
        </label>
      </fieldset>
      {field(
        'carryOverDays',
        'Days that can move to next year',
        '0 means none.',
        'decimal',
      )}
      {Number(form.carryOverDays) > 0 &&
        field(
          'carryOverExpiryMonths',
          'Carried days end after (months)',
          'Leave empty if they do not end.',
        )}
      {field(
        'minNoticeDays',
        'Notice needed (days)',
        'Days between asking and the first day off.',
      )}
      {field(
        'maxConsecutiveDays',
        'Longest single request (days)',
        'Leave empty for no limit.',
      )}
      {field(
        'minServiceMonths',
        'Months of service before it can be used',
        'Counted from the start date in staff records. 0 means no wait.',
      )}
      <label className="leave__choice">
        <input
          type="checkbox"
          name="halfDays"
          checked={form.halfDays}
          onChange={(e) => set('halfDays', e.target.checked)}
        />
        Half days allowed
      </label>
      <label className="leave__choice">
        <input
          type="checkbox"
          name="needsApproval"
          checked={form.needsApproval}
          onChange={(e) => set('needsApproval', e.target.checked)}
        />
        Needs approval (line manager, then HR)
      </label>
      <fieldset className="leave__group">
        <legend className="text__label">Who it is for</legend>
        <label className="leave__choice">
          <input
            type="radio"
            name="scope"
            checked={form.scope === 'all'}
            onChange={() => set('scope', 'all')}
          />
          Everyone
        </label>
        <label className="leave__choice">
          <input
            type="radio"
            name="scope"
            checked={form.scope === 'groups'}
            onChange={() => set('scope', 'groups')}
          />
          By department, location or employment type
        </label>
        <label className="leave__choice">
          <input
            type="radio"
            name="scope"
            checked={form.scope === 'named'}
            onChange={() => set('scope', 'named')}
          />
          Chosen people
        </label>
        {form.scope === 'groups' && (
          <>
            {field(
              'departments',
              'Departments',
              'Separate with commas. Leave empty for any department.',
              'text',
            )}
            {field(
              'locations',
              'Locations',
              'Separate with commas. Leave empty for any location.',
              'text',
            )}
            <p className="leave__hint">
              Employment types (leave all unticked for any type)
            </p>
            {EMPLOYMENT_TYPE_OPTIONS.map(({ value, label }) => (
              <label key={value} className="leave__choice">
                <input
                  type="checkbox"
                  checked={form.employmentTypes.includes(value)}
                  onChange={() =>
                    set(
                      'employmentTypes',
                      toggle<EmploymentType>(form.employmentTypes, value),
                    )
                  }
                />
                {label}
              </label>
            ))}
          </>
        )}
        {form.scope === 'named' && employees === null && (
          <p>Loading employees...</p>
        )}
        {form.scope === 'named' &&
          employees?.map((employee) => (
            <label key={employee.id} className="leave__choice">
              <input
                type="checkbox"
                checked={form.employeeIds.includes(employee.id)}
                onChange={() =>
                  set('employeeIds', toggle(form.employeeIds, employee.id))
                }
              />
              {employee.firstname} {employee.lastname}
            </label>
          ))}
        {errors.scope && <span className="text__danger">{errors.scope}</span>}
      </fieldset>
      <FormError error={failure} title="Policy not saved" />
      <div className="leave__actions">
        <Button
          label="Save"
          type="submit"
          primary
          showSpinner={saving}
          disabled={saving}
        />
        <Button label="Cancel" onClick={onCancel} disabled={saving} />
      </div>
    </form>
  );
};
