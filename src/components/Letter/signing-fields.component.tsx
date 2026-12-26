import moment from 'moment';
import { useEffect, useState } from 'react';
import { $api } from 'src/api';
import { LetterOrder, LetterPerson, SendLetterInput } from 'src/api/types';
import { personName } from '../EmploymentProfile/employment-profile.helpers';
import { InputV2 } from '../Input/Input.component';

const DAYS_TO_SIGN = 14;
const ORDERS: { value: LetterOrder; label: string }[] = [
  { value: 'company_first', label: 'The company, then the employee' },
  { value: 'employee_first', label: 'The employee, then the company' },
];

export type SigningErrors = { signatory?: string; date?: string };

export const newSigning = (): SendLetterInput => ({
  signatoryId: '',
  order: 'company_first',
  signBy: moment().add(DAYS_TO_SIGN, 'days').format('YYYY-MM-DD'),
});

export const checkSigning = ({
  signatoryId,
  signBy,
}: SendLetterInput): SigningErrors => ({
  ...(signatoryId ? {} : { signatory: 'Choose who signs.' }),
  ...(signBy >= moment().format('YYYY-MM-DD')
    ? {}
    : { date: 'Choose today or a later date.' }),
});

/** Clears the messages of fields that are right now, and adds none. */
export const fixedBy = (value: SendLetterInput): SigningErrors => {
  const left = checkSigning(value);

  return {
    ...(left.signatory ? {} : { signatory: undefined }),
    ...(left.date ? {} : { date: undefined }),
  };
};

type ISigningFields = {
  value: SendLetterInput;
  errors: SigningErrors;
  // eslint-disable-next-line no-unused-vars
  onChange(value: SendLetterInput): void;
  // eslint-disable-next-line no-unused-vars
  onLoadError(error: unknown): void;
};

/** Who signs a letter for the company, who goes first, and by when. */
export const SigningFields = ({
  value,
  errors,
  onChange,
  onLoadError,
}: ISigningFields) => {
  const [people, setPeople] = useState<LetterPerson[]>([]);

  useEffect(() => {
    $api.letter.getSignatories().then(setPeople).catch(onLoadError);
    // once, when the form opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      <div>
        <label className="text__label" htmlFor="letter_signatory">
          Who signs for the company?
        </label>
        <select
          id="letter_signatory"
          value={value.signatoryId}
          aria-invalid={!!errors.signatory}
          aria-describedby="letter_signatory_error"
          onChange={(e) => onChange({ ...value, signatoryId: e.target.value })}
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
        {ORDERS.map((order) => (
          <label key={order.value} className="hr-document-form__choice">
            <input
              type="radio"
              name="letter_order"
              checked={value.order === order.value}
              onChange={() => onChange({ ...value, order: order.value })}
            />
            {order.label}
          </label>
        ))}
      </fieldset>
      <InputV2
        label="Sign by"
        id="letter_sign_by"
        labelFor="letter_sign_by"
        type="date"
        value={value.signBy}
        error={errors.date}
        onChange={(e) => onChange({ ...value, signBy: e.target.value })}
      />
    </>
  );
};
