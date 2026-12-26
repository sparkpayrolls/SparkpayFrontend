import { HttpRepository } from '../repo/http.repo';
import { CreateUploadRequestsInput, UploadRequest } from '../types';

/** Documents HR has asked employees to upload (M06-09). */
export class UploadRequestModule extends HttpRepository {
  getRequests(params: Record<string, unknown>) {
    return this.get<UploadRequest[]>('/hr/upload-requests', { params });
  }

  /** One request for each person. Returns how many were asked. */
  async create(input: CreateUploadRequestsInput) {
    const { data } = await this.post<{ count: number }>(
      '/hr/upload-requests',
      input,
    );

    return data.count;
  }

  /** A link to the file. It stops working after a few minutes. */
  async getLink(requestId: string) {
    const { data } = await this.get<{ url: string }>(
      `/hr/upload-requests/${requestId}/link`,
    );

    return data.url;
  }

  async remind(requestId: string) {
    await this.post(`/hr/upload-requests/${requestId}/remind`);
  }

  async removeRequest(requestId: string) {
    await this.delete(`/hr/upload-requests/${requestId}`);
  }
}
