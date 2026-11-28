const USER_AGENT = process.env.LOOKUP_USER_AGENT ?? 'CollectibleCatalog/1.0 (personal collection tracker)';

export async function politeFetch(url: string, attempt = 0): Promise<Response> {
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' } });
  if ((res.status === 429 || res.status >= 500) && attempt < 4) {
    await new Promise((resolve) => setTimeout(resolve, 1000 * 2 ** attempt));
    return politeFetch(url, attempt + 1);
  }
  return res;
}

export async function callApi<T>(apiUrl: string, params: Record<string, string>): Promise<T> {
  const url = `${apiUrl}?${new URLSearchParams({ format: 'json', formatversion: '2', ...params })}`;
  const res = await politeFetch(url);
  if (!res.ok) throw new Error(`${apiUrl} answered ${res.status}`);
  return (await res.json()) as T;
}

export async function allPageTitles(apiUrl: string): Promise<string[]> {
  const titles: string[] = [];
  let next: string | undefined;
  do {
    const page = await callApi<{ query?: { allpages?: { title: string }[] }; continue?: { apcontinue?: string } }>(apiUrl, {
      action: 'query',
      list: 'allpages',
      apnamespace: '0',
      apfilterredir: 'nonredirects',
      aplimit: 'max',
      ...(next === undefined ? {} : { apcontinue: next }),
    });
    titles.push(...(page.query?.allpages ?? []).map((p) => p.title));
    next = page.continue?.apcontinue;
  } while (next !== undefined);
  return titles;
}

export async function parsedHtml(apiUrl: string, title: string): Promise<string> {
  const result = await callApi<{ parse?: { text?: string } }>(apiUrl, {
    action: 'parse',
    page: title,
    prop: 'text',
    disablelimitreport: '1',
    disableeditsection: '1',
  });
  return result.parse?.text ?? '';
}

export function articleUrl(wikiUrl: string, title: string, anchor?: string): string {
  const path = encodeURIComponent(title.replaceAll(' ', '_')).replaceAll('%2F', '/');
  return `${wikiUrl}/wiki/${path}${anchor === undefined ? '' : `#${encodeURIComponent(anchor.replaceAll(' ', '_'))}`}`;
}
