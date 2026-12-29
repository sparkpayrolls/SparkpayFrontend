import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { ReactElement } from 'react';
import { useRouter } from 'next/router';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import {
  Administrator,
  EmployeeLeaveBalances,
  LeaveBalance,
  LeavePolicy,
  LeaveRequest,
  LeaveUploadCheck,
  User,
} from 'src/api/types';
import { config } from 'src/helpers/config';
import { EmploymentProfileForm } from '@/components/EmploymentProfile/employment-profile-modal.component';
import { LeaveMonth } from '@/components/Leave/leave-month.component';
import {
  nairaWhole,
  rangeWords,
  longDay,
} from '@/components/Leave/leave-request.helpers';
import { LeaveReview } from '@/components/Leave/leave-review.component';
import {
  LeaveRulesPanel,
  rulesFileProblem,
} from '@/components/Leave/leave-rules-modal.component';
import {
  LeaveUpload,
  sheetProblem,
} from '@/components/Leave/leave-upload-modal.component';
import { MissingGenderList } from '@/components/Leave/missing-gender-modal.component';
import {
  RecordLeaveForm,
  documentsProblem,
} from '@/components/Leave/record-leave-form.component';
import {
  StandInForm,
  StandInList,
} from '@/components/Leave/stand-in.component';
import LeavePage from '../../pages/leave';
import BalancesPage from '../../pages/leave/balances';
import PoliciesPage from '../../pages/leave/policies';
import { renderWithStore } from '../../test/render-with-store';

jest.mock('src/api', () => ({
  $api: {
    employee: { getEmployees: jest.fn() },
    approvals: { approve: jest.fn(), reject: jest.fn() },
    employmentProfile: {
      getProfile: jest.fn(),
      updateProfile: jest.fn(),
      createProfile: jest.fn(),
    },
    leave: {
      getPolicies: jest.fn(),
      getSuggested: jest.fn(),
      createPolicy: jest.fn(),
      updatePolicy: jest.fn(),
      describePolicy: jest.fn(),
      getMissingGender: jest.fn(),
      getLeaveRules: jest.fn(),
      putLeaveRules: jest.fn(),
      removeLeaveRules: jest.fn(),
      getLeaveRulesLink: jest.fn(),
      getRequests: jest.fn(),
      getRequest: jest.fn(),
      getRequestSummary: jest.fn(),
      getDepartments: jest.fn(),
      getManagersAway: jest.fn(),
      getDocumentLink: jest.fn(),
      remindDocument: jest.fn(),
      previewRequest: jest.fn(),
      suggestEnd: jest.fn(),
      recordLeave: jest.fn(),
      getColleagues: jest.fn(),
      getEmployeeBalances: jest.fn(),
      getUploadTemplate: jest.fn(),
      upload: jest.fn(),
      getBalances: jest.fn(),
      getBalanceSummary: jest.fn(),
      exportBalances: jest.fn(),
      getStandIns: jest.fn(),
      addStandIn: jest.fn(),
      removeStandIn: jest.fn(),
    },
  },
}));
jest.mock('next/router', () => ({ useRouter: jest.fn() }));
jest.mock('src/helpers/errors/notify-error', () => ({
  ...jest.requireActual('src/helpers/errors/notify-error'),
  notifyError: jest.fn(),
}));
jest.mock('@/components/EmploymentProfile/employee-select.component', () => ({
  EmployeeSelect: ({
    label,
    onChange,
    error,
  }: {
    label: string;
    // eslint-disable-next-line no-unused-vars
    onChange(id: string): void;
    error?: string;
  }) => (
    <button
      type="button"
      onClick={() => onChange(label === 'Who stands in' ? 'bola' : 'employee-1')}
    >
      {`${label} ${error || ''}`}
    </button>
  ),
}));

const api = $api.leave as unknown as Record<string, jest.Mock>;
const approvals = $api.approvals as unknown as Record<string, jest.Mock>;
const profiles = $api.employmentProfile as unknown as Record<string, jest.Mock>;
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
    user,
    role: { name: 'HR', permissions: [{ group: 'Employee', level }] },
  }) as unknown as Administrator;
const show = (page: ReactElement, level: 'read' | 'write' = 'write') =>
  renderWithStore(page, { user, administrator: withLevel(level) });

const ada = { id: 'ada', firstname: 'Ada', lastname: 'Obi' };
const kunle = { id: 'kunle', firstname: 'Kunle', lastname: 'Ojo' };
const bola = { id: 'bola', firstname: 'Bola', lastname: 'Adeyemi' };

const document = {
  need: 'optional' as const,
  required: false,
  status: 'added' as const,
  later: false,
  dueOn: null,
  files: [
    {
      id: 'file-1',
      filename: 'Wedding invitation.pdf',
      mime: 'application/pdf',
      size: 184320,
      createdAt: '2026-12-28T09:00:00.000Z',
      canOpen: true,
    },
  ],
  count: 1,
  canAdd: false,
  canRemind: false,
  remindedOn: null,
  words: {
    label: 'Supporting document (optional)',
    who: 'Your line manager and HR can open it.',
    statusText: 'Document added',
    dueText: null,
    approveHint: null,
  },
};

/** The fixtures in the contract: an annual request with a file and a cover. */
const annual: LeaveRequest = {
  id: 'leave-1',
  policyId: 'policy-annual',
  policyName: 'Annual leave',
  type: 'annual',
  paid: true,
  from: '2027-01-11',
  to: '2027-01-15',
  startsMidday: false,
  endsMidday: false,
  days: 5,
  note: 'Family wedding in Abeokuta.',
  status: 'pending',
  onBehalf: false,
  comment: null,
  decidedAt: null,
  createdAt: '2026-12-28T09:00:00.000Z',
  employee: { ...ada, department: 'Operations' },
  phase: 'waiting',
  approvalId: 'approval-1',
  backOn: '2027-01-18',
  backMidday: false,
  lengthText: '5 working days',
  backText: 'Back on January 18, 2027.',
  cover: bola,
  document,
  waitingFor: { kind: 'hr', person: null, you: true, text: 'Waiting for you' },
  approvedSteps: 1,
  totalSteps: 2,
  canDecide: true,
  reminder: { lastOn: null, sentToday: false },
  managerAway: null,
  progress: [
    {
      kind: 'sent',
      status: 'done',
      label: 'Ada sent the request',
      role: null,
      hint: null,
      at: '2026-12-28T09:00:00.000Z',
      person: ada,
      forPerson: null,
      comment: null,
    },
    {
      kind: 'manager',
      status: 'approved',
      label: 'Approved by Bola Adeyemi for Kunle Ojo',
      role: 'Line manager',
      hint: null,
      at: '2026-12-29T09:00:00.000Z',
      person: bola,
      forPerson: kunle,
      comment: null,
    },
    {
      kind: 'hr',
      status: 'waiting',
      label: 'Waiting for you',
      role: 'HR, the last step',
      hint: null,
      at: null,
      person: null,
      forPerson: null,
      comment: null,
    },
  ],
  leftAfter: { days: 18, of: 23, year: 2027, text: '18 of 23 days left after this' },
  allowance: {
    yearly: 20,
    carriedOver: 3,
    adjusted: 0,
    year: 2027,
    text: '20 days for 2027, plus 3 carried over',
  },
  coverView: {
    person: bola,
    atWork: true,
    text: 'Bola Adeyemi will cover. Bola is at work on all 5 days.',
  },
  othersAway: [
    {
      person: { id: 'tunde', firstname: 'Tunde', lastname: 'Salami' },
      department: 'Sales',
      from: '2027-01-13',
      to: '2027-01-15',
      text: 'Tunde Salami, Sales, 13 to 15 January',
    },
  ],
  othersAwayText: '1 other person is away that week',
};

/** A sick request whose document comes later. */
const sick: LeaveRequest = {
  ...annual,
  id: 'leave-2',
  policyName: 'Sick leave',
  type: 'sick',
  employee: { id: 'chidi', firstname: 'Chidi', lastname: 'Nwosu', department: 'Sales' },
  cover: null,
  coverView: null,
  canDecide: false,
  waitingFor: {
    kind: 'manager',
    person: kunle,
    you: false,
    text: 'Waiting for Kunle Ojo',
  },
  reminder: { lastOn: '2026-12-29', sentToday: true },
  document: {
    ...document,
    need: 'required',
    required: true,
    status: 'not_added',
    later: true,
    dueOn: '2027-01-20',
    files: [],
    count: 0,
    canRemind: true,
    words: {
      label: 'Supporting document',
      who: 'Only HR can open it.',
      statusText: 'Not added yet',
      dueText: 'Chidi has until January 20, 2027.',
      approveHint:
        'You can approve now. We will tell you when the document comes, or if the date passes.',
    },
  },
};

const policy = (rest: Partial<LeavePolicy> = {}): LeavePolicy => ({
  name: 'Maternity leave',
  type: 'maternity',
  paid: true,
  daysPerYear: 84,
  earning: 'upfront',
  newJoiners: 'full',
  carryOver: { maxDays: 0, expiresAfterMonths: null },
  countDays: 'calendar',
  minNoticeDays: 0,
  maxConsecutiveDays: null,
  halfDays: false,
  needsApproval: true,
  minServiceMonths: 0,
  appliesTo: {
    scope: 'all',
    departments: [],
    locations: [],
    employmentTypes: [],
    employeeIds: [],
  },
  whoGender: 'women',
  askCover: 'no',
  document: { need: 'required', afterDays: 0, allowLater: false, laterWorkDays: 2 },
  remindAfterHours: 24,
  allowBelowZero: false,
  belowZeroLimit: null,
  id: 'policy-maternity',
  status: 'active',
  inUse: true,
  archivedAt: null,
  createdAt: '2026-12-20T09:00:00.000Z',
  updatedAt: '2026-12-20T09:00:00.000Z',
  listWords: {
    days: '84 days, paid',
    who: 'Women only',
    carryOver: 'No',
    asksFor: 'Document',
  },
  peopleWithoutGender: 3,
  ...rest,
});

const balance = (rest: Partial<LeaveBalance> = {}): LeaveBalance => ({
  policyId: 'policy-annual',
  name: 'Annual leave',
  type: 'annual',
  paid: true,
  year: 2027,
  yearly: 20,
  earned: 20,
  carriedOver: 0,
  carryExpiresOn: null,
  lapsed: 0,
  adjusted: 0,
  approved: 17,
  pending: 0,
  available: 3,
  total: 20,
  used: 17,
  movesToNextYear: { days: 3, useBy: '2027-03-31' },
  allowBelowZero: false,
  belowZeroLimit: null,
  ...rest,
});
const person = (rest: Partial<EmployeeLeaveBalances> = {}): EmployeeLeaveBalances => ({
  employee: { ...ada, department: 'Operations' },
  balances: [
    balance(),
    balance({
      policyId: 'policy-sick',
      name: 'Sick leave',
      type: 'sick',
      yearly: 12,
      total: 12,
      used: 2,
      approved: 2,
      available: 10,
    }),
  ],
  booked: 0,
  carryText: '3 annual days move to 2027. Use them by March 31, 2027.',
  ...rest,
});

const uploadCheck = (rest: Partial<LeaveUploadCheck> = {}): LeaveUploadCheck => ({
  kind: 'leave',
  applied: false,
  total: 3,
  ready: 2,
  skipped: [],
  errors: [
    { row: 3, column: 'Employee email', message: 'no active employee with this email' },
  ],
  rows: [],
  ...rest,
});

const chooseFile = (label: RegExp, file: File) =>
  fireEvent.change(screen.getByLabelText(label), { target: { files: [file] } });

beforeEach(() => {
  jest.resetAllMocks();
  config.setEnv({ NEXT_PUBLIC_FEATURE_LEAVE: 'true' });
  (useRouter as jest.Mock).mockReturnValue({
    pathname: '/leave',
    asPath: '/leave',
    query: {},
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
    events: { on: jest.fn(), off: jest.fn() },
  });
  api.getDepartments.mockResolvedValue(['Finance', 'Operations', 'Sales']);
  api.getManagersAway.mockResolvedValue([]);
  api.getRequestSummary.mockResolvedValue({
    waiting: 3,
    awayToday: 2,
    startingSoon: 4,
  });
  api.getRequests.mockResolvedValue({ data: [annual, sick], meta: undefined });
  api.getRequest.mockResolvedValue(annual);
  api.describePolicy.mockResolvedValue({
    description: { about: null, rules: ['This leave is for women.'] },
    listWords: policy().listWords,
  });
});

describe('words for the rebuilt screens', () => {
  it('writes dates and money as the design does', () => {
    expect(rangeWords('2027-01-11', '2027-01-15')).toBe('11 to 15 January 2027');
    expect(rangeWords('2026-12-30', '2027-01-02')).toBe(
      '30 December 2026 to 2 January 2027',
    );
    expect(rangeWords('2027-01-30', '2027-02-02')).toBe(
      '30 January to 2 February 2027',
    );
    expect(rangeWords('2026-12-29', '2026-12-29')).toBe('December 29, 2026');
    expect(longDay('2027-01-18')).toBe('January 18, 2027');
    expect(nairaWhole(4090909)).toBe('₦ 40,909');
  });

  it('checks files before they are sent', () => {
    const pdf = new File(['%PDF'], 'rules.pdf', { type: 'application/pdf' });
    expect(rulesFileProblem(pdf)).toBeUndefined();
    expect(
      rulesFileProblem(new File(['x'], 'rules.docx', { type: 'application/msword' })),
    ).toBe('Choose a PDF file.');
    expect(sheetProblem(new File(['a'], 'leave.csv'))).toBeUndefined();
    expect(sheetProblem(new File(['a'], 'leave.pdf'))).toBe(
      'Choose an Excel (.xlsx) or CSV file.',
    );
    expect(documentsProblem([pdf])).toBeUndefined();
    expect(
      documentsProblem([new File(['a'], 'a.gif', { type: 'image/gif' })]),
    ).toBe('Choose PDF, PNG or JPG files.');
    expect(documentsProblem(Array(6).fill(pdf))).toBe('Add at most 5 files.');
  });

  it('says no em dash anywhere it writes', () => {
    expect(rangeWords('2027-01-11', '2027-02-15')).not.toMatch(/\u2014/);
  });
});

describe('Policies (M04-07)', () => {
  it('shows the server words and who has no gender set', async () => {
    api.getPolicies.mockResolvedValue([policy()]);
    show(<PoliciesPage />);
    const row = (await screen.findByRole('cell', { name: /^Maternity leave/ }))
      .closest('tr') as HTMLElement;
    expect(within(row).getByText('84 days, paid')).toBeInTheDocument();
    expect(within(row).getByText('Women only')).toBeInTheDocument();
    expect(within(row).getByText('Document')).toBeInTheDocument();
    expect(
      within(row).getByRole('button', { name: '3 people have no gender set' }),
    ).toBeInTheDocument();
  });

  it('offers delete only where it is allowed today', async () => {
    api.getPolicies.mockResolvedValue([policy()]);
    show(<PoliciesPage />);
    fireEvent.click(
      await screen.findByRole('button', { name: 'More for Maternity leave' }),
    );
    expect(screen.getByRole('menuitem', { name: 'Edit' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Archive' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Delete' })).toBeNull();
  });

  it('sets a missing gender for HR, never guessing it', async () => {
    api.getMissingGender.mockResolvedValue([
      { ...ada, profileId: 'profile-ada' },
      { ...bola, profileId: null },
    ]);
    profiles.updateProfile.mockResolvedValue({});
    profiles.createProfile.mockResolvedValue({});
    render(
      <MissingGenderList
        policyId="policy-maternity"
        policyName="Maternity leave"
        canChange
      />,
    );
    const save = async (name: string, gender: string) => {
      fireEvent.change(await screen.findByLabelText(`Gender for ${name}`), {
        target: { value: gender },
      });
      const line = screen.getByText(name).closest('li') as HTMLElement;
      fireEvent.click(within(line).getByRole('button', { name: 'Save' }));
    };
    await save('Ada Obi', 'female');
    await waitFor(() =>
      expect(profiles.updateProfile).toHaveBeenCalledWith('profile-ada', {
        gender: 'female',
      }),
    );
    await save('Bola Adeyemi', 'male');
    await waitFor(() =>
      expect(profiles.createProfile).toHaveBeenCalledWith('bola', {
        gender: 'male',
      }),
    );
    expect(api.getMissingGender).toHaveBeenCalledWith('policy-maternity');
  });

  it('lets a reader see who is missing, not change it', async () => {
    api.getMissingGender.mockResolvedValue([{ ...ada, profileId: 'p' }]);
    render(
      <MissingGenderList policyId="p1" policyName="Maternity" canChange={false} />,
    );
    expect(await screen.findByText('Ada Obi')).toBeInTheDocument();
    expect(screen.queryByLabelText('Gender for Ada Obi')).toBeNull();
  });

  it('shows what staff will read and sends the new rules', async () => {
    api.getPolicies.mockResolvedValue([]);
    api.createPolicy.mockResolvedValue(policy());
    (useRouter as jest.Mock).mockReturnValue({
      pathname: '/leave/policies',
      query: { policy: 'new' },
      push: jest.fn(),
      replace: jest.fn(),
      back: jest.fn(),
      events: { on: jest.fn(), off: jest.fn() },
    });
    show(<PoliciesPage />);
    fireEvent.change(await screen.findByLabelText(/^Name/), {
      target: { value: 'Maternity leave' },
    });
    fireEvent.change(screen.getByLabelText(/^Days a year/), {
      target: { value: '84' },
    });
    fireEvent.change(screen.getByLabelText('Who can take it'), {
      target: { value: 'women' },
    });
    expect(
      await screen.findByText('This leave is for women.', {}, { timeout: 2000 }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('switch', { name: 'Ask for a document' }));
    fireEvent.click(screen.getByRole('switch', { name: 'Ask who will cover' }));
    fireEvent.click(
      screen.getByRole('switch', { name: 'Allow more days than they have left' }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Save policy' }));
    // a limit is needed below zero
    expect(
      await screen.findByText('Set how many days below zero are allowed.'),
    ).toBeInTheDocument();
    expect(api.createPolicy).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/^Days below zero allowed/), {
      target: { value: '5' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save policy' }));
    await waitFor(() => expect(api.createPolicy).toHaveBeenCalled());
    expect(api.createPolicy.mock.calls[0][0]).toMatchObject({
      whoGender: 'women',
      askCover: 'optional',
      document: { need: 'required', afterDays: 0, allowLater: false },
      remindAfterHours: 24,
      allowBelowZero: true,
      belowZeroLimit: 5,
      appliesTo: { scope: 'all' },
    });
  });
});

describe('Company leave rules (M04-07)', () => {
  const file = {
    id: 'rules-2',
    filename: 'Leave rules 2027.pdf',
    size: 204800,
    uploadedAt: '2026-12-28T09:00:00.000Z',
    uploadedBy: kunle,
    replacedAt: null,
  };

  it('shows the PDF and keeps the old one in the history', async () => {
    api.getLeaveRules.mockResolvedValue({
      current: file,
      history: [{ ...file, id: 'rules-1', filename: 'Leave rules 2026.pdf' }],
    });
    render(<LeaveRulesPanel canChange />);
    expect(await screen.findByText('Leave rules 2027.pdf')).toBeInTheDocument();
    expect(screen.getByText('Leave rules 2026.pdf')).toBeInTheDocument();
    expect(
      screen.getAllByText('200 KB, added December 28, 2026 by Kunle Ojo'),
    ).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Replace' })).toBeInTheDocument();
  });

  it('refuses a file that is not a PDF before sending it', async () => {
    api.getLeaveRules.mockResolvedValue({ current: null, history: [] });
    render(<LeaveRulesPanel canChange />);
    await screen.findByText('There are no leave rules yet.');
    chooseFile(
      /^Choose a PDF/,
      new File(['x'], 'rules.docx', { type: 'application/msword' }),
    );
    expect(await screen.findByText('Choose a PDF file.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Upload' }));
    expect(api.putLeaveRules).not.toHaveBeenCalled();
  });

  it('offers nothing to change to a reader', async () => {
    api.getLeaveRules.mockResolvedValue({ current: file, history: [] });
    render(<LeaveRulesPanel canChange={false} />);
    expect(await screen.findByText('Leave rules 2027.pdf')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Replace' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Open' })).toBeInTheDocument();
  });
});

describe('Requests (M04-09)', () => {
  it('shows the cards, who each waits for, and Review or View', async () => {
    show(<LeavePage />);
    const cards = await screen.findByLabelText('Leave at a glance');
    expect(within(cards).getByText('Waiting for an answer')).toBeInTheDocument();
    expect(within(cards).getByText('3')).toBeInTheDocument();
    expect(within(cards).getByText('Going on leave in 14 days')).toBeInTheDocument();

    const adaRow = (await screen.findByText('Ada Obi')).closest('tr') as HTMLElement;
    expect(within(adaRow).getByText('Waiting for you')).toBeInTheDocument();
    expect(within(adaRow).getByText('1 of 2 approved')).toBeInTheDocument();
    expect(within(adaRow).getByText('11 to 15 January 2027')).toBeInTheDocument();
    expect(within(adaRow).getByText('1 document')).toBeInTheDocument();
    expect(within(adaRow).getByRole('button', { name: 'Review Ada Obi' })).toBeInTheDocument();

    const chidiRow = screen.getByText('Chidi Nwosu').closest('tr') as HTMLElement;
    expect(within(chidiRow).getByText('Waiting for Kunle Ojo')).toBeInTheDocument();
    expect(within(chidiRow).getByText('Reminder sent today')).toBeInTheDocument();
    expect(within(chidiRow).getByRole('button', { name: 'View Chidi Nwosu' })).toBeInTheDocument();
  });

  it('gives a reader View only', async () => {
    show(<LeavePage />, 'read');
    expect(
      await screen.findByRole('button', { name: 'View Ada Obi' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Upload leave' })).toBeNull();
  });

  it('filters by name, status, department and type', async () => {
    show(<LeavePage />);
    await screen.findByText('Ada Obi');
    fireEvent.change(screen.getByLabelText('Status'), {
      target: { value: 'away_now' },
    });
    fireEvent.change(screen.getByLabelText('Department'), {
      target: { value: 'Sales' },
    });
    fireEvent.change(screen.getByLabelText('Leave type'), {
      target: { value: 'sick' },
    });
    fireEvent.change(screen.getByLabelText('Find an employee'), {
      target: { value: 'Chi' },
    });
    await waitFor(() =>
      expect(api.getRequests).toHaveBeenLastCalledWith({
        page: 1,
        phase: 'away_now',
        department: 'Sales',
        type: 'sick',
        search: 'Chi',
      }),
    );
    expect(screen.getByRole('option', { name: 'Finished' })).toBeInTheDocument();
  });

  it('tells HR when a manager is away with no stand-in', async () => {
    api.getManagersAway.mockResolvedValue([
      { manager: kunle, until: '2027-01-20', waiting: 2 },
    ]);
    show(<LeavePage />);
    expect(
      await screen.findByText(
        'Kunle Ojo is away until January 20, 2027 with no stand-in. 2 requests are waiting for them.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Set a stand-in' })).toBeInTheDocument();
  });
});

describe('The review panel (M04-09)', () => {
  it('shows the facts as the design does', async () => {
    render(<LeaveReview requestId="leave-1" canWrite />);
    expect(await screen.findByText('5 working days')).toBeInTheDocument();
    expect(screen.getByText('January 11, 2027')).toBeInTheDocument();
    expect(screen.getByText('January 18, 2027')).toBeInTheDocument();
    expect(screen.getByText('18 of 23 days left after this')).toBeInTheDocument();
    expect(screen.getByText('20 days for 2027, plus 3 carried over')).toBeInTheDocument();
    expect(screen.getByText('Bola Adeyemi will cover')).toBeInTheDocument();
    expect(screen.getByText('Bola is at work on all 5 days.')).toBeInTheDocument();
    expect(screen.getByText('1 other person is away that week')).toBeInTheDocument();
    expect(screen.getByText('Tunde Salami, Sales, 13 to 15 January')).toBeInTheDocument();
    expect(screen.getByText('Note from Ada')).toBeInTheDocument();
    expect(screen.getByText('Approved by Bola Adeyemi for Kunle Ojo')).toBeInTheDocument();
    expect(screen.getByText('Line manager, December 29, 2026')).toBeInTheDocument();
  });

  it('needs a message to say no', async () => {
    approvals.reject.mockResolvedValue({});
    render(<LeaveReview requestId="leave-1" canWrite />);
    fireEvent.click(await screen.findByRole('button', { name: 'Do not approve' }));
    expect(
      screen.getByText('Write a message to Ada to say why.'),
    ).toBeInTheDocument();
    expect(approvals.reject).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/^Message to Ada/), {
      target: { value: 'We are short that week.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Do not approve' }));
    await waitFor(() =>
      expect(approvals.reject).toHaveBeenCalledWith(
        'approval-1',
        'We are short that week.',
      ),
    );
  });

  it('approves without a message', async () => {
    approvals.approve.mockResolvedValue({});
    const onChanged = jest.fn();
    render(<LeaveReview requestId="leave-1" canWrite onChanged={onChanged} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Approve' }));
    await waitFor(() =>
      expect(approvals.approve).toHaveBeenCalledWith('approval-1', undefined),
    );
    expect(onChanged).toHaveBeenCalled();
  });

  it('opens a document only when the server allows it', async () => {
    api.getDocumentLink.mockResolvedValue({ url: 'https://files.example/x' });
    const tab = { location: { href: '' }, opener: {} };
    const open = jest
      .spyOn(window, 'open')
      .mockReturnValue(tab as unknown as Window);
    render(<LeaveReview requestId="leave-1" canWrite />);
    expect(await screen.findByText('Wedding invitation.pdf')).toBeInTheDocument();
    expect(screen.getByText('180 KB')).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: 'Open Wedding invitation.pdf' }),
    );
    await waitFor(() =>
      expect(tab.location.href).toBe('https://files.example/x'),
    );
    expect(api.getDocumentLink).toHaveBeenCalledWith('leave-1', 'file-1');
    open.mockRestore();
  });

  it('hides Open when the file may not be opened', async () => {
    api.getRequest.mockResolvedValue({
      ...annual,
      document: {
        ...document,
        files: [{ ...document.files[0], canOpen: false }],
      },
    });
    render(<LeaveReview requestId="leave-1" canWrite />);
    expect(await screen.findByText('Wedding invitation.pdf')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Open/ })).toBeNull();
  });

  it('shows only the status when the files are not for this viewer', async () => {
    api.getRequest.mockResolvedValue({
      ...sick,
      document: { ...sick.document, status: 'added', files: null, count: 1, words: { ...sick.document?.words, statusText: 'Document added' } },
    });
    render(<LeaveReview requestId="leave-2" canWrite />);
    expect(await screen.findByText('Document added')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Open/ })).toBeNull();
  });

  it('reminds about a missing document once a day', async () => {
    api.getRequest.mockResolvedValue(sick);
    api.remindDocument.mockResolvedValue({
      ...sick,
      document: { ...sick.document, canRemind: false, remindedOn: '2026-12-29' },
    });
    render(<LeaveReview requestId="leave-2" canWrite />);
    expect(await screen.findByText('Not added yet')).toBeInTheDocument();
    expect(screen.getByText('Chidi has until January 20, 2027.')).toBeInTheDocument();
    expect(
      screen.getByText(/You can approve now. We will tell you when the document comes/),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Remind Chidi' }));
    await waitFor(() => expect(api.remindDocument).toHaveBeenCalledWith('leave-2'));
    expect(
      await screen.findByText(
        'Reminded on December 29, 2026. You can remind again tomorrow.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Remind Chidi' })).toBeNull();
  });

  it('offers no decision while it waits for the line manager', async () => {
    api.getRequest.mockResolvedValue(sick);
    render(<LeaveReview requestId="leave-2" canWrite />);
    await screen.findByText('Not added yet');
    expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
  });

  it('offers a reader nothing to decide, open or remind', async () => {
    api.getRequest.mockResolvedValue(sick);
    render(<LeaveReview requestId="leave-2" canWrite={false} />);
    await screen.findByText('Not added yet');
    expect(screen.queryByRole('button', { name: 'Remind Chidi' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
  });

  it('says when the line manager is away with no stand-in', async () => {
    const onSetStandIn = jest.fn();
    api.getRequest.mockResolvedValue({
      ...sick,
      managerAway: { manager: kunle, until: '2027-01-20' },
    });
    render(
      <LeaveReview requestId="leave-2" canWrite onSetStandIn={onSetStandIn} />,
    );
    expect(
      await screen.findByText(/Kunle Ojo is away until January 20, 2027/),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Set a stand-in' }));
    expect(onSetStandIn).toHaveBeenCalledWith(kunle);
  });

  it('says plainly when it could not load', async () => {
    api.getRequest.mockRejectedValue(refused(404, 'leave request not found'));
    render(<LeaveReview requestId="someone-else" canWrite />);
    expect(await screen.findByText('Leave not loaded')).toBeInTheDocument();
    expect(screen.queryByText(/leave request not found/)).toBeNull();
  });
});

describe('Record leave with a cover person and a document (M04-09)', () => {
  it('sends the cover and the document', async () => {
    api.getEmployeeBalances.mockResolvedValue([balance()]);
    api.suggestEnd.mockResolvedValue({ lastDay: null, days: 0, endsMidday: false, notCounted: [], available: 0, limit: 'available' });
    api.previewRequest.mockResolvedValue({
      days: 3,
      holidays: [],
      available: 3,
      problem: null,
      teammatesAway: 0,
      pay: null,
      askCover: 'optional',
      cover: null,
      document: {
        need: 'required',
        required: true,
        allowLater: true,
        dueOnIfLater: '2027-05-10',
        words: { label: 'Supporting document', who: 'Only HR can open it.', hint: null, later: null },
      },
    });
    api.getColleagues.mockResolvedValue([{ ...bola, atWork: true }]);
    api.recordLeave.mockResolvedValue(annual);
    const onDone = jest.fn();
    render(<RecordLeaveForm onDone={onDone} />);
    fireEvent.click(screen.getByRole('button', { name: /Who is it for/ }));
    await screen.findByRole('option', { name: /Annual leave/ });
    fireEvent.change(screen.getByLabelText('Leave'), { target: { value: 'policy-annual' } });
    fireEvent.change(screen.getByLabelText('First day'), { target: { value: '2027-05-03' } });
    fireEvent.change(screen.getByLabelText('Last day'), { target: { value: '2027-05-05' } });
    fireEvent.change(
      await screen.findByLabelText('Who will cover (optional)'),
      { target: { value: 'bola' } },
    );
    expect(await screen.findByRole('option', { name: 'Bola Adeyemi' })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Who will cover (optional)'), {
      target: { value: 'bola' },
    });
    fireEvent.click(await screen.findByLabelText('They do not have it yet'));
    expect(
      screen.getByText('They have until May 10, 2027 to add it. We will remind them.'),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(api.previewRequest).toHaveBeenLastCalledWith(
        expect.objectContaining({ coverEmployeeId: 'bola' }),
      ),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Record leave' }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(api.recordLeave).toHaveBeenCalledWith(
      expect.objectContaining({ coverEmployeeId: 'bola', documentLater: true }),
    );
  });
});

describe('Upload leave and balances (M04-09, M04-10)', () => {
  const sheet = new File(['email'], 'leave.csv', { type: 'text/csv' });

  it('shows the wrong rows by number and reason, and saves nothing', async () => {
    api.upload.mockResolvedValue(uploadCheck());
    render(<LeaveUpload kind="leave" onSaved={jest.fn()} />);
    chooseFile(/^Choose the filled in file/, sheet);
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Check the file' })).toBeEnabled(),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Check the file' }));
    expect(await screen.findByText('1 row needs fixing. Nothing was saved.')).toBeInTheDocument();
    const wrong = screen.getByRole('table');
    expect(within(wrong).getByText('3')).toBeInTheDocument();
    expect(within(wrong).getByText('Employee email')).toBeInTheDocument();
    expect(within(wrong).getByText('No active employee with this email.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Save/ })).toBeNull();
    expect(api.upload).toHaveBeenCalledTimes(1);
    expect(api.upload.mock.calls[0][1]).toBe('check');
  });

  it('saves only when HR confirms', async () => {
    const ready = uploadCheck({
      errors: [],
      ready: 1,
      total: 2,
      skipped: [{ row: 3, reason: 'this leave is already recorded' }],
      rows: [
        { row: 2, employee: ada, policyName: 'Annual leave', from: '2027-01-11', to: '2027-01-15', days: 5 },
      ],
    });
    api.upload
      .mockResolvedValueOnce(ready)
      .mockResolvedValueOnce({ ...ready, applied: true, created: 1 });
    const onSaved = jest.fn();
    render(<LeaveUpload kind="leave" onSaved={onSaved} />);
    chooseFile(/^Choose the filled in file/, sheet);
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Check the file' })).toBeEnabled(),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Check the file' }));
    expect(
      await screen.findByText('Row 2: Ada Obi, Annual leave, 11 to 15 January 2027, 5 days'),
    ).toBeInTheDocument();
    expect(screen.getByText('Row 3: This leave is already recorded.')).toBeInTheDocument();
    expect(onSaved).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Save 1 row' }));
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(api.upload.mock.calls[1][1]).toBe('confirm');
  });

  it('refuses a file of the wrong kind before sending it', async () => {
    render(<LeaveUpload kind="balances" onSaved={jest.fn()} />);
    chooseFile(/^Choose the filled in file/, new File(['x'], 'balances.pdf'));
    expect(
      await screen.findByText('Choose an Excel (.xlsx) or CSV file.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Check the file' })).toBeDisabled();
  });
});

describe('Balances (M04-10)', () => {
  beforeEach(() => {
    api.getBalanceSummary.mockResolvedValue({
      annualUnused: 26,
      peopleWithManyLeft: 2,
      manyDaysLeft: 8,
    });
  });

  it('hides the value of unused leave when the API leaves it out', async () => {
    api.getBalances.mockResolvedValue({ data: [person()], meta: undefined });
    show(<BalancesPage />);
    expect(await screen.findByText('3 of 20')).toBeInTheDocument();
    expect(screen.getByText('10 of 12')).toBeInTheDocument();
    expect(screen.getByText('26 days')).toBeInTheDocument();
    expect(screen.getByText('People with 8 days or more left')).toBeInTheDocument();
    expect(screen.queryByText('Value of unused leave')).toBeNull();
    expect(screen.queryByText('Value of unused annual leave')).toBeNull();
  });

  it('shows the value when the API sends it', async () => {
    api.getBalanceSummary.mockResolvedValue({
      annualUnused: 26,
      peopleWithManyLeft: 2,
      manyDaysLeft: 8,
      unusedValueKobo: 49318200,
    });
    api.getBalances.mockResolvedValue({
      data: [person({ unusedValueKobo: 4090900 })],
      meta: undefined,
    });
    show(<BalancesPage />);
    expect(await screen.findByText('₦ 40,909')).toBeInTheDocument();
    expect(screen.getByText('₦ 493,182')).toBeInTheDocument();
    expect(screen.getByText('Value of unused leave')).toBeInTheDocument();
  });

  it('opens a row to show every leave type', async () => {
    api.getBalances.mockResolvedValue({ data: [person()], meta: undefined });
    show(<BalancesPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Show Ada Obi' }));
    expect(screen.getByText('3 days left')).toBeInTheDocument();
    expect(screen.getByText('17 used of 20')).toBeInTheDocument();
    expect(screen.getByText('10 days left')).toBeInTheDocument();
    expect(
      screen.getByText('3 annual days move to 2027. Use them by March 31, 2027.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Adjust a balance' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'See every change' })).toBeInTheDocument();
  });

  it('downloads what the filters show', async () => {
    api.getBalances.mockResolvedValue({ data: [person()], meta: undefined });
    api.exportBalances.mockRejectedValue(refused(500, 'boom'));
    show(<BalancesPage />);
    await screen.findByText('3 of 20');
    fireEvent.change(screen.getByLabelText('Department'), {
      target: { value: 'Sales' },
    });
    await waitFor(() =>
      expect(api.getBalances).toHaveBeenLastCalledWith(
        expect.objectContaining({ department: 'Sales' }),
      ),
    );
    await screen.findByText('3 of 20');
    fireEvent.click(screen.getByRole('button', { name: 'Download' }));
    await waitFor(() =>
      expect(api.exportBalances).toHaveBeenCalledWith(
        expect.objectContaining({ department: 'Sales' }),
      ),
    );
  });
});

describe('Calendar (M04-10)', () => {
  const days = Array.from({ length: 31 }, (_, index) =>
    `2027-01-${String(index + 1).padStart(2, '0')}`,
  );

  it('shows bars, holidays, the count away and never cuts the last day', () => {
    render(
      <LeaveMonth
        days={days}
        today="2027-01-11"
        calendar={{
          from: '2027-01-01',
          to: '2027-01-31',
          holidays: [{ date: '2027-01-01', name: "New Year's Day" }],
          workDays: [1, 2, 3, 4, 5],
          awayCount: { '2027-01-04': 1, '2027-01-31': 2 },
          leave: [
            {
              id: 'l1',
              person: { ...bola, department: 'Operations' },
              from: '2027-01-04',
              to: '2027-01-08',
              startsMidday: false,
              endsMidday: false,
              waiting: false,
              policyName: 'Annual',
              days: 5,
            },
            {
              id: 'l2',
              person: { ...ada, department: 'Operations' },
              from: '2027-01-29',
              to: '2027-01-31',
              startsMidday: false,
              endsMidday: false,
              waiting: true,
              policyName: 'Annual',
              days: 1,
            },
          ],
        }}
      />,
    );
    const header = screen.getAllByRole('row')[0];
    expect(within(header).getByText('31')).toBeInTheDocument();
    expect(screen.getByText("Holiday: New Year's Day (1)")).toBeInTheDocument();
    const count = screen.getByRole('row', { name: /Approved, away/ });
    expect(within(count).getByText('2')).toBeInTheDocument();
    const adaRow = screen.getByRole('row', { name: /Ada Obi/ });
    const bar = adaRow.querySelector('.leave-month__bar.is-waiting');
    expect(bar?.closest('td')).toHaveAttribute('colspan', '3');
  });
});

describe('Stand-ins (M04-11)', () => {
  const standIn = {
    id: 'stand-1',
    manager: kunle,
    standIn: bola,
    from: '2027-01-04',
    to: '2027-01-08',
    setBy: 'hr' as const,
    leaveRequestId: null,
    text: 'Bola Adeyemi decides leave for your team from 4 to 8 January 2027.',
  };

  it('sets a stand-in for any manager', async () => {
    api.addStandIn.mockResolvedValue(standIn);
    const onSaved = jest.fn();
    render(<StandInForm manager={kunle} until="2999-01-08" onSaved={onSaved} />);
    fireEvent.click(screen.getByRole('button', { name: 'Set stand-in' }));
    expect(screen.getByText(/Choose who stands in/)).toBeInTheDocument();
    expect(api.addStandIn).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /^Who stands in/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Set stand-in' }));
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(standIn));
    expect(api.addStandIn).toHaveBeenCalledWith(
      expect.objectContaining({
        managerEmployeeId: 'kunle',
        standInEmployeeId: 'bola',
        to: '2999-01-08',
      }),
    );
  });

  it('says plainly when the server refuses', async () => {
    api.addStandIn.mockRejectedValue(
      refused(409, 'this manager already has a stand-in on some of these days'),
    );
    render(<StandInForm manager={kunle} onSaved={jest.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /^Who stands in/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Set stand-in' }));
    expect(
      await screen.findByText(
        'This manager already has a stand-in on some of these days.',
      ),
    ).toBeInTheDocument();
  });

  it('lists stand-ins and removes one', async () => {
    api.getStandIns.mockResolvedValue([standIn]);
    api.removeStandIn.mockResolvedValue(undefined);
    render(<StandInList canWrite />);
    expect(await screen.findByText('Bola Adeyemi for Kunle Ojo')).toBeInTheDocument();
    expect(screen.getByText('4 to 8 January 2027')).toBeInTheDocument();
    api.getStandIns.mockResolvedValue([]);
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    await waitFor(() => expect(api.removeStandIn).toHaveBeenCalledWith('stand-1'));
    expect(
      await screen.findByText('Nobody is standing in for a manager.'),
    ).toBeInTheDocument();
  });

  it('lets a reader see stand-ins, not change them', async () => {
    api.getStandIns.mockResolvedValue([standIn]);
    render(<StandInList canWrite={false} />);
    await screen.findByText('Bola Adeyemi for Kunle Ojo');
    expect(screen.queryByRole('button', { name: 'Remove' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Add a stand-in' })).toBeNull();
  });
});

describe('Gender on the employment profile (M04-07)', () => {
  const profile = {
    id: 'profile-ada',
    employee: { ...ada, email: null },
    jobTitle: null,
    department: 'Operations',
    manager: null,
    location: null,
    startDate: null,
    employmentType: null,
  };

  it('reads it from the one profile, and sends it', async () => {
    profiles.getProfile.mockResolvedValue({ ...profile, gender: 'female' });
    profiles.updateProfile.mockResolvedValue(profile);
    const onDone = jest.fn();
    render(<EmploymentProfileForm profile={profile} onDone={onDone} />);
    const gender = screen.getByLabelText(/^Gender/);
    await waitFor(() => expect(gender).toHaveValue('female'));
    expect(screen.getByText(/Only HR and the employee see this/)).toBeInTheDocument();
    fireEvent.change(gender, { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(profiles.updateProfile).toHaveBeenCalledWith(
        'profile-ada',
        expect.objectContaining({ gender: null }),
      ),
    );
  });

  it('does not clear it when it could not be read', async () => {
    profiles.getProfile.mockRejectedValue(refused(500, 'boom'));
    profiles.updateProfile.mockResolvedValue(profile);
    render(<EmploymentProfileForm profile={profile} onDone={jest.fn()} />);
    expect(screen.getByLabelText(/^Gender/)).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(profiles.updateProfile).toHaveBeenCalled());
    expect(profiles.updateProfile.mock.calls[0][1]).not.toHaveProperty('gender');
  });
});
