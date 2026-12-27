import { HttpRepository } from '../repo/http.repo';

/** Whether an employee is in the staff directory (M11-01). */
export class DirectoryModule extends HttpRepository {
  async getSetting(employeeId: string) {
    const { data } = await this.get<{ hidden: boolean }>(
      `/hr/directory/${employeeId}`,
    );

    return data;
  }

  async setHidden(employeeId: string, hidden: boolean) {
    const { data } = await this.put<{ hidden: boolean }>(
      `/hr/directory/${employeeId}`,
      { hidden },
    );

    return data;
  }
}
