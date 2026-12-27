import { HttpRepository } from '../repo/http.repo';
import { ApprovalRequest, BankChange } from '../types';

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

  /** The accounts behind a bank change request (M01-06), masked. */
  async getBankChange(changeId: string) {
    const { data } = await this.get<BankChange>(
      `/hr/bank-changes/${changeId}`,
    );

    return data;
  }

  /** Stops an approved change before its 24 hours are over. */
  async stopBankChange(changeId: string, reason: string) {
    const { data } = await this.post<BankChange>(
      `/hr/bank-changes/${changeId}/cancel`,
      { reason },
    );

    return data;
  }
}
