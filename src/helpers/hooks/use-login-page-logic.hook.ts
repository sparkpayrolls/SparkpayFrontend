import { FormikHelpers } from 'formik';
import Cookies from 'js-cookie';
import { useRouter } from 'next/router';
import { stringifyUrl } from 'query-string';
import { $api } from 'src/api';
import { failForm } from 'src/helpers/errors/fail-form';
import { isFeatureOn } from 'src/helpers/features';
import {
  EMPLOYER_HOME,
  readChallenge,
  safePath,
} from 'src/helpers/shared-login';
import { useAppDispatch, useAppSelector } from 'src/redux/hooks';
import { getCurrentAdministrator } from 'src/redux/slices/administrator/administrator.slice';
import { refreshCompanies } from 'src/redux/slices/companies/companies.slice';
import { commitUser } from 'src/redux/slices/user/user.slice';

export const useLoginPageLogic = () => {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { user } = useAppSelector((state) => state);

  if (!router.isReady && typeof window !== 'undefined') {
    return null;
  }

  const initialValues = { email: '', password: '' };
  const sharedLogin = isFeatureOn('sharedLogin');
  if (user && !sharedLogin) {
    router.replace(safePath(router.query.goto) || EMPLOYER_HOME);
    return null;
  }

  const onSubmit = async (
    values: typeof initialValues,
    actions: FormikHelpers<typeof initialValues>,
  ) => {
    try {
      actions.setSubmitting(true);
      actions.setStatus(undefined);

      const { email: username, password } = values;
      const { user, ...authDetails } = await $api.auth.login(
        username,
        password,
      );
      Cookies.set('auth_token', authDetails.accessToken);
      Cookies.set('auth_details', JSON.stringify(authDetails));
      $api.registerInterceptors(authDetails.accessToken, dispatch);
      await Promise.all([
        refreshCompanies(dispatch),
        getCurrentAdministrator(dispatch),
      ]);
      dispatch(commitUser(user));
    } catch (error) {
      failForm(error, 'Not logged in', values, actions);
    } finally {
      actions.setSubmitting(false);
    }
  };

  return {
    /** Set once logged in, when the shared login decides where they go. */
    user,
    fromEmployeeApp: sharedLogin && !!readChallenge(router.query),
    initialValues,
    onSubmit,
    createAccountUrl: stringifyUrl({
      url: 'create-account',
      query: router.query,
    }),
  };
};
