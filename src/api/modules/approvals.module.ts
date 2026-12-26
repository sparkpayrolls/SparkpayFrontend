import { HttpRepository } from '../repo/http.repo';
import { ApprovalRequest } from '../types';

/** Employer endpoints for the Approvals inbox (F-04). */
export class ApprovalsModule extends HttpRepository {
  getRequests(params: Record<string, unknown>) {
    return this.get<ApprovalRequest[]>('/hr/approvals', { params });
  }

  async getRequest(requestId: string) {
    const { data } = await this.get<ApprovalRequest>(
      `/hr/approvals/${requestId}`,
    );

    return data;
  }

  async approve(requestId: string, comment?: string) {
    const { data } = await this.post<ApprovalRequest>(
      `/hr/approvals/${requestId}/approve`,
      comment ? { comment } : {},
    );

    return data;
  }

  /** A reason is required: the employee is told why. */
  async reject(requestId: string, comment: string) {
    const { data } = await this.post<ApprovalRequest>(
      `/hr/approvals/${requestId}/reject`,
      { comment },
    );

    return data;
  }
}
