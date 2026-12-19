// A production build in its own folder, so it can run beside "npm run dev".
import { spawnSync } from "node:child_process";
const r = spawnSync(process.execPath, ["node_modules/next/dist/bin/next", "build"], { stdio: "inherit", env: { ...process.env, NEXT_DIST: ".next-build" } });
process.exit(r.status ?? 1);
