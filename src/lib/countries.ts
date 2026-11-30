// ISO 3166-1 alpha-2 to Indonesian country names and ISO numeric codes (for world-atlas 110m topojson).
export const COUNTRY_NAME_ID: Record<string, string> = {
  ID: 'Indonesia',
  SG: 'Singapura',
  MY: 'Malaysia',
  AU: 'Australia',
  JP: 'Jepang',
  KR: 'Korea Selatan',
  CN: 'Tiongkok',
  HK: 'Hong Kong',
  TW: 'Taiwan',
  TH: 'Thailand',
  VN: 'Vietnam',
  PH: 'Filipina',
  BN: 'Brunei Darussalam',
  TL: 'Timor Leste',
  IN: 'India',
  SA: 'Arab Saudi',
  AE: 'Uni Emirat Arab',
  QA: 'Qatar',
  TR: 'Turki',
  EG: 'Mesir',
  US: 'Amerika Serikat',
  CA: 'Kanada',
  BR: 'Brasil',
  GB: 'Inggris Raya',
  NL: 'Belanda',
  DE: 'Jerman',
  FR: 'Prancis',
  RU: 'Rusia',
  NZ: 'Selandia Baru',
};

export const NUMERIC_TO_ALPHA2: Record<string, string> = {
  '360': 'ID',
  '702': 'SG',
  '458': 'MY',
  '036': 'AU',
  '392': 'JP',
  '410': 'KR',
  '156': 'CN',
  '158': 'TW',
  '764': 'TH',
  '704': 'VN',
  '608': 'PH',
  '096': 'BN',
  '626': 'TL',
  '356': 'IN',
  '682': 'SA',
  '784': 'AE',
  '634': 'QA',
  '792': 'TR',
  '818': 'EG',
  '840': 'US',
  '124': 'CA',
  '076': 'BR',
  '826': 'GB',
  '528': 'NL',
  '276': 'DE',
  '250': 'FR',
  '643': 'RU',
  '554': 'NZ',
  '380': 'IT',
  '724': 'ES',
  '756': 'CH',
  '056': 'BE',
  '752': 'SE',
  '578': 'NO',
  '484': 'MX',
  '032': 'AR',
  '710': 'ZA',
  '586': 'PK',
  '050': 'BD',
};

export function getCountryNameId(alpha2: string): string {
  const upper = alpha2.toUpperCase();
  if (COUNTRY_NAME_ID[upper]) return COUNTRY_NAME_ID[upper];
  try {
    const dn = new Intl.DisplayNames(['id-ID'], { type: 'region' });
    return dn.of(upper) || upper;
  } catch {
    return upper;
  }
}
