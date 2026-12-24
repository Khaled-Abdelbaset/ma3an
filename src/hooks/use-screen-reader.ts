import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/** TalkBack or VoiceOver is on: holding and sliding are not possible, so taps have to do. */
export function useScreenReader(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    void AccessibilityInfo.isScreenReaderEnabled().then(setOn);
    const sub = AccessibilityInfo.addEventListener('screenReaderChanged', setOn);
    return () => sub.remove();
  }, []);
  return on;
}
