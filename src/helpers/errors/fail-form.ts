import { FormikHelpers } from 'formik';
import { HttpError } from 'src/api/repo/http.error';

export interface FormFailure {
  error: unknown;
  title: string;
}

/**
 * Shows why a form was not saved. Problems with a field the form has go under
 * that field. Anything else goes in the form's `FormikError`, which stays until
 * the next try. Call `helpers.setStatus(undefined)` when a submit starts.
 */
export const failForm = <T extends object>(
  error: unknown,
  title: string,
  values: T,
  helpers: Pick<FormikHelpers<T>, 'setErrors' | 'setStatus'>,
) => {
  const { errors } = HttpError.parse(error);
  const fields = Object.keys(errors || {});
  const known = fields.filter((field) => field in values);

  if (known.length) {
    helpers.setErrors(
      known.reduce((all, field) => ({ ...all, [field]: errors[field] }), {}),
    );
  }

  // a problem with something that is not on the form must not go unseen
  if (!known.length || known.length < fields.length) {
    helpers.setStatus({ error, title } as FormFailure);
  }
};
