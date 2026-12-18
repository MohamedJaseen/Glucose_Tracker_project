export function createReminderProcessor({ reminderRepository, clock, logger }) {
  return async function processDailyReminders() {
    const date = clock.today();
    const userIds = await reminderRepository.findPatientsNeedingReminder(date);

    for (const userId of userIds) {
      logger.info({ event: "reminder.due", userId, date });
    }

    return userIds.length;
  };
}
