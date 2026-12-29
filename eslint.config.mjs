import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Unmodified Space donor copies; live screens live in portal-shell, seeker-home and seeker-chat.
    "components/shadcn-space/**",
    "components/space/sidebar-04/**",
    "components/space/sidebar-05/**",
    "components/space/badge-16/**",
    "components/space/popover-03/**",
    "components/space/accordion-10/**",
    "components/space/chat-application-01/**",
    "components/space/kanban-application-03/**",
    "components/space/careers-01/**",
    "components/space/dropdown-menu-09/**",
    "components/space/badge-07/**",
    "components/space/empty-state-05/**",
    "components/space/empty-state-07/**",
    "components/space/file-upload-09/**",
    "components/space/progress-05/**",
  ]),
]);

export default eslintConfig;
