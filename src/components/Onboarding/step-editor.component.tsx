import { HrDocument, LetterTemplate, OnboardingOwner } from 'src/api/types';
import { Options } from '../AskHr/options.component';
import { Button } from '../Button/Button.component';
import { InputV2 } from '../Input/Input.component';
import { KINDS, StepDraft } from './onboarding.helpers';

type IStepEditor = {
  step: StepDraft;
  position: number;
  isLast: boolean;
  hasDocuments: boolean;
  letters: LetterTemplate[];
  policies: HrDocument[];
  error?: string;
  // eslint-disable-next-line no-unused-vars
  onChange(change: Partial<StepDraft>): void;
  // eslint-disable-next-line no-unused-vars
  onMove(by: -1 | 1): void;
  onRemove(): void;
};

/** One step of a template: what, who, and how many days from the start. */
export const StepEditor = ({
  step,
  position,
  isLast,
  hasDocuments,
  letters,
  policies,
  error,
  onChange,
  onMove,
  onRemove,
}: IStepEditor) => {
  const name = `Step ${position}`;
  const id = (field: string) => `${step.key}_${field}`;
  const sources =
    step.kind === 'sign'
      ? letters.map((letter) => ({ value: letter.id, label: letter.name }))
      : policies.map((policy) => ({ value: policy.id, label: policy.title }));

  return (
    <fieldset className="onboarding-step">
      <legend className="text__label">{name}</legend>
      <InputV2
        label="What needs to be done"
        id={id('title')}
        labelFor={id('title')}
        maxLength={120}
        value={step.title}
        error={error}
        onChange={(e) => onChange({ title: e.target.value })}
      />
      <div className="onboarding-step__row">
        <label className="ask-hr__field">
          Type
          <select
            value={step.kind}
            onChange={(e) =>
              onChange({
                kind: e.target.value as StepDraft['kind'],
                source: '',
              })
            }
          >
            <Options
              options={KINDS.filter(
                ({ documents, value }) =>
                  hasDocuments || !documents || value === step.kind,
              )}
            />
          </select>
        </label>
        {step.kind === 'todo' && (
          <label className="ask-hr__field">
            Who does it
            <select
              value={step.owner}
              onChange={(e) =>
                onChange({ owner: e.target.value as OnboardingOwner })
              }
            >
              <option value="employee">The new hire</option>
              <option value="company">HR (the new hire does not see it)</option>
            </select>
          </label>
        )}
        {(step.kind === 'sign' || step.kind === 'read') && (
          <label className="ask-hr__field">
            {step.kind === 'sign' ? 'Letter template' : 'Policy'}
            <select
              value={step.source}
              onChange={(e) => onChange({ source: e.target.value })}
            >
              <option value="">Choose one</option>
              <Options options={sources} />
            </select>
          </label>
        )}
        <label className="ask-hr__field">
          Days
          <input
            inputMode="numeric"
            maxLength={3}
            className="onboarding-step__days"
            value={step.days}
            onChange={(e) => onChange({ days: e.target.value.trim() })}
          />
        </label>
        <label className="ask-hr__field">
          When
          <select
            value={step.when}
            onChange={(e) =>
              onChange({ when: e.target.value as StepDraft['when'] })
            }
          >
            <option value="before">before the start date</option>
            <option value="after">after the start date</option>
          </select>
        </label>
      </div>
      <InputV2
        label="Note (optional)"
        id={id('note')}
        labelFor={id('note')}
        maxLength={500}
        value={step.note}
        onChange={(e) => onChange({ note: e.target.value })}
      />
      <div className="hr-document__actions">
        <Button
          label="Move up"
          aria-label={`Move ${name} up`}
          disabled={position === 1}
          onClick={() => onMove(-1)}
        />
        <Button
          label="Move down"
          aria-label={`Move ${name} down`}
          disabled={isLast}
          onClick={() => onMove(1)}
        />
        <Button
          label="Remove step"
          aria-label={`Remove ${name}`}
          onClick={onRemove}
        />
      </div>
    </fieldset>
  );
};
