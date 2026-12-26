import { ExitReason } from 'src/api/types';
import { Options } from '../AskHr/options.component';
import { REASONS } from './exit.helpers';

type IReasonSelect = {
  value: ExitReason;
  // eslint-disable-next-line no-unused-vars
  onChange(value: ExitReason): void;
};

export const ReasonSelect = ({ value, onChange }: IReasonSelect) => (
  <label className="ask-hr__field">
    Reason (only administrators see this)
    <select
      value={value}
      onChange={(e) => onChange(e.target.value as ExitReason)}
    >
      <Options options={REASONS} />
    </select>
  </label>
);
