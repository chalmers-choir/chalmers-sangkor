-- Reset only legacy media placements; retain publication text, visibility, and history.
-- Replace a rich-text image with its caption, if any, so text is not lost.
CREATE FUNCTION pg_temp.clear_legacy_images(value jsonb) RETURNS jsonb
LANGUAGE plpgsql AS $$
DECLARE
  result jsonb;
BEGIN
  IF jsonb_typeof(value) = 'array' THEN
    SELECT coalesce(jsonb_agg(pg_temp.clear_legacy_images(element) ORDER BY ordinal), '[]'::jsonb)
      INTO result FROM jsonb_array_elements(value) WITH ORDINALITY AS a(element, ordinal);
  ELSIF jsonb_typeof(value) = 'object' THEN
    IF value->>'type' = 'image' AND value#>>'{attrs,src}' LIKE '/media/%/' THEN
      IF coalesce(value#>>'{attrs,caption}', '') = '' THEN RETURN '{"type":"paragraph"}'::jsonb; END IF;
      RETURN jsonb_build_object('type', 'paragraph', 'content', jsonb_build_array(
        jsonb_build_object('type', 'text', 'text', value#>>'{attrs,caption}')));
    END IF;
    SELECT coalesce(jsonb_object_agg(key, pg_temp.clear_legacy_images(val)), '{}'::jsonb)
      INTO result FROM jsonb_each(value) AS e(key, val);
    IF result->>'image' LIKE '/media/%/' THEN
      result := result || '{"image":"","imageAlt":"","imageCredit":"","alt":"","credit":""}'::jsonb;
    END IF;
    IF result->>'conductorImage' LIKE '/media/%/' THEN
      result := result || '{"conductorImage":"","conductorImageAlt":"","conductorImageCredit":""}'::jsonb;
    END IF;
  ELSE
    RETURN value;
  END IF;
  RETURN result;
END
$$;
--> statement-breakpoint
CREATE FUNCTION pg_temp.reset_media(value jsonb, unit_id text) RETURNS jsonb
LANGUAGE plpgsql AS $$
DECLARE
  result jsonb := pg_temp.clear_legacy_images(value);
BEGIN
  IF result IS NULL OR result->>'image' IS DISTINCT FROM '' THEN RETURN result; END IF;
  CASE unit_id
    WHEN 'front-page:home' THEN
      RETURN result || '{"image":"/images/choir-outdoors.webp","alt":"Chalmers Sångkör sjunger tillsammans under Valborg i Göteborg.","credit":"Eric Ljungberg / CFFC","focal":{"x":53,"y":50}}'::jsonb;
    WHEN 'choir:kk' THEN
      RETURN result || '{"image":"/images/chamber-choir.webp","alt":"Kammarkören sjunger under ledning av sin dirigent.","credit":""}'::jsonb;
    WHEN 'choir:mk' THEN
      RETURN result || '{"image":"/images/men-choir.webp","alt":"Manskören samlad för ett framträdande.","credit":""}'::jsonb;
    WHEN 'choir:dk' THEN
      RETURN result || '{"image":"/images/women-choir.webp","alt":"Damkören tillsammans på scen.","credit":""}'::jsonb;
    ELSE RETURN result;
  END CASE;
END
$$;
--> statement-breakpoint
WITH reset AS (
  SELECT id, pg_temp.reset_media(working,id) AS working,
             pg_temp.reset_media(current,id) AS current,
             pg_temp.reset_media(previous,id) AS previous
    FROM publication_unit
)
UPDATE publication_unit p SET working = reset.working, current = reset.current,
  previous = reset.previous, version = p.version + 1
FROM reset WHERE p.id = reset.id AND
  (p.working IS DISTINCT FROM reset.working OR p.current IS DISTINCT FROM reset.current OR p.previous IS DISTINCT FROM reset.previous);
--> statement-breakpoint
DROP FUNCTION pg_temp.reset_media(jsonb, text);
--> statement-breakpoint
DROP FUNCTION pg_temp.clear_legacy_images(jsonb);
--> statement-breakpoint
DELETE FROM media_version;
--> statement-breakpoint
DELETE FROM media;
--> statement-breakpoint
CREATE TABLE "storage_file" (
	"id" uuid PRIMARY KEY,
	"digest" text NOT NULL,
	"delete_after" timestamp with time zone,
	"live_id" uuid GENERATED ALWAYS AS (case when delete_after is null then id end) STORED UNIQUE,
	"retry_after" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "media_version" DROP CONSTRAINT "media_version_pathname_unique";--> statement-breakpoint
ALTER TABLE "media_version" ADD COLUMN "file_id" uuid;--> statement-breakpoint
ALTER TABLE "media_version" DROP COLUMN "pathname";--> statement-breakpoint
ALTER TABLE "media_version" DROP COLUMN "cleanup_complete";--> statement-breakpoint
ALTER TABLE "media_version" ADD CONSTRAINT "media_version_file_id_key" UNIQUE("file_id");--> statement-breakpoint
CREATE INDEX "storage_file_due" ON "storage_file" ("delete_after") WHERE "delete_after" is not null;--> statement-breakpoint
ALTER TABLE "media_version" ADD CONSTRAINT "media_version_file_id_storage_file_live_id_fkey" FOREIGN KEY ("file_id") REFERENCES "storage_file"("live_id");--> statement-breakpoint
ALTER TABLE "media_version" ADD CONSTRAINT "media_version_ready_file" CHECK ("ready" = ("file_id" is not null));