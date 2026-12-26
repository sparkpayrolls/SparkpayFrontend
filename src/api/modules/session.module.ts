import { HttpRepository } from '../repo/http.repo';
import { Workspaces } from '../types';

export class SessionModule extends HttpRepository {
  /** The companies this person manages and the jobs they hold (L-01). */
  async getWorkspaces() {
    const { data } = await this.get<Workspaces>('/me/workspaces');

    return data;
  }

  /**
   * Asks for a one-time code that opens the employee app (L-02). The address
   * returned holds the code: send the browser there and never log it.
   */
  async openEmployeeApp(challenge: string, employmentId: string) {
    const { data } = await this.post<{ redirectUrl: string }>(
      '/session/handoff',
      { target: 'employee', challenge, employmentId },
    );

    return data.redirectUrl;
  }
}
