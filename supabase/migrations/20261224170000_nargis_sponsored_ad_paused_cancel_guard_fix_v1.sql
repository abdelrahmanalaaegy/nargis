begin;
create or replace function nargis_ads_private.guard_campaign_lifecycle_v2()
returns trigger language plpgsql set search_path='' as $$
declare action text:=coalesce(current_setting('nargis.ads_lifecycle_action',true),'');
begin
  if old.lifecycle_status='cancelled' then
    if new.lifecycle_status<>'cancelled' or new.enabled then
      raise exception 'cancelled campaign is terminal';
    end if;
  end if;
  if old.lifecycle_status='paused' and new.lifecycle_status<>'paused'
     and action not in ('admin_resume','admin_cancel','owner_cancel_campaign') then
    raise exception 'paused campaign requires lifecycle action';
  end if;
  if old.lifecycle_status='active' and new.lifecycle_status in ('paused','cancelled')
     and action not in ('admin_pause','admin_cancel','owner_cancel_campaign') then
    raise exception 'lifecycle action required';
  end if;
  if new.lifecycle_status in ('paused','cancelled') then new.enabled:=false; end if;
  if old.lifecycle_status='paused' and new.enabled and action<>'admin_resume' then
    raise exception 'paused campaign cannot be enabled directly';
  end if;
  if old.lifecycle_status='cancelled' and new.enabled then
    raise exception 'cancelled campaign is terminal';
  end if;
  return new;
end $$;
commit;