/** Splits a dollar amount into CountUp parts, e.g. 1_060_000 → $1.06M, 84_000 → $84k. */
export function compactMoney(amount: number) {
  if (amount >= 1_000_000) return { value: amount / 1_000_000, decimals: 2, prefix: "$", suffix: "M" };
  if (amount >= 10_000) return { value: Math.round(amount / 1_000), decimals: 0, prefix: "$", suffix: "k" };
  return { value: Math.round(amount), decimals: 0, prefix: "$", suffix: "" };
}

export function compactMoneyText(amount: number) {
  const { value, decimals, prefix, suffix } = compactMoney(amount);
  return `${prefix}${value.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}${suffix}`;
}
