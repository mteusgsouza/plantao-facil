/** Dispara no navegador o download de `content` como arquivo `fileName`. Só DOM (excluído do coverage). */
export function downloadFile(content: string, fileName: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/** Dispara o download de um CSV (UTF-8) no navegador. */
export const downloadCsv = (content: string, fileName: string) =>
  downloadFile(content, fileName, 'text/csv;charset=utf-8');
