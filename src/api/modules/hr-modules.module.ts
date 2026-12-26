import { HttpRepository } from '../repo/http.repo';
import { HrModules, HrSuiteRequest } from '../types';

/** Which HR modules the employer's own company can open (B-04). */
export class HrModulesModule extends HttpRepository {
  async getOpenModules() {
    return (await this.get<HrModules>('/hr/features')).data;
  }

  async getSuiteRequest() {
    return (await this.get<HrSuiteRequest>('/hr/suite-request')).data;
  }

  /** Asks SparkPay to switch the HR Suite on. Safe to send twice. */
  async requestSuite() {
    return (await this.post<HrSuiteRequest>('/hr/suite-request')).data;
  }
}
