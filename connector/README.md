# The app inside Claude

A small server that lets Claude read and change the app: to-dos, projects, ideas, Google Calendar and gym. It is added to
Claude once as a custom connector, and then works in every chat, on the phone too. The computer can be off.
It runs on Cloudflare's free plan and uses the Claude plan you already have, with no API key.

## Setting it up
1. Press the button and make a free Cloudflare account. Fill in `OWNER_EMAIL` (your Google address), `GOOGLE_CLIENT_ID` and
   `GOOGLE_CLIENT_SECRET` (the same two the app uses, in [Google Cloud > Clients](https://console.cloud.google.com/auth/clients)).

   [![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/YamKabakov/dashboard/tree/main/connector)
2. Cloudflare shows the address, like `https://life-connector.NAME.workers.dev`. In Google Cloud, open that same client and add the address
   with `/callback` at the end under Authorized redirect URIs.
3. In Claude in a browser: [Customize > Connectors](https://claude.ai/customize/connectors) > Add custom connector, with the address and `/mcp` at the end. Connect, and sign in with Google.

## How it works
- `src/index.js`: the door. Claude signs in here, and here you sign in at Google. Only `OWNER_EMAIL` gets through, and access is only ever sent to claude.ai.
- `src/life.js`: reads and writes, one request at a time. It acts like one more device: it reads every device's file in Drive's hidden folder and
  writes only its own, `data-claude-Claude.json`, with just the things it changed. The newer `updatedAt` wins, as everywhere. Events go straight to Google Calendar.
- `src/data.js`: the app's rules without any network. Keep it in step with `app.js` when a field or list changes there.

What stays at Cloudflare: the sign-in, encrypted so that only Claude's own key opens it, and the way back for the last ten changes, for a day.
What Claude reads goes to Anthropic, like everything in a chat.

Tools: `read_app`, `read_calendar`, `read_workouts`, `search_app`, `add`, `change`, `delete`, `plan_gym_week`, `undo`. Claude asks before it uses one, until you
choose Always allow for that tool. Leave `delete` on asking.

Can't do: the app's look and settings (they are kept on each device), listening to voice ideas, and a workout that is still going.

## Tests
`npm install`, then `npm test`: the real connector in Cloudflare's own runtime, with a made-up Google and the official MCP client.

## Links from the phone's Share button
A Shortcut on the owner's phone sends a link to `POST /save` with a key made in the app (Settings, Share button). That key can add a link and nothing else.
The app fetches the links from `/box` with a reading key of its own and removes them there once they are saved. Setting the keys takes the owner's Google sign-in.
Only the fingerprints of both keys are kept, and at most 300 links wait at once.

## Keeping the app signed in
Google's sign-in in a browser lasts an hour, and only a server with the client secret can renew it. The app sends the code from Google's
window, and later its own long sign-in, to `POST /google`, which adds the secret and passes Google's answer back. Nothing is kept here.
Only `OWNER_EMAIL` can start one, and only pages at the app's address can read the answer.

## Numbers of posted videos
The app fills in the numbers of its videos through here: `POST /instagram` with a token from the person's own Meta app, `POST /buffer` with a Buffer key
(only `accountRead`, `postsRead` and `insightsRead` ticked). The questions are fixed and only read, and neither the key nor the answer is kept.
`/instagram` can also renew its token, which Instagram ends after 60 days. YouTube is asked by the app itself; only its sign-in passes `/google`, with `youtube: true`.

`/privacy` and `/terms` are the pages Google asks for before it publishes an app (Branding, then Audience > Publish app).
