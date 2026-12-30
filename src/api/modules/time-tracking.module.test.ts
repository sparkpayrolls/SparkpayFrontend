import { TimeTrackingModule } from './time-tracking.module';

describe('What the overtime screens ask the server for (M05-11)', () => {
  const get = jest.fn().mockResolvedValue({ data: { data: {} } });
  const put = jest.fn().mockResolvedValue({ data: { data: {} } });
  const time = new TimeTrackingModule(() => ({ get, put } as never));

  it('sends the setting without the list of types', async () => {
    await time.saveOvertimeSettings({
      enabled: true,
      normalHours: 8,
      workingDayTypeId: 'type-1',
      restDayTypeId: null,
      holidayTypeId: null,
      claimTypes: [],
    } as never);
    expect(put).toHaveBeenCalledWith(
      '/hr/time-settings/overtime',
      {
        enabled: true,
        normalHours: 8,
        workingDayTypeId: 'type-1',
        restDayTypeId: null,
        holidayTypeId: null,
      },
      undefined,
    );
  });

  it('reads the setting and a week', async () => {
    await time.getOvertimeSettings();
    expect(get).toHaveBeenLastCalledWith('/hr/time-settings/overtime', undefined);
    await time.getTimesheetOvertime('sheet-1');
    expect(get).toHaveBeenLastCalledWith(
      '/hr/timesheets/sheet-1/overtime',
      undefined,
    );
  });
});
