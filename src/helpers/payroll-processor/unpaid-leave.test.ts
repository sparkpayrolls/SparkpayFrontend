import { PayrollProcessor } from './payroll-processor';

/**
 * M04-05: unpaid leave comes off salary before pension, NHF and tax. The
 * backend's payroll comparison holds this copy to the server's results.
 */
describe('unpaid leave in the payroll preview', () => {
  const person = (extra = {}) => ({
    id: 'one',
    firstname: 'Ada',
    lastname: 'Test',
    salary: 300_000,
    bonus: [],
    deductions: [],
    ...extra,
  });
  const run = (extra = {}) =>
    PayrollProcessor.process({
      precision: 2,
      month: 'April',
      year: 2027,
      fees: { baseFee: 0, perEmployee: 0, perRemittanceEmployee: 0 },
      statutoryDeductionOptions: {
        pension: { enabled: true, addToCharge: true },
        nhf: { enabled: true, addToCharge: true },
        tax: { enabled: true, addToCharge: true },
      },
      salaryBreakdown: { basic: 50, housing: 30, transport: 20 },
      employees: [person(extra)],
    } as never).employees[0];

  it('takes 3 of 22 days off 300,000 before the rest', () => {
    const after = run({ unpaidLeave: 40_909.09 });
    expect(after.salary).toBe(300_000);
    expect(after.proratedSalary).toBe(259_090.91);
    expect(after.nhf?.amount).toBe(6_477.27);
    expect(after.totalDeductions).toBe(0);
    expect(after.pension?.amount).toBeLessThan(
      run().pension?.amount as number,
    );
    expect(after.tax?.amount).toBeLessThan(run().tax?.amount as number);
  });

  it('changes nothing without it, and stops at nothing', () => {
    expect(run({ unpaidLeave: undefined })).toEqual(run());
    expect(run({ unpaidLeave: 0 })).toEqual(run());
    expect(run({ unpaidLeave: 400_000 }).proratedSalary).toBe(0);
  });
});
