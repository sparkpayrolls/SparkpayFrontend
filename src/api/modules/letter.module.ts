import { HttpRepository } from '../repo/http.repo';
import {
  Letter,
  LetterDetails,
  LetterHistory,
  LetterPerson,
  LetterTemplate,
  LetterTemplateInput,
  LetterTemplateOptions,
  SendLetterInput,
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

  /** Who can sign for the company (M06-06). */
  async getSignatories() {
    const { data } = await this.get<LetterPerson[]>('/hr/letters/signatories');

    return data;
  }

  async getHistory(letterId: string) {
    const { data } = await this.get<LetterHistory>(
      `/hr/letters/${letterId}/history`,
    );

    return data;
  }

  async send(letterId: string, input: SendLetterInput) {
    const { data } = await this.post<LetterDetails>(
      `/hr/letters/${letterId}/send`,
      input,
    );

    return data;
  }

  /** The actions that need nothing more than the letter. */
  async act(letterId: string, action: 'remind' | 'cancel' | 'resend-email') {
    const { data } = await this.post<LetterDetails>(
      `/hr/letters/${letterId}/${action}`,
      {},
    );

    return data;
  }

  /** Cancels this version and answers with the next one, as a draft. */
  async replace(letterId: string, file?: { filename: string; data: string }) {
    const { data } = await this.post<LetterDetails>(
      `/hr/letters/${letterId}/replace`,
      file || {},
    );

    return data;
  }

  async removeLetter(letterId: string) {
    await this.delete(`/hr/letters/${letterId}`);
  }
}
