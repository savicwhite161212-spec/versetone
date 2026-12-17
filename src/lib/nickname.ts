export const NICKNAME_MIN_LENGTH = 3;
export const NICKNAME_MAX_LENGTH = 20;

export function getNicknameValidationErrors(value: string): string[] {
  const nickname = value.trim();
  const length = Array.from(nickname).length;
  const errors: string[] = [];

  if (length < NICKNAME_MIN_LENGTH) {
    errors.push(`Nickname en az ${NICKNAME_MIN_LENGTH} karakter olmalı.`);
  }
  if (length > NICKNAME_MAX_LENGTH) {
    errors.push(`Nickname en fazla ${NICKNAME_MAX_LENGTH} karakter olmalı.`);
  }
  if (/[\u0000-\u001f\u007f-\u009f]/.test(nickname)) {
    errors.push("Nickname kontrol karakterleri içeremez.");
  }
  return errors;
}

export function normalizeNickname(value: string): string {
  return value
    .trim()
    .normalize("NFKC")
    .toLocaleLowerCase("tr-TR")
    .replace(/\s+/g, " ");
}
