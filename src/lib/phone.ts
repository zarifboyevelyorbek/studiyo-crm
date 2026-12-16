// "90 123 45 67", "+998901234567", "998901234567" -> "+998901234567"
export function normalizePhone(input: string): string | null {
  let digits = input.replace(/\D/g, "");
  if (digits.length === 9) digits = "998" + digits;
  if (digits.length !== 12 || !digits.startsWith("998")) return null;
  return "+" + digits;
}
