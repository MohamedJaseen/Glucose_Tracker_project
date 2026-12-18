export function createAccessController({ accessService }) {
  return {
    async grant(req, res) {
      const result = await accessService.grant({
        user: req.user,
        doctorEmail: req.body.doctorEmail,
      });
      return res.status(200).json(result);
    },

    async list(req, res) {
      const access = await accessService.listForPatient({ user: req.user });
      return res.status(200).json({ access });
    },

    async revoke(req, res) {
      await accessService.revoke({
        user: req.user,
        accessId: req.params.id,
      });
      return res.status(204).end();
    },

    async listPatients(req, res) {
      const patients = await accessService.listPatientsForDoctor({
        user: req.user,
      });
      return res.status(200).json({ patients });
    },

    async patientReadings(req, res) {
      const result = await accessService.getPatientReadings({
        user: req.user,
        patientId: req.params.patientId,
        date: req.query.date,
        page: req.query.page === undefined ? 1 : Number(req.query.page),
        limit: req.query.limit === undefined ? 20 : Number(req.query.limit),
      });
      if (req.query.date !== undefined) {
        return res.status(200).json({ readings: result });
      }
      return res.status(200).json(result);
    },

    async patientReport(req, res) {
      const report = await accessService.getPatientReport({
        user: req.user,
        patientId: req.params.patientId,
        date: req.query.date,
      });
      return res.status(200).json(report);
    },
  };
}
