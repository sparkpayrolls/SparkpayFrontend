import NiceModal from '@ebay/nice-modal-react';
import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';
import { $api } from 'src/api';
import { LetterBatch, LetterTemplate } from 'src/api/types';
import { Button } from '../Button/Button.component';
import { ModalLayout } from '../Modals/ModalLayout.component';
import { FormError } from '../Shared/form-error.component';
import { PeoplePicker } from '../UploadRequest/people-picker.component';
import { Person } from '../UploadRequest/upload-request.helpers';
import { allActiveIds, MAX_LETTERS, newFormKey } from './letter-batch.helpers';
import {
  checkSigning,
  fixedBy,
  newSigning,
  SigningErrors,
  SigningFields,
} from './signing-fields.component';

type Errors = SigningErrors & { template?: string; people?: string };

/** Sends one template to many people, a letter each (M06-08). */
export const SendManyModal = NiceModal.create(() => (
  <ModalLayout title="Send to many people">
    {(modal) => (
      <SendManyForm
        onDone={(batch) => {
          modal.resolve(batch);
          setTimeout(modal.hide, 10);
        }}
      />
    )}
  </ModalLayout>
));

export const SendManyForm = ({
  onDone,
}: {
  // eslint-disable-next-line no-unused-vars
  onDone(batch: LetterBatch): void;
}) => {
  const [templates, setTemplates] = useState<LetterTemplate[] | null>(null);
  const [templateId, setTemplateId] = useState('');
  const [toEveryone, setToEveryone] = useState(false);
  const [everyone, setEveryone] = useState<string[] | null>(null);
  const [people, setPeople] = useState<Person[]>([]);
  const [signing, setSigning] = useState(newSigning);
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState<{ error: unknown; title: string }>();
  const [sending, setSending] = useState(false);
  // the same for every try, so a lost answer never sends the letters twice
  const [key] = useState(newFormKey);

  useEffect(() => {
    $api.letter
      .getTemplates({ limit: 100 })
      .then((res) => setTemplates(res.data))
      .catch((error) => setFailure({ error, title: 'Templates not loaded' }));
  }, []);

  const chooseEveryone = async () => {
    setToEveryone(true);
    setErrors({ ...errors, people: undefined });
    setFailure(undefined);
    try {
      setEveryone(await allActiveIds());
    } catch (error) {
      setToEveryone(false);
      setFailure({ error, title: 'Employees not loaded' });
    }
  };

  const employeeIds = toEveryone
    ? everyone || []
    : people.map((person) => person.id);
  const count = employeeIds.length;

  const peopleProblem = () => {
    if (!count) return 'Choose at least one employee.';

    return count > MAX_LETTERS
      ? `Choose up to ${MAX_LETTERS} employees at a time.`
      : undefined;
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const peopleError = peopleProblem();
    const problems: Errors = {
      ...checkSigning(signing),
      ...(templateId ? {} : { template: 'Choose a template.' }),
      ...(peopleError ? { people: peopleError } : {}),
    };
    setErrors(problems);
    setFailure(undefined);
    if (Object.keys(problems).length) return;

    setSending(true);
    try {
      onDone(
        await $api.letter.sendMany({
          ...signing,
          templateId,
          employeeIds,
          key,
        }),
      );
    } catch (error) {
      setFailure({ error, title: 'Letters not sent' });
    } finally {
      setSending(false);
    }
  };

  return (
    <form className="hr-document-form" onSubmit={onSubmit} noValidate>
      <p>
        Each person gets their own letter, filled in from their record. A letter
        with something missing is not sent, and the others still go out.
      </p>
      <div>
        <label className="text__label" htmlFor="many_template">
          Template
        </label>
        <select
          id="many_template"
          value={templateId}
          aria-invalid={!!errors.template}
          aria-describedby="many_template_error"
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
        <p id="many_template_error" className="text__text-sm text__danger">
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
      <fieldset>
        <legend className="text__label">Who gets it?</legend>
        <label className="hr-document-form__choice">
          <input
            type="radio"
            name="many_people"
            checked={!toEveryone}
            onChange={() => {
              setToEveryone(false);
              setErrors({ ...errors, people: undefined });
            }}
          />
          People I choose
        </label>
        <label className="hr-document-form__choice">
          <input
            type="radio"
            name="many_people"
            checked={toEveryone}
            onChange={chooseEveryone}
          />
          Every active employee
        </label>
      </fieldset>
      {!toEveryone && (
        <PeoplePicker
          label="Employees"
          people={people}
          error={errors.people}
          onChange={(next) => {
            setPeople(next);
            setErrors({ ...errors, people: undefined });
          }}
        />
      )}
      {toEveryone && (
        <p role="status">
          {everyone
            ? `${everyone.length} employees`
            : 'Counting your employees'}
        </p>
      )}
      {toEveryone && errors.people && (
        <p className="text__text-sm text__danger">{errors.people}</p>
      )}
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
        label={count > 1 ? `Send ${count} letters` : 'Send'}
        type="submit"
        primary
        showSpinner={sending}
        disabled={sending || (toEveryone && !everyone)}
      />
    </form>
  );
};
