# Julie Toussaint – Public Workspace

This is Julie Toussaint's public workspace, showcasing a selection of API projects built and tested with Postman.

## Collections

**ApplyTrack API**
A job-application tracking API. Covers the full CRUD lifecycle for applications (create, read, update, delete), workspace management, stats, and a structured test suite with setup, happy-path, negative-case, and teardown folders. Use it with the **applytrack** environment.
App: https://applytrack.julietous.workers.dev

**Presence audit API**
Walks through the Presence audit flow: find candidates for a name, follow the picked profile, then build the hiring-visibility report. Requests are chained with collection variables, with negative cases for invalid names and a report without a confirmed profile. Use it with the **presence-audit-live** environment. Every call makes real outbound requests, so audit your own name only.
App: https://presence-audit.julietous.workers.dev

**Going Rate API**
The API behind Going Rate, a Flemish property map and browser extension. 31 requests in 7 folders: listings and their filters, municipalities, scoring one listing or a batch of search results, the live INE (Spain) and ISTAT (Italy) price trends, and every error case (400, 404, 405). Each response is checked for status, JSON schema, the business rules (every result respects its filter, the score and cost formulas add up) and response time; requests are chained through collection variables. Listings change every morning, so the tests check rules, never fixed counts. Use it with the **Going Rate live** environment.
App: https://goingrate.julietous.workers.dev

**Webcave (WebSocket)**
A WebSocket collection for the Webcave project, containing a raw WebSocket request (WSS Webcave).

## Key themes

- API testing: structured test suites with setup, CRUD, negative cases, and teardown
- Chained requests: ids and tokens passed between requests through collection variables
- Contract testing on live data: JSON schemas and business rules instead of fixed values
- WebSocket support: real-time communication alongside standard HTTP requests
