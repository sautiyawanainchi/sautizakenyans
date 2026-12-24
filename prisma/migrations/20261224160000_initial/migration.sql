CREATE TABLE "statements" (
    "seq" INTEGER NOT NULL,
    "id" VARCHAR(64) NOT NULL,
    "summary" TEXT NOT NULL,
    "speaker" TEXT NOT NULL,
    "party" VARCHAR(32) NOT NULL,
    "party_name" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "said_on" VARCHAR(10) NOT NULL,
    "source_url" TEXT,
    "media_kind" VARCHAR(12) NOT NULL,
    "media_count" INTEGER NOT NULL,
    "created_at" VARCHAR(40) NOT NULL,
    "prev_hash" CHAR(64) NOT NULL,
    "record_hash" CHAR(64) NOT NULL,

    CONSTRAINT "statements_pkey" PRIMARY KEY ("seq"),
    CONSTRAINT "statements_id_key" UNIQUE ("id"),
    CONSTRAINT "statements_media_kind_check" CHECK ("media_kind" IN ('video', 'image')),
    CONSTRAINT "statements_media_count_check" CHECK ("media_count" BETWEEN 1 AND 4)
);

CREATE TABLE "media" (
    "id" VARCHAR(64) NOT NULL,
    "statement_id" VARCHAR(64) NOT NULL,
    "kind" VARCHAR(12) NOT NULL,
    "mime" VARCHAR(100) NOT NULL,
    "ext" VARCHAR(12) NOT NULL,
    "size" INTEGER NOT NULL,
    "sha256" CHAR(64) NOT NULL,
    "disk_name" VARCHAR(200) NOT NULL,
    "poster_name" VARCHAR(200),
    "poster_sha256" CHAR(64),
    "poster_size" INTEGER,
    "sort_order" INTEGER NOT NULL,
    "created_at" VARCHAR(40) NOT NULL,

    CONSTRAINT "media_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "media_disk_name_key" UNIQUE ("disk_name"),
    CONSTRAINT "media_statement_id_fkey" FOREIGN KEY ("statement_id") REFERENCES "statements"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "media_kind_check" CHECK ("kind" IN ('video', 'image')),
    CONSTRAINT "media_size_check" CHECK ("size" > 0),
    CONSTRAINT "media_poster_metadata_check" CHECK (
        ("poster_name" IS NULL AND "poster_sha256" IS NULL AND "poster_size" IS NULL)
        OR ("poster_name" IS NOT NULL AND "poster_sha256" IS NOT NULL AND "poster_size" > 0)
    )
);

CREATE TABLE "submission_guards" (
    "id" SERIAL NOT NULL,
    "ip_hash" CHAR(64) NOT NULL,
    "fingerprint" CHAR(64) NOT NULL,
    "statement_id" VARCHAR(64) NOT NULL,
    "created_at" VARCHAR(40) NOT NULL,

    CONSTRAINT "submission_guards_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "submission_guards_statement_id_key" UNIQUE ("statement_id"),
    CONSTRAINT "submission_guards_ip_hash_fingerprint_key" UNIQUE ("ip_hash", "fingerprint"),
    CONSTRAINT "submission_guards_statement_id_fkey" FOREIGN KEY ("statement_id") REFERENCES "statements"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "submission_guards_ip_hash_check" CHECK (length("ip_hash") = 64),
    CONSTRAINT "submission_guards_fingerprint_check" CHECK (length("fingerprint") = 64)
);

CREATE TABLE "archive_events" (
    "seq" INTEGER NOT NULL,
    "statement_id" VARCHAR(64) NOT NULL,
    "statement_hash" CHAR(64) NOT NULL,
    "reason" TEXT NOT NULL,
    "archived_at" VARCHAR(40) NOT NULL,
    "prev_hash" CHAR(64) NOT NULL,
    "event_hash" CHAR(64) NOT NULL,

    CONSTRAINT "archive_events_pkey" PRIMARY KEY ("seq"),
    CONSTRAINT "archive_events_statement_id_key" UNIQUE ("statement_id"),
    CONSTRAINT "archive_events_statement_id_fkey" FOREIGN KEY ("statement_id") REFERENCES "statements"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "statements_said_on_seq_idx" ON "statements"("said_on" DESC, "seq" DESC);
CREATE INDEX "media_statement_id_sort_order_id_idx" ON "media"("statement_id", "sort_order", "id");

CREATE FUNCTION reject_append_only_mutation() RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    RAISE EXCEPTION '% is append only', TG_TABLE_NAME USING ERRCODE = '55000';
END;
$$;

CREATE TRIGGER "statements_append_only"
BEFORE UPDATE OR DELETE ON "statements"
FOR EACH ROW EXECUTE FUNCTION reject_append_only_mutation();

CREATE TRIGGER "media_append_only"
BEFORE UPDATE OR DELETE ON "media"
FOR EACH ROW EXECUTE FUNCTION reject_append_only_mutation();

CREATE TRIGGER "submission_guards_append_only"
BEFORE UPDATE OR DELETE ON "submission_guards"
FOR EACH ROW EXECUTE FUNCTION reject_append_only_mutation();

CREATE TRIGGER "archive_events_append_only"
BEFORE UPDATE OR DELETE ON "archive_events"
FOR EACH ROW EXECUTE FUNCTION reject_append_only_mutation();
