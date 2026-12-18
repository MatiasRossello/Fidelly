-- Card gradient taken from the business logo (ADR 0014). Wallets only paint a solid
-- background, so the gradient lives on the stamp strip image (Apple strip, Google hero).
-- Both ends or none; upper-case #RRGGBB like the other colours. Existing programs keep none.

alter table public.programs
  add column gradient_from text check (gradient_from ~ '^#[0-9A-F]{6}$'),
  add column gradient_to text check (gradient_to ~ '^#[0-9A-F]{6}$'),
  add constraint programs_gradient_both_or_none
    check ((gradient_from is null) = (gradient_to is null));
