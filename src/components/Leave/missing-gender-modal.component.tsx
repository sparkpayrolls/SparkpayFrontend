import NiceModal from '@ebay/nice-modal-react';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { $api } from 'src/api';
import { Gender, MissingGenderPerson } from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { personName } from '../Approvals/approvals.helpers';
import { Button } from '../Button/Button.component';
import { ModalLayout } from '../Modals/ModalLayout.component';
import { FormError } from '../Shared/form-error.component';
import { Dropdown } from '../Controls';

export const MissingGenderModal = NiceModal.create(
  (props: { policyId: string; policyName: string; canChange: boolean }) => (
    <ModalLayout title="People with no gender set">
      {(modal) => (
        <MissingGenderList
          {...props}
          onChanged={() => modal.resolve()}
        />
      )}
    </ModalLayout>
  ),
);

/**
 * Who a women or men only policy leaves out because their gender is empty
 * (M04-07). HR sets it here; it is never guessed from a name.
 */
export const MissingGenderList = ({
  policyId,
  policyName,
  canChange,
  onChanged,
}: {
  policyId: string;
  policyName: string;
  canChange: boolean;
  onChanged?: () => void;
}) => {
  const [people, setPeople] = useState<MissingGenderPerson[] | null>(null);
  const [failed, setFailed] = useState<unknown>(null);
  const [chosen, setChosen] = useState<Record<string, Gender | ''>>({});
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    setFailed(null);
    try {
      setPeople(await $api.leave.getMissingGender(policyId));
    } catch (thrown) {
      setFailed(thrown);
    }
  }, [policyId]);

  useEffect(() => {
    load();
  }, [load]);

  const save = async (person: MissingGenderPerson) => {
    const gender = chosen[person.id];
    if (!gender) return;
    setBusy(person.id);
    try {
      if (person.profileId) {
        await $api.employmentProfile.updateProfile(person.profileId, {
          gender,
        });
      } else {
        await $api.employmentProfile.createProfile(person.id, { gender });
      }
      setPeople((now) => (now || []).filter(({ id }) => id !== person.id));
      toast.success('Gender saved');
      onChanged?.();
    } catch (thrown) {
      notifyError(thrown, 'Gender not saved');
    } finally {
      setBusy(null);
    }
  };

  if (failed) {
    return (
      <div className="flex flex-col gap-2">
        <FormError error={failed} title="People not loaded" />
        <Button label="Try again" onClick={load} />
      </div>
    );
  }
  if (!people) return <p role="status">Loading the people</p>;

  return (
    <div className="onboarding-fields">
      <p>
        {`${policyName} is only for women or only for men, so it does not cover anyone with no gender set. Only HR and the employee see it.`}
      </p>
      {people.length === 0 && (
        <p className="leave__hint">Everyone it could cover has a gender set.</p>
      )}
      <ul className="leave-people">
        {people.map((person) => (
          <li key={person.id} className="leave-people__row">
            <span>{personName(person)}</span>
            {canChange && (
              <span className="leave-people__set">
                <Dropdown
                  label={`Gender for ${personName(person)}`}
                  hideLabel
                  placeholder="Choose"
                  value={chosen[person.id] || ''}
                  options={[
                    { value: 'female' as Gender, label: 'Female' },
                    { value: 'male' as Gender, label: 'Male' },
                  ]}
                  onChange={(value) =>
                    setChosen((now) => ({ ...now, [person.id]: value }))
                  }
                />
                <Button
                  label="Save"
                  disabled={!chosen[person.id] || busy === person.id}
                  showSpinner={busy === person.id}
                  onClick={() => save(person)}
                />
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
};
