import NiceModal from '@ebay/nice-modal-react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useRouter } from 'next/router';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import {
  Administrator,
  ApprovalRequest,
  FinalPay,
  LeaveAllowanceDue,
  LeaveAllowanceSettings,
  LeaveRequest,
  User,
} from 'src/api/types';
import { config } from 'src/helpers/config';
import { FinalPayFigures } from '@/components/Exits/final-pay-figures.component';
import {
  LeaveAllowanceDuePanel,
  LeaveAllowancePanel,
} from '@/components/Leave/leave-allowance-modal.component';
import {
  allowanceErrors,
  formFromSettings,
  inputFromForm,
} from '@/components/Leave/leave-allowance.helpers';
import { LeaveAllowanceBox } from '@/components/Leave/leave-details.component';
import { LeaveReview } from '@/components/Leave/leave-review.component';
import { ApprovalDetails } from '@/components/Approvals/approval-details.component';
import ActivityPage from '../../pages/leave/activity';
import PoliciesPage from '../../pages/leave/policies';
import { pick, settle } from '../../test/dropdown';
import { renderWithStore } from '../../test/render-with-store';

jest.mock('src/api', () => ({
  $api: {
    employee: { getEmployees: jest.fn() },
    approvals: { approve: jest.fn(), reject: jest.fn() },
    leave: {
      getPolicies: jest.fn(),
      getAllowanceSettings: jest.fn(),
      saveAllowanceSettings: jest.fn(),
      getAllowanceDue: jest.fn(),
      decideAllowance: jest.fn(),
      getRequest: jest.fn(),
      getActivity: jest.fn(),
      getActivityFilters: jest.fn(),
    },
  },
}));
jest.mock('next/router', () => ({ useRouter: jest.fn() }));

const api = $api.leave as unknown as Record<string, jest.Mock>;

const refused = (status: number, message: string) =>
  HttpError.parse({
    isAxiosError: true,
    response: { status, data: { message } },
  } as never);

const WORDS = {
  tax: 'Leave allowance is paid as a taxable bonus, on the payslip line "Leave allowance".',
  statutory:
    'It adds nothing to pension, housing fund, health insurance or NSITF, because payroll works those out on salary only.',
  pensionContracts:
    'If your employment contracts count leave allowance for pension, do not use this setting.',
  noBasic:
    'Some people have no basic pay set, so a percent of basic cannot be worked out for them. Set their basic pay, or choose a fixed amount.',
};

const settings = (
  rest: Partial<LeaveAllowanceSettings> = {},
): LeaveAllowanceSettings => ({
  enabled: false,
  amountType: 'percent',
  percent: 10,
  fixedAmountKobo: null,
  trigger: 'leave',
  minWorkingDays: 5,
  month: null,
  probation: 'not_paid',
  peopleWithoutBasic: 0,
  words: WORDS,
  ...rest,
});

const user = {
  id: 'user-1',
  firstname: 'Ada',
  lastname: 'Test',
  emailVerified: true,
} as User;
const withGroups = (groups: [string, 'read' | 'write'][]) =>
  ({
    id: 'admin-1',
    isRoot: false,
    user: { firstname: 'Ada', lastname: 'Test' },
    role: {
      name: 'HR',
      permissions: groups.map(([group, level]) => ({ group, level })),
    },
  }) as unknown as Administrator;

beforeEach(() => {
  jest.resetAllMocks();
  config.setEnv({ NEXT_PUBLIC_FEATURE_LEAVE: 'true' });
  (useRouter as jest.Mock).mockReturnValue({
    pathname: '/leave/policies',
    asPath: '/leave/policies',
    query: {},
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
    events: { on: jest.fn(), off: jest.fn() },
  });
  api.getAllowanceSettings.mockResolvedValue(settings());
  api.saveAllowanceSettings.mockImplementation(async (input) =>
    settings({ ...input }),
  );
});

describe('the leave allowance form, in words (M04-12)', () => {
  it('checks each field before sending and sends only what is needed', () => {
    const form = { ...formFromSettings(settings()), enabled: true };
    expect(allowanceErrors({ ...form, percent: '0' }).percent).toBe(
      'Enter a percent from 0.01 to 100, with up to two decimals.',
    );
    expect(allowanceErrors({ ...form, percent: '10.125' }).percent).toBeTruthy();
    expect(allowanceErrors({ ...form, percent: '12.5' })).toEqual({});
    expect(
      allowanceErrors({ ...form, amountType: 'fixed', fixedNaira: '' })
        .fixedNaira,
    ).toBe('Enter the fixed amount.');
    expect(allowanceErrors({ ...form, minWorkingDays: '61' }).minWorkingDays).toBe(
      'Enter a whole number of working days from 1 to 60.',
    );
    expect(
      allowanceErrors({ ...form, trigger: 'month', month: '' }).month,
    ).toBe('Choose the month it is paid in.');

    expect(
      inputFromForm({
        ...form,
        amountType: 'fixed',
        fixedNaira: '120,000.50',
        trigger: 'month',
        month: '12',
      }),
    ).toEqual({
      enabled: true,
      amountType: 'fixed',
      fixedAmountKobo: 12_000_050,
      trigger: 'month',
      month: 12,
      probation: 'not_paid',
    });
    expect(inputFromForm(form)).toEqual({
      enabled: true,
      amountType: 'percent',
      percent: 10,
      trigger: 'leave',
      minWorkingDays: 5,
      probation: 'not_paid',
    });
  });
});

describe('Leave allowance setting (M04-12)', () => {
  const panel = (canChange = true) =>
    renderWithStore(
      <NiceModal.Provider>
        <LeaveAllowancePanel canChange={canChange} />
      </NiceModal.Provider>,
      { user, administrator: withGroups([['Payroll', 'write']]) } as never,
    );

  it('shows the tax and pension words beside the setting, even while off', async () => {
    panel();
    expect(
      screen.getByText('Loading the leave allowance'),
    ).toBeInTheDocument();
    expect(await screen.findByText(WORDS.statutory)).toBeInTheDocument();
    expect(screen.getByText(WORDS.pensionContracts)).toBeInTheDocument();
    expect(screen.getByText(WORDS.tax)).toBeInTheDocument();
    expect(screen.getByRole('switch', { name: 'Pay leave allowance' })).not.toBeChecked();
    expect(document.querySelector('select')).toBeNull();
  });

  it('turns it on with a fixed amount in December, in kobo', async () => {
    panel();
    fireEvent.click(
      await screen.findByRole('switch', { name: 'Pay leave allowance' }),
    );
    await pick('How much', 'A fixed amount');
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Enter the fixed amount.')).toBeInTheDocument();
    expect(api.saveAllowanceSettings).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/Fixed amount in naira/), {
      target: { value: '120000' },
    });
    await pick('When it is paid', 'In one month, for everyone');
    await pick('Month', 'December');
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(api.saveAllowanceSettings).toHaveBeenCalledWith({
        enabled: true,
        amountType: 'fixed',
        fixedAmountKobo: 12_000_000,
        trigger: 'month',
        month: 12,
        probation: 'not_paid',
      }),
    );
    await settle();
  });

  it('draws the percent and working days boxes like the other form boxes (chore-leave-polish)', async () => {
    api.getAllowanceSettings.mockResolvedValue(settings({ enabled: true }));
    panel();
    const percent = await screen.findByLabelText(/Percent of yearly basic pay/);
    expect(percent).toHaveClass('leave__box');
    expect(screen.getByLabelText(/Working days of leave, at least/)).toHaveClass(
      'leave__box',
    );
  });

  it('warns about people with no basic pay when it is a percent', async () => {
    api.getAllowanceSettings.mockResolvedValue(
      settings({ enabled: true, peopleWithoutBasic: 3 }),
    );
    panel();
    expect(await screen.findByText(WORDS.noBasic)).toBeInTheDocument();
    await pick('How much', 'A fixed amount');
    expect(screen.queryByText(WORDS.noBasic)).toBeNull();
  });

  it('says the server refusals in plain words', async () => {
    api.getAllowanceSettings.mockResolvedValue(settings({ enabled: true }));
    api.saveAllowanceSettings.mockRejectedValueOnce(
      refused(
        409,
        '3 people have no basic pay set, so choose a fixed amount, or set their basic pay first.',
      ),
    );
    panel();
    fireEvent.click(await screen.findByRole('button', { name: 'Save' }));
    expect(
      await screen.findByText(
        '3 people have no basic pay set, so choose a fixed amount, or set their basic pay first.',
      ),
    ).toBeInTheDocument();

    api.saveAllowanceSettings.mockRejectedValueOnce(
      refused(422, 'the percent can be at most 100'),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(
      await screen.findByText(
        'Enter a percent from 0.01 to 100, with up to two decimals.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText('the percent can be at most 100')).toBeNull();
  });

  it('only shows it to someone who cannot change payroll', async () => {
    api.getAllowanceSettings.mockResolvedValue(
      settings({ enabled: true, amountType: 'percent', percent: 10 }),
    );
    panel(false);
    expect(
      await screen.findByText(
        'Leave allowance of 10% of yearly basic pay is paid once a year, with the first annual leave of at least 5 working days.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText(WORDS.pensionContracts)).toBeInTheDocument();
    expect(
      screen.getByText('Only an admin who can change payroll can change this.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
    expect(screen.queryByRole('switch')).toBeNull();
  });

  it('says plainly when it did not load, and tries again', async () => {
    api.getAllowanceSettings.mockRejectedValueOnce(refused(500, 'Mongo down'));
    panel();
    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(screen.queryByText(/Mongo/)).toBeNull();
    expect(await screen.findByText(WORDS.statutory)).toBeInTheDocument();
  });
});

describe('Who has not had it this year (M04-12, number 9)', () => {
  const due = (rest: Partial<LeaveAllowanceDue & { total: number }> = {}) => ({
    year: 2026,
    canDecide: true,
    opensOn: '2026-11-01',
    people: [
      {
        employee: { id: 'emp-1', firstname: 'Ada', lastname: 'Obi' },
        state: 'none',
        months: 12,
        amountKobo: 12_000_000,
        problem: null,
        problemText: null,
      },
      {
        employee: { id: 'emp-2', firstname: 'Kunle', lastname: 'Ojo' },
        state: 'none',
        months: 4,
        amountKobo: null,
        problem: 'no_basic',
        problemText:
          'No basic pay is set for this person, so a percent of basic cannot be worked out.',
      },
    ],
    total: 2,
    ...rest,
  });
  const row = async (name: string) =>
    (await screen.findByText(name)).closest('li') as HTMLElement;

  it('fits the modal and a phone: one card a person, amounts kept whole (joint check)', async () => {
    api.getAllowanceDue.mockResolvedValue(due());
    renderWithStore(<LeaveAllowanceDuePanel canChange />);
    const list = await screen.findByRole('list', {
      name: 'People who have not had leave allowance',
    });
    expect(screen.queryByRole('table')).toBeNull();
    const people = within(list).getAllByRole('listitem');
    expect(people).toHaveLength(2);
    const ada = people[0];
    // name and amount on the first line, never split between ₦ and the number
    const top = ada.querySelector('.allowance-due__top') as HTMLElement;
    expect(within(top).getByText('Ada Obi')).toBeInTheDocument();
    const amount = within(top).getByText(/120,000\.00/);
    expect(amount.textContent).toBe('₦\u00a0120,000.00');
    expect(amount).toHaveClass('allowance-due__amount');
    // status and the buttons below it
    expect(ada).toHaveTextContent('Full year');
    expect(within(ada).getByRole('button', { name: 'Pay' })).toBeInTheDocument();
    expect(within(ada).getByRole('button', { name: 'Skip' })).toBeInTheDocument();
  });

  it('pays one after HR says yes, with the amount', async () => {
    api.getAllowanceDue.mockResolvedValue(due());
    api.decideAllowance.mockResolvedValue({});
    renderWithStore(<LeaveAllowanceDuePanel canChange />);
    const ada = await row('Ada Obi');
    expect(ada).toHaveTextContent('Full year');
    expect(ada).toHaveTextContent('₦ 120,000.00');
    expect(api.getAllowanceDue).toHaveBeenCalledWith({ page: 1, limit: 10 });

    fireEvent.click(within(ada).getByRole('button', { name: 'Pay' }));
    expect(ada).toHaveTextContent(
      'Pay ₦ 120,000.00 with the next open payroll?',
    );
    expect(api.decideAllowance).not.toHaveBeenCalled();
    fireEvent.click(within(ada).getByRole('button', { name: 'Yes, pay it' }));
    await waitFor(() =>
      expect(api.decideAllowance).toHaveBeenCalledWith('emp-1', 'pay', 2026),
    );
    await settle();
  });

  it('skips one, and cannot pay someone with no amount', async () => {
    api.getAllowanceDue.mockResolvedValue(due());
    api.decideAllowance.mockResolvedValue({});
    renderWithStore(<LeaveAllowanceDuePanel canChange />);
    const kunle = await row('Kunle Ojo');
    expect(kunle).toHaveTextContent('4 of 12 months');
    expect(kunle).toHaveTextContent('No basic pay is set for this person');
    expect(within(kunle).getByRole('button', { name: 'Pay' })).toBeDisabled();
    fireEvent.click(within(kunle).getByRole('button', { name: 'Skip' }));
    await waitFor(() =>
      expect(api.decideAllowance).toHaveBeenCalledWith('emp-2', 'skip', 2026),
    );
    await settle();
  });

  it('shows a refusal on the row in words', async () => {
    api.getAllowanceDue.mockResolvedValue(due());
    api.decideAllowance.mockRejectedValue(
      refused(409, 'This person has had leave allowance this year.'),
    );
    renderWithStore(<LeaveAllowanceDuePanel canChange />);
    const kunle = await row('Kunle Ojo');
    fireEvent.click(within(kunle).getByRole('button', { name: 'Skip' }));
    expect(
      await within(kunle).findByText(
        'This person has had leave allowance this year.',
      ),
    ).toBeInTheDocument();
  });

  it('says when it opens, and offers nothing to do before then', async () => {
    api.getAllowanceDue.mockResolvedValue(due({ canDecide: false }));
    renderWithStore(<LeaveAllowanceDuePanel canChange />);
    expect(
      await screen.findByText(/You can pay or skip leave allowance for 2026 from/),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Pay' })).toBeNull();
  });

  it('offers nothing to do to someone who cannot change payroll', async () => {
    api.getAllowanceDue.mockResolvedValue(due());
    renderWithStore(<LeaveAllowanceDuePanel canChange={false} />);
    await row('Ada Obi');
    expect(screen.queryByRole('button', { name: 'Pay' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Skip' })).toBeNull();
  });

  it('says when nobody is waiting, and when it did not load', async () => {
    api.getAllowanceDue.mockResolvedValueOnce(due({ people: [], total: 0 }));
    const { unmount } = renderWithStore(<LeaveAllowanceDuePanel canChange />);
    expect(await screen.findByText('Nobody is waiting')).toBeInTheDocument();
    unmount();

    api.getAllowanceDue.mockRejectedValueOnce(refused(500, 'boom'));
    api.getAllowanceDue.mockResolvedValueOnce(due());
    renderWithStore(<LeaveAllowanceDuePanel canChange />);
    expect(
      await screen.findByText('This list did not load'),
    ).toBeInTheDocument();
    expect(screen.queryByText('boom')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Ada Obi')).toBeInTheDocument();
  });
});

describe('Where leave allowance shows (M04-12)', () => {
  const showPolicies = (groups: [string, 'read' | 'write'][]) =>
    renderWithStore(<PoliciesPage />, {
      user,
      administrator: withGroups([['Employee', 'write'], ...groups]),
    } as never);

  beforeEach(() => api.getPolicies.mockResolvedValue([]));

  it('puts the button on Policies for people who can see payroll', async () => {
    showPolicies([['Payroll', 'read']]);
    expect(
      await screen.findByRole('button', { name: 'Leave allowance' }),
    ).toBeInTheDocument();
  });

  it('hides it quietly when the switch is off', async () => {
    api.getAllowanceSettings.mockRejectedValue(refused(404, 'Cannot GET'));
    showPolicies([['Payroll', 'read']]);
    await waitFor(() => expect(api.getAllowanceSettings).toHaveBeenCalled());
    await settle();
    expect(screen.queryByRole('button', { name: 'Leave allowance' })).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('never asks, nor shows it, without payroll access', async () => {
    showPolicies([]);
    await settle();
    expect(api.getAllowanceSettings).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Leave allowance' })).toBeNull();
  });

  const request = {
    id: 'leave-1',
    status: 'pending',
    employee: { id: 'emp-1', firstname: 'Ada', lastname: 'Obi' },
    from: '2027-01-11',
    to: '2027-01-15',
    leaveAllowance: {
      state: 'expected',
      amountKobo: 12_000_000,
      month: 'January',
      year: 2027,
      words:
        'Leave allowance of ₦ 120,000 before tax comes with their January pay',
    },
  } as unknown as LeaveRequest;

  it('shows the allowance on the review panel to someone who can see pay', async () => {
    api.getRequest.mockResolvedValue(request);
    render(<LeaveReview requestId="leave-1" canWrite canSeePay />);
    const box = await screen.findByRole('region', { name: 'Leave allowance' });
    expect(box).toHaveTextContent('₦ 120,000 before tax');
    expect(box).toHaveTextContent('Comes with this leave once it is approved');
  });

  it('says "their", not "your", to HR when the server sends hrWords (joint check)', () => {
    const allowance = {
      state: 'expected' as const,
      amountKobo: 12_000_000,
      month: '2027-01',
      year: 2027,
      words: 'Leave allowance of ₦ 120,000 before tax comes with your January pay',
      hrWords:
        'Leave allowance of ₦ 120,000 before tax comes with their January pay',
    };
    const { unmount } = render(<LeaveAllowanceBox allowance={allowance} canSeePay />);
    const box = screen.getByRole('region', { name: 'Leave allowance' });
    expect(box).toHaveTextContent('comes with their January pay');
    expect(box).not.toHaveTextContent('your');
    unmount();

    // an older server sends words alone
    render(
      <LeaveAllowanceBox
        allowance={{ ...allowance, hrWords: undefined }}
        canSeePay
      />,
    );
    expect(
      screen.getByRole('region', { name: 'Leave allowance' }),
    ).toHaveTextContent('comes with your January pay');
  });

  it('never shows an amount without pay access, even if one is sent', async () => {
    api.getRequest.mockResolvedValue(request);
    const { container } = render(<LeaveReview requestId="leave-1" canWrite />);
    await screen.findByText('Ada Obi');
    expect(screen.queryByRole('region', { name: 'Leave allowance' })).toBeNull();
    expect(container.textContent).not.toContain('120,000');
  });

  const approval = {
    id: 'approval-1',
    type: 'leave',
    subjectId: 'leave-1',
    status: 'pending',
    waitingOn: 'hr',
    employee: { id: 'emp-1', firstname: 'Ada', lastname: 'Obi' },
    steps: [],
    createdAt: '2027-01-02T09:00:00.000Z',
    updatedAt: '2027-01-02T09:00:00.000Z',
  } as unknown as ApprovalRequest;
  const drawer = (canSeePay: boolean) =>
    render(
      <ApprovalDetails
        request={approval}
        canDecide={false}
        onDecided={jest.fn()}
        canSeePay={canSeePay}
      />,
    );

  it('shows it in the Approvals drawer only with payroll read', async () => {
    api.getRequest.mockResolvedValue(request);
    const { unmount } = drawer(true);
    expect(
      await screen.findByRole('region', { name: 'Leave allowance' }),
    ).toHaveTextContent('₦ 120,000 before tax');
    unmount();

    const { container } = drawer(false);
    await screen.findByRole('region', { name: 'Leave' });
    expect(screen.queryByRole('region', { name: 'Leave allowance' })).toBeNull();
    expect(container.textContent).not.toContain('120,000');
  });

  const activity = async (groups: [string, 'read' | 'write'][]) => {
    api.getActivity.mockResolvedValue({
      lines: [
        {
          at: '2027-01-06T09:00:00.000Z',
          when: '6 January 2027, 10:00',
          sentence: 'Ada Obi asked for annual leave, 11 to 15 January 2027',
          action: 'asked',
          actor: { name: 'Ada Obi', kind: 'employee' },
          employee: { name: 'Ada Obi' },
          leaveType: 'Annual leave',
          dates: { from: '2027-01-11', to: '2027-01-15' },
          requestId: 'leave-1',
        },
      ],
      total: 1,
    });
    api.getActivityFilters.mockResolvedValue({ actions: [], actors: [] });
    api.getRequest.mockResolvedValue(request);
    const shown = renderWithStore(<ActivityPage />, {
      user,
      administrator: withGroups([['Employee', 'write'], ...groups]),
    } as never);
    fireEvent.click(
      await screen.findByRole('button', { name: 'Open the request' }),
    );
    await screen.findAllByText('Ada Obi');
    await settle();

    return shown;
  };

  it('shows it in the Activity drawer only with payroll read', async () => {
    await activity([['Payroll', 'read']]);
    expect(
      await screen.findByRole('region', { name: 'Leave allowance' }),
    ).toBeInTheDocument();
  });

  it('keeps it out of the Activity drawer without payroll read', async () => {
    const { baseElement } = await activity([]);
    expect(screen.queryByRole('region', { name: 'Leave allowance' })).toBeNull();
    expect(baseElement.textContent).not.toContain('120,000');
  });

  it('says on final pay whether it was paid this year', () => {
    render(
      <FinalPayFigures
        pay={
          {
            status: 'draft',
            lines: [],
            totals: null,
            blocked: null,
            notes: [],
            leaveAllowance: {
              year: 2026,
              state: 'paid',
              paid: true,
              inPay: false,
              amountKobo: 12_000_000,
              month: 'March',
              text: 'Leave allowance for 2026 was paid with March pay.',
            },
          } as unknown as FinalPay
        }
      />,
    );
    expect(
      screen.getByText('Leave allowance for 2026 was paid with March pay.'),
    ).toBeInTheDocument();
  });
});
