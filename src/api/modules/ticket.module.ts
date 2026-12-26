import { HttpRepository } from '../repo/http.repo';
import {
  GrievanceStage,
  Ticket,
  TicketDetails,
  TicketExport,
  TicketFigures,
  TicketReplyInput,
  TicketSettings,
} from '../types';

/** Employer endpoints for Ask HR (M12-01). */
export class TicketModule extends HttpRepository {
  getTickets(params: Record<string, unknown>) {
    return this.get<Ticket[]>('/hr/tickets', { params });
  }

  async getFigures() {
    return (await this.get<TicketFigures>('/hr/tickets/figures')).data;
  }

  async getTicket(ticketId: string) {
    return (await this.get<TicketDetails>(`/hr/tickets/${ticketId}`)).data;
  }

  async reply(ticketId: string, reply: TicketReplyInput) {
    const { data } = await this.post<TicketDetails>(
      `/hr/tickets/${ticketId}/reply`,
      reply,
    );

    return data;
  }

  async addNote(ticketId: string, note: string) {
    const { data } = await this.post<TicketDetails>(
      `/hr/tickets/${ticketId}/notes`,
      { note },
    );

    return data;
  }

  /** Null gives the request back to the whole team. */
  async assign(ticketId: string, administratorId: string | null) {
    const { data } = await this.post<TicketDetails>(
      `/hr/tickets/${ticketId}/assign`,
      { administratorId },
    );

    return data;
  }

  async setStage(ticketId: string, stage: GrievanceStage) {
    const { data } = await this.post<TicketDetails>(
      `/hr/tickets/${ticketId}/stage`,
      { stage },
    );

    return data;
  }

  /** Each call is recorded in the audit trail. */
  async exportTicket(ticketId: string) {
    const { data } = await this.post<TicketExport>(
      `/hr/tickets/${ticketId}/export`,
    );

    return data;
  }

  /** A link to the file. It stops working after a few minutes. */
  async getFileLink(ticketId: string, fileId: string) {
    const { data } = await this.get<{ url: string }>(
      `/hr/tickets/${ticketId}/files/${fileId}/link`,
    );

    return data.url;
  }

  async getSettings() {
    return (await this.get<TicketSettings>('/hr/tickets/settings')).data;
  }

  async saveSettings(settings: TicketSettings) {
    const { data } = await this.put<TicketSettings>(
      '/hr/tickets/settings',
      settings,
    );

    return data;
  }
}
