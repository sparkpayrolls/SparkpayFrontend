import NiceModal from '@ebay/nice-modal-react';
import { FormEvent, useState } from 'react';
import { toast } from 'react-toastify';
import { $api } from 'src/api';
import { Button } from '../Button/Button.component';
import { InputV2 } from '../Input/Input.component';
import { ModalLayout } from '../Modals/ModalLayout.component';
import { FormError } from '../Shared/form-error.component';
import { PeoplePicker } from './people-picker.component';
import {
  AskFormErrors,
  AskFormValues,
  checkAskForm,
  COMMON_DOCUMENTS,
} from './upload-request.helpers';

/** Asks one or more employees to upload a document. */
export const AskDocumentModal = NiceModal.create(() => (
  <ModalLayout title="Ask for a document">
    {(modal) => (
      <AskDocumentForm
        onDone={() => {
          modal.resolve(true);
          setTimeout(modal.hide, 10);
        }}
      />
    )}
  </ModalLayout>
));

export const AskDocumentForm = ({ onDone }: { onDone(): void }) => {
  const [values, setValues] = useState<AskFormValues>({
    title: '',
    note: '',
    people: [],
    dueDate: '',
  });
  const [errors, setErrors] = useState<AskFormErrors>({});
  const [failure, setFailure] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);

  const set = (change: Partial<AskFormValues>) => {
    setValues((current) => ({ ...current, ...change }));
    // a corrected field stops showing its old problem
    setErrors((current) => ({
      ...current,
      ...Object.fromEntries(Object.keys(change).map((key) => [key, undefined])),
    }));
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const problems = checkAskForm(values);
    setErrors(problems);
    setFailure(null);
    if (Object.keys(problems).length) {
      return;
    }

    setSaving(true);
    try {
      const count = await $api.uploadRequest.create({
        employeeIds: values.people.map(({ id }) => id),
        title: values.title.trim(),
        note: values.note.trim() || undefined,
        dueDate: values.dueDate,
      });
      toast.success(count === 1 ? 'Request sent' : `${count} requests sent`);
      onDone();
    } catch (error) {
      setFailure(error);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="hr-document-form" onSubmit={onSubmit} noValidate>
      <InputV2
        label="Which document do you need?"
        id="upload_title"
        labelFor="upload_title"
        list="upload_title_options"
        placeholder="Guarantor form"
        maxLength={120}
        value={values.title}
        error={errors.title}
        onChange={(e) => set({ title: e.target.value })}
      />
      <datalist id="upload_title_options">
        {COMMON_DOCUMENTS.map((title) => (
          <option key={title} value={title} />
        ))}
      </datalist>
      <PeoplePicker
        people={values.people}
        error={errors.people}
        onChange={(people) => set({ people })}
      />
      <InputV2
        label="Note for the employee (optional)"
        id="upload_note"
        labelFor="upload_note"
        maxLength={500}
        value={values.note}
        onChange={(e) => set({ note: e.target.value })}
      />
      <InputV2
        label="Upload by"
        id="upload_due_date"
        labelFor="upload_due_date"
        type="date"
        value={values.dueDate}
        error={errors.dueDate}
        onChange={(e) => set({ dueDate: e.target.value })}
      />
      <p className="text__text-sm">
        We remind them 3 days before, 1 day before, on the day and a week after,
        until they upload it.
      </p>
      <FormError error={failure} title="Request not sent" />
      <Button
        label="Send request"
        type="submit"
        primary
        showSpinner={saving}
        disabled={saving}
      />
    </form>
  );
};
