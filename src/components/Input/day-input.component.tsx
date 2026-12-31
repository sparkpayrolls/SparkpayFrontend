import { DatePicker } from 'antd';
import en from 'antd/lib/date-picker/locale/en_US';
import { useState } from 'react';
import { calendarLocale, DAY_FORMAT, readDay, toMoment } from 'src/helpers/day';

const locale = calendarLocale(en);

type IDayInput = {
  id?: string;
  /** 2026-12-28, or empty */
  value?: string;
  disabled?: boolean;
  required?: boolean;
  hasProblem?: boolean;
  /** The first and last day that can be chosen. */
  min?: string;
  max?: string;
  /** What the empty box says; "Choose a date" when not given. */
  placeholder?: string;
  'aria-label'?: string;
  'aria-describedby'?: string;
  onFocus?(): void;
  onBlur?(): void;
  // eslint-disable-next-line no-unused-vars
  onChange(day: string): void;
};

/** One day, written in full: typed, or chosen from the calendar (DS-04). */
export const DayInput = ({
  value,
  required,
  hasProblem,
  min,
  max,
  onFocus,
  onBlur,
  onChange,
  placeholder = 'Choose a date',
  ...input
}: IDayInput) => {
  const [isUnread, setIsUnread] = useState(false);
  const isOutside = (day: string) => (!!min && day < min) || (!!max && day > max);

  return (
    <div
      className="day-input"
      // sees each letter typed; the calendar only reports a finished choice
      onChange={(event) => {
        const text = (event.target as HTMLInputElement).value;
        const day = readDay(text);
        if (day && !isOutside(day) && day !== value) onChange(day);
        if (!text && !required) onChange('');
      }}
    >
      <DatePicker
        {...input}
        aria-required={required}
        aria-invalid={hasProblem || isUnread}
        className={`day-input__box${
          hasProblem || isUnread ? ' day-input__box--error' : ''
        }`}
        dropdownClassName="day-input__calendar"
        locale={locale}
        format={DAY_FORMAT}
        placeholder={placeholder}
        showToday={false}
        allowClear={!required}
        value={toMoment(value)}
        disabledDate={(day) => isOutside(day.format('YYYY-MM-DD'))}
        onChange={(day) => {
          setIsUnread(false);
          onChange(day ? day.format('YYYY-MM-DD') : '');
        }}
        // the library says "read only" until it is pressed, which is wrong for
        // anyone who hears the page read out
        inputRender={(box) => <input {...box} readOnly={false} />}
        onFocus={onFocus}
        onBlur={({ target }) => {
          const text = (target as HTMLInputElement).value;
          const day = readDay(text);
          setIsUnread(!!text && (!day || isOutside(day)));
          onBlur?.();
        }}
      />
      {isUnread && (
        <p role="alert" className="text__text-sm text__danger">
          {value
            ? 'That date cannot be used, so this one was kept.'
            : 'That date cannot be used.'}{' '}
          Write it like December 28, 2026.
        </p>
      )}
    </div>
  );
};
