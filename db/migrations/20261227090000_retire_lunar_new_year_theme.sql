-- migrate:up

-- US market only: the Lunar New Year theme (áo dài scenes) was made for the Vietnam launch.
-- Switched off, not deleted: past batches keep their link to it.
UPDATE "themes" SET "is_active" = false WHERE "id" = 'tet-greetings';

-- migrate:down

UPDATE "themes" SET "is_active" = true WHERE "id" = 'tet-greetings';
