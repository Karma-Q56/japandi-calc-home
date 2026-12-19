// The welcome treat a new guest gets once their mobile number is confirmed. Kept in one place so
// the screen and the server agree (the database also checks 2 to 60 characters).

export const WELCOME_TREAT_MAX = 60;

export function validateWelcomeTreat(
  input: string,
): { ok: true; treat: string | null } | { ok: false; message: string } {
  const treat = input.trim().replace(/\s+/g, " ");
  if (treat === "") return { ok: true, treat: null };
  if (treat.length < 2) return { ok: false, message: "Name the treat in a few words, e.g. a free soft drink." };
  if (treat.length > WELCOME_TREAT_MAX) {
    return { ok: false, message: `Keep the treat to ${WELCOME_TREAT_MAX} characters or fewer.` };
  }
  return { ok: true, treat };
}
