import { FormEvent, useState } from 'react';
import { toast } from 'react-toastify';
import { $api } from 'src/api';
import { Onboarding } from 'src/api/types';
import { Button } from '../Button/Button.component';
import { personName } from '../EmploymentProfile/employment-profile.helpers';
import { EmployeeSelect } from '../EmploymentProfile/employee-select.component';
import { FormError } from '../Shared/form-error.component';
import { OnboardingCard } from './onboarding-frame.component';

type IBuddyCard = {
  checklist: Onboarding;
  canWrite: boolean;
  // eslint-disable-next-line no-unused-vars
  onSaved(checklist: Onboarding): void;
};

/** How long someone is a buddy for. The server holds the same number. */
const BUDDY_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;
const NOTE = 'A colleague who helps them settle in for their first 30 days.';

const isOver = (startDate: string) =>
  Date.now() > new Date(startDate).getTime() + (BUDDY_DAYS + 1) * DAY_MS;

/** The new hire's buddy (M07-02). Both of them are told in their app. */
export const BuddyCard = ({ checklist, canWrite, onSaved }: IBuddyCard) => {
  const [isEditing, setIsEditing] = useState(false);
  const { buddy, startDate } = checklist;
  const over = isOver(startDate);

  if (isEditing) {
    return (
      <BuddyForm
        checklist={checklist}
        onClose={() => setIsEditing(false)}
        onSaved={onSaved}
      />
    );
  }

  return (
    <OnboardingCard
      title="Buddy"
      note={NOTE}
      aside={
        canWrite &&
        !over && (
          <button
            type="button"
            className="onboarding-link"
            aria-label={buddy ? 'Change buddy' : 'Choose a buddy'}
            onClick={() => setIsEditing(true)}
          >
            {buddy ? 'Change' : 'Choose'}
          </button>
        )
      }
    >
      <p className="onboarding-buddy">
        {buddy && <strong>{personName(buddy)}</strong>}
        {!buddy && (over ? 'Nobody was chosen.' : 'Nobody chosen yet.')}
      </p>
      {buddy && !buddy.active && !over && (
        <p className="onboarding-buddy">
          They no longer work here. Choose someone else.
        </p>
      )}
    </OnboardingCard>
  );
};

const BuddyForm = ({
  checklist,
  onClose,
  onSaved,
}: Omit<IBuddyCard, 'canWrite'> & { onClose(): void }) => {
  const { buddy } = checklist;
  const [employeeId, setEmployeeId] = useState(buddy?.id ?? '');
  const [failure, setFailure] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  const save = async (chosen: string | null) => {
    setFailure(null);
    setBusy(true);
    try {
      const saved = await $api.onboarding.chooseBuddy(checklist.id, chosen);
      toast.success(chosen ? 'Buddy saved' : 'Buddy removed');
      onSaved(saved);
      onClose();
    } catch (error) {
      setFailure(error);
      setBusy(false);
    }
  };

  return (
    <OnboardingCard title="Buddy" note={NOTE}>
      <form
        className="onboarding-fields"
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          save(employeeId);
        }}
      >
        <EmployeeSelect
          label="Colleague"
          value={employeeId}
          initialOption={buddy && { id: buddy.id, name: personName(buddy) }}
          onChange={setEmployeeId}
        />
        <FormError error={failure} title="Buddy not saved" />
        <div className="onboarding__actions">
          <Button
            label="Save"
            aria-label="Save buddy"
            type="submit"
            primary
            showSpinner={busy}
            disabled={busy || !employeeId || employeeId === buddy?.id}
          />
          <Button label="Cancel" disabled={busy} onClick={onClose} />
          {buddy && (
            <button
              type="button"
              className="onboarding-link"
              disabled={busy}
              onClick={() => save(null)}
            >
              Remove buddy
            </button>
          )}
        </div>
      </form>
    </OnboardingCard>
  );
};
