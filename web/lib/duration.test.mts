import assert from 'node:assert/strict';
import {describe, it} from 'node:test';
import {formatDuration, parseDurationMinutes} from './duration.ts';

describe('parseDurationMinutes', () => {
  it('parses plain minutes and blanks', () => {
    assert.equal(parseDurationMinutes(''), null);
    assert.equal(parseDurationMinutes('   '), null);
    assert.equal(parseDurationMinutes('45'), 45);
    assert.equal(parseDurationMinutes('120'), 120);
  });

  it('parses hours and minutes in short and long forms', () => {
    assert.equal(parseDurationMinutes('3h 45m'), 225);
    assert.equal(parseDurationMinutes('3 hours 45 minutes'), 225);
    assert.equal(parseDurationMinutes('3 hrs, 45 mins'), 225);
    assert.equal(parseDurationMinutes('2 hours and 15 minutes'), 135);
    assert.equal(parseDurationMinutes('1h30m'), 90);
    assert.equal(parseDurationMinutes('1.5h'), 90);
    assert.equal(parseDurationMinutes('45m'), 45);
    assert.equal(parseDurationMinutes('2 hours'), 120);
  });

  it('rejects invalid or zero durations', () => {
    assert.equal(parseDurationMinutes('0'), undefined);
    assert.equal(parseDurationMinutes('0h 0m'), undefined);
    assert.equal(parseDurationMinutes('-10'), undefined);
    assert.equal(parseDurationMinutes('about 30m'), undefined);
    assert.equal(parseDurationMinutes('1h 2h'), undefined);
    assert.equal(parseDurationMinutes('30 seconds'), undefined);
  });
});

describe('formatDuration', () => {
  it('formats short durations', () => {
    assert.equal(formatDuration(null), '');
    assert.equal(formatDuration(45), '45m');
    assert.equal(formatDuration(60), '1h');
    assert.equal(formatDuration(225), '3h 45m');
  });

  it('formats long durations', () => {
    assert.equal(formatDuration(1, 'long'), '1 minute');
    assert.equal(formatDuration(45, 'long'), '45 minutes');
    assert.equal(formatDuration(60, 'long'), '1 hour');
    assert.equal(formatDuration(120, 'long'), '2 hours');
    assert.equal(formatDuration(225, 'long'), '3 hours 45 minutes');
  });
});
