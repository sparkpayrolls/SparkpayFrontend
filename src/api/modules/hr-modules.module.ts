import { HttpRepository } from '../repo/http.repo';
import { HrModules } from '../types';

/** Which HR modules the employer's own company can open (B-04). */
export class HrModulesModule extends HttpRepository {
  async getOpenModules() {
    return (await this.get<HrModules>('/hr/features')).data;
  }
}
