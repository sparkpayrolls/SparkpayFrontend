import { HttpRepository } from '../repo/http.repo';
import {
  HrDocument,
  HrDocumentDetails,
  HrDocumentPerson,
  ShareHrDocumentInput,
} from '../types';

/** Employer endpoints for letters and policies (M06-03). */
export class HrDocumentModule extends HttpRepository {
  getDocuments(params: Record<string, unknown>) {
    return this.get<HrDocument[]>('/hr/documents', { params });
  }

  async getDocument(documentId: string) {
    const { data } = await this.get<HrDocumentDetails>(
      `/hr/documents/${documentId}`,
    );

    return data;
  }

  getPeople(documentId: string, params: Record<string, unknown>) {
    return this.get<HrDocumentPerson[]>(`/hr/documents/${documentId}/people`, {
      params,
    });
  }

  async share(document: ShareHrDocumentInput) {
    const { data } = await this.post<HrDocument>('/hr/documents', document);

    return data;
  }

  /** A link to the file. It stops working after a few minutes. */
  async getLink(documentId: string) {
    const { data } = await this.get<{ url: string }>(
      `/hr/documents/${documentId}/link`,
    );

    return data.url;
  }

  async remind(documentId: string) {
    const { data } = await this.post<{ outstanding: number }>(
      `/hr/documents/${documentId}/remind`,
    );

    return data.outstanding;
  }

  async removeDocument(documentId: string) {
    await this.delete(`/hr/documents/${documentId}`);
  }
}
