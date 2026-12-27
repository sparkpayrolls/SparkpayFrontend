import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { Exit, FinalPay, FinalPayStatement } from 'src/api/types';
import { confirmation } from '../Modals/ConfirmationModal.component';
import { FinalPayCard } from './final-pay-card.component';
import { BLOCK_WORDS, NOTE_WORDS } from './final-pay.helpers';

jest.mock('../Modals/ConfirmationModal.component', () => ({
  confirmation: jest.fn(),
}));

const exit = {
  id: 'exit-1',
  employee: { id: 'e', name: 'Efe Tester' },
  reason: 'termination',
  lastDay: '2026-07-15',
} as Exit;
const part = {
  kind: 'part_month',
  days: null,
  amountKobo: 0,
  fullAmountKobo: 0,
  monthDays: { from: 1, to: 15 },
} as const;
const leave = {
  kind: 'unused_leave',
  days: 3,
  amountKobo: 4_500_000,
  fullAmountKobo: 4_500_000,
} as const;
const draft: FinalPay = {
  status: 'draft',
  period: { month: 'July', year: 2026 },
  lastDay: '2026-07-15',
  dailyRateKobo: 1_500_000,
  lines: [part],
  totals: {
    salaryKobo: 15_000_000,
    extrasKobo: 4_500_000,
    taxKobo: 1_000_000,
    otherStatutoryKobo: 500_000,
    deductionsKobo: 0,
    netKobo: 18_000_000,
    limitKobo: 6_000_000,
  },
  blocked: null,
  notes: [],
  paidAt: null,
};
const statement: FinalPayStatement = {
  state: 'waiting_for_payroll',
  figures: null,
  request: null,
};
const refusal = (status: number, message = 'no') =>
  HttpError.parse({
    isAxiosError: true,
    response: { status, data: { message } },
  });
const show = (pay: FinalPay, more = {}) => {
  jest.spyOn($api.exit, 'getFinalPay').mockResolvedValue(pay);
  render(<FinalPayCard exit={exit} canWrite {...more} />);
};
const type = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

beforeEach(() => {
  (confirmation as jest.Mock).mockReset().mockResolvedValue(true);
  jest.spyOn($api.exit, 'getStatement').mockResolvedValue(statement);
});
afterEach(() => jest.restoreAllMocks());

it('works out what was typed, then adds exactly that', async () => {
  const preview = jest
    .spyOn($api.exit, 'previewFinalPay')
    .mockResolvedValue({ ...draft, lines: [part, leave] });
  const confirm = jest
    .spyOn($api.exit, 'confirmFinalPay')
    .mockResolvedValue({ ...draft, status: 'confirmed', lines: [part, leave] });
  show(draft);
  await screen.findByText('Work out final pay');
  expect(screen.getByText(/Do not deactivate them until/)).toBeTruthy();

  type(/Unused leave/, '3');
  // figures for other days are gone, so they cannot be added
  expect(screen.queryByText('Add to payroll')).toBeNull();
  type(/Severance/, '500000.50');
  fireEvent.click(screen.getByText('Work out final pay'));
  fireEvent.click(await screen.findByText('Add to payroll'));

  await screen.findByText('In payroll');
  const input = {
    unusedLeaveDays: 3,
    noticeDaysPaid: 0,
    noticeDaysOwed: 0,
    severanceKobo: 50_000_050,
  };
  expect(preview).toHaveBeenCalledWith('exit-1', input);
  expect(confirm).toHaveBeenCalledWith('exit-1', input, 18_000_000);
  expect(screen.getByText('₦ 180,000.00')).toBeTruthy();
  expect(screen.getByText(/the part month too, take final pay out/)).toBeTruthy();
});

it('asks nothing of the server until the days make sense', async () => {
  const preview = jest.spyOn($api.exit, 'previewFinalPay');
  show(draft);
  await screen.findByText('Work out final pay');
  type(/Unused leave/, '1.3');
  type(/Notice they did not work/, '5');
  fireEvent.click(screen.getByText('Work out final pay'));

  expect(screen.getByText('Enter whole or half days.')).toBeTruthy();
  expect(screen.getByText('Confirm this, or take the days out.')).toBeTruthy();
  expect(preview).not.toHaveBeenCalled();
});

it('offers severance and paid notice only where the reason allows', async () => {
  show(draft, { exit: { ...exit, reason: 'resignation' } });
  await screen.findByText('Work out final pay');
  expect(screen.queryByLabelText(/Severance/)).toBeNull();
  expect(screen.queryByLabelText(/Notice you pay/)).toBeNull();
});

it.each(Object.entries(BLOCK_WORDS))(
  'says why it cannot be added: %s',
  async (blocked, words) => {
    show({ ...draft, blocked: blocked as FinalPay['blocked'] });
    expect(await screen.findByText(words)).toBeTruthy();
    expect(
      screen.getByText('Add to payroll').closest('button')?.disabled,
    ).toBe(true);
  },
);

it('explains every note, and never shows a missed line as an amount', async () => {
  show({
    ...draft,
    status: 'confirmed',
    lines: [part, { ...leave, missed: true }],
    notes: Object.keys(NOTE_WORDS) as FinalPay['notes'],
  });
  await screen.findByText('Not in payroll');
  Object.values(NOTE_WORDS).forEach((words) =>
    expect(screen.getByText(words)).toBeTruthy(),
  );
  // nor in a total
  expect(screen.queryByText('₦ 45,000.00')).toBeNull();
  expect(screen.queryByText('Net pay')).toBeNull();
});

it('says in plain words that the pay has changed', async () => {
  jest
    .spyOn($api.exit, 'confirmFinalPay')
    .mockRejectedValue(
      refusal(
        409,
        'the pay has changed since you looked. Check the new figures',
      ),
    );
  show(draft);
  fireEvent.click(await screen.findByText('Add to payroll'));

  expect(await screen.findByText('Final pay not added')).toBeTruthy();
  expect(
    screen.getByText(
      'Their pay has changed since you looked. Work out final pay again.',
    ),
  ).toBeTruthy();
  expect(screen.queryByText('Add to payroll')).toBeNull();
});

it('takes it out only after a clear yes', async () => {
  const undo = jest.spyOn($api.exit, 'undoFinalPay').mockResolvedValue();
  show({ ...draft, status: 'confirmed' });
  (confirmation as jest.Mock).mockResolvedValueOnce(false);
  fireEvent.click(await screen.findByText('Take final pay out'));
  await waitFor(() => expect(confirmation).toHaveBeenCalledTimes(1));
  expect(undo).not.toHaveBeenCalled();

  jest.spyOn($api.exit, 'getFinalPay').mockResolvedValue(draft);
  fireEvent.click(screen.getByText('Take final pay out'));
  expect(await screen.findByText('Not added')).toBeTruthy();
  expect(undo).toHaveBeenCalledWith('exit-1');
});

it('is not there while final pay is switched off', async () => {
  const get = jest
    .spyOn($api.exit, 'getFinalPay')
    .mockRejectedValue(refusal(404));
  const { container } = render(<FinalPayCard exit={exit} canWrite />);
  await waitFor(() => expect(get).toHaveBeenCalled());
  await waitFor(() => expect(container.innerHTML).toBe(''));
});

describe('the statement', () => {
  const paid: FinalPay = {
    ...draft,
    status: 'paid',
    paidAt: '2026-07-31T10:00:00.000Z',
  };
  const ready: FinalPayStatement = {
    state: 'ready',
    figures: {
      payments: [
        {
          payDate: '2026-07-31T10:00:00.000Z',
          lines: [{ label: 'Salary', detail: null, amountKobo: 14_000_000 }],
          netKobo: 14_000_000,
        },
      ],
      netKobo: 14_000_000,
      notPaid: [{ label: 'Severance pay', detail: null, amountKobo: 900_000 }],
    },
    request: null,
  };

  it('keeps what was not paid apart, and is sent by a person', async () => {
    jest.spyOn($api.exit, 'getStatement').mockResolvedValue(ready);
    const send = jest.spyOn($api.exit, 'sendStatement').mockResolvedValue({
      ...ready,
      state: 'sent',
      request: {
        letterId: 'letter-1',
        status: 'awaiting_company',
        signBy: null,
        companySignedAt: null,
        leaverSignedAt: null,
      },
    });
    show(paid);
    const missed = await screen.findByRole('region', { name: 'Not paid' });
    expect(missed.textContent).toContain('Severance pay');
    expect(
      screen.getByRole('region', { name: 'What payroll paid' }).textContent,
    ).not.toContain('Severance');
    // no more lines can be taken out
    expect(screen.queryByText('Take final pay out')).toBeNull();

    fireEvent.click(screen.getByText('Send to sign'));
    const sign = await screen.findByText('Sign it for the company');
    expect(sign.getAttribute('href')).toBe('/employees/letters/letter-1');
    expect(send).toHaveBeenCalledWith('exit-1');
  });

  it('cannot be sent before payroll has paid', async () => {
    show({ ...draft, status: 'confirmed' });
    expect(await screen.findByText(/once payroll has paid/)).toBeTruthy();
    expect(screen.queryByText('Send to sign')).toBeNull();
    expect(screen.queryByText('Open statement')).toBeNull();
  });
});
