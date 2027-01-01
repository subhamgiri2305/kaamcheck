# PakkaList

Daily checklists that staff actually finish. The owner tells Claude how a job is done, Claude writes the checklist, and PakkaList runs it every day and shows what got missed.

**Live app:** https://subhamgiri2305.github.io/pakkalist/
**Demo café (sample data, no login):** https://subhamgiri2305.github.io/pakkalist/#/w/demo

## Connect it to Claude

1. In Claude, open **Settings → Connectors → Add custom connector**.
2. Name: `PakkaList`. Link: `https://ebtlkpawbtqqlcnsgjiq.supabase.co/functions/v1/api/mcp/demo`
3. Turn it on in a new chat and type:
   > Make a checklist for receiving vegetables from the supplier. Check the weight, throw out anything rotten, keep the bill, and put it in the fridge within 15 minutes. Due by 8 am.
4. Open the link Claude gives you, change a step, and press **Publish to staff**.

## Who does what

| Claude (the customer's own plan) | PakkaList |
|---|---|
| Turns notes, speech or a photo into clear steps | Saves drafts for the owner to edit and publish |
| Reads the real results and suggests better steps | Gives staff a phone link for every day and outlet |
| | Counts what is late, missed or reported as a problem |

There is no AI inside the app and no AI key. Results are plain counting.

## Claude's four actions

`create_checklist`, `list_checklists`, `suggest_changes`, `get_results`. Claude can only save drafts and suggestions. A person always publishes.

## How it is built

- `docs/`: the app, plain HTML, CSS and JavaScript, hosted on GitHub Pages
- `server/index.ts`: one Supabase Edge Function with the app's API and the MCP server
- `server/schema.sql`: the Postgres tables, closed to everyone except the server

## Known limits of this first version

- A business is opened with a private link instead of a login.
- Staff type their own name, so it is not proof of who did a step.
- Late checklists show in the app. WhatsApp alerts would come next.
