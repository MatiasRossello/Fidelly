-- New businesses wait for the platform's approval (ADR 0015). The value is added on its own:
-- Postgres does not let a new enum value be used in the transaction that creates it.
alter type public.business_status add value 'pending';
