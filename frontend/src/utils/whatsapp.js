// Settings can store the number for display ("+92 3232665835") or in the old
// local format ("03232665835") — wa.me needs bare digits with the country
// code and nothing else, or it 404s instead of opening the chat.
export function toWhatsAppNumber(raw) {
  const digits = (raw || '').replace(/\D/g, '');

  if (digits.startsWith('92')) return digits;
  if (digits.startsWith('0')) return `92${digits.slice(1)}`;

  return digits;
}
