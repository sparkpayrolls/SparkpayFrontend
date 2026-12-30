import { HttpRepository } from '../repo/http.repo';
import {
  EmployeeTimesheet,
  LiveTimers,
  OvertimeSettings,
  OvertimeSettingsInput,
  OvertimeWeek,
  TimeProject,
  TimeProjectInput,
  TimeReport,
  TimeSettings,
  TimeSettingsInput,
  TimesheetWeek,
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

  /** Everyone's week (M05-09): the one `date` falls in, or this week. */
  async getTimesheets(date?: string) {
    const { data } = await this.get<TimesheetWeek>('/hr/timesheets', {
      params: date ? { date } : {},
    });

    return data;
  }

  async getTimesheet(timesheetId: string) {
    const { data } = await this.get<EmployeeTimesheet>(
      `/hr/timesheets/${timesheetId}`,
    );

    return data;
  }

  async reopenTimesheet(timesheetId: string, reason: string) {
    const { data } = await this.post<EmployeeTimesheet>(
      `/hr/timesheets/${timesheetId}/reopen`,
      { reason },
    );

    return data;
  }

  /** Everyone with a timer that is on (M05-10). */
  async getLive() {
    return (await this.get<LiveTimers>('/hr/time-report/live')).data;
  }

  /** Both days are included. */
  async getReport(from: string, to: string) {
    const { data } = await this.get<TimeReport>('/hr/time-report', {
      params: { from, to },
    });

    return data;
  }

  async exportReport(from: string, to: string) {
    const { data } = await this.get<{ filename: string; csv: string }>(
      '/hr/time-report/export',
      { params: { from, to } },
    );

    return data;
  }

  /** M05-11: a 404 means overtime from time is not available. */
  async getOvertimeSettings() {
    return (await this.get<OvertimeSettings>('/hr/time-settings/overtime'))
      .data;
  }

  async saveOvertimeSettings(settings: OvertimeSettingsInput) {
    const {
      enabled,
      normalHours,
      workingDayTypeId,
      restDayTypeId,
      holidayTypeId,
    } = settings;

    return (
      await this.put<OvertimeSettings>('/hr/time-settings/overtime', {
        enabled,
        normalHours,
        workingDayTypeId,
        restDayTypeId,
        holidayTypeId,
      })
    ).data;
  }

  /** The week's extra hours, day by day, and the claims they made. */
  async getTimesheetOvertime(timesheetId: string) {
    return (
      await this.get<OvertimeWeek>(`/hr/timesheets/${timesheetId}/overtime`)
    ).data;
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
