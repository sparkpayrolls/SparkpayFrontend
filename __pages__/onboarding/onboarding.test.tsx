import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { useRouter } from 'next/router';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import {
  Administrator,
  Onboarding,
  OnboardingTemplate,
  User,
} from 'src/api/types';
import { config } from 'src/helpers/config';
import { notifyError } from 'src/helpers/errors/notify-error';
import { confirmation } from '@/components/Modals/ConfirmationModal.component';
import {
  checkDraft,
  newStep,
  starterDraft,
  toDraft,
  toInput,
} from '@/components/Onboarding/onboarding.helpers';
import { StartOnboardingForm } from '@/components/Onboarding/start-onboarding-modal.component';
import CheckInsPage from '../../pages/employees/onboarding/check-ins';
import ListPage from '../../pages/employees/onboarding';
import ChecklistPage from '../../pages/employees/onboarding/[id]';
import TemplatesPage from '../../pages/employees/onboarding/templates';
import TemplatePage from '../../pages/employees/onboarding/templates/[id]';
import { renderWithStore } from '../../test/render-with-store';

jest.mock('src/api', () => ({
  $api: {
    onboarding: {
      getTemplates: jest.fn(),
      getTemplate: jest.fn(),
      saveTemplate: jest.fn(),
      removeTemplate: jest.fn(),
      getChecklists: jest.fn(),
      getChecklist: jest.fn(),
      start: jest.fn(),
      change: jest.fn(),
      mark: jest.fn(),
      remove: jest.fn(),
      chooseBuddy: jest.fn(),
      getCheckIns: jest.fn(),
      getCheckInSettings: jest.fn(),
      saveCheckInSettings: jest.fn(),
    },
    letter: { getTemplates: jest.fn() },
    hrDocument: { getDocuments: jest.fn() },
  },
}));
jest.mock('next/router', () => ({ useRouter: jest.fn() }));
jest.mock('src/helpers/errors/notify-error', () => ({
  ...jest.requireActual('src/helpers/errors/notify-error'),
  notifyError: jest.fn(),
}));
jest.mock('@/components/Modals/ConfirmationModal.component', () => ({
  confirmation: jest.fn(),
}));
jest.mock('@/components/EmploymentProfile/employee-select.component', () => ({
  EmployeeSelect: ({
    onChange,
    error,
  }: {
    // eslint-disable-next-line no-unused-vars
    onChange(id: string): void;
    error?: string;
  }) => (
    <button type="button" onClick={() => onChange('employee-1')}>
      Pick Tobi {error}
    </button>
  ),
}));

const api = $api.onboarding as unknown as Record<string, jest.Mock>;
const push = jest.fn();
const refused = (status: number, message = 'E11000') =>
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

const template: OnboardingTemplate = {
  id: 'template-1',
  name: 'Sales, Lagos',
  updatedAt: '2026-12-20T10:00:00.000Z',
  firstDay: { place: 'Ikeja office', time: '08:30', askFor: null, bring: null },
  tasks: [
    {
      id: 'a',
      kind: 'todo',
      title: 'Order a laptop',
      note: null,
      dueDays: -4,
      owner: 'company',
      source: null,
    },
    {
      id: 'b',
      kind: 'sign',
      title: 'Contract',
      note: null,
      dueDays: 0,
      owner: 'employee',
      source: 'letter-template-1',
    },
  ],
};
const step = {
  note: null,
  dueDate: '2027-03-11',
  letterId: null,
  doneAt: null,
};
const checklist: Onboarding = {
  id: 'onboarding-1',
  employee: { id: 'employee-1', firstname: 'Tobi', lastname: 'Test' },
  templateName: 'Sales, Lagos',
  startDate: '2027-03-15',
  firstDay: template.firstDay,
  buddy: null,
  tasks: [
    {
      ...step,
      id: 'a',
      kind: 'todo',
      title: 'Order a laptop',
      owner: 'company',
      state: 'overdue',
      waitingFor: 'company',
    },
    {
      ...step,
      id: 'b',
      kind: 'sign',
      title: 'Contract',
      owner: 'employee',
      state: 'waiting',
      waitingFor: 'company',
      letterId: 'letter-1',
    },
    {
      ...step,
      id: 'c',
      kind: 'bank',
      title: 'Bank',
      owner: 'employee',
      state: 'done',
      waitingFor: null,
    },
  ],
  progress: { done: 1, total: 3, overdue: 1 },
};

const side = { questions: ['Going well?'], answers: null, answeredAt: null };
const checkIns = {
  hasManager: true,
  sent: [
    {
      id: 'check-in-1',
      day: 30,
      dueOn: '2027-04-14',
      employee: { ...side, answers: ['The team'], answeredAt: 'x' },
      manager: { ...side, by: null },
      nextSteps: null,
    },
  ],
  upcoming: [{ day: 60, dueOn: '2027-05-14' }],
};

const show = (
  Page: typeof ListPage,
  query: Record<string, string> = {},
  administrator = withLevel('write'),
) => {
  (useRouter as jest.Mock).mockReturnValue({
    pathname: '/employees/onboarding',
    asPath: '/employees/onboarding',
    query,
    push,
    replace: jest.fn(),
    events: { on: jest.fn(), off: jest.fn() },
  });

  return renderWithStore(<Page />, { user, administrator });
};

describe('Onboarding (M07-01)', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    config.setEnv({
      NEXT_PUBLIC_FEATURE_ONBOARDING: 'true',
      NEXT_PUBLIC_FEATURE_DOCUMENTS: 'true',
    });
    api.getChecklists.mockResolvedValue({ data: [checklist] });
    api.getChecklist.mockResolvedValue(checklist);
    api.getCheckIns.mockResolvedValue(checkIns);
    api.getTemplates.mockResolvedValue({ data: [template] });
    api.getTemplate.mockResolvedValue(template);
    ($api.letter.getTemplates as jest.Mock).mockResolvedValue({
      data: [{ id: 'letter-template-1', name: 'Employment contract' }],
    });
    ($api.hrDocument.getDocuments as jest.Mock).mockResolvedValue({
      data: [],
    });
  });
  afterEach(() => config.setEnv({}));

  it('lists new hires, and who is late', async () => {
    show(ListPage);
    const row = (
      await screen.findByRole('link', { name: 'Tobi Test' })
    ).closest('tr') as HTMLElement;
    expect(within(row).getByText('March 15, 2027')).toBeInTheDocument();
    expect(within(row).getByText('1 of 3')).toBeInTheDocument();
    expect(within(row).getByText('1 late')).toBeInTheDocument();
  });

  it('is off without the switch here, or on the server', async () => {
    api.getChecklists.mockRejectedValue(refused(404));
    const { unmount } = show(ListPage);
    await waitFor(() =>
      expect(screen.queryByText('New hires')).not.toBeInTheDocument(),
    );
    expect(notifyError).not.toHaveBeenCalled();
    unmount();

    api.getChecklists.mockClear();
    config.setEnv({});
    show(ListPage);
    expect(api.getChecklists).not.toHaveBeenCalled();
  });

  it('starts one only when everything is chosen', async () => {
    const onDone = jest.fn();
    api.start
      .mockRejectedValueOnce(
        refused(409, 'this employee already has an onboarding checklist'),
      )
      .mockResolvedValue(checklist);
    renderWithStore(<StartOnboardingForm onDone={onDone} />, { user });
    await screen.findByRole('option', { name: 'Sales, Lagos' });
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    expect(screen.getByText('Choose a template.')).toBeInTheDocument();
    expect(screen.getByText('Choose their start date.')).toBeInTheDocument();
    expect(api.start).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText(/Pick Tobi/));
    fireEvent.change(screen.getByLabelText('Template'), {
      target: { value: 'template-1' },
    });
    fireEvent.change(screen.getByLabelText('Start date'), {
      target: { value: '2027-03-15' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    expect(
      await screen.findByText(/This person already has a checklist/),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    await waitFor(() => expect(onDone).toHaveBeenCalledWith(checklist));
    expect(api.start).toHaveBeenCalledWith({
      employeeId: 'employee-1',
      templateId: 'template-1',
      startDate: '2027-03-15',
    });
  });

  it('shows each step, and ticks only to-dos', async () => {
    api.mark.mockResolvedValue({
      ...checklist,
      tasks: [{ ...checklist.tasks[0], state: 'done' }],
    });
    show(ChecklistPage, { id: 'onboarding-1' });
    expect(await screen.findByText('Letter not sent')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Open letter: Contract' }),
    ).toHaveAttribute('href', '/employees/letters/letter-1');
    expect(screen.queryByRole('button', { name: /Bank/ })).toBeNull();
    fireEvent.click(
      screen.getByRole('button', { name: 'Mark as done: Order a laptop' }),
    );
    expect(
      await screen.findByRole('button', {
        name: 'Undo: Order a laptop',
      }),
    ).toBeInTheDocument();
    expect(api.mark).toHaveBeenCalledWith('onboarding-1', 'a', true);
  });

  it('lets HR settle tax and pension numbers, until they are done', async () => {
    const ids = { ...checklist.tasks[0], kind: 'ids', title: 'Numbers' };
    api.mark.mockResolvedValue({
      ...checklist,
      tasks: [{ ...ids, state: 'done' }],
    });
    api.getChecklist.mockResolvedValue({ ...checklist, tasks: [ids] });
    show(ChecklistPage, { id: 'onboarding-1' });
    fireEvent.click(
      await screen.findByRole('button', { name: 'Mark as done: Numbers' }),
    );
    // the numbers may be there now, so it cannot simply be undone
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: /Numbers/ })).toBeNull(),
    );
  });

  it('chooses a buddy, and takes them away', async () => {
    const buddy = {
      id: 'employee-9',
      firstname: 'Grace',
      lastname: 'Eze',
      active: true,
    };
    api.chooseBuddy
      .mockRejectedValueOnce(
        refused(400, 'a new hire cannot be their own buddy'),
      )
      .mockResolvedValueOnce({ ...checklist, buddy })
      .mockResolvedValueOnce(checklist);
    show(ChecklistPage, { id: 'onboarding-1' });
    fireEvent.click(
      await screen.findByRole('button', { name: 'Choose a buddy' }),
    );
    const save = () =>
      fireEvent.click(screen.getByRole('button', { name: 'Save buddy' }));
    fireEvent.click(screen.getByText(/Pick Tobi/));
    save();
    expect(
      await screen.findByText(/Choose someone other than the new hire/),
    ).toBeInTheDocument();
    save();
    expect(await screen.findByText('Grace Eze')).toBeInTheDocument();
    expect(api.chooseBuddy).toHaveBeenLastCalledWith(
      'onboarding-1',
      'employee-1',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Change buddy' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove buddy' }));
    expect(
      await screen.findByRole('button', { name: 'Choose a buddy' }),
    ).toBeInTheDocument();
    expect(api.chooseBuddy).toHaveBeenLastCalledWith('onboarding-1', null);
  });

  it('says when the buddy has left, and stops asking after 30 days', async () => {
    const buddy = {
      id: 'employee-9',
      firstname: 'Grace',
      lastname: 'Eze',
      active: false,
    };
    api.getChecklist.mockResolvedValue({ ...checklist, buddy });
    const { unmount } = show(ChecklistPage, { id: 'onboarding-1' });
    expect(await screen.findByText(/no longer work here/)).toBeInTheDocument();
    unmount();

    api.getChecklist.mockResolvedValue({
      ...checklist,
      startDate: '2026-01-05',
    });
    show(ChecklistPage, { id: 'onboarding-1' });
    expect(await screen.findByText('Nobody was chosen.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /buddy/i })).toBeNull();
  });

  it('changes the first day, and removes only after asking', async () => {
    api.change.mockResolvedValue({ ...checklist, startDate: '2027-04-01' });
    show(ChecklistPage, { id: 'onboarding-1' });
    // shown first, and changed only when asked
    expect(await screen.findByText('Ikeja office')).toBeInTheDocument();
    expect(screen.queryByLabelText('Start date')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Edit first day' }));
    fireEvent.change(screen.getByLabelText('Start date'), {
      target: { value: '2027-04-01' },
    });
    expect(screen.getByText(/keep their due date/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Who to ask for'), {
      target: { value: ' Bisi ' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save first day' }));
    expect(
      await screen.findByText('Sales, Lagos · Starts April 1, 2027'),
    ).toBeInTheDocument();
    expect(api.change).toHaveBeenCalledWith('onboarding-1', {
      startDate: '2027-04-01',
      firstDay: { place: 'Ikeja office', time: '08:30', askFor: 'Bisi' },
    });

    const remove = screen.getByRole('button', { name: 'Remove checklist' });
    (confirmation as jest.Mock).mockResolvedValueOnce(false);
    fireEvent.click(remove);
    await waitFor(() => expect(confirmation).toHaveBeenCalledTimes(1));
    expect(api.remove).not.toHaveBeenCalled();
    (confirmation as jest.Mock).mockResolvedValueOnce(true);
    fireEvent.click(remove);
    await waitFor(() =>
      expect(push).toHaveBeenCalledWith('/employees/onboarding'),
    );
    expect(api.remove).toHaveBeenCalledWith('onboarding-1');
  });

  it('gives someone who can only look nothing to change', async () => {
    show(ChecklistPage, { id: 'onboarding-1' }, withLevel('read'));
    await screen.findByText('Order a laptop');
    expect(screen.queryByRole('button', { name: /Mark as done/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Edit first day' })).toBeNull();
    expect(screen.queryByText('Remove checklist')).toBeNull();
  });

  it('changes a template: order, days and steps', async () => {
    api.saveTemplate.mockResolvedValue(template);
    show(TemplatePage, { id: 'template-1' });
    const first = await screen.findByRole('group', { name: 'Step 1' });
    expect(within(first).getByLabelText('Days')).toHaveValue('4');
    expect(within(first).getByLabelText('When')).toHaveValue('before');
    fireEvent.click(screen.getByRole('button', { name: 'Move Step 1 down' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add step' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save template' }));
    expect(
      screen.getByText('Enter what needs to be done.'),
    ).toBeInTheDocument();
    expect(api.saveTemplate).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Remove Step 3' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save template' }));
    await waitFor(() => expect(push).toHaveBeenCalled());
    const [input, id] = api.saveTemplate.mock.calls[0];
    expect(id).toBe('template-1');
    expect(input.tasks).toMatchObject([
      { title: 'Contract', source: 'letter-template-1', dueDays: 0 },
      { title: 'Order a laptop', owner: 'company', dueDays: -4 },
    ]);
  });

  it('copies a template as a new one', async () => {
    api.saveTemplate.mockResolvedValue(template);
    show(TemplatePage, { id: 'new', copy: 'template-1' });
    expect(await screen.findByLabelText('Name')).toHaveValue(
      'Sales, Lagos (copy)',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Save template' }));
    await waitFor(() => expect(api.saveTemplate).toHaveBeenCalled());
    expect(api.saveTemplate.mock.calls[0][1]).toBeUndefined();
  });

  it('lists templates with a way to copy each', async () => {
    show(TemplatesPage);
    expect(
      await screen.findByRole('link', { name: 'Make a copy of Sales, Lagos' }),
    ).toHaveAttribute(
      'href',
      '/employees/onboarding/templates/new?copy=template-1',
    );
  });

  it('offers no document steps where Documents is off', async () => {
    config.setEnv({ NEXT_PUBLIC_FEATURE_ONBOARDING: 'true' });
    show(TemplatePage, { id: 'new' });
    const [type] = await screen.findAllByLabelText('Type');
    expect(
      within(type)
        .getAllByRole('option')
        .map(({ textContent }) => textContent),
    ).toEqual([
      'To-do',
      'Add bank details',
      'Add tax and pension numbers (optional)',
    ]);
    expect($api.letter.getTemplates).not.toHaveBeenCalled();
  });

  it('shows what was said at each check-in, and what is to come', async () => {
    const { unmount } = show(ChecklistPage, { id: 'onboarding-1' });
    expect(await screen.findByText(/1 of 2 answered/)).toBeInTheDocument();
    expect(screen.getByText('The team')).toBeInTheDocument();
    expect(screen.getByText('Not answered yet.')).toBeInTheDocument();
    const next = screen.getByText('Day 60').closest('li') as HTMLElement;
    expect(within(next).getByText('May 14, 2027')).toBeInTheDocument();
    expect(within(next).getByText('To come')).toBeInTheDocument();
    unmount();

    api.getCheckIns.mockResolvedValue({
      hasManager: false,
      sent: [],
      upcoming: [],
    });
    show(ChecklistPage, { id: 'onboarding-1' });
    expect(await screen.findByText(/No line manager/)).toBeInTheDocument();
  });

  it('changes the days and questions of check-ins', async () => {
    const settings = {
      days: [30, 60, 90],
      employeeQuestions: ['Going well?'],
      managerQuestions: ['Any worries?'],
    };
    api.getCheckInSettings.mockResolvedValue(settings);
    api.saveCheckInSettings.mockImplementation(async (saved) => saved);
    show(CheckInsPage);
    const day = await screen.findByLabelText('Check-in day 1');
    expect(day).toHaveValue('30');
    // who sees the answers is a promise to the people who give them
    expect(
      screen.getByText('Seen by their manager and HR'),
    ).toBeInTheDocument();
    expect(screen.getByText('Seen by HR only')).toBeInTheDocument();
    const save = screen.getByRole('button', { name: 'Save check-ins' });
    const question = screen.getByLabelText('New hire question 1');

    fireEvent.change(day, { target: { value: 'soon' } });
    fireEvent.change(question, { target: { value: ' ' } });
    fireEvent.click(save);
    expect(screen.getByText(/whole numbers from 1 to 365/)).toBeInTheDocument();
    expect(
      screen.getByText('Write at least one question.'),
    ).toBeInTheDocument();
    expect(api.saveCheckInSettings).not.toHaveBeenCalled();

    fireEvent.change(day, { target: { value: '14' } });
    fireEvent.click(
      screen.getByRole('button', { name: 'Remove check-in day 2' }),
    );
    fireEvent.change(question, { target: { value: ' One? ' } });
    const [add] = screen.getAllByRole('button', { name: 'Add a question' });
    fireEvent.click(add);
    const second = screen.getByLabelText('New hire question 2');
    expect(second).toHaveFocus();
    fireEvent.change(second, { target: { value: 'Two?' } });
    // a box left empty is not sent
    fireEvent.click(add);
    fireEvent.click(save);
    await waitFor(() =>
      expect(api.saveCheckInSettings).toHaveBeenCalledWith({
        days: [14, 90],
        employeeQuestions: ['One?', 'Two?'],
        managerQuestions: ['Any worries?'],
      }),
    );
    await waitFor(() =>
      expect(screen.queryByLabelText('New hire question 3')).toBeNull(),
    );
  });

  it('checks a template before it is sent', () => {
    const draft = starterDraft(true);
    expect(Object.keys(checkDraft(draft))).toEqual(['name']);
    const named = { ...draft, name: 'All staff' };
    expect(checkDraft(named)).toEqual({});
    expect(checkDraft({ ...named, steps: [] })).toHaveProperty('steps');
    const bad = (change: object) => {
      const row = newStep({ title: 'x', ...change });

      return checkDraft({ ...named, steps: [row] })[row.key];
    };
    expect(bad({ days: '-1' })).toMatch(/0 to 365/);
    expect(bad({ days: '91', when: 'before' })).toMatch(/0 to 90/);
    expect(bad({ kind: 'sign' })).toBe('Choose the letter to sign.');
    expect(bad({ kind: 'read' })).toBe('Choose the policy to read.');
    expect(bad({})).toBeUndefined();
    const ids = () => newStep({ kind: 'ids', title: 'x' });
    expect(checkDraft({ ...named, steps: [ids(), ids()] }).steps).toMatch(
      /only once/,
    );

    const zero = toInput({
      ...named,
      steps: [newStep({ title: 'x', when: 'before' })],
    });
    expect(Object.is(zero.tasks[0].dueDays, 0)).toBe(true);
    // what was saved comes back the same
    expect(toInput(toDraft(template)).tasks.map((t) => t.dueDays)).toEqual([
      -4, 0,
    ]);
  });
});
