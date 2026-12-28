export const haptics = {
  light: () => {
    try {
      navigator.vibrate?.(16);
    } catch {
      /* ignore */
    }
  },
  medium: () => {
    try {
      navigator.vibrate?.([30, 20, 30]);
    } catch {
      /* ignore */
    }
  },
  impact: () => {
    try {
      navigator.vibrate?.([80, 35, 110]);
    } catch {
      /* ignore */
    }
  },
  win: () => {
    try {
      navigator.vibrate?.([40, 30, 40, 30, 120]);
    } catch {
      /* ignore */
    }
  },
  success: () => {
    try {
      navigator.vibrate?.([24, 30, 60]);
    } catch {
      /* ignore */
    }
  },
};
