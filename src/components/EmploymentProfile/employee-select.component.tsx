import { useCallback, useState } from 'react';
import { $api } from 'src/api';
import { Employee } from 'src/api/types';
import { Util } from 'src/helpers/util';
import { Select } from '../Input/select.component';

type IEmployeeSelect = {
  label: string;
  value: string;
  /** Shown for the current value before any search. */
  initialOption?: { id: string; name: string } | null;
  error?: string;
  allowClear?: boolean;
  placeholder?: string;
  // eslint-disable-next-line no-unused-vars
  onChange(employeeId: string): void;
};

/** Picks one of the company's employees by searching their name or email. */
export const EmployeeSelect = (props: IEmployeeSelect) => {
  const [options, setOptions] = useState<{ id: string; name: string }[]>(
    props.initialOption ? [props.initialOption] : [],
  );
  const [loading, setLoading] = useState(false);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const onSearch = useCallback(
    Util.debounce((search: string) => {
      if (!search) {
        return;
      }
      setLoading(true);
      $api.employee
        .getEmployees({ search, limit: 10 })
        .then(({ data }: { data: Employee[] }) => {
          setOptions(
            data.map((employee) => ({
              id: employee.id,
              name: `${employee.firstname} ${employee.lastname}`,
            })),
          );
        })
        .catch(() => {
          /** the list stays as it was */
        })
        .finally(() => setLoading(false));
    }, 400),
    [],
  );

  return (
    <Select<string>
      label={props.label}
      error={props.error}
      showSearch
      allowClear={props.allowClear}
      filterOption={false}
      loading={loading}
      placeholder={props.placeholder || 'Search by name or email'}
      value={props.value || undefined}
      onSearch={onSearch}
      onChange={(value) => props.onChange((value as string) || '')}
      notFoundContent={null}
    >
      {options.map((option) => (
        <Select.Option key={option.id} value={option.id}>
          {option.name}
        </Select.Option>
      ))}
    </Select>
  );
};
