import { describe, expect, it } from 'vitest';
import { formatMinutes, toUkLocalInput, ukInstantsFor } from './dates';
import {
  ageFrom,
  calendarDaysInclusive,
  formatCalendarDate,
  formatCalendarRange,
  formatDateTime,
  ukToday,
} from './dates';

describe('UK date formatting', () => {
  it('shows UTC timestamps in UK winter time (GMT)', () => {
    expect(formatDateTime('2026-01-15T09:05:00Z')).toBe('15 Jan 2026, 09:05');
  });

  it('applies British Summer Time', () => {
    expect(formatDateTime('2026-07-01T09:05:00Z')).toBe('1 Jul 2026, 10:05');
  });

  it('handles the spring-forward boundary', () => {
    // Clocks go forward at 01:00 UTC on 29 March 2026.
    expect(formatDateTime('2026-03-29T00:30:00Z')).toBe('29 Mar 2026, 00:30');
    expect(formatDateTime('2026-03-29T01:30:00Z')).toBe('29 Mar 2026, 02:30');
  });

  it('does not shift calendar dates', () => {
    expect(formatCalendarDate('1950-07-04')).toBe('4 Jul 1950');
  });

  it('uses the UK date for today, not the browser date', () => {
    // 23:30 UTC on 30 June is 00:30 on 1 July in London.
    expect(ukToday(new Date('2026-06-30T23:30:00Z'))).toBe('2026-07-01');
  });

  it('calculates age on the UK date', () => {
    expect(ageFrom('1950-07-01', new Date('2026-06-30T23:30:00Z'))).toBe(76);
    expect(ageFrom('1950-07-02', new Date('2026-06-30T23:30:00Z'))).toBe(75);
  });
});

describe('calendar ranges', () => {
  it('shortens ranges without losing the year', () => {
    expect(formatCalendarRange('2026-12-22', '2026-12-22')).toBe('22 Dec 2026');
    expect(formatCalendarRange('2026-12-22', '2026-12-26')).toBe('22 – 26 Dec 2026');
    expect(formatCalendarRange('2026-11-30', '2026-12-02')).toBe('30 Nov – 2 Dec 2026');
    expect(formatCalendarRange('2026-12-29', '2027-01-02')).toBe('29 Dec 2026 – 2 Jan 2027');
  });

  it('adds weekdays when asked', () => {
    expect(formatCalendarRange('2026-12-22', '2026-12-26', { weekday: true })).toBe(
      'Tue 22 Dec – Sat 26 Dec 2026',
    );
  });

  it('counts both ends, across the clock change', () => {
    expect(calendarDaysInclusive('2026-12-22', '2026-12-22')).toBe(1);
    expect(calendarDaysInclusive('2026-12-22', '2026-12-26')).toBe(5);
    expect(calendarDaysInclusive('2027-03-27', '2027-03-29')).toBe(3);
  });
});

describe('UK wall-clock times', () => {
  it.each([
    ['winter', '2026-12-17T09:05', ['2026-12-17T09:05:00.000Z']],
    ['summer', '2026-07-17T09:05', ['2026-07-17T08:05:00.000Z']],
    ['the hour that does not exist', '2026-03-29T01:30', []],
    [
      'the hour that happens twice',
      '2026-10-25T01:30',
      ['2026-10-25T00:30:00.000Z', '2026-10-25T01:30:00.000Z'],
    ],
    ['not a time', '', []],
  ])('%s', (_name, local, expected) => {
    expect(ukInstantsFor(local)).toEqual(expected);
  });

  it('round-trips a timestamp into an input value', () => {
    expect(toUkLocalInput('2026-07-17T23:30:00Z')).toBe('2026-07-18T00:30');
  });

  it('words durations', () => {
    expect([0, 45, 60, 95].map(formatMinutes)).toEqual(['0 min', '45 min', '1 h', '1 h 35 min']);
  });
});
