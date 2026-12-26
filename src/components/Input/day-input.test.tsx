import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import moment from 'moment';
import { readDay } from 'src/helpers/day';
import { InputV2 } from './Input.component';

const Box = (props: {
  start?: string;
  min?: string;
  required?: boolean;
  // eslint-disable-next-line no-unused-vars
  onDay?(day: string): void;
}) => {
  const [day, setDay] = useState(props.start ?? '2026-12-09');
  return (
    <InputV2
      label="Last day"
      id="last_day"
      labelFor="last_day"
      type="date"
      min={props.min}
      required={props.required}
      value={day}
      onChange={(e) => {
        setDay(e.target.value);
        props.onDay?.(e.target.value);
      }}
    />
  );
};
const box = () => screen.getByLabelText('Last day') as HTMLInputElement;

it.each([
  ['December 28, 2026', '2026-12-28'],
  ['28 December 2026', '2026-12-28'],
  ['Dec 28 2026', '2026-12-28'],
  ['2026-12-28', '2026-12-28'],
  // the day comes first, as people write it here
  ['3/4/2027', '2027-04-03'],
  ['February 30, 2026', null],
  ['soon', null],
])('reads "%s" as %s', (text, day) => {
  expect(readDay(text)).toBe(day);
});

it('writes the day in full and passes it on as 2026-12-28', () => {
  const onDay = jest.fn();
  render(<Box onDay={onDay} />);
  expect(box().value).toBe('December 9, 2026');
  expect(box().readOnly).toBe(false);

  fireEvent.change(box(), { target: { value: '28/12/2026' } });
  expect(onDay).toHaveBeenLastCalledWith('2026-12-28');
  expect(box().value).toBe('December 28, 2026');
});

it('opens a calendar that starts on Monday, and picks a day', () => {
  const onDay = jest.fn();
  render(<Box onDay={onDay} />);
  fireEvent.mouseDown(box());
  const names = Array.from(
    document.querySelectorAll('.ant-picker-content th'),
  );
  expect(names.map((name) => name.textContent)).toEqual(
    'Mon Tue Wed Thu Fri Sat Sun'.split(' '),
  );
  fireEvent.click(screen.getByTitle('2026-12-15'));
  expect(onDay).toHaveBeenLastCalledWith('2026-12-15');
  // the rest of the website keeps its own week
  expect(moment.locale()).toBe('en');
});

it('says how to write a day it cannot use, and keeps the last one', () => {
  const onDay = jest.fn();
  render(<Box min="2026-12-05" onDay={onDay} />);
  fireEvent.focus(box());
  fireEvent.change(box(), { target: { value: '2026-12-01' } });
  fireEvent.blur(box());
  expect(onDay).not.toHaveBeenCalled();
  expect(screen.getByRole('alert').textContent).toMatch(/December 28, 2026/);
});

it('can be emptied only when it is optional', () => {
  const onDay = jest.fn();
  const { unmount } = render(<Box required onDay={onDay} />);
  fireEvent.change(box(), { target: { value: '' } });
  expect(onDay).not.toHaveBeenCalled();
  unmount();

  render(<Box onDay={onDay} />);
  fireEvent.change(box(), { target: { value: '' } });
  expect(onDay).toHaveBeenLastCalledWith('');
});
