# Contributing

## Local checks

Use Node.js 26.4 or newer and npm:

```sh
npm ci
npm run typecheck
npm pack --dry-run
```

Husky runs the typecheck before commits. Keep pull requests focused and describe user-visible changes.

## Releases

Update `package.json` version and `CHANGELOG.md`, push the matching `vX.Y.Z` tag, and publish a GitHub Release for that tag. The publish workflow verifies the package and publishes it to npm. Do not reuse a version that already exists on npm.
