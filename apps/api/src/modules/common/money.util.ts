const moneyPattern = /^-?\d+(?:\.\d{1,2})?$/;

export const moneyToMinorUnits = (amount: string | number | bigint): bigint => {
  const normalized = typeof amount === 'bigint' ? amount.toString() : String(amount).trim();
  if (!moneyPattern.test(normalized)) {
    throw new Error(`Invalid money amount: ${normalized}`);
  }

  const negative = normalized.startsWith('-');
  const unsigned = negative ? normalized.slice(1) : normalized;
  const [wholePartRaw, fractionalPartRaw = ''] = unsigned.split('.');
  const wholePart = wholePartRaw ?? '0';
  const fractionalPart = fractionalPartRaw ?? '';
  const cents = BigInt(wholePart) * 100n + BigInt(fractionalPart.padEnd(2, '0'));

  return negative ? -cents : cents;
};

export const minorUnitsToMoneyString = (minorUnits: bigint): string => {
  const negative = minorUnits < 0n;
  const absolute = negative ? -minorUnits : minorUnits;
  const whole = absolute / 100n;
  const fraction = absolute % 100n;
  return `${negative ? '-' : ''}${whole.toString()}.${fraction.toString().padStart(2, '0')}`;
};

export const multiplyMoneyByQuantity = (amount: string | number | bigint, quantity: number): bigint => {
  return moneyToMinorUnits(amount) * BigInt(quantity);
};
