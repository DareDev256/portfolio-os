# Deploying jamesdare.com

The site is a Cloudflare Worker with static assets. A push to `main` deploys nothing.

```bash
DRY_RUN=1 bash tools/deploy-committed.sh   # build the committed HEAD and stop
bash tools/deploy-committed.sh             # build, deploy, and compare the live files with the commit
```

1. Commit and push to `main` first: the script builds the committed `HEAD` from a clean temporary worktree, so uncommitted work never goes live.
2. It refuses off `main` (`ALLOW_BRANCH=1` overrides) and while another deploy holds the lock.
3. `public/james-mock/` (private 3D models) must be in the main checkout. It is outside git on purpose, and the deploy refuses without it.
4. Exit codes: 0 the live files match the commit, 1 refused or failed, 3 deployed but the live site still differs.

## After a deploy

- Open the page that changed on the live site at 1440 px and on a phone, and look at it.
- `/book`: the day buttons load from `/api/slots`.
- `/monitor`: the figures show today's or yesterday's date.
