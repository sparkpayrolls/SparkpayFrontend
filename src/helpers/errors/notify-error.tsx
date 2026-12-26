import { toast } from 'react-toastify';
import { HttpError } from 'src/api/repo/http.error';

export const ERROR_TOAST_MS = 8000;

/** The words to show for any error: a title that names the action, and why. */
export const describeError = (error: unknown, title: string) => {
  const { message, kind, title: ownTitle } = HttpError.parse(error);

  return { title: ownTitle || title, message, kind };
};

/**
 * Pop-up for a background action that failed. `title` names the action, such
 * as "Payroll not paused". For a form, use FormError so the text stays put.
 */
export const notifyError = (error: unknown, title: string) => {
  const details = describeError(error, title);
  if (details.kind === 'cancelled') {
    return;
  }

  toast.error(
    <span>
      <strong>{details.title}</strong>
      <br />
      {details.message}
    </span>,
    {
      autoClose: ERROR_TOAST_MS,
      // the same failure replaces itself instead of stacking up
      toastId: `${details.title}: ${details.message}`,
      role: 'alert',
    },
  );
};

/**
 * For data a screen loads by itself. A page someone may not see hides that part
 * already, and an ended session goes to log in, so those two need no pop-up.
 */
export const notifyLoadError = (error: unknown, title: string) => {
  if (!['access', 'session'].includes(describeError(error, title).kind)) {
    notifyError(error, title);
  }
};
