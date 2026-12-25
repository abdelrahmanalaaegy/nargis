-- Preserve deletion audit rows without preventing an actor account from being removed.
alter table nargis_private.business_deletion_audit
  alter column actor_id drop not null;
alter table nargis_private.business_deletion_audit
  drop constraint if exists business_deletion_audit_actor_id_fkey;
alter table nargis_private.business_deletion_audit
  add constraint business_deletion_audit_actor_id_fkey
  foreign key (actor_id) references auth.users(id) on delete set null;
