# Code0 Usage Log

> **Fill this in yourself while you really use Code0.** Frigga Cloud made Code0 a required tool, and they give 15% of the marks for it. They will also ask you about it. Write only what really happened: the prompt you gave, what Code0 answered, what was wrong or right, and how you checked it. Add a screenshot of each Code0 chat to `docs/screenshots/code0-*.png` if you can.

Install: VS Code → Extensions → search **Code0** (publisher: frigga) → Install.
Marketplace link: https://marketplace.visualstudio.com/items?itemName=frigga.code0

## Ideas for real tasks you can do with Code0 on this project

Pick 3–5. Do them for real and record the result.

1. **Understand the code** – Open `server/src/utils/incidentRules.js` and `incident.controller.js`. Ask Code0 to explain the status flow and what happens to `resolvedAt` when an incident is reopened. Check its answer against the code and the tests.
2. **Build a small new feature** – Ask Code0 to add a `GET /api/incidents/export` endpoint that returns the filtered list as CSV, or a "Mine" quick filter button on the list page. Review the code, run the tests, add one test.
3. **Write a test** – Ask Code0 to write an integration test for "an engineer cannot assign an incident to a user id that does not exist when editing". Run it. Did it pass first time? Did it test the right thing?
4. **Debug** – Break something on purpose (e.g. remove `delete changes.assignee` in `updateIncident`) and ask Code0 to find why the "assign" test fails. Record if it found the real cause.
5. **Refactor / review** – Ask Code0 to review `client/src/pages/IncidentsPage.jsx` for bugs or improvements. Decide which suggestions you accept and why.

## Log

### Task 1: _title_
- **Goal:**
- **What I asked Code0:**
- **What Code0 gave me:**
- **What I checked myself (tests run, docs read, manual test):**
- **Changes I made to its output / where it was wrong:**
- **Outcome:**

### Task 2: _title_
- **Goal:**
- **What I asked Code0:**
- **What Code0 gave me:**
- **What I checked myself:**
- **Changes I made / where it was wrong:**
- **Outcome:**

### Task 3: _title_
- **Goal:**
- **What I asked Code0:**
- **What Code0 gave me:**
- **What I checked myself:**
- **Changes I made / where it was wrong:**
- **Outcome:**
