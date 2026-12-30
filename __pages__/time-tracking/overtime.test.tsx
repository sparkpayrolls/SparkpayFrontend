import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { OvertimeDay, OvertimeSettings, OvertimeWeek, TimeReport } from 'src/api/types';
import { OvertimeSettingsCard } from '@/components/TimeTracking/overtime-settings.component';
import { normalHoursProblem } from '@/components/TimeTracking/overtime.helpers';
import { TimeReport as TimeReportView } from '@/components/TimeTracking/time-report.component';
import { TimesheetOvertime } from '@/components/TimeTracking/timesheet-overtime.component';
import { chosen, dropdown, pick, settle } from '../../test/dropdown';

jest.mock('src/api', () => ({
  $api: {
    timeTracking: {
      getOvertimeSettings: jest.fn(),
      saveOvertimeSettings: jest.fn(),
      getTimesheetOvertime: jest.fn(),
    },
  },
}));

const api = $api.timeTracking as unknown as Record<string, jest.Mock>;
const refused = (status: number, message: string) =>
  HttpError.parse({
    isAxiosError: true,
    response: { status, data: { message } },
  } as never);

const settings = (rest: Partial<OvertimeSettings> = {}): OvertimeSettings => ({
  enabled: false,
  normalHours: 8,
  workingDayTypeId: null,
  restDayTypeId: null,
  holidayTypeId: null,
  claimTypes: [
    {
      id: 'type-weekday',
      name: 'Weekday overtime',
      multiplier: 1.5,
      days: 30,
      fits: ['working_day'],
    },
    {
      id: 'type-weekend',
      name: 'Weekend and holiday overtime',
      multiplier: 2,
      days: 30,
      fits: ['rest_day', 'public_holiday'],
    },
  ],
  ...rest,
});

beforeEach(() => {
  jest.resetAllMocks();
  api.getOvertimeSettings.mockResolvedValue(settings());
  api.saveOvertimeSettings.mockImplementation(async (input) =>
    settings(input),
  );
});

describe('Overtime setting (M05-11)', () => {
  it('is off to start with, and hidden quietly when it is not available', async () => {
    const { unmount } = render(<OvertimeSettingsCard canEdit />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading overtime');
    expect(
      await screen.findByRole('switch', { name: 'Turn extra hours into overtime' }),
    ).not.toBeChecked();
    unmount();

    api.getOvertimeSettings.mockRejectedValue(refused(404, 'Cannot GET'));
    const { container } = render(<OvertimeSettingsCard canEdit />);
    await waitFor(() => expect(container).toBeEmptyDOMElement());
  });

  it('offers each kind of day only the types that fit it, and says when none is chosen', async () => {
    render(<OvertimeSettingsCard canEdit />);
    fireEvent.click(
      await screen.findByRole('switch', { name: 'Turn extra hours into overtime' }),
    );
    expect(
      screen.getAllByText('Extra hours are shown but not claimed'),
    ).toHaveLength(3);

    fireEvent.click(dropdown('Overtime type for a working day'));
    expect(
      screen.getByRole('option', {
        name: 'Weekday overtime, 1.5 times the hourly rate',
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('option', { name: /Weekend and holiday/ }),
    ).toBeNull();
    fireEvent.click(
      screen.getByRole('option', {
        name: 'Weekday overtime, 1.5 times the hourly rate',
      }),
    );
    await pick(
      'Overtime type for a public holiday',
      'Weekend and holiday overtime, 2 times the hourly rate',
    );
    expect(
      screen.getAllByText('Extra hours are shown but not claimed'),
    ).toHaveLength(1);
    expect(document.querySelector('select')).toBeNull();

    fireEvent.change(screen.getByLabelText(/Normal hours in a day/), {
      target: { value: '7.5' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save overtime' }));
    await waitFor(() =>
      expect(api.saveOvertimeSettings).toHaveBeenCalledWith(
        expect.objectContaining({
          enabled: true,
          normalHours: 7.5,
          workingDayTypeId: 'type-weekday',
          restDayTypeId: null,
          holidayTypeId: 'type-weekend',
        }),
      ),
    );
    await settle();
  });

  it('asks for whole quarters of an hour before sending', async () => {
    expect(normalHoursProblem('8')).toBeUndefined();
    expect(normalHoursProblem('8.25')).toBeUndefined();
    expect(normalHoursProblem('8.1')).toBeTruthy();
    expect(normalHoursProblem('25')).toBeTruthy();
    expect(normalHoursProblem('')).toBeTruthy();

    api.getOvertimeSettings.mockResolvedValue(settings({ enabled: true }));
    render(<OvertimeSettingsCard canEdit />);
    fireEvent.change(await screen.findByLabelText(/Normal hours in a day/), {
      target: { value: '8.1' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save overtime' }));
    expect(
      await screen.findByText(/in whole quarters of an hour, such as 7.5/),
    ).toBeInTheDocument();
    expect(api.saveOvertimeSettings).not.toHaveBeenCalled();
  });

  it('says the server refusals in plain words', async () => {
    api.getOvertimeSettings.mockResolvedValue(
      settings({ enabled: true, workingDayTypeId: 'type-weekday' }),
    );
    api.saveOvertimeSettings.mockRejectedValueOnce(
      refused(400, 'that claim type cannot be used on that kind of day'),
    );
    render(<OvertimeSettingsCard canEdit />);
    await waitFor(() =>
      expect(chosen('Overtime type for a working day')).toBe(
        'Weekday overtime, 1.5 times the hourly rate',
      ),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Save overtime' }));
    expect(
      await screen.findByText(
        'That overtime type cannot be used on that kind of day. Choose another one.',
      ),
    ).toBeInTheDocument();

    api.saveOvertimeSettings.mockRejectedValueOnce(
      refused(404, 'claim type not found'),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Save overtime' }));
    expect(
      await screen.findByText(
        'That overtime type is no longer there. Choose another one.',
      ),
    ).toBeInTheDocument();
  });

  it('can be seen but not changed without write access', async () => {
    api.getOvertimeSettings.mockResolvedValue(settings({ enabled: true }));
    render(<OvertimeSettingsCard canEdit={false} />);
    expect(
      await screen.findByRole('switch', { name: 'Turn extra hours into overtime' }),
    ).toBeDisabled();
    expect(dropdown('Overtime type for a rest day')).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Save overtime' })).toBeNull();
  });

  it('says it did not load, and tries again', async () => {
    api.getOvertimeSettings.mockRejectedValueOnce(refused(500, 'Mongo'));
    render(<OvertimeSettingsCard canEdit />);
    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(screen.queryByText(/Mongo/)).toBeNull();
    expect(
      await screen.findByRole('switch', { name: 'Turn extra hours into overtime' }),
    ).toBeInTheDocument();
  });
});

const day = (rest: Partial<OvertimeDay>): OvertimeDay => ({
  date: '2026-12-16',
  kind: 'working_day',
  holiday: null,
  workedSeconds: 0,
  normalSeconds: 0,
  extraSeconds: 0,
  state: 'none',
  claimHours: 0,
  claimedHours: 0,
  claimedAmountKobo: null,
  leftOutReason: null,
  amountKobo: null,
  time: [],
  ...rest,
});

const week = (amounts: boolean): OvertimeWeek => ({
  week: '2026-12-14',
  status: 'submitted',
  normalHours: 8,
  days: [
    day({ date: '2026-12-14' }),
    day({
      date: '2026-12-16',
      workedSeconds: 38_400,
      normalSeconds: 28_800,
      extraSeconds: 9_000,
      state: 'claim',
      claimHours: 2.5,
      amountKobo: amounts ? 703_125 : null,
      time: [
        {
          entryId: 'entry-1',
          name: 'Stock count',
          seconds: 38_400,
          how: 'changed',
          reasons: ['Forgot to stop the timer'],
        },
      ],
    }),
    day({
      date: '2026-12-17',
      workedSeconds: 30_600,
      normalSeconds: 28_800,
      extraSeconds: 900,
      state: 'already_claimed',
    }),
    day({
      date: '2026-12-18',
      workedSeconds: 32_400,
      normalSeconds: 28_800,
      extraSeconds: 3_600,
      state: 'left_out',
      leftOutReason: 'I was making up for Monday',
    }),
    day({
      date: '2026-12-19',
      kind: 'rest_day',
      workedSeconds: 18_000,
      normalSeconds: 0,
      extraSeconds: 18_000,
      state: 'claim',
      claimHours: 5,
      amountKobo: amounts ? 1_875_000 : null,
      time: [
        { entryId: 'entry-2', name: '', seconds: 18_000, how: 'typed', reasons: ['Phone was off'] },
      ],
    }),
  ],
  claimedHours: 0,
  claimedAmountKobo: amounts ? 0 : null,
  claimHours: 7.5,
  amountKobo: amounts ? 2_578_125 : null,
  shortfalls: [],
  claims: [
    {
      id: 'claim-1',
      name: 'Weekday overtime',
      status: 'waiting',
      amountKobo: amounts ? 703_125 : null,
    },
  ],
});

describe('Overtime on the HR timesheet (M05-11)', () => {
  it('shows worked, normal and extra hours, where the time came from, and each day in words', async () => {
    api.getTimesheetOvertime.mockResolvedValue(week(true));
    render(<TimesheetOvertime timesheetId="sheet-1" />);
    const table = await screen.findByRole('table');
    const rows = within(table).getAllByRole('row').slice(1);
    // only days with time
    expect(rows).toHaveLength(4);
    expect(rows[0]).toHaveTextContent('10h 40m');
    expect(rows[0]).toHaveTextContent('8h 00m');
    expect(rows[0]).toHaveTextContent('2h 30m');
    expect(rows[0]).toHaveTextContent(
      'Stock count, 10h 40m: Timer changed by hand. Forgot to stop the timer',
    );
    expect(rows[0]).toHaveTextContent('Claimed when the week is approved');
    expect(rows[0]).toHaveTextContent('2.5 hours, ₦7,031.25');
    expect(rows[1]).toHaveTextContent('Already claimed');
    expect(rows[2]).toHaveTextContent('Left out: I was making up for Monday');
    expect(rows[3]).toHaveTextContent('Rest day');
    expect(rows[3]).toHaveTextContent('No name, 5h 00m: Typed by hand. Phone was off');
    // the worked example, to the kobo
    expect(
      screen.getByText('Approving this week adds 7.5 hours, ₦25,781.25 before tax'),
    ).toBeInTheDocument();
    // nothing was claimed yet, so no "0 hours claimed"
    expect(screen.queryByText(/^Claimed:/)).toBeNull();
    const claims = screen.getByRole('list', { name: 'Overtime claims' });
    expect(claims).toHaveTextContent('Weekday overtime');
    expect(claims).toHaveTextContent('Waiting');
    expect(api.getTimesheetOvertime).toHaveBeenCalledWith('sheet-1');
  });

  it('tells HR about days with fewer hours than were claimed (review)', async () => {
    api.getTimesheetOvertime.mockResolvedValue({
      ...week(true),
      shortfalls: [{ date: '2026-12-16', claimedHours: 2.5, nowHours: 1 }],
    });
    render(<TimesheetOvertime timesheetId="sheet-1" />);
    expect(
      await screen.findByText(
        /Fewer hours than were already claimed: .*2.5 hours claimed, 1 hour now\. Nothing is taken back by itself/,
      ),
    ).toBeInTheDocument();
  });

  it('says nothing about shortfalls when there are none', async () => {
    api.getTimesheetOvertime.mockResolvedValue(week(true));
    render(<TimesheetOvertime timesheetId="sheet-1" />);
    await screen.findByRole('table');
    expect(screen.queryByText(/Fewer hours than were already claimed/)).toBeNull();
  });

  const approved = (amounts: boolean): OvertimeWeek => {
    const base = week(amounts);

    return {
      ...base,
      status: 'approved',
      claimHours: 0,
      amountKobo: amounts ? 0 : null,
      claimedHours: 7.5,
      claimedAmountKobo: amounts ? 2_578_125 : null,
      days: base.days.map((one) =>
        one.state === 'claim'
          ? {
              ...one,
              state: 'claimed',
              claimedHours: one.claimHours,
              claimedAmountKobo: one.amountKobo,
              claimHours: 0,
              amountKobo: amounts ? 0 : null,
            }
          : one,
      ),
      claims: base.claims.map((claim) => ({ ...claim, status: 'approved' })),
    };
  };

  it('shows what an approved week claimed, not 0', async () => {
    api.getTimesheetOvertime.mockResolvedValue(approved(true));
    render(<TimesheetOvertime timesheetId="sheet-1" />);
    const table = await screen.findByRole('table');
    expect(
      screen.getByText('Claimed: 7.5 hours, ₦25,781.25 before tax'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Approving this week adds/)).toBeNull();
    expect(screen.queryByText(/0 hours/)).toBeNull();
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows[0]).toHaveTextContent('Claimed');
    expect(rows[0]).toHaveTextContent('2.5 hours claimed, ₦7,031.25');
    expect(rows[3]).toHaveTextContent('5 hours claimed, ₦18,750');
  });

  it('shows both what was claimed and what approving adds on top', async () => {
    const base = approved(true);
    api.getTimesheetOvertime.mockResolvedValue({
      ...base,
      status: 'submitted',
      claimHours: 1,
      amountKobo: 281_250,
    });
    render(<TimesheetOvertime timesheetId="sheet-1" />);
    expect(
      await screen.findByText('Claimed: 7.5 hours, ₦25,781.25 before tax'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Approving this week adds 1 hour, ₦2,812.50 before tax'),
    ).toBeInTheDocument();
  });

  it('shows the claimed hours without amounts when the server leaves them out', async () => {
    api.getTimesheetOvertime.mockResolvedValue(approved(false));
    const { container } = render(<TimesheetOvertime timesheetId="sheet-1" />);
    await screen.findByRole('table');
    expect(container.textContent).not.toContain('₦');
    expect(screen.getByText('Claimed: 7.5 hours')).toBeInTheDocument();
  });

  it('brings itself into view when opened from the email link', async () => {
    const scroll = jest.fn();
    Element.prototype.scrollIntoView = scroll;
    api.getTimesheetOvertime.mockResolvedValue(week(true));
    render(<TimesheetOvertime timesheetId="sheet-1" focus />);
    await screen.findByRole('table');
    await waitFor(() => expect(scroll).toHaveBeenCalled());
    expect(scroll.mock.instances[0]).toBe(
      screen.getByRole('region', { name: 'Overtime' }),
    );
  });

  it('never shows amounts the server leaves out', async () => {
    api.getTimesheetOvertime.mockResolvedValue(week(false));
    const { container } = render(<TimesheetOvertime timesheetId="sheet-1" />);
    await screen.findByRole('table');
    expect(container.textContent).not.toContain('₦');
    expect(screen.getByText('Approving this week adds 7.5 hours')).toBeInTheDocument();
  });

  it('shows nothing while overtime is off, and a plain error otherwise', async () => {
    api.getTimesheetOvertime.mockRejectedValueOnce(refused(404, 'Cannot GET'));
    const { container, unmount } = render(
      <TimesheetOvertime timesheetId="sheet-1" />,
    );
    await waitFor(() => expect(container).toBeEmptyDOMElement());
    unmount();

    api.getTimesheetOvertime.mockRejectedValueOnce(refused(500, 'stack'));
    api.getTimesheetOvertime.mockResolvedValueOnce(week(true));
    render(<TimesheetOvertime timesheetId="sheet-1" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(screen.queryByText(/stack/)).toBeNull();
    expect(await screen.findByRole('table')).toBeInTheDocument();
  });
});

describe('Overtime in the time report (M05-11)', () => {
  const report: TimeReport = {
    from: '2026-12-14',
    to: '2026-12-20',
    totalSeconds: 0,
    billableSeconds: 0,
    unconfirmedSeconds: 0,
    byEmployee: [],
    byProject: [],
    byClient: [],
    missing: [],
  };

  it('adds normal hours, extra hours and the claim status when overtime is on', () => {
    const { unmount } = render(
      <TimeReportView
        report={{
          ...report,
          overtime: [
            {
              employee: { id: 'musa', firstname: 'Musa', lastname: 'Bello' },
              week: '2026-12-14',
              normalSeconds: 115_200,
              extraSeconds: 27_000,
              claims: ['approved'],
              hasShortfall: true,
            },
            {
              employee: { id: 'ada', firstname: 'Ada', lastname: 'Obi' },
              week: '2026-12-14',
              normalSeconds: 115_200,
              extraSeconds: 3_600,
              claims: [],
              hasShortfall: false,
            },
          ],
        }}
      />,
    );
    const section = screen.getByRole('region', { name: 'Overtime' });
    const row = within(section).getByText('Musa Bello').closest('tr') as HTMLElement;
    expect(row).toHaveTextContent('32h 00m');
    expect(row).toHaveTextContent('7h 30m');
    expect(row).toHaveTextContent('Approved');
    expect(row).toHaveTextContent('Fewer hours than were claimed');
    const other = within(section).getByText('Ada Obi').closest('tr') as HTMLElement;
    expect(other).toHaveTextContent('No claim');
    expect(other).not.toHaveTextContent('Fewer hours than were claimed');
    unmount();

    render(<TimeReportView report={report} />);
    expect(screen.queryByRole('region', { name: 'Overtime' })).toBeNull();
  });
});
