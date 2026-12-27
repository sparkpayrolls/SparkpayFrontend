import NiceModal from '@ebay/nice-modal-react';
import { FormEvent, useState } from 'react';
import { $api } from 'src/api';
import { LetterDetails, LetterSignature, SigningCode } from 'src/api/types';
import { Button } from '../Button/Button.component';
import { openInNewTab } from '../HrDocument/hr-document.helpers';
import { InputV2 } from '../Input/Input.component';
import { ModalLayout } from '../Modals/ModalLayout.component';
import { FormError } from '../Shared/form-error.component';

const PDF_LINK_MS = 60_000;

type ISignLetterForm = {
  letter: Pick<LetterDetails, 'id'>;
  // eslint-disable-next-line no-unused-vars
  onDone(letter: LetterDetails): void;
};

export const SignLetterModal = NiceModal.create(
  ({ letter }: { letter: LetterDetails }) => (
    <ModalLayout title="Sign for the company">
      {(modal) => (
        <SignLetterForm
          letter={letter}
          onDone={(signed) => {
            modal.resolve(signed);
            setTimeout(modal.hide, 10);
          }}
        />
      )}
    </ModalLayout>
  ),
);

type Problems = Partial<Record<keyof LetterSignature, string>>;

const check = ({ name, consent, code }: LetterSignature): Problems => ({
  ...(name.trim() ? {} : { name: 'Type your full name.' }),
  ...(consent ? {} : { consent: 'Tick the box to sign.' }),
  ...(/^\d{6}$/.test(code.trim())
    ? {}
    : { code: 'Type the 6 digits from the email.' }),
});

/** A typed name, consent and a one-time code from an email (M06-04). */
export const SignLetterForm = ({ letter, onDone }: ISignLetterForm) => {
  const [sent, setSent] = useState<SigningCode | null>(null);
  const [signature, setSignature] = useState<LetterSignature>({
    name: '',
    consent: false,
    code: '',
  });
  const [problems, setProblems] = useState<Problems>({});
  const [failure, setFailure] = useState<{ error: unknown; title: string }>();
  const [busy, setBusy] = useState(false);

  const set = (change: Partial<LetterSignature>) => {
    const next = { ...signature, ...change };
    const left = check(next);
    setSignature(next);
    // a message goes once its field is right, and none is added while typing
    setProblems({
      name: problems.name && left.name,
      consent: problems.consent && left.consent,
      code: problems.code && left.code,
    });
  };

  const run = async (title: string, work: () => Promise<void>) => {
    setBusy(true);
    setFailure(undefined);
    try {
      await work();
    } catch (error) {
      setFailure({ error, title });
    } finally {
      setBusy(false);
    }
  };

  const openPdf = () =>
    run('PDF not opened', () =>
      openInNewTab(async () => {
        const url = URL.createObjectURL(await $api.letter.getPdf(letter.id));
        setTimeout(() => URL.revokeObjectURL(url), PDF_LINK_MS);

        return url;
      }),
    );

  const askForCode = () =>
    run('Code not sent', async () => {
      setSent(await $api.letter.sendSigningCode(letter.id));
    });

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const found = check(signature);
    setProblems(found);
    if (Object.keys(found).length) return;

    await run('Letter not signed', async () => {
      onDone(
        await $api.letter.sign(letter.id, {
          name: signature.name.trim(),
          consent: signature.consent,
          code: signature.code.trim(),
        }),
      );
    });
  };

  return (
    <form className="onboarding-fields" onSubmit={onSubmit} noValidate>
      <p>
        Read the letter before you sign it.{' '}
        <button
          type="button"
          className="onboarding-link"
          onClick={openPdf}
          disabled={busy}
        >
          Open the PDF
        </button>
      </p>
      {!sent && <p>We will email you a code to check that it is you.</p>}
      {sent && (
        <>
          <p role="status">
            We are sending a code to {sent.sentTo}. It works for 10 minutes.{' '}
            <button
              type="button"
              className="onboarding-link"
              onClick={askForCode}
              disabled={busy}
            >
              Send a new code
            </button>
          </p>
          <InputV2
            label="Code from the email"
            id="signature_code"
            labelFor="signature_code"
            inputMode="numeric"
            autoComplete="one-time-code"
            value={signature.code}
            error={problems.code}
            onChange={(e) => set({ code: e.target.value })}
          />
          <InputV2
            label="Your full name"
            id="signature_name"
            labelFor="signature_name"
            autoComplete="name"
            maxLength={200}
            value={signature.name}
            error={problems.name}
            helper="This is your signature. You cannot undo it."
            onChange={(e) => set({ name: e.target.value })}
          />
          <div>
            <label className="hr-choice">
              <input
                type="checkbox"
                checked={signature.consent}
                aria-invalid={!!problems.consent}
                aria-describedby="signature_consent_error"
                onChange={(e) => set({ consent: e.target.checked })}
              />
              {sent.consent}
            </label>
            <p
              id="signature_consent_error"
              className="text__text-sm text__danger"
            >
              {problems.consent}
            </p>
          </div>
        </>
      )}
      <FormError error={failure?.error} title={failure?.title || ''} />
      {sent ? (
        <Button
          key="sign"
          label="Sign letter"
          type="submit"
          primary
          showSpinner={busy}
          disabled={busy}
        />
      ) : (
        <Button
          key="code"
          label="Email me a code"
          type="button"
          primary
          onClick={askForCode}
          showSpinner={busy}
          disabled={busy}
        />
      )}
    </form>
  );
};
