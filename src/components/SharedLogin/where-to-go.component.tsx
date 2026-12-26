import Link from 'next/link';
import { useRouter } from 'next/router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { User, Workspaces } from 'src/api/types';
import { leaveTo } from 'src/helpers/leave-to';
import {
  EMPLOYER_HOME,
  employeeAppUrl,
  findDestination,
  readChallenge,
  readChoice,
  readWish,
  safePath,
  saveChoice,
} from 'src/helpers/shared-login';
import { Button } from '../Button/Button.component';
import { FormError } from '../Shared/form-error.component';

type View =
  | { name: 'opening' }
  | { name: 'choose'; workspaces: Workspaces; jobsOnly: boolean }
  | { name: 'nowhere' }
  | { name: 'failed'; title: string; error: unknown };

const EMPLOYEE_APP_CLOSED =
  'My pay and leave is not available right now. Try again later.';

const manageLabel = (employer: Workspaces['employer']) =>
  employer.length === 1
    ? `Manage ${employer[0].company.name}`
    : 'Manage your companies';

/** After login: sends each person to the right place, or asks them. */
export const WhereToGo = ({ user }: { user: User }) => {
  const router = useRouter();
  const [view, setView] = useState<View>({ name: 'opening' });
  const started = useRef(false);
  const challenge = readChallenge(router.query);

  const openEmployer = useCallback(
    (path: string) => {
      setView({ name: 'opening' });
      router.replace(path);
    },
    [router],
  );

  const openEmployee = useCallback(
    async (job: string) => {
      setView({ name: 'opening' });
      saveChoice(user.id, { to: 'employee', job });

      if (!challenge) {
        // the employee app makes its secret, then sends them back here
        leaveTo(employeeAppUrl('/session/start') as string, { replace: true });
        return;
      }

      try {
        const url = await $api.session.openEmployeeApp(challenge, job);
        leaveTo(url, { replace: true });
      } catch (error) {
        const { status } = HttpError.parse(error);
        setView({
          name: 'failed',
          title: 'My pay and leave not opened',
          error:
            status === 404
              ? new HttpError(EMPLOYEE_APP_CLOSED, status, {})
              : error,
        });
      }
    },
    [challenge, user.id],
  );

  const start = useCallback(async () => {
    setView({ name: 'opening' });
    const goto = safePath(router.query.goto);
    const wants = readWish(router.query.to);

    let workspaces: Workspaces;
    try {
      workspaces = await $api.session.getWorkspaces();
    } catch (error) {
      if (HttpError.parse(error).status === 404) {
        // the server's switch is off: go where login always went
        openEmployer(goto || EMPLOYER_HOME);
        return;
      }
      setView({ name: 'failed', title: 'SparkPay not opened', error });
      return;
    }

    const next = findDestination(workspaces, {
      goto,
      fromEmployeeApp: !!challenge,
      wants,
      choice: readChoice(user.id),
    });

    switch (next.go) {
      case 'employer':
        if (wants === 'employer') saveChoice(user.id, { to: 'employer' });
        openEmployer(next.path);
        break;
      case 'employee':
        openEmployee(next.job);
        break;
      case 'choose':
        setView({ name: 'choose', workspaces, jobsOnly: next.jobsOnly });
        break;
      default:
        setView({ name: 'nowhere' });
    }
  }, [challenge, openEmployee, openEmployer, router.query, user.id]);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    start();
  }, [start]);

  if (view.name === 'failed') {
    return (
      <>
        <h1 className="login__title">Something went wrong</h1>
        <FormError title={view.title} error={view.error} />
        <Button
          label="Try again"
          className="login__submit-btn"
          primary
          onClick={start}
        />
        <LogOutLink />
      </>
    );
  }

  if (view.name === 'nowhere') {
    return (
      <>
        <h1 className="login__title">No company yet</h1>
        <p className="login__subtext">
          Your account is not linked to a company yet. Ask your HR for an
          invite, or create a company.
        </p>
        <Button
          label="Create a company"
          className="login__submit-btn"
          primary
          onClick={() => openEmployer(EMPLOYER_HOME)}
        />
        <LogOutLink />
      </>
    );
  }

  if (view.name === 'choose') {
    const { employer, employee } = view.workspaces;
    return (
      <>
        <h1 className="login__title">
          {view.jobsOnly ? 'Choose a company' : 'Choose where to go'}
        </h1>
        <p className="login__subtext">You can switch later from the menu.</p>
        <ul className="login__choices">
          {!view.jobsOnly && employer.length > 0 && (
            <li>
              <button
                type="button"
                className="login__choice"
                onClick={() => {
                  saveChoice(user.id, { to: 'employer' });
                  openEmployer(EMPLOYER_HOME);
                }}
              >
                <span className="login__choice-name">
                  {manageLabel(employer)}
                </span>
                <span className="login__choice-detail">
                  Payroll, employees and payments
                </span>
              </button>
            </li>
          )}
          {employee.map(({ id, status, company }) => (
            <li key={id}>
              <button
                type="button"
                className="login__choice"
                onClick={() => openEmployee(id)}
              >
                <span className="login__choice-name">My pay and leave</span>
                <span className="login__choice-detail">
                  {company.name}
                  {status === 'deactivated' && ' (not active)'}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <LogOutLink />
      </>
    );
  }

  return (
    <p className="login__opening" role="status">
      Opening SparkPay. One moment.
    </p>
  );
};

const LogOutLink = () => (
  <div className="login__sign-up">
    <Link href="/logout">
      <a className="login__span-text">Log out</a>
    </Link>
  </div>
);
