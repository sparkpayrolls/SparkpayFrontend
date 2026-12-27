import { HttpRepository } from '../repo/http.repo';
import {
  ChecklistOverview,
  Exit,
  ExitOwnerInput,
  ExitPerson,
  ExitReason,
  ExitTask,
  ExitTemplate,
  ExitTemplateInput,
} from '../types';

/** Employer endpoints for exit checklists (M07-03). */
export class ExitModule extends HttpRepository {
  getTemplates(params: Record<string, unknown>) {
    return this.get<ExitTemplate[]>('/hr/exit-templates', { params });
  }

  async getTemplate(templateId: string) {
    return (await this.get<ExitTemplate>(`/hr/exit-templates/${templateId}`))
      .data;
  }

  /** Adds a template, or changes the one with this ID. */
  async saveTemplate(template: ExitTemplateInput, templateId?: string) {
    const { data } = templateId
      ? await this.put<ExitTemplate>(
          `/hr/exit-templates/${templateId}`,
          template,
        )
      : await this.post<ExitTemplate>('/hr/exit-templates', template);

    return data;
  }

  async removeTemplate(templateId: string) {
    await this.delete(`/hr/exit-templates/${templateId}`);
  }

  /** Administrators who can be named on a step. */
  async getPeople() {
    return (await this.get<ExitPerson[]>('/hr/exits/people')).data;
  }

  /** Counts, and the late steps, oldest first (M07-12). */
  async getOverview() {
    return (
      await this.get<ChecklistOverview<ExitTask['owner']>>('/hr/exits/overview')
    ).data;
  }

  getExits(params: Record<string, unknown>) {
    return this.get<Exit[]>('/hr/exits', { params });
  }

  async getExit(id: string) {
    return (await this.get<Exit>(`/hr/exits/${id}`)).data;
  }

  async start(input: {
    employeeId: string;
    templateId: string;
    reason: ExitReason;
    /** YYYY-MM-DD */
    lastDay: string;
  }) {
    return (await this.post<Exit>('/hr/exits', input)).data;
  }

  async change(id: string, change: { reason: ExitReason; lastDay: string }) {
    return (await this.patch<Exit>(`/hr/exits/${id}`, change)).data;
  }

  /** Only the person named on the step may do this. */
  async confirm(id: string, taskId: string, done: boolean) {
    const { data } = await this.post<Exit>(
      `/hr/exits/${id}/tasks/${taskId}/done`,
      { done },
    );

    return data;
  }

  async giveTo(id: string, taskId: string, owner: ExitOwnerInput) {
    const { data } = await this.put<Exit>(
      `/hr/exits/${id}/tasks/${taskId}/owner`,
      owner,
    );

    return data;
  }

  async cancel(id: string) {
    await this.delete(`/hr/exits/${id}`);
  }
}
