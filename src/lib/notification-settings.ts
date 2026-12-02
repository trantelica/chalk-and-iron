// The notification settings API for the app (stage 5C; used by stage 5E's
// Settings page and by the workout screen). Two guarded database steps, under
// the person's own sign-in (a coach's pass is refused):
//   get_notification_settings()          -> NotificationSettings
//   set_notification_settings(p_settings) -> NotificationSettings
// p_settings holds only what changes, for example
//   { daily_reminder: true, reminder_time: '06:30' }.
// A refusal (an unknown setting, a time not "HH:MM") comes back as an error
// with a plain message, and nothing is changed.
import type { SupabaseClient } from '@supabase/supabase-js';
import type { NotificationSettings, NotificationSettingsChange } from '@/rules/notifications';

export type { NotificationSettings, NotificationSettingsChange } from '@/rules/notifications';

/** Reads the switches and the reminder time. Throws if the account cannot be reached. */
export async function loadNotificationSettings(sb: SupabaseClient): Promise<NotificationSettings> {
  const { data, error } = await sb.rpc('get_notification_settings');
  if (error || !data) throw new Error(error?.message ?? 'The account did not answer.');
  return data as NotificationSettings;
}

/** Saves what changes; returns the settings as they now are. Throws with the account's reason on a refusal. */
export async function saveNotificationSettings(sb: SupabaseClient, change: NotificationSettingsChange): Promise<NotificationSettings> {
  const { data, error } = await sb.rpc('set_notification_settings', { p_settings: change });
  if (error || !data) throw new Error(error?.message ?? 'The account did not answer.');
  return data as NotificationSettings;
}
