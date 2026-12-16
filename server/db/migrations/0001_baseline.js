export const shorthands = undefined;

export async function up(pgm) {
  pgm.createExtension("citext", { ifNotExists: true });
}

export async function down(pgm) {
  pgm.dropExtension("citext", { ifExists: true });
}
