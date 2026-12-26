import { HttpRepository } from '../repo/http.repo';
import {
  EmploymentProfile,
  EmploymentProfileImportReport,
  EmploymentProfileInput,
} from '../types';

/** Employer endpoints for employment profiles (F-03). */
export class EmploymentProfileModule extends HttpRepository {
  getProfiles(params: Record<string, unknown>) {
    return this.get<EmploymentProfile[]>('/hr/employment-profiles', {
      params,
    });
  }

  async getProfile(profileId: string) {
    const { data } = await this.get<EmploymentProfile>(
      `/hr/employment-profiles/${profileId}`,
    );

    return data;
  }

  async createProfile(
    employeeId: string,
    profile: EmploymentProfileInput,
  ) {
    const { data } = await this.post<EmploymentProfile>(
      '/hr/employment-profiles',
      { employeeId, ...profile },
    );

    return data;
  }

  async updateProfile(profileId: string, profile: EmploymentProfileInput) {
    const { data } = await this.patch<EmploymentProfile>(
      `/hr/employment-profiles/${profileId}`,
      profile,
    );

    return data;
  }

  async removeProfile(profileId: string) {
    await this.delete(`/hr/employment-profiles/${profileId}`);
  }

  /** Checks every row; saves nothing unless every row is valid. */
  async importProfiles(csv: string, dryRun: boolean) {
    const { data } = await this.post<EmploymentProfileImportReport>(
      '/hr/employment-profiles/import',
      { csv, dryRun },
    );

    return data;
  }
}
