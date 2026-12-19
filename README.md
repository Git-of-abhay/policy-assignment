# Policy desk

Abhay Sharma · Foresight Engineering take-home

Find out which policies an employee qualifies for on a date, inspect competing rules, and preview how a transfer would affect their assignments. The demo uses fictional employees and resets on restart.

## Run locally

With Bun installed, run this from the repository root.

```sh
bun install && bun run start
```

Open [the admin UI](http://localhost:3000). If the port is busy, run `PORT=3001 bun run start` and visit port 3001. The server binds to loopback. No database, API keys or frontend build are required.

```sh
bun test
bun run check
```

## Walkthrough

1. Select Asha Rao. Compare 2025-06-30 with 2025-07-01. New York becomes California. Basic equipment becomes Premium equipment. California meal break training appears alongside Security essentials.
2. Expand Biweekly pay to see why Monthly pay lost. On 2025-08-01 a temporary manual decision wins. On 2025-09-01 it expires.
3. Return to 2025-07-15. Select department and Marketing. Enter a reason and preview. Premium equipment and Engineering stipend disappear from the proposed set. Apply the change, open History, then check July 14 to verify the past is intact.
4. Check Onboarding for suggested tasks. Switch to Priya Jain to see how missing employment data prevents accidental benefits. Restart the server to reset all edits.

## Batch example

```sh
curl -s http://localhost:3000/api/resolve -H 'Content-Type: application/json' -d '{"employeeIds":["e1","e2","e3"],"asOf":"2025-07-15"}'
```

[Design, schema and API](docs/DESIGN.md) · [Contributor guide](AGENTS.md)

## Development record

I built and tested the employee history and rule matcher with AI assistance. AI also generated the resolver, HTTP layer, admin interface, additional tests and documentation. The prototype computes on read. It includes an in-memory change log, a view-only rule catalog and sample overrides. Durable storage, rule editing, access control, notifications and task tracking are production design items.

- learning time was about 8 hours; recording for that part was done but obs glicthed and i dont have a proper recording of it now; i tried to summarise all in a close to 1hr recording below; a lot of works has been done using ai assistance.
- Demo video — https://drive.google.com/file/d/1Ovk0zMDvT3I1kB-m3w3okOi0t5mx4UD6/view?usp=sharing
- Development recording —https://drive.google.com/file/d/14m1lK9D2bzuy8kp5KTM7iL8ZfmEPblRI/view?usp=sharing
