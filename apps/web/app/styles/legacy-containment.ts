/**
 * What base.css adds to each rule that styles a bare element, so the rule
 * steps aside for an element deasil-components draws (every one of which has
 * a class that starts `dc-`). The library's styles are in cascade layers, and
 * an unlayered rule of ours would otherwise outrank them whatever its
 * specificity. Inside `:where()`, so it adds nothing to the rule's weight.
 *
 * The stylesheet writes it out in full: this is for the tests that read it.
 */
export const LIBRARY_EXCLUSION = ':where(:not([class*="dc-"]))';

/** A selector as it read before the exclusion was added. */
export const withoutLibraryExclusion = (selector: string) =>
    selector.split(LIBRARY_EXCLUSION).join("");
