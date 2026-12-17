export function createReportController({ reportService }) {
  return {
    async getReport(req, res) {
      const report = await reportService.getReport({
        userId: req.user.id,
        date: req.query.date,
      });
      return res.status(200).json(report);
    },
  };
}
