import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import NiceModal from '@ebay/nice-modal-react';
import { useRouter } from 'next/router';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { Administrator, Probation, User } from 'src/api/types';
import { config } from 'src/helpers/config';
import { DecideProbationForm } from '@/components/Onboarding/decide-probation-modal.component';
import ProbationPage from '../../pages/employees/onboarding/probation';
import { renderWithStore } from '../../test/render-with-store';

jest.mock('src/api', () => ({
  $api: {
    onboarding: {
      getProbations: jest.fn(),
      decideProbation: jest.fn(),
      getProbationSettings: jest.fn(),
      saveProbationSettings: jest.fn(),
    },
    letter: { getTemplates: jest.fn() },
  },
}));
jest.mock('next/router', () => ({ useRouter: jest.fn() }));

const api = $api.onboarding as unknown as Record<string, jest.Mock>;
const user = {
  id: 'user-1',
  firstname: 'Hana',
  lastname: 'Test',
  emailVerified: true,
} as User;
const administrator = (level: string) =>
  ({
    id: 'admin-1',
    isRoot: false,
    user,
    role: { name: 'HR', permissions: [{ group: 'Employee', level }] },
  }) as unknown as Administrator;

const row: Probation = {
  id: 'probation-1',
  person: { id: 'e1', firstname: 'Tobi', lastname: 'Test' },
  manager: { id: 'e2', firstname: 'Bisi', lastname: 'Boss' },
  endsOn: '2090-06-03',
  status: 'active',
  extensions: [],
  recommendation: {
    outcome: 'extend',
    extendTo: '2090-08-03',
    note: 'Needs more time',
    by: null,
    at: '2090-05-20T08:00:00.000Z',
  },
  decidedAt: null,
  letter: null,
  canDecide: true,
};

const show = (level = 'write') => {
  (useRouter as jest.Mock).mockReturnValue({
    pathname: '/employees/onboarding/probation',
    asPath: '/employees/onboarding/probation',
    query: {},
    push: jest.fn(),
    replace: jest.fn(),
    events: { on: jest.fn(), off: jest.fn() },
  });

  return renderWithStore(<ProbationPage />, {
    user,
    administrator: administrator(level),
  });
};
const press = (name: string) =>
  fireEvent.click(screen.getByRole('button', { name }));

describe('Probation (M07-08)', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    config.setEnv({
      NEXT_PUBLIC_FEATURE_ONBOARDING: 'true',
      NEXT_PUBLIC_FEATURE_DOCUMENTS: 'true',
    });
    api.getProbations.mockResolvedValue({ data: [row] });
    api.getProbationSettings.mockResolvedValue({ months: 3 });
    ($api.letter.getTemplates as jest.Mock).mockResolvedValue({
      data: [{ id: 'template-1', name: 'Confirmation letter' }],
    });
  });
  afterEach(() => config.setEnv({}));

  it('lists who is on probation, and who is late', async () => {
    api.getProbations.mockResolvedValue({
      data: [
        row,
        {
          ...row,
          id: 'late',
          person: { id: 'e3', firstname: 'Ola', lastname: 'Late' },
          manager: null,
          endsOn: '2020-01-01',
          recommendation: null,
        },
      ],
    });
    show();
    const cells = async (name: string) =>
      within((await screen.findByText(name)).closest('tr') as HTMLElement);
    const tobi = await cells('Tobi Test');
    expect(tobi.getByText('Extend to August 3, 2090')).toBeInTheDocument();
    expect(tobi.getByText('On probation')).toBeInTheDocument();
    const ola = await cells('Ola Late');
    expect(ola.getByText('Decision late')).toBeInTheDocument();
    expect(ola.getByText('No line manager')).toBeInTheDocument();

    press('Decided');
    await waitFor(() =>
      expect(api.getProbations).toHaveBeenLastCalledWith({
        status: 'decided',
        page: 1,
        limit: 20,
      }),
    );
  });

  it('gives no way to decide your own, or without access', async () => {
    api.getProbations.mockResolvedValue({
      data: [{ ...row, canDecide: false, recommendation: null }],
    });
    const { unmount } = show();
    expect(
      await screen.findByText('Someone else decides yours'),
    ).toBeInTheDocument();
    expect(screen.getByText('Not shown')).toBeInTheDocument();
    unmount();

    api.getProbations.mockResolvedValue({ data: [row] });
    show('read');
    await screen.findByText('Tobi Test');
    expect(screen.queryByText('Decide')).not.toBeInTheDocument();
    expect(screen.queryByText('Edit')).not.toBeInTheDocument();
  });

  it('opens the form from the list, then loads the list again', async () => {
    const opened = jest.spyOn(NiceModal, 'show').mockResolvedValue(row);
    show();
    fireEvent.click(await screen.findByText('Decide'));
    await waitFor(() => expect(api.getProbations).toHaveBeenCalledTimes(2));
    expect(opened).toHaveBeenCalledWith(expect.anything(), { probation: row });
  });

  it('needs a later date and a reason to extend', async () => {
    const onDone = jest.fn();
    api.decideProbation.mockResolvedValue(row);
    renderWithStore(<DecideProbationForm probation={row} onDone={onDone} />, {
      user,
    });
    expect(screen.getByText('Needs more time')).toBeInTheDocument();
    press('Save decision');
    expect(screen.getByText('Choose one.')).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Extend probation'));
    fireEvent.change(screen.getByLabelText('New review date'), {
      target: { value: '2090-06-03' },
    });
    press('Save decision');
    expect(screen.getByText(/Choose a day after today/)).toBeInTheDocument();
    expect(screen.getByText('Say why it is extended.')).toBeInTheDocument();
    expect(api.decideProbation).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('New review date'), {
      target: { value: '2090-07-03' },
    });
    fireEvent.change(screen.getByLabelText(/Reason \(the employee/), {
      target: { value: ' More training ' },
    });
    press('Save decision');
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(api.decideProbation).toHaveBeenCalledWith('probation-1', {
      outcome: 'extend',
      extendTo: '2090-07-03',
      reason: 'More training',
    });
  });

  it('confirms with a letter, and says what ending does not do', async () => {
    api.decideProbation.mockRejectedValue(
      HttpError.parse({
        isAxiosError: true,
        response: {
          status: 409,
          data: { message: 'this probation was already decided' },
        },
      } as never),
    );
    renderWithStore(
      <DecideProbationForm probation={row} onDone={jest.fn()} />,
      {
        user,
      },
    );
    fireEvent.click(screen.getByLabelText('End employment'));
    expect(screen.getByText(/We do not message them/)).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Confirm them in the job'));
    await screen.findByRole('option', { name: 'Confirmation letter' });
    fireEvent.change(screen.getByLabelText(/Letter \(optional\)/), {
      target: { value: 'template-1' },
    });
    press('Save decision');
    expect(
      await screen.findByText(/Someone has already decided this/),
    ).toBeInTheDocument();
    expect(api.decideProbation).toHaveBeenCalledWith('probation-1', {
      outcome: 'confirm',
      templateId: 'template-1',
    });
  });

  it('saves the length, or none', async () => {
    api.saveProbationSettings.mockResolvedValue({ months: null });
    show();
    fireEvent.click(
      await screen.findByRole('button', { name: 'Edit length of probation' }),
    );
    const box = screen.getByLabelText('Months');
    expect(box).toHaveValue('3');
    fireEvent.change(box, { target: { value: '30' } });
    press('Save length');
    expect(screen.getByText(/months from 1 to 24/)).toBeInTheDocument();
    expect(api.saveProbationSettings).not.toHaveBeenCalled();
    fireEvent.change(box, { target: { value: '' } });
    press('Save length');
    await waitFor(() =>
      expect(api.saveProbationSettings).toHaveBeenCalledWith({ months: null }),
    );
    expect(await screen.findByText('No probation')).toBeInTheDocument();
  });

  it('is off without the switch', () => {
    config.setEnv({});
    show();
    expect(api.getProbations).not.toHaveBeenCalled();
  });
});
