-- Vehicle image metadata is created when a vehicle is registered or edited and is
-- read for catalog rendering. The current UI does not update existing image rows;
-- replacing/removing images is handled by the vehicle lifecycle/storage cleanup.
-- Remove the broad owner UPDATE policy so customers cannot rewrite storage paths,
-- vehicle/org links, creator identity, alt text, or ordering metadata in place.
drop policy if exists "vehicle_images_update_owner"
  on public.vehicle_images;

comment on table public.vehicle_images is
  'Vehicle image metadata is inserted by the authorized vehicle workflow and read under existing RLS. Direct authenticated UPDATE is intentionally disabled; use the supported vehicle image lifecycle instead.';
