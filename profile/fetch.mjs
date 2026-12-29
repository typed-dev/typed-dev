import { mkdir, readFile, writeFile } from "node:fs/promises";

const token = process.env.PROFILE_TOKEN;
if (!token) {
  console.log("No PROFILE_TOKEN: keeping the saved data.");
  process.exit(0);
}
const { username } = JSON.parse(await readFile(new URL("config.json", import.meta.url)));
const headers = { authorization: `Bearer ${token}`, "user-agent": "profile-cards" };

async function api(path, init) {
  const res = await fetch(`https://api.github.com${path}`, { headers, ...init });
  if (res.status === 409) return []; // empty repository
  if (!res.ok) throw new Error(`GitHub API returned ${res.status}`);
  return res.json();
}

const { data, errors } = await api("/graphql", {
  method: "POST",
  body: JSON.stringify({
    query: `{ viewer { login pullRequests { totalCount } issues { totalCount }
      repositories(first: 100, ownerAffiliations: OWNER, isFork: false) { nodes {
        name stargazerCount languages(first: 20) { edges { size node { name } } } } } } }`,
  }),
});
if (errors) throw new Error(errors[0].message);
const { viewer } = data;
if (viewer.login !== username) throw new Error("PROFILE_TOKEN belongs to another account");
const repos = viewer.repositories.nodes;

const since = new Date(Date.now() - 370 * 864e5).toISOString();
const days = {};
async function countCommits(repo) {
  for (let page = 1; ; page++) {
    const list = await api(`/repos/${username}/${repo}/commits?author=${username}&since=${since}&per_page=100&page=${page}`);
    for (const { commit } of list) {
      const day = commit.author.date.slice(0, 10);
      days[day] = (days[day] ?? 0) + 1;
    }
    if (list.length < 100) return;
  }
}
const queue = repos.map((r) => r.name);
await Promise.all(Array.from({ length: 5 }, async () => {
  while (queue.length) await countCommits(queue.pop());
}));

const languages = {};
for (const { size, node } of repos.flatMap((r) => r.languages.edges)) {
  languages[node.name] = (languages[node.name] ?? 0) + size;
}

// Aggregates only: private repository names must not reach a public repo.
const out = {
  updated: new Date().toISOString().slice(0, 10),
  prs: viewer.pullRequests.totalCount,
  issues: viewer.issues.totalCount,
  stars: repos.reduce((n, r) => n + r.stargazerCount, 0),
  repos: repos.length,
  languages,
  days: Object.fromEntries(Object.entries(days).sort()),
};
await mkdir(new URL("data/", import.meta.url), { recursive: true });
await writeFile(new URL("data/github.json", import.meta.url), JSON.stringify(out, null, 1) + "\n");
console.log(`Saved ${Object.values(days).reduce((a, b) => a + b, 0)} commits from ${repos.length} repos.`);
