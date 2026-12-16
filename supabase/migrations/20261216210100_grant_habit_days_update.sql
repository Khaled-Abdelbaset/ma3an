-- MA3-40: clients may only update the habit columns they are granted one by one (see
-- docs/DATABASE.md). The new schedule columns must be editable too, or changing a habit's
-- repeat days would be refused with "permission denied for table habits".
grant update (days, days_from) on public.habits to authenticated;
