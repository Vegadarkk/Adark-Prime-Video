import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

import { getSettings } from './settings';

const enabled = () => Platform.OS !== 'web' && getSettings().haptics;

/** Petit « tic » au toucher d'une carte ou d'un bouton. */
export function tap() {
  if (enabled()) Haptics.selectionAsync().catch(() => {});
}

/** Retour plus marqué (lecture, ajout à Ma liste). */
export function impact() {
  if (enabled()) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
}

export function success() {
  if (enabled()) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
}

export function error() {
  if (enabled()) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
}
