-- Give the repairs service its own photo instead of reusing the homepage hero
-- image. The close-up is a crop of the MT Motors workshop photo, so the site
-- still only shows real business imagery. Editable from Admin → Services.

UPDATE services
SET image_url = '/img/service-repairs.jpg',
    updated_at = '2025-01-02T00:00:00.000Z'
WHERE slug = 'car-repairs';
