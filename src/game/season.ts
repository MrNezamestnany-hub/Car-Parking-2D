/**
 * Automatically checks whether the current date falls inside the Christmas season:
 * December 1 through January 6 (inclusive).
 * Outside this window, the UI automatically returns to its standard look.
 */
export function isChristmasSeason(date: Date = new Date()): boolean {
  const month = date.getMonth(); // 0 = Jan, 11 = Dec
  const day = date.getDate();
  return (month === 11 && day >= 1) || (month === 0 && day <= 6);
}
