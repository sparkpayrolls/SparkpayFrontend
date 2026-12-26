import classNames from 'classnames';
import { describeError } from 'src/helpers/errors/notify-error';

interface FormErrorProps {
  /** what the form's submit threw; nothing is shown while it is empty */
  error: unknown;
  /** names the action, such as "Role not saved" */
  title: string;
  className?: string;
}

/**
 * Failure message that stays on the form until the next try. Clear `error`
 * when the form is submitted again.
 */
export const FormError = ({ error, title, className }: FormErrorProps) => {
  const details = error ? describeError(error, title) : null;
  const visible = details && details.kind !== 'cancelled' ? details : null;

  // The region stays mounted so screen readers announce text added to it.
  return (
    <div role="alert">
      {visible && (
        <div className={classNames('form-error', className)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/svgs/toast-error-icon.svg" alt="" aria-hidden="true" />
          <div>
            <p className="form-error__title">{visible.title}</p>
            <p className="form-error__message">{visible.message}</p>
          </div>
        </div>
      )}
    </div>
  );
};
