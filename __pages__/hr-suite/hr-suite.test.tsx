import { fireEvent, screen, waitFor } from '@testing-library/react';
import { useRouter } from 'next/router';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import {
  Administrator,
  HrModules,
  HrSuiteRequest,
  User,
} from 'src/api/types';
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

  const answer = (extra: Partial<HrSuiteRequest> = {}) => ({
    requestedAt: null,
    features: [],
    prices: [],
    ...extra,
  });

  it('asks for the features that are ticked, with a note', async () => {
    getSuiteRequest.mockResolvedValue(answer());
    requestSuite.mockResolvedValue(
      answer({
        requestedAt: '2026-12-27T09:00:00.000Z',
        features: ['askHr', 'speakUp'],
      }),
    );
    show({});
    expect(screen.getByText('Coming soon')).toBeInTheDocument();
    fireEvent.click(await screen.findByLabelText('Ask for Ask HR'));
    fireEvent.click(screen.getByLabelText('Ask for Speak Up'));
    expect(screen.getByText('You ticked Ask HR and Speak Up.')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Anything we should know/), {
      target: { value: ' We start in May ' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Ask for these features' }),
    );

    expect(
      await screen.findByText(
        /^You asked for Ask HR and Speak Up\. We will email everyone who asked/,
      ),
    ).toBeInTheDocument();
    expect(requestSuite).toHaveBeenCalledWith({
      features: ['askHr', 'speakUp'],
      note: 'We start in May',
    });
    expect(screen.getAllByText('Asked for on December 27, 2026')).toHaveLength(
      2,
    );
    expect(
      screen.queryByRole('button', { name: 'Ask for these features' }),
    ).toBeNull();
  });

  it('needs a tick first, and says the price comes before the charge', async () => {
    getSuiteRequest.mockResolvedValue(answer());
    show({});
    fireEvent.click(
      await screen.findByRole('button', { name: 'Ask for these features' }),
    );
    expect(
      screen.getByText('Tick at least one feature first.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/tell you the price before you are charged/),
    ).toBeInTheDocument();
    // only a bill with a day to take it speaks of the wallet
    expect(screen.queryByText(/wallet/i)).toBeNull();
    expect(requestSuite).not.toHaveBeenCalled();
  });

  it('can add more while a request waits', async () => {
    getSuiteRequest.mockResolvedValue(
      answer({
        requestedAt: '2026-12-20T09:00:00.000Z',
        features: ['askHr'],
      }),
    );
    show({});
    expect(
      await screen.findByText('Asked for on December 20, 2026'),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText('Ask for Ask HR')).toBeNull();
    fireEvent.click(screen.getByLabelText('Ask for Speak Up'));
    requestSuite.mockResolvedValue(
      answer({
        requestedAt: '2026-12-20T09:00:00.000Z',
        features: ['askHr', 'speakUp'],
      }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Ask for these features' }),
    );
    await screen.findByText(/^You asked for Speak Up\./);
    expect(requestSuite).toHaveBeenCalledWith({
      features: ['speakUp'],
      note: undefined,
    });
  });

  it('covers Onboarding and Leaving with one tick, and says so', async () => {
    config.setEnv({
      NEXT_PUBLIC_FEATURE_ONBOARDING: 'true',
      NEXT_PUBLIC_FEATURE_EXITS: 'true',
    });
    getSuiteRequest.mockResolvedValue(answer());
    show({});

    expect(
      await screen.findByLabelText('Ask for Onboarding and Leaving'),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('checkbox')).toHaveLength(1);
    expect(
      screen.getByText(
        'One feature: Onboarding and Leaving are switched on together.',
      ),
    ).toBeInTheDocument();
  });

  it('shows the agreed price beside what is on, and nothing to ask for', async () => {
    getSuiteRequest.mockResolvedValue(
      answer({
        prices: [
          { feature: 'askHr', priceLabel: '₦200.00 per employee per month' },
        ],
      }),
    );
    show({ askHr: true, speakUp: true });

    expect(
      await screen.findByText('₦200.00 per employee per month'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open Ask HR' })).toHaveAttribute(
      'href',
      '/ask-hr',
    );
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(
      screen.queryByRole('button', { name: 'Ask for these features' }),
    ).toBeNull();
  });

  it('shows a price that is still to start under the one of now', async () => {
    const now = '₦200.00 per employee per month';
    getSuiteRequest.mockResolvedValue(
      answer({
        prices: [
          {
            feature: 'askHr',
            priceLabel: now,
            // midnight in Nigeria
            next: {
              priceLabel: '₦400.00 per employee per month',
              from: '2027-01-31T23:00:00.000Z',
            },
          },
          // an older server leaves `next` out
          { feature: 'speakUp', priceLabel: now },
        ],
      }),
    );
    show({ askHr: true, speakUp: true });

    expect(
      await screen.findByText(
        '₦400.00 per employee per month from 1 February 2027',
      ),
    ).toBeInTheDocument();
    expect(screen.getAllByText(now)).toHaveLength(2);
    expect(screen.getAllByText(/per month from/)).toHaveLength(1);
  });

  it('says when one was switched on in the meantime', async () => {
    getSuiteRequest.mockResolvedValue(answer());
    requestSuite.mockRejectedValue(
      HttpError.parse({
        isAxiosError: true,
        response: {
          status: 422,
          data: {
            message: 'Validation failed',
            errors: { features: 'Ask HR is already switched on for you.' },
          },
        },
      } as never),
    );
    show({});
    fireEvent.click(await screen.findByLabelText('Ask for Ask HR'));
    fireEvent.click(
      screen.getByRole('button', { name: 'Ask for these features' }),
    );
    expect(
      await screen.findByText(/already switched on\. Refresh the page/),
    ).toBeInTheDocument();
  });

  it('keeps the ticks when the request did not go', async () => {
    getSuiteRequest.mockRejectedValue(new Error('Network Error'));
    requestSuite.mockRejectedValue(
      HttpError.parse({
        isAxiosError: true,
        response: { status: 500, data: { message: 'E11000' } },
      } as never),
    );
    show({ askHr: true });
    fireEvent.click(await screen.findByLabelText('Ask for Speak Up'));
    fireEvent.click(
      screen.getByRole('button', { name: 'Ask for these features' }),
    );
    expect(await screen.findByText('Request not sent')).toBeInTheDocument();
    expect(screen.getByLabelText('Ask for Speak Up')).toBeChecked();
  });

  describe('with an older server, which takes no choice', () => {
    it('asks for all of it', async () => {
      requestSuite.mockResolvedValue({
        requestedAt: '2026-12-26T09:00:00.000Z',
      });
      show({});
      fireEvent.click(
        await screen.findByRole('button', { name: 'Request access' }),
      );

      expect(
        await screen.findByText(/You asked for access on December 26, 2026/),
      ).toBeInTheDocument();
      expect(screen.queryByRole('checkbox')).toBeNull();
      expect(screen.getAllByText('Not switched on')).toHaveLength(2);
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

    it('only lists it for a company that has everything', async () => {
      show({ askHr: true, speakUp: true });
      await waitFor(() => expect(getSuiteRequest).toHaveBeenCalled());
      expect(
        screen.getByRole('link', { name: 'Open Speak Up' }),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole('button', { name: 'Request access' }),
      ).toBeNull();
    });
  });
});
