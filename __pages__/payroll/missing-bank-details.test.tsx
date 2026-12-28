import { screen, waitFor } from '@testing-library/react';
import { $api } from 'src/api';
import { Administrator, PayrollStatus } from 'src/api/types';
import { MissingBankDetails } from '@/components/Payroll/missing-bank-details.component';
import { renderWithStore } from '../../test/render-with-store';

jest.mock('src/api', () => ({
  $api: { employee: { getWithoutBankDetails: jest.fn() } },
}));

const load = $api.employee.getWithoutBankDetails as jest.Mock;
const person = (id: string, firstname: string) => ({
  id,
  firstname,
  lastname: 'Obi',
});
const show = (
  employeeIds: string[],
  status?: PayrollStatus,
  groups = ['Payroll', 'Employee'],
) =>
  renderWithStore(
    <MissingBankDetails employeeIds={employeeIds} status={status} />,
    {
      administrator: ({
        id: 'a1',
        isRoot: false,
        role: {
          name: 'HR',
          permissions: groups.map((group) => ({ group, level: 'read' })),
        },
      } as unknown) as Administrator,
    },
  );

describe('people in a payroll with no bank details', () => {
  beforeEach(() => load.mockReset());

  it('names only the people in this payroll, before it is made', async () => {
    load.mockResolvedValue([person('1', 'Ada'), person('2', 'Bola')]);
    show(['1', '3']);

    expect(
      await screen.findByText(/1 person has no bank details/),
    ).toHaveTextContent('Your wallet is still charged for them.');
    expect(screen.getByRole('link', { name: 'Ada Obi' })).toHaveAttribute(
      'href',
      '/employees/1',
    );
    expect(screen.queryByText('Bola Obi')).toBeNull();
  });

  it('shows five names, and no link to someone who cannot open it', async () => {
    const ids = ['1', '2', '3', '4', '5', '6', '7'];
    load.mockResolvedValue(ids.map((id) => person(id, `P${id}`)));
    show(ids, 'processing', ['Payroll']);

    expect(await screen.findByText(/7 people have/)).toBeInTheDocument();
    expect(screen.getAllByText(/^P\d Obi$/)).toHaveLength(5);
    expect(screen.getByText('and 2 more')).toBeInTheDocument();
    expect(screen.queryByRole('link')).toBeNull();
  });

  it.each([
    ['processing', 'paid automatically. Do not create this payroll again.'],
    ['pending', 'before this payroll runs'],
    ['pending-approval', 'before this payroll runs'],
    ['paused', 'before this payroll runs'],
  ])('says what is true for a %s payroll', async (status, words) => {
    load.mockResolvedValue([person('1', 'Ada')]);
    show(['1'], status as PayrollStatus);
    expect(await screen.findByText(/no bank details/)).toHaveTextContent(words);
  });

  it.each([
    ['it was rejected', () => load.mockResolvedValue([person('1', 'Ada')]), 'rejected'],
    ['it is completed', () => load.mockResolvedValue([person('1', 'Ada')]), 'completed'],
    ['everyone can be paid', () => load.mockResolvedValue([]), 'pending'],
    ['it cannot be checked', () => load.mockRejectedValue(new Error('404')), 'pending'],
  ])('shows nothing when %s', async (_name, answer, status) => {
    answer();
    show(['1'], status as PayrollStatus);
    await waitFor(() => expect(load).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(screen.queryByText(/no bank details/)).toBeNull();
  });
});
