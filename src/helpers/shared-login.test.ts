import { Workspaces } from 'src/api/types';
import { config } from './config';
import { isFeatureOn } from './features';
import {
  employeeAppUrl,
  findDestination,
  readChallenge,
  readChoice,
  readWish,
  safePath,
  saveChoice,
} from './shared-login';

const manages = (id: string) => ({
  id,
  selected: false,
  company: { id: `${id}-company`, name: 'Acme Ltd' },
});
const works = (id: string) => ({
  id,
  status: 'active',
  company: { id: `${id}-company`, name: 'Beta Ltd' },
});
const person = (employer: string[], employee: string[]): Workspaces => ({
  employer: employer.map(manages),
  employee: employee.map(works),
});

describe('safePath', () => {
  it.each(['/payroll', '/employees/1?tab=letters#top', '/'])(
    'keeps %s',
    (path) => expect(safePath(path)).toBe(path),
  );

  it.each([
    'https://evil.example/payroll',
    '//evil.example',
    '/\\evil.example',
    '/\t/evil.example',
    '/.//evil.example',
    'javascript:alert(1)',
    'payroll',
    '/login?goto=/login',
    '/logout',
    '/create-account',
    '',
    undefined,
    ['/payroll', '/audit'],
  ])('ignores %j', (goto) => expect(safePath(goto)).toBeUndefined());
});

describe('findDestination', () => {
  const home = { go: 'employer', path: '/overview' };

  it('sends an employer to the dashboard', () => {
    expect(findDestination(person(['a'], []), {})).toEqual(home);
  });

  it('sends an employee to the employee app, whatever page was linked', () => {
    const job = { go: 'employee', job: 'x' };
    expect(findDestination(person([], ['x']), {})).toEqual(job);
    expect(findDestination(person([], ['x']), { goto: '/payroll' })).toEqual(
      job,
    );
  });

  it('asks someone who is both, then remembers', () => {
    const both = person(['a'], ['x']);
    expect(findDestination(both, {})).toEqual({
      go: 'choose',
      jobsOnly: false,
    });
    expect(findDestination(both, { choice: { to: 'employer' } })).toEqual(home);
    expect(findDestination(both, { choice: { to: 'employee' } })).toEqual({
      go: 'employee',
      job: 'x',
    });
  });

  it('lets a menu choice win over the last one', () => {
    const both = person(['a'], ['x']);
    expect(
      findDestination(both, { wants: 'employee', choice: { to: 'employer' } }),
    ).toEqual({ go: 'employee', job: 'x' });
    expect(
      findDestination(both, { wants: 'employer', choice: { to: 'employee' } }),
    ).toEqual(home);
    // wanting what they do not have changes nothing
    expect(findDestination(person(['a'], []), { wants: 'employee' })).toEqual(
      home,
    );
  });

  it('asks which job when there are two, and forgets one that has gone', () => {
    const two = person([], ['x', 'y']);
    expect(findDestination(two, {}).go).toBe('choose');
    expect(
      findDestination(two, { choice: { to: 'employee', job: 'y' } }),
    ).toEqual({ go: 'employee', job: 'y' });
    expect(
      findDestination(two, { choice: { to: 'employee', job: 'gone' } }).go,
    ).toBe('choose');
    expect(
      findDestination(two, {
        wants: 'employee',
        choice: { to: 'employee', job: 'y' },
      }).go,
    ).toBe('choose');
  });

  it('opens a linked page for an employer, even after choosing pay', () => {
    expect(
      findDestination(person(['a'], ['x']), {
        goto: '/payroll',
        choice: { to: 'employee', job: 'x' },
      }),
    ).toEqual({ go: 'employer', path: '/payroll' });
  });

  it('returns people who came from the employee app to it', () => {
    expect(
      findDestination(person(['a'], ['x']), { fromEmployeeApp: true }),
    ).toEqual({ go: 'employee', job: 'x' });
    expect(
      findDestination(person(['a'], ['x', 'y']), { fromEmployeeApp: true }),
    ).toEqual({ go: 'choose', jobsOnly: true });
    expect(
      findDestination(person(['a'], []), { fromEmployeeApp: true }),
    ).toEqual(home);
  });

  it('tells someone with no company, unless they are accepting an invite', () => {
    const goto = '/organisations?action=accept&inviteToken=abc';
    expect(findDestination(person([], []), {})).toEqual({ go: 'nowhere' });
    expect(findDestination(person([], []), { goto: '/payroll' })).toEqual({
      go: 'nowhere',
    });
    expect(findDestination(person([], []), { goto })).toEqual({
      go: 'employer',
      path: goto,
    });
  });
});

describe('the last choice', () => {
  afterEach(() => localStorage.clear());

  it('belongs to one person, and keeps their job when they manage', () => {
    saveChoice('ada', { to: 'employee', job: 'x' });
    saveChoice('ada', { to: 'employer' });
    expect(readChoice('ada')).toEqual({ to: 'employer', job: 'x' });
    expect(readChoice('bola')).toBeUndefined();
  });

  it('ignores anything damaged', () => {
    localStorage.setItem('sparkpay_last_workspace', '{oops');
    expect(readChoice('ada')).toBeUndefined();
  });
});

describe('links between the websites', () => {
  afterEach(() => config.setEnv({}));

  it('takes only a real challenge for the employee app', () => {
    const challenge = 'a'.repeat(43);
    expect(readChallenge({ app: 'employee', challenge })).toBe(challenge);
    expect(readChallenge({ app: 'admin', challenge })).toBeUndefined();
    expect(readChallenge({ app: 'employee', challenge: 'x' })).toBeUndefined();
    expect(readWish('pay')).toBe('employee');
    expect(readWish('manage')).toBe('employer');
    expect(readWish('elsewhere')).toBeUndefined();
  });

  it('is on only with both the switch and the address', () => {
    config.setEnv({ NEXT_PUBLIC_FEATURE_SHARED_LOGIN: 'true' });
    expect(isFeatureOn('sharedLogin')).toBe(false);
    config.setEnv({
      NEXT_PUBLIC_FEATURE_SHARED_LOGIN: 'true',
      NEXT_PUBLIC_EMPLOYEE_APP_URL: 'https://me.example/',
    });
    expect(isFeatureOn('sharedLogin')).toBe(true);
    expect(employeeAppUrl('/logout')).toBe('https://me.example/logout');
  });
});
