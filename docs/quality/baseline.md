# Baseline dos quality gates

Gerado ao montar os gates (nenhuma violação corrigida ainda). `typecheck` e `test` passam (69 testes, 6 arquivos).

## Lint (`npm run lint`)

## por regra

- local/component-accepts-classname: 23
- complexity: 12
- no-restricted-syntax: 11
- max-lines-per-function: 8
- max-params: 8
- no-restricted-imports: 5
- max-lines: 4
- @eslint-community/eslint-comments/require-description: 3
- react/jsx-no-useless-fragment: 2

## por arquivo

- src/app/escala/nova/page.tsx: max-lines-per-function=1, complexity=1, @eslint-community/eslint-comments/require-description=1, max-lines=1, react/jsx-no-useless-fragment=1
- src/app/layout.tsx: no-restricted-syntax=2
- src/app/manifest.ts: no-restricted-syntax=2
- src/app/onboarding/page.tsx: max-lines-per-function=1, complexity=1
- src/components/calendar/AgendaList.tsx: react/jsx-no-useless-fragment=1
- src/components/common/Placeholder.tsx: local/component-accepts-classname=1
- src/components/common/UserAvatar.tsx: complexity=1, @eslint-community/eslint-comments/require-description=1
- src/components/shell/AppShell.tsx: no-restricted-syntax=1, local/component-accepts-classname=1
- src/components/shift/ShiftCard.tsx: complexity=1
- src/components/shift/ShiftChip.tsx: complexity=1
- src/components/views/agenda/AgendaView.tsx: no-restricted-imports=2, no-restricted-syntax=1
- src/components/views/calendar/AbsenceDialog.tsx: local/component-accepts-classname=1
- src/components/views/calendar/DayPanel.tsx: local/component-accepts-classname=1
- src/components/views/calendar/ExtraInvites.tsx: local/component-accepts-classname=1, complexity=1
- src/components/views/calendar/GroupCalendar.tsx: max-lines-per-function=1, local/component-accepts-classname=1
- src/components/views/calendar/MyCalendar.tsx: max-lines-per-function=1, local/component-accepts-classname=1, complexity=1
- src/components/views/calendar/NextShiftCard.tsx: local/component-accepts-classname=1
- src/components/views/calendar/ShiftDetail.tsx: max-lines-per-function=1, complexity=1, local/component-accepts-classname=1
- src/components/views/calendar/WeekRoster.tsx: local/component-accepts-classname=3, max-lines=1
- src/components/views/calendar/shared.tsx: local/component-accepts-classname=1
- src/components/views/manager/ExtraView.tsx: max-lines-per-function=1, complexity=1, @eslint-community/eslint-comments/require-description=1, max-lines=1
- src/components/views/manager/ManagerGate.tsx: local/component-accepts-classname=2
- src/components/views/manager/ReportView.tsx: max-lines-per-function=1
- src/components/views/notifications/NotificationCenter.tsx: no-restricted-imports=1, local/component-accepts-classname=1
- src/components/views/notifications/PreferencesView.tsx: no-restricted-imports=1
- src/components/views/onboarding/GoogleButton.tsx: no-restricted-syntax=4
- src/components/views/onboarding/PatternPicker.tsx: local/component-accepts-classname=3
- src/components/views/onboarding/SchedulePreview.tsx: max-params=1, local/component-accepts-classname=1
- src/components/views/onboarding/StepIndicator.tsx: local/component-accepts-classname=1
- src/components/views/stats/MyMonthView.tsx: no-restricted-imports=1
- src/components/views/swaps/SwapComposer.tsx: max-lines-per-function=1, complexity=1, local/component-accepts-classname=1
- src/components/views/swaps/SwapInbox.tsx: complexity=1, max-lines=1, no-restricted-syntax=1, local/component-accepts-classname=1
- src/lib/mock/actions.ts: max-params=1
- src/lib/mock/selectors.ts: max-params=2
- src/lib/notifications/computeSendAt.ts: max-params=3
- src/lib/schedule/availability.ts: max-params=1, complexity=1

## Format (`npm run format:check`)

70 arquivos fora do padrão Prettier (código ainda não formatado; rodar `npm run format` uma vez).

## Cobertura (`npm run test:coverage`, thresholds globais em `src/lib`)

Global: lines 62.4%, functions 44.9%, statements 58.7%, branches 59.4% (abaixo de 80/80/80/70).
Arquivos abaixo do threshold (lines% / branch%):

- `src/lib/format.ts`: 0 / 0
- `src/lib/ui/colors.ts`: 0 / 100 (funcs 0)
- `src/lib/mock/store.tsx`: 0 / 0
- `src/lib/mock/internal.ts`: 20 / 25
- `src/lib/mock/actions.ts`: 66.7 / 46.3
- `src/lib/mock/selectors.ts`: 84.4 lines / 63.1 branch
  Ok: `notifications/computeSendAt.ts`, `schedule/availability.ts`, `schedule/generate.ts`.

## Duplicação (`npm run dup`)

1 clone (13 linhas, 0,19%, abaixo do limite de 3%): `views/agenda/AgendaView.tsx` [154-166] x `views/stats/MyMonthView.tsx` [48-60].
