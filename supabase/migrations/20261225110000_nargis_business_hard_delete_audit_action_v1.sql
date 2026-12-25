-- Allow the permanent-delete audit event emitted by the guarded business deletion RPC.
-- Keep the existing action allowlist intact and add only the new hard-delete action.
alter table nargis_private.admin_control_audit
  drop constraint if exists admin_control_audit_action_check;

alter table nargis_private.admin_control_audit
  add constraint admin_control_audit_action_check
  check (action = any (array[
    'account_suspend',
    'account_unsuspend',
    'account_soft_delete',
    'account_restore',
    'admin_grant',
    'admin_revoke',
    'business_pause',
    'business_resume',
    'business_soft_delete',
    'business_restore',
    'business_hard_delete'
  ]::text[]));
