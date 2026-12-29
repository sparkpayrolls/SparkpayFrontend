import classNames from 'classnames';

type Props = {
  checked: boolean;
  onChange: (_on: boolean) => void;
  /** Read by screen readers; the words beside it are usually visible too */
  label: string;
  disabled?: boolean;
  id?: string;
  className?: string;
};

/** On or off. Green when on (design system, 29 December 2026). */
export const Switch = ({
  checked,
  onChange,
  label,
  disabled,
  id,
  className,
}: Props) => (
  <input
    id={id}
    type="checkbox"
    role="switch"
    className={classNames('sp-switch', className)}
    checked={checked}
    aria-checked={checked}
    aria-label={label}
    disabled={disabled}
    onChange={(e) => onChange(e.target.checked)}
  />
);
