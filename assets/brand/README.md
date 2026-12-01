# Logo — Meu Plantão

Conceito "dia e noite no calendário": metade dia (âmbar `#ffb347`), metade noite (marinho `#24306e`), cruz médica branca no centro.

| Arquivo               | Uso                                                                  |
| --------------------- | -------------------------------------------------------------------- |
| `icon.svg`            | Ícone principal (cantos arredondados). Cópia em `public/icon.svg`.   |
| `icon-full-bleed.svg` | Fundo sem cantos → `apple-touch-icon.png` (o iOS arredonda sozinho). |
| `icon-maskable.svg`   | Conteúdo na zona segura (80%) → `icon-maskable-512.png` (Android).   |
| `icon-small.svg`      | Versão simplificada para ≤ 48px → `favicon.ico`.                     |

Regerar os PNGs/ICO: `node scripts/build-icons.mjs`.
