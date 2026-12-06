export type PumpRuntime = {
  runningSince: Date | null;
  countdownStartedAt: Date | null;
  offAt: Date | null;
};

const noCountdown = { countdownStartedAt: null, offAt: null };

export function resolvePumpRuntime(
  control: PumpRuntime & { automatic: boolean; active: boolean },
  demand: boolean,
  now: Date,
): PumpRuntime {
  if (control.automatic ? demand : control.active) {
    return { runningSince: control.runningSince ?? now, ...noCountdown };
  }
  if (!control.automatic || !control.runningSince || (control.offAt && now >= control.offAt)) {
    return { runningSince: null, ...noCountdown };
  }
  if (control.countdownStartedAt && control.offAt) {
    return { runningSince: control.runningSince, countdownStartedAt: control.countdownStartedAt, offAt: control.offAt };
  }
  const minutes = now.getTime() - control.runningSince.getTime() < 5 * 60_000 ? 10 : 5;
  return {
    runningSince: control.runningSince,
    countdownStartedAt: now,
    offAt: new Date(now.getTime() + minutes * 60_000),
  };
}
