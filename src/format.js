// Formato de importes y texto para compartir la liquidación.

export function formatEuros(cents) {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(cents);
  const euros = Math.floor(abs / 100);
  const rest = String(abs % 100).padStart(2, '0');
  return `${sign}${euros},${rest} €`;
}

export function formatSigned(cents) {
  return cents > 0 ? `+${formatEuros(cents)}` : formatEuros(cents);
}

export function formatDate(date) {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}/${date.getFullYear()}`;
}

export function shareText({ date, rows, transfers }) {
  return [
    `Bingo · ${formatDate(date)}`,
    'Saldos:',
    ...rows.map((x) => `${x.name} ${formatSigned(x.cents)}`),
    'Pagos:',
    ...transfers.map((t) => `${t.fromName} paga ${formatEuros(t.cents)} a ${t.toName}`),
  ].join('\n');
}
