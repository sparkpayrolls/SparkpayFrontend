import { ExitPerson } from 'src/api/types';
import { Options } from '../AskHr/options.component';

type IOwnerSelect = {
  value: string;
  people: ExitPerson[];
  /** Nobody confirms that their own access is closed. */
  withoutLeaver?: boolean;
  // eslint-disable-next-line no-unused-vars
  onChange(value: string): void;
};

/** The one person who can confirm a step. */
export const OwnerSelect = ({
  value,
  people,
  withoutLeaver,
  onChange,
}: IOwnerSelect) => (
  <label className="ask-hr__field">
    Who confirms it
    <select value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">Choose someone</option>
      {!withoutLeaver && <option value="leaver">The person leaving</option>}
      <option value="manager">Their line manager</option>
      <optgroup label="Administrators">
        <Options
          options={people.map(({ id, name }) => ({ value: id, label: name }))}
        />
      </optgroup>
    </select>
  </label>
);
