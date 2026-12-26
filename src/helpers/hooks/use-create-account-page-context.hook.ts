import { FormikErrors, FormikHelpers } from 'formik';
import Cookies from 'js-cookie';
import { useRouter } from 'next/router';
import React from 'react';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { failForm } from 'src/helpers/errors/fail-form';
import { useAppDispatch, useAppSelector } from 'src/redux/hooks';
import { getCountries } from 'src/redux/slices/countries/countries.slice';
import { commitUser } from 'src/redux/slices/user/user.slice';
import { EMPLOYER_HOME, safePath } from '../shared-login';
import { Util } from '../util';
import { stringifyUrl } from 'query-string';

interface ISignUpForm {
  firstname: string;
  lastname: string;
  country: string;
  email: string;
  password: string;
  subcribeToMailList: boolean;
  inviteCode?: string;
}

export const useCreateAccountPageContext = () => {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { user, countries } = useAppSelector((state) => state);
  const inviteCode = router.query.inviteCode as string | undefined;
  const [emailChecking, setEmailChecking] = React.useState(false);

  React.useEffect(() => {
    getCountries(dispatch);
  }, [dispatch]);

  if (user && typeof window !== 'undefined') {
    router.replace(safePath(router.query.goto) || EMPLOYER_HOME);
    return null;
  }

  const validateEmail = Util.debounce(async (
    email: string,
    // eslint-disable-next-line no-unused-vars
    setErrors: (errors: FormikErrors<ISignUpForm>) => void,
  ) => {
    setEmailChecking(true);
    try {
      if (email) {
        const isTaken = await $api.auth.emailTaken(email);
        if (isTaken) {
          setErrors({
            email:
              'This email already has an account. Log in or use another email.',
          });
        }
      }
    } catch (error: any) {
      // error validating email
    } finally {
      setEmailChecking(false);
    }
  }, 500);

  const onSubmit = async (
    values: ISignUpForm,
    actions: FormikHelpers<ISignUpForm>,
  ) => {
    try {
      actions.setSubmitting(true);
      actions.setStatus(undefined);
      const { inviteCode: code, ...rest } = values;
      const payload = code ? { ...rest, inviteCode: code } : rest;
      const { user, ...authDetails } = await $api.auth.signup(payload);
      Cookies.set('auth_token', authDetails.accessToken);
      Cookies.set('auth_details', JSON.stringify(authDetails));
      $api.registerInterceptors(authDetails.accessToken, dispatch);
      dispatch(commitUser(user));
    } catch (error) {
      const err = error as HttpError;
      if (err.status === 409) {
        actions.setErrors({ email: err.message });
        return;
      }
      failForm(error, 'Account not created', values, actions);
    } finally {
      actions.setSubmitting(false);
    }
  };
  if (!router.isReady && typeof window !== 'undefined') {
    return null;
  }

  const initialValues: ISignUpForm = {
    firstname: '',
    lastname: '',
    country: '',
    email: '',
    password: '',
    subcribeToMailList: true,
    ...(inviteCode ? { inviteCode } : {}),
  };

  return {
    countries,
    initialValues,
    onSubmit,
    validateEmail,
    emailChecking,
    loginUrl: stringifyUrl({
      url: 'login',
      query: router.query,
    }),
  };
};
