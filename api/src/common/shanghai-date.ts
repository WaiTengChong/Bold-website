/** Today’s calendar date in Asia/Shanghai as YYYY-MM-DD */
export function shanghaiTodayIso(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai" }).format(new Date());
}