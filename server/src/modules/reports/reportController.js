export function createReportController({ reportService }) {
  return {
    async getTrend(req, res) {
      const trend = await reportService.getTrend({
        userId: req.user.id,
        month: req.query.month,
      });
      return res.status(200).json(trend);
    },

    async getReport(req, res) {
      const report = await reportService.getReport({
        userId: req.user.id,
        date: req.query.date,
      });
      return res.status(200).json(report);
    },
  };
}
