import NiceModal from '@ebay/nice-modal-react';
import { useRouter } from 'next/router';
import { useState } from 'react';
import { toast } from 'react-toastify';
import { $api } from 'src/api';
import { LetterDetails } from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { Button } from '../Button/Button.component';
import { personName } from '../EmploymentProfile/employment-profile.helpers';
import { formatDay } from '../HrDocument/hr-document.helpers';
import { confirmation } from '../Modals/ConfirmationModal.component';
import { ReplacePdfModal } from './replace-pdf-modal.component';

type ILetterProgress = {
  letter: LetterDetails;
  canWrite: boolean;
  // eslint-disable-next-line no-unused-vars
  onChange(letter: LetterDetails): void;
};

/** A letter that has left draft: where it is and what HR can do (M06-06). */
export const LetterProgress = ({
  letter,
  canWrite,
  onChange,
}: ILetterProgress) => {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const can = (action: LetterDetails['actions'][number]) =>
    canWrite && letter.actions.includes(action);

  const run = async (failure: string, action: () => Promise<void>) => {
    setBusy(true);
    try {
      await action();
    } catch (error) {
      notifyError(error, failure);
      // someone else may have changed it, so show where it is now
      await $api.letter.getLetter(letter.id).then(onChange, () => undefined);
    } finally {
      setBusy(false);
    }
  };

  const remind = () =>
    run('Reminder not sent', async () => {
      onChange(await $api.letter.act(letter.id, 'remind'));
      toast.success('Reminder on its way');
    });

  const resend = () =>
    run('Email not sent', async () => {
      onChange(await $api.letter.act(letter.id, 'resend-email'));
      toast.success('Email on its way');
    });

  const cancel = async () => {
    const sure = await confirmation({
      title: 'Cancel this letter?',
      text: 'It can no longer be signed. This cannot be undone.',
      okText: 'Cancel letter',
      cancelText: 'Keep it',
    });
    if (!sure) return;
    await run('Letter not cancelled', async () => {
      onChange(await $api.letter.act(letter.id, 'cancel'));
      toast.success('Letter cancelled');
    });
  };

  const replace = async () => {
    if (letter.source === 'upload') {
      const next = (await NiceModal.show(ReplacePdfModal, {
        letterId: letter.id,
      })) as LetterDetails;
      await router.push(`/employees/letters/${next.id}`);
      return;
    }
    const sure = await confirmation({
      title: 'Replace this letter?',
      text: 'This version is cancelled now and any signature on it is cleared. You then correct the new version and send it.',
      okText: 'Replace',
      cancelText: 'Keep it',
    });
    if (!sure) return;
    await run('Letter not replaced', async () => {
      const next = await $api.letter.replace(letter.id);
      await router.push(`/employees/letters/${next.id}`);
    });
  };

  return (
    <section className="hr-document__section">
      {letter.emailFailed && (
        <p role="alert" className="text__danger">
          The last email about this letter was not sent.{' '}
          {canWrite && (
            <button type="button" onClick={resend} disabled={busy}>
              Send it again
            </button>
          )}
        </p>
      )}
      {letter.declineReason && (
        <p>
          <strong>Reason for declining:</strong> {letter.declineReason}
        </p>
      )}
      <dl>
        <dt>Signs for the company</dt>
        <dd>
          {personName(letter.signatory)}
          {letter.order === 'employee_first' && ', after the employee'}
        </dd>
        <dt>Sign by</dt>
        <dd>{formatDay(letter.signBy)}</dd>
        {letter.remindedOn && (
          <>
            <dt>Last reminder</dt>
            <dd>{formatDay(letter.remindedOn)}</dd>
          </>
        )}
      </dl>
      <div className="hr-document__actions">
        {can('remind') && (
          <Button label="Send a reminder" onClick={remind} disabled={busy} />
        )}
        {can('replace') && (
          <Button label="Replace" onClick={replace} disabled={busy} />
        )}
        {can('cancel') && (
          <Button
            label="Cancel letter"
            danger
            onClick={cancel}
            disabled={busy}
          />
        )}
      </div>
    </section>
  );
};
