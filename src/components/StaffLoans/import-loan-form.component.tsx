import { useRouter } from 'next/router';
import { FormEvent, useState } from 'react';
import { toast } from 'react-toastify';
import { $api } from 'src/api';
import { Button } from '../Button/Button.component';
import { EmployeeSelect } from '../EmploymentProfile/employee-select.component';
import { InputV2 } from '../Input/Input.component';
import { OnboardingCard } from '../Onboarding/onboarding-frame.component';
import { FormError } from '../Shared/form-error.component';
import {
  emptyDraft,
  ImportDraft,
  problemWords,
  readDraft,
} from './staff-loan.helpers';

const AMOUNTS = [
  ['amountBorrowed', 'Amount borrowed'],
  ['leftToRepay', 'Left to repay today'],
  ['monthlyRepayment', 'Monthly repayment'],
] as const;

export const ImportLoanForm = () => {
  const router = useRouter();
  const [employeeId, setEmployeeId] = useState('');
  const [draft, setDraft] = useState<ImportDraft>(emptyDraft);
  const [errors, setErrors] = useState<Partial<ImportDraft>>({});
  const [refused, setRefused] = useState('');
  const [failure, setFailure] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);

  const change = (name: keyof ImportDraft, value: string) =>
    setDraft((now) => ({ ...now, [name]: value }));

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFailure(null);
    setRefused('');
    const { row, problems } = readDraft(draft, employeeId || undefined);
    setErrors(
      problems.employeeEmail
        ? { ...problems, employeeEmail: 'Choose the employee.' }
        : problems,
    );
    if (!row) return;
    setSaving(true);
    try {
      const [result] = await $api.staffLoan.importLoans([row], false);
      if (result.ok) {
        toast.success('Loan brought in');
        await router.push(`/staff-loans/${result.loanId}`);
        return;
      }
      setRefused(problemWords(result.problems));
    } catch (error) {
      setFailure(error);
    }
    setSaving(false);
  };

  return (
    <OnboardingCard title="One loan">
      <form className="onboarding-fields" onSubmit={onSubmit} noValidate>
        <EmployeeSelect
          label="Employee"
          value={employeeId}
          error={errors.employeeEmail}
          onChange={setEmployeeId}
        />
        {AMOUNTS.map(([name, label]) => (
          <InputV2
            key={name}
            label={label}
            id={`loan_${name}`}
            labelFor={`loan_${name}`}
            inputMode="decimal"
            value={draft[name]}
            error={errors[name]}
            onChange={(e) => change(name, e.target.value)}
          />
        ))}
        <InputV2
          label="Next payroll month to take a repayment"
          id="loan_next_month"
          labelFor="loan_next_month"
          placeholder="2027-04"
          value={draft.nextRepaymentMonth}
          error={errors.nextRepaymentMonth}
          onChange={(e) => change('nextRepaymentMonth', e.target.value)}
        />
        <InputV2
          label="Date the loan was paid to them"
          id="loan_started_on"
          labelFor="loan_started_on"
          type="date"
          value={draft.startedOn}
          error={errors.startedOn}
          onChange={(e) => change('startedOn', e.target.value)}
        />
        {refused && (
          <p className="text__danger" role="alert">
            {refused}
          </p>
        )}
        <FormError error={failure} title="Loan not brought in" />
        <Button
          label="Bring in loan"
          type="submit"
          primary
          showSpinner={saving}
          disabled={saving}
        />
      </form>
    </OnboardingCard>
  );
};
