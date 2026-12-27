import { FormEvent, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { $api } from 'src/api';
import { Button } from '../Button/Button.component';
import { InputV2 } from '../Input/Input.component';
import { FormError } from '../Shared/form-error.component';
import { OnboardingCard } from './onboarding-frame.component';

/** How long probation lasts. It opens for changes only when asked to. */
export const ProbationLength = ({ canWrite }: { canWrite: boolean }) => {
  const [saved, setSaved] = useState<number | null>();
  const [months, setMonths] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [problem, setProblem] = useState('');
  const [failure, setFailure] = useState<{ error: unknown; title: string }>();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    $api.onboarding
      .getProbationSettings()
      .then((settings) => setSaved(settings.months))
      .catch((error) =>
        setFailure({ error, title: 'Probation length not loaded' }),
      );
  }, []);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const length = months.trim() ? Number(months) : null;
    const valid =
      length === null ||
      (Number.isInteger(length) && length >= 1 && length <= 24);
    setProblem(valid ? '' : 'Use a whole number of months from 1 to 24.');
    setFailure(undefined);
    if (!valid) return;
    setSaving(true);
    try {
      const settings = await $api.onboarding.saveProbationSettings({
        months: length,
      });
      setSaved(settings.months);
      setIsEditing(false);
      toast.success('Probation length saved');
    } catch (error) {
      setFailure({ error, title: 'Probation length not saved' });
    } finally {
      setSaving(false);
    }
  };

  const edit = () => {
    setMonths(String(saved ?? ''));
    setProblem('');
    setFailure(undefined);
    setIsEditing(true);
  };
  if (saved === undefined) {
    return <FormError error={failure?.error} title={failure?.title || ''} />;
  }
  if (!isEditing) {
    return (
      <OnboardingCard
        title="Length of probation"
        note="Counted from the start date"
        aside={
          canWrite && (
            <button
              type="button"
              className="onboarding-link"
              aria-label="Edit length of probation"
              onClick={edit}
            >
              Edit
            </button>
          )
        }
      >
        <p>
          {saved
            ? `${saved} ${saved === 1 ? 'month' : 'months'}`
            : 'No probation'}
        </p>
      </OnboardingCard>
    );
  }

  return (
    <OnboardingCard
      title="Length of probation"
      note="People already on probation keep their review date"
    >
      <form className="onboarding-fields" onSubmit={save} noValidate>
        <InputV2
          label="Months"
          id="probation_months"
          labelFor="probation_months"
          inputMode="numeric"
          value={months}
          error={problem}
          helper="Leave empty for no probation"
          onChange={(e) => {
            setProblem('');
            setMonths(e.target.value);
          }}
        />
        <FormError error={failure?.error} title={failure?.title || ''} />
        <div className="onboarding__actions">
          <Button
            label="Save"
            aria-label="Save length"
            type="submit"
            primary
            showSpinner={saving}
            disabled={saving}
          />
          <Button
            label="Cancel"
            disabled={saving}
            onClick={() => setIsEditing(false)}
          />
        </div>
      </form>
    </OnboardingCard>
  );
};
