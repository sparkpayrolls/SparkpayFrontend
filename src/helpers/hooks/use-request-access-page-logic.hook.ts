import { FormikHelpers } from 'formik';
import { useRouter } from 'next/router';
import { $api } from 'src/api';
import { failForm } from '../errors/fail-form';

export const useRequestAccessPageLogic = () => {
  const router = useRouter();
  const initialValues = { email: '', name: '' };
  const onSubmit = async (
    values: typeof initialValues,
    helpers: FormikHelpers<typeof initialValues>,
  ) => {
    try {
      helpers.setSubmitting(true);
      helpers.setStatus(undefined);
      await $api.auth.requestAccess(values);
      router.replace('/request-received');
    } catch (error) {
      failForm(error, 'Request not sent', values, helpers);
    } finally {
      helpers.setSubmitting(false);
    }
  };

  return { initialValues, router, onSubmit };
};
