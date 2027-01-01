import { applicationApi } from "@chalmers-choir/api";

import { websiteRuntime } from "../src/lib/runtime";

// Next's instrumentation runs during preparation, but its HTTP port can be open
// already. Validate before launching a deployed server as well.
applicationApi(websiteRuntime());
