-- Tallio's Coffee: Separate Customer App Menu table (independent from raw inventory_items)
-- Safe to run multiple times; existing rows are preserved (ON CONFLICT DO NOTHING).

CREATE TABLE IF NOT EXISTS public.menu_items (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  price NUMERIC(10, 2) NOT NULL DEFAULT 0,
  image TEXT NOT NULL DEFAULT '',
  menu_mode TEXT NOT NULL DEFAULT 'pickup' CHECK (menu_mode IN ('pickup', 'shop')),
  category TEXT NOT NULL DEFAULT 'coffee-espresso',
  popular BOOLEAN NOT NULL DEFAULT false,
  is_available BOOLEAN NOT NULL DEFAULT true,
  customizations JSONB NOT NULL DEFAULT '[]'::jsonb,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable Row Level Security with permissive policies matching orders/customers/locations
ALTER TABLE public.menu_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public read access on menu_items" ON public.menu_items;
CREATE POLICY "Allow public read access on menu_items"
  ON public.menu_items FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Allow insert on menu_items" ON public.menu_items;
CREATE POLICY "Allow insert on menu_items"
  ON public.menu_items FOR INSERT
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow update on menu_items" ON public.menu_items;
CREATE POLICY "Allow update on menu_items"
  ON public.menu_items FOR UPDATE
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow delete on menu_items" ON public.menu_items;
CREATE POLICY "Allow delete on menu_items"
  ON public.menu_items FOR DELETE
  USING (true);

-- Enable Supabase Realtime on menu_items
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.menu_items;
EXCEPTION
  WHEN OTHERS THEN NULL;
END $$;

-- Seed all 29 existing customer app menu items (Order Pickup + Shop Coffee Beans)
-- ON CONFLICT (id) DO NOTHING ensures existing customized items are never overwritten.
INSERT INTO public.menu_items (id, name, description, price, image, menu_mode, category, popular, is_available, customizations, sort_order)
VALUES
  -- 1. Coffee & Espresso
  ('drip-coffee', 'Drip Coffee', 'Freshly brewed house roast with balanced tasting notes.', 4.25, 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=600&auto=format&fit=crop&q=80', 'pickup', 'coffee-espresso', false, true, '[{"id":"size","label":"Cup Size","type":"single","required":true,"options":[{"id":"reg","name":"Regular (12 oz)","price":0},{"id":"large","name":"Large (16 oz)","price":0.85}]}]'::jsonb, 1),
  ('americano', 'Americano', 'Two shots of rich espresso poured over hot water.', 4.75, 'https://images.unsplash.com/photo-1551030173-122aabc4489c?w=600&auto=format&fit=crop&q=80', 'pickup', 'coffee-espresso', false, true, '[{"id":"size","label":"Cup Size","type":"single","required":true,"options":[{"id":"reg","name":"Regular (12 oz)","price":0},{"id":"large","name":"Large (16 oz)","price":0.85}]}]'::jsonb, 2),
  ('cappuccino', 'Cappuccino', 'Espresso with silky micro-foam and dense velvety texture.', 5.00, 'https://images.unsplash.com/photo-1534778101976-62847782c213?w=600&auto=format&fit=crop&q=80', 'pickup', 'coffee-espresso', true, true, '[{"id":"size","label":"Cup Size","type":"single","required":true,"options":[{"id":"reg","name":"Regular (12 oz)","price":0},{"id":"large","name":"Large (16 oz)","price":0.85}]},{"id":"milk","label":"Choice of Milk","type":"single","required":true,"options":[{"id":"whole","name":"Whole Milk","price":0},{"id":"oat","name":"Oat Milk","price":1},{"id":"almond","name":"Almond Milk","price":1},{"id":"soy","name":"Soy Milk","price":1}]}]'::jsonb, 3),
  ('latte', 'Latte', 'Freshly pulled espresso with perfectly steamed milk.', 6.00, 'https://images.unsplash.com/photo-1570968915860-54d5c301fa9f?w=600&auto=format&fit=crop&q=80', 'pickup', 'coffee-espresso', true, true, '[{"id":"size","label":"Cup Size","type":"single","required":true,"options":[{"id":"reg","name":"Regular (12 oz)","price":0},{"id":"large","name":"Large (16 oz)","price":0.85}]},{"id":"milk","label":"Choice of Milk","type":"single","required":true,"options":[{"id":"whole","name":"Whole Milk","price":0},{"id":"oat","name":"Oat Milk","price":1},{"id":"almond","name":"Almond Milk","price":1},{"id":"soy","name":"Soy Milk","price":1}]}]'::jsonb, 4),

  -- 2. Tallio's Signatures
  ('paramaribo-spice-latte', 'Paramaribo Spice Latte', 'Tallio''s signature espresso with Surinamese sweet spices & steamed milk.', 7.00, 'https://images.unsplash.com/photo-1517256064527-09c73fc73e38?w=600&auto=format&fit=crop&q=80', 'pickup', 'signatures', true, true, '[{"id":"size","label":"Cup Size","type":"single","required":true,"options":[{"id":"reg","name":"Regular (12 oz)","price":0},{"id":"large","name":"Large (16 oz)","price":0.85}]},{"id":"milk","label":"Choice of Milk","type":"single","required":true,"options":[{"id":"whole","name":"Whole Milk","price":0},{"id":"oat","name":"Oat Milk","price":1},{"id":"almond","name":"Almond Milk","price":1},{"id":"soy","name":"Soy Milk","price":1}]}]'::jsonb, 5),
  ('kofi-kracht', 'Kofi Kracht', 'Strong, powerful slow-extracted coffee tonic.', 7.00, 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?w=600&auto=format&fit=crop&q=80', 'pickup', 'signatures', true, true, '[]'::jsonb, 6),
  ('paramaribo-cold-brew', 'Paramaribo Cold Brew', '24-hour steeped bold cold brew infused with fragrant spices.', 7.00, 'https://images.unsplash.com/photo-1517701604599-bb29b565090c?w=600&auto=format&fit=crop&q=80', 'pickup', 'signatures', false, true, '[]'::jsonb, 7),
  ('ginger-brew', 'Ginger Brew', 'House-made fresh spicy ginger tonic with pure sugarcane & lemon.', 6.00, 'https://images.unsplash.com/photo-1556881286-fc6915169721?w=600&auto=format&fit=crop&q=80', 'pickup', 'signatures', true, true, '[]'::jsonb, 8),
  ('paramaribo-green-latte', 'Paramaribo Green Latte', 'Ceremonial matcha with aromatic Surinamese botanicals & milk.', 7.00, 'https://images.unsplash.com/photo-1536256263959-770b48d82b0a?w=600&auto=format&fit=crop&q=80', 'pickup', 'signatures', false, true, '[{"id":"size","label":"Cup Size","type":"single","required":true,"options":[{"id":"reg","name":"Regular (12 oz)","price":0},{"id":"large","name":"Large (16 oz)","price":0.85}]},{"id":"milk","label":"Choice of Milk","type":"single","required":true,"options":[{"id":"whole","name":"Whole Milk","price":0},{"id":"oat","name":"Oat Milk","price":1},{"id":"almond","name":"Almond Milk","price":1},{"id":"soy","name":"Soy Milk","price":1}]}]'::jsonb, 9),
  ('allens-surinamese-cacao', 'Allen''s Surinamese Cacao', 'Authentic single-origin rich drinking chocolate from Suriname.', 6.00, 'https://images.unsplash.com/photo-1578314675249-a6910f80cc4e?w=600&auto=format&fit=crop&q=80', 'pickup', 'signatures', false, true, '[{"id":"milk","label":"Choice of Milk","type":"single","required":true,"options":[{"id":"whole","name":"Whole Milk","price":0},{"id":"oat","name":"Oat Milk","price":1},{"id":"almond","name":"Almond Milk","price":1},{"id":"soy","name":"Soy Milk","price":1}]}]'::jsonb, 10),

  -- 3. Breakfast
  ('ham-cheese-croissant', 'Ham & Cheese Croissant', 'Smoked savory ham, melted gruyere cheese inside a buttery warm croissant.', 7.00, 'https://images.unsplash.com/photo-1550547660-d9450f859349?w=600&auto=format&fit=crop&q=80', 'pickup', 'breakfast', false, true, '[]'::jsonb, 11),
  ('bacon-egg-cheese-croissant', 'Bacon, Egg & Cheese Croissant', 'Crispy bacon, fluffy folded egg, aged cheddar on fresh bakery croissant.', 9.00, 'https://images.unsplash.com/photo-1588137378633-dea1336ce1e2?w=600&auto=format&fit=crop&q=80', 'pickup', 'breakfast', true, true, '[]'::jsonb, 12),
  ('bacon-cream-cheese-bagel', 'Bacon Cream Cheese Bagel', 'Toasted bagel with house cream cheese and thick-cut crispy bacon.', 7.00, 'https://images.unsplash.com/photo-1584776296944-ab6fb57b0bdd?w=600&auto=format&fit=crop&q=80', 'pickup', 'breakfast', false, true, '[]'::jsonb, 13),
  ('lox-bagel', 'Lox Bagel', 'Cold-smoked salmon, whipped cream cheese, capers, thinly sliced red onion.', 11.00, 'https://images.unsplash.com/photo-1584776296944-ab6fb57b0bdd?w=600&auto=format&fit=crop&q=80', 'pickup', 'breakfast', true, true, '[]'::jsonb, 14),
  ('bagel-cream-cheese', 'Bagel & Cream Cheese', 'Choice of toasted bagel with generous plain or herb cream cheese.', 5.00, 'https://images.unsplash.com/photo-1584776296944-ab6fb57b0bdd?w=600&auto=format&fit=crop&q=80', 'pickup', 'breakfast', false, true, '[]'::jsonb, 15),
  ('avocado-toast', 'Avocado Toast', 'Smashed Haas avocado, chili flakes, sea salt on artisan sourdough toast.', 11.00, 'https://images.unsplash.com/photo-1588137378633-dea1336ce1e2?w=600&auto=format&fit=crop&q=80', 'pickup', 'breakfast', true, true, '[]'::jsonb, 16),

  -- 4. Sandwiches
  ('turkey-cheese-pesto', 'Turkey Cheese & Pesto', 'Oven roasted turkey breast, provolone cheese, basil pesto spread.', 12.00, 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?w=600&auto=format&fit=crop&q=80', 'pickup', 'sandwiches', true, true, '[]'::jsonb, 17),
  ('grilled-chicken-salad', 'Grilled Chicken Salad Sandwich', 'House-made tender chicken salad with crisp greens on toasted ciabatta.', 12.00, 'https://images.unsplash.com/photo-1509722747041-616f39b57569?w=600&auto=format&fit=crop&q=80', 'pickup', 'sandwiches', false, true, '[]'::jsonb, 18),
  ('tuna-melt', 'Tuna Melt', 'Line-caught albacore tuna salad, melted aged cheddar on griddled sourdough.', 12.00, 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?w=600&auto=format&fit=crop&q=80', 'pickup', 'sandwiches', false, true, '[]'::jsonb, 19),
  ('egg-salad', 'Egg Salad Sandwich', 'Classic creamy egg salad with fresh chives, lettuce on artisan sliced bread.', 12.00, 'https://images.unsplash.com/photo-1509722747041-616f39b57569?w=600&auto=format&fit=crop&q=80', 'pickup', 'sandwiches', false, true, '[]'::jsonb, 20),
  ('turkey-avocado', 'Turkey Avocado', 'Roast turkey breast, fresh sliced avocado, tomato, dijonnaise.', 12.00, 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?w=600&auto=format&fit=crop&q=80', 'pickup', 'sandwiches', true, true, '[]'::jsonb, 21),
  ('chipotle-chicken-bacon', 'Chipotle Chicken & Bacon', 'Grilled chicken breast, crispy bacon, chipotle aioli, melted pepperjack.', 13.00, 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?w=600&auto=format&fit=crop&q=80', 'pickup', 'sandwiches', true, true, '[]'::jsonb, 22),

  -- 5. Surinamese Favorites
  ('broodje-bakkeljauw', 'Broodje Bakkeljauw', 'Authentic Surinamese salted cod braised with onions, tomatoes & aromatics on fresh baguette.', 12.00, 'https://images.unsplash.com/photo-1509722747041-616f39b57569?w=600&auto=format&fit=crop&q=80', 'pickup', 'surinamese', true, true, '[]'::jsonb, 23),
  ('bojo', 'Bojo', 'Traditional Surinamese baked cassava & coconut cake with vanilla and rum essence.', 5.00, 'https://images.unsplash.com/photo-1608198093002-ad4e005484ec?w=600&auto=format&fit=crop&q=80', 'pickup', 'surinamese', true, true, '[]'::jsonb, 24),
  ('maizena-koekjes', 'Maizena Koekjes', 'Delicate, crumbly Surinamese cornstarch cookies topped with colorful sprinkles.', 4.00, 'https://images.unsplash.com/photo-1607958996333-41aef7caefaa?w=600&auto=format&fit=crop&q=80', 'pickup', 'surinamese', false, true, '[]'::jsonb, 25),

  -- 6. Refreshers & Iced Green Teas
  ('strawberry-refresher', 'Strawberry Refresher', 'Real strawberry fruit infusion shaken with green coffee extract over ice.', 7.50, 'https://images.unsplash.com/photo-1517701604599-bb29b565090c?w=600&auto=format&fit=crop&q=80', 'pickup', 'refreshers', true, true, '[]'::jsonb, 26),
  ('mango-refresher', 'Mango Refresher', 'Tropical ripe mango puree with green tea botanicals and citrus.', 7.50, 'https://images.unsplash.com/photo-1556881286-fc6915169721?w=600&auto=format&fit=crop&q=80', 'pickup', 'refreshers', false, true, '[]'::jsonb, 27),
  ('strawberry-mango-refresher', 'Strawberry Mango Refresher', 'Sun-ripened strawberry & sweet mango blend over crystal clear ice.', 7.50, 'https://images.unsplash.com/photo-1517701604599-bb29b565090c?w=600&auto=format&fit=crop&q=80', 'pickup', 'refreshers', true, true, '[]'::jsonb, 28),
  ('fresh-watermelon-green-tea', 'Fresh Watermelon Green Tea', 'Freshly pressed watermelon juice shaken with Japanese sencha green tea.', 7.00, 'https://images.unsplash.com/photo-1556881286-fc6915169721?w=600&auto=format&fit=crop&q=80', 'pickup', 'refreshers', false, true, '[]'::jsonb, 29),
  ('watermelon-apple-green-tea', 'Watermelon Apple Green Tea', 'Crisp green apple and watermelon with chilled steeped green tea.', 7.50, 'https://images.unsplash.com/photo-1517701604599-bb29b565090c?w=600&auto=format&fit=crop&q=80', 'pickup', 'refreshers', false, true, '[]'::jsonb, 30),
  ('watermelon-strawberry-mojito', 'Watermelon Strawberry Mojito', 'Muddled fresh mint, fresh watermelon, strawberry, lime & sparkling water (non-alcoholic).', 8.00, 'https://images.unsplash.com/photo-1517701604599-bb29b565090c?w=600&auto=format&fit=crop&q=80', 'pickup', 'refreshers', true, true, '[]'::jsonb, 31),

  -- 7. Shop Coffee Beans & Retail
  ('shop-bayview', 'BAYVIEW Signature Roast', 'Baker''s chocolate, red wine, and warm spices. Dark roast crafted in San Francisco.', 26.00, 'https://images.unsplash.com/photo-1559056199-641a0ac8b55e?w=600&auto=format&fit=crop&q=80', 'shop', 'all-roasts', true, true, '[{"id":"grind","label":"Grind Type","type":"single","required":true,"options":[{"id":"whole-bean","name":"Whole Bean","price":0},{"id":"drip","name":"Drip Grind","price":0},{"id":"french-press","name":"French Press Grind","price":0},{"id":"espresso","name":"Fine Espresso Grind","price":0}]}]'::jsonb, 32),
  ('shop-guatemala', 'GUATEMALA – ALDEA EL BATAL', 'Sweet mandarin, dark honey, and floral jasmine. High-altitude single origin reserve.', 25.00, 'https://images.unsplash.com/photo-1587734195503-904fca47e0e9?w=600&auto=format&fit=crop&q=80', 'shop', 'all-roasts', true, true, '[{"id":"grind","label":"Grind Type","type":"single","required":true,"options":[{"id":"whole-bean","name":"Whole Bean","price":0},{"id":"drip","name":"Drip Grind","price":0},{"id":"french-press","name":"French Press Grind","price":0},{"id":"espresso","name":"Fine Espresso Grind","price":0}]}]'::jsonb, 33),
  ('shop-gift-box', 'Tallio''s Coffee & Tea Signature Gift Box', 'One 12 oz bag of Bayview coffee, 10 individually sealed Earl Grey tea sachets, brewing card and personalized gift note.', 59.00, '/tallios-gift-box.jpg', 'shop', 'gift-boxes', true, true, '[{"id":"grind","label":"Grind Type","type":"single","required":true,"options":[{"id":"whole-bean","name":"Whole Bean","price":0},{"id":"drip","name":"Drip Grind","price":0},{"id":"french-press","name":"French Press Grind","price":0},{"id":"espresso","name":"Fine Espresso Grind","price":0}]}]'::jsonb, 34),
  ('shop-gift-card', 'Tallio''s Digital Gift Card', 'Send instant coffee joy. Redeemable for in-store cafe drinks, roasts, or online orders.', 10.00, 'https://images.unsplash.com/photo-1556742049-0a67e5572293?w=600&auto=format&fit=crop&q=80', 'shop', 'gift-cards', false, true, '[{"id":"amount","label":"Card Value","type":"single","required":true,"options":[{"id":"val-10","name":"$10.00","price":0},{"id":"val-25","name":"$25.00","price":15},{"id":"val-50","name":"$50.00","price":40},{"id":"val-100","name":"$100.00","price":90}]}]'::jsonb, 35),
  ('shop-peppermint-tisane', 'PEPPERMINT CARDAMOM ORGANIC TISANE', 'Crisp Pacific Northwest peppermint blended with warm whole cardamom pods. Naturally caffeine-free.', 17.00, 'https://images.unsplash.com/photo-1576092768241-dec231879fc3?w=600&auto=format&fit=crop&q=80', 'shop', 'tisanes-teas', true, true, '[]'::jsonb, 36)
ON CONFLICT (id) DO NOTHING;
