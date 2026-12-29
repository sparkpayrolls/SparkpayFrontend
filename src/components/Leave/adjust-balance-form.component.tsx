import NiceModal from '@ebay/nice-modal-react';
import { FormEvent, useState } from 'react';
import { Options } from '../AskHr/options.component';
import { $api } from 'src/api';
import { LeaveBalance } from 'src/api/types';
import { Button } from '../Button/Button.component';
import { InputV2 } from '../Input/Input.component';
import { ModalLayout } from '../Modals/ModalLayout.component';
import { FormError } from '../Shared/form-error.component';
import { daysText } from './leave-request.helpers';

export const AdjustBalanceModal = NiceModal.create(
  (props: { employeeId: string; balance: LeaveBalance }) => (
    <ModalLayout title="Adjust a balance">
      {(modal) => (
        <AdjustBalanceForm
          {...props}
          onSaved={() => {
            modal.resolve();
            setTimeout(modal.hide, 10);
          }}
        />
      )}
    </ModalLayout>
  ),
);

/** M04-10: one person's leave, any of their balances. */
export const AdjustAnyBalanceModal = NiceModal.create(
  (props: { employeeId: string; balances: LeaveBalance[] }) => (
    <ModalLayout title="Adjust a balance">
      {(modal) => (
        <ChooseBalance
          {...props}
          onSaved={() => {
            modal.resolve();
            setTimeout(modal.hide, 10);
          }}
        />
      )}
    </ModalLayout>
  ),
);

const ChooseBalance = ({
  employeeId,
  balances,
  onSaved,
}: {
  employeeId: string;
  balances: LeaveBalance[];
  onSaved(): void;
}) => {
  const [policyId, setPolicyId] = useState(balances[0]?.policyId || '');
  const balance = balances.find((one) => one.policyId === policyId);

  return (
    <div className="onboarding-fields">
      <label className="ask-hr__field">
        Leave
        <select value={policyId} onChange={(e) => setPolicyId(e.target.value)}>
          <Options
            options={balances.map((one) => ({
              value: one.policyId,
              label: one.name,
            }))}
          />
        </select>
      </label>
      {balance && (
        <AdjustBalanceForm
          key={balance.policyId}
          employeeId={employeeId}
          balance={balance}
          onSaved={onSaved}
        />
      )}
    </div>
  );
};

/** Adds days to a balance by hand, or takes them away, and says why. */
export const AdjustBalanceForm = ({
  employeeId,
  balance,
  onSaved,
}: {
  employeeId: string;
  balance: LeaveBalance;
  onSaved(): void;
}) => {
  const [days, setDays] = useState('');
  const [reason, setReason] = useState('');
  const [checked, setChecked] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);
  const count = Number(days);
  const problems = {
    days:
      days && count && Number.isInteger(count * 2)
        ? undefined
        : 'Write whole or half days, such as 2.5 or -1.',
    reason: reason.trim() ? undefined : 'Say why.',
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setChecked(true);
    setError(null);
    if (problems.days || problems.reason) return;
    setSaving(true);
    try {
      await $api.leave.adjustBalance(employeeId, balance.policyId, {
        days: count,
        reason: reason.trim(),
        year: balance.year,
      });
      onSaved();
    } catch (failure) {
      setError(failure);
      setSaving(false);
    }
  };

  return (
    <form className="onboarding-fields" onSubmit={onSubmit} noValidate>
      <p>
        {`${balance.name}, ${balance.year}: ${daysText(
          balance.available,
        ).toLowerCase()} available.`}
      </p>
      <InputV2
        label="Days to add"
        id="leave_days"
        labelFor="leave_days"
        type="number"
        step="0.5"
        value={days}
        error={checked ? problems.days : undefined}
        onChange={(e) => setDays(e.target.value)}
      />
      <p className="leave__hint">Use a minus to take days away.</p>
      <InputV2
        label="Reason"
        id="leave_reason"
        labelFor="leave_reason"
        type="text"
        maxLength={200}
        value={reason}
        error={checked ? problems.reason : undefined}
        onChange={(e) => setReason(e.target.value)}
      />
      <FormError error={error} title="Balance not changed" />
      <Button
        label="Save"
        type="submit"
        primary
        showSpinner={saving}
        disabled={saving}
      />
    </form>
  );
};
