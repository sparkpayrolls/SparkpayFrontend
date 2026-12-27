import { HttpRepository } from '../repo/http.repo';
import {
  FingerprintCheck,
  Letter,
  LetterBatch,
  LetterCounts,
  LetterDetails,
  LetterHistory,
  LetterPerson,
  LetterSignature,
  LetterTemplate,
  LetterTemplateInput,
  LetterTemplateOptions,
  OfferCandidate,
  SendLetterInput,
  SendManyInput,
  SigningCode,
  StartOfferInput,
  UploadLetterInput,
} from '../types';

/** Employer endpoints for letter templates and letters (M06-05). */
export class LetterModule extends HttpRepository {
  getTemplates(params: Record<string, unknown>) {
    return this.get<LetterTemplate[]>('/hr/letter-templates', { params });
  }

  /** Templates for an ordinary letter: a reference is not one (M07-04). */
  async getForLetters() {
    const { data } = await this.getTemplates({ limit: 100 });

    return data.filter(({ kind }) => kind !== 'reference');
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

  /** An offer to someone who is not an employee yet (M07-05). */
  async startOffer(offer: StartOfferInput) {
    const { data } = await this.post<LetterDetails>('/hr/offers', offer);

    return data;
  }

  async saveCandidate(letterId: string, candidate: OfferCandidate) {
    const { data } = await this.put<LetterDetails>(
      `/hr/offers/${letterId}/candidate`,
      candidate,
    );

    return data;
  }

  /** Adds the candidate as an employee and invites them, once. */
  async hire(letterId: string) {
    const { data } = await this.post<LetterDetails>(
      `/hr/offers/${letterId}/hire`,
      {},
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

  /** Who signed, when and how, as a separate PDF (M06-07). */
  async getCertificate(letterId: string) {
    const file = await this.get(`/hr/letters/${letterId}/certificate`, {
      responseType: 'blob',
    });

    return file as unknown as Blob;
  }

  async checkCopy(letterId: string, data: string) {
    const { data: result } = await this.post<FingerprintCheck>(
      `/hr/letters/${letterId}/check`,
      { data },
    );

    return result;
  }

  /** Emails you a one-time code (M06-04). The answer never holds it. */
  async sendSigningCode(letterId: string) {
    const { data } = await this.post<SigningCode>(
      `/hr/letters/${letterId}/signing-code`,
      {},
    );

    return data;
  }

  async sign(letterId: string, { code, ...signature }: LetterSignature) {
    const { data } = await this.post<LetterDetails>(
      `/hr/letters/${letterId}/sign`,
      { ...signature, signingCode: code },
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

  /** One letter for each person, from the same template (M06-08). */
  async sendMany(input: SendManyInput) {
    const { data } = await this.post<LetterBatch>('/hr/letter-batches', input);

    return data;
  }

  getBatches(params: Record<string, unknown>) {
    return this.get<LetterBatch[]>('/hr/letter-batches', { params });
  }

  async getBatch(batchId: string) {
    const { data } = await this.get<LetterBatch>(
      `/hr/letter-batches/${batchId}`,
    );

    return data;
  }

  /** Sends only what was not sent. */
  async retryBatch(batchId: string) {
    const { data } = await this.post<LetterBatch>(
      `/hr/letter-batches/${batchId}/retry`,
      {},
    );

    return data;
  }

  async getCounts() {
    const { data } = await this.get<LetterCounts>('/hr/letter-report');

    return data;
  }

  async exportReport(what: 'letters' | 'policies') {
    const { data } = await this.get<{ filename: string; csv: string }>(
      `/hr/letter-report/${what}`,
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
