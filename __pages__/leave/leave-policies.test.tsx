import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { useRouter } from 'next/router';
import { useState } from 'react';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import {
  Administrator,
  LeavePolicy,
  LeavePolicyRules,
  User,
} from 'src/api/types';
import { config } from 'src/helpers/config';
import { notifyError } from 'src/helpers/errors/notify-error';
import LeavePoliciesPage from '../../pages/leave/policies';
import { renderWithStore } from '../../test/render-with-store';

jest.mock('src/api', () => ({
  $api: {
    employee: { getEmployees: jest.fn() },
    leave: {
      getPolicies: jest.fn(),
      getSuggested: jest.fn(),
      createPolicy: jest.fn(),
      updatePolicy: jest.fn(),
      archivePolicy: jest.fn(),
      restorePolicy: jest.fn(),
      deletePolicy: jest.fn(),
      getCoveredEmployees: jest.fn(),
    },
  },
}));
jest.mock('next/router', () => ({ useRouter: jest.fn() }));
jest.mock('src/helpers/errors/notify-error', () => ({
  ...jest.requireActual('src/helpers/errors/notify-error'),
  notifyError: jest.fn(),
}));

const api = $api.leave as unknown as Record<string, jest.Mock>;
const getEmployees = $api.employee.getEmployees as jest.Mock;
const refused = (status: number, message: string) =>
  HttpError.parse({
    isAxiosError: true,
    response: { status, data: { message } },
  } as never);

const user = {
  id: 'user-1',
  firstname: 'Ada',
  lastname: 'Test',
  emailVerified: true,
} as User;
const withLevel = (level: 'read' | 'write') =>
  ({
    id: 'admin-1',
    isRoot: false,
    user: { firstname: 'Ada', lastname: 'Test' },
    role: { name: 'HR', permissions: [{ group: 'Employee', level }] },
  }) as unknown as Administrator;

const rules: LeavePolicyRules = {
  name: 'Annual leave',
  type: 'annual',
  paid: true,
  daysPerYear: 20,
  earning: 'upfront',
  newJoiners: 'prorate',
  carryOver: { maxDays: 5, expiresAfterMonths: 3 },
  countDays: 'working',
  minNoticeDays: 14,
  maxConsecutiveDays: null,
  halfDays: true,
  needsApproval: true,
  minServiceMonths: 0,
  appliesTo: {
    scope: 'all',
    departments: [],
    locations: [],
    employmentTypes: [],
    employeeIds: [],
  },
};
const policy = (rest: Partial<LeavePolicy> = {}): LeavePolicy => ({
  ...rules,
  id: 'policy-1',
  status: 'active',
  inUse: false,
  archivedAt: null,
  createdAt: '2026-12-20T09:00:00.000Z',
  updatedAt: '2026-12-20T09:00:00.000Z',
  ...rest,
});

/** A router that moves between addresses on this page, as Next.js would. */
const pushed: Record<string, string>[] = [];
function useFakeRouter() {
  const [query, setQuery] = useState<Record<string, string>>({});
  const go = ({ query: next }: { query: Record<string, string> }) => {
    pushed.push(next);
    setQuery(next);
  };
  return {
    pathname: '/leave/policies',
    asPath: '/leave/policies',
    query,
    push: go,
    replace: go,
    back: () => {
      pushed.push({});
      setQuery({});
    },
    events: { on: jest.fn(), off: jest.fn() },
  };
}

const show = (administrator = withLevel('write')) =>
  renderWithStore(<LeavePoliciesPage />, { user, administrator });
const row = async (name: string) =>
  (await screen.findByRole('cell', { name })).closest('tr') as HTMLElement;
/** M04-07: what a row can do is in one "More" menu. */
const menuItem = (inRow: HTMLElement, name: string) => {
  fireEvent.click(
    within(inRow).getByRole('button', { name: /^More for / }),
  );
  return within(inRow).getByRole('menuitem', { name });
};
const typeInto = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe('Leave policies page (M04-01)', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    config.setEnv({ NEXT_PUBLIC_FEATURE_LEAVE: 'true' });
    // M04-06: the open form is in the address, so the router keeps it
    (useRouter as jest.Mock).mockImplementation(useFakeRouter);
    api.getPolicies.mockResolvedValue([policy()]);
    api.createPolicy.mockImplementation(async (body) =>
      policy({ ...body, id: 'policy-new' }),
    );
    api.updatePolicy.mockResolvedValue(policy());
    api.archivePolicy.mockResolvedValue(policy({ status: 'archived' }));
    api.deletePolicy.mockResolvedValue(undefined);
  });
  afterAll(() => config.setEnv({}));

  describe('the switch', () => {
    it('is hidden while the website switch is off', () => {
      config.setEnv({});
      show();

      expect(
        screen.getByText('This page is not available yet.'),
      ).toBeInTheDocument();
      expect(api.getPolicies).not.toHaveBeenCalled();
    });

    it("is hidden when the company's server switch is off", async () => {
      api.getPolicies.mockRejectedValue(refused(404, 'Not Found'));
      show();

      expect(
        await screen.findByText('This page is not available yet.'),
      ).toBeInTheDocument();
      expect(notifyError).not.toHaveBeenCalled();
    });
  });

  describe('the list', () => {
    it('shows each policy', async () => {
      show();
      const annual = await row('Annual leave');

      // a server answer without the M04-07 words still reads
      expect(within(annual).getByText('20 days, paid')).toBeInTheDocument();
      expect(within(annual).getByText('Everyone')).toBeInTheDocument();
      expect(within(annual).getByText('5 days')).toBeInTheDocument();
      expect(api.getPolicies).toHaveBeenCalledWith('active');
    });

    it('says when there are none yet', async () => {
      api.getPolicies.mockResolvedValue([]);
      show();

      expect(
        await screen.findByText(
          'No leave policies yet. Add one, or start with the suggested policies.',
        ),
      ).toBeInTheDocument();
    });

    it('says when they could not load, and tries again', async () => {
      api.getPolicies.mockRejectedValueOnce(refused(500, 'boom'));
      show();

      expect(
        await screen.findByText('We could not load the leave policies.'),
      ).toBeInTheDocument();
      expect(notifyError).toHaveBeenCalledWith(
        expect.anything(),
        'Leave policies not loaded',
      );
      fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
      expect(await row('Annual leave')).toBeInTheDocument();
    });

    it('shows archived policies when asked', async () => {
      show();
      await row('Annual leave');
      fireEvent.change(screen.getByLabelText('Show'), {
        target: { value: 'archived' },
      });

      await waitFor(() =>
        expect(api.getPolicies).toHaveBeenLastCalledWith('archived'),
      );
    });

    it('offers no changes to someone who can only read', async () => {
      show(withLevel('read'));
      await row('Annual leave');

      expect(screen.queryByRole('button', { name: 'Add a policy' })).toBeNull();
      expect(screen.queryByRole('button', { name: /^More for/ })).toBeNull();
      expect(
        screen.queryByRole('button', { name: 'Annual leave' }),
      ).toBeNull();
    });
  });

  describe('adding and changing', () => {
    it('checks the form before sending it', async () => {
      show();
      await row('Annual leave');
      fireEvent.click(screen.getByRole('button', { name: 'Add a policy' }));
      fireEvent.click(screen.getByRole('button', { name: 'Save policy' }));

      expect(await screen.findByText('Enter a name.')).toBeInTheDocument();
      expect(
        screen.getByText('Enter whole or half days, up to 366.'),
      ).toBeInTheDocument();
      expect(api.createPolicy).not.toHaveBeenCalled();
    });

    it('adds a policy for one department', async () => {
      show();
      await row('Annual leave');
      fireEvent.click(screen.getByRole('button', { name: 'Add a policy' }));
      typeInto(/^Name/, 'Finance study');
      fireEvent.change(screen.getByLabelText('Type'), {
        target: { value: 'study' },
      });
      typeInto(/^Days a year/, '5');
      fireEvent.change(screen.getByLabelText('Who can take it'), {
        target: { value: 'groups' },
      });
      typeInto(/^Departments/, 'Finance');
      fireEvent.click(screen.getByRole('button', { name: 'Save policy' }));

      await waitFor(() => expect(api.createPolicy).toHaveBeenCalled());
      expect(api.createPolicy.mock.calls[0][0]).toMatchObject({
        name: 'Finance study',
        type: 'study',
        daysPerYear: 5,
        paid: true,
        needsApproval: true,
        appliesTo: { scope: 'groups', departments: ['Finance'] },
      });
      // back on the list, loaded again
      await waitFor(() => expect(api.getPolicies).toHaveBeenCalledTimes(2));
    });

    it('chooses named people from the staff list', async () => {
      getEmployees.mockResolvedValue({
        data: [{ id: 'employee-1', firstname: 'Bola', lastname: 'Obi' }],
      });
      show();
      await row('Annual leave');
      fireEvent.click(screen.getByRole('button', { name: 'Add a policy' }));
      typeInto(/^Name/, 'Special');
      typeInto(/^Days a year/, '2');
      fireEvent.change(screen.getByLabelText('Who can take it'), {
        target: { value: 'named' },
      });
      fireEvent.click(await screen.findByLabelText('Bola Obi'));
      fireEvent.click(screen.getByRole('button', { name: 'Save policy' }));

      await waitFor(() => expect(api.createPolicy).toHaveBeenCalled());
      expect(api.createPolicy.mock.calls[0][0].appliesTo).toMatchObject({
        scope: 'named',
        employeeIds: ['employee-1'],
      });
      expect(getEmployees).toHaveBeenCalledWith({ all: true });
    });

    it('keeps the form open with the reason when the server refuses', async () => {
      api.createPolicy.mockRejectedValue(
        refused(409, 'a leave policy with this name exists'),
      );
      show();
      await row('Annual leave');
      fireEvent.click(screen.getByRole('button', { name: 'Add a policy' }));
      typeInto(/^Name/, 'Annual leave');
      typeInto(/^Days a year/, '20');
      fireEvent.click(screen.getByRole('button', { name: 'Save policy' }));

      expect(
        await screen.findByText('There is already a leave policy with this name.'),
      ).toBeInTheDocument();
      expect(screen.getByText('Policy not saved')).toBeInTheDocument();
    });

    it('changes a policy', async () => {
      show();
      fireEvent.click(menuItem(await row('Annual leave'), 'Edit'));
      expect(screen.getByLabelText(/^Days a year/)).toHaveValue('20');
      typeInto(/^Days a year/, '22');
      fireEvent.click(screen.getByRole('button', { name: 'Save policy' }));

      await waitFor(() =>
        expect(api.updatePolicy).toHaveBeenCalledWith(
          'policy-1',
          expect.objectContaining({ daysPerYear: 22, minNoticeDays: 14 }),
        ),
      );
    });

    it('records unpaid leave as never paid', async () => {
      show();
      await row('Annual leave');
      fireEvent.click(screen.getByRole('button', { name: 'Add a policy' }));
      typeInto(/^Name/, 'Unpaid leave');
      fireEvent.change(screen.getByLabelText('Type'), {
        target: { value: 'unpaid' },
      });
      expect(screen.getByLabelText('Pay')).toBeDisabled();
      typeInto(/^Days a year/, '30');
      fireEvent.click(screen.getByRole('button', { name: 'Save policy' }));

      await waitFor(() =>
        expect(api.createPolicy.mock.calls[0][0]).toMatchObject({
          type: 'unpaid',
          paid: false,
        }),
      );
    });
  });

  describe('suggested policies', () => {
    it('adds only the reviewed suggestions the employer keeps', async () => {
      api.getPolicies.mockResolvedValue([]);
      api.getSuggested.mockResolvedValue([
        rules,
        { ...rules, name: 'Sick leave', type: 'sick', daysPerYear: 12 },
      ]);
      show();
      await screen.findByText(/No leave policies yet/);
      fireEvent.click(
        screen.getByRole('button', { name: 'Start with suggested policies' }),
      );

      fireEvent.click(await screen.findByLabelText(/^Sick leave/));
      fireEvent.click(screen.getByRole('button', { name: 'Add selected' }));

      await waitFor(() => expect(api.createPolicy).toHaveBeenCalledTimes(1));
      expect(api.createPolicy).toHaveBeenCalledWith(rules);
    });

    it('creates nothing until the employer adds them', async () => {
      api.getSuggested.mockResolvedValue([rules]);
      show();
      await row('Annual leave');
      fireEvent.click(
        screen.getByRole('button', { name: 'Start with suggested policies' }),
      );

      // the company already has Annual leave
      expect(
        await screen.findByText('You already have every suggested policy.'),
      ).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
      expect(api.createPolicy).not.toHaveBeenCalled();
    });
  });

  describe('in plain words, and the way back (M04-06)', () => {
    const description = {
      about: 'Time off to rest, travel or take care of personal things.',
      rules: ['You are paid as normal while you are away.'],
    };

    it('says how each policy works, as employees read it', async () => {
      api.getPolicies.mockResolvedValue([policy({ description })]);
      // in the list for readers; writers see it beside the form
      show(withLevel('read'));
      const about = (await screen.findByLabelText('How Annual leave works'))
        .closest('details') as HTMLElement;
      expect(about).toHaveTextContent(description.about);
      expect(about).toHaveTextContent(description.rules[0]);
    });

    it('says how each suggested policy works before it is added', async () => {
      api.getPolicies.mockResolvedValue([]);
      api.getSuggested.mockResolvedValue([
        { ...rules, name: 'Sick leave', type: 'sick', description },
      ]);
      show();
      await screen.findByText(/No leave policies yet/);
      fireEvent.click(
        screen.getByRole('button', { name: 'Start with suggested policies' }),
      );
      expect(
        await screen.findByLabelText('How Sick leave works'),
      ).toBeInTheDocument();
    });

    it('goes back to the list from the form, by the link or the browser', async () => {
      show();
      await row('Annual leave');
      fireEvent.click(screen.getByRole('button', { name: 'Add a policy' }));
      expect(pushed[pushed.length - 1]).toEqual({ policy: 'new' });
      fireEvent.click(
        await screen.findByRole('button', { name: 'Back to policies' }),
      );
      expect(await row('Annual leave')).toBeInTheDocument();
      expect(pushed[pushed.length - 1]).toEqual({});

      fireEvent.click(
        within(await row('Annual leave')).getByRole('button', {
          name: 'Annual leave',
        }),
      );
      expect(pushed[pushed.length - 1]).toEqual({ policy: 'policy-1' });
      expect(await screen.findByText('Edit annual leave')).toBeInTheDocument();
    });
  });

  describe('archive and delete', () => {
    it('archives a policy', async () => {
      show();
      fireEvent.click(menuItem(await row('Annual leave'), 'Archive'));

      await waitFor(() =>
        expect(api.archivePolicy).toHaveBeenCalledWith('policy-1'),
      );
    });

    it('restores an archived policy', async () => {
      api.getPolicies.mockResolvedValue([policy({ status: 'archived' })]);
      api.restorePolicy.mockResolvedValue(policy());
      show();
      fireEvent.click(menuItem(await row('Annual leave'), 'Restore'));

      await waitFor(() =>
        expect(api.restorePolicy).toHaveBeenCalledWith('policy-1'),
      );
    });

    it('asks before deleting', async () => {
      show();
      const annual = await row('Annual leave');
      fireEvent.click(menuItem(annual, 'Delete'));
      expect(api.deletePolicy).not.toHaveBeenCalled();
      fireEvent.click(
        within(annual).getByRole('button', { name: 'Yes, delete' }),
      );

      await waitFor(() =>
        expect(api.deletePolicy).toHaveBeenCalledWith('policy-1'),
      );
    });

    it('offers no delete for a policy in use', async () => {
      api.getPolicies.mockResolvedValue([policy({ inUse: true })]);
      show();
      const annual = await row('Annual leave');

      expect(menuItem(annual, 'Archive')).toBeInTheDocument();
      expect(within(annual).queryByRole('menuitem', { name: 'Delete' })).toBeNull();
    });

    it('says why a delete was refused', async () => {
      api.deletePolicy.mockRejectedValue(
        refused(409, 'this policy has been used, so archive it instead'),
      );
      show();
      const annual = await row('Annual leave');
      fireEvent.click(menuItem(annual, 'Delete'));
      fireEvent.click(
        within(annual).getByRole('button', { name: 'Yes, delete' }),
      );

      await waitFor(() =>
        expect(notifyError).toHaveBeenCalledWith(
          expect.anything(),
          'Policy not deleted',
        ),
      );
    });
  });
});
