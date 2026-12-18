export const shorthands = undefined;

export async function up(pgm) {
  pgm.sql(`
    CREATE TABLE audit_logs (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid,
      action text NOT NULL,
      resource_type text NOT NULL,
      resource_id uuid,
      ip inet,
      user_agent text,
      email_hash text,
      created_at timestamptz NOT NULL DEFAULT now()
    );

    CREATE INDEX audit_logs_user_created_idx
      ON audit_logs (user_id, created_at DESC);
    CREATE INDEX audit_logs_created_idx
      ON audit_logs (created_at);

    CREATE FUNCTION prevent_audit_log_mutation()
    RETURNS trigger
    LANGUAGE plpgsql
    AS $$
    BEGIN
      RAISE EXCEPTION 'audit_logs is append-only';
    END;
    $$;

    CREATE TRIGGER audit_logs_append_only
      BEFORE UPDATE OR DELETE ON audit_logs
      FOR EACH ROW EXECUTE FUNCTION prevent_audit_log_mutation();
  `);
}

export async function down(pgm) {
  pgm.sql(`
    DROP TABLE audit_logs;
    DROP FUNCTION prevent_audit_log_mutation();
  `);
}
