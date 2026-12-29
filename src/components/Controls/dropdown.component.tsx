import classNames from 'classnames';
import {
  KeyboardEvent,
  ReactNode,
  useEffect,
  useRef,
  useState,
} from 'react';
import { Icon } from '../Icon/icon.component';
import { useControlId } from './use-control-id';

export type DropdownOption<T extends string = string> = {
  value: T;
  label: string;
  disabled?: boolean;
};

type Props<T extends string> = {
  /** Names the choice; read out with the value, shown when not hidden */
  label: string;
  /** In a toolbar the label is only for screen readers */
  hideLabel?: boolean;
  value: T | '';
  options: DropdownOption<T>[];
  onChange: (_value: T) => void;
  /** Shown while nothing is chosen */
  placeholder?: string;
  /** 40px in a toolbar, 52px in a form */
  size?: 'toolbar' | 'form';
  disabled?: boolean;
  /** Says what to fix; the box turns red */
  error?: string;
  hint?: ReactNode;
  /** The list lines up with the right edge of the box */
  alignRight?: boolean;
  className?: string;
};

/** More options than this get a search box. */
export const SEARCH_FROM = 8;
/** About how tall the open list may be before it scrolls inside. */
const LIST_ROOM = 300;

/**
 * The one dropdown (design system, 29 December 2026). Never the device's own
 * list: it closes on Escape, a click outside and after a choice, works with
 * the keyboard, searches long lists and opens upward when there is no room.
 */
export const Dropdown = <T extends string>({
  label,
  hideLabel,
  value,
  options,
  onChange,
  placeholder = 'Choose one',
  size = 'toolbar',
  disabled,
  error,
  hint,
  alignRight,
  className,
}: Props<T>) => {
  const id = useControlId('sp-dropdown');
  const labelId = `${id}-label`;
  const buttonId = `${id}-button`;
  const listId = `${id}-list`;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [up, setUp] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const searchable = options.length >= SEARCH_FROM;
  const words = query.trim().toLowerCase();
  const shown = words
    ? options.filter((one) => one.label.toLowerCase().includes(words))
    : options;
  const chosen = options.find((one) => one.value === value);

  useEffect(() => {
    if (!open) return undefined;
    const close = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);

    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    if (searchable) search.current?.focus();
    else list.current?.focus();
  }, [open, searchable]);

  useEffect(() => {
    if (!open) return;
    list.current
      ?.querySelector(`[data-index="${active}"]`)
      ?.scrollIntoView?.({ block: 'nearest' });
  }, [open, active]);

  const openList = () => {
    if (disabled) return;
    const box = button.current?.getBoundingClientRect();
    if (box && typeof window !== 'undefined') {
      const below = window.innerHeight - box.bottom;
      setUp(below < LIST_ROOM && box.top > below);
    }
    setQuery('');
    setActive(Math.max(0, options.findIndex((one) => one.value === value)));
    setOpen(true);
  };
  const close = () => {
    setOpen(false);
    button.current?.focus();
  };
  const choose = (option?: DropdownOption<T>) => {
    if (!option || option.disabled) return;
    onChange(option.value);
    close();
  };

  const onListKey = (event: KeyboardEvent) => {
    const last = shown.length - 1;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive((now) => Math.min(last, now + 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((now) => Math.max(0, now - 1));
    } else if (event.key === 'Home') {
      event.preventDefault();
      setActive(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      setActive(Math.max(0, last));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      choose(shown[active]);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      close();
    } else if (event.key === 'Tab') {
      setOpen(false);
    }
  };

  const onButtonKey = (event: KeyboardEvent) => {
    if (['ArrowDown', 'ArrowUp'].includes(event.key)) {
      event.preventDefault();
      openList();
    }
  };

  return (
    <div
      ref={root}
      className={classNames('sp-dropdown', `is-${size}`, className, {
        'is-bad': !!error,
      })}
    >
      <span
        id={labelId}
        className={hideLabel ? 'sr-only' : 'sp-dropdown__label'}
      >
        {label}
      </span>
      <div className="sp-dropdown__box">
      <button
        ref={button}
        id={buttonId}
        type="button"
        // what is chosen, for tests and tools that read a field's value
        value={value}
        className="sp-dropdown__button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-labelledby={`${labelId} ${buttonId}`}
        aria-describedby={error || hint ? `${id}-note` : undefined}
        aria-controls={open ? listId : undefined}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : openList())}
        onKeyDown={onButtonKey}
      >
        <span className={classNames({ 'is-placeholder': !chosen })}>
          {chosen ? chosen.label : placeholder}
        </span>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size={18} />
      </button>
      {open && (
        <div
          className={classNames('sp-dropdown__menu', {
            'is-up': up,
            'is-right': alignRight,
          })}
        >
          {searchable && (
            <div className="sp-dropdown__search">
              <Icon name="search" size={16} />
              <input
                ref={search}
                type="text"
                value={query}
                placeholder="Search"
                aria-label={`Search ${label.toLowerCase()}`}
                aria-controls={listId}
                aria-activedescendant={
                  shown[active] ? `${id}-option-${active}` : undefined
                }
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActive(0);
                }}
                onKeyDown={onListKey}
              />
            </div>
          )}
          <ul
            ref={list}
            id={listId}
            role="listbox"
            tabIndex={-1}
            aria-labelledby={labelId}
            aria-activedescendant={
              shown[active] ? `${id}-option-${active}` : undefined
            }
            className="sp-dropdown__list"
            onKeyDown={onListKey}
          >
            {shown.map((option, index) => (
              <li
                key={option.value}
                id={`${id}-option-${index}`}
                data-index={index}
                data-value={option.value}
                role="option"
                aria-selected={option.value === value}
                aria-disabled={option.disabled || undefined}
                className={classNames('sp-dropdown__option', {
                  'is-active': index === active,
                })}
                onMouseDown={(event) => event.preventDefault()}
                onMouseEnter={() => setActive(index)}
                onClick={() => choose(option)}
              >
                <span>{option.label}</span>
                {option.value === value && <Icon name="check" size={16} />}
              </li>
            ))}
          </ul>
          {shown.length === 0 && (
            <p className="sp-dropdown__none" role="status">
              Nothing matches. Try another word.
            </p>
          )}
        </div>
      )}
      </div>
      {error && (
        <span id={`${id}-note`} className="sp-dropdown__error" role="alert">
          {error}
        </span>
      )}
      {!error && hint && (
        <span id={`${id}-note`} className="sp-dropdown__hint">
          {hint}
        </span>
      )}
    </div>
  );
};
