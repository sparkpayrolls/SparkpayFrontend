import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { setField } from '../../test/dropdown';
import { useRouter } from 'next/router';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { Administrator, TicketDetails, User } from 'src/api/types';
import { config } from 'src/helpers/config';
import { notifyError } from 'src/helpers/errors/notify-error';
import AskHrPage from '../../pages/ask-hr';
import TicketPage from '../../pages/ask-hr/[id]';
import ExportPage from '../../pages/ask-hr/[id]/export';
import SettingsPage from '../../pages/ask-hr/settings';
import { renderWithStore } from '../../test/render-with-store';

jest.mock('src/api', () => ({
  $api: {
    admin: { getAdministrators: jest.fn() },
    ticket: {
      getTickets: jest.fn(),
      getFigures: jest.fn(),
      getTicket: jest.fn(),
      reply: jest.fn(),
      addNote: jest.fn(),
      assign: jest.fn(),
      setStage: jest.fn(),
      exportTicket: jest.fn(),
      getFileLink: jest.fn(),
      getSettings: jest.fn(),
      saveSettings: jest.fn(),
    },
  },
}));
jest.mock('next/router', () => ({ useRouter: jest.fn() }));
jest.mock('src/helpers/errors/notify-error', () => ({
  ...jest.requireActual('src/helpers/errors/notify-error'),
  notifyError: jest.fn(),
}));

const api = $api.ticket as unknown as Record<string, jest.Mock>;
const getAdministrators = $api.admin.getAdministrators as jest.Mock;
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
const admin = (
  id: string,
  firstname: string,
  rest: Partial<Administrator> = {},
) =>
  ({
    id,
    isRoot: false,
    user: { firstname, lastname: 'Test' },
    ...rest,
  }) as unknown as Administrator;
const withLevel = (level: 'read' | 'write') =>
  admin('admin-1', 'Ada', {
    role: { name: 'HR', permissions: [{ group: 'Employee', level }] },
  } as never);
const root = admin('admin-1', 'Ada', { isRoot: true });

const ticket: TicketDetails = {
  id: 'ticket-1',
  topic: 'pay',
  subject: 'Pension missing',
  status: 'new',
  stage: null,
  createdAt: '2026-12-20T09:00:00.000Z',
  lastMessageAt: '2026-12-20T09:00:00.000Z',
  dueAt: '2026-12-21T09:00:00.000Z',
  firstRespondedAt: null,
  helpful: null,
  overdue: true,
  employee: { id: 'employee-1', firstname: 'Bola', lastname: 'Example' },
  assignedTo: null,
  messages: [
    {
      id: 'message-1',
      from: 'employee',
      author: null,
      body: 'Where is my pension?',
      note: false,
      file: { id: 'file-1', filename: 'slip.pdf' },
      at: '2026-12-20T09:00:00.000Z',
    },
  ],
};

const show = (Page: typeof AskHrPage, administrator = withLevel('write')) =>
  renderWithStore(<Page />, { user, administrator });

describe('Ask HR (M12-01)', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    config.setEnv({ NEXT_PUBLIC_FEATURE_ASK_HR: 'true' });
    (useRouter as jest.Mock).mockReturnValue({
      pathname: '/ask-hr',
      asPath: '/ask-hr',
      query: { id: 'ticket-1' },
      push: jest.fn(),
      replace: jest.fn(),
      events: { on: jest.fn(), off: jest.fn() },
    });
    getAdministrators.mockResolvedValue({
      data: [root, admin('admin-2', 'Bisi')],
    });
    api.getTickets.mockResolvedValue({
      data: [ticket],
      meta: { total: 1, perPage: 20, page: 1, pageCount: 1 },
    });
    api.getFigures.mockResolvedValue({
      open: 3,
      overdue: 1,
      last30Days: {
        received: 5,
        medianFirstResponseHours: 4,
        rated: 2,
        helpful: 1,
      },
    });
    api.getTicket.mockResolvedValue(ticket);
    api.getSettings.mockResolvedValue({
      responseDays: 1,
      grievanceHandlers: [],
    });
  });
  afterAll(() => config.setEnv({}));

  describe('the queue', () => {
    it('shows the requests and the figures', async () => {
      show(AskHrPage);

      expect(
        await screen.findByRole('link', { name: 'Pension missing' }),
      ).toHaveAttribute('href', '/ask-hr/ticket-1');
      expect(screen.getByText('Bola Example · Pay')).toBeInTheDocument();
      expect(screen.getByText(/^Late, was due/)).toBeInTheDocument();
      expect(await screen.findByText('4 hours')).toBeInTheDocument();
      expect(screen.getByText('1 of 2')).toBeInTheDocument();
      expect(screen.queryByText('Settings')).not.toBeInTheDocument();
    });

    it('filters from the first page', async () => {
      show(AskHrPage);
      await screen.findByText('Pension missing');
      setField('Show', 'overdue');

      await waitFor(() =>
        expect(api.getTickets).toHaveBeenLastCalledWith(
          expect.objectContaining({ page: 1, view: 'overdue' }),
        ),
      );
    });

    it('says when loading failed, and tries again', async () => {
      api.getTickets.mockRejectedValueOnce(refused(500));
      show(AskHrPage);
      expect(
        await screen.findByText('We could not load the requests.'),
      ).toBeInTheDocument();
      expect(screen.queryByText('No requests yet')).not.toBeInTheDocument();
      fireEvent.click(screen.getByText('Try again'));

      expect(await screen.findByText('Pension missing')).toBeInTheDocument();
    });

    it('is not available when either switch is off', async () => {
      api.getTickets.mockRejectedValue(refused(404));
      api.getFigures.mockRejectedValue(refused(404));
      const { unmount } = show(AskHrPage);
      expect(
        await screen.findByText('This page is not available yet.'),
      ).toBeInTheDocument();
      expect(notifyError).not.toHaveBeenCalled();
      unmount();

      jest.clearAllMocks();
      config.setEnv({});
      show(AskHrPage);
      expect(
        screen.getByText('This page is not available yet.'),
      ).toBeInTheDocument();
      expect(api.getTickets).not.toHaveBeenCalled();
    });
  });

  describe('one request', () => {
    const write = (label: string, value: string) =>
      setField(label, value);

    it('sends a reply with what happens next', async () => {
      api.reply.mockResolvedValue({ ...ticket, status: 'waiting_for_you' });
      show(TicketPage);
      await screen.findByText('Where is my pension?');
      write('Reply', ' Please send your number ');
      write('After this reply', 'waiting_for_you');
      fireEvent.click(screen.getByText('Send reply'));

      expect(
        await screen.findByText('Waiting for employee'),
      ).toBeInTheDocument();
      expect(api.reply).toHaveBeenCalledWith('ticket-1', {
        message: 'Please send your number',
        status: 'waiting_for_you',
      });
      expect(screen.getByLabelText('Reply')).toHaveValue('');
    });

    it('sends a file with the reply, and refuses the wrong kind', async () => {
      api.reply.mockResolvedValue(ticket);
      show(TicketPage);
      await screen.findByText('Where is my pension?');
      write('Reply', 'See attached');
      const choose = (file: File) =>
        fireEvent.change(screen.getByLabelText(/^Add a file/), {
          target: { files: [file] },
        });
      choose(new File(['x'], 'notes.txt', { type: 'text/plain' }));
      fireEvent.click(screen.getByText('Send reply'));
      expect(
        screen.getByText('Choose a PDF, PNG or JPG file.'),
      ).toBeInTheDocument();
      expect(api.reply).not.toHaveBeenCalled();

      fireEvent.click(screen.getByText('Remove'));
      choose(new File(['x'], 'slip.pdf', { type: 'application/pdf' }));
      fireEvent.click(screen.getByText('Send reply'));
      await waitFor(() =>
        expect(api.reply).toHaveBeenCalledWith('ticket-1', {
          message: 'See attached',
          status: 'answered',
          file: {
            filename: 'slip.pdf',
            data: 'data:application/pdf;base64,eA==',
          },
        }),
      );
      // sent, so the next reply does not carry it again
      await waitFor(() =>
        expect(screen.queryByText('slip.pdf')).not.toBeInTheDocument(),
      );
    });

    it('saves a private note without sending a reply', async () => {
      api.addNote.mockResolvedValue({
        ...ticket,
        messages: [
          { ...ticket.messages[0], from: 'hr', author: 'Ada', note: true },
        ],
      });
      show(TicketPage);
      await screen.findByText('Where is my pension?');
      fireEvent.click(
        screen.getByLabelText('A private note that the employee never sees'),
      );
      write('Private note', 'Ask payroll');
      fireEvent.click(screen.getByText('Save note'));

      expect(
        await screen.findByText('Private note, not seen by the employee'),
      ).toBeInTheDocument();
      expect(api.addNote).toHaveBeenCalledWith('ticket-1', 'Ask payroll');
      expect(api.reply).not.toHaveBeenCalled();
    });

    it('keeps the reply when it is not sent, and sends nothing empty', async () => {
      api.reply.mockRejectedValue(refused(500));
      show(TicketPage);
      await screen.findByText('Where is my pension?');
      fireEvent.click(screen.getByText('Send reply'));
      expect(screen.getByText('Write your reply.')).toBeInTheDocument();
      expect(api.reply).not.toHaveBeenCalled();

      write('Reply', 'Hello');
      fireEvent.click(screen.getByText('Send reply'));
      expect(await screen.findByText('Reply not sent')).toBeInTheDocument();
      expect(screen.queryByText(/E11000/)).not.toBeInTheDocument();
      expect(screen.getByLabelText('Reply')).toHaveValue('Hello');
    });

    it('can be taken, and given to someone else', async () => {
      api.assign.mockResolvedValue({
        ...ticket,
        assignedTo: { id: 'admin-1', name: 'Ada' },
      });
      show(TicketPage, root);
      fireEvent.click(await screen.findByText('Take this request'));
      await waitFor(() =>
        expect(screen.getByLabelText('Given to')).toHaveValue('admin-1'),
      );
      expect(screen.queryByText('Take this request')).not.toBeInTheDocument();

      write('Given to', 'admin-2');
      await waitFor(() =>
        expect(api.assign).toHaveBeenLastCalledWith('ticket-1', 'admin-2'),
      );
    });

    it('moves only a grievance through stages', async () => {
      const grievance = {
        ...ticket,
        topic: 'grievance' as const,
        stage: 'received' as const,
      };
      api.setStage.mockResolvedValue({ ...grievance, stage: 'hearing' });
      const { unmount } = show(TicketPage);
      await screen.findByText('Where is my pension?');
      expect(screen.queryByLabelText(/^Stage/)).not.toBeInTheDocument();
      unmount();

      api.getTicket.mockResolvedValue(grievance);
      show(TicketPage);
      setField(await screen.findByLabelText(/^Stage/), 'hearing');
      await waitFor(() =>
        expect(screen.getByLabelText(/^Stage/)).toHaveValue('hearing'),
      );
    });

    it('is read-only for someone who cannot change staff records', async () => {
      show(TicketPage, withLevel('read'));
      await screen.findByText('Where is my pension?');

      expect(screen.queryByText('Send reply')).not.toBeInTheDocument();
      expect(screen.queryByLabelText('Given to')).not.toBeInTheDocument();
      expect(getAdministrators).not.toHaveBeenCalled();
    });

    it('closes the blank tab when a file does not open', async () => {
      const tab = { opener: {}, location: { href: '' }, close: jest.fn() };
      jest.spyOn(window, 'open').mockReturnValue(tab as unknown as Window);
      api.getFileLink.mockRejectedValue(refused(404));
      show(TicketPage);
      fireEvent.click(await screen.findByText('Open slip.pdf'));

      await waitFor(() =>
        expect(notifyError).toHaveBeenCalledWith(
          expect.anything(),
          'File not opened',
        ),
      );
      expect(tab.close).toHaveBeenCalled();
    });
  });

  describe('export for legal review', () => {
    const { assignedTo: _none, ...rest } = ticket;
    const exported = {
      ...rest,
      topic: 'grievance',
      stage: 'hearing',
      company: 'Acme Foods',
      assignedTo: 'Ada Test',
      stages: [
        { stage: 'received', by: null, at: '2026-12-20T09:00:00.000Z' },
        { stage: 'hearing', by: 'Chidi Admin', at: '2026-12-21T09:00:00.000Z' },
      ],
      messages: [
        ...ticket.messages,
        {
          ...ticket.messages[0],
          id: 'message-2',
          from: 'hr',
          author: 'Chidi Admin',
          body: 'Check the rota',
          note: true,
          file: null,
        },
      ],
      exportedAt: '2026-12-22T09:00:00.000Z',
      exportedBy: 'Ada Test',
    };

    it('shows the whole request, marks private notes and prints', async () => {
      api.exportTicket.mockResolvedValue(exported);
      const print = jest.spyOn(window, 'print').mockImplementation(() => {});
      show(ExportPage);

      expect(await screen.findByText('Acme Foods')).toBeInTheDocument();
      expect(screen.getByText(/^Hearing, .*by Chidi Admin$/)).toBeVisible();
      expect(
        screen.getAllByText(/Private note, not seen by the employee/),
      ).toHaveLength(1);
      expect(screen.getByText('Attached file: slip.pdf')).toBeInTheDocument();
      expect(screen.getByText(/^Exported .* by Ada Test/)).toBeInTheDocument();
      fireEvent.click(screen.getByText('Print or save as PDF'));
      expect(print).toHaveBeenCalled();
      // each call is one line in the audit trail
      expect(api.exportTicket).toHaveBeenCalledTimes(1);
    });

    it('prints on white paper, whatever the theme', async () => {
      api.exportTicket.mockResolvedValue(exported);
      const page = document.documentElement;
      page.setAttribute('data-theme', 'dark');
      show(ExportPage);
      await screen.findByText('Acme Foods');

      fireEvent(window, new Event('beforeprint'));
      expect(page).not.toHaveAttribute('data-theme');
      fireEvent(window, new Event('afterprint'));
      expect(page).toHaveAttribute('data-theme', 'dark');
      page.removeAttribute('data-theme');
    });

    it('explains a failure and tries again', async () => {
      api.exportTicket.mockRejectedValueOnce(refused(500));
      api.exportTicket.mockResolvedValue(exported);
      show(ExportPage);
      expect(await screen.findByText('Export not ready')).toBeInTheDocument();
      expect(screen.queryByText('Print or save as PDF')).toBeNull();
      fireEvent.click(screen.getByText('Try again'));

      expect(await screen.findByText('Acme Foods')).toBeInTheDocument();
    });

    it('is offered only to someone who can answer', async () => {
      const { unmount } = show(TicketPage);
      expect(
        await screen.findByText('Export for legal review'),
      ).toHaveAttribute('href', '/ask-hr/ticket-1/export');
      unmount();
      show(TicketPage, withLevel('read'));
      await screen.findByText('Where is my pension?');
      expect(screen.queryByText('Export for legal review')).toBeNull();
    });
  });

  describe('settings', () => {
    it('lets the owner choose the target and who sees grievances', async () => {
      api.saveSettings.mockImplementation(async (saved) => saved);
      show(SettingsPage, root);
      setField(await screen.findByLabelText('Reply to a new request within'), '3');
      fireEvent.click(await screen.findByLabelText('Bisi Test'));
      // the owner always can, so is not offered
      expect(
        within(screen.getByRole('group')).getAllByRole('checkbox'),
      ).toHaveLength(1);
      fireEvent.click(screen.getByText('Save'));

      await waitFor(() =>
        expect(api.saveSettings).toHaveBeenCalledWith({
          responseDays: 3,
          grievanceHandlers: ['admin-2'],
        }),
      );
    });

    it('explains why someone cannot be chosen', async () => {
      api.saveSettings.mockRejectedValue(
        refused(400, 'choose administrators who can manage employees'),
      );
      show(SettingsPage, root);
      fireEvent.click(await screen.findByText('Save'));

      expect(
        await screen.findByText(
          'Choose people whose role lets them change employees.',
        ),
      ).toBeInTheDocument();
    });

    it('is for the owner only', () => {
      show(SettingsPage);

      expect(
        screen.getByText('Only the account owner can change these settings.'),
      ).toBeInTheDocument();
      expect(api.getSettings).not.toHaveBeenCalled();
    });
  });
});
