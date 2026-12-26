import NiceModal from '@ebay/nice-modal-react';
import { FormEvent, useState } from 'react';
import { toast } from 'react-toastify';
import { $api } from 'src/api';
import { HrDocument, HrDocumentKind } from 'src/api/types';
import { Button } from '../Button/Button.component';
import { EmployeeSelect } from '../EmploymentProfile/employee-select.component';
import { InputV2 } from '../Input/Input.component';
import { ModalLayout } from '../Modals/ModalLayout.component';
import { FormError } from '../Shared/form-error.component';
import {
  checkShareForm,
  FILE_ACCEPT,
  readAsDataUri,
  ShareFormErrors,
  ShareFormValues,
} from './hr-document.helpers';

const KINDS: { value: HrDocumentKind; label: string }[] = [
  { value: 'policy', label: 'A policy for every employee' },
  { value: 'letter', label: 'A letter for one employee' },
];

/** Shares a policy with everyone, or a letter with one employee. */
export const ShareDocumentModal = NiceModal.create(() => (
  <ModalLayout title="Share a document">
    {(modal) => (
      <ShareDocumentForm
        onDone={(document) => {
          modal.resolve(document);
          setTimeout(modal.hide, 10);
        }}
      />
    )}
  </ModalLayout>
));

export const ShareDocumentForm = ({
  onDone,
}: {
  // eslint-disable-next-line no-unused-vars
  onDone(document: HrDocument): void;
}) => {
  const [values, setValues] = useState<ShareFormValues>({
    kind: 'policy',
    title: '',
    employeeId: '',
    mustAcknowledge: true,
    dueDate: '',
    file: null,
  });
  const [errors, setErrors] = useState<ShareFormErrors>({});
  const [failure, setFailure] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);

  const set = (change: Partial<ShareFormValues>) =>
    setValues((current) => ({ ...current, ...change }));

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const problems = checkShareForm(values);
    setErrors(problems);
    setFailure(null);
    if (Object.keys(problems).length || !values.file) {
      return;
    }

    setSaving(true);
    try {
      const document = await $api.hrDocument.share({
        kind: values.kind,
        title: values.title.trim(),
        employeeId: values.kind === 'letter' ? values.employeeId : undefined,
        mustAcknowledge: values.mustAcknowledge,
        dueDate: (values.mustAcknowledge && values.dueDate) || undefined,
        filename: values.file.name,
        data: await readAsDataUri(values.file),
      });
      toast.success('Document shared');
      onDone(document);
    } catch (error) {
      setFailure(error);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="hr-document-form" onSubmit={onSubmit} noValidate>
      <fieldset>
        <legend className="text__label">What are you sharing?</legend>
        {KINDS.map(({ value, label }) => (
          <label key={value} className="hr-document-form__choice">
            <input
              type="radio"
              name="document_kind"
              checked={values.kind === value}
              onChange={() => set({ kind: value })}
            />
            {label}
          </label>
        ))}
      </fieldset>
      {values.kind === 'letter' && (
        <EmployeeSelect
          label="Employee"
          value={values.employeeId}
          error={errors.employeeId}
          onChange={(employeeId) => set({ employeeId })}
        />
      )}
      <InputV2
        label="Title"
        id="document_title"
        labelFor="document_title"
        maxLength={120}
        value={values.title}
        error={errors.title}
        onChange={(e) => set({ title: e.target.value })}
      />
      <div>
        <label className="text__label" htmlFor="document_file">
          File (PDF, PNG or JPG, up to 10 MB)
        </label>
        <input
          id="document_file"
          type="file"
          accept={FILE_ACCEPT}
          aria-invalid={!!errors.file}
          aria-describedby="document_file_error"
          onChange={(e) => set({ file: e.target.files?.[0] || null })}
        />
        <p id="document_file_error" className="text__text-sm text__danger">
          {errors.file}
        </p>
      </div>
      <label className="hr-document-form__choice">
        <input
          type="checkbox"
          checked={values.mustAcknowledge}
          onChange={(e) => set({ mustAcknowledge: e.target.checked })}
        />
        Ask people to confirm that they have read it
      </label>
      {values.mustAcknowledge && (
        <InputV2
          label="Confirm by (optional)"
          id="document_due_date"
          labelFor="document_due_date"
          type="date"
          value={values.dueDate}
          error={errors.dueDate}
          onChange={(e) => set({ dueDate: e.target.value })}
        />
      )}
      <FormError error={failure} title="Document not shared" />
      <Button
        label="Share"
        type="submit"
        primary
        showSpinner={saving}
        disabled={saving}
      />
    </form>
  );
};
