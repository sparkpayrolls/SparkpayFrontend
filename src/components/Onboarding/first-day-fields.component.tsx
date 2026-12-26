import { InputV2 } from '../Input/Input.component';
import { FirstDayDraft } from './onboarding.helpers';

type IFirstDayFields = {
  firstDay: FirstDayDraft;
  // eslint-disable-next-line no-unused-vars
  onChange(firstDay: FirstDayDraft): void;
};

/** Where to go on the first day, when, and who to ask for. */
export const FirstDayFields = ({ firstDay, onChange }: IFirstDayFields) => {
  const box = (
    field: keyof FirstDayDraft,
    label: string,
    maxLength?: number,
  ) => (
    <InputV2
      label={label}
      id={`first_day_${field}`}
      labelFor={`first_day_${field}`}
      type={field === 'time' ? 'time' : 'text'}
      maxLength={maxLength}
      value={firstDay[field]}
      onChange={(e) => onChange({ ...firstDay, [field]: e.target.value })}
    />
  );

  return (
    <>
      {box('time', 'Time')}
      {box('place', 'Where to go', 200)}
      {box('askFor', 'Who to ask for', 120)}
      {box('bring', 'What to bring', 300)}
    </>
  );
};
