export function normalizeNickname(value: string): string {
  return value.trim().normalize("NFKC").toLocaleLowerCase("tr-TR");
}
