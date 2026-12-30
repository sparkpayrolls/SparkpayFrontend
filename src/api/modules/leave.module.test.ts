import { LeaveModule } from './leave.module';

describe('What the leave screens ask the server for (M04-08 to M04-10)', () => {
  const get = jest.fn();
  const post = jest.fn();
  const leave = new LeaveModule(() => ({ get, post } as never));

  beforeEach(() => {
    get.mockReset();
    post.mockReset().mockResolvedValue({ data: { data: {} } });
  });

  it('asks for the calendar page of people', async () => {
    get.mockResolvedValue({
      data: { data: { days: [], people: [] }, meta: { total: 60 } },
    });
    const page = await leave.getCalendarPage({
      from: '2027-01-01',
      to: '2027-01-31',
      page: 2,
      perPage: 25,
    });

    expect(get).toHaveBeenCalledWith('/hr/leave/calendar', {
      params: {
        from: '2027-01-01',
        to: '2027-01-31',
        page: 2,
        perPage: 25,
        view: 'people',
      },
    });
    expect(page).toEqual({ days: [], people: [], total: 60 });
  });

  it('asks for balance rows, and every leave type as rows', async () => {
    get.mockResolvedValue({ data: { data: [], meta: { total: 3 } } });
    expect(
      await leave.getBalanceRows({ year: 2027, page: 1, perPage: 10 }),
    ).toEqual({ rows: [], total: 3 });
    expect(get).toHaveBeenLastCalledWith('/hr/leave/balances', {
      params: { year: 2027, page: 1, perPage: 10, view: 'rows' },
    });

    await leave.getEmployeeBalanceRows('ada', 2027);
    expect(get).toHaveBeenLastCalledWith('/hr/leave/employees/ada/balances', {
      params: { year: 2027, view: 'rows' },
    });
  });

  it('asks for the extra columns in the download', async () => {
    get.mockResolvedValue({ data: { data: { filename: 'a.csv', csv: '' } } });
    await leave.exportBalances({ year: 2027 });

    expect(get).toHaveBeenCalledWith('/hr/leave/balances/export', {
      params: { year: 2027, details: 'true' },
    });
  });

  it('asks for the preview details', async () => {
    await leave.previewRequest({
      employeeId: 'ada',
      policyId: 'policy-annual',
      from: '2027-01-11',
      to: '2027-01-15',
      startsMidday: false,
      endsMidday: false,
    });

    expect(post.mock.calls[0][1]).toEqual(
      expect.objectContaining({ employeeId: 'ada', details: true }),
    );
  });

  it('reads and saves who approves leave, always the whole form (M04-13)', async () => {
    const put = jest.fn().mockResolvedValue({ data: { data: {} } });
    const withPut = new LeaveModule(() => ({ get, put } as never));
    get.mockResolvedValue({
      data: {
        data: {
          managerLevels: 2,
          secondStep: null,
          secondStepAdministrator: null,
        },
      },
    });
    expect((await withPut.getApprovalSettings()).managerLevels).toBe(2);
    expect(get).toHaveBeenCalledWith(
      '/hr/leave/approval-settings',
      undefined,
    );

    await withPut.saveApprovalSettings({
      managerLevels: 3,
      secondStep: 'hr',
      administratorId: 'left-over',
    });
    expect(put).toHaveBeenLastCalledWith(
      '/hr/leave/approval-settings',
      { managerLevels: 3, secondStep: 'hr' },
      undefined,
    );

    await withPut.saveApprovalSettings({
      managerLevels: 1,
      secondStep: 'administrator',
      administratorId: 'admin-1',
    });
    expect(put).toHaveBeenLastCalledWith(
      '/hr/leave/approval-settings',
      { managerLevels: 1, secondStep: 'administrator', administratorId: 'admin-1' },
      undefined,
    );
  });

  it('asks for the activity with only the filters that are set (M04-14)', async () => {
    get.mockResolvedValue({ data: { data: [], meta: { total: 42 } } });
    expect(
      await leave.getActivity({
        page: 2,
        limit: 25,
        employeeId: '',
        actorId: 'sparkpay',
        action: 'approved',
        from: '2027-01-01',
        to: '',
      }),
    ).toEqual({ lines: [], total: 42 });
    expect(get).toHaveBeenCalledWith('/hr/leave/activity', {
      params: {
        page: 2,
        limit: 25,
        actorId: 'sparkpay',
        action: 'approved',
        from: '2027-01-01',
      },
    });

    get.mockResolvedValue({ data: { data: { actions: [], actors: [] } } });
    await leave.getActivityFilters();
    expect(get).toHaveBeenLastCalledWith(
      '/hr/leave/activity/filters',
      undefined,
    );
  });
  it('asks for leave allowance and sends only the fields it needs (M04-12)', async () => {
    const put = jest.fn().mockResolvedValue({ data: { data: {} } });
    const withPut = new LeaveModule(() => ({ get, post, put } as never));
    await withPut.saveAllowanceSettings({
      enabled: true,
      amountType: 'percent',
      percent: 10,
      fixedAmountKobo: 500,
      trigger: 'leave',
      minWorkingDays: 5,
      month: 12,
      probation: 'not_paid',
    });
    expect(put).toHaveBeenCalledWith(
      '/hr/leave/allowance/settings',
      {
        enabled: true,
        amountType: 'percent',
        percent: 10,
        trigger: 'leave',
        minWorkingDays: 5,
        probation: 'not_paid',
      },
      undefined,
    );

    get.mockResolvedValue({
      data: { data: { year: 2026, people: [] }, meta: { total: 7 } },
    });
    expect(
      (await withPut.getAllowanceDue({ year: 2026, page: 2, limit: 10 })).total,
    ).toBe(7);
    expect(get).toHaveBeenLastCalledWith('/hr/leave/allowance/due', {
      params: { year: 2026, page: 2, limit: 10 },
    });

    await withPut.decideAllowance('emp-1', 'skip', 2026);
    expect(post).toHaveBeenLastCalledWith(
      '/hr/leave/allowance/employees/emp-1/skip',
      { year: 2026 },
      undefined,
    );
  });
});
