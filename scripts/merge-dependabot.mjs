// Merges every open Dependabot npm PR that contains only patch updates, one at
// a time, then starts the production deployment. Pass --dry-run to only list.
import { execFileSync } from "node:child_process";

import { isPatchOnly } from "./dependabot-bumps.mjs";

const dryRun = process.argv.includes("--dry-run");
const pollInterval = 20_000;
const maxPolls = 45; // 15 minutes per PR

const gh = (...args) => execFileSync("gh", args, { encoding: "utf8" }).trim();

const delay = (milliseconds) =>
    new Promise((resolve) => setTimeout(resolve, milliseconds));

const getPullRequest = (number) =>
    JSON.parse(
        gh(
            "pr",
            "view",
            String(number),
            "--json",
            "state,headRefOid,mergeStateStatus,statusCheckRollup",
        ),
    );

const mergeWhenReady = async ({ number, headRefName }) => {
    let updatedFrom;

    for (let poll = 0; poll < maxPolls; poll += 1) {
        const pr = getPullRequest(number);

        if (pr.state !== "OPEN") throw new Error(`it is ${pr.state}`);
        if (pr.mergeStateStatus === "DIRTY") throw new Error("it has conflicts");

        if (pr.mergeStateStatus === "CLEAN") {
            gh(
                "pr",
                "merge",
                String(number),
                "--squash",
                "--match-head-commit",
                pr.headRefOid,
            );
            return;
        }

        if (pr.mergeStateStatus === "BEHIND" && !updatedFrom) {
            // main requires branches to be up to date. A push made with
            // GITHUB_TOKEN does not run CI by itself, so start it explicitly.
            gh("pr", "update-branch", String(number));
            updatedFrom = pr.headRefOid;
            while (getPullRequest(number).headRefOid === updatedFrom) {
                poll += 1;
                if (poll >= maxPolls) throw new Error("its branch did not update");
                await delay(pollInterval);
            }
            gh("workflow", "run", "unit-test.yml", "--ref", headRefName);
        } else if (
            pr.mergeStateStatus === "BLOCKED" &&
            pr.statusCheckRollup.some(({ conclusion }) =>
                ["FAILURE", "CANCELLED", "TIMED_OUT"].includes(conclusion),
            )
        ) {
            throw new Error("its checks failed");
        }

        await delay(pollInterval);
    }

    throw new Error("it was not ready in time");
};

const pullRequests = JSON.parse(
    gh(
        "pr",
        "list",
        "--author",
        "app/dependabot",
        "--base",
        "main",
        "--limit",
        "30",
        "--json",
        "number,title,headRefName,commits",
    ),
).sort((a, b) => a.number - b.number);

let merged = 0;
let failed = 0;

for (const pr of pullRequests) {
    const label = `#${pr.number} ${pr.title}`;

    if (
        !pr.headRefName.startsWith("dependabot/npm_and_yarn/") ||
        !isPatchOnly(pr.commits[0].messageBody)
    ) {
        console.log(`Left for review: ${label}`);
        continue;
    }

    if (dryRun) {
        console.log(`Would merge: ${label}`);
        continue;
    }

    try {
        await mergeWhenReady(pr);
        merged += 1;
        console.log(`Merged: ${label}`);
    } catch (error) {
        failed += 1;
        console.error(`Not merged: ${label}: ${error.message}`);
    }
}

// A merge made with GITHUB_TOKEN does not trigger the push deployment.
if (merged > 0) {
    gh("workflow", "run", "prod-deploy.yml", "--ref", "main");
    console.log("Started the production deployment.");
}

if (failed > 0) process.exitCode = 1;
