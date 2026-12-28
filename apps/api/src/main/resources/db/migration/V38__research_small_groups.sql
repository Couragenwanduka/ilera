-- What the small-group check did on each build: patients whose age or gender was made
-- coarser, and patients left out because even that left them in a group too small.
ALTER TABLE research.build ADD COLUMN widened integer NOT NULL DEFAULT 0;
ALTER TABLE research.build ADD COLUMN too_rare integer NOT NULL DEFAULT 0;
ALTER TABLE research.build ADD COLUMN min_group integer;
