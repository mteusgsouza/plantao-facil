'use client';

import { useCallback, useEffect, useState } from 'react';
import { disablePush, enablePush, readPushState, type PushResult, type PushState } from './pushClient';

/** Estado dos avisos neste aparelho + ligar/desligar. `state` é `null` até a primeira leitura (só no navegador). */
export function usePushState() {
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);

  const reload = useCallback(async () => setState(await readPushState()), []);
  useEffect(() => {
    let alive = true;
    void readPushState().then((s) => alive && setState(s));
    return () => {
      alive = false;
    };
  }, []);

  const run = useCallback(
    async (action: () => Promise<PushResult>): Promise<PushResult> => {
      setBusy(true);
      try {
        const r = await action();
        await reload();
        return r;
      } finally {
        setBusy(false);
      }
    },
    [reload],
  );

  return { state, busy, enable: () => run(enablePush), disable: () => run(disablePush) };
}
