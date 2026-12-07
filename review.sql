-- Optional: queues one pending edit so the review page has something to show.
WITH r AS (
  INSERT INTO revisions (article_id, lang, title, summary, body_md, infobox, refs, confidence, status, author, parent_id, note)
  SELECT article_id, lang, title, summary,
         body_md || E'\n\nChlorophyll absorbs mostly red and blue light.[1]',
         infobox, refs, 0.55, 'pending_review'::rev_status, 'bot:nightly', id, 'Adds a claim backed by one source'
  FROM current_revisions WHERE lang = 'en' AND article_id = 1
  RETURNING id
)
INSERT INTO review_queue (revision_id, reason) SELECT id, 'low_confidence' FROM r;
