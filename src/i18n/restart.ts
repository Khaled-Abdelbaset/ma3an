import { ar } from './ar';
import { en } from './en';

/**
 * The prompt shown after a language switch. It is always both languages, because the person
 * may not read the language the app is still showing.
 *
 * React Native cannot flip the layout direction while running, so the app must be closed and
 * reopened. `expo-updates` (`Updates.reloadAsync()`) could restart it from code, but it is not
 * installed and adding it needs a new native build. Until then we only ask the person to do it.
 */
export function restartMessage(): string {
  return `${ar['language.restartNeeded']}\n${en['language.restartNeeded']}`;
}

export function restartTitle(): string {
  return `${ar['language.title']} / ${en['language.title']}`;
}
