import { FormikHelpers } from 'formik';
import { useRouter } from 'next/router';
import { toast } from 'react-toastify';
import { $api } from 'src/api';
import { failForm } from 'src/helpers/errors/fail-form';

export const useBookDemoPageContext = () => {
  const router = useRouter();
  if (!router.isReady && typeof window !== 'undefined') {
    return null;
  }

  const initialValues = {
    firstname: '',
    lastname: '',
    email: '',
    phonenumber: '',
    company: '',
    employeeSize: '',
  };

  const handleSubmit = async (
    values: typeof initialValues,
    helpers: FormikHelpers<typeof initialValues>,
  ) => {
    try {
      helpers.setSubmitting(true);
      helpers.setStatus(undefined);
      await $api.auth.bookDemo(values);
      toast.success('Successful');
      router.replace('/');
    } catch (error) {
      failForm(error, 'Demo not booked', values, helpers);
    } finally {
      helpers.setSubmitting(false);
    }
  };

  return {
    handleSubmit,
    initialValues,
  };
};
