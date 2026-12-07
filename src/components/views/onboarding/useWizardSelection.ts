'use client';

import { useState } from 'react';
import type { WizardDraft } from './draftFromPattern';
import type { ScaleValue, StartKind } from './scale';
import type { StepId } from './wizardModel';

/** Estado bruto das escolhas do assistente e os handlers que também zeram o próximo plantão (`nextAnchor`) quando preciso. */
export function useWizardSelection() {
  const [stepId, setStepId] = useState<StepId>('group');
  const [pickedGroup, setPickedGroup] = useState<string | null>(null);
  const [scale, setScale] = useState<ScaleValue | null>(null);
  const [startKind, setStartKind] = useState<StartKind | null>(null);
  const [otherTime, setOtherTime] = useState('08:00');
  const [otherDuration, setOtherDuration] = useState(12);
  const [weekdays, setWeekdays] = useState<number[]>([]);
  /** Início (ISO) do próximo plantão escolhido; âncora do ciclo. */
  const [nextAnchor, setNextAnchor] = useState<string | null>(null);

  return {
    stepId,
    pickedGroup,
    scale,
    startKind,
    otherTime,
    otherDuration,
    weekdays,
    nextAnchor,
    setStepId,
    setOtherDuration,
    setNextAnchor,
    pickGroup: (id: string) => {
      setPickedGroup(id);
      setStartKind(null);
      setNextAnchor(null);
    },
    changeScale: (v: ScaleValue) => {
      setScale(v);
      setNextAnchor(null);
    },
    changeKind: (k: StartKind) => {
      setStartKind(k);
      setNextAnchor(null);
    },
    changeOtherTime: (v: string) => {
      setOtherTime(v);
      setNextAnchor(null);
    },
    /** Preenche tudo de uma vez ("Usar minha escala pessoal") e vai para `step`. */
    applyDraft: (d: WizardDraft, step: StepId) => {
      setScale(d.scale);
      setStartKind(d.startKind);
      setOtherTime(d.otherTime);
      setOtherDuration(d.otherDuration);
      setWeekdays(d.weekdays);
      setNextAnchor(d.nextAnchor);
      setStepId(step);
    },
    toggleWeekday: (d: number) =>
      setWeekdays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d].sort())),
  };
}

export type WizardSelection = ReturnType<typeof useWizardSelection>;
