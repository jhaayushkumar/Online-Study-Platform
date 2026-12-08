/**
 * @file secToDuration.js
 * @description Duration formatting utility for the StudyX platform
 * @module utils/secToDuration
 * 
 * Converts total seconds into human-readable duration format.
 * Returns formatted string like "2h 30m" or "45m 30s" or "30s"
 * based on the duration length. Used for displaying video/course durations.
 */

function convertSecondsToDuration(totalSeconds) {
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = Math.floor((totalSeconds % 3600) % 60)

  if (hours > 0) {
    return `${hours}h ${minutes}m`
  } else if (minutes > 0) {
    return `${minutes}m ${seconds}s`
  } else {
    return `${seconds}s`
  }
}

function convertDurationToSeconds(duration) {
  if (typeof duration === 'number' && Number.isFinite(duration)) return duration;
  if (typeof duration !== 'string' || !duration.trim()) return 0;

  const parts = duration.trim().split(':').map(Number);
  if (parts.length === 2 && parts.every(Number.isFinite)) {
    return parts[0] * 60 + parts[1];
  }
  if (parts.length === 3 && parts.every(Number.isFinite)) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }

  const seconds = Number(duration);
  return Number.isFinite(seconds) ? seconds : 0;
}

module.exports = {
  convertSecondsToDuration,
  convertDurationToSeconds,
}
