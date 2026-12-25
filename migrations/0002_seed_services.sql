-- Default service content. Wording is limited to what MT Motors actually
-- offers (servicing, general repairs, maintenance, breakdown assistance).
-- No prices, packages, turnaround times or guarantees are claimed.
-- All of this is editable from Admin → Services.

INSERT OR IGNORE INTO services (id, slug, title, summary, description, image_url, sort_order, visible, created_at, updated_at)
VALUES
  (
    'svc_servicing',
    'car-servicing',
    'Car Servicing',
    'Periodic servicing that keeps your car running smoothly, from routine checks to scheduled maintenance.',
    'Regular servicing is the simplest way to keep a car reliable. Bring your vehicle to MT Motors and we will go through the routine service work your car needs — engine oil and filter checks, fluid levels, belts, filters, and a general inspection of the components that wear over time. If something needs attention, we will explain what we found and what it will take to put it right before any work begins.',
    '/img/category-service.jpg',
    1,
    1,
    '2025-01-01T00:00:00.000Z',
    '2025-01-01T00:00:00.000Z'
  ),
  (
    'svc_repairs',
    'car-repairs',
    'General Car Repairs',
    'Practical mechanical repairs for the problems that show up in day-to-day driving.',
    'From an unusual noise or a warning light to brakes, suspension, clutch or cooling issues, MT Motors handles general car repairs. We diagnose the fault, talk you through the options in plain language, and carry out the repair on site. If a part needs to be sourced, we will tell you what is involved and how long it is likely to take.',
    '/img/hero-poster.jpg',
    2,
    1,
    '2025-01-01T00:00:00.000Z',
    '2025-01-01T00:00:00.000Z'
  ),
  (
    'svc_maintenance',
    'vehicle-maintenance',
    'Vehicle Maintenance',
    'Ongoing maintenance and pre-trip checks for a car you rely on every day.',
    'Maintenance is about catching small issues before they become expensive ones. MT Motors can check your car before a long drive, look over the tyres, brakes, battery, fluids and belts, and advise on anything that should be looked at. If you use your car for work or travel regularly, we can help you stay ahead of wear and tear.',
    '/img/category-service.jpg',
    3,
    1,
    '2025-01-01T00:00:00.000Z',
    '2025-01-01T00:00:00.000Z'
  ),
  (
    'svc_breakdown',
    'breakdown-assistance',
    'Breakdown Assistance',
    'Stuck on the road? Call MT Motors and we will help you work out the next step.',
    'If your car will not start, overheats, or breaks down on the road around Tatiri, Baghpat and the Meerut Road corridor, call MT Motors. We are listed as open 24 hours. Tell us where you are and what the car is doing, and we will advise on getting the vehicle attended to.',
    '/img/breakdown.jpg',
    4,
    1,
    '2025-01-01T00:00:00.000Z',
    '2025-01-01T00:00:00.000Z'
  );
