import NiceModal from '@ebay/nice-modal-react';
import moment from 'moment';
import { FormEvent, useEffect, useState } from 'react';
import { $api } from 'src/api';
import { LetterDetails, LetterOrder, LetterPerson } from 'src/api/types';
import { Button } from '../Button/Button.component';
import { personName } from '../EmploymentProfile/employment-profile.helpers';
import { InputV2 } from '../Input/Input.component';
import { ModalLayout } from '../Modals/ModalLayout.component';
import { FormError } from '../Shared/form-error.component';

const DAYS_TO_SIGN = 14;
const ORDERS: { value: LetterOrder; label: string }[] = [
  { value: 'company_first', label: 'The company, then the employee' },
  { value: 'employee_first', label: 'The employee, then the company' },
];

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
  const [people, setPeople] = useState<LetterPerson[]>([]);
  const [signatoryId, setSignatoryId] = useState('');
  const [order, setOrder] = useState<LetterOrder>('company_first');
  const [signBy, setSignBy] = useState(
    moment().add(DAYS_TO_SIGN, 'days').format('YYYY-MM-DD'),
  );
  const [errors, setErrors] = useState<{ signatory?: string; date?: string }>(
    {},
  );
  const [failure, setFailure] = useState<{ error: unknown; title: string }>();
  const [sending, setSending] = useState(false);

  useEffect(() => {
    $api.letter
      .getSignatories()
      .then(setPeople)
      .catch((error) => setFailure({ error, title: 'Signatories not loaded' }));
  }, []);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const problems = {
      ...(signatoryId ? {} : { signatory: 'Choose who signs.' }),
      ...(signBy >= moment().format('YYYY-MM-DD')
        ? {}
        : { date: 'Choose today or a later date.' }),
    };
    setErrors(problems);
    setFailure(undefined);
    if (Object.keys(problems).length) return;

    setSending(true);
    try {
      onDone(await $api.letter.send(letterId, { signatoryId, order, signBy }));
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
      <div>
        <label className="text__label" htmlFor="letter_signatory">
          Who signs for the company?
        </label>
        <select
          id="letter_signatory"
          value={signatoryId}
          aria-invalid={!!errors.signatory}
          aria-describedby="letter_signatory_error"
          onChange={(e) => setSignatoryId(e.target.value)}
        >
          <option value="">Choose an administrator</option>
          {people.map((person) => (
            <option key={person.id} value={person.id}>
              {personName(person)}
            </option>
          ))}
        </select>
        <p id="letter_signatory_error" className="text__text-sm text__danger">
          {errors.signatory}
        </p>
      </div>
      <fieldset>
        <legend className="text__label">Who signs first?</legend>
        {ORDERS.map(({ value, label }) => (
          <label key={value} className="hr-document-form__choice">
            <input
              type="radio"
              name="letter_order"
              checked={order === value}
              onChange={() => setOrder(value)}
            />
            {label}
          </label>
        ))}
      </fieldset>
      <InputV2
        label="Sign by"
        id="letter_sign_by"
        labelFor="letter_sign_by"
        type="date"
        value={signBy}
        error={errors.date}
        onChange={(e) => setSignBy(e.target.value)}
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
