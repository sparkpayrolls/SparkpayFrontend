import { HttpError } from '../repo/http.error';
import { HttpRepository } from '../repo/http.repo';
import {
  balanceItems,
  balanceRows,
  calendarPage,
  LeaveBalanceItem,
} from './leave-shapes';
import {
  EmployeeLeaveBalances,
  LeaveBalance,
  LeaveBalanceChange,
  LeaveBalanceSummary,
  LeaveCalendar,
  LeaveCalendarPage,
  LeaveDates,
  LeaveColleague,
  LeaveFileLink,
  LeaveManagerAwayRow,
  LeaveRules,
  LeaveRequestSummary,
  LeaveStandIn,
  LeaveUploadCheck,
  LeaveUploadKind,
  MissingGenderPerson,
  PolicyListWords,
  UploadFile,
  LeavePolicyDescription,
  LeaveEnd,
  LeavePayWarning,
  LeavePolicy,
  LeavePolicyEmployee,
  LeavePolicyRules,
  LeavePolicySuggestion,
  LeavePolicyStatusFilter,
  LeaveRequest,
  LeaveRequestPreview,
  RecordLeavePayload,
} from '../types';

/** A 400 from an upload still carries the rows to fix. */
const UPLOAD_ANSWERS = (status: number) =>
  (status >= 200 && status < 300) || status === 400;

/** Employer endpoints for leave (M04). */
export class LeaveModule extends HttpRepository {
  async getPolicies(status: LeavePolicyStatusFilter = 'active') {
    return (
      await this.get<LeavePolicy[]>('/hr/leave/policies', {
        params: { status },
      })
    ).data;
  }

  /** Starting points to review. Nothing is saved until one is added. */
  async getSuggested() {
    return (await this.get<LeavePolicySuggestion[]>(
        '/hr/leave/policies/suggested',
      ))
      .data;
  }

  async createPolicy(policy: LeavePolicyRules) {
    return (await this.post<LeavePolicy>('/hr/leave/policies', policy)).data;
  }

  async updatePolicy(policyId: string, policy: Partial<LeavePolicyRules>) {
    return (
      await this.patch<LeavePolicy>(`/hr/leave/policies/${policyId}`, policy)
    ).data;
  }

  async archivePolicy(policyId: string) {
    return (
      await this.post<LeavePolicy>(`/hr/leave/policies/${policyId}/archive`)
    ).data;
  }

  async restorePolicy(policyId: string) {
    return (
      await this.post<LeavePolicy>(`/hr/leave/policies/${policyId}/restore`)
    ).data;
  }

  /** Only while nothing has used the policy. */
  async deletePolicy(policyId: string) {
    await this.delete(`/hr/leave/policies/${policyId}`);
  }

  async getCoveredEmployees(policyId: string) {
    return (
      await this.get<LeavePolicyEmployee[]>(
        `/hr/leave/policies/${policyId}/employees`,
      )
    ).data;
  }

  async getRequests(params: Record<string, unknown>) {
    return this.get<LeaveRequest[]>('/hr/leave/requests', { params });
  }

  async getRequest(requestId: string) {
    return (await this.get<LeaveRequest>(`/hr/leave/requests/${requestId}`))
      .data;
  }

  /** Days it would use, and what unpaid days cost. Saves nothing. */
  async previewRequest(leave: RecordLeavePayload) {
    return (
      await this.post<LeaveRequestPreview>('/hr/leave/requests/preview', leave)
    ).data;
  }

  /** Where leave from a first day uses up the days left. Saves nothing. */
  async suggestEnd(leave: {
    employeeId: string;
    policyId: string;
    from: string;
    startsMidday: boolean;
  }) {
    return (await this.post<LeaveEnd>('/hr/leave/requests/suggest-end', leave))
      .data;
  }

  async recordLeave(leave: RecordLeavePayload) {
    return (await this.post<LeaveRequest>('/hr/leave/requests', leave)).data;
  }

  async cancelRequest(requestId: string, reason: string) {
    return (
      await this.post<LeaveRequest>(`/hr/leave/requests/${requestId}/cancel`, {
        reason,
      })
    ).data;
  }

  /** Brings pay up to date with unpaid leave. `month` is like 2027-05. */
  async checkPay(month: string) {
    return (await this.post<LeavePayWarning[]>('/hr/leave/pay/check', { month }))
      .data;
  }

  async getCalendar(params: {
    from: string;
    to: string;
    department?: string;
    search?: string;
  }) {
    return (await this.get<LeaveCalendar>('/hr/leave/calendar', { params }))
      .data;
  }

  /**
   * M04-10 round 2: one row per person for one leave type, paged on the
   * server. `policyId` left out means annual leave. Either answer works.
   */
  async getBalanceRows(params: {
    policyId?: string;
    department?: string;
    search?: string;
    year: number;
    page: number;
    perPage: number;
  }) {
    const res = await this.get<unknown>('/hr/leave/balances', {
      // limit is the older name for perPage
      params: { ...params, limit: params.perPage },
    });

    return {
      rows: balanceRows(res.data, params.policyId),
      total: res.meta?.total ?? 0,
    };
  }

  /**
   * M04-10 round 2: the calendar for a month or a week, 25 people a page.
   * Either answer works (leave-shapes).
   */
  async getCalendarPage(params: {
    from: string;
    to: string;
    department?: string;
    search?: string;
    page: number;
    perPage: number;
  }): Promise<LeaveCalendarPage> {
    const res = await this.get<unknown>('/hr/leave/calendar', { params });

    return calendarPage(res.data, res.meta, params.page, params.perPage);
  }

  /**
   * HR moves the dates of a request. Approved leave is agreed straight away;
   * waiting leave starts its approval again. Answers with the new dates.
   */
  async changeDates(requestId: string, dates: LeaveDates) {
    return (
      await this.post<LeaveRequest>(
        `/hr/leave/requests/${requestId}/change-dates`,
        dates,
      )
    ).data;
  }

  async getBalances(params: Record<string, unknown>) {
    return this.get<EmployeeLeaveBalances[]>('/hr/leave/balances', { params });
  }

  async exportBalances(params: Record<string, unknown>) {
    return (
      await this.get<{ filename: string; csv: string }>(
        '/hr/leave/balances/export',
        { params },
      )
    ).data;
  }

  /** Every leave type for one person, in either answer's shape (leave-shapes). */
  async getEmployeeBalances(
    employeeId: string,
    year?: number,
  ): Promise<LeaveBalanceItem[]> {
    const res = await this.get<unknown>(
      `/hr/leave/employees/${employeeId}/balances`,
      year ? { params: { year } } : undefined,
    );

    return balanceItems(res.data, year);
  }

  /** Less than 0 takes days away. */
  async adjustBalance(
    employeeId: string,
    policyId: string,
    change: { days: number; reason: string; year: number },
  ) {
    return (
      await this.post<LeaveBalance[]>(
        `/hr/leave/employees/${employeeId}/balances/${policyId}/adjust`,
        change,
      )
    ).data;
  }

  // M04-07 policies

  /** Words for the form as it is now. Saves nothing. */
  async describePolicy(policy: LeavePolicyRules) {
    return (
      await this.post<{
        description: LeavePolicyDescription;
        listWords: PolicyListWords;
      }>('/hr/leave/policies/describe', policy)
    ).data;
  }

  async getMissingGender(policyId: string) {
    return (
      await this.get<MissingGenderPerson[]>(
        `/hr/leave/policies/${policyId}/missing-gender`,
      )
    ).data;
  }

  async getLeaveRules() {
    return (await this.get<LeaveRules>('/hr/leave/rules')).data;
  }

  /** Adds the PDF, or replaces it; the old one stays in the history. */
  async putLeaveRules(file: UploadFile) {
    return (await this.put<LeaveRules>('/hr/leave/rules', file)).data;
  }

  async removeLeaveRules() {
    return (await this.delete<LeaveRules>('/hr/leave/rules')).data;
  }

  async getLeaveRulesLink(rulesId: string) {
    return (
      await this.get<LeaveFileLink>(`/hr/leave/rules/${rulesId}/link`)
    ).data;
  }

  // M04-09 requests and review

  async getRequestSummary() {
    return (await this.get<LeaveRequestSummary>('/hr/leave/requests/summary'))
      .data;
  }

  async getDepartments() {
    return (await this.get<string[]>('/hr/leave/departments')).data;
  }

  async getDocumentLink(requestId: string, fileId: string) {
    return (
      await this.get<LeaveFileLink>(
        `/hr/leave/requests/${requestId}/documents/${fileId}/link`,
      )
    ).data;
  }

  /** Once a day: asks the employee to add the missing document. */
  async remindDocument(requestId: string) {
    return (
      await this.post<LeaveRequest>(
        `/hr/leave/requests/${requestId}/document-reminder`,
      )
    ).data;
  }

  /** Cover person choices: their team, or anyone found by name. */
  async getColleagues(params: {
    employeeId: string;
    from?: string;
    to?: string;
    search?: string;
  }) {
    return (
      await this.get<LeaveColleague[]>('/hr/leave/colleagues', { params })
    ).data;
  }

  /** The empty sheet to fill in, as base64. */
  async getUploadTemplate(kind: LeaveUploadKind) {
    return (
      await this.get<{ filename: string; data: string }>(
        `/hr/leave/uploads/${kind}/template`,
      )
    ).data;
  }

  /**
   * Checks every row; `confirm` saves them when none is wrong. A 400 with
   * rows to fix is returned as an answer, not thrown.
   */
  async upload(kind: LeaveUploadKind, step: 'check' | 'confirm', file: UploadFile) {
    const answer = await this.post<LeaveUploadCheck>(
      `/hr/leave/uploads/${kind}/${step}`,
      file,
      { validateStatus: UPLOAD_ANSWERS },
    );
    const body = answer as unknown as {
      data?: LeaveUploadCheck;
      errors?: unknown;
    };
    if (body.data && Array.isArray(body.data.errors)) return body.data;
    if (Array.isArray(body.errors)) {
      // a missing column: the whole file is refused
      return {
        kind,
        applied: false,
        total: 0,
        ready: 0,
        skipped: [],
        errors: body.errors as LeaveUploadCheck['errors'],
        rows: [],
      } as LeaveUploadCheck;
    }
    // a 400 about the whole file, in words we translate
    throw HttpError.parse({
      isAxiosError: true,
      response: { status: 400, data: answer },
      config: { url: `/hr/leave/uploads/${kind}/${step}`, method: 'post' },
    });
  }

  // M04-10 calendar and balances

  async getBalanceSummary(params: Record<string, unknown>) {
    return (
      await this.get<LeaveBalanceSummary>('/hr/leave/balances/summary', {
        params,
      })
    ).data;
  }

  getBalanceHistory(
    employeeId: string,
    params: { year: number; policyId?: string; page?: number; limit?: number },
  ) {
    return this.get<LeaveBalanceChange[]>(
      `/hr/leave/employees/${employeeId}/balances/history`,
      { params },
    );
  }

  // M04-11 stand-ins

  async getStandIns(managerEmployeeId?: string) {
    return (
      await this.get<LeaveStandIn[]>('/hr/leave/stand-ins', {
        params: managerEmployeeId ? { managerEmployeeId } : {},
      })
    ).data;
  }

  async addStandIn(standIn: {
    managerEmployeeId: string;
    standInEmployeeId: string;
    from: string;
    to: string;
  }) {
    return (await this.post<LeaveStandIn>('/hr/leave/stand-ins', standIn))
      .data;
  }

  async removeStandIn(standInId: string) {
    await this.delete(`/hr/leave/stand-ins/${standInId}`);
  }

  async getManagersAway() {
    return (await this.get<LeaveManagerAwayRow[]>('/hr/leave/managers-away'))
      .data;
  }
}
