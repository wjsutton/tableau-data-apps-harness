// Merge freeze (PRD §12.1/§12.3): no harness merges Tue–Thu, Europe/London time, unless the PR
// carries the `emergency-fix` label.

export const FREEZE_DAYS = ['Tue', 'Wed', 'Thu'];
export const OVERRIDE_LABEL = 'emergency-fix';
export const TIMEZONE = 'Europe/London';

/** Weekday abbreviation (Mon..Sun) of `date` in Europe/London (handles GMT/BST). */
export function londonWeekday(date) {
  return new Intl.DateTimeFormat('en-GB', { timeZone: TIMEZONE, weekday: 'short' }).format(date);
}

/** Local date-time string in Europe/London, for messages. */
export function londonString(date) {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: TIMEZONE, weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', timeZoneName: 'short',
  }).format(date);
}

/**
 * @param {Date} date
 * @param {string[]} labels PR label names
 * @returns {{frozen: boolean, blocked: boolean, weekday: string, reason: string}}
 */
export function checkFreeze(date, labels = []) {
  const weekday = londonWeekday(date);
  const frozen = FREEZE_DAYS.includes(weekday);
  const override = labels.includes(OVERRIDE_LABEL);
  const blocked = frozen && !override;
  const when = londonString(date);
  let reason;
  if (!frozen) reason = `Not a freeze day (${when}).`;
  else if (override) reason = `Freeze day (${when}) but PR is labelled \`${OVERRIDE_LABEL}\`.`;
  else reason = `Merge freeze: harness merges are blocked Tue–Thu UK time (${when}). Wait until Friday, or add the \`${OVERRIDE_LABEL}\` label for a genuine emergency.`;
  return { frozen, blocked, weekday, reason };
}
