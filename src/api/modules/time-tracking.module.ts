import { HttpRepository } from '../repo/http.repo';
import {
  TimeProject,
  TimeProjectInput,
  TimeSettings,
  TimeSettingsInput,
} from '../types';

/** Employer endpoints for the time tracker (M05-07). */
export class TimeTrackingModule extends HttpRepository {
  /** Every project, archived ones last. */
  async getProjects() {
    return (await this.get<TimeProject[]>('/hr/time-projects')).data;
  }

  async addProject(project: TimeProjectInput) {
    return (await this.post<TimeProject>('/hr/time-projects', project)).data;
  }

  /** Only what is sent is changed. */
  async updateProject(
    projectId: string,
    changes: Partial<TimeProjectInput> & { archived?: boolean },
  ) {
    const { data } = await this.patch<TimeProject>(
      `/hr/time-projects/${projectId}`,
      changes,
    );

    return data;
  }

  async getSettings() {
    return (await this.get<TimeSettings>('/hr/time-settings')).data;
  }

  async saveSettings(settings: TimeSettingsInput) {
    const { data } = await this.put<TimeSettings>(
      '/hr/time-settings',
      settings,
    );

    return data;
  }
}
