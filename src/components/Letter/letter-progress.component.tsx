import { HrFacts, HrNotice } from '../HrPage/hr-page.component';
import { OnboardingCard } from '../Onboarding/onboarding-frame.component';
import NiceModal from '@ebay/nice-modal-react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useState } from 'react';
import { toast } from 'react-toastify';
import { $api } from 'src/api';
import { LetterDetails, LetterParty } from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { Button } from '../Button/Button.component';
import { personName } from '../EmploymentProfile/employment-profile.helpers';
import { formatDay } from '../HrDocument/hr-document.helpers';
import { confirmation } from '../Modals/ConfirmationModal.component';
import { SignLetterModal } from './sign-letter-modal.component';
import { LetterProof } from './letter-proof.component';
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

  const sign = async () => {
    onChange(
      (await NiceModal.show(SignLetterModal, { letter })) as LetterDetails,
    );
    toast.success('Letter signed');
  };

  const recipient = letter.offer ? 'candidate' : 'employee';

  const hire = async () => {
    const { offer } = letter;
    if (!offer) return;
    const sure = await confirmation({
      title: `Add ${offer.firstname} ${offer.lastname} as an employee?`,
      text: `We will use the details in the signed offer and email an invite to ${offer.email}. You can change the rest on their profile.`,
      okText: 'Add employee',
      cancelText: 'Not now',
    });
    if (!sure) return;
    await run('Employee not added', async () => {
      onChange(await $api.letter.hire(letter.id));
      toast.success('Employee added and invited');
    });
  };

  const signedOn = (party: LetterParty) =>
    formatDay(
      letter.signers.find((one) => one.party === party)?.signedAt || null,
    );

  const resend = () =>
    run('Email not sent', async () => {
      await $api.letter.act(letter.id, 'resend-email');
      // only a fresh read says whether you are the one to sign it now
      onChange(await $api.letter.getLetter(letter.id));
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
    <aside className="onboarding__stack is-side">
      {letter.emailFailed && (
        <HrNotice
          tone="problem"
          action={
            canWrite && (
              <button
                type="button"
                className="onboarding-link"
                onClick={resend}
                disabled={busy}
              >
                Send it again
              </button>
            )
          }
        >
          The last email about this letter was not sent.
        </HrNotice>
      )}
      <OnboardingCard title="Signing">
        <HrFacts
          items={[
            { label: 'Reason for declining', value: letter.declineReason },
            {
              label: 'Signs for the company',
              value: letter.signatory && personName(letter.signatory),
            },
            {
              label: 'Signs first',
              value:
                letter.order &&
                (letter.order === 'employee_first'
                  ? `The ${recipient}`
                  : 'The company'),
            },
            { label: 'Signed by the company', value: signedOn('company') },
            { label: `Signed by the ${recipient}`, value: signedOn('employee') },
            { label: 'Sign by', value: formatDay(letter.signBy) },
            { label: 'Last reminder', value: formatDay(letter.remindedOn) },
          ]}
        />
        {canWrite && letter.offer?.canHire && (
          <div className="hr-actions is-stacked">
            <Button
              label="Add as employee"
              primary
              onClick={hire}
              disabled={busy}
            />
          </div>
        )}
        {letter.offer?.hired && letter.employee && (
          <p>
            Added as an employee.{' '}
            <Link href={`/employees/${letter.employee.id}`}>
              <a>Open their profile</a>
            </Link>
          </p>
        )}
        {letter.canSign && (
          <div className="hr-actions is-stacked">
            <Button
              label="Sign for the company"
              primary
              onClick={sign}
              disabled={busy}
            />
          </div>
        )}
        {canWrite && letter.actions.length > 0 && (
          <div className="hr-actions is-stacked">
            {can('remind') && (
              <Button
                label="Send a reminder"
                primary
                onClick={remind}
                disabled={busy}
              />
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
        )}
      </OnboardingCard>
      {letter.status === 'signed' && <LetterProof letterId={letter.id} />}
    </aside>
  );
};
