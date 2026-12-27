import { FormEvent, useState } from 'react';
import { toast } from 'react-toastify';
import { $api } from 'src/api';
import { Exit } from 'src/api/types';
import { Button } from '../Button/Button.component';
import { InputV2 } from '../Input/Input.component';
import { fullDay } from '../Onboarding/onboarding.helpers';
import { OnboardingCard } from '../Onboarding/onboarding-frame.component';
import { FormError } from '../Shared/form-error.component';
import { accessEndsOn, reasonLabel } from './exit.helpers';
import { ReasonSelect } from './reason-select.component';

type IExitDetailsCard = {
  exit: Exit;
  canWrite: boolean;
  // eslint-disable-next-line no-unused-vars
  onSaved(exit: Exit): void;
};

/** When and why. It opens for changes only when asked to. */
export const ExitDetailsCard = ({
  exit,
  canWrite,
  onSaved,
}: IExitDetailsCard) => {
  const [isEditing, setIsEditing] = useState(false);

  if (isEditing) {
    return (
      <ExitDetailsForm
        exit={exit}
        onSaved={onSaved}
        onClose={() => setIsEditing(false)}
      />
    );
  }

  return (
    <OnboardingCard
      title="Details"
      aside={
        canWrite && (
          <button
            type="button"
            className="onboarding-link"
            aria-label="Edit exit details"
            onClick={() => setIsEditing(true)}
          >
            Edit
          </button>
        )
      }
    >
      <dl className="onboarding-facts">
        <div>
          <dt>Last day</dt>
          <dd>{fullDay(exit.lastDay)}</dd>
        </div>
        <div>
          <dt>Reason (only administrators see this)</dt>
          <dd>{reasonLabel(exit.reason)}</dd>
        </div>
        <div>
          <dt>Salary and payroll</dt>
          <dd>Not changed by this checklist</dd>
        </div>
        <div>
          <dt>Their SparkPay app, from the last day</dt>
          <dd>
            They can only read payslips and letters, until{' '}
            {fullDay(accessEndsOn(exit.lastDay))}
          </dd>
        </div>
      </dl>
    </OnboardingCard>
  );
};

const ExitDetailsForm = ({
  exit,
  onClose,
  onSaved,
}: Omit<IExitDetailsCard, 'canWrite'> & { onClose(): void }) => {
  const [lastDay, setLastDay] = useState(exit.lastDay);
  const [reason, setReason] = useState(exit.reason);
  const [failure, setFailure] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setFailure(null);
    setBusy(true);
    try {
      const saved = await $api.exit.change(exit.id, { lastDay, reason });
      toast.success('Exit details saved');
      onSaved(saved);
      onClose();
    } catch (error) {
      setFailure(error);
      setBusy(false);
    }
  };

  return (
    <OnboardingCard title="Details">
      <form className="onboarding-fields" onSubmit={save}>
        <InputV2
          label="Last day"
          id="last_day"
          labelFor="last_day"
          type="date"
          required
          value={lastDay}
          helper={lastDay === exit.lastDay ? undefined : 'Steps move with it.'}
          onChange={(e) => setLastDay(e.target.value)}
        />
        <ReasonSelect value={reason} onChange={setReason} />
        <FormError error={failure} title="Exit details not saved" />
        <div className="onboarding__actions">
          <Button
            label="Save"
            aria-label="Save exit details"
            type="submit"
            primary
            showSpinner={busy}
            disabled={busy || !lastDay}
          />
          <Button label="Cancel" disabled={busy} onClick={onClose} />
        </div>
      </form>
    </OnboardingCard>
  );
};
