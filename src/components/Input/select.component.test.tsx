import { fireEvent, render, screen } from '@testing-library/react';
import { chosen, dropdown, pick } from '../../../test/dropdown';
import { Select } from './select.component';

describe('Select (V-19)', () => {
  it('is the shared dropdown for a list of options, and gives back the value', async () => {
    const onChange = jest.fn();
    render(
      <Select
        label="Frequency"
        placeholder="Frequency"
        value="once"
        onChange={onChange}
        options={[
          { value: 'once', label: 'One Time' },
          { value: 'recurring', label: 'Recurring' },
        ]}
      />,
    );

    expect(chosen('Frequency')).toBe('One Time');
    expect(document.querySelector('.ant-select')).toBeNull();
    await pick('Frequency', 'Recurring');
    expect(onChange).toHaveBeenCalledWith('recurring', {
      value: 'recurring',
      label: 'Recurring',
    });
  });

  it('reads Select.Option children, keeps a number value and remembers an uncontrolled choice', async () => {
    const onChange = jest.fn();
    render(
      <Select label="Year" defaultValue={2025} onChange={onChange}>
        <Select.Option value={2025}>2025</Select.Option>
        <Select.Option value={2026}>2026</Select.Option>
      </Select>,
    );

    expect(chosen('Year')).toBe('2025');
    await pick('Year', '2026');
    expect(onChange.mock.calls[0][0]).toBe(2026);
    expect(chosen('Year')).toBe('2026');
  });

  it('tells the form it was touched when focus leaves it', () => {
    const onBlur = jest.fn();
    render(
      <>
        <Select
          label="Country"
          value={undefined}
          onBlur={onBlur}
          options={[{ value: 'ng', label: 'Nigeria' }]}
        />
        <button type="button">After</button>
      </>,
    );
    fireEvent.blur(dropdown('Country'), {
      relatedTarget: screen.getByRole('button', { name: 'After' }),
    });

    expect(onBlur).toHaveBeenCalledTimes(1);
  });

  it('shows the error under the box', () => {
    render(
      <Select
        label="Bank Name"
        value={undefined}
        error="Choose a bank"
        options={[{ value: 'b1', label: 'Bank one' }]}
      />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Choose a bank');
  });

  it('keeps AntD where a plain list cannot do the job', () => {
    render(
      <Select label="People" mode="multiple" value={[]}>
        <Select.Option value="a">Ada</Select.Option>
      </Select>,
    );

    expect(document.querySelector('.ant-select')).not.toBeNull();
  });
});
