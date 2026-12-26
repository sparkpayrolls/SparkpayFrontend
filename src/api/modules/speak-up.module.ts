import { HttpRepository } from '../repo/http.repo';
import {
  SpeakUpReport,
  SpeakUpReportDetails,
  SpeakUpReplyInput,
  SpeakUpSettings,
} from '../types';

/** Employer endpoints for anonymous reports (M12-02). */
export class SpeakUpModule extends HttpRepository {
  getReports(params: Record<string, unknown>) {
    return this.get<SpeakUpReport[]>('/hr/speak-up', { params });
  }

  async getReport(reportId: string) {
    const { data } = await this.get<SpeakUpReportDetails>(
      `/hr/speak-up/${reportId}`,
    );

    return data;
  }

  async reply(reportId: string, reply: SpeakUpReplyInput) {
    const { data } = await this.post<SpeakUpReportDetails>(
      `/hr/speak-up/${reportId}/reply`,
      reply,
    );

    return data;
  }

  async addNote(reportId: string, note: string) {
    const { data } = await this.post<SpeakUpReportDetails>(
      `/hr/speak-up/${reportId}/notes`,
      { note },
    );

    return data;
  }

  async getSettings() {
    return (await this.get<SpeakUpSettings>('/hr/speak-up/settings')).data;
  }

  async saveSettings(settings: SpeakUpSettings) {
    const { data } = await this.put<SpeakUpSettings>(
      '/hr/speak-up/settings',
      settings,
    );

    return data;
  }
}
