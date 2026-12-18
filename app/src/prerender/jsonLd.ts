import { SITE_DESCRIPTION, SITE_NAME } from './site.js';

export function softwareApplicationJsonLd(siteUrl: string): object {
  const offer = (name: string, price: string, unitText: string | null) => ({
    '@type': 'Offer',
    name,
    price,
    priceCurrency: 'USD',
    ...(unitText === null ? {} : { priceSpecification: { '@type': 'UnitPriceSpecification', price, priceCurrency: 'USD', unitText } }),
  });
  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: SITE_NAME,
    url: siteUrl,
    description: SITE_DESCRIPTION,
    applicationCategory: 'LifestyleApplication',
    operatingSystem: 'Web, Android',
    offers: [offer('Free', '0', null), offer('Pro monthly', '4', 'MONTH'), offer('Pro yearly', '36', 'YEAR')],
  };
}
