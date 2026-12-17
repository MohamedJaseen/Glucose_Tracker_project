function numberOrNull(value) {
  return value === null || value === undefined ? null : Number(value);
}

export function normalizeStats({ count, highest, lowest, average }) {
  const normalizedCount = Number(count);

  if (normalizedCount === 0) {
    return { count: 0, highest: null, lowest: null, average: null };
  }

  return {
    count: normalizedCount,
    highest: numberOrNull(highest),
    lowest: numberOrNull(lowest),
    average: numberOrNull(average),
  };
}
