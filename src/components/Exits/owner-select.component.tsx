import { ExitPerson } from 'src/api/types';
import { Dropdown } from '@/components/Controls';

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
  <div className="ask-hr__field">
    <Dropdown
      label="Who confirms it"
      size="form"
      value={value}
      placeholder="Choose someone"
      options={[
        ...(withoutLeaver
          ? []
          : [{ value: 'leaver', label: 'The person leaving' }]),
        { value: 'manager', label: 'Their line manager' },
        // administrators, by name
        ...people.map(({ id, name }) => ({ value: id, label: name })),
      ]}
      onChange={onChange}
    />
  </div>
);
