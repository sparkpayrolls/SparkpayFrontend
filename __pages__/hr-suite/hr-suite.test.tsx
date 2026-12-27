import { fireEvent, screen } from '@testing-library/react';
import { useRouter } from 'next/router';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { Administrator, HrModules, User } from 'src/api/types';
import { config } from 'src/helpers/config';
import { OpenModules } from 'src/helpers/hr-modules';
import HrSuitePage from '../../pages/hr-suite';
import { renderWithStore } from '../../test/render-with-store';

jest.mock('src/api', () => ({
  $api: { hrModules: { getSuiteRequest: jest.fn(), requestSuite: jest.fn() } },
}));
jest.mock('next/router', () => ({ useRouter: jest.fn() }));

const getSuiteRequest = $api.hrModules.getSuiteRequest as jest.Mock;
const requestSuite = $api.hrModules.requestSuite as jest.Mock;
const show = (open: HrModules | null) =>
  renderWithStore(
    <OpenModules.Provider value={open}>
      <HrSuitePage />
    </OpenModules.Provider>,
    {
      user: { id: 'u1', firstname: 'Ada', emailVerified: true } as User,
      administrator: {
        id: 'a1',
        isRoot: false,
        role: {
          name: 'HR',
          permissions: [{ group: 'Employee', level: 'read' }],
        },
      } as unknown as Administrator,
    },
  );

describe('HR Suite', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    localStorage.clear();
    config.setEnv({
      NEXT_PUBLIC_FEATURE_ASK_HR: 'true',
      NEXT_PUBLIC_FEATURE_SPEAK_UP: 'true',
    });
    (useRouter as jest.Mock).mockReturnValue({
      pathname: '/hr-suite',
      asPath: '/hr-suite',
      query: {},
      replace: jest.fn(),
    });
    getSuiteRequest.mockResolvedValue({ requestedAt: null });
  });
  afterEach(() => config.setEnv({}));

  it('says what is in it, and asks for access', async () => {
    requestSuite.mockResolvedValue({ requestedAt: '2026-12-26T09:00:00.000Z' });
    show({});
    expect(screen.getByRole('heading', { name: 'Ask HR' })).toBeInTheDocument();
    expect(screen.getAllByText('Not switched on')).toHaveLength(2);
    expect(screen.getByText('Coming soon')).toBeInTheDocument();
    fireEvent.click(
      await screen.findByRole('button', { name: 'Request access' }),
    );

    expect(
      await screen.findByText(/You asked for access on December 26, 2026/),
    ).toBeInTheDocument();
    expect(requestSuite).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: 'Request access' })).toBeNull();
  });

  it('shows a request a colleague already made', async () => {
    getSuiteRequest.mockResolvedValue({
      requestedAt: '2026-12-20T09:00:00.000Z',
    });
    show({});
    expect(
      await screen.findByText(/You asked for access on December 20, 2026/),
    ).toBeInTheDocument();
  });

  it('explains a request that did not go, and can send it again', async () => {
    getSuiteRequest.mockRejectedValue(new Error('Network Error'));
    requestSuite.mockRejectedValue(
      HttpError.parse({
        isAxiosError: true,
        response: { status: 500, data: { message: 'E11000' } },
      } as never),
    );
    show({ askHr: true });
    fireEvent.click(
      await screen.findByRole('button', { name: 'Request access' }),
    );
    expect(await screen.findByText('Request not sent')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Request access' }),
    ).toBeEnabled();
  });

  it('only lists it for a company that has everything', () => {
    show({ askHr: true, speakUp: true });
    expect(screen.getByRole('link', { name: 'Open Ask HR' })).toHaveAttribute(
      'href',
      '/ask-hr',
    );
    expect(getSuiteRequest).not.toHaveBeenCalled();
  });
});
