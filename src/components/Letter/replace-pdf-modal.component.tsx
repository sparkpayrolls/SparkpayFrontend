import NiceModal from '@ebay/nice-modal-react';
import { FormEvent, useState } from 'react';
import { $api } from 'src/api';
import { LetterDetails } from 'src/api/types';
import { Button } from '../Button/Button.component';
import {
  MAX_FILE_BYTES,
  readAsDataUri,
} from '../HrDocument/hr-document.helpers';
import { ModalLayout } from '../Modals/ModalLayout.component';
import { FormError } from '../Shared/form-error.component';

type IReplacePdfForm = {
  letterId: string;
  // eslint-disable-next-line no-unused-vars
  onDone(letter: LetterDetails): void;
};

/** An uploaded letter is replaced with another PDF. */
export const ReplacePdfModal = NiceModal.create(
  ({ letterId }: { letterId: string }) => (
    <ModalLayout title="Choose the new PDF">
      {(modal) => (
        <ReplacePdfForm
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

const problemWith = (file: File | null) => {
  if (!file) return 'Choose a file.';
  if (file.type !== 'application/pdf') return 'Choose a PDF file.';

  return file.size > MAX_FILE_BYTES ? 'Choose a file of 10 MB or less.' : '';
};

export const ReplacePdfForm = ({ letterId, onDone }: IReplacePdfForm) => {
  const [file, setFile] = useState<File | null>(null);
  const [problem, setProblem] = useState('');
  const [failure, setFailure] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const found = problemWith(file);
    setProblem(found);
    setFailure(null);
    if (found || !file) return;

    setSaving(true);
    try {
      onDone(
        await $api.letter.replace(letterId, {
          filename: file.name,
          data: await readAsDataUri(file),
        }),
      );
    } catch (error) {
      setFailure(error);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="hr-document-form" onSubmit={onSubmit} noValidate>
      <p>
        When you press Replace, this version is cancelled and any signature on
        it is cleared. You then send the new one.
      </p>
      <div>
        <label className="text__label" htmlFor="replace_file">
          PDF, up to 10 MB
        </label>
        <input
          id="replace_file"
          type="file"
          accept=".pdf"
          aria-invalid={!!problem}
          aria-describedby="replace_file_error"
          onChange={(e) => setFile(e.target.files?.[0] || null)}
        />
        <p id="replace_file_error" className="text__text-sm text__danger">
          {problem}
        </p>
      </div>
      <FormError error={failure} title="Letter not replaced" />
      <Button
        label="Replace"
        type="submit"
        primary
        showSpinner={saving}
        disabled={saving}
      />
    </form>
  );
};
