/** Copies text to the clipboard, saying whether it worked (a browser may refuse without a user's tap). */
export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
