import { FormEvent, useState } from 'react';
import { toast } from 'react-toastify';
import { $api } from 'src/api';
import { Onboarding } from 'src/api/types';
import { Button } from '../Button/Button.component';
import { InputV2 } from '../Input/Input.component';
import { FormError } from '../Shared/form-error.component';
import { FirstDayFields } from './first-day-fields.component';
import { OnboardingCard } from './onboarding-frame.component';
import { fullDay, toFirstDay, toFirstDayDraft } from './onboarding.helpers';

type IFirstDayCard = {
  checklist: Onboarding;
  canWrite: boolean;
  // eslint-disable-next-line no-unused-vars
  onSaved(checklist: Onboarding): void;
};

/** The first day at a glance. It opens for changes only when asked to. */
export const FirstDayCard = ({
  checklist,
  canWrite,
  onSaved,
}: IFirstDayCard) => {
  const [isEditing, setIsEditing] = useState(false);
  const { place, time, askFor, bring } = checklist.firstDay;

  if (isEditing) {
    return (
      <FirstDayForm
        checklist={checklist}
        onClose={() => setIsEditing(false)}
        onSaved={onSaved}
      />
    );
  }

  return (
    <OnboardingCard
      title="First day"
      aside={
        canWrite && (
          <button
            type="button"
            className="onboarding-link"
            aria-label="Edit first day"
            onClick={() => setIsEditing(true)}
          >
            Edit
          </button>
        )
      }
    >
      <dl className="onboarding-facts">
        {[
          ['Start date', fullDay(checklist.startDate)],
          ['Time', time],
          ['Where to go', place],
          ['Ask for', askFor],
          ['Bring', bring],
        ].map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd className={value ? undefined : 'is-empty'}>
              {value || 'Not set'}
            </dd>
          </div>
        ))}
      </dl>
    </OnboardingCard>
  );
};

const FirstDayForm = ({
  checklist,
  onClose,
  onSaved,
}: Omit<IFirstDayCard, 'canWrite'> & { onClose(): void }) => {
  const [startDate, setStartDate] = useState(checklist.startDate);
  const [firstDay, setFirstDay] = useState(toFirstDayDraft(checklist.firstDay));
  const [failure, setFailure] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setFailure(null);
    setBusy(true);
    try {
      const saved = await $api.onboarding.change(checklist.id, {
        startDate,
        firstDay: toFirstDay(firstDay),
      });
      toast.success('First day saved');
      onSaved(saved);
      onClose();
    } catch (error) {
      setFailure(error);
      setBusy(false);
    }
  };

  return (
    <OnboardingCard title="First day" note="Only the date is needed.">
      <form className="onboarding-fields" onSubmit={save}>
        <InputV2
          label="Start date"
          id="start_date"
          labelFor="start_date"
          type="date"
          required
          value={startDate}
          helper={
            startDate === checklist.startDate
              ? undefined
              : 'Steps move with it. Documents already asked for keep their due date.'
          }
          onChange={(e) => setStartDate(e.target.value)}
        />
        <FirstDayFields firstDay={firstDay} onChange={setFirstDay} />
        <FormError error={failure} title="First day not saved" />
        <div className="onboarding__actions">
          <Button
            label="Save"
            aria-label="Save first day"
            type="submit"
            primary
            showSpinner={busy}
            disabled={busy || !startDate}
          />
          <Button label="Cancel" disabled={busy} onClick={onClose} />
        </div>
      </form>
    </OnboardingCard>
  );
};
