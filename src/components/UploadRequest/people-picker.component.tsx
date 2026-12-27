import { useCallback, useEffect, useRef, useState } from 'react';
import { $api } from 'src/api';
import { Employee } from 'src/api/types';
import { Util } from 'src/helpers/util';
import { Select } from '../Input/select.component';
import { Person } from './upload-request.helpers';

type IPeoplePicker = {
  label?: string;
  people: Person[];
  error?: string;
  // eslint-disable-next-line no-unused-vars
  onChange(people: Person[]): void;
};

/** Picks one or more employees by searching their name or email. */
export const PeoplePicker = ({
  label = 'Who should upload it',
  people,
  error,
  onChange,
}: IPeoplePicker) => {
  const [found, setFound] = useState<Person[]>([]);
  const [loading, setLoading] = useState(false);
  const latest = useRef(0);
  // an answer after the form has closed is dropped
  useEffect(
    () => () => {
      latest.current = -1;
    },
    [],
  );

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const onSearch = useCallback(
    Util.debounce(async (search: string) => {
      if (!search || latest.current < 0) {
        return;
      }
      latest.current += 1;
      const mine = latest.current;
      setLoading(true);
      try {
        const { data }: { data: Employee[] } = await $api.employee.getEmployees(
          { search, status: 'active', limit: 10 },
        );
        if (mine === latest.current) {
          setFound(
            data.map(({ id, firstname, lastname }) => ({
              id,
              name: `${firstname} ${lastname}`,
            })),
          );
        }
      } catch {
        // the list stays as it was
      } finally {
        if (mine === latest.current) {
          setLoading(false);
        }
      }
    }, 400),
    [],
  );

  // chosen people stay in the list, so their names keep showing
  const options = [
    ...people,
    ...found.filter(({ id }) => !people.some((person) => person.id === id)),
  ];

  return (
    <Select<string[]>
      label={label}
      mode="multiple"
      error={error}
      showSearch
      filterOption={false}
      loading={loading}
      placeholder="Search by name or email"
      value={people.map(({ id }) => id)}
      onSearch={onSearch}
      onChange={(ids) =>
        onChange(
          options.filter(({ id }) => (ids as unknown as string[]).includes(id)),
        )
      }
      notFoundContent={null}
    >
      {options.map(({ id, name }) => (
        <Select.Option key={id} value={id}>
          {name}
        </Select.Option>
      ))}
    </Select>
  );
};
