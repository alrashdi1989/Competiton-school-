# مسابقة تحدي العقول — Competition School

A school-level maths competition for grade 4. Every school registers and answers from its own device;
the organizer follows the results live, qualifies the top 3 for level 2 and announces the winners.

| Part | Tech | Folder |
|---|---|---|
| Frontend | Angular 20 (standalone components, signals, Arabic RTL) | `web/` |
| Backend | ASP.NET Core 10 minimal API, EF Core + SQLite, SignalR | `api/` |
| Tests | xUnit integration tests over the HTTP API | `tests/` |

## How the competition runs

1. **Organizer** opens `/admin` and signs in with the organizer PIN, then shares the site link with the schools.
2. **Each school** opens the link on its own device, types its name once, and presses «ابدأ المستوى الأول».
   The device remembers the school, so a page reload resumes at the same question.
3. Results appear on the organizer panel as soon as each school finishes. Schools do not see other scores yet.
4. The organizer presses «تصحيح وفرز المدارس وإعلان المتأهلين»: the 3 schools with the most correct answers
   qualify (ties go to the faster school). Every device updates immediately.
5. The qualified schools play level 2 (5 questions); the organizer presses «إعلان الفائزين» and the podium
   appears on every device.
6. «بدء مسابقة جديدة» clears all schools and results.

### Fair play
- Questions are served one at a time and **the answer keys never leave the server**; answers are checked there.
- Time is measured on the server from the moment each question is served, so it cannot be edited in the browser.
- A school can play each level once; a double click or resend never counts an answer twice.

## Run it locally

Requirements: .NET 10 SDK, Node.js 20+.

```bash
# Backend — http://localhost:5080 (organizer PIN in Development: 1234)
cd api
dotnet run

# Frontend — http://localhost:4200 (proxies /api and /hubs to the backend)
cd web
npm install
npm start
```

Tests:

```bash
dotnet test
```

## Deploy

`npx ng build` in `web/` writes the app into `api/wwwroot`, and the API serves it, so one process hosts
everything. With Docker:

```bash
docker build -t tahadi .
docker run -p 8080:8080 -e Admin__Pin=CHOOSE-A-PIN -v tahadi-data:/data tahadi
```

### Configuration

| Key (environment variable) | Meaning |
|---|---|
| `Admin:Pin` (`Admin__Pin`) | **Required.** The organizer PIN. The app refuses to start without it. |
| `ConnectionStrings:Db` (`ConnectionStrings__Db`) | SQLite connection string. Default `Data Source=tahadi.db`. |
| `Cors:Origins` | Extra origins allowed to call the API (only needed if the frontend is hosted elsewhere). |

Questions and answer keys live in `api/Domain/QuestionBank.cs`.
