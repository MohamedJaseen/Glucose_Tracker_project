function daysInMonth(year, month) {
  if (month === 2) {
    const leapYear = year % 400 === 0 || (year % 4 === 0 && year % 100 !== 0);
    return leapYear ? 29 : 28;
  }
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

export function isValidDateString(date) {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return false;
  }

  const year = Number(date.slice(0, 4));
  const month = Number(date.slice(5, 7));
  const day = Number(date.slice(8, 10));

  return (
    year >= 1 &&
    month >= 1 &&
    month <= 12 &&
    day >= 1 &&
    day <= daysInMonth(year, month)
  );
}

export function isValidMonthString(month) {
  return (
    typeof month === "string" &&
    /^\d{4}-\d{2}$/.test(month) &&
    isValidDateString(`${month}-01`)
  );
}

function assertDateString(date) {
  if (!isValidDateString(date)) {
    throw new RangeError("Date must be a valid YYYY-MM-DD string.");
  }
}

export function monthRange(month) {
  if (!isValidMonthString(month)) {
    throw new RangeError("Month must be a valid YYYY-MM string.");
  }

  const year = Number(month.slice(0, 4));
  const monthNumber = Number(month.slice(5, 7));
  const lastDay = daysInMonth(year, monthNumber);

  return {
    from: `${month}-01`,
    to: `${month}-${String(lastDay).padStart(2, "0")}`,
  };
}

export function daily(date) {
  assertDateString(date);
  return { from: date, to: date };
}

export function monthToDate(date) {
  assertDateString(date);
  return { from: `${date.slice(0, 7)}-01`, to: date };
}

export function previousMonth(date) {
  assertDateString(date);
  const year = Number(date.slice(0, 4));
  const month = Number(date.slice(5, 7));
  const previousYear = month === 1 ? year - 1 : year;
  const previousMonthNumber = month === 1 ? 12 : month - 1;
  const monthText = String(previousMonthNumber).padStart(2, "0");
  const lastDay = daysInMonth(previousYear, previousMonthNumber);

  return {
    from: `${String(previousYear).padStart(4, "0")}-${monthText}-01`,
    to: `${String(previousYear).padStart(4, "0")}-${monthText}-${String(lastDay).padStart(2, "0")}`,
  };
}
