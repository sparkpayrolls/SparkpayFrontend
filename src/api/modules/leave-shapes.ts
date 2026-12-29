import {
  EmployeeLeaveBalances,
  LeaveBalance,
  LeaveBalanceRow,
  LeaveCalendar,
  LeaveCalendarDay,
  LeaveCalendarPage,
  LeaveCalendarPerson,
  LeaveTypeBalance,
  PaginationMeta,
} from '../types';

/**
 * M04-10 round 2: the redrawn calendar and balances were drawn before the
 * server answers were final. These turn either answer, the older one in the
 * API contract or the newer paged one, into the one shape the screens read.
 * Change them here if the server settles on something else.
 */

const isObject = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object';

/** Every date from `from` to `to`, both included (YYYY-MM-DD). */
export const datesBetween = (from: string, to: string) => {
  const dates: string[] = [];
  const day = new Date(`${from}T00:00:00Z`);
  const last = new Date(`${to}T00:00:00Z`);
  while (day <= last && dates.length < 400) {
    dates.push(day.toISOString().slice(0, 10));
    day.setUTCDate(day.getUTCDate() + 1);
  }

  return dates;
};

/** 1 is Monday, as the server counts work days. */
const isoWeekday = (date: string) =>
  new Date(`${date}T00:00:00Z`).getUTCDay() || 7;

/** Waiting first, then by first day off, then by name. */
export const calendarOrder = (a: LeaveCalendarPerson, b: LeaveCalendarPerson) => {
  const waiting = (one: LeaveCalendarPerson) =>
    one.entries.some((entry) => entry.status === 'pending') ? 0 : 1;
  const first = (one: LeaveCalendarPerson) =>
    one.entries.map((entry) => entry.from).sort()[0] || '';
  const name = (one: LeaveCalendarPerson) =>
    `${one.employee.firstname || ''} ${one.employee.lastname || ''}`;

  return (
    waiting(a) - waiting(b) ||
    first(a).localeCompare(first(b)) ||
    name(a).localeCompare(name(b))
  );
};

/** The older calendar answer, paged here (it sends everyone at once). */
export const calendarFromOld = (
  old: LeaveCalendar,
  page: number,
  perPage: number,
): LeaveCalendarPage => {
  const holidays = new Map(old.holidays.map((one) => [one.date, one.name]));
  const days: LeaveCalendarDay[] = datesBetween(old.from, old.to).map(
    (date) => ({
      date,
      ...(holidays.has(date) ? { holiday: holidays.get(date) } : {}),
      workDay: old.workDays.includes(isoWeekday(date)),
      awayApproved: old.awayCount?.[date] ?? 0,
    }),
  );
  const byPerson = new Map<string, LeaveCalendarPerson>();
  old.leave.forEach((entry) => {
    const person = byPerson.get(entry.person.id) || {
      employee: entry.person,
      entries: [],
    };
    person.entries.push({
      id: entry.id,
      from: entry.from,
      to: entry.to,
      startsMidday: entry.startsMidday,
      endsMidday: entry.endsMidday,
      status: entry.status || (entry.waiting ? 'pending' : 'approved'),
      label: entry.policyName,
    });
    byPerson.set(entry.person.id, person);
  });
  const people = Array.from(byPerson.values()).sort(calendarOrder);

  return {
    days,
    people: people.slice((page - 1) * perPage, page * perPage),
    total: people.length,
  };
};

/** Either calendar answer, as the screen reads it. */
export const calendarPage = (
  data: unknown,
  meta: PaginationMeta | undefined,
  page: number,
  perPage: number,
): LeaveCalendarPage => {
  if (isObject(data) && Array.isArray(data.days) && Array.isArray(data.people)) {
    const people = data.people as LeaveCalendarPerson[];

    return {
      days: data.days as LeaveCalendarDay[],
      people,
      total: meta?.total ?? people.length,
    };
  }

  return calendarFromOld(data as LeaveCalendar, page, perPage);
};

/** total = yearly + carried over + adjusted - lapsed, when the server leaves it out. */
const totalOf = (balance: LeaveBalance) =>
  balance.total ??
  balance.yearly + balance.carriedOver + balance.adjusted - balance.lapsed;
const usedOf = (balance: LeaveBalance) =>
  balance.used ?? balance.approved + balance.pending;

/**
 * One row of the balances list. The older answer has every leave type per
 * person; the row shows the chosen one, or annual leave when none is chosen.
 */
export const balanceRowFromOld = (
  person: EmployeeLeaveBalances,
  policyId?: string,
): LeaveBalanceRow | null => {
  const balance = policyId
    ? person.balances.find((one) => one.policyId === policyId)
    : person.balances.find((one) => one.type === 'annual');
  if (!balance) return null;

  return {
    employee: person.employee as LeaveBalanceRow['employee'],
    left: balance.available,
    total: totalOf(balance),
    used: usedOf(balance),
    booked: person.booked ?? balance.pending,
    carriedOver: balance.carriedOver,
    // the value is only for annual leave, and only when the server sends it
    ...(balance.type === 'annual' && person.unusedValueKobo !== undefined
      ? { value: person.unusedValueKobo }
      : {}),
  };
};

export const balanceRows = (
  data: unknown,
  policyId?: string,
): LeaveBalanceRow[] => {
  if (!Array.isArray(data)) return [];

  return data
    .map((row) =>
      isObject(row) && 'left' in row
        ? (row as LeaveBalanceRow)
        : balanceRowFromOld(row as EmployeeLeaveBalances, policyId),
    )
    .filter((row): row is LeaveBalanceRow => !!row);
};

/**
 * One person's balances, as both the older and newer answers send them, in
 * the older shape that record leave and adjust already use, with the newer
 * numbers filled in.
 */
export type LeaveBalanceItem = LeaveBalance & {
  total: number;
  used: number;
  booked: number;
};

export const balanceItems = (data: unknown, year?: number): LeaveBalanceItem[] => {
  if (!Array.isArray(data)) return [];

  return data.map((row) => {
    if (isObject(row) && isObject(row.policy)) {
      const one = row as unknown as LeaveTypeBalance & { year?: number };

      return {
        policyId: one.policy.id,
        name: one.policy.name,
        type: one.policy.type,
        paid: true,
        year: one.year ?? year ?? new Date().getFullYear(),
        yearly: one.total,
        earned: one.total,
        carriedOver: one.carriedOver,
        carryExpiresOn: null,
        lapsed: 0,
        adjusted: 0,
        approved: one.used,
        pending: 0,
        available: one.left,
        total: one.total,
        used: one.used,
        booked: one.booked,
      };
    }
    const old = row as LeaveBalance & { booked?: number };

    return {
      ...old,
      total: totalOf(old),
      used: usedOf(old),
      booked: old.booked ?? old.pending,
    };
  });
};
