import type { Config } from "@react-router/dev/config";

export default {
  // The existing Node server remains responsible for the API, cache, and static output.
  // React Router owns the client-side route and builds a deployable SPA bundle.
  ssr: false,
} satisfies Config;
