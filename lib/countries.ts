/**
 * Every country → its currency, with English names from the browser/Node (Intl.DisplayNames), so the
 * home-country box can suggest any country and fill in the right currency. Pure; safe on client & server.
 */
import { CURRENCIES } from "./currency";

// ISO 3166-1 alpha-2 → ISO 4217 currency (main circulating currency)
const RAW =
  "AD:EUR AE:AED AF:AFN AG:XCD AI:XCD AL:ALL AM:AMD AO:AOA AR:ARS AS:USD AT:EUR AU:AUD AW:AWG AX:EUR AZ:AZN " +
  "BA:BAM BB:BBD BD:BDT BE:EUR BF:XOF BG:BGN BH:BHD BI:BIF BJ:XOF BL:EUR BM:BMD BN:BND BO:BOB BQ:USD BR:BRL BS:BSD BT:BTN BW:BWP BY:BYN BZ:BZD " +
  "CA:CAD CC:AUD CD:CDF CF:XAF CG:XAF CH:CHF CI:XOF CK:NZD CL:CLP CM:XAF CN:CNY CO:COP CR:CRC CU:CUP CV:CVE CW:ANG CX:AUD CY:EUR CZ:CZK " +
  "DE:EUR DJ:DJF DK:DKK DM:XCD DO:DOP DZ:DZD EC:USD EE:EUR EG:EGP EH:MAD ER:ERN ES:EUR ET:ETB FI:EUR FJ:FJD FK:FKP FM:USD FO:DKK FR:EUR " +
  "GA:XAF GB:GBP GD:XCD GE:GEL GF:EUR GG:GBP GH:GHS GI:GIP GL:DKK GM:GMD GN:GNF GP:EUR GQ:XAF GR:EUR GT:GTQ GU:USD GW:XOF GY:GYD " +
  "HK:HKD HN:HNL HR:EUR HT:HTG HU:HUF ID:IDR IE:EUR IL:ILS IM:GBP IN:INR IQ:IQD IR:IRR IS:ISK IT:EUR JE:GBP JM:JMD JO:JOD JP:JPY " +
  "KE:KES KG:KGS KH:KHR KI:AUD KM:KMF KN:XCD KP:KPW KR:KRW KW:KWD KY:KYD KZ:KZT LA:LAK LB:LBP LC:XCD LI:CHF LK:LKR LR:LRD LS:LSL LT:EUR LU:EUR LV:EUR LY:LYD " +
  "MA:MAD MC:EUR MD:MDL ME:EUR MF:EUR MG:MGA MH:USD MK:MKD ML:XOF MM:MMK MN:MNT MO:MOP MP:USD MQ:EUR MR:MRU MS:XCD MT:EUR MU:MUR MV:MVR MW:MWK MX:MXN MY:MYR MZ:MZN " +
  "NA:NAD NC:XPF NE:XOF NF:AUD NG:NGN NI:NIO NL:EUR NO:NOK NP:NPR NR:AUD NU:NZD NZ:NZD OM:OMR PA:PAB PE:PEN PF:XPF PG:PGK PH:PHP PK:PKR PL:PLN PM:EUR PN:NZD PR:USD PS:ILS PT:EUR PW:USD PY:PYG " +
  "QA:QAR RE:EUR RO:RON RS:RSD RU:RUB RW:RWF SA:SAR SB:SBD SC:SCR SD:SDG SE:SEK SG:SGD SH:SHP SI:EUR SK:EUR SL:SLE SM:EUR SN:XOF SO:SOS SR:SRD SS:SSP ST:STN SV:USD SX:ANG SY:SYP SZ:SZL " +
  "TC:USD TD:XAF TG:XOF TH:THB TJ:TJS TK:NZD TL:USD TM:TMT TN:TND TO:TOP TR:TRY TT:TTD TV:AUD TW:TWD TZ:TZS UA:UAH UG:UGX US:USD UY:UYU UZ:UZS " +
  "VA:EUR VC:XCD VE:VES VG:USD VI:USD VN:VND VU:VUV WF:XPF WS:WST XK:EUR YE:YER YT:EUR ZA:ZAR ZM:ZMW ZW:USD";

export const COUNTRY_CURRENCY: Record<string, string> = Object.fromEntries(RAW.split(" ").map((p) => p.split(":") as [string, string]));

let names: Intl.DisplayNames | null = null;
function displayName(iso2: string) {
  try {
    names ??= new Intl.DisplayNames(["en"], { type: "region" });
    return names.of(iso2) ?? iso2;
  } catch {
    return iso2;
  }
}

export type CountryOption = { iso2: string; name: string; currency: string };

/** All countries, sorted by name. */
export function allCountries(): CountryOption[] {
  return Object.entries(COUNTRY_CURRENCY)
    .map(([iso2, currency]) => ({ iso2, name: displayName(iso2), currency }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z]/g, "");
const ALIASES: Record<string, string> = { uk: "GB", england: "GB", scotland: "GB", wales: "GB", usa: "US", america: "US", unitedstatesofamerica: "US", uae: "AE", holland: "NL", turkey: "TR", southkorea: "KR", korea: "KR", czechrepublic: "CZ", aotearoa: "NZ" };

/** "New Zealand" / "nz"-ish typed text → the country, or null. */
export function findCountry(typed: string): CountryOption | null {
  const n = norm(typed);
  if (!n) return null;
  const all = allCountries();
  const byAlias = ALIASES[n];
  if (byAlias) return all.find((c) => c.iso2 === byAlias) ?? null;
  return all.find((c) => norm(c.name) === n) ?? (n.length === 2 ? all.find((c) => c.iso2.toLowerCase() === n) ?? null : null);
}

/** The currency to suggest for a home country: its own if we can show prices in it, else USD. */
export function currencyForCountry(typed: string): { currency: string; native: string | null; supported: boolean } {
  const c = findCountry(typed);
  if (!c) return { currency: "USD", native: null, supported: true };
  const supported = (CURRENCIES as readonly string[]).includes(c.currency);
  return { currency: supported ? c.currency : "USD", native: c.currency, supported };
}
