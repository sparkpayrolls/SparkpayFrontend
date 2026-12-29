import { ExitPerson } from 'src/api/types';
import { InputV2 } from '../Input/Input.component';
import { GlyphButton } from '../Onboarding/onboarding-frame.component';
import { ExitStepDraft } from './exit.helpers';
import { OwnerSelect } from './owner-select.component';
import { Dropdown } from '@/components/Controls';

type IExitStepEditor = {
  step: ExitStepDraft;
  position: number;
  isLast: boolean;
  people: ExitPerson[];
  error?: string;
  // eslint-disable-next-line no-unused-vars
  onChange(change: Partial<ExitStepDraft>): void;
  // eslint-disable-next-line no-unused-vars
  onMove(by: -1 | 1): void;
  onRemove(): void;
};

/** One step of an exit template: what, who confirms it, and when. */
export const ExitStepEditor = ({
  step,
  position,
  isLast,
  people,
  error,
  onChange,
  onMove,
  onRemove,
}: IExitStepEditor) => {
  const isAccess = step.kind === 'access';
  const name = `${isAccess ? 'Access' : 'Step'} ${position}`;
  const id = (field: string) => `${step.key}_${field}`;

  return (
    <div
      role="group"
      aria-label={name}
      className={`onboarding-card onboarding-step${
        isAccess ? ' has-choice' : ''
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
        label={isAccess ? 'Account or pass' : 'What needs to be done'}
        id={id('title')}
        labelFor={id('title')}
        maxLength={120}
        value={step.title}
        error={error}
        onChange={(e) => onChange({ title: e.target.value })}
      />
      <OwnerSelect
        value={step.owner}
        people={people}
        withoutLeaver={isAccess}
        onChange={(owner) => onChange({ owner })}
      />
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
              { value: 'before', label: 'before the last day' },
              { value: 'after', label: 'after the last day' },
            ]}
            onChange={(next) =>
              onChange({ when: next as ExitStepDraft['when'] })
            }
          />
        </div>
      </div>
      {isAccess && (
        <label className="ask-hr__field">
          Time
          <input
            type="time"
            value={step.time}
            onChange={(e) => onChange({ time: e.target.value })}
          />
        </label>
      )}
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
