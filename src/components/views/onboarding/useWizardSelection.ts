'use client';

import { useState } from 'react';
import type { ScaleValue, StartKind } from './scale';
import type { StepId } from './wizardModel';

/** Estado bruto das escolhas do assistente e os handlers que também zeram a turma (`phase`) quando preciso. */
export function useWizardSelection() {
  const [stepId, setStepId] = useState<StepId>('group');
  const [pickedGroup, setPickedGroup] = useState<string | null>(null);
  const [scale, setScale] = useState<ScaleValue | null>(null);
  const [startKind, setStartKind] = useState<StartKind | null>(null);
  const [otherTime, setOtherTime] = useState('08:00');
  const [otherDuration, setOtherDuration] = useState(12);
  const [weekdays, setWeekdays] = useState<number[]>([]);
  const [phase, setPhase] = useState<number | null>(null);

  return {
    stepId,
    pickedGroup,
    scale,
    startKind,
    otherTime,
    otherDuration,
    weekdays,
    phase,
    setStepId,
    setOtherDuration,
    setPhase,
    pickGroup: (id: string) => {
      setPickedGroup(id);
      setStartKind(null);
      setPhase(null);
    },
    changeScale: (v: ScaleValue) => {
      setScale(v);
      setPhase(null);
    },
    changeKind: (k: StartKind) => {
      setStartKind(k);
      setPhase(null);
    },
    changeOtherTime: (v: string) => {
      setOtherTime(v);
      setPhase(null);
    },
    toggleWeekday: (d: number) =>
      setWeekdays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d].sort())),
  };
}

export type WizardSelection = ReturnType<typeof useWizardSelection>;
