export function readPence(value: number | string): bigint {
  if (typeof value === 'number' && !Number.isSafeInteger(value)) {
    throw new RangeError('Stored amount is not a safe integer.');
  }
  const pence = BigInt(value);
  toSafePence(pence);
  return pence;
}

export function toSafePence(value: bigint): number {
  const pence = Number(value);
  if (!Number.isSafeInteger(pence)) {
    throw new RangeError('Monetary total exceeds the supported range.');
  }
  return pence;
}
