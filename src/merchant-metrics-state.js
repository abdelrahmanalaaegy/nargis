export function merchantMetricTotal(state, rows, event) {
  if (state !== 'ready' || !Array.isArray(rows)) return null;
  const row = rows.find(item => item?.event === event);
  if (!row) return 0;
  const total = Number(row.total);
  return Number.isFinite(total) ? Math.max(0, total) : 0;
}

export async function captureMerchantMetrics(loader) {
  try {
    const result = await loader();
    if (result?.state === 'ready' && Array.isArray(result.rows)) return result;
  } catch {}
  return { state: 'error', rows: [] };
}
