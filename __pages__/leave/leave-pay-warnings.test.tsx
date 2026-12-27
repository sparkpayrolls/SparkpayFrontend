import { render, screen, waitFor } from '@testing-library/react';
import { LeavePayWarnings } from '@/components/Leave/leave-pay-warnings.component';
import { $api } from 'src/api';
import { useProcessorData } from 'src/helpers/hooks/use-create-payroll-page-logic.hook';

jest.mock('src/api', () => ({
  $api: {
    leave: { checkPay: jest.fn() },
    payroll: { getPayrollProcessorData: jest.fn() },
  },
}));
jest.mock('@/components/Modals/EditPayrollEmployeeModal.component', () => ({
  EditPayrollEmployeeModal: () => null,
}));

const person = {
  id: 'employee-1',
  firstname: 'Tobi',
  lastname: 'Test',
  netSalary: 1000,
};
const props = {
  problems: [],
  onUnpaidLeave: ['employee-1'],
  people: [person],
  cycles: 1,
  changed: [],
};

describe('Unpaid leave to check before payroll (M04-05)', () => {
  it('says nothing when all is well, or nobody has unpaid leave', () => {
    const { rerender } = render(<LeavePayWarnings {...props} />);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    rerender(
      <LeavePayWarnings
        {...props}
        onUnpaidLeave={[]}
        people={[{ ...person, netSalary: -5 }]}
        cycles={2}
        changed={['employee-1']}
      />,
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('warns about pay below zero once, not twice', () => {
    render(
      <LeavePayWarnings
        {...props}
        people={[{ ...person, netSalary: -5 }]}
        problems={[
          {
            requestId: 'leave-1',
            employee: { id: 'employee-1', firstname: 'Tobi', lastname: 'Test' },
            problem: 'below_zero',
          },
        ]}
      />,
    );
    expect(screen.getAllByText(/^Tobi Test: Their other/)).toHaveLength(1);
  });

  it('warns about parts, and pay changed on the page', () => {
    render(<LeavePayWarnings {...props} cycles={2} changed={['employee-1']} />);
    expect(
      screen.getByText(/whole unpaid leave of Tobi Test/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Tobi Test: you changed their pay here/),
    ).toBeInTheDocument();
  });

  it('leaves out people who are not in this payroll', () => {
    render(
      <LeavePayWarnings
        {...props}
        people={[{ ...person, netSalary: -5, excludeFromTotals: true }]}
      />,
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('Payroll figures', () => {
  const checkPay = $api.leave.checkPay as jest.Mock;
  const getData = $api.payroll.getPayrollProcessorData as jest.Mock;
  const month = { proRateMonth: 'May', year: 2027, isReady: true };

  let shown: ReturnType<typeof useProcessorData>;
  const Figures = () => {
    shown = useProcessorData(month);

    return null;
  };

  beforeEach(() => {
    jest.clearAllMocks();
    getData.mockResolvedValue({ employees: [] });
  });

  it('are loaded after leave is up to date', async () => {
    const problem = {
      requestId: 'leave-1',
      employee: null,
      problem: 'not_saved',
    };
    checkPay.mockImplementation(async () => {
      expect(getData).not.toHaveBeenCalled();

      return [problem];
    });
    render(<Figures />);
    await waitFor(() => expect(shown.processorData).toBeTruthy());
    expect(checkPay).toHaveBeenCalledWith('2027-05');
    expect(shown.leaveProblems).toEqual([problem]);
  });

  it('still load when leave cannot be checked', async () => {
    checkPay.mockRejectedValue(new Error('404'));
    render(<Figures />);
    await waitFor(() => expect(shown.processorData).toBeTruthy());
    expect(shown.leaveProblems).toEqual([]);
  });
});
