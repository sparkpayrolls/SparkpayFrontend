import { useState } from 'react';
import { $api } from 'src/api';
import { notifyError } from 'src/helpers/errors/notify-error';
import { Button } from '../Button/Button.component';
import {
  MAX_FILE_BYTES,
  openInNewTab,
  readAsDataUri,
} from '../HrDocument/hr-document.helpers';
import { HrNotice } from '../HrPage/hr-page.component';
import { FileField } from '../Input/file-field.component';
import { OnboardingCard } from '../Onboarding/onboarding-frame.component';

const PDF_LINK_MS = 60_000;

/** The certificate of a signed letter, and a check of any copy (M06-07). */
export const LetterProof = ({ letterId }: { letterId: string }) => {
  const [file, setFile] = useState<File | null>(null);
  const [matches, setMatches] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async (failure: string, action: () => Promise<void>) => {
    setBusy(true);
    try {
      await action();
    } catch (error) {
      notifyError(error, failure);
    } finally {
      setBusy(false);
    }
  };

  const openCertificate = () =>
    run('Certificate not opened', () =>
      openInNewTab(async () => {
        const url = URL.createObjectURL(
          await $api.letter.getCertificate(letterId),
        );
        setTimeout(() => URL.revokeObjectURL(url), PDF_LINK_MS);

        return url;
      }),
    );

  const problem =
    file && file.size > MAX_FILE_BYTES ? 'Choose a file of 10 MB or less.' : '';

  const checkCopy = () =>
    run('Copy not checked', async () => {
      const data = await readAsDataUri(file as File);
      setMatches((await $api.letter.checkCopy(letterId, data)).matches);
    });

  return (
    <OnboardingCard title="Proof of signing">
      <p>The certificate shows who signed, when and how.</p>
      <div className="hr-actions is-stacked">
        <Button
          label="Open certificate"
          onClick={openCertificate}
          disabled={busy}
        />
      </div>
      <FileField
        id="signed_copy"
        label="Check a copy of the letter"
        accept=".pdf"
        hint="a PDF, up to 10 MB"
        file={file}
        status="ready to check"
        problem={problem}
        disabled={busy}
        onChange={(chosen) => {
          setFile(chosen);
          setMatches(null);
        }}
      />
      {matches === true && (
        <HrNotice>
          This is the letter that was signed. Nothing changed.
        </HrNotice>
      )}
      {matches === false && (
        <HrNotice tone="problem">
          This is not the letter that was signed. The file was changed, or it is
          a different one.
        </HrNotice>
      )}
      {file && !problem && matches === null && (
        <div className="hr-actions is-stacked">
          <Button label="Check copy" onClick={checkCopy} disabled={busy} />
        </div>
      )}
    </OnboardingCard>
  );
};
