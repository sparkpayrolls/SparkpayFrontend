import classNames from 'classnames';
import { KeyboardEvent, useEffect, useRef, useState } from 'react';
import { Icon } from '../Icon/icon.component';
import { IconName } from '../Icon/icon-paths';
import { IconButton } from './icon-button.component';

export type RowMenuItem = {
  key: string;
  label: string;
  icon?: IconName;
  onSelect: () => void;
  /** Red, and always put last */
  danger?: boolean;
  disabled?: boolean;
};

type Props = {
  /** Read by screen readers, for example "More for Annual leave" */
  label: string;
  items: RowMenuItem[];
  className?: string;
};

/**
 * The three-dot menu at the end of a row. A delete item goes last and is red,
 * whatever order it is given in.
 */
export const RowMenu = ({ label, items, className }: Props) => {
  const [open, setOpen] = useState(false);
  const [up, setUp] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const ordered = [
    ...items.filter((one) => !one.danger),
    ...items.filter((one) => one.danger),
  ];

  useEffect(() => {
    if (!open) return undefined;
    const close = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    menu.current
      ?.querySelector<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')
      ?.focus();

    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  const show = () => {
    const box = trigger.current?.getBoundingClientRect();
    if (box && typeof window !== 'undefined') {
      const below = window.innerHeight - box.bottom;
      setUp(below < 220 && box.top > below);
    }
    setOpen(true);
  };
  const close = () => {
    setOpen(false);
    trigger.current?.focus();
  };
  const onKey = (event: KeyboardEvent) => {
    const buttons = Array.from(
      menu.current?.querySelectorAll<HTMLButtonElement>(
        '[role="menuitem"]:not(:disabled)',
      ) ?? [],
    );
    const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      buttons[(at + 1) % buttons.length]?.focus();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      buttons[(at - 1 + buttons.length) % buttons.length]?.focus();
    } else if (event.key === 'Home') {
      event.preventDefault();
      buttons[0]?.focus();
    } else if (event.key === 'End') {
      event.preventDefault();
      buttons[buttons.length - 1]?.focus();
    } else if (event.key === 'Tab') {
      setOpen(false);
    }
  };

  return (
    <div ref={root} className={classNames('sp-row-menu', className)}>
      <IconButton
        ref={trigger}
        icon="dots-vertical"
        label={label}
        bare
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => (open ? setOpen(false) : show())}
      />
      {open && (
        <div
          ref={menu}
          role="menu"
          aria-label={label}
          className={classNames('sp-row-menu__list', { 'is-up': up })}
          onKeyDown={onKey}
        >
          {ordered.map((item) => (
            <button
              key={item.key}
              type="button"
              role="menuitem"
              disabled={item.disabled}
              className={classNames('sp-row-menu__item', {
                'is-danger': item.danger,
              })}
              onClick={() => {
                setOpen(false);
                item.onSelect();
              }}
            >
              {item.icon && <Icon name={item.icon} size={18} />}
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
