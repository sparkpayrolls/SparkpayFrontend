import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { useRouter } from 'next/router';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { Administrator, Exit, ExitTemplate, User } from 'src/api/types';
import { config } from 'src/helpers/config';
import { notifyError } from 'src/helpers/errors/notify-error';
import { GiveStepForm } from '@/components/Exits/give-step-modal.component';
import {
  checkDraft,
  newStep,
  starterDraft,
  toDraft,
  toInput,
} from '@/components/Exits/exit.helpers';
import { StartExitForm } from '@/components/Exits/start-exit-modal.component';
import { confirmation } from '@/components/Modals/ConfirmationModal.component';
import ListPage from '../../pages/employees/exits';
import ExitPage from '../../pages/employees/exits/[id]';
import TemplatesPage from '../../pages/employees/exits/templates';
import TemplatePage from '../../pages/employees/exits/templates/[id]';
import { renderWithStore } from '../../test/render-with-store';

jest.mock('src/api', () => ({
  $api: {
    exit: {
      getTemplates: jest.fn(),
      getTemplate: jest.fn(),
      saveTemplate: jest.fn(),
      removeTemplate: jest.fn(),
      getPeople: jest.fn(),
      getExits: jest.fn(),
      getExit: jest.fn(),
      start: jest.fn(),
      change: jest.fn(),
      confirm: jest.fn(),
      giveTo: jest.fn(),
      cancel: jest.fn(),
    },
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

const api = $api.exit as unknown as Record<string, jest.Mock>;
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

const people = [{ id: 'admin-2', name: 'Ike IT' }];
const template: ExitTemplate = {
  id: 'template-1',
  name: 'Everyone',
  updatedAt: '2026-12-20T10:00:00.000Z',
  tasks: [
    {
      id: 'a',
      title: 'Write handover notes',
      note: null,
      dueDays: -5,
      owner: 'leaver',
      administrator: null,
    },
    {
      id: 'b',
      title: 'Take back laptop',
      note: 'Serial number',
      dueDays: 0,
      owner: 'administrator',
      administrator: 'admin-2',
    },
  ],
};
const step = { note: null, dueDate: '2027-03-11', doneAt: null, mine: false };
const exit: Exit = {
  id: 'exit-1',
  employee: { id: 'employee-1', name: 'Tobi Test' },
  reason: 'resignation',
  templateName: 'Everyone',
  lastDay: '2027-03-15',
  tasks: [
    {
      ...step,
      id: 'a',
      title: 'Write handover notes',
      owner: { kind: 'leaver', name: 'Tobi Test' },
      state: 'overdue',
    },
    {
      ...step,
      id: 'b',
      title: 'Check loans',
      owner: { kind: 'administrator', name: 'Ada Test' },
      mine: true,
      state: 'waiting',
    },
    {
      ...step,
      id: 'c',
      title: 'Agree handover',
      owner: { kind: 'manager', name: 'Musa Test' },
      state: 'done',
    },
  ],
  progress: { done: 1, total: 3, overdue: 1 },
};

const show = (
  Page: typeof ListPage,
  query: Record<string, string> = {},
  administrator = withLevel('write'),
) => {
  (useRouter as jest.Mock).mockReturnValue({
    pathname: '/employees/exits',
    asPath: '/employees/exits',
    query,
    push,
    replace: jest.fn(),
    events: { on: jest.fn(), off: jest.fn() },
  });

  return renderWithStore(<Page />, { user, administrator });
};

describe('Exit checklists (M07-03)', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    config.setEnv({ NEXT_PUBLIC_FEATURE_EXITS: 'true' });
    api.getExits.mockResolvedValue({ data: [exit] });
    api.getExit.mockResolvedValue(exit);
    api.getTemplates.mockResolvedValue({ data: [template] });
    api.getTemplate.mockResolvedValue(template);
    api.getPeople.mockResolvedValue(people);
  });
  afterEach(() => config.setEnv({}));

  it('lists who is leaving and who is late, and filters', async () => {
    show(ListPage);
    const row = (
      await screen.findByRole('link', { name: 'Tobi Test' })
    ).closest('tr') as HTMLElement;
    expect(within(row).getByText('March 15, 2027')).toBeInTheDocument();
    expect(within(row).getByText('1 of 3')).toBeInTheDocument();
    expect(within(row).getByText('1 late')).toBeInTheDocument();

    api.getExits.mockResolvedValue({ data: [] });
    fireEvent.change(screen.getByLabelText('Show'), {
      target: { value: 'complete' },
    });
    expect(
      await screen.findByText('No exit checklists are complete yet.'),
    ).toBeInTheDocument();
    expect(api.getExits).toHaveBeenLastCalledWith(
      expect.objectContaining({ state: 'complete', page: 1 }),
    );
  });

  it('is off without the switch here, or on the server', async () => {
    api.getExits.mockRejectedValue(refused(404));
    const { unmount } = show(ListPage);
    await waitFor(() =>
      expect(screen.queryByText('People leaving')).not.toBeInTheDocument(),
    );
    expect(notifyError).not.toHaveBeenCalled();
    unmount();

    api.getExits.mockClear();
    config.setEnv({});
    show(ListPage);
    expect(api.getExits).not.toHaveBeenCalled();
  });

  it('starts one only when everything is chosen, and says pay does not change', async () => {
    const onDone = jest.fn();
    api.start
      .mockRejectedValueOnce(
        refused(409, 'this employee already has an exit checklist'),
      )
      .mockResolvedValue(exit);
    renderWithStore(<StartExitForm onDone={onDone} />, { user });
    await screen.findByRole('option', { name: 'Everyone' });
    expect(screen.getByText(/not change their salary/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    expect(screen.getByText('Choose a template.')).toBeInTheDocument();
    expect(screen.getByText('Choose their last day.')).toBeInTheDocument();
    expect(api.start).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText(/Pick Tobi/));
    fireEvent.change(screen.getByLabelText('Template'), {
      target: { value: 'template-1' },
    });
    fireEvent.change(screen.getByLabelText('Last day'), {
      target: { value: '2027-03-15' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    expect(
      await screen.findByText(/already has an exit checklist/),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    await waitFor(() => expect(onDone).toHaveBeenCalledWith(exit));
    expect(api.start).toHaveBeenCalledWith({
      employeeId: 'employee-1',
      templateId: 'template-1',
      reason: 'resignation',
      lastDay: '2027-03-15',
    });
  });

  it('lets you confirm your own steps only', async () => {
    api.confirm.mockResolvedValue({
      ...exit,
      tasks: [{ ...exit.tasks[1], state: 'done' }],
    });
    show(ExitPage, { id: 'exit-1' });
    const confirm = await screen.findByRole('button', {
      name: 'Confirm: Check loans',
    });
    expect(screen.getAllByRole('button', { name: /^Confirm:/ })).toHaveLength(
      1,
    );
    // a finished step cannot be given away
    expect(
      screen.queryByRole('button', { name: /someone else: Agree handover/ }),
    ).toBeNull();
    fireEvent.click(confirm);
    expect(
      await screen.findByRole('button', { name: 'Not done yet: Check loans' }),
    ).toBeInTheDocument();
    expect(api.confirm).toHaveBeenCalledWith('exit-1', 'b', true);
  });

  it('gives a step to someone else', async () => {
    const onDone = jest.fn();
    api.giveTo
      .mockRejectedValueOnce(
        refused(400, 'this employee has no line manager who can confirm it'),
      )
      .mockResolvedValue(exit);
    renderWithStore(
      <GiveStepForm exitId="exit-1" task={exit.tasks[0]} onDone={onDone} />,
      { user },
    );
    await screen.findByRole('option', { name: 'Ike IT' });
    const choose = (value: string) => {
      fireEvent.change(screen.getByLabelText('Who confirms it'), {
        target: { value },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Give step' }));
    };
    choose('manager');
    expect(
      await screen.findByText(/no line manager on SparkPay/),
    ).toBeInTheDocument();
    choose('admin-2');
    await waitFor(() => expect(onDone).toHaveBeenCalledWith(exit));
    expect(api.giveTo).toHaveBeenLastCalledWith('exit-1', 'a', {
      owner: 'administrator',
      administratorId: 'admin-2',
    });
  });

  it('changes the last day, and removes only after asking', async () => {
    api.change.mockResolvedValue({ ...exit, lastDay: '2027-04-01' });
    show(ExitPage, { id: 'exit-1' });
    fireEvent.change(await screen.findByLabelText('Last day'), {
      target: { value: '2027-04-01' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText(/April 1, 2027/)).toBeInTheDocument();
    expect(api.change).toHaveBeenCalledWith('exit-1', {
      lastDay: '2027-04-01',
      reason: 'resignation',
    });

    (confirmation as jest.Mock).mockResolvedValueOnce(false);
    fireEvent.click(screen.getByRole('button', { name: 'Remove checklist' }));
    await waitFor(() => expect(confirmation).toHaveBeenCalled());
    expect(api.cancel).not.toHaveBeenCalled();
    (confirmation as jest.Mock).mockResolvedValueOnce(true);
    fireEvent.click(screen.getByRole('button', { name: 'Remove checklist' }));
    await waitFor(() => expect(push).toHaveBeenCalledWith('/employees/exits'));
    expect(api.cancel).toHaveBeenCalledWith('exit-1');
  });

  it('someone who can only look still confirms their own step, and changes nothing else', async () => {
    show(ExitPage, { id: 'exit-1' }, withLevel('read'));
    expect(
      await screen.findByRole('button', { name: 'Confirm: Check loans' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /someone else/ })).toBeNull();
    expect(screen.queryByLabelText('Last day')).toBeNull();
  });

  it('offers another try when it cannot load', async () => {
    api.getExit.mockRejectedValueOnce(refused(500));
    show(ExitPage, { id: 'exit-1' });
    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Check loans')).toBeInTheDocument();
  });

  it('writes a template, and says what is missing', async () => {
    api.saveTemplate.mockResolvedValue(template);
    show(TemplatePage, { id: 'new' });
    fireEvent.click(
      await screen.findByRole('button', { name: 'Save template' }),
    );
    expect(screen.getByText('Enter a name.')).toBeInTheDocument();
    // suggested steps for administrators wait for a person to be chosen
    expect(screen.getAllByText('Choose who confirms this step.')).toHaveLength(
      2,
    );
    expect(api.saveTemplate).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Name'), {
      target: { value: 'Everyone' },
    });
    screen
      .getAllByLabelText('Who confirms it')
      .slice(3)
      .forEach((box) =>
        fireEvent.change(box, { target: { value: 'admin-2' } }),
      );
    fireEvent.click(screen.getByRole('button', { name: 'Save template' }));
    await waitFor(() =>
      expect(push).toHaveBeenCalledWith('/employees/exits/templates'),
    );
    const [saved, id] = api.saveTemplate.mock.calls[0];
    expect(id).toBeUndefined();
    expect(saved.tasks[0]).toEqual({
      title: 'Write handover notes',
      note: undefined,
      dueDays: -5,
      owner: 'leaver',
    });
    expect(saved.tasks[3]).toMatchObject({
      owner: 'administrator',
      administratorId: 'admin-2',
    });
  });

  it('lists templates, to open or copy', async () => {
    show(TemplatesPage);
    expect(
      await screen.findByRole('link', { name: 'Make a copy of Everyone' }),
    ).toHaveAttribute('href', '/employees/exits/templates/new?copy=template-1');
  });

  it('keeps a template the same through the form', () => {
    expect(toInput(toDraft(template, people))).toEqual({
      name: 'Everyone',
      tasks: [
        {
          title: 'Write handover notes',
          note: undefined,
          dueDays: -5,
          owner: 'leaver',
        },
        {
          title: 'Take back laptop',
          note: 'Serial number',
          dueDays: 0,
          owner: 'administrator',
          administratorId: 'admin-2',
        },
      ],
    });
  });

  it('asks again for a named person who has lost access, and checks days', () => {
    const [, laptop] = toDraft(template, []).steps;
    expect(laptop.owner).toBe('');
    const late = newStep({ title: 'A', owner: 'leaver', days: '181' });
    expect(checkDraft({ name: 'A', steps: [late] })[late.key]).toMatch(
      /0 to 180/,
    );
    expect(checkDraft({ ...starterDraft(), name: 'A', steps: [] })).toEqual({
      steps: 'Add at least one step.',
    });
  });
});
