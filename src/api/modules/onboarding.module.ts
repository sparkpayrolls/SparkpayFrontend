import { HttpRepository } from '../repo/http.repo';
import {
  CheckInSettings,
  Onboarding,
  OnboardingCheckIns,
  OnboardingFirstDay,
  OnboardingTemplate,
  OnboardingTemplateInput,
} from '../types';

/** Employer endpoints for onboarding checklists (M07-01). */
export class OnboardingModule extends HttpRepository {
  getTemplates(params: Record<string, unknown>) {
    return this.get<OnboardingTemplate[]>('/hr/onboarding-templates', {
      params,
    });
  }

  async getTemplate(templateId: string) {
    const { data } = await this.get<OnboardingTemplate>(
      `/hr/onboarding-templates/${templateId}`,
    );

    return data;
  }

  /** Adds a template, or changes the one with this ID. */
  async saveTemplate(template: OnboardingTemplateInput, templateId?: string) {
    const { data } = templateId
      ? await this.put<OnboardingTemplate>(
          `/hr/onboarding-templates/${templateId}`,
          template,
        )
      : await this.post<OnboardingTemplate>(
          '/hr/onboarding-templates',
          template,
        );

    return data;
  }

  async removeTemplate(templateId: string) {
    await this.delete(`/hr/onboarding-templates/${templateId}`);
  }

  getChecklists(params: Record<string, unknown>) {
    return this.get<Onboarding[]>('/hr/onboarding', { params });
  }

  async getChecklist(id: string) {
    return (await this.get<Onboarding>(`/hr/onboarding/${id}`)).data;
  }

  async start(input: {
    employeeId: string;
    templateId: string;
    /** YYYY-MM-DD */
    startDate: string;
  }) {
    return (await this.post<Onboarding>('/hr/onboarding', input)).data;
  }

  async change(
    id: string,
    change: { startDate: string; firstDay: Partial<OnboardingFirstDay> },
  ) {
    return (await this.patch<Onboarding>(`/hr/onboarding/${id}`, change)).data;
  }

  async mark(id: string, taskId: string, done: boolean) {
    const { data } = await this.post<Onboarding>(
      `/hr/onboarding/${id}/tasks/${taskId}/done`,
      { done },
    );

    return data;
  }

  async remove(id: string) {
    await this.delete(`/hr/onboarding/${id}`);
  }

  async getCheckIns(id: string) {
    const { data } = await this.get<OnboardingCheckIns>(
      `/hr/onboarding/${id}/check-ins`,
    );

    return data;
  }

  async getCheckInSettings() {
    return (await this.get<CheckInSettings>('/hr/check-in-settings')).data;
  }

  async saveCheckInSettings(settings: CheckInSettings) {
    const { data } = await this.put<CheckInSettings>(
      '/hr/check-in-settings',
      settings,
    );

    return data;
  }
}
