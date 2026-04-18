# PharmaCRM AI

Built for pharma field reps who visit doctors every day and need a faster way to log those visits. Instead of filling forms manually, they can just describe the meeting in plain English and the AI handles the rest.

This is a full-stack app with a React frontend, FastAPI backend, LangGraph agent, and Groq LLM — all working together so a rep can say _"Met Dr. Sharma today, discussed OncoBoost Phase III data, she was very receptive"_ and the system extracts, structures, and saves everything automatically.

---

## what it does

- **two ways to log** — fill the structured form manually, or just chat with the AI
- **langgraph agent** with 5 tools that handle everything from logging to editing to follow-up suggestions
- **groq LLM** (llama-3.3-70b-versatile) does the entity extraction and summarization
- **voice input** — click the mic, speak your notes, AI transcribes + logs
- **dashboard** — sentiment breakdown, top HCPs, weekly activity chart
- **auto follow-up suggestions** generated after every interaction

---

## tech stack

| layer | tech |
|---|---|
| frontend | React 18 + Vite + Redux Toolkit |
| backend | Python + FastAPI |
| AI agent | LangGraph |
| LLM | Groq API — llama-3.3-70b-versatile |
| database | PostgreSQL + SQLAlchemy |
| font | Google Inter |

---

## architecture

```
React + Redux
  ├── form  →  POST /interactions  →  PostgreSQL
  └── chat  →  POST /chat  →  LangGraph Agent  →  Groq LLM  →  PostgreSQL
```

---

## langgraph agent — the 5 tools

The agent sits between the chat input and the database. When a user sends a message, the LLM reads it and decides which tool to call. No hardcoded routing — the model figures it out.

### `log_interaction`
the main tool. user describes a meeting → LLM pulls out hcp name, interaction type, topics, sentiment, outcomes, follow-up actions → saves to db. also auto-generates AI follow-up suggestions before saving.

```
input:  "Met Dr. Patel today, discussed OncoBoost dosage, he was hesitant"
output: hcp_name=Patel, sentiment=negative, topics=OncoBoost dosage → saved to db
```

### `edit_interaction`
user gives an interaction ID and says what to change → validates the field → updates that one column in db. accepts interaction_id as string or int (LLMs sometimes pass strings).

```
input:  "Edit interaction 1, change sentiment to positive"
output: sentiment updated for row #1
```

### `get_hcp_history`
fetches last 5 interactions for a given doctor. useful before a visit — rep can ask "what did we discuss with Dr. Sharma last time?"

```
input:  "Get history for Dr. Sharma"
output: last 5 meetings with dates, types, topics, sentiment
```

### `suggest_followup`
takes the meeting context and asks the LLM for 3 specific next steps. not generic — it uses the actual topics and sentiment from the meeting.

```
input:  meeting context (hcp, topics, sentiment, outcomes)
output: 3 bullet point follow-up actions
```

### `analyze_sentiment`
detects positive / neutral / negative from raw meeting notes. uses keyword matching + LLM reasoning. returns the detected sentiment with explanation.

```
input:  "Dr. Mehta seemed hesitant and asked many questions about side effects"
output: NEGATIVE — hesitant language + side effect concerns
```

---

## project structure

```
hcp-crm/
├── backend/
│   ├── main.py          — FastAPI routes + tool result handling
│   ├── agent.py         — LangGraph graph + all 5 tools
│   ├── models.py        — SQLAlchemy table definitions
│   ├── database.py      — db connection + session
│   ├── schemas.py       — Pydantic request/response models
│   └── requirements.txt
├── frontend/
│   ├── index.html            — page title + meta tags
│   └── src/
│       ├── App.jsx               — layout + tab routing
│       ├── App.css               — all styles (Google Inter)
│       ├── main.jsx              — redux provider setup
│       ├── api/api.js            — axios base config
│       ├── store/
│       │   ├── store.js          — redux store
│       │   ├── interactionSlice.js
│       │   └── chatSlice.js
│       └── components/
│           ├── LogForm.jsx       — structured form
│           ├── ChatPanel.jsx     — AI chat + voice input
│           ├── InteractionList.jsx
│           └── Dashboard.jsx     — stats + charts
└── README.md
```

---

## API endpoints

| method | endpoint | what it does |
|--------|----------|--------------|
| GET | `/interactions` | list all interactions |
| POST | `/interactions` | create via form |
| PATCH | `/interactions/{id}` | update a field |
| DELETE | `/interactions/{id}` | delete one |
| POST | `/chat` | natural language → langgraph agent → db |
| GET | `/interactions/{id}/suggest-followup` | regenerate AI suggestions |
| GET | `/dashboard/stats` | numbers for the dashboard page |
| GET | `/hcps` | list doctors |
| POST | `/hcps` | add a doctor |

interactive docs at `http://localhost:8000/docs`

---

## running locally

**prerequisites**
- Python 3.10+
- Node.js 18+
- PostgreSQL
- Groq API key — free at console.groq.com

**backend**
```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```

create `.env` in the backend folder:
```
GROQ_API_KEY=your_key_here
DATABASE_URL=postgresql://your_username@localhost:5432/hcp_crm
# replace your_username with your Mac username (run: whoami)
```

create the database:
```bash
psql postgres
CREATE DATABASE hcp_crm;
\q
```

start the server:
```bash
uvicorn main:app --reload --port 8000
```

**frontend**
```bash
cd frontend
npm install
npm install axios react-redux @reduxjs/toolkit react-hot-toast lucide-react date-fns
npm run dev
```

open `http://localhost:5173`

---

## example flows

**logging via chat**
```
rep types:  "Met Dr. Sharma today, discussed OncoBoost Phase III efficacy,
             she was very receptive and requested more clinical studies"

agent:      calls log_interaction tool
LLM:        extracts → hcp=Sharma, sentiment=positive,
                        topics=OncoBoost Phase III efficacy,
                        outcomes=requested more clinical studies
saved:      interaction #3 created in db
response:   Interaction logged! + 3 AI follow-up suggestions
```

**editing via chat**
```
rep types:  "Edit interaction 3, change sentiment to neutral"
agent:      calls edit_interaction tool
db:         sentiment column updated for row #3
response:   Updated sentiment to 'neutral' for interaction #3
```

**checking history**
```
rep types:  "Get history for Dr. Sharma"
agent:      calls get_hcp_history tool
db:         fetches last 5 rows where hcp_name like '%Sharma%'
response:   Last 2 interactions with Sharma: ...
```

---

## notes

- model switched from `gemma2-9b-it` (decommissioned by Groq) to `llama-3.3-70b-versatile`
- voice input uses browser's Web Speech API — works best in Chrome
- DB tables are created automatically on first server startup
- recursion limit set to 10 on the langgraph agent to prevent infinite tool loops
