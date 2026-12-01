-- ==============================================================
-- TALLIO'S CAFÉ - REMOVE GOOGLE PAY FROM EXISTING ORDERS
-- Converts legacy 'Google Pay' payment_method records to 'Card'
-- ==============================================================

UPDATE public.orders
SET
  payment_method = 'Card',
  updated_at = NOW()
WHERE payment_method = 'Google Pay';
