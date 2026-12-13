import { cronJobs } from "convex/server";

import { internal } from "./_generated/api";

const crons = cronJobs();

crons.interval("delete expired stories", { hours: 1 }, internal.stories.sweepExpired, {});

export default crons;
