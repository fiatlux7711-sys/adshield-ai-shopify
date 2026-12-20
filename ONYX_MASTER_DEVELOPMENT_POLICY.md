# Owner-approved development and integration policy

Effective 2026-12-20. Applies to Onyx Metrics, OmniFabric, Operation Heat Seek, Mission Control, AdShield AI, Dimension Program and Blender Algorithm.

Original repositories remain authoritative for independent development. Onyx Metrics Master is the central integration and release repository, not a replacement development origin. This supersedes prior instructions to develop exclusively in Master.

1. Develop and test in each original repository; preserve its build plan and release gates.
2. Record source repository, exact commit, test evidence, licenses and omissions. Import reviewed actual source and documentation into an isolated Master integration branch; never copy secrets, customer data or database dumps.
3. Verify copied files, run independent and integration checks, and use feature flags and rollback paths. Merge through a reviewed PR only when required checks pass. Partial imports remain staging material, not accepted releases.
4. Keep Onyx first and independent of unfinished modules. Preserve separate credentials, data, billing, hosting and deployment settings. No production cutover merely because files are imported.
5. Maintain one shared build tracker and coordinate development through one recurring loop when configured; avoid duplicate work and unnecessary costs. Record blockers and next actions after each session.
6. Preserve original repositories and history. Never delete or overwrite originals as part of consolidation.
