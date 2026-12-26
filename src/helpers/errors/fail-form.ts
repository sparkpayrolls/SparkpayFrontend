import { FormikHelpers } from 'formik';
import { HttpError } from 'src/api/repo/http.error';

export interface FormFailure {
  error: unknown;
  title: string;
}

type FormHelpers = Pick<
  // the helpers of any form fit, whatever its fields are
  FormikHelpers<any>,
  'setErrors' | 'setStatus'
>;

/**
 * Shows why a form was not saved. Problems with a field the form has go under
 * that field. Anything else goes in the form's `FormikError`, which stays until
 * the next try. `fields` holds the fields people can see, usually the form's
 * values. Call `helpers.setStatus(undefined)` when a submit starts.
 */
export const failForm = (
  error: unknown,
  title: string,
  fields: object,
  helpers: FormHelpers,
) => {
  const { errors } = HttpError.parse(error);
  const failed = Object.keys(errors || {});
  const known = failed.filter((field) => field in fields);

  if (known.length) {
    helpers.setErrors(
      known.reduce((all, field) => ({ ...all, [field]: errors[field] }), {}),
    );
  }

  // a problem with something that is not on the form must not go unseen
  if (!known.length || known.length < failed.length) {
    helpers.setStatus({ error, title } as FormFailure);
  }
};
