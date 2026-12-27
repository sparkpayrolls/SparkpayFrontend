import { HttpRepository } from '../repo/http.repo';
import {
  ClaimBasis,
  ClaimSettings,
  ClaimType,
  ClaimTypeInput,
  CompanyHoliday,
} from '../types';

/** Employer endpoints for claims (M03). */
export class ClaimModule extends HttpRepository {
  async getSettings() {
    return (await this.get<ClaimSettings>('/hr/claims/settings')).data;
  }

  async saveSettings(settings: { monthlyHours: number }) {
    const { data } = await this.put<ClaimSettings>(
      '/hr/claims/settings',
      settings,
    );

    return data;
  }

  /** Active and archived ones, active first. */
  async getTypes() {
    const { data } = await this.get<ClaimType[]>('/hr/claims/types', {
      params: { status: 'all' },
    });

    return data;
  }

  async addType(type: ClaimTypeInput & { basis: ClaimBasis }) {
    return (await this.post<ClaimType>('/hr/claims/types', type)).data;
  }

  /** Only what is sent is changed. */
  async updateType(typeId: string, changes: Partial<ClaimTypeInput>) {
    const { data } = await this.patch<ClaimType>(
      `/hr/claims/types/${typeId}`,
      changes,
    );

    return data;
  }

  async setTypeArchived(typeId: string, archived: boolean) {
    const { data } = await this.post<ClaimType>(
      `/hr/claims/types/${typeId}/${archived ? 'archive' : 'restore'}`,
      {},
    );

    return data;
  }

  /** The company's own public holidays (F-08b) in one year. */
  async getHolidays(year: number) {
    const { data } = await this.get<CompanyHoliday[]>('/hr/holidays', {
      params: { year },
    });

    return data;
  }

  async addHoliday(holiday: { date: string; name: string }) {
    return (await this.post<CompanyHoliday>('/hr/holidays', holiday)).data;
  }

  async removeHoliday(holidayId: string) {
    await this.delete(`/hr/holidays/${holidayId}`);
  }
}
