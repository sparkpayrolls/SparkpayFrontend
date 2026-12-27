import { LeavePayProblem } from 'src/api/types';

/** What HR should know, and do, about unpaid leave in pay (M04-05). */
export const LEAVE_PAY_PROBLEMS: Record<LeavePayProblem, string> = {
  payroll_started:
    'A payroll took more off for this leave than it costs now. Check their pay, and put it right yourself in the next payroll.',
  payroll_waiting:
    'A payroll takes too much off for this leave, or is still being made. SparkPay looks again every hour. If this is still here later and that payroll is not paid yet, reject that payroll and make it again.',
  in_two_payrolls:
    'Two payrolls for the same month both take this leave off. Reject the one that is not needed. If both are paid already, put it right yourself in the next payroll.',
  left_out:
    'The payroll for this month was made without them, so this leave is not taken off yet. It comes off if you pay them for that month in another payroll. If you paid them another way, take it off yourself.',
  paid_in_parts:
    'Payroll is paid in parts, so SparkPay does not take this leave off. Check their pay, and take it off yourself.',
  not_all_taken:
    'This leave is too much for the next 12 months of pay, or for their pay up to their last day. SparkPay takes off what it can. Agree with them how the rest is paid back.',
  below_zero:
    'Their other deductions are more than the pay that is left. Take a deduction out, or move it to another month, before you run payroll.',
  outside_paid_days:
    'Some of these days are after their last day, or outside the part of the month they are paid for. Nothing comes off their pay for those days. If they are staying, cancel their exit.',
  not_saved:
    'Payroll is not up to date with this leave yet. SparkPay tries again every hour. Check it before you run payroll.',
};
