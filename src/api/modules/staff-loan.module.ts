import { HttpRepository } from '../repo/http.repo';
import {
  LoanPeriod,
  StaffLoan,
  StaffLoanAgreement,
  StaffLoanChange,
  StaffLoanDetails,
  StaffLoanEntry,
  StaffLoanImportResult,
  StaffLoanImportRow,
  StaffLoanMonth,
  StaffLoanOutstanding,
  StaffLoanPayout,
  StaffLoanPolicy,
  StaffLoanReview,
  StaffLoanSummary,
  StaffLoanTerms,
} from '../types';

const BASE = '/hr/staff-loans';

/** Employer endpoints for staff loans (M16). Amounts are in kobo. */
export class StaffLoanModule extends HttpRepository {
  getLoans(params: Record<string, unknown>) {
    return this.get<StaffLoan[]>(BASE, { params });
  }

  async getSummary() {
    return (await this.get<StaffLoanSummary>(`${BASE}/summary`)).data;
  }

  /** False while a loan agreement cannot be sent to sign. */
  async canSign() {
    return (await this.get<{ available: boolean }>(`${BASE}/signing`)).data
      .available;
  }

  /** What a loan paid from the SparkPay wallet costs. Null when it is not. */
  async walletFee(): Promise<number | null> {
    const { data } = await this.get<{
      paysFromWallet?: boolean;
      feeKobo?: number;
    }>(`${BASE}/signing`);

    return data.paysFromWallet ? data.feeKobo ?? 0 : null;
  }

  /** Every loan, one line each. */
  async exportLoans() {
    const { data } = await this.get<{ filename: string; csv: string }>(
      `${BASE}/export`,
    );

    return data;
  }

  async getLoan(id: string) {
    return (await this.get<StaffLoanDetails>(`${BASE}/${id}`)).data;
  }

  async getEntries(id: string) {
    const { data } = await this.get<StaffLoanEntry[]>(`${BASE}/${id}/entries`, {
      params: { limit: 100 },
    });

    return data;
  }

  async getMonths(id: string) {
    return (await this.get<StaffLoanMonth[]>(`${BASE}/${id}/repayments`)).data;
  }

  async pause(id: string, note?: string) {
    return this.change(id, 'pause', { note });
  }

  async resume(id: string) {
    return this.change(id, 'resume');
  }

  async skip(id: string, period: LoanPeriod) {
    return this.change(id, 'skips', period);
  }

  async undoSkip(id: string, period: LoanPeriod) {
    return this.change(id, 'skips/undo', period);
  }

  /** The same `requestId` twice records one payment. */
  async repayEarly(
    id: string,
    payment: {
      amountKobo: number;
      paidOn: string;
      method: string;
      reference?: string;
      requestId: string;
    },
  ) {
    return this.change(id, 'early-repayments', payment);
  }

  async writeOff(id: string, reason: string) {
    return this.change(id, 'write-off', { reason });
  }

  /** Nothing changes until the employee signs. */
  async proposeTerms(id: string, terms: { instalmentKobo: number }) {
    await this.put(`${BASE}/${id}/terms`, terms);
  }

  async cancelTerms(id: string) {
    await this.delete(`${BASE}/${id}/terms`);
  }

  /** With `check`, looks for problems and saves nothing. */
  async importLoans(rows: StaffLoanImportRow[], check: boolean) {
    const { data } = await this.post<StaffLoanImportResult[]>(
      `${BASE}/import`,
      { rows, check },
    );

    return data;
  }

  async getOutstanding(employeeId: string) {
    const { data } = await this.get<StaffLoanOutstanding>(
      `${BASE}/employees/${employeeId}/outstanding`,
    );

    return data;
  }

  // ------------------------------------------ asking, deciding, paying out

  async getPolicy() {
    return (await this.get<StaffLoanPolicy>(`${BASE}/policy`)).data;
  }

  async savePolicy(policy: StaffLoanPolicy) {
    return (await this.put<StaffLoanPolicy>(`${BASE}/policy`, policy)).data;
  }

  async createLoan(
    loan: StaffLoanTerms & { employeeId: string; reason?: string },
  ) {
    return (await this.post<StaffLoan>(BASE, loan)).data;
  }

  /** Only while the loan is requested. */
  async getReview(id: string) {
    return (await this.get<StaffLoanReview>(`${BASE}/${id}/review`)).data;
  }

  async setRequestTerms(id: string, terms: StaffLoanTerms) {
    await this.put(`${BASE}/${id}/request`, terms);
  }

  /**
   * `termsVersion` is that of the terms on the screen, so nobody approves
   * terms that changed. An older server refuses the field and never gives one.
   */
  async approve(id: string, termsVersion?: number) {
    const { data } = await this.post<StaffLoan>(`${BASE}/${id}/decision`, {
      approve: true,
      ...(termsVersion === undefined ? {} : { termsVersion }),
    });

    return data;
  }

  /** The employee sees the comment. */
  async decline(id: string, comment: string) {
    const { data } = await this.post<StaffLoan>(`${BASE}/${id}/decision`, {
      approve: false,
      comment,
    });

    return data;
  }

  async cancel(id: string, note?: string) {
    await this.post(`${BASE}/${id}/cancel`, { note });
  }

  /** The agreement, or new terms. Pressing twice sends one. */
  async sendAgreement(id: string) {
    const { data } = await this.post<StaffLoanAgreement>(
      `${BASE}/${id}/agreement`,
      {},
    );

    return data;
  }

  async getPayout(id: string) {
    return (await this.get<StaffLoanPayout>(`${BASE}/${id}/payout`)).data;
  }

  async payFromWallet(id: string) {
    return (
      await this.post<StaffLoanPayout>(`${BASE}/${id}/payout`, {
        method: 'wallet',
      })
    ).data;
  }

  async payInPayroll(id: string) {
    await this.post(`${BASE}/${id}/payout`, { method: 'next_payroll' });
  }

  async paidOutside(
    id: string,
    payment: { paidOn: string; outsideMethod: string; reference?: string },
  ) {
    await this.post(`${BASE}/${id}/payout`, { method: 'outside', ...payment });
  }

  async cancelPayout(id: string) {
    await this.post(`${BASE}/${id}/payout/cancel`, {});
  }

  private async change(id: string, action: string, body?: object) {
    const { data } = await this.post<StaffLoanChange>(
      `${BASE}/${id}/${action}`,
      body,
    );

    return data;
  }
}
