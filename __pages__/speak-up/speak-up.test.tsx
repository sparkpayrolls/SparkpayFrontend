import { fireEvent, screen, waitFor } from '@testing-library/react';
import { useRouter } from 'next/router';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { Administrator, SpeakUpReportDetails, User } from 'src/api/types';
import { config } from 'src/helpers/config';
import { notifyError } from 'src/helpers/errors/notify-error';
import SpeakUpPage from '../../pages/speak-up';
import ReportPage from '../../pages/speak-up/[id]';
import SettingsPage from '../../pages/speak-up/settings';
import { renderWithStore } from '../../test/render-with-store';

jest.mock('src/api', () => ({
  $api: {
    admin: { getAdministrators: jest.fn() },
    speakUp: {
      getReports: jest.fn(),
      getReport: jest.fn(),
      reply: jest.fn(),
      addNote: jest.fn(),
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

const api = $api.speakUp as unknown as Record<string, jest.Mock>;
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
const admin = (id: string, firstname: string, rest: object = {}) =>
  ({
    id,
    isRoot: false,
    user: { firstname, lastname: 'Test' },
    ...rest,
  }) as unknown as Administrator;
const withLevel = (level: 'read' | 'write') =>
  admin('admin-1', 'Ada', {
    role: { name: 'HR', permissions: [{ group: 'Employee', level }] },
  });
const root = admin('admin-1', 'Ada', { isRoot: true });

const report: SpeakUpReportDetails = {
  id: 'report-1',
  concern: 'fraud',
  status: 'new',
  receivedOn: '2026-12-14',
  lastMessageOn: '2026-12-15',
  toContact: false,
  messages: [
    {
      from: 'reporter',
      author: null,
      body: 'Stock goes missing',
      note: false,
      on: '2026-12-14',
    },
    {
      from: 'hr',
      author: 'Bisi Test',
      body: 'Check the camera',
      note: true,
      on: '2026-12-15',
    },
  ],
};

const show = (Page: typeof SpeakUpPage, administrator = withLevel('write')) =>
  renderWithStore(<Page />, { user, administrator });

describe('Speak up (M12-02)', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    config.setEnv({ NEXT_PUBLIC_FEATURE_SPEAK_UP: 'true' });
    (useRouter as jest.Mock).mockReturnValue({
      pathname: '/speak-up',
      asPath: '/speak-up',
      query: { id: 'report-1' },
      push: jest.fn(),
      replace: jest.fn(),
      events: { on: jest.fn(), off: jest.fn() },
    });
    api.getReports.mockResolvedValue({ data: [report] });
    api.getReport.mockResolvedValue(report);
    api.getSettings.mockResolvedValue({ contact: null });
    getAdministrators.mockResolvedValue({
      data: [root, admin('admin-2', 'Ngozi')],
    });
  });
  afterEach(() => config.setEnv({}));

  it('lists reports with days and no names', async () => {
    show(SpeakUpPage);
    const link = await screen.findByRole('link', {
      name: 'Fraud, theft or bribery',
    });
    expect(link).toHaveAttribute('href', '/speak-up/report-1');
    expect(screen.getByText('December 14, 2026')).toBeInTheDocument();
    expect(screen.queryByText('Settings')).toBeNull();
  });

  it('filters by status', async () => {
    show(SpeakUpPage);
    await screen.findByText('December 14, 2026');
    api.getReports.mockResolvedValue({ data: [] });
    fireEvent.change(screen.getByLabelText('Status'), {
      target: { value: 'closed' },
    });
    expect(
      await screen.findByText('No reports match this status'),
    ).toBeInTheDocument();
    expect(api.getReports).toHaveBeenLastCalledWith({
      page: 1,
      limit: 20,
      status: 'closed',
    });
  });

  it('explains a failed load, and a switch that is off', async () => {
    api.getReports.mockRejectedValueOnce(refused(500));
    const { unmount } = show(SpeakUpPage);
    fireEvent.click(await screen.findByText('Try again'));
    expect(await screen.findByText('December 14, 2026')).toBeInTheDocument();
    expect(notifyError).toHaveBeenCalledTimes(1);
    unmount();

    api.getReports.mockRejectedValueOnce(refused(404));
    show(SpeakUpPage);
    expect(
      await screen.findByText('This page is not available yet.'),
    ).toBeInTheDocument();
  });

  it('replies to the reporter, who is never named', async () => {
    api.reply.mockResolvedValue({ ...report, status: 'waiting_for_you' });
    show(ReportPage);
    expect(await screen.findByText('Stock goes missing')).toBeInTheDocument();
    expect(screen.getByText('Reporter')).toBeInTheDocument();
    expect(
      screen.getByText('Private note, not seen by the reporter'),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByText('Send reply'));
    expect(screen.getByText('Write your reply.')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Reply'), {
      target: { value: ' Which branch? ' },
    });
    fireEvent.click(screen.getByText('Send reply'));
    expect(
      await screen.findByText('Waiting for the reporter'),
    ).toBeInTheDocument();
    expect(api.reply).toHaveBeenCalledWith('report-1', {
      message: 'Which branch?',
      status: 'waiting_for_you',
    });
  });

  it('keeps a private note apart from a reply', async () => {
    api.addNote.mockRejectedValue(
      refused(409, 'this report cannot take more messages'),
    );
    show(ReportPage);
    fireEvent.click(await screen.findByLabelText(/A private note/));
    fireEvent.change(screen.getByLabelText('Private note'), {
      target: { value: 'Ask security' },
    });
    fireEvent.click(screen.getByText('Save note'));
    expect(await screen.findByText('Note not saved')).toBeInTheDocument();
    expect(
      screen.getByText('This report has reached its limit.'),
    ).toBeInTheDocument();
    expect(api.reply).not.toHaveBeenCalled();
  });

  it('lets someone with a view-only role read but not answer', async () => {
    show(ReportPage, withLevel('read'));
    await screen.findByText('Stock goes missing');
    expect(screen.queryByText('Send reply')).toBeNull();
  });

  it('lets only the owner choose the independent contact', async () => {
    const { unmount } = show(SettingsPage);
    expect(
      screen.getByText('Only the account owner can change these settings.'),
    ).toBeInTheDocument();
    unmount();

    api.saveSettings.mockRejectedValueOnce(
      refused(
        400,
        'the independent contact cannot be the account owner or handle grievances',
      ),
    );
    show(SettingsPage, root);
    const select = await screen.findByLabelText('Who is it?');
    await screen.findByRole('option', { name: 'Ngozi Test' });
    // the owner cannot be independent of themselves
    expect(screen.queryByRole('option', { name: 'Ada Test' })).toBeNull();
    fireEvent.change(select, { target: { value: 'admin-2' } });
    fireEvent.click(screen.getByText('Save'));
    expect(
      await screen.findByText(/Choose someone who does not handle grievances/),
    ).toBeInTheDocument();
    expect(api.saveSettings).toHaveBeenCalledWith({ contact: 'admin-2' });
  });

  it('stays hidden while the switch is off', () => {
    config.setEnv({});
    show(SpeakUpPage);
    expect(api.getReports).not.toHaveBeenCalled();
  });
});
