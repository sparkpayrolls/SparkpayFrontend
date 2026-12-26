import NiceModal from '@ebay/nice-modal-react';
import { FormEvent, useState } from 'react';
import { $api } from 'src/api';
import { LetterDetails } from 'src/api/types';
import { Button } from '../Button/Button.component';
import { ModalLayout } from '../Modals/ModalLayout.component';
import { FormError } from '../Shared/form-error.component';
import {
  checkSigning,
  fixedBy,
  newSigning,
  SigningErrors,
  SigningFields,
} from './signing-fields.component';

type ISendLetterForm = {
  letterId: string;
  // eslint-disable-next-line no-unused-vars
  onDone(letter: LetterDetails): void;
};

export const SendLetterModal = NiceModal.create(
  ({ letterId }: { letterId: string }) => (
    <ModalLayout title="Send to sign">
      {(modal) => (
        <SendLetterForm
          letterId={letterId}
          onDone={(letter) => {
            modal.resolve(letter);
            setTimeout(modal.hide, 10);
          }}
        />
      )}
    </ModalLayout>
  ),
);

export const SendLetterForm = ({ letterId, onDone }: ISendLetterForm) => {
  const [signing, setSigning] = useState(newSigning);
  const [errors, setErrors] = useState<SigningErrors>({});
  const [failure, setFailure] = useState<{ error: unknown; title: string }>();
  const [sending, setSending] = useState(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const problems = checkSigning(signing);
    setErrors(problems);
    setFailure(undefined);
    if (Object.keys(problems).length) return;

    setSending(true);
    try {
      onDone(await $api.letter.send(letterId, signing));
    } catch (error) {
      setFailure({ error, title: 'Letter not sent' });
    } finally {
      setSending(false);
    }
  };

  return (
    <form className="hr-document-form" onSubmit={onSubmit} noValidate>
      <p>
        The wording is fixed when you send it. To change it later, you replace
        it with a new version.
      </p>
      <SigningFields
        value={signing}
        errors={errors}
        onChange={(next) => {
          setSigning(next);
          setErrors({ ...errors, ...fixedBy(next) });
        }}
        onLoadError={(error) =>
          setFailure({ error, title: 'Signatories not loaded' })
        }
      />
      <FormError error={failure?.error} title={failure?.title || ''} />
      <Button
        label="Send"
        type="submit"
        primary
        showSpinner={sending}
        disabled={sending}
      />
    </form>
  );
};
