import { FormEvent, useState } from 'react';
import {
  ClaimAppliesTo,
  ClaimBasis,
  ClaimDayRule,
  ClaimType,
  ClaimTypeInput,
} from 'src/api/types';
import { Options } from '@/components/AskHr/options.component';
import { Button } from '@/components/Button/Button.component';
import { EMPLOYMENT_TYPE_OPTIONS } from '@/components/EmploymentProfile/employment-profile.helpers';
import { HrChoice } from '@/components/HrPage/hr-page.component';
import { FormError } from '@/components/Shared/form-error.component';
import { PeoplePicker } from '@/components/UploadRequest/people-picker.component';
import {
  BASES,
  DAY_RULES,
  nairaText,
  toDecimal,
  toKobo,
  toList,
} from './claim.helpers';

type IClaimTypeForm = {
  /** the type to change; a new one is added when left out */
  type?: ClaimType;
  hasMonthlyHours: boolean;
  onSave: (_type: ClaimTypeInput & { basis: ClaimBasis }) => Promise<void>;
};

const RATE_LABELS: Record<ClaimBasis, string> = {
  hourly: 'Times the hourly rate',
  per_day: 'Amount a day (₦)',
  per_night: 'Amount a night (₦)',
  per_km: 'Amount a kilometre (₦)',
};
const MULTIPLIER_MAX = 10;

type Problems = Partial<Record<'rate' | 'cap' | 'who', string>>;

export const ClaimTypeForm = ({
  type,
  hasMonthlyHours,
  onSave,
}: IClaimTypeForm) => {
  const [name, setName] = useState(type?.name ?? '');
  const [basis, setBasis] = useState<ClaimBasis>(
    type?.basis ?? (hasMonthlyHours ? 'hourly' : 'per_day'),
  );
  const [rate, setRate] = useState(
    type?.basis === 'hourly'
      ? String(type.multiplier)
      : nairaText(type?.rateKobo ?? null),
  );
  const [days, setDays] = useState<ClaimDayRule>(type?.days ?? 'any');
  const [cap, setCap] = useState(nairaText(type?.monthlyCapKobo ?? null));
  const [taxable, setTaxable] = useState(type?.taxable ?? true);
  const [scope, setScope] = useState(type?.appliesTo.scope ?? 'all');
  const [departments, setDepartments] = useState(
    type?.appliesTo.departments.join(', ') ?? '',
  );
  const [locations, setLocations] = useState(
    type?.appliesTo.locations.join(', ') ?? '',
  );
  const [employmentTypes, setEmploymentTypes] = useState(
    type?.appliesTo.employmentTypes ?? [],
  );
  const [people, setPeople] = useState(
    (type?.people ?? []).map((person) => ({
      id: person.id,
      name: [person.firstname, person.lastname].filter(Boolean).join(' '),
    })),
  );
  const [problems, setProblems] = useState<Problems>({});
  const [failure, setFailure] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);
  const isHourly = basis === 'hourly';

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const multiplier = isHourly ? toDecimal(rate) : null;
    const rateKobo = isHourly ? null : toKobo(rate);
    const monthlyCapKobo = cap.trim() ? toKobo(cap) : null;
    const appliesTo: ClaimAppliesTo = {
      scope,
      departments: scope === 'groups' ? toList(departments) : [],
      locations: scope === 'groups' ? toList(locations) : [],
      employmentTypes: scope === 'groups' ? employmentTypes : [],
      employeeIds: scope === 'named' ? people.map(({ id }) => id) : [],
    };
    const found: Problems = {};
    if (isHourly && (!multiplier || multiplier > MULTIPLIER_MAX)) {
      found.rate = `Enter a number up to ${MULTIPLIER_MAX}, such as 1.5.`;
    }
    if (!isHourly && !rateKobo) found.rate = 'Enter an amount, such as 3,000.';
    if (cap.trim() && !monthlyCapKobo) {
      found.cap = 'Enter an amount, or leave it empty for no limit.';
    }
    if (
      scope === 'groups' &&
      !appliesTo.departments.length &&
      !appliesTo.locations.length &&
      !appliesTo.employmentTypes.length
    ) {
      found.who = 'Add a department, a location or an employment type.';
    }
    if (scope === 'named' && !people.length) {
      found.who = 'Choose at least one person.';
    }
    setProblems(found);
    setFailure(null);
    if (Object.keys(found).length) return;

    setSaving(true);
    try {
      // closes this form when it works
      await onSave({
        name: name.trim(),
        basis,
        ...(multiplier ? { multiplier } : {}),
        ...(rateKobo ? { rateKobo } : {}),
        days,
        taxable,
        monthlyCapKobo,
        appliesTo,
      });
    } catch (error) {
      setFailure(error);
      setSaving(false);
    }
  };

  return (
    <form className="onboarding-fields" onSubmit={onSubmit} noValidate>
      <label className="ask-hr__field">
        Name
        <input
          value={name}
          maxLength={60}
          placeholder="Weekend overtime"
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      {!type && (
        <label className="ask-hr__field">
          How it is paid
          <select
            value={basis}
            onChange={(e) => {
              setBasis(e.target.value as ClaimBasis);
              setRate('');
            }}
          >
            {BASES.map(({ value, label }) => (
              <option
                key={value}
                value={value}
                disabled={value === 'hourly' && !hasMonthlyHours}
              >
                {label}
              </option>
            ))}
          </select>
        </label>
      )}
      {!type && !hasMonthlyHours && (
        <p className="hr-hint">
          To pay by the hour, first set the monthly hours in Settings.
        </p>
      )}
      <div>
        <label className="ask-hr__field">
          {RATE_LABELS[basis]}
          <input
            inputMode="decimal"
            value={rate}
            aria-invalid={!!problems.rate}
            aria-describedby="claim_rate_problem"
            onChange={(e) => setRate(e.target.value)}
          />
        </label>
        <p id="claim_rate_problem" className="onboarding-problem">
          {problems.rate}
        </p>
      </div>
      <label className="ask-hr__field">
        Days it can be claimed for
        <select
          value={days}
          onChange={(e) => setDays(e.target.value as ClaimDayRule)}
        >
          <Options options={DAY_RULES} />
        </select>
      </label>
      <div>
        <label className="ask-hr__field">
          Limit for one person in a month (₦, optional)
          <input
            inputMode="decimal"
            value={cap}
            aria-invalid={!!problems.cap}
            aria-describedby="claim_cap_problem claim_cap_hint"
            onChange={(e) => setCap(e.target.value)}
          />
        </label>
        <p id="claim_cap_problem" className="onboarding-problem">
          {problems.cap}
        </p>
        <p id="claim_cap_hint" className="hr-hint">
          A claim over the limit can still be sent. It is marked for whoever
          decides it.
        </p>
      </div>
      <label className="hr-choice">
        <input
          type="checkbox"
          checked={taxable}
          onChange={() => setTaxable(!taxable)}
        />
        Add it to taxable pay
      </label>
      <HrChoice
        name="claim_scope"
        legend="Who can claim it"
        options={[
          {
            label: 'Everyone',
            checked: scope === 'all',
            onChoose: () => setScope('all'),
          },
          {
            label: 'By department, location or employment type',
            checked: scope === 'groups',
            onChoose: () => setScope('groups'),
          },
          {
            label: 'People you choose',
            checked: scope === 'named',
            onChoose: () => setScope('named'),
          },
        ]}
      />
      {scope === 'groups' && (
        <>
          <label className="ask-hr__field">
            Departments, with a comma between them
            <input
              value={departments}
              onChange={(e) => setDepartments(e.target.value)}
            />
          </label>
          <label className="ask-hr__field">
            Locations, with a comma between them
            <input
              value={locations}
              onChange={(e) => setLocations(e.target.value)}
            />
          </label>
          <fieldset className="hr-choices">
            <legend>Employment types</legend>
            {EMPLOYMENT_TYPE_OPTIONS.map(({ value, label }) => (
              <label key={value} className="hr-choice">
                <input
                  type="checkbox"
                  checked={employmentTypes.includes(value)}
                  onChange={() =>
                    setEmploymentTypes(
                      employmentTypes.includes(value)
                        ? employmentTypes.filter((one) => one !== value)
                        : [...employmentTypes, value],
                    )
                  }
                />
                {label}
              </label>
            ))}
          </fieldset>
          <p className="hr-hint">
            Someone must match each part you fill in.
          </p>
        </>
      )}
      {scope === 'named' && (
        <PeoplePicker label="People" people={people} onChange={setPeople} />
      )}
      {problems.who && (
        <p role="alert" className="onboarding-problem">
          {problems.who}
        </p>
      )}
      <FormError error={failure} title="Not saved" />
      <Button
        label="Save"
        type="submit"
        primary
        showSpinner={saving}
        disabled={saving || !name.trim()}
      />
    </form>
  );
};
