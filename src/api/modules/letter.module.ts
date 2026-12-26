import { HttpRepository } from '../repo/http.repo';
import {
  Letter,
  LetterDetails,
  LetterTemplate,
  LetterTemplateInput,
  LetterTemplateOptions,
  UploadLetterInput,
} from '../types';

/** Employer endpoints for letter templates and letters (M06-05). */
export class LetterModule extends HttpRepository {
  getTemplates(params: Record<string, unknown>) {
    return this.get<LetterTemplate[]>('/hr/letter-templates', { params });
  }

  async getOptions() {
    const { data } = await this.get<LetterTemplateOptions>(
      '/hr/letter-templates/options',
    );

    return data;
  }

  async getTemplate(templateId: string) {
    const { data } = await this.get<LetterTemplate>(
      `/hr/letter-templates/${templateId}`,
    );

    return data;
  }

  /** Adds a template, or changes the one with this ID. */
  async saveTemplate(template: LetterTemplateInput, templateId?: string) {
    const { data } = templateId
      ? await this.put<LetterTemplate>(
          `/hr/letter-templates/${templateId}`,
          template,
        )
      : await this.post<LetterTemplate>('/hr/letter-templates', template);

    return data;
  }

  async removeTemplate(templateId: string) {
    await this.delete(`/hr/letter-templates/${templateId}`);
  }

  getLetters(params: Record<string, unknown>) {
    return this.get<Letter[]>('/hr/letters', { params });
  }

  async getLetter(letterId: string) {
    const { data } = await this.get<LetterDetails>(`/hr/letters/${letterId}`);

    return data;
  }

  async start(letter: { employeeId: string; templateId: string }) {
    const { data } = await this.post<LetterDetails>('/hr/letters', letter);

    return data;
  }

  async upload(letter: UploadLetterInput) {
    const { data } = await this.post<LetterDetails>(
      '/hr/letters/upload',
      letter,
    );

    return data;
  }

  async saveLetter(
    letterId: string,
    change: Partial<Pick<LetterDetails, 'title' | 'blocks'>>,
  ) {
    const { data } = await this.patch<LetterDetails>(
      `/hr/letters/${letterId}`,
      change,
    );

    return data;
  }

  /** The answer is the file itself, not JSON. */
  async getPdf(letterId: string) {
    const file = await this.get(`/hr/letters/${letterId}/pdf`, {
      responseType: 'blob',
    });

    return file as unknown as Blob;
  }

  async removeLetter(letterId: string) {
    await this.delete(`/hr/letters/${letterId}`);
  }
}
