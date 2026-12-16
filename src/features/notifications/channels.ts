// The app's view of the shared channel registry (MA3-168). The registry lives next to the Edge
// Functions that also use it; this file only re-exports it under the app's path.
export * from '../../../supabase/functions/_shared/channels';
export * from '../../../supabase/functions/_shared/prefs';
