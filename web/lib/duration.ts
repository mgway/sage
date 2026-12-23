const PLAIN_MINUTES = /^[1-9]\d*$/;
const DURATION_PART = /(\d+(?:\.\d+)?)\s*(hours?|hrs?|h|minutes?|mins?|m)(?![a-z])/gi;

/**
 * Parse a recipe duration entered as plain minutes ("45") or hours/minutes
 * ("3h 45m", "3 hours 45 minutes", "1.5h"). Returns null when blank and
 * undefined when invalid.
 */
export function parseDurationMinutes(value: string): number | null | undefined {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  if (PLAIN_MINUTES.test(trimmed)) {
    return Number(trimmed);
  }
  let totalMinutes = 0;
  let sawHours = false;
  let sawMinutes = false;
  let consumed = '';
  let lastIndex = 0;

  DURATION_PART.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = DURATION_PART.exec(trimmed)) !== null) {
    const gap = trimmed.slice(lastIndex, match.index);
    if (lastIndex === 0 ? gap.trim() !== '' : !/^[\s,]*(?:and\s+)?$/i.test(gap)) {
      return undefined;
    }
    const amount = Number(match[1]);
    const unit = match[2].toLowerCase();
    if (!Number.isFinite(amount) || amount < 0) {
      return undefined;
    }
    if (unit.startsWith('h')) {
      if (sawHours) {
        return undefined;
      }
      sawHours = true;
      totalMinutes += amount * 60;
    } else {
      if (sawMinutes) {
        return undefined;
      }
      sawMinutes = true;
      totalMinutes += amount;
    }
    consumed += match[0];
    lastIndex = DURATION_PART.lastIndex;
  }

  if (!consumed || trimmed.slice(lastIndex).trim() !== '') {
    return undefined;
  }
  const rounded = Math.round(totalMinutes);
  return rounded >= 1 ? rounded : undefined;
}

export function formatDuration(minutes: number | null | undefined, style: 'short' | 'long' = 'short'): string {
  if (!minutes || minutes <= 0) {
    return '';
  }
  const hours = Math.floor(minutes / 60);
  const rem = minutes % 60;
  if (style === 'long') {
    const parts: string[] = [];
    if (hours > 0) {
      parts.push(`${hours} ${hours === 1 ? 'hour' : 'hours'}`);
    }
    if (rem > 0) {
      parts.push(`${rem} ${rem === 1 ? 'minute' : 'minutes'}`);
    }
    return parts.join(' ');
  }
  if (hours > 0 && rem > 0) {
    return `${hours}h ${rem}m`;
  }
  if (hours > 0) {
    return `${hours}h`;
  }
  return `${rem}m`;
}
