import { isPatchOnly } from "./dependabot-bumps.mjs";

const message = (bumps, dependencies) =>
    [
        ...bumps,
        "",
        "---",
        "updated-dependencies:",
        ...dependencies.flatMap(([name, type]) => [
            `- dependency-name: ${name}`,
            "  dependency-type: indirect",
            ...(type ? [`  update-type: version-update:semver-${type}`] : []),
        ]),
        "...",
    ].join("\n");

describe("isPatchOnly", () => {
    it("accepts a patch with or without an update type", () => {
        const bump = ["Bumps [zod](https://example.com/zod) from 4.6.5 to 4.6.7."];

        expect(isPatchOnly(message(bump, [["zod"]]))).toBe(true);
        expect(isPatchOnly(message(bump, [["zod", "patch"]]))).toBe(true);
    });

    it("accepts a group only when every update is a patch", () => {
        const patch = "Updates `a` from 2.1.2 to 2.1.7";

        expect(
            isPatchOnly(
                message([patch, "Updates `b` from 5.0.7 to 5.0.12"], [["a"], ["b"]]),
            ),
        ).toBe(true);
        expect(
            isPatchOnly(
                message([patch, "Updates `b` from 5.0.7 to 5.1.0"], [["a"], ["b"]]),
            ),
        ).toBe(false);
    });

    it.each([
        ["7.0.6", "7.1.2"],
        ["3.4.19", "4.3.5"],
        ["1.0.0-beta.1", "1.0.0"],
        ["1.0.2", "1.0.1"],
    ])("rejects %s to %s", (from, to) => {
        expect(
            isPatchOnly(message([`Bumps [a](url) from ${from} to ${to}.`], [["a"]])),
        ).toBe(false);
    });

    it("rejects messages it cannot read in full", () => {
        expect(isPatchOnly("")).toBe(false);
        expect(
            isPatchOnly(
                message(
                    ["Bumps [a](url) to 8.13.1 and updates b.", "Updates `b` from 1.0.0 to 1.0.1"],
                    [["a"], ["b"]],
                ),
            ),
        ).toBe(false);
    });
});
