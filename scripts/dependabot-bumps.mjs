const parseVersion = (version) => {
    const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
    return match && match.slice(1).map(Number);
};

const isPatch = (from, to) => {
    const before = parseVersion(from);
    const after = parseVersion(to);
    return Boolean(
        before &&
            after &&
            before[0] === after[0] &&
            before[1] === after[1] &&
            after[2] > before[2],
    );
};

/**
 * Decides from a Dependabot commit message whether every update is a patch.
 * Security updates often omit `update-type`, so the versions are compared.
 * Anything that cannot be read in full counts as not a patch.
 */
export const isPatchOnly = (message) => {
    const names = message.match(/^- dependency-name: /gm) ?? [];
    const types = [...message.matchAll(/^ {2}update-type: (\S+)/gm)];
    const bumps = [
        ...message.matchAll(/^(?:Bumps|Updates) .* from (\S+) to (\S+?)\.?$/gm),
    ];

    return (
        names.length > 0 &&
        bumps.length === names.length &&
        bumps.every(([, from, to]) => isPatch(from, to)) &&
        types.every(([, type]) => type === "version-update:semver-patch")
    );
};
