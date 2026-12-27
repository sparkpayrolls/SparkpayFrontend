import { FormEvent, useState } from 'react';
import { $api } from 'src/api';
import { FeatureAudience, Group, StaffFeature } from 'src/api/types';
import { Button } from '../Button/Button.component';
import { HrChoice } from '../HrPage/hr-page.component';
import { OnboardingCard } from '../Onboarding/onboarding-frame.component';
import { FormError } from '../Shared/form-error.component';

const WORDS: Record<string, { title: string; note: string }> = {
  approvals: {
    title: 'Approvals',
    note: 'Line managers decide requests from their team. While it is off for a manager, HR decides instead.',
  },
  askHr: {
    title: 'Ask HR',
    note: 'Staff send HR a question. Open questions stay with you.',
  },
  speakUp: {
    title: 'Speak Up',
    note: 'Staff report a concern without a name. While it is off they cannot do that in the app.',
  },
  timeTracker: {
    title: 'Time Tracking',
    note: 'Staff record their time and hand in timesheets.',
  },
  documents: {
    title: 'Documents',
    note: 'Staff read policies, sign letters and upload documents. While it is off they cannot sign.',
  },
  onboarding: {
    title: 'Onboarding and leaving',
    note: 'Checklists, buddies, check-ins and probation. New hires add their salary account here too.',
  },
  people: {
    title: 'People',
    note: 'The staff directory and org chart.',
  },
  leave: { title: 'Leave', note: 'Staff see their balance and ask for leave.' },
  claims: { title: 'Expense claims', note: 'Staff claim back what they spent.' },
  loans: { title: 'Staff loans', note: 'Staff see and ask for loans.' },
  ewa: { title: 'Salary advance', note: 'Staff ask for part of their pay early.' },
  attendance: { title: 'Attendance', note: 'Staff clock in and out.' },
  externalLoans: { title: 'Loans from partners', note: 'Staff see loan offers.' },
};

export const featureTitle = (feature: string) =>
  WORDS[feature]?.title ?? feature;

const CHOICES: { audience: FeatureAudience; label: string }[] = [
  { audience: 'everyone', label: 'Everyone' },
  { audience: 'groups', label: 'Chosen groups' },
  { audience: 'off', label: 'Nobody' },
];

/** Who sees one feature. Saved on its own, so one mistake stays small. */
export const StaffFeatureCard = ({
  saved,
  groups,
  canChange,
  onSaved,
}: {
  saved: StaffFeature;
  groups: Group[];
  canChange: boolean;
  onSaved(_feature: StaffFeature): void;
}) => {
  const [audience, setAudience] = useState(saved.audience);
  const [chosen, setChosen] = useState(saved.groups.map(({ id }) => id));
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);
  const words = WORDS[saved.feature];
  const savedIds = saved.groups.map(({ id }) => id);
  const isSame =
    audience === saved.audience &&
    (audience !== 'groups' ||
      (chosen.length === savedIds.length &&
        chosen.every((id) => savedIds.includes(id))));

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setMissing(audience === 'groups' && !chosen.length);
    if (audience === 'groups' && !chosen.length) return;
    setSaving(true);
    try {
      const feature = await $api.staffView.setAudience(
        saved.feature,
        audience,
        chosen,
      );
      setChosen(feature.groups.map(({ id }) => id));
      onSaved(feature);
    } catch (failure) {
      setError(failure);
    } finally {
      setSaving(false);
    }
  };

  return (
    <OnboardingCard title={featureTitle(saved.feature)} note={words?.note}>
      <form onSubmit={onSubmit} className="onboarding-fields">
        <fieldset disabled={!canChange || saving}>
          <HrChoice
            name={`audience-${saved.feature}`}
            legend="Who sees it?"
            options={CHOICES.map((choice) => ({
              label: choice.label,
              checked: audience === choice.audience,
              onChoose: () => {
                setMissing(false);
                setAudience(choice.audience);
              },
            }))}
          />
          {audience === 'groups' && (
            <fieldset className="hr-choices">
              <legend>Which groups?</legend>
              {groups.map(({ id, name }) => (
                <label key={id} className="hr-choice">
                  <input
                    type="checkbox"
                    checked={chosen.includes(id)}
                    onChange={() =>
                      setChosen(
                        chosen.includes(id)
                          ? chosen.filter((one) => one !== id)
                          : [...chosen, id],
                      )
                    }
                  />
                  {name}
                </label>
              ))}
              {!groups.length && (
                <p className="hr-hint">
                  You have no employee groups yet. Add one on the Employees page.
                </p>
              )}
            </fieldset>
          )}
        </fieldset>
        {missing && (
          <p role="alert" className="text__danger">
            Choose at least one group.
          </p>
        )}
        {saved.audience === 'groups' && !saved.groups.length && (
          <p role="alert" className="text__danger">
            The groups you chose no longer exist, so nobody sees this now.
          </p>
        )}
        <FormError error={error} title="Choice not saved" />
        {canChange && !isSame && (
          <Button
            label="Save"
            type="submit"
            primary
            showSpinner={saving}
            disabled={saving}
          />
        )}
      </form>
    </OnboardingCard>
  );
};
