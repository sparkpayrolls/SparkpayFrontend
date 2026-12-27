import NiceModal from '@ebay/nice-modal-react';
import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';
import { $api } from 'src/api';
import {
  EmploymentType,
  LetterDetails,
  LetterTemplate,
  OfferCandidate,
} from 'src/api/types';
import { Button } from '../Button/Button.component';
import { EMPLOYMENT_TYPE_OPTIONS } from '../EmploymentProfile/employment-profile.helpers';
import {
  MAX_FILE_BYTES,
  readAsDataUri,
} from '../HrDocument/hr-document.helpers';
import { HrChoice } from '../HrPage/hr-page.component';
import { FileField } from '../Input/file-field.component';
import { InputV2 } from '../Input/Input.component';
import { ModalLayout } from '../Modals/ModalLayout.component';
import { FormError } from '../Shared/form-error.component';

type Fields = Record<Exclude<keyof OfferCandidate, 'employmentType'>, string> & {
  employmentType: EmploymentType | '';
};
type Errors = Partial<Record<keyof Fields | 'template' | 'title' | 'file', string>>;

const TEXT_FIELDS: {
  name: Exclude<keyof Fields, 'employmentType'>;
  label: string;
  type?: string;
}[] = [
  { name: 'firstname', label: 'First name' },
  { name: 'lastname', label: 'Last name' },
  { name: 'email', label: 'Email', type: 'email' },
  { name: 'salary', label: 'Monthly salary' },
  { name: 'jobTitle', label: 'Job title (optional)' },
  { name: 'department', label: 'Department (optional)' },
  { name: 'location', label: 'Work location (optional)' },
  { name: 'startDate', label: 'Start date (optional)', type: 'date' },
];

const toFields = (offer?: OfferCandidate | null): Fields => ({
  firstname: offer?.firstname || '',
  lastname: offer?.lastname || '',
  email: offer?.email || '',
  salary: offer ? String(offer.salary) : '',
  jobTitle: offer?.jobTitle || '',
  department: offer?.department || '',
  location: offer?.location || '',
  startDate: offer?.startDate || '',
  employmentType: offer?.employmentType || '',
});

// people type 450,000
const toAmount = (typed: string) => typed.replace(/[,\s]/g, '');

const checkFields = (fields: Fields): Errors => ({
  ...(fields.firstname.trim() ? {} : { firstname: 'Enter a first name.' }),
  ...(fields.lastname.trim() ? {} : { lastname: 'Enter a last name.' }),
  ...(/^\S+@\S+\.\S+$/.test(fields.email.trim())
    ? {}
    : { email: 'Enter a valid email address.' }),
  ...(/^\d+(\.\d{1,2})?$/.test(toAmount(fields.salary))
    ? {}
    : { salary: 'Enter an amount, such as 450,000.' }),
});

/** Only what was filled in: the API takes a missing field as "not set". */
const toCandidate = ({ salary, employmentType, ...text }: Fields) =>
  ({
    ...Object.fromEntries(
      Object.entries(text)
        .map(([name, value]) => [name, value.trim()])
        .filter(([, value]) => value),
    ),
    salary: Number(toAmount(salary)),
    ...(employmentType ? { employmentType } : {}),
  }) as OfferCandidate;

/** Starts an offer, or changes who a draft offer is for (M07-05). */
export const OfferModal = NiceModal.create(
  ({ letter }: { letter?: LetterDetails }) => (
    <ModalLayout title={letter ? 'Change candidate details' : 'New offer'}>
      {(modal) => (
        <OfferForm
          letter={letter}
          onDone={(saved) => {
            modal.resolve(saved);
            setTimeout(modal.hide, 10);
          }}
        />
      )}
    </ModalLayout>
  ),
);

type IOfferForm = {
  letter?: Pick<LetterDetails, 'id' | 'offer'>;
  // eslint-disable-next-line no-unused-vars
  onDone(letter: LetterDetails): void;
};

export const OfferForm = ({ letter, onDone }: IOfferForm) => {
  const [fields, setFields] = useState(toFields(letter?.offer));
  const [source, setSource] = useState<'template' | 'upload'>('template');
  const [templates, setTemplates] = useState<LetterTemplate[] | null>(null);
  const [templateId, setTemplateId] = useState('');
  const [title, setTitle] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState<{ error: unknown; title: string }>();
  const [saving, setSaving] = useState(false);
  const starting = !letter;

  useEffect(() => {
    if (!starting) return;
    $api.letter
      .getTemplates({ limit: 100 })
      .then((res) => setTemplates(res.data))
      .catch((error) => setFailure({ error, title: 'Templates not loaded' }));
  }, [starting]);

  const checkLetter = (): Errors => {
    if (!starting) return {};
    if (source === 'template') {
      return templateId ? {} : { template: 'Choose a template.' };
    }

    return {
      ...(title.trim() ? {} : { title: 'Enter a title.' }),
      ...(!file && { file: 'Choose a file.' }),
      ...(file &&
        file.type !== 'application/pdf' && { file: 'Choose a PDF file.' }),
      ...(file &&
        file.size > MAX_FILE_BYTES && {
          file: 'Choose a file of 10 MB or less.',
        }),
    };
  };

  const save = async () => {
    const candidate = toCandidate(fields);
    if (letter) return $api.letter.saveCandidate(letter.id, candidate);
    if (source === 'upload' && file) {
      return $api.letter.startOffer({
        candidate,
        title: title.trim(),
        filename: file.name,
        data: await readAsDataUri(file),
      });
    }

    return $api.letter.startOffer({ candidate, templateId });
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const problems = { ...checkFields(fields), ...checkLetter() };
    setErrors(problems);
    setFailure(undefined);
    if (Object.keys(problems).length) return;

    setSaving(true);
    try {
      onDone(await save());
    } catch (error) {
      setFailure({
        error,
        title: letter ? 'Details not saved' : 'Offer not started',
      });
    } finally {
      setSaving(false);
    }
  };

  const change = (name: keyof Fields, value: string) => {
    setFields({ ...fields, [name]: value });
    setErrors({ ...errors, [name]: undefined });
  };

  return (
    <form className="onboarding-fields" onSubmit={onSubmit} noValidate>
      {starting && (
        <p>
          For someone who does not work here yet. They sign from an email link,
          without an account.
        </p>
      )}
      {TEXT_FIELDS.map(({ name, label, type }) => (
        <InputV2
          key={name}
          label={label}
          id={`offer_${name}`}
          labelFor={`offer_${name}`}
          type={type || 'text'}
          inputMode={name === 'salary' ? 'decimal' : undefined}
          maxLength={name === 'email' ? 254 : 100}
          value={fields[name]}
          error={errors[name]}
          onChange={(e) => change(name, e.target.value)}
        />
      ))}
      <div>
        <label className="input-v2__label" htmlFor="offer_employment_type">
          Employment type (optional)
        </label>
        <select
          id="offer_employment_type"
          value={fields.employmentType}
          onChange={(e) => change('employmentType', e.target.value)}
        >
          <option value="">Not set</option>
          {EMPLOYMENT_TYPE_OPTIONS.map(({ value, label }) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>
      {starting && (
        <HrChoice
          name="offer_source"
          legend="Start from"
          options={[
            {
              label: 'A template',
              checked: source === 'template',
              onChoose: () => setSource('template'),
            },
            {
              label: 'A finished PDF',
              checked: source === 'upload',
              onChoose: () => setSource('upload'),
            },
          ]}
        />
      )}
      {starting && source === 'template' && (
        <div>
          <label className="input-v2__label" htmlFor="offer_template">
            Template
          </label>
          <select
            id="offer_template"
            value={templateId}
            aria-invalid={!!errors.template}
            aria-describedby="offer_template_error"
            onChange={(e) => {
              setTemplateId(e.target.value);
              setErrors({ ...errors, template: undefined });
            }}
          >
            <option value="">Choose a template</option>
            {(templates || []).map((template) => (
              <option key={template.id} value={template.id}>
                {template.name}
              </option>
            ))}
          </select>
          <p id="offer_template_error" className="text__text-sm text__danger">
            {errors.template}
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
      {starting && source === 'upload' && (
        <>
          <InputV2
            label="Title"
            id="offer_title"
            labelFor="offer_title"
            maxLength={120}
            value={title}
            error={errors.title}
            onChange={(e) => {
              setTitle(e.target.value);
              setErrors({ ...errors, title: undefined });
            }}
          />
          <FileField
            id="offer_file"
            label="PDF"
            hint="a PDF, up to 10 MB"
            accept=".pdf"
            file={file}
            status="not saved yet"
            problem={errors.file}
            disabled={saving}
            onChange={(chosen) => {
              setFile(chosen);
              setErrors({ ...errors, file: undefined });
            }}
          />
        </>
      )}
      <FormError error={failure?.error} title={failure?.title || ''} />
      <Button
        label={letter ? 'Save' : 'Continue'}
        type="submit"
        primary
        showSpinner={saving}
        disabled={saving}
      />
    </form>
  );
};
