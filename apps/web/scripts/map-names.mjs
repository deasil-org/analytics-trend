// How Natural Earth's region shapes meet the names UserDay stores
// (apps/api/src/collect/regions.ts), country by country. Checked against the
// real files: a plain match covered 6 of the 21 countries, so each names the
// Natural Earth property to read and the values that differ from the stored
// names — other languages, other spellings, and units that merge into one.
//
// `former`: stored names with no shape, because they span or merged into
// several of today's units. They stay in the Locations table.

/** A name with its accents, case and punctuation folded away, for matching. */
export function fold(value) {
    return String(value ?? "")
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, " ")
        .trim();
}

const each = (names, stored) => Object.fromEntries(names.map((name) => [name, stored]));

export const COUNTRIES = {
    AR: { property: "name", names: { "Ciudad de Buenos Aires": "Buenos Aires F.D." } },
    AT: { property: "name_en" },
    AU: { property: "name" },
    BE: {
        property: "name_en",
        names: {
            ...each(
                ["West Flanders", "East Flanders", "Antwerp", "Limburg", "Flemish Brabant"],
                "Flanders",
            ),
            ...each(["Hainaut", "Namur", "Luxembourg", "Liège", "Walloon Brabant"], "Wallonia"),
        },
    },
    BR: { property: "name", names: { "Distrito Federal": "Federal District" } },
    CA: { property: "name_en" },
    DE: {
        property: "name_en",
        names: {
            "Free Hanseatic Bremen": "Bremen",
            "Mecklenburg-Western Pomerania": "Mecklenburg-Vorpommern",
            "Rhineland-Palatinate": "Rheinland-Pfalz",
        },
    },
    DK: {
        property: "name_en",
        // Natural Earth labels Hovedstaden, the capital region, "Denmark".
        names: {
            Denmark: "Capital Region",
            "Central Denmark": "Central Jutland",
            "Southern Denmark": "South Denmark",
        },
    },
    ES: {
        property: "region",
        names: {
            Andalucía: "Andalusia",
            "Islas Baleares": "Balearic Islands",
            "País Vasco": "Basque Country",
            "Canary Is.": "Canary Islands",
            "Castilla y León": "Castille and León",
            "Castilla-La Mancha": "Castille-La Mancha",
            Cataluña: "Catalonia",
            "Foral de Navarra": "Navarre",
            Valenciana: "Valencia",
        },
    },
    FR: {
        property: "region",
        names: { Bretagne: "Brittany", Corse: "Corsica", Normandie: "Normandy" },
    },
    GB: { property: "geonunit" },
    IE: {
        property: "name",
        names: {
            ...each(["Galway", "Leitrim", "Mayo", "Roscommon", "Sligo"], "Connacht"),
            ...each(["Cavan", "Donegal", "Monaghan"], "Ulster"),
            ...each(
                [
                    "Clare",
                    "Cork",
                    "Kerry",
                    "Limerick",
                    "North Tipperary",
                    "South Tipperary",
                    "Waterford",
                ],
                "Munster",
            ),
            ...each(
                [
                    "Carlow",
                    "Dublin",
                    "Dún Laoghaire–Rathdown",
                    "Fingal",
                    "South Dublin",
                    "Kildare",
                    "Kilkenny",
                    "Laoighis",
                    "Longford",
                    "Louth",
                    "Meath",
                    "Offaly",
                    "Westmeath",
                    "Wexford",
                    "Wicklow",
                ],
                "Leinster",
            ),
        },
    },
    IN: { property: "name" },
    IT: {
        property: "region",
        names: {
            "Valle d'Aosta": "Aosta Valley",
            Basilicata: "Basilicate",
            Lombardia: "Lombardy",
            Piemonte: "Piedmont",
            Sardegna: "Sardinia",
            Marche: "The Marches",
            Toscana: "Tuscany",
        },
    },
    JP: { property: "name" },
    MX: { property: "name", names: { "Distrito Federal": "Mexico City" } },
    NL: { property: "name_en" },
    NO: {
        property: "name",
        // Natural Earth still draws Norway's pre-2020 counties; the map draws the
        // fifteen of today.
        names: {
            ...each(["Aust-Agder", "Vest-Agder"], "Agder"),
            ...each(["Hedmark", "Oppland"], "Innlandet"),
            ...each(["Nord-Trøndelag", "Sør-Trøndelag"], "Trøndelag"),
            ...each(["Hordaland", "Sogn og Fjordane"], "Vestland"),
        },
        former: [
            "Viken",
            "Troms og Finnmark",
            "Vestfold og Telemark",
            "Aust-Agder",
            "Vest-Agder",
            "Hordaland",
            "Sogn og Fjordane",
        ],
    },
    PL: {
        property: "name",
        names: {
            "Kuyavian-Pomeranian": "Kujawsko-Pomorskie",
            "Lower Silesian": "Lower Silesia",
            Łódź: "Łódź Voivodeship",
            Masovian: "Mazovia",
            Opole: "Opole Voivodeship",
            Podlachian: "Podlasie",
            Pomeranian: "Pomerania",
            Silesian: "Silesia",
            Subcarpathian: "Subcarpathia",
            "Warmian-Masurian": "Warmia-Masuria",
            "West Pomeranian": "West Pomerania",
        },
    },
    SE: { property: "name_en" },
    US: { property: "name" },
};

/**
 * The stored name for one Natural Earth region, or undefined when it matches
 * none: the country's table first, then the API's own aliases, then the stored
 * names themselves, all compared folded.
 */
export function storedName(country, value, regions, listedRegion) {
    const { names = {} } = COUNTRIES[country];
    const key = fold(value);
    for (const [from, to] of Object.entries(names)) if (fold(from) === key) return to;
    const aliased = listedRegion(country, value);
    if (aliased) return aliased;
    return regions.find((region) => fold(region) === key);
}
