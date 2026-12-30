import { HttpError } from '../repo/http.error';
import { HttpRepository } from '../repo/http.repo';
import {
  LeaveAllowanceDecision,
  LeaveAllowanceDue,
  LeaveAllowanceSettings,
  LeaveAllowanceSettingsInput,
  LeaveActivityFilters,
  LeaveActivityLine,
  LeaveActivityQuery,
  LeaveApprovalSettings,
  LeaveApprovalSettingsInput,
  LeaveBalance,
  LeaveBalanceChange,
  LeaveBalanceSummary,
  LeaveBalanceRow,
  LeaveCalendarPage,
  LeaveTypeBalance,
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
      // details: cover, document, the words and what is left after (M04-08)
      await this.post<LeaveRequestPreview>('/hr/leave/requests/preview', {
        ...leave,
        details: true,
      })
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

  /**
   * One row per person for one leave type (view=rows), paged on the server.
   * `policyId` left out means annual leave. `value` is kobo, annual leave
   * only, and only for administrators who can see pay.
   */
  async getBalanceRows(params: {
    policyId?: string;
    department?: string;
    search?: string;
    year: number;
    page: number;
    perPage: number;
  }) {
    const res = await this.get<LeaveBalanceRow[]>('/hr/leave/balances', {
      params: { ...params, view: 'rows' },
    });

    return { rows: res.data, total: res.meta?.total ?? 0 };
  }

  /** The calendar for a month or a week, a page of people (view=people). */
  async getCalendarPage(params: {
    from: string;
    to: string;
    department?: string;
    search?: string;
    page: number;
    perPage: number;
  }): Promise<LeaveCalendarPage> {
    const res = await this.get<Omit<LeaveCalendarPage, 'total'>>(
      '/hr/leave/calendar',
      { params: { ...params, view: 'people' } },
    );

    return { ...res.data, total: res.meta?.total ?? res.data.people.length };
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

  async exportBalances(params: Record<string, unknown>) {
    return (
      await this.get<{ filename: string; csv: string }>(
        '/hr/leave/balances/export',
        // details adds the Department and value columns
        { params: { ...params, details: 'true' } },
      )
    ).data;
  }

  /** Their balances as record leave and adjust read them. */
  async getEmployeeBalances(employeeId: string, year?: number) {
    return (
      await this.get<LeaveBalance[]>(
        `/hr/leave/employees/${employeeId}/balances`,
        year ? { params: { year } } : undefined,
      )
    ).data;
  }

  /** Every leave type for one person, for an open balances row (view=rows). */
  async getEmployeeBalanceRows(employeeId: string, year: number) {
    return (
      await this.get<LeaveTypeBalance[]>(
        `/hr/leave/employees/${employeeId}/balances`,
        { params: { year, view: 'rows' } },
      )
    ).data;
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

  /**
   * M04-14: what happened in leave, newest first, a page at a time. Only
   * the filters that are set are sent.
   */
  async getActivity(query: LeaveActivityQuery) {
    const params = Object.fromEntries(
      Object.entries(query).filter(
        ([, value]) => value !== undefined && value !== '',
      ),
    );
    const { data, meta } = await this.get<LeaveActivityLine[]>(
      '/hr/leave/activity',
      { params },
    );

    return { lines: data || [], total: meta?.total ?? (data || []).length };
  }

  /** What happened and who did it, for the activity filters. */
  async getActivityFilters() {
    return (
      await this.get<LeaveActivityFilters>('/hr/leave/activity/filters')
    ).data;
  }

  /** M04-13: how many managers approve leave, and the step after HR. */
  async getApprovalSettings() {
    return (
      await this.get<LeaveApprovalSettings>('/hr/leave/approval-settings')
    ).data;
  }

  /** The whole form every time; administratorId only for a named admin. */
  async saveApprovalSettings(settings: LeaveApprovalSettingsInput) {
    const body: LeaveApprovalSettingsInput = {
      managerLevels: settings.managerLevels,
      secondStep: settings.secondStep,
    };
    if (settings.secondStep === 'administrator') {
      body.administratorId = settings.administratorId;
    }

    return (
      await this.put<LeaveApprovalSettings>(
        '/hr/leave/approval-settings',
        body,
      )
    ).data;
  }

  /** M04-12: leave allowance in pay. A 404 means it is not available. */
  async getAllowanceSettings() {
    return (
      await this.get<LeaveAllowanceSettings>('/hr/leave/allowance/settings')
    ).data;
  }

  /** Only the fields the chosen way needs are sent. */
  async saveAllowanceSettings(input: LeaveAllowanceSettingsInput) {
    const body: LeaveAllowanceSettingsInput = {
      enabled: input.enabled,
      amountType: input.amountType,
      trigger: input.trigger,
      probation: input.probation,
    };
    if (input.amountType === 'percent') body.percent = input.percent;
    else body.fixedAmountKobo = input.fixedAmountKobo;
    if (input.trigger === 'leave') body.minWorkingDays = input.minWorkingDays;
    else body.month = input.month;

    return (
      await this.put<LeaveAllowanceSettings>(
        '/hr/leave/allowance/settings',
        body,
      )
    ).data;
  }

  /** Who on annual leave has not had it this leave year, a page at a time. */
  async getAllowanceDue(params: { year?: number; page: number; limit: number }) {
    const { data, meta } = await this.get<LeaveAllowanceDue>(
      '/hr/leave/allowance/due',
      { params },
    );

    return { ...data, total: meta?.total ?? data.people.length };
  }

  async decideAllowance(
    employeeId: string,
    decision: 'pay' | 'skip',
    year?: number,
  ) {
    return (
      await this.post<LeaveAllowanceDecision>(
        `/hr/leave/allowance/employees/${employeeId}/${decision}`,
        year ? { year } : {},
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
