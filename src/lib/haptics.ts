export function hapticTap(enabled: boolean): void {
  if (!enabled) return;
  try {
    navigator.vibrate?.(8);
  } catch {
    // Silent no-op on unsupported browsers (e.g. iOS Safari)
  }
}

export function hapticCorrect(enabled: boolean): void {
  if (!enabled) return;
  try {
    navigator.vibrate?.(14);
  } catch {
    // Silent no-op
  }
}

export function hapticWrong(enabled: boolean): void {
  if (!enabled) return;
  try {
    navigator.vibrate?.([28, 35, 28]);
  } catch {
    // Silent no-op
  }
}
