import { render, screen, waitFor } from '@testing-library/react';
import { $api } from 'src/api';
import { MissingBankDetails } from '@/components/Payroll/missing-bank-details.component';

jest.mock('src/api', () => ({
  $api: { employee: { getWithoutBankDetails: jest.fn() } },
}));

const load = $api.employee.getWithoutBankDetails as jest.Mock;
const person = (id: string, firstname: string) => ({
  id,
  firstname,
  lastname: 'Obi',
});

describe('people in a payroll with no bank details', () => {
  beforeEach(() => load.mockReset());

  it('names only the people in this payroll, before it is made', async () => {
    load.mockResolvedValue([person('1', 'Ada'), person('2', 'Bola')]);
    render(<MissingBankDetails employeeIds={['1', '3']} />);

    expect(await screen.findByText(/1 person has no bank details/)).toHaveTextContent(
      'Your wallet is still charged for them.',
    );
    expect(screen.getByRole('link', { name: 'Ada Obi' })).toHaveAttribute(
      'href',
      '/employees/1',
    );
    expect(screen.queryByText('Bola Obi')).toBeNull();
  });

  it('says they are paid by themselves once it is made', async () => {
    load.mockResolvedValue(
      ['1', '2', '3', '4', '5', '6', '7'].map((id) => person(id, `P${id}`)),
    );
    render(
      <MissingBankDetails
        isMade
        employeeIds={['1', '2', '3', '4', '5', '6', '7']}
      />,
    );

    expect(await screen.findByText(/7 people have/)).toHaveTextContent(
      'paid automatically. Do not create this payroll again.',
    );
    expect(screen.getAllByRole('link')).toHaveLength(5);
    expect(screen.getByText('and 2 more')).toBeInTheDocument();
  });

  it.each([
    ['everyone can be paid', () => load.mockResolvedValue([])],
    ['it cannot be checked', () => load.mockRejectedValue(new Error('404'))],
  ])('shows nothing when %s', async (_name, answer) => {
    answer();
    const { container } = render(<MissingBankDetails employeeIds={['1']} />);
    await waitFor(() => expect(load).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });
});
