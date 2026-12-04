import countries from "world-countries";

const normalize = (value: string) =>
  value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase().trim().replace(/[^\p{L}\p{N}]+/gu, " ");

const countryByName = new Map(
  countries.flatMap((country) => {
    const names = [
      country.name.common,
      country.name.official,
      country.cca2,
      country.cca3,
      ...country.altSpellings,
      ...Object.values(country.translations).flatMap((translation) => [translation.common, translation.official]),
    ].filter((value): value is string => Boolean(value));
    return names.map((name) => [normalize(name), country] as const);
  }),
);

export function resolveCountryLocation(value: string | null | undefined) {
  if (!value?.trim()) return null;
  const country = countryByName.get(normalize(value));
  if (!country || country.latlng.length !== 2) return null;
  const [latitude, longitude] = country.latlng;
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;

  return {
    countryCode: country.cca2,
    countryName: country.translations.fra?.common || country.name.common,
    continent: country.region,
    latitude,
    longitude,
    precision: "COUNTRY_CENTROID" as const,
  };
}
