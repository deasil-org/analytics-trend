// Types for map-names.mjs, which the shape tests import.
export type CountryNames = {
    property: string;
    names?: Readonly<Record<string, string>>;
    former?: readonly string[];
};
export const COUNTRIES: Readonly<Record<string, CountryNames>>;
export function fold(value: unknown): string;
export function storedName(
    country: string,
    value: unknown,
    regions: readonly string[],
    listedRegion: (country: string, name: string) => string | undefined,
): string | undefined;
