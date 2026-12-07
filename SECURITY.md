# Security

## Supported versions

Security fixes are applied to the latest release line. At the moment that is `0.1.x`.

## Reporting a vulnerability

Please use GitHub's private vulnerability reporting:

**https://github.com/meora/opencode-manager/security/advisories/new**

Do not open a public issue for a security problem. Include:

- the affected version;
- a description of the issue and its impact;
- reproduction steps or a proof of concept;
- any suggested mitigation.

You can expect an initial response within a few days. Please give the project time to release a fix before disclosing the issue publicly.

## Scope

OpenCode Manager is a GUI plugin for OpenCode Desktop. It:

- reads projects, sessions, permissions, and forms through the local OpenCode client;
- can answer permission requests and submit forms on behalf of the user;
- stores tasks, favorites, and settings in OpenCode's local `Store.global`;
- does not make external network requests or collect telemetry.

The most important security property is trust in the plugin code itself: once installed, the plugin can act on the same local server as the desktop app. Only install plugins from sources you trust, and review changes before updating.

## Sensitive data

Task titles, descriptions, comments, and session references are local data, but they can still be sensitive. Avoid sharing screenshots that contain private project names, session titles, prompts, paths, or costs. When reporting a UI bug, crop the image or blur private content first.
