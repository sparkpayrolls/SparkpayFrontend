import { HrDocument, LetterTemplate, OnboardingOwner } from 'src/api/types';
import { InputV2 } from '../Input/Input.component';
import { GlyphButton } from './onboarding-frame.component';
import { KINDS, StepDraft } from './onboarding.helpers';
import { Dropdown } from '@/components/Controls';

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
    <div
      role="group"
      aria-label={name}
      className={`onboarding-card onboarding-step${
        ['todo', 'sign', 'read'].includes(step.kind) ? ' has-choice' : ''
      }`}
    >
      <header className="onboarding-card__head">
        <h3>{name}</h3>
        <div className="onboarding-step__tools">
          <GlyphButton
            name="up"
            label={`Move ${name} up`}
            disabled={position === 1}
            onClick={() => onMove(-1)}
          />
          <GlyphButton
            name="down"
            label={`Move ${name} down`}
            disabled={isLast}
            onClick={() => onMove(1)}
          />
          <GlyphButton
            name="remove"
            label={`Remove ${name}`}
            onClick={onRemove}
          />
        </div>
      </header>
      <InputV2
        label="What needs to be done"
        id={id('title')}
        labelFor={id('title')}
        maxLength={120}
        value={step.title}
        error={error}
        onChange={(e) => onChange({ title: e.target.value })}
      />
      <div className="ask-hr__field">
        <Dropdown
          label="Type"
          size="form"
          value={step.kind}
          options={KINDS.filter(
            ({ documents, value }) =>
              hasDocuments || !documents || value === step.kind,
          ).map(({ value, label }) => ({ value, label }))}
          onChange={(next) =>
            onChange({
              kind: next as StepDraft['kind'],
              source: '',
            })
          }
        />
      </div>
      {step.kind === 'todo' && (
        <div className="ask-hr__field">
          <Dropdown
            label="Who does it"
            size="form"
            value={step.owner}
            options={[
              { value: 'employee', label: 'The new hire' },
              { value: 'company', label: 'HR only (hidden from the new hire)' },
            ]}
            onChange={(next) => onChange({ owner: next as OnboardingOwner })}
          />
        </div>
      )}
      {(step.kind === 'sign' || step.kind === 'read') && (
        <div className="ask-hr__field">
          <Dropdown
            label={step.kind === 'sign' ? 'Letter template' : 'Policy'}
            size="form"
            value={step.source}
            placeholder="Choose one"
            options={sources}
            onChange={(next) => onChange({ source: next })}
          />
        </div>
      )}
      <div className="onboarding-step__due">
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
        <div className="ask-hr__field">
          <Dropdown
            label="When"
            size="form"
            value={step.when}
            options={[
              { value: 'before', label: 'before the start date' },
              { value: 'after', label: 'after the start date' },
            ]}
            onChange={(next) => onChange({ when: next as StepDraft['when'] })}
          />
        </div>
      </div>
      <InputV2
        label="Note (optional)"
        id={id('note')}
        labelFor={id('note')}
        maxLength={500}
        value={step.note}
        onChange={(e) => onChange({ note: e.target.value })}
      />
    </div>
  );
};
