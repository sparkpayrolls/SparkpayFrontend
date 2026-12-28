import { HttpRepository } from '../repo/http.repo';
import {
  EmployeeLeaveBalances,
  LeaveBalance,
  LeaveCalendar,
  LeaveEnd,
  LeavePayWarning,
  LeavePolicy,
  LeavePolicyEmployee,
  LeavePolicyRules,
  LeavePolicySuggestion,
  LeavePolicyStatusFilter,
  LeaveRequest,
  LeaveRequestPreview,
  RecordLeavePayload,
} from '../types';

/** Employer endpoints for leave (M04). */
export class LeaveModule extends HttpRepository {
  async getPolicies(status: LeavePolicyStatusFilter = 'active') {
    return (
      await this.get<LeavePolicy[]>('/hr/leave/policies', {
        params: { status },
      })
    ).data;
  }

  /** Starting points to review. Nothing is saved until one is added. */
  async getSuggested() {
    return (await this.get<LeavePolicySuggestion[]>(
        '/hr/leave/policies/suggested',
      ))
      .data;
  }

  async createPolicy(policy: LeavePolicyRules) {
    return (await this.post<LeavePolicy>('/hr/leave/policies', policy)).data;
  }

  async updatePolicy(policyId: string, policy: Partial<LeavePolicyRules>) {
    return (
      await this.patch<LeavePolicy>(`/hr/leave/policies/${policyId}`, policy)
    ).data;
  }

  async archivePolicy(policyId: string) {
    return (
      await this.post<LeavePolicy>(`/hr/leave/policies/${policyId}/archive`)
    ).data;
  }

  async restorePolicy(policyId: string) {
    return (
      await this.post<LeavePolicy>(`/hr/leave/policies/${policyId}/restore`)
    ).data;
  }

  /** Only while nothing has used the policy. */
  async deletePolicy(policyId: string) {
    await this.delete(`/hr/leave/policies/${policyId}`);
  }

  async getCoveredEmployees(policyId: string) {
    return (
      await this.get<LeavePolicyEmployee[]>(
        `/hr/leave/policies/${policyId}/employees`,
      )
    ).data;
  }

  async getRequests(params: Record<string, unknown>) {
    return this.get<LeaveRequest[]>('/hr/leave/requests', { params });
  }

  async getRequest(requestId: string) {
    return (await this.get<LeaveRequest>(`/hr/leave/requests/${requestId}`))
      .data;
  }

  /** Days it would use, and what unpaid days cost. Saves nothing. */
  async previewRequest(leave: RecordLeavePayload) {
    return (
      await this.post<LeaveRequestPreview>('/hr/leave/requests/preview', leave)
    ).data;
  }

  /** Where leave from a first day uses up the days left. Saves nothing. */
  async suggestEnd(leave: {
    employeeId: string;
    policyId: string;
    from: string;
    startsMidday: boolean;
  }) {
    return (await this.post<LeaveEnd>('/hr/leave/requests/suggest-end', leave))
      .data;
  }

  async recordLeave(leave: RecordLeavePayload) {
    return (await this.post<LeaveRequest>('/hr/leave/requests', leave)).data;
  }

  async cancelRequest(requestId: string, reason: string) {
    return (
      await this.post<LeaveRequest>(`/hr/leave/requests/${requestId}/cancel`, {
        reason,
      })
    ).data;
  }

  /** Brings pay up to date with unpaid leave. `month` is like 2027-05. */
  async checkPay(month: string) {
    return (await this.post<LeavePayWarning[]>('/hr/leave/pay/check', { month }))
      .data;
  }

  async getCalendar(params: { from: string; to: string }) {
    return (await this.get<LeaveCalendar>('/hr/leave/calendar', { params }))
      .data;
  }

  async getBalances(params: Record<string, unknown>) {
    return this.get<EmployeeLeaveBalances[]>('/hr/leave/balances', { params });
  }

  async exportBalances(params: Record<string, unknown>) {
    return (
      await this.get<{ filename: string; csv: string }>(
        '/hr/leave/balances/export',
        { params },
      )
    ).data;
  }

  async getEmployeeBalances(employeeId: string) {
    return (
      await this.get<LeaveBalance[]>(
        `/hr/leave/employees/${employeeId}/balances`,
      )
    ).data;
  }

  /** Less than 0 takes days away. */
  async adjustBalance(
    employeeId: string,
    policyId: string,
    change: { days: number; reason: string; year: number },
  ) {
    return (
      await this.post<LeaveBalance[]>(
        `/hr/leave/employees/${employeeId}/balances/${policyId}/adjust`,
        change,
      )
    ).data;
  }
}
