import { useEffect, useRef, useState } from 'react';

export type LeaveMenuItem = {
  label: string;
  onSelect(): void;
  danger?: boolean;
  disabled?: boolean;
};

/** One "More" button with the few things a row can do (M04-07). */
export const LeaveMoreMenu = ({
  label,
  items,
}: {
  /** Names the row, such as "More for Annual leave" */
  label: string;
  items: LeaveMenuItem[];
}) => {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return undefined;
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent) {
        if (event.key === 'Escape') setOpen(false);
        return;
      }
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);

    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  if (!items.length) return null;

  return (
    <div className="leave-more" ref={box}>
      <button
        type="button"
        className="leave-more__button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((now) => !now)}
      >
        <span aria-hidden="true">•••</span>
      </button>
      {open && (
        <ul className="leave-more__menu" role="menu">
          {items.map((item) => (
            <li key={item.label} role="none">
              <button
                type="button"
                role="menuitem"
                disabled={item.disabled}
                className={item.danger ? 'is-danger' : undefined}
                onClick={() => {
                  setOpen(false);
                  item.onSelect();
                }}
              >
                {item.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
