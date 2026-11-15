import { describe, expect, it } from 'vitest';
import { attendanceTime } from './attendance-time';

describe('Madrid attendance time', () => {
  it('formats winter and summer instants independently of the browser timezone', () => {
    expect(attendanceTime('2026-11-07T07:15:00Z')).toBe('08:15');
    expect(attendanceTime('2026-07-07T07:15:00Z')).toBe('09:15');
  });
});
