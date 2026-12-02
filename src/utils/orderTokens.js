const KEY = 'smiles_order_tokens';

export function getSavedOrderTokens() {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveOrderToken(token) {
  if (!token) return;
  try {
    const tokens = getSavedOrderTokens().filter((t) => t !== token);
    tokens.unshift(token);
    localStorage.setItem(KEY, JSON.stringify(tokens.slice(0, 50)));
  } catch {
    // Storage unavailable (e.g. private mode). Order links still work.
  }
}