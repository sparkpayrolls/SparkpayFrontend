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
    Why they are leaving
    <select
      value={value}
      onChange={(e) => onChange(e.target.value as ExitReason)}
    >
      <Options options={REASONS} />
    </select>
    <span className="text__text-sm">
      Only administrators see this. It is not shown to them or their manager.
    </span>
  </label>
);
