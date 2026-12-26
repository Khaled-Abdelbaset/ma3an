import { planChannelSetup } from './android';

describe('planChannelSetup', () => {
  it('creates the live channels and nothing else', () => {
    const { create } = planChannelSetup([]);
    expect(create.map((c) => c.androidId)).toEqual([
      'habit_added_v1',
      'habit_finished_v1',
      'reminders_v1',
      'date_reminders_v1',
      'message_v1',
      'ping_thinking_v2',
      'ping_nudge_soft_v2',
      'ping_nudge_long_v2',
      'ping_reminder_v1',
      'mood_v1',
    ]);
  });

  it('removes the channels older builds created, only when they exist', () => {
    expect(planChannelSetup(['reminders', 'default', 'other']).remove).toEqual([
      'reminders',
      'default',
    ]);
    expect(planChannelSetup(['reminders_v1', 'ping_reminder_v1']).remove).toEqual([]);
    expect(planChannelSetup(['ping_nudge_soft_v1']).remove).toEqual(['ping_nudge_soft_v1']);
  });
});
