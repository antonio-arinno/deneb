const madridTime = new Intl.DateTimeFormat('es-ES', {
  timeZone: 'Europe/Madrid',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

export function attendanceTime(instant: string): string {
  return madridTime.format(new Date(instant));
}
