-- Demo data. The reference below is a placeholder: replace with real sources.
INSERT INTO categories (slug, names) VALUES ('biology', '{"en":"Biology","ar":"علم الأحياء"}');
INSERT INTO articles (slug, category_id, featured_on) VALUES ('photosynthesis', 1, CURRENT_DATE);
INSERT INTO revisions (article_id, lang, title, summary, body_md, infobox, refs, confidence, status, author) VALUES
(1, 'en', 'Photosynthesis',
 'How plants, algae and some bacteria turn light into chemical energy.',
 E'Photosynthesis converts light energy into sugars.[1]\n\n## Stages\n\nThe light-dependent reactions make ATP and NADPH, and the Calvin cycle uses them to fix carbon.[1]',
 '{"Type":"Biological process","Occurs in":"Chloroplasts"}',
 '[{"n":1,"title":"Placeholder reference","url":"https://example.org/photosynthesis","publisher":"Example"}]',
 0.92, 'published', 'seed'),
(1, 'ar', 'التمثيل الضوئي',
 'عملية تحوّل بها النباتات والطحالب وبعض أنواع البكتيريا الضوء إلى طاقة كيميائية.',
 E'يحوّل التمثيل الضوئي الطاقة الضوئية إلى سكريات.[1]\n\n## المراحل\n\nتنتج التفاعلات الضوئية ATP وNADPH، ثم تستخدمهما دورة كالفن لتثبيت الكربون.[1]',
 '{"النوع":"عملية حيوية","مكان الحدوث":"البلاستيدات الخضراء"}',
 '[{"n":1,"title":"مرجع تجريبي","url":"https://example.org/photosynthesis","publisher":"Example"}]',
 0.92, 'published', 'seed');
