# Aftertone

![Aftertone’s relationship hotline featuring a red rotary telephone and the question “Are we really over?”](docs/preview.webp)

Aftertone reads the messages after a breakup and gives a direct **yes** or **no** on getting back together. The complete English report opens with a verdict and its deciding receipt. It then covers turning points, participation, the strongest opposing interpretation, what would change the call, a next move, and peer-reviewed research.

The [seven-step reference onboarding](https://www.whatbrandonthinks.com/faq) informed the setup. Relationship contexts, original artwork, and the report are designed for Aftertone. The [Claus project](https://github.com/julesrumeautennis-cmd/Claus) informed the separate reader and writer and the connection between each finding and its source.

## Run locally

Use Node.js 22.12 or newer.

```sh
npm ci
cp -n .env.example .env
npm run dev
```

Open [Aftertone](http://127.0.0.1:4826/) or go straight to the [complete fictional sample](http://127.0.0.1:4826/sample). Set `OPENROUTER_API_KEY` in the private `.env` file for live readings. The local server listens on loopback. If port 4826 is busy, use `npm run dev -- --port 4827`.

## Imports and onboarding

1. Choose a relationship context and the platform of the first export.
2. Load the export. Select a conversation when an account archive contains several. Add another platform to combine conversations.
3. Assign aliases to two people, exclude unrelated names, edit the two display names, and identify yourself.
4. Select US or UK English, verify the six-digit code, and confirm which text may be sent for analysis.

| Platform | Supported files | Coverage |
| --- | --- | --- |
| WhatsApp | Exported TXT or ZIP | Android and iOS headers, multiline messages, local date order. The date control resolves ambiguous dates. |
| Instagram | ZIP, message JSON pages, or Meta message HTML | Choose a thread before analysis. All selected pages for that thread are combined. |
| Snapchat | My Data ZIP, current or legacy chat history JSON, or an individual chat HTML page | Choose one peer. Snapchat can supply only the text still saved in its archive. |

Media-only records are skipped. Aftertone verifies both people have messages. The limit is 20,000 selected messages and about 3.85 MB of serialized input per report. The app requests a smaller export if it exceeds a limit.

Official export instructions are available from [WhatsApp](https://faq.whatsapp.com/1180414079177245/), [Instagram](https://help.instagram.com/181231772500920/), and [Snapchat](https://help.snapchat.com/hc/en-us/articles/7012305371156-How-do-I-download-my-data-from-Snapchat).

## Reading and writing

The default reader is the open-weight **Qwen4 35B-A3B** (`qwen/qwen4-35b-a3b`). It reads every accepted message in chronological batches, selecting original message IDs. **Claude Opus 5.5** (`anthropic/claude-opus-5.5`) writes the report from the verified evidence, statistics, and a fixed research bibliography. Both calls run on the server through OpenRouter. Configure `AFTERTONE_READER` and `AFTERTONE_WRITER` to select other available models. [Qwen model card](https://huggingface.co/Qwen/Qwen4-35B-A3B) · [Opus on OpenRouter](https://openrouter.ai/anthropic/claude-opus-5.5)

The writer receives a bounded selection of evidence across the whole period. Every displayed receipt resolves to an original message. Structured output, source IDs, cited text, and study references are validated before display. An invalid response is retried once before deterministic fallback. Case notes identify the actual reader, writer, and coverage. The example report is editorially written from a fictional transcript.

The verdict expresses an interpretation of the selected text. Research findings concern groups. The app does not convert them into an individual chance of reunion.

## Email and privacy

On loopback, the development server provides a clearly labeled **local preview inbox** if a mail provider is absent. A random six-digit code appears there, expires after ten minutes, and is single-use. This mode sends no email.

For email delivery, configure a [Stytch Consumer](https://stytch.com/docs/api-reference/consumer/api/otp/via-email/login-or-create-user) project with email OTP enabled and set `STYTCH_PROJECT_ID` and `STYTCH_SECRET`. Test-mode projects use Stytch's test endpoint. Hosted report requests require a valid Stytch session. The hosted API always disables the preview mailbox.

Files are opened in the browser. Only selected messages, roles, timestamps, and display names go to the server after confirmation. The email address is never sent to a model. Aftertone does not persist transcripts or reports on disk. Refreshing the tab discards the report. Use **Print report** to save a personal PDF with the evidence expanded. Stytch handles hosted identities and OpenRouter's providers process submitted texts under their own terms. [OpenRouter privacy](https://openrouter.ai/privacy)

## Verification

```sh
npm run lint && npm run typecheck && npm test && npm run build
```

With the dev server running, `npm run test:browser` checks all three imports, thread selection, alias merging, code entry, consent, report rendering, citations, and the mobile view. Set `EXPECT_LIVE=1` to require successful responses from both default models. The browser fixture uses invented messages. Set `CHROME_BIN` to a Chromium executable, or install the Playwright browser with `npx playwright-core install chromium`.

The project includes Vercel-compatible API routes and SPA rewrites. A hosted installation needs its own server environment for OpenRouter and Stytch. Local secrets, build output, and private conversations are excluded from the public source tree.
