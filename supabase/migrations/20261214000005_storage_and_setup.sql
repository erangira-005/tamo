-- =====================================================================
-- 0005 — Image storage bucket and the server-secret setup helper.
-- =====================================================================

-- Public-read bucket for campaign covers, item images and avatars.
-- Size and type limits are enforced by Supabase Storage itself.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('campaign-images', 'campaign-images', true, 5242880,
        array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Signed-in users may only write inside a folder named after their user id:
--   campaign-images/<user-id>/<file>
create policy "campaign images: owner uploads"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'campaign-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "campaign images: owner updates"
  on storage.objects for update to authenticated
  using (bucket_id = 'campaign-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "campaign images: owner deletes"
  on storage.objects for delete to authenticated
  using (bucket_id = 'campaign-images' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Run once in the SQL editor with the same value as PAYMENTS_SERVER_SECRET
-- in your environment variables (see README):
--   select private.set_payments_server_secret('paste-the-secret-here');
-- Only the SHA-256 hash is stored.
create or replace function private.set_payments_server_secret(p_secret text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if char_length(coalesce(p_secret, '')) < 32 then
    raise exception 'Use a random secret of at least 32 characters';
  end if;
  insert into private.server_config (key, value_hash)
  values ('payments_server_secret', encode(extensions.digest(p_secret, 'sha256'), 'hex'))
  on conflict (key) do update set value_hash = excluded.value_hash, updated_at = now();
end;
$$;
revoke execute on function private.set_payments_server_secret(text) from public, anon, authenticated;
