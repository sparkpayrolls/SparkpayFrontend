import { HttpRepository } from '../repo/http.repo';
import { HrBill, HrModules, HrSuiteRequest } from '../types';

/** Which HR modules the employer's own company can open (B-04). */
export class HrModulesModule extends HttpRepository {
  async getOpenModules() {
    return (await this.get<HrModules>('/hr/features')).data;
  }

  async getSuiteRequest() {
    return (await this.get<HrSuiteRequest>('/hr/suite-request')).data;
  }

  /**
   * Asks SparkPay to switch features on, or adds them to what is waiting. Safe
   * to send twice. With nothing chosen it asks for the whole HR Suite.
   */
  async requestSuite(ask: { features?: string[]; note?: string } = {}) {
    return (await this.post<HrSuiteRequest>('/hr/suite-request', ask)).data;
  }

  /** The company's own bills, newest first. For people who can see payroll. */
  async getBills() {
    return (await this.get<HrBill[]>('/hr/bills')).data;
  }
}
