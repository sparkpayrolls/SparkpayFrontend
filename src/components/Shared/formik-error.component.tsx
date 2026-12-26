import { useFormikContext } from 'formik';
import { FormFailure } from 'src/helpers/errors/fail-form';
import { FormError } from './form-error.component';

/** Shows what `failForm` reported. Put it above the submit button. */
export const FormikError = () => {
  const { status } = useFormikContext();
  const failure = status as FormFailure | undefined;

  return <FormError error={failure?.error} title={failure?.title || ''} />;
};
