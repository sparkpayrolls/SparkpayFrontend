import { LeavePayProblem } from 'src/api/types';

/** What HR should know, and do, about unpaid leave in pay (M04-05). */
export const LEAVE_PAY_PROBLEMS: Record<LeavePayProblem, string> = {
  payroll_started:
    'This leave changed after a payroll had taken it off. Check their pay, and put it right yourself in the next payroll.',
  payroll_waiting:
    'A payroll that is not paid yet still takes this leave off. To pay them in full, reject that payroll and make it again.',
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
