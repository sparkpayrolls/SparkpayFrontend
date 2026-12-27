import { HttpRepository } from '../repo/http.repo';
import {
  LoanPeriod,
  StaffLoan,
  StaffLoanChange,
  StaffLoanDetails,
  StaffLoanEntry,
  StaffLoanImportResult,
  StaffLoanImportRow,
  StaffLoanMonth,
  StaffLoanOutstanding,
  StaffLoanSummary,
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

  private async change(id: string, action: string, body?: object) {
    const { data } = await this.post<StaffLoanChange>(
      `${BASE}/${id}/${action}`,
      body,
    );

    return data;
  }
}
