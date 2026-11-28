const USER_AGENT = process.env.LOOKUP_USER_AGENT ?? 'CollectibleCatalog/1.0 (personal collection tracker)';

export async function politeFetch(url: string, attempt = 0): Promise<Response> {
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
  if ((res.status === 429 || res.status >= 500) && attempt < 4) {
    await new Promise((resolve) => setTimeout(resolve, 1000 * 2 ** attempt));
    return politeFetch(url, attempt + 1);
  }
  return res;
}

export async function fetchText(url: string): Promise<string> {
  const res = await politeFetch(url);
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  return res.text();
}
