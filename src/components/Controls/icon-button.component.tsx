import classNames from 'classnames';
import Link from 'next/link';
import { ButtonHTMLAttributes, forwardRef } from 'react';
import { Icon } from '../Icon/icon.component';
import { IconName } from '../Icon/icon-paths';

type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & {
  icon: IconName;
  /** Read by screen readers and shown on hover and keyboard focus */
  label: string;
  /** No border, for row actions inside a table */
  bare?: boolean;
  /** Opens a page instead of doing something */
  href?: string;
};

/**
 * A square button with only an icon: 40px, 44px on phones. Its name shows on
 * hover and keyboard focus and is read by screen readers.
 */
export const IconButton = forwardRef<HTMLButtonElement, Props>(
  ({ icon, label, bare, href, className, type = 'button', ...rest }, ref) => {
    const classes = classNames('sp-icon-button', className, { 'is-bare': bare });
    const inner = (
      <>
        <Icon name={icon} size={20} />
        <span className="sp-icon-button__tip" aria-hidden="true">
          {label}
        </span>
      </>
    );
    if (href) {
      return (
        <Link href={href}>
          <a className={classes} aria-label={label}>
            {inner}
          </a>
        </Link>
      );
    }

    return (
      <button
        ref={ref}
        type={type}
        className={classes}
        aria-label={label}
        {...rest}
      >
        {inner}
      </button>
    );
  },
);
IconButton.displayName = 'IconButton';
