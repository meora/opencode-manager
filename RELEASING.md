# Releasing

Releases are published to npm as `opencode-manager-gui` and tagged on GitHub. The plugin id stays `opencode-manager`, because it comes from the server half in `src/index.ts`.

## Checklist

1. Make sure the working tree is clean and CI is green.
2. Run the full check locally:

   ```sh
   npm ci
   npm run check
   ```

3. Update `CHANGELOG.md` and move the relevant entries out of `Unreleased`.
4. Bump the version and create a tag:

   ```sh
   npm version patch   # or minor / major
   ```

5. Inspect the package contents:

   ```sh
   npm pack --dry-run
   ```

   The tarball must contain `package.json`, `README.md`, `LICENSE`, `docs/banner.svg`, `src/`, and `dist/gui-experimental.cjs`.

6. Publish:

   ```sh
   npm publish
   ```

   `prepare` builds the GUI bundle. `prepublishOnly` runs the typecheck. The `files` field limits the package to `src` and `dist`.

7. Push the commit and tag, then create a GitHub release from the tag:

   ```sh
   git push --follow-tags
   ```

8. Verify the installed package in a clean OpenCode profile:

   ```sh
   opencode plugin add opencode-manager-gui@latest
   ```

   Open a session, toggle the panel, and check that the version reported by `opencode plugin list` matches the release.

## Versioning

The plugin follows semantic versioning. While the desktop GUI API is experimental, minor releases may include host-compatibility changes that require a newer OpenCode Desktop. Mention the tested OpenCode version in the release notes.
