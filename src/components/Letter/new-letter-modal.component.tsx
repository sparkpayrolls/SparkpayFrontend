import NiceModal from '@ebay/nice-modal-react';
import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';
import { $api } from 'src/api';
import { LetterDetails, LetterTemplate } from 'src/api/types';
import { Button } from '../Button/Button.component';
import { EmployeeSelect } from '../EmploymentProfile/employee-select.component';
import {
  MAX_FILE_BYTES,
  readAsDataUri,
} from '../HrDocument/hr-document.helpers';
import { InputV2 } from '../Input/Input.component';
import { ModalLayout } from '../Modals/ModalLayout.component';
import { FormError } from '../Shared/form-error.component';

type Errors = Partial<
  Record<'employeeId' | 'templateId' | 'title' | 'file', string>
>;

/** Starts a letter for one employee, from a template or a finished PDF. */
export const NewLetterModal = NiceModal.create(() => (
  <ModalLayout title="New letter">
    {(modal) => (
      <NewLetterForm
        onDone={(letter) => {
          modal.resolve(letter);
          setTimeout(modal.hide, 10);
        }}
      />
    )}
  </ModalLayout>
));

export const NewLetterForm = ({
  onDone,
}: {
  // eslint-disable-next-line no-unused-vars
  onDone(letter: LetterDetails): void;
}) => {
  const [source, setSource] = useState<'template' | 'upload'>('template');
  const [templates, setTemplates] = useState<LetterTemplate[] | null>(null);
  const [employeeId, setEmployeeId] = useState('');
  const [templateId, setTemplateId] = useState('');
  const [title, setTitle] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState<{ error: unknown; title: string }>();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    $api.letter
      .getTemplates({ limit: 100 })
      .then((res) => setTemplates(res.data))
      .catch((error) => setFailure({ error, title: 'Templates not loaded' }));
  }, []);

  const check = (): Errors => {
    const problems: Errors = {};
    if (!employeeId) {
      problems.employeeId = 'Choose who the letter is for.';
    }
    if (source === 'template') {
      if (!templateId) problems.templateId = 'Choose a template.';

      return problems;
    }
    if (!title.trim()) problems.title = 'Enter a title.';
    if (!file) {
      problems.file = 'Choose a file.';
    } else if (file.type !== 'application/pdf') {
      problems.file = 'Choose a PDF file.';
    } else if (file.size > MAX_FILE_BYTES) {
      problems.file = 'Choose a file of 10 MB or less.';
    }

    return problems;
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const problems = check();
    setErrors(problems);
    setFailure(undefined);
    if (Object.keys(problems).length) return;

    setSaving(true);
    try {
      onDone(
        source === 'upload' && file
          ? await $api.letter.upload({
              employeeId,
              title: title.trim(),
              filename: file.name,
              data: await readAsDataUri(file),
            })
          : await $api.letter.start({ employeeId, templateId }),
      );
    } catch (error) {
      setFailure({ error, title: 'Letter not started' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="hr-document-form" onSubmit={onSubmit} noValidate>
      <EmployeeSelect
        label="Employee"
        value={employeeId}
        error={errors.employeeId}
        onChange={setEmployeeId}
      />
      <fieldset>
        <legend className="text__label">Start from</legend>
        <label className="hr-document-form__choice">
          <input
            type="radio"
            name="letter_source"
            checked={source === 'template'}
            onChange={() => setSource('template')}
          />
          A template
        </label>
        <label className="hr-document-form__choice">
          <input
            type="radio"
            name="letter_source"
            checked={source === 'upload'}
            onChange={() => setSource('upload')}
          />
          A finished PDF
        </label>
      </fieldset>
      {source === 'template' && (
        <div>
          <label className="text__label" htmlFor="letter_template">
            Template
          </label>
          <select
            id="letter_template"
            value={templateId}
            aria-invalid={!!errors.templateId}
            aria-describedby="letter_template_error"
            onChange={(e) => setTemplateId(e.target.value)}
          >
            <option value="">Choose a template</option>
            {(templates || []).map((template) => (
              <option key={template.id} value={template.id}>
                {template.name}
              </option>
            ))}
          </select>
          <p id="letter_template_error" className="text__text-sm text__danger">
            {errors.templateId}
          </p>
          {templates?.length === 0 && (
            <p>
              You have no templates yet.{' '}
              <Link href="/employees/letters/templates/new">
                <a>Add one</a>
              </Link>
            </p>
          )}
        </div>
      )}
      {source === 'upload' && (
        <>
          <InputV2
            label="Title"
            id="letter_title"
            labelFor="letter_title"
            maxLength={120}
            value={title}
            error={errors.title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <div>
            <label className="text__label" htmlFor="letter_file">
              PDF, up to 10 MB
            </label>
            <input
              id="letter_file"
              type="file"
              accept=".pdf"
              aria-invalid={!!errors.file}
              aria-describedby="letter_file_error"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
            <p id="letter_file_error" className="text__text-sm text__danger">
              {errors.file}
            </p>
          </div>
        </>
      )}
      <FormError error={failure?.error} title={failure?.title || ''} />
      <Button
        label="Continue"
        type="submit"
        primary
        showSpinner={saving}
        disabled={saving}
      />
    </form>
  );
};
