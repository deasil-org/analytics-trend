---
description: How to connect an AI assistant to AnalyticsTrend through MCP, in one click for Grok Build (formerly Cursor) and VS Code, by signing in from Claude, ChatGPT or Gemini, or with a personal access token.
---

# Connect an AI assistant

AnalyticsTrend has an MCP server, so an AI assistant that speaks the Model Context Protocol
can read your reports and, if you let it, create projects and set up goals and funnels. Ask it "which sources
converted best last month?" and it reads the same numbers the dashboard shows.

It connects by **signing in**, in Claude, ChatGPT, Gemini, Grok Build (formerly Cursor), VS Code and other clients that
offer it, or with a **personal access token** in clients that read a config file. Either way it is
yours, in one account, and lasts 6 months at most.

## Before you start {#before-you-start}

**An Admin allows you.** On **Account → Members**, an Admin turns on access tokens for you.
Admins can always use them. A connection made by signing in counts as an access token, so the
same rule applies.

## Add it in one click {#one-click}

- [Add to Grok Build](cursor://anysphere.cursor-deeplink/mcp/install?name=analyticstrend&config=eyJ1cmwiOiJodHRwczovL2FuYWx5dGljc3RyZW5kLmNvbS9tY3AifQ%3D%3D) (formerly Cursor)
- [Add to VS Code](https://insiders.vscode.dev/redirect/mcp/install?name=analyticstrend&config=%7B%22type%22%3A%22http%22%2C%22url%22%3A%22https%3A%2F%2Fanalyticstrend.com%2Fmcp%22%7D)

The link opens the app, which shows the server it is about to add: `https://analyticstrend.com/mcp`,
and nothing else. Confirm, and the app sends you to AnalyticsTrend to sign in and choose the
account, access and duration, as [below](#sign-in). There is no token to copy.

## Sign in from Claude, ChatGPT or Gemini {#sign-in}

Add AnalyticsTrend as a custom connector with this address:

```text
https://analyticstrend.com/mcp
```

The assistant opens AnalyticsTrend in your browser. Sign in as usual, then choose:

- **The account** it may read, when you belong to more than one.
- **The access:** "Read reports", or, for Write and Admin members, "Read reports, create projects,
  and create and change goals and funnels".
- **How long it stays connected:** 1 week, 2 weeks, 1 month (chosen for you) or 6 months.

The page shows the app's name and the address it will send you back to. Check them before you
click **Allow**: an app running on your own computer can claim any name. After **Allow**, the
assistant is connected. No token to copy.

### Claude {#claude}

Checked against Claude's documentation on 9 December 2026. Every plan can add one, Free included
(one custom connector on Free).

1. Open **Customize → Connectors**.
2. Click **+ Add**, then **Add custom connector**.
3. Enter `https://analyticstrend.com/mcp` as the server URL and click **Continue**. Keep the
   sign-in Claude finds, OAuth.
4. Click **Connect**, sign in to AnalyticsTrend, choose the account, access and duration, and
   click **Allow**.

On a Team or Enterprise plan, an Owner first adds the connector under **Organization settings →
Connectors**, and each member then connects with their own sign-in. In a chat, the **+** button
and **Connectors** turn it on or off.

### ChatGPT {#chatgpt}

Checked against OpenAI's documentation on 9 December 2026. OpenAI offers custom MCP servers on
ChatGPT on the web, not in its mobile apps, and its help names Business, Enterprise and Edu
workspaces; in a Business workspace, only admins and owners can add one.

1. Open **Plugins** (chatgpt.com/plugins) and click the plus button.
2. Choose **Add custom MCP server**.
3. Give it a name, and enter `https://analyticstrend.com/mcp` as the **Server URL**.
4. Choose **OAuth** as the authentication and accept the warning with **I understand and want to
   continue**.
5. Select **Create as a plugin**, install it, and sign in to AnalyticsTrend when asked: choose the
   account, access and duration, and click **Allow**.

OpenAI's menus and the plans that offer custom servers change often. If a name here is not what
you see, look for the same step in its [guide to custom MCP servers](https://developers.openai.com/api/docs/guides/custom-mcp-server).

### Gemini {#gemini}

Checked against Google's help on 9 December 2026. Google lets you add a custom app in the Gemini
web app if you are 18 or over and in the US, signed in with a personal Google Account (not a work or
school one), with History on; it is offered in English only. Once added, it also works in the
Gemini mobile app.

1. On [gemini.google.com](https://gemini.google.com), open **Settings → Connected Apps** (or
   **Personal Intelligence → Connected Apps**).
2. Under **Custom apps**, click **Add a custom app**.
3. Enter `https://analyticstrend.com/mcp` and click **Next**.
4. Sign in to AnalyticsTrend, choose the account, access and duration, and click **Allow**.

Gemini asks you to confirm every action that writes, such as creating a goal.

### Your connection

It appears on **Account → Access tokens** as a **Connected app**, with the account's other
tokens, and counts toward the ten a person may have in an account. Connecting the same app to
the same account again replaces its earlier connection. Revoke it there at any time, or an Admin
can; it stops working at once.

## With a token, for other clients {#with-a-token}

A client that cannot sign in, or one you would rather give a key, can use a **personal access
token**.

1. **Make a token.** On **Account → Access tokens**, choose **New token**, give it a name, such as "Laptop", and
   choose:
   - **What it can do:** "Read reports", or, for Write and Admin members, "Read reports, create
     projects, and create and change goals and funnels".
   - **Expires after:** 1 week (chosen for you), 2 weeks, 1 month or 6 months.
2. **Copy it.** The token, starting `at_pat_`, is shown once. Paste it into your client now.

Every client needs the same three things:

| | |
| --- | --- |
| Address | `https://analyticstrend.com/mcp` |
| Transport | Streamable HTTP |
| Header | `Authorization: Bearer at_pat_…` |

## Steps for each client

### Claude Code

One command, then sign in: run `/mcp` in Claude Code, choose `analyticstrend` and
**Authenticate**.

```sh
claude mcp add --transport http analyticstrend https://analyticstrend.com/mcp
```

Or, with your token in place of `at_pat_…`:

```sh
claude mcp add --transport http analyticstrend https://analyticstrend.com/mcp --header "Authorization: Bearer at_pat_…"
```

Add `--scope user` to have it in every project rather than only the current one.

### Claude Desktop {#claude-desktop}

Use the connector steps under [Claude](#claude): Claude Desktop shares them with claude.ai, so
signing in is all it needs, and there is no token to paste.

### Grok Build (formerly Cursor) {#cursor}

Checked against Grok Build's documentation on 9 December 2026. Use
[Add to Grok Build](#one-click), or add it yourself in `.cursor/mcp.json` in your project, or
`~/.cursor/mcp.json` for every project (Grok Build kept Cursor's folder), and sign in when it asks:

```json
{
  "mcpServers": {
    "analyticstrend": {
      "url": "https://analyticstrend.com/mcp"
    }
  }
}
```

Or, with a token:

```json
{
  "mcpServers": {
    "analyticstrend": {
      "url": "https://analyticstrend.com/mcp",
      "headers": { "Authorization": "Bearer ${env:ANALYTICSTREND_TOKEN}" }
    }
  }
}
```

Set `ANALYTICSTREND_TOKEN` to your token in your environment, so it is never written into a file
you might commit.

### VS Code

Checked against VS Code's documentation on 9 December 2026. Use [Add to VS Code](#one-click), or
add it yourself in `.mcp.json` in your project, or `~/.copilot/mcp-config.json` for every project:

```json
{
  "mcpServers": {
    "analyticstrend": {
      "type": "http",
      "url": "https://analyticstrend.com/mcp"
    }
  }
}
```

The first time, choose **Authenticate** in the server's actions and sign in. VS Code is moving
away from `.vscode/mcp.json` and its `servers` format, which it plans to stop reading in February
2027, so use the files above for a new setup.

### GitHub Copilot {#copilot}

Checked against GitHub's documentation on 9 December 2026.

- **In VS Code,** Copilot uses the server added [above](#vs-code).
- **Copilot CLI** adds it in one command, with your token in place of `at_pat_…`:

  ```sh
  copilot mcp add --transport http --header "Authorization: Bearer at_pat_…" analyticstrend https://analyticstrend.com/mcp
  ```

- **Visual Studio, JetBrains IDEs, Xcode and Eclipse** take the address and header from
  [the table above](#with-a-token) in their own `mcp.json`. Visual Studio can sign in instead:
  leave the header out and click **Auth** above the server in the file.
- **Copilot Chat on github.com** offers only GitHub's own tools, so it cannot connect.

### Other clients

Any client that connects to a remote MCP server over Streamable HTTP and can send a header works
with the three values above.

### From an MCP directory {#mcp-directory}

AnalyticsTrend is listed in the [official MCP Registry](https://registry.modelcontextprotocol.io/v0/servers?search=com.analyticstrend) as
`com.analyticstrend/analytics-trend`. A client or directory that reads the registry can show it in
its list, so you can add it from there rather than typing the address. It is the same server, and
you connect by signing in or with a token, as above. A self-hosted copy is not listed: add it by
[its own address](#own-copy).

## What to ask

- "Which sources converted best on Newsletter signup last month?"
- "How many visitors came from Canada this week, by browser?"
- "Create a goal for /thank-you."
- "Build a funnel from Pricing viewed to Signup completed within a day."
- "Give me the link to the page with those numbers." Every answer carries a `link` to the
  dashboard page that shows the same numbers, so you can check them. A goal's link opens the
  Goals page, not one goal.
- "What events and properties does this project send?" `describe_project` answers with the event
  names, their property keys, the values at least 5 visitors sent, and the project's goals and
  funnels.
- "How do I install tracking in my framework?" `search_docs` finds the 5 best sections of these guides
  and the reference, in any of the five languages, each with a link.
- "Did my new tracking arrive?" `check_install` says whether events came in over the last few
  minutes (5 by default, 60 at most), with each event's name and count and nothing else.

The tools it uses, and what each answers, are in the [MCP tools](/reference/mcp-tools)
reference.

## What it can reach

- **Your reports,** for every project you see in the token's account: the totals the dashboard
  shows, for any range and filters. A Read or Write member's token reaches only the projects on
  their list.
- **Goals and funnels,** created and changed, with a token that may change them and while you
  are a Write or Admin member. Nothing is ever deleted through MCP.
- **New projects,** with the same token and role. The answer carries the new project’s write
  key, which is [public by design](/guide/projects#the-write-key), for its install.
- **Never:** raw events, visitor identifiers, exports, members, settings or the write keys of
  existing projects. A funnel
  step reached by fewer than 5 visitors stays withheld, as on the screen.

Your role is checked on every call: if an Admin makes you a Read member, your connection stops
changing goals at once.

**What a connection holds.** For an app you connected by signing in, AnalyticsTrend keeps the
app's name and the host it returns to, the hashes of its access and refresh tokens (never the
tokens), the access you chose, when it expires and when it was last used. It is kept until you or
an Admin revoke it, the same app connects again, access tokens are turned off for you, or you leave
the account; an expired connection stays listed as expired until it is removed.

**Where the answers go.** Whatever you ask your assistant, and what AnalyticsTrend answers, goes
to the AI provider behind it, under that provider's terms. That is your choice to make: the
answers are totals, never anything that identifies a visitor. Property values appear only when at
least 5 visitors sent them, and `check_install` answers with event names and counts alone.

## Expiry and revoking

A connection or token stops working on its expiry date, and **Account → Access tokens** marks it
expired until it is removed; a connected app is sent through **Allow** again. Revoke one there at any time; an Admin
can revoke anyone's. If an Admin turns access tokens off for you, or you leave the account, your
connections and tokens there are deleted.

Each connection or token can make 60 calls a minute. More than that is answered with a short wait.

## On your own copy {#own-copy}

A [self-hosted copy](/guide/self-hosting) has its own MCP server: use your copy's address
followed by `/mcp`, such as `https://analytics.example.org/mcp`, wherever this page says
`https://analyticstrend.com/mcp`. Everything else works the same.
