import { withModes } from "../../modes/wrap.ts"
import { noFixedSleep } from "./rules/no-fixed-sleep.ts"
import { noFlakeMasking, reviewTimeout } from "./rules/no-flake-masking.ts"
import { noUnsignaledPoll } from "./rules/no-unsignaled-poll.ts"

export default withModes({
  meta: { name: "landmines" },
  rules: {
    "review-timeout": reviewTimeout,
    "no-fixed-sleep": noFixedSleep,
    "no-flake-masking": noFlakeMasking,
    "no-unsignaled-poll": noUnsignaledPoll
  }
})
