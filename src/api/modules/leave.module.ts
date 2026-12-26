import { HttpRepository } from '../repo/http.repo';
import {
  LeavePolicy,
  LeavePolicyEmployee,
  LeavePolicyRules,
  LeavePolicyStatusFilter,
} from '../types';

/** Employer endpoints for leave policies (M04-01). */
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
    return (await this.get<LeavePolicyRules[]>('/hr/leave/policies/suggested'))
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
}
