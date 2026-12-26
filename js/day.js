/* day.js: days as this site writes them. The Monitor and the board of Passion Agent both use it. */

export const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

/** The day something was read or filmed, with its age once it is more than a day and a half old. */
export function dayText(iso, now = Date.now()) {
    const d = new Date(iso);
    if (!Number.isFinite(d.getTime())) return '';
    const month = MONTHS[d.getMonth()];
    const days = Math.round((now - d.getTime()) / 86400000);
    return `${d.getDate()} ${month[0]}${month.slice(1).toLowerCase()} ${d.getFullYear()}${days >= 2 ? `, ${days} days ago` : ''}`;
}
