import NiceModal from '@ebay/nice-modal-react';
import { FormEvent, useEffect, useState } from 'react';
import { $api } from 'src/api';
import { LetterTemplate, Probation, ProbationOutcome } from 'src/api/types';
import { isFeatureOn } from 'src/helpers/features';
import { Options } from '../AskHr/options.component';
import { Button } from '../Button/Button.component';
import { personName } from '../EmploymentProfile/employment-profile.helpers';
import { InputV2, TextArea } from '../Input/Input.component';
import { ModalLayout } from '../Modals/ModalLayout.component';
import { FormError } from '../Shared/form-error.component';
import { fullDay } from './onboarding.helpers';
import {
  checkDecision,
  DecisionDraft,
  OUTCOMES,
  recommendationText,
  toDecision,
} from './probation.helpers';

/** What the employee hears about each decision, said before HR makes it. */
const WHAT_HAPPENS: Record<ProbationOutcome, string> = {
  confirm: 'We tell them and their manager.',
  extend: 'We tell them the new date and your reason.',
  end: 'We do not message them, so talk to them first. They stay on payroll until you remove them.',
};

export const DecideProbationModal = NiceModal.create(
  ({ probation }: { probation: Probation }) => (
    <ModalLayout title={`Decide: ${personName(probation.person)}`}>
      {(modal) => (
        <DecideProbationForm
          probation={probation}
          onDone={(decided) => {
            modal.resolve(decided);
            setTimeout(modal.hide, 10);
          }}
        />
      )}
    </ModalLayout>
  ),
);

export const DecideProbationForm = ({
  probation,
  onDone,
}: {
  probation: Probation;
  // eslint-disable-next-line no-unused-vars
  onDone(probation: Probation): void;
}) => {
  const { recommendation, endsOn } = probation;
  // never chosen for HR: the recommendation is shown, not filled in
  const [draft, setDraft] = useState<DecisionDraft>({
    outcome: '',
    extendTo: '',
    reason: '',
    templateId: '',
  });
  const [templates, setTemplates] = useState<LetterTemplate[]>([]);
  const [problems, setProblems] = useState<ReturnType<typeof checkDecision>>(
    {},
  );
  const [failure, setFailure] = useState<{ error: unknown; title: string }>();
  const [saving, setSaving] = useState(false);
  const canWrite = isFeatureOn('documents');

  useEffect(() => {
    if (!canWrite) return;
    $api.letter
      .getTemplates({ limit: 100 })
      .then((res) => setTemplates(res.data))
      .catch((error) =>
        setFailure({ error, title: 'Letter templates not loaded' }),
      );
  }, [canWrite]);

  const set = (change: Partial<DecisionDraft>) => {
    setProblems({});
    setDraft((now) => ({ ...now, ...change }));
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const { outcome } = draft;
    const found = checkDecision(draft, endsOn);
    setProblems(found);
    setFailure(undefined);
    if (!outcome || Object.keys(found).length) return;
    setSaving(true);
    try {
      onDone(
        await $api.onboarding.decideProbation(
          probation.id,
          toDecision({ ...draft, outcome }),
        ),
      );
    } catch (error) {
      setFailure({ error, title: 'Decision not saved' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="onboarding-fields" onSubmit={submit} noValidate>
      <dl className="probation__facts">
        {[
          ['Review date', fullDay(endsOn)],
          ['Manager recommends', recommendationText(probation)],
          ['Their note to you', recommendation?.note],
        ]
          .filter(([, value]) => value)
          .map(([name, value]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{value}</dd>
            </div>
          ))}
      </dl>
      <fieldset
        className="probation__outcomes"
        aria-describedby="probation_outcome_error"
      >
        <legend>Your decision</legend>
        {OUTCOMES.map(({ value, label }) => (
          <label key={value} className="ask-hr__choice">
            <input
              type="radio"
              name="outcome"
              value={value}
              checked={draft.outcome === value}
              onChange={() => set({ outcome: value })}
            />
            {label}
          </label>
        ))}
        <p id="probation_outcome_error" className="onboarding-problem">
          {problems.outcome}
        </p>
      </fieldset>
      {draft.outcome && (
        <p className="probation__note">{WHAT_HAPPENS[draft.outcome]}</p>
      )}
      {draft.outcome === 'extend' && (
        <>
          <InputV2
            label="New review date"
            id="probation_extend_to"
            labelFor="probation_extend_to"
            type="date"
            value={draft.extendTo}
            error={problems.extendTo}
            onChange={(e) => set({ extendTo: e.target.value })}
          />
          <div className="probation__reason">
            <TextArea
              label="Reason (the employee reads this)"
              id="probation_reason"
              labelFor="probation_reason"
              rows={4}
              maxLength={1000}
              value={draft.reason}
              error={problems.reason}
              onChange={(e) => set({ reason: e.target.value })}
            />
          </div>
        </>
      )}
      {canWrite && draft.outcome && (
        <label className="ask-hr__field">
          Letter (optional)
          <select
            value={draft.templateId}
            onChange={(e) => set({ templateId: e.target.value })}
          >
            <option value="">No letter</option>
            <Options
              options={templates.map(({ id, name }) => ({
                value: id,
                label: name,
              }))}
            />
          </select>
          <span className="probation__note">
            Saved as a draft for you to check and send
          </span>
        </label>
      )}
      <FormError error={failure?.error} title={failure?.title || ''} />
      <Button
        label="Save decision"
        type="submit"
        primary
        showSpinner={saving}
        disabled={saving}
      />
    </form>
  );
};
