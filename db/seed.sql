-- Base seed data: subscription plans (pricing is editable from the super-admin dashboard),
-- FAQ knowledge base and global platform settings.

insert into plans (code, name, description, monthly_price, annual_price, currency, product_limit, staff_limit, features, ai_enabled, whatsapp_enabled, advanced_analytics, team_chat_enabled, trial_days, sort_order)
values
  ('starter', 'Starter', 'For small shops that need expiry and low-stock alerts.', 15, 150, 'USD', 100, 1,
   '["100 products","Basic inventory","Expiry alerts","Low-stock alerts","Monthly reports"]', false, false, false, false, 14, 1),
  ('business', 'Business', 'Full inventory control with AI assistant and WhatsApp alerts.', 29, 290, 'USD', 1000, 5,
   '["1,000 products","Full inventory management","AI assistant","WhatsApp alerts","Automated reports","Reorder recommendations"]', true, true, false, false, 14, 2),
  ('professional', 'Professional', 'Advanced analytics, more staff and priority support.', 59, 590, 'USD', 10000, 25,
   '["Higher product limits","Advanced analytics","Multiple staff accounts","Advanced reporting","Priority support","Additional automation","Team chat"]', true, true, true, true, 14, 3)
on conflict (code) do nothing;

insert into faq_articles (slug, question, answer, category, sort_order) values
  ('getting-started','How do I add my products?','Add products one by one from Inventory → Add product, or import a spreadsheet from Inventory → Import. Download the CSV template first — SKU must be unique per business.','inventory',1),
  ('expiry-alerts','How do expiry alerts work?','Products with "Track expiry" enabled keep batches with expiry dates. Every night the scheduler computes alerts at your configured intervals (30, 14, 7, 3 and 0 days by default) and notifies you once per batch per interval.','expiry',2),
  ('low-stock','When is a product low on stock?','When its total quantity across batches reaches or drops below the minimum stock level you set on the product. Reorder suggestions use sales history and supplier lead time.','inventory',3),
  ('billing-plans','How do plans and limits work?','Each plan sets a product limit and staff limit. You can upgrade or downgrade at any time from Billing. Limits are enforced server-side on product creation and team invitations.','billing',4),
  ('ai-safety','Does the AI assistant see my data?','The assistant can only query your own business through read-only tools. It never invents figures and cannot change inventory or create orders without your explicit confirmation.','ai',5),
  ('cancel','How do I cancel my subscription?','Go to Billing → Cancel subscription. Access continues until the end of the paid period, then the account moves to read-only until a plan is reactivated.','billing',6),
  ('import','Which file formats can I import?','CSV and Excel-exported CSV (UTF-8). Columns: name, sku, barcode, category, unit, purchase_price, selling_price, quantity, min_stock, max_stock, supplier, location, track_expiry, expiry_date, batch_number.','inventory',7),
  ('data-isolation','Is my inventory data isolated?','Yes. Every query is scoped to your business id server-side, and the Supabase deployment adds row-level security policies on every table.','security',8)
on conflict (slug) do nothing;

insert into app_settings (key, value) values
  ('platform', '{"name":"StockPilot AI","supportEmail":"support@stockpilotai.trade","defaultCurrency":"AED","defaultTimezone":"Asia/Dubai","trialDays":14}'::jsonb),
  ('notifications', '{"emailEnabled":true,"whatsappEnabled":false,"fromEmail":"StockPilot AI <no-reply@stockpilotai.trade>"}'::jsonb)
on conflict (key) do nothing;
