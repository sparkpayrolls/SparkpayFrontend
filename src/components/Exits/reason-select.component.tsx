import { ExitReason } from 'src/api/types';
import { REASONS } from './exit.helpers';
import { Dropdown } from '@/components/Controls';

type IReasonSelect = {
  value: ExitReason;
  // eslint-disable-next-line no-unused-vars
  onChange(value: ExitReason): void;
};

export const ReasonSelect = ({ value, onChange }: IReasonSelect) => (
  <div className="ask-hr__field">
    <Dropdown
      label="Reason (only administrators see this)"
      size="form"
      value={value}
      options={REASONS}
      onChange={(next) => onChange(next as ExitReason)}
    />
  </div>
);
