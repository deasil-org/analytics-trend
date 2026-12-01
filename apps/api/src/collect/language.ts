// The browser's language, reduced to its primary subtag:
// pt-BR gives pt. The region part is dropped, since it adds detail that
// helps pick one browser out of a crowd and the country already says where.
// A fixed list, as the browser brands are: the header is whatever the client
// sends, and an open list would let anyone write a "language" into a report.
// Read once per request; the header goes no further (privacy promise 1.15).

const MAX_HEADER_LENGTH = 256;

// ISO 639-1, and six codes browsers offer for languages it has no code for:
// without fil, every Filipino browser would count as having no language.
export const LANGUAGES: ReadonlySet<string> = new Set([
    ..."aa ab ae af ak am an ar as av ay az ba be bg bh bi bm bn bo br bs ca ce ch co cr cs cu cv cy da de dv dz ee el en eo es et eu fa ff fi fj fo fr fy ga gd gl gn gu gv ha he hi ho hr ht hu hy hz ia id ie ig ii ik io is it iu ja jv ka kg ki kj kk kl km kn ko kr ks ku kv kw ky la lb lg li ln lo lt lu lv mg mh mi mk ml mn mr ms mt my na nb nd ne ng nl nn no nr nv ny oc oj om or os pa pi pl ps pt qu rm rn ro ru rw sa sc sd se sg si sk sl sm sn so sq sr ss st su sv sw ta te tg th ti tk tl tn to tr ts tt tw ty ug uk ur uz ve vi vo wa wo xh yi yo za zh zu".split(
        " ",
    ),
    ..."fil ceb haw yue ckb ast".split(" "),
]);

export function languageOf(header: string | undefined): string | null {
    if (!header || header.length > MAX_HEADER_LENGTH) return null;
    const first = header.split(",")[0]!.split(";")[0]!.trim();
    const primary = first.split(/[-_]/)[0]!.toLowerCase();
    return LANGUAGES.has(primary) ? primary : null;
}
