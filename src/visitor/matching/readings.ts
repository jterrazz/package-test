/** What a field holds: its live value, which no attribute carries once a person typed. */
export function valueOf(node: Element | null): string | undefined {
    return node instanceof HTMLInputElement ||
        node instanceof HTMLSelectElement ||
        node instanceof HTMLTextAreaElement
        ? node.value
        : undefined;
}

/** What an element is described as; serialized into the page by playwright, so it reads nothing from module scope. */
export function descriptionOf(node: Element | null): null | string {
    if (node === null) {
        return null;
    }
    const root = node.getRootNode();
    const lookup =
        root instanceof Document || root instanceof ShadowRoot ? root : node.ownerDocument;
    return (node.getAttribute('aria-describedby') ?? '')
        .split(/\s+/u)
        .filter((id) => id !== '')
        .map((id) => {
            const described = lookup.querySelector(`#${CSS.escape(id)}`);
            const label = described?.getAttribute('aria-label')?.trim();
            return label === undefined || label === '' ? (described?.textContent ?? '') : label;
        })
        .join(' ')
        .replaceAll(/\s+/gu, ' ')
        .trim();
}
