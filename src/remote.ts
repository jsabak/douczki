import { MAX_BYTES } from './score.ts';

export function scoreUrl(value: string) {
  const url = URL.canParse(value) ? new URL(value) : null;
  if (!url || url.protocol !== 'https:' || url.username || url.password)
    throw new Error('Wklej pełny adres HTTPS bez nazwy użytkownika i hasła.');
  url.hash = '';
  return url;
}

export function rehearsalLink(page: string, score: URL) {
  const link = new URL(page);
  link.search = '';
  link.hash = '';
  link.searchParams.set('url', score.href);
  return link.href;
}

export async function readScoreBytes(response: Response) {
  if (!response.ok)
    throw new Error(
      'Serwer zwrócił błąd HTTP ' + response.status + '. Sprawdź adres i dostęp do pliku.',
    );
  if (!response.body || response.headers.get('content-type')?.includes('text/html'))
    throw new Error('Ten adres nie zwraca pliku. Wklej bezpośredni link do partytury MuseScore.');
  const tooLarge = 'Plik jest za duży. Wybierz partyturę do 16 MB.';
  if (Number(response.headers.get('content-length')) > MAX_BYTES) throw new Error(tooLarge);
  // Count decoded bytes even for compressed responses or missing length headers.
  const reader = response.body.getReader();
  let bytes = new Uint8Array(0);
  let used = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return bytes.subarray(0, used);
    const needed = used + value.length;
    if (needed > MAX_BYTES) throw new Error(tooLarge);
    if (needed > bytes.length) {
      const bigger = new Uint8Array(Math.min(MAX_BYTES, Math.max(needed, bytes.length * 2, 4096)));
      bigger.set(bytes);
      bytes = bigger;
    }
    bytes.set(value, used);
    used = needed;
  }
}

export async function downloadScore(url: URL, signal: AbortSignal) {
  let name = 'Utwór';
  try {
    name = decodeURIComponent(url.pathname.split('/').pop() || name);
  } catch {
    // A non-UTF-8 file name must not prevent opening a valid score.
  }
  try {
    const response = await fetch(url, {
      signal,
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
    });
    const bytes = await readScoreBytes(response);
    return { bytes, name };
  } catch (error) {
    if (error instanceof TypeError)
      throw new Error(
        'Nie udało się pobrać pliku. Sprawdź połączenie. Jeśli serwer blokuje dostęp (CORS), pobierz plik i wybierz „Otwórz utwór”.',
      );
    throw error;
  }
}
