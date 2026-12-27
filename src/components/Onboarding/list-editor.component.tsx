import { TextareaHTMLAttributes, useEffect, useRef } from 'react';
import { GlyphButton } from './onboarding-frame.component';

type IListEditor = {
  /** read out for each box, with its number: "New hire question 1" */
  name: string;
  values: string[];
  max: number;
  addLabel: string;
  error?: string;
  /** words shown in front of each box, such as "Day" */
  prefix?: string;
  isInline?: boolean;
  /** which boxes the problem is about; all of them when it says none */
  // eslint-disable-next-line no-unused-vars
  isWrong?(value: string): boolean;
  inputProps?: TextareaHTMLAttributes<HTMLTextAreaElement>;
  // eslint-disable-next-line no-unused-vars
  onChange(values: string[]): void;
};

/** A few short answers, each in a box of its own. */
export const ListEditor = ({
  name,
  values,
  max,
  addLabel,
  error,
  prefix,
  isInline,
  isWrong,
  inputProps,
  onChange,
}: IListEditor) => {
  const list = useRef<HTMLOListElement>(null);
  const added = useRef(false);
  const someWrong = !!isWrong && values.some(isWrong);
  const errorId = `${name.replace(/\W+/g, '-').toLowerCase()}-error`;

  useEffect(() => {
    if (!added.current) return;
    added.current = false;
    list.current?.querySelector<HTMLElement>('li:last-child textarea')?.focus();
  }, [values.length]);

  return (
    <div className={isInline ? 'list-editor is-inline' : 'list-editor'}>
      <ol ref={list}>
        {values.map((value, index) => (
          <li key={`${name} ${index + 1}`}>
            <span aria-hidden="true">{prefix || index + 1}</span>
            {/* grows with a long question, but never takes a new line */}
            <textarea
              rows={1}
              {...inputProps}
              aria-label={`${name} ${index + 1}`}
              aria-invalid={!!error && (!someWrong || isWrong(value))}
              aria-describedby={errorId}
              value={value}
              onChange={(e) =>
                onChange(
                  values.map((old, at) =>
                    at === index ? e.target.value.replace(/\n+/g, ' ') : old,
                  ),
                )
              }
            />
            <GlyphButton
              name="remove"
              label={`Remove ${name.toLowerCase()} ${index + 1}`}
              onClick={() => onChange(values.filter((_, at) => at !== index))}
            />
          </li>
        ))}
      </ol>
      {values.length < max && (
        <button
          type="button"
          className="onboarding-link"
          onClick={() => {
            added.current = true;
            onChange([...values, '']);
          }}
        >
          {addLabel}
        </button>
      )}
      <p id={errorId} role="alert" className="onboarding-problem">
        {error}
      </p>
    </div>
  );
};
