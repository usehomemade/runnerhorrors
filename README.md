# [Runner Horrors](https://runnerhorrors.com)

A collection of CI runner bills that caught developers by surprise. Made by [Tunç](https://x.com/tunctn_).

## Submit your horror story

[Send Tunç a link on X](https://x.com/tunctn_) or [add a story on GitHub](https://github.com/usehomemade/runnerhorrors/new/main/stories).

1. Copy the format of [an existing story](stories/pydantic.json). Name your file `stories/short-descriptive-name.json`. Its filename becomes the public URL.
2. Tell us what triggered the builds, how much the runners cost, the billing period, and what happened next. Write a short summary in your own words. Link a public firsthand account and redact private information.
3. Use a single reported USD amount for `amount`, like `$1,200` or `$1,200+`. Explain estimates, discounts and refunds separately in the text. Set `date` to the source publication date in YYYY-MM-DD or YYYY-MM format.
4. Open a pull request against `main`. GitHub can create a fork for you. No local setup is required for a story.

We cover CI build and test runners. General cloud bills, hypothetical invoices, and runner sales pitches are out of scope. A migration to another provider is fine. For corrections, link the original story and the updated evidence.

## Local development

Use Node.js 24 and npm.

```sh
npm ci
npm test
npm run build
python3 -m http.server 4173 --directory dist
```

Open [localhost:4173](http://localhost:4173). The static build includes one page and one 1200 × 630 social image per story, plus the index, RSS feed, sitemap and robots file.

## Publishing

The site uses Cloudflare Pages direct upload. After reviewing and merging changes on main, a maintainer builds and tests locally, then runs the following from the repository with Wrangler authenticated.

```sh
npx wrangler pages deploy dist --project-name runnerhorrors --branch main
```

## Preview

[Mobile home](.github/previews/mobile.png) · [Story page](.github/previews/story.png) · [Example social card](https://runnerhorrors.com/og/hobby-projects.png)

![Desktop homepage](.github/previews/desktop.png)

## Photo credit

[Cat keyboard](https://www.flickr.com/photos/slava/496607907/) by slava, via [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Cat_keyboard.jpg), [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/). The homepage overlays an original caption. Social previews resize the photograph alongside the story title.
