import { Select as S } from 'antd';
import { SelectValue } from 'antd/lib/select';
import classNames from 'classnames';
import {
  Children,
  FocusEvent,
  isValidElement,
  PropsWithChildren,
  ReactNode,
  useRef,
  useState,
} from 'react';
import { Dropdown, DropdownOption } from '../Controls';
import { Container } from '../Shared/container.component';
import { ISelect } from '../types';
import { Text } from '../Typography/Text';

export type ISelectProps<T> = PropsWithChildren<ISelect<T>>;

type Choice = { option: DropdownOption; value: unknown };

/** The words of an option, when they are plain words. */
const wordsOf = (node: ReactNode): string | null => {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) {
    const parts = node.map(wordsOf);

    return parts.some((part) => part === null) ? null : parts.join('');
  }

  return null;
};

/**
 * V-19: the options as the shared Dropdown takes them, or null when this
 * select needs more than a plain list (several at once, a search on the
 * server, options drawn with more than words).
 */
const plainChoices = <T,>(props: ISelectProps<T>): Choice[] | null => {
  const { mode, onSearch, open, autoFocus, optionLabelProp, dropdownRender } =
    props;
  if (mode || onSearch || open !== undefined || autoFocus) return null;
  if (optionLabelProp || dropdownRender) return null;

  if (props.options) {
    const choices = props.options.map((one) => {
      const label = wordsOf(one.label as ReactNode);

      return label === null || one.value === undefined
        ? null
        : {
            option: { value: String(one.value), label, disabled: one.disabled },
            value: one.value,
          };
    });

    return choices.some((one) => one === null) ? null : (choices as Choice[]);
  }

  const choices: (Choice | null)[] = [];
  Children.toArray(props.children).forEach((child) => {
    if (!isValidElement(child)) return;
    const { value, children, label, disabled } = child.props as {
      value?: unknown;
      children?: ReactNode;
      label?: ReactNode;
      disabled?: boolean;
    };
    const words = wordsOf(children ?? label);
    choices.push(
      words === null || value === undefined || value === null
        ? null
        : { option: { value: String(value), label: words, disabled }, value },
    );
  });

  return choices.some((one) => one === null) ? null : (choices as Choice[]);
};

/**
 * The shared Dropdown in place of the device's or AntD's list (V-19). Keeps
 * what callers give and get: the value they passed in, onChange with that
 * value, onBlur when focus leaves it.
 */
function PlainSelect<T extends SelectValue>({
  choices,
  ...props
}: ISelectProps<T> & { choices: Choice[] }) {
  const {
    label,
    error,
    className,
    containerClassName,
    style,
    placeholder,
    disabled,
    loading,
    value,
    defaultValue,
    onChange,
    onBlur,
  } = props;
  const box = useRef<HTMLDivElement>(null);
  const controlled = 'value' in props;
  const [own, setOwn] = useState<unknown>(defaultValue);
  const now = controlled ? value : own;
  const chosen = choices.find(
    (one) => now !== undefined && now !== null && one.value === now,
  );
  const words = typeof placeholder === 'string' ? placeholder : undefined;

  return (
    <Container
      className={classNames(
        'app-select-container app-select is-shared',
        containerClassName,
      )}
      style={style}
    >
      <div
        ref={box}
        onBlur={(event: FocusEvent<HTMLDivElement>) => {
          const next = event.relatedTarget as Node | null;
          if (next && box.current?.contains(next)) return;
          onBlur?.(event as unknown as FocusEvent<HTMLElement>);
        }}
      >
        <Dropdown
          label={label || words || 'Choose one'}
          hideLabel={!label}
          size={label ? 'form' : 'toolbar'}
          className={className}
          value={chosen?.option.value ?? ''}
          options={choices.map((one) => one.option)}
          placeholder={
            loading && !choices.length ? 'Loading' : words || 'Choose one'
          }
          disabled={disabled || (loading && !choices.length)}
          error={typeof error === 'string' && error ? error : undefined}
          onChange={(next) => {
            const picked = choices.find((one) => one.option.value === next);
            if (!picked) return;
            if (!controlled) setOwn(picked.value);
            (onChange as ((_v: unknown, _o: unknown) => void) | undefined)?.(
              picked.value,
              { value: picked.value, label: picked.option.label },
            );
          }}
        />
      </div>
    </Container>
  );
}

export function Select<T extends SelectValue>(props: ISelectProps<T>) {
  const [autocompleteDisabled, setAutocompleteDisabled] = useState(false);
  const [focused, setFocused] = useState(false);
  const choices = plainChoices(props);
  const {
    label,
    error,
    className,
    containerClassName,
    onFocus,
    style,
    ...selectProps
  } = props;

  if (choices) return <PlainSelect<T> {...props} choices={choices} />;

  let id: string | undefined;
  const selectClass = classNames('app-select', className, {
    [`has-error`]: !!error,
  });
  const containerClass = classNames(
    'app-select-container app-select',
    containerClassName,
    {
      'app-select-container--focused': focused,
    },
  );
  if (label) {
    id = label.toLowerCase().replace(/\s/gi, '_');
  }

  return (
    <Container className={containerClass} style={style}>
      {label && (
        <Text className="label text__label" element="label" htmlFor={id}>
          {label}
        </Text>
      )}
      <S
        id={id}
        {...selectProps}
        className={selectClass}
        onFocus={(e) => {
          if (!autocompleteDisabled) {
            const els = document.querySelectorAll(
              '.ant-select-selection-search-input',
            );
            Array.prototype.forEach.call(els, (el) => {
              el?.setAttribute('autocomplete', 'registration-select');
            });
            setAutocompleteDisabled(true);
          }
          setFocused(true);
          if (onFocus) {
            onFocus(e);
          }
        }}
        onBlur={(e) => {
          setFocused(false);
          props.onBlur && props.onBlur(e);
        }}
      />
      {error && (
        <Text className="input-v2--error__error text__text-sm text__danger">
          {error}
        </Text>
      )}
    </Container>
  );
}

Select.Option = S.Option;
