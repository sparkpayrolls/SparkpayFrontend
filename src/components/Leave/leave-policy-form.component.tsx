import { FormEvent, ReactNode, useEffect, useState } from 'react';
import { $api } from 'src/api';
import {
  CoverAsk,
  Employee,
  EmploymentType,
  LeavePolicyDescription,
  LeavePolicyRules,
} from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { Button } from '@/components/Button/Button.component';
import { EMPLOYMENT_TYPE_OPTIONS } from '@/components/EmploymentProfile/employment-profile.helpers';
import { FormError } from '@/components/Shared/form-error.component';
import {
  canDescribe,
  EMPTY_FORM,
  formFromPolicy,
  LEAVE_TYPE_OPTIONS,
  LeavePolicyForm as FormState,
  LeavePolicyFormErrors,
  rulesFromForm,
  validateForm,
  WHO_OPTIONS,
  WhoChoice,
  whoChoiceOf,
} from './leave-policy.helpers';
import { Dropdown, Switch } from '@/components/Controls';

type Props = {
  /** The policy being changed; empty for a new one. */
  policy?: LeavePolicyRules & { description?: LeavePolicyDescription };
  onSave: (_rules: LeavePolicyRules) => Promise<void>;
  onCancel: () => void;
};

const daysWord = (text: string) =>
  `${text || 0} ${Number(text) === 1 ? 'day' : 'days'}`;

/** One rule that is on or off, with what it means under its name. */
const Toggle = ({
  label,
  hint,
  checked,
  onChange,
  children,
}: {
  label: string;
  hint: string;
  checked: boolean;
  onChange(_on: boolean): void;
  children?: ReactNode;
}) => (
  <div className="leave-toggle">
    <div className="leave-toggle__row">
      <div>
        <p className="leave-toggle__label">{label}</p>
        <p className="leave__hint">{hint}</p>
      </div>
      <Switch checked={checked} label={label} onChange={onChange} />
    </div>
    {checked && children && (
      <div className="leave-toggle__more">{children}</div>
    )}
  </div>
);

/** Create or change one leave policy (M04-01, rebuilt in M04-07). */
export const LeavePolicyForm = ({ policy, onSave, onCancel }: Props) => {
  const [form, setForm] = useState<FormState>(
    policy ? formFromPolicy(policy) : EMPTY_FORM,
  );
  const [errors, setErrors] = useState<LeavePolicyFormErrors>({});
  const [failure, setFailure] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);
  const [employees, setEmployees] = useState<Employee[] | null>(null);
  const [words, setWords] = useState<LeavePolicyDescription | null>(
    policy?.description ?? null,
  );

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

  // "What staff will read": the server's words for the form as it is now
  const describeKey = canDescribe(form)
    ? JSON.stringify(rulesFromForm({ ...form, name: form.name || 'Policy' }))
    : null;
  useEffect(() => {
    if (!describeKey) return undefined;
    let current = true;
    const timer = setTimeout(() => {
      Promise.resolve()
        .then(() => $api.leave.describePolicy(JSON.parse(describeKey)))
        .then((answer) => current && setWords(answer.description))
        // extra help: the last words stay when this fails
        .catch(() => {});
    }, 400);

    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [describeKey]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((now) => ({ ...now, [key]: value }));
  const toggle = <T extends string>(values: T[], value: T) =>
    values.includes(value)
      ? values.filter((one) => one !== value)
      : [...values, value];

  const chooseWho = (choice: WhoChoice) => {
    if (choice === 'mixed') return;
    setForm((now) => ({
      ...now,
      whoGender:
        choice === 'women' || choice === 'men' ? choice : 'everyone',
      scope: choice === 'groups' || choice === 'named' ? choice : 'all',
    }));
  };
  const who = whoChoiceOf(form);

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
      // on success the page closes the form
      setFailure(error);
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
  const moves = Number(form.carryOverDays) > 0;
  const documentHint =
    form.documentNeed === 'required'
      ? Number(form.documentAfterDays) > 0
        ? `Only when the leave is longer than ${daysWord(
            form.documentAfterDays,
          )}`
        : 'Every time they ask'
      : 'Staff can still add one if they want';

  return (
    <div className="leave-policy-form">
      <form className="leave-policy-form__main" onSubmit={onSubmit} noValidate>
        <h1 className="leave__title leave-policy-form__heading">
          {policy ? `Edit ${policy.name.toLowerCase()}` : 'New leave policy'}
        </h1>

        <section className="leave-box" aria-label="The basics">
          <h2 className="leave-box__title">The basics</h2>
          <div className="leave-box__grid">
            {field('name', 'Name', undefined, 'text')}
            <Dropdown
              size="form"
              label="Type"
              value={form.type}
              options={LEAVE_TYPE_OPTIONS}
              onChange={(type) =>
                setForm((now) => ({
                  ...now,
                  type,
                  paid: type === 'unpaid' ? false : now.paid,
                }))
              }
            />
            <Dropdown
              size="form"
              label="Pay"
              value={!unpaid && form.paid ? 'paid' : 'unpaid'}
              disabled={unpaid}
              options={[
                { value: 'paid', label: 'Paid as normal' },
                { value: 'unpaid', label: 'Unpaid' },
              ]}
              onChange={(value) => set('paid', value === 'paid')}
            />
            <Dropdown
              size="form"
              label="Who can take it"
              value={who}
              options={[
                ...WHO_OPTIONS,
                ...(who === 'mixed'
                  ? [{ value: 'mixed' as WhoChoice, label: 'Set under More rules' }]
                  : []),
              ]}
              onChange={chooseWho}
            />
          </div>
          {(unpaid || !form.paid) && (
            <p className="leave__hint">
              This is only recorded for now. Pay does not change until unpaid
              leave in pay is switched on.
            </p>
          )}
          {form.whoGender !== 'everyone' && (
            <p className="leave__hint">
              People with no gender set in their employment details are not
              covered. Nobody is guessed from their name.
            </p>
          )}
          {form.scope === 'groups' && (
            <div className="leave-box__grid">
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
              <fieldset className="leave__group">
                <legend className="leave__hint">
                  Employment types (leave all unticked for any type)
                </legend>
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
              </fieldset>
            </div>
          )}
          {form.scope === 'named' && (
            <fieldset className="leave__group">
              <legend className="leave__hint">Chosen people</legend>
              {employees === null && <p role="status">Loading employees</p>}
              {employees?.map((employee) => (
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
            </fieldset>
          )}
          {errors.scope && (
            <span className="text__danger">{errors.scope}</span>
          )}
        </section>

        <section className="leave-box" aria-label="Days">
          <h2 className="leave-box__title">Days</h2>
          <div className="leave-box__grid">
            {field('daysPerYear', 'Days a year', 'Whole or half days.', 'decimal')}
            <Dropdown
              size="form"
              label="How they are earned"
              value={form.earning}
              options={[
                { value: 'upfront', label: 'All at the start of the year' },
                { value: 'monthly', label: 'A share each month' },
              ]}
              onChange={(value) => set('earning', value as FormState['earning'])}
            />
            <Dropdown
              size="form"
              label="Unused days"
              value={moves ? 'move' : 'end'}
              options={[
                { value: 'end', label: 'End with the year' },
                { value: 'move', label: 'Move to next year' },
              ]}
              onChange={(value) =>
                set('carryOverDays', value === 'move' ? '1' : '0')
              }
            />
            <Dropdown
              size="form"
              label="Days that count"
              value={form.countDays}
              options={[
                { value: 'working', label: 'Work days only' },
                { value: 'calendar', label: 'Every day' },
              ]}
              onChange={(value) =>
                set('countDays', value as FormState['countDays'])
              }
            />
            {moves &&
              field(
                'carryOverDays',
                'Days that can move to next year',
                'Whole or half days.',
                'decimal',
              )}
            {moves &&
              field(
                'carryOverExpiryMonths',
                'Carried days end after (months)',
                'Leave empty if they do not end.',
              )}
          </div>
          {errors.carryOverDays && !moves && (
            <span className="text__danger">{errors.carryOverDays}</span>
          )}
        </section>

        <section className="leave-box" aria-label="Asking for it">
          <h2 className="leave-box__title">Asking for it</h2>
          <Toggle
            label="Needs approval"
            hint="Line manager first, then HR"
            checked={form.needsApproval}
            onChange={(on) => set('needsApproval', on)}
          />
          {form.needsApproval && (
            <Toggle
              label="Remind the approver"
              hint={`Send a reminder after ${
                form.remindAfterHours || 24
              } hours with no answer`}
              checked={form.remind}
              onChange={(on) => set('remind', on)}
            >
              {field(
                'remindAfterHours',
                'Hours with no answer',
                'At most one reminder a day, three for each step.',
              )}
            </Toggle>
          )}
          <Toggle
            label="Ask who will cover"
            hint="The employee picks a colleague"
            checked={form.askCover !== 'no'}
            onChange={(on) => set('askCover', on ? 'optional' : 'no')}
          >
            <Dropdown
              size="form"
              label="Cover person"
              value={form.askCover}
              options={[
                { value: 'optional', label: 'They may choose one' },
                { value: 'required', label: 'They must choose one' },
              ]}
              onChange={(value) => set('askCover', value as CoverAsk)}
            />
          </Toggle>
          <Toggle
            label="Ask for a document"
            hint={documentHint}
            checked={form.documentNeed === 'required'}
            onChange={(on) => set('documentNeed', on ? 'required' : 'optional')}
          >
            {field(
              'documentAfterDays',
              'Needed when the leave is longer than (days)',
              '0 means every time.',
            )}
          </Toggle>
          {form.documentNeed === 'required' && (
            <Toggle
              label="Let them add the document later"
              hint={`Within ${form.laterWorkDays || 0} work days of coming back`}
              checked={form.allowLater}
              onChange={(on) => set('allowLater', on)}
            >
              {field(
                'laterWorkDays',
                'Work days after they are back',
                '0 means by the day they are back.',
              )}
            </Toggle>
          )}
          <Toggle
            label="Allow half days"
            hint="Morning or afternoon"
            checked={form.halfDays}
            onChange={(on) => set('halfDays', on)}
          />
          <Toggle
            label="Allow more days than they have left"
            hint="The balance goes below zero"
            checked={form.allowBelowZero}
            onChange={(on) => set('allowBelowZero', on)}
          >
            {field(
              'belowZeroLimit',
              'Days below zero allowed',
              'Whole or half days.',
              'decimal',
            )}
          </Toggle>
        </section>

        <details className="leave-box leave-box__more">
          <summary className="leave-box__title">More rules</summary>
          <div className="leave-box__grid">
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
            <Dropdown
              size="form"
              label="Gender"
              value={form.whoGender}
              options={[
                { value: 'everyone', label: 'Everyone' },
                { value: 'women', label: 'Women only' },
                { value: 'men', label: 'Men only' },
              ]}
              onChange={(value) =>
                set('whoGender', value as FormState['whoGender'])
              }
            />
            <Dropdown
              size="form"
              label="Staff it is for"
              value={form.scope}
              options={[
                { value: 'all', label: 'All staff' },
                {
                  value: 'groups',
                  label: 'By department, location or employment type',
                },
                { value: 'named', label: 'Chosen people' },
              ]}
              onChange={(value) => set('scope', value as FormState['scope'])}
            />
          </div>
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
              For example, someone who joins on 1 April with 20 days a year
              gets 15 days that year.
            </p>
          )}
        </details>

        <FormError error={failure} title="Policy not saved" />
        <div className="leave-policy-form__actions">
          <Button label="Cancel" onClick={onCancel} disabled={saving} />
          <Button
            label="Save policy"
            type="submit"
            primary
            showSpinner={saving}
            disabled={saving}
          />
        </div>
      </form>

      <aside className="leave-read" aria-label="What staff will read">
        <h2 className="leave-read__title">What staff will read</h2>
        {!words && (
          <p className="leave__hint">
            Fill in the name and the days to see the words staff will read.
          </p>
        )}
        {words?.about && <p>{words.about}</p>}
        {words?.rules.map((rule) => (
          <p key={rule}>{rule}</p>
        ))}
      </aside>
    </div>
  );
};
