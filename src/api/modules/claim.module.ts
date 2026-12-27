import { HttpRepository } from '../repo/http.repo';
import {
  ClaimBasis,
  ClaimReport,
  ClaimSettings,
  ClaimType,
  ClaimTypeInput,
  CompanyHoliday,
  EmployeeClaim,
  EmployeeClaimDetails,
  ExpenseCategory,
  ExpenseCategoryInput,
} from '../types';

/** Employer endpoints for claims (M03). */
export class ClaimModule extends HttpRepository {
  /** Claims employees sent, newest first (M03-04). */
  getClaims(params: Record<string, unknown>) {
    return this.get<EmployeeClaim[]>('/hr/claims', { params });
  }

  async getClaim(claimId: string) {
    const { data } = await this.get<EmployeeClaimDetails>(
      `/hr/claims/${claimId}`,
    );

    return data;
  }

  /** Approved claims by department; `month` is YYYY-MM (M03-05). */
  async getReport(month: string) {
    const { data } = await this.get<ClaimReport>('/hr/claims/report', {
      params: { month },
    });

    return data;
  }

  /** A link that expires after a few minutes. */
  async getReceiptLink(fileId: string) {
    const { data } = await this.get<{ url: string }>(
      `/hr/files/${fileId}/link`,
    );

    return data.url;
  }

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

  /** Active and archived ones, active first (M03-02). */
  async getCategories() {
    const { data } = await this.get<ExpenseCategory[]>(
      '/hr/claims/categories',
      { params: { status: 'all' } },
    );

    return data;
  }

  async addCategory(category: ExpenseCategoryInput) {
    const { data } = await this.post<ExpenseCategory>(
      '/hr/claims/categories',
      category,
    );

    return data;
  }

  async updateCategory(
    categoryId: string,
    changes: Partial<ExpenseCategoryInput>,
  ) {
    const { data } = await this.patch<ExpenseCategory>(
      `/hr/claims/categories/${categoryId}`,
      changes,
    );

    return data;
  }

  async setCategoryArchived(categoryId: string, archived: boolean) {
    const { data } = await this.post<ExpenseCategory>(
      `/hr/claims/categories/${categoryId}/${archived ? 'archive' : 'restore'}`,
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
