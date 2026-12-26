import { NextPage } from 'next';
import { useRouter } from 'next/router';
import { useEffect, useRef } from 'react';
import { isFeatureOn } from 'src/helpers/features';
import { leaveTo } from 'src/helpers/leave-to';
import { employeeAppUrl } from 'src/helpers/shared-login';
import { AuthLayout } from 'src/layouts/auth-layout/auth-layout';
import { useAppDispatch } from 'src/redux/hooks';
import { logOut } from 'src/redux/slices/user/user.slice';
import { persistor } from 'src/redux/store';

/**
 * Ends the session here, then in the employee app, then shows the login page.
 * Both websites follow one rule: `/logout` clears its own session and visits
 * the other's `/logout?last=1`, which clears its own and goes to login.
 */
const LogOut: NextPage = () => {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const started = useRef(false);
  const { isReady, query } = router;

  useEffect(() => {
    if (!isReady || started.current) return;
    started.current = true;

    logOut(dispatch);
    const other =
      isFeatureOn('sharedLogin') && query.last !== '1'
        ? employeeAppUrl('/logout?last=1')
        : undefined;
    const leave = () => leaveTo(other || '/login', { replace: true });

    // the copy of the profile kept in this browser must be gone first
    persistor.flush().then(leave, leave);
  }, [dispatch, isReady, query.last]);

  return (
    <AuthLayout title="SparkPay | Log Out">
      <p className="login__opening" role="status">
        Logging you out. One moment.
      </p>
    </AuthLayout>
  );
};

export default LogOut;
