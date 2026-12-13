import type { ReactNode } from 'react';
import { UserIdentityPresentation } from '@/components/user-identity-presentation';
import type {
    IdentityPresentation,
    IdentityPresentationSurface,
} from '@/lib/identity-presentation';

type InlineUserNameProps = {
    name: string | null | undefined;
    identityPresentation?: IdentityPresentation | null;
    surface?: IdentityPresentationSurface;
    /** A localized phrase with the user's name at any position. */
    formatName?: (name: string) => string;
};

/** Leave plain text and translations alone when the server supplied no title. */
export function InlineUserName({
    name,
    identityPresentation,
    surface = 'COMMUNITY',
    formatName,
}: InlineUserNameProps) {
    if (!name) return formatName?.('') ?? null;
    if (!identityPresentation) return formatName ? formatName(name) : name;
    const identity = (
        <UserIdentityPresentation
            surface={surface}
            compact
            username={name}
            identityPresentation={identityPresentation}
            className="align-middle"
            usernameClassName="truncate"
        />
    );
    return formatIdentityLabel(identity, name, formatName);
}

export function formatIdentityLabel(
    identity: ReactNode,
    fallback: string,
    formatName?: (name: string) => string,
) {
    if (!formatName) return identity;

    // Interpolate an object replacement character, never search a translated
    // sentence for text which can also occur in the name.
    const [before, after, repeated] = formatName('\uFFFC').split('\uFFFC');
    if (after === undefined || repeated !== undefined) return formatName(fallback);
    return (
        <>
            {before}
            {identity}
            {after}
        </>
    );
}
