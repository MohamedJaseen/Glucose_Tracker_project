export function createReadingController({ readingService }) {
  return {
    async create(req, res) {
      const reading = await readingService.create({
        ...req.body,
        userId: req.user.id,
      });
      return res.status(201).json({ reading });
    },

    async update(req, res) {
      const reading = await readingService.update({
        ...req.body,
        id: req.params.id,
        userId: req.user.id,
      });
      return res.status(200).json({ reading });
    },

    async delete(req, res) {
      await readingService.delete({
        id: req.params.id,
        userId: req.user.id,
      });
      return res.status(204).end();
    },

    async list(req, res) {
      const readings = await readingService.list({
        userId: req.user.id,
        date: req.query.date,
      });
      return res.status(200).json({ readings });
    },
  };
}
