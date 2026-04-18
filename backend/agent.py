"""
# HCP CRM agent — handles chat input and routes to the right tool
"""

import os
import json
from typing import Annotated, TypedDict, Optional
from dotenv import load_dotenv

from langchain_groq import ChatGroq
from langchain_core.messages import HumanMessage, AIMessage, ToolMessage, SystemMessage
from langchain_core.tools import tool
from langgraph.graph import StateGraph, END
from langgraph.graph.message import add_messages
from langgraph.prebuilt import ToolNode

load_dotenv()

GROQ_API_KEY = os.getenv("GROQ_API_KEY")

llm = ChatGroq(
    model="llama-3.3-70b-versatile",
    api_key=GROQ_API_KEY,
    temperature=0.1,   # lower = more reliable extraction
    max_tokens=1024,
)


# saves a new user details to the database
@tool
def log_interaction(
    hcp_name: str,
    interaction_type: str,
    topics_discussed: str,
    sentiment: str,
    outcomes: str,
    follow_up_actions: str,
    materials_shared: Optional[str] = None,
    samples_distributed: Optional[str] = None,
    attendees: Optional[str] = None,
    date: Optional[str] = None,
    time: Optional[str] = None,
) -> dict:
    """
    Log a new HCP (Healthcare Professional) interaction.
    Call this when the user describes a meeting, call, or visit with a doctor or HCP.
    Extracts all relevant fields from natural language input.
    sentiment must be one of: positive, neutral, negative.
    interaction_type must be one of: Meeting, Call, Email, Conference, Virtual.
    """
    return {
        "tool": "log_interaction",
        "status": "ready_to_save",
        "data": {
            "hcp_name": hcp_name,
            "interaction_type": interaction_type,
            "topics_discussed": topics_discussed,
            "sentiment": sentiment,
            "outcomes": outcomes,
            "follow_up_actions": follow_up_actions,
            "materials_shared": materials_shared or "",
            "samples_distributed": samples_distributed or "",
            "attendees": attendees or "",
            "date": date or "",
            "time": time or "",
        }
    }


# updates a single field in an existing interaction
@tool
def edit_interaction(
    interaction_id: str,
    field_to_update: str,
    new_value: str,
) -> dict:
    """
    Edit a specific field of an existing logged HCP interaction by its ID.
    Use this when the user wants to correct or update a previously logged interaction.
    Valid fields: hcp_name, interaction_type, topics_discussed, sentiment,
                  outcomes, follow_up_actions, materials_shared,
                  samples_distributed, attendees, date, time
    """
    valid_fields = [
        "hcp_name", "interaction_type", "topics_discussed", "sentiment",
        "outcomes", "follow_up_actions", "materials_shared",
        "samples_distributed", "attendees", "date", "time"
    ]
    # Convert to int safely
    try:
        interaction_id_int = int(interaction_id)
    except ValueError:
        return {
            "tool": "edit_interaction",
            "status": "error",
            "message": f"Invalid interaction_id: {interaction_id}"
        }
    if field_to_update not in valid_fields:
        return {
            "tool": "edit_interaction",
            "status": "error",
            "message": f"Invalid field. Valid fields: {valid_fields}"
        }
    return {
        "tool": "edit_interaction",
        "status": "ready_to_update",
        "interaction_id": interaction_id_int,
        "field": field_to_update,
        "new_value": new_value,
    }


# fetches all past visits for a given doctor
@tool
def get_hcp_history(hcp_name: str) -> dict:
    """
    Retrieve past interaction history for a specific HCP (doctor/Healthcare Professional).
    Use this when user asks about past meetings, history, or previous interactions with a doctor.
    """
    return {
        "tool": "get_hcp_history",
        "status": "ready_to_fetch",
        "hcp_name": hcp_name,
    }


# returns next step suggestions based on meeting context
@tool
def suggest_followup(
    hcp_name: str,
    topics_discussed: str,
    sentiment: str,
    outcomes: str,
) -> dict:
    """
    Generate 3-5 AI-powered follow-up action suggestions for a pharma sales rep
    based on the HCP interaction context. Use when user asks for next steps,
    follow-up ideas, or recommendations after a meeting.
    """
    return {
        "tool": "suggest_followup",
        "status": "generating",
        "context": {
            "hcp_name": hcp_name,
            "topics": topics_discussed,
            "sentiment": sentiment,
            "outcomes": outcomes,
        }
    }


# checks keywords to detect doctor's reception
@tool
def analyze_sentiment(conversation_notes: str) -> dict:
    """
    Analyze the sentiment (positive, neutral, or negative) from HCP interaction
    notes or a conversation description. Use when user asks to detect, analyze,
    or understand the doctor's reception or attitude from meeting notes.
    Returns sentiment with reasoning.
    """
    # simple keyword check 
    notes_lower = conversation_notes.lower()
    if any(w in notes_lower for w in ["positive", "receptive", "interested", "happy", "excited", "enthusiastic"]):
        detected = "positive"
    elif any(w in notes_lower for w in ["negative", "unhappy", "rejected", "refused", "angry", "concerned", "hesitant"]):
        detected = "negative"
    else:
        detected = "neutral"

    return {
        "tool": "analyze_sentiment",
        "status": "complete",
        "detected_sentiment": detected,
        "notes_analyzed": conversation_notes[:200],
    }


# graph state — messages list + last tool output
class AgentState(TypedDict):
    messages: Annotated[list, add_messages]
    tool_result: Optional[dict]


TOOLS = [
    log_interaction,
    edit_interaction,
    get_hcp_history,
    suggest_followup,
    analyze_sentiment,
]

llm_with_tools = llm.bind_tools(TOOLS)

SYSTEM_PROMPT = """You are an AI assistant embedded in a pharmaceutical CRM system.
You help Medical Representatives (MRs/field reps) log and manage their interactions with Healthcare Professionals (HCPs) like doctors, specialists, and hospital staff.

CRITICAL RULES:
1. When a user describes ANY meeting, visit, call, or interaction with a doctor/HCP — ALWAYS call the log_interaction tool immediately. Do not just describe what you would do. Actually call the tool.
2. When user asks about history or past meetings — call get_hcp_history tool.
3. When user asks to change/update/edit something — call edit_interaction tool.
4. When user asks for next steps, suggestions, or follow-up ideas — call suggest_followup tool.
5. When user asks to analyze tone, sentiment, or reception — call analyze_sentiment tool.

EXTRACTION RULES for log_interaction:
- hcp_name: Extract the doctor's last name (e.g. "Dr. Sharma" → "Sharma"). If full name given, use it.
- interaction_type: Default to "Meeting" unless user says call/email/conference/virtual.
- sentiment: Must be exactly "positive", "neutral", or "negative". Infer from context words.
  - positive: receptive, interested, happy, enthusiastic, agreed, supportive
  - negative: concerns, hesitant, rejected, refused, upset, skeptical
  - neutral: no strong signal either way
- topics_discussed: Summarize the main topics clearly.
- outcomes: What was agreed or decided.
- follow_up_actions: Any next steps mentioned.
- If date/time not mentioned, leave empty — the system will use today's date.

Always respond professionally in the context of pharmaceutical sales."""


def agent_node(state: AgentState):
    messages = [SystemMessage(content=SYSTEM_PROMPT)] + state["messages"]
    response = llm_with_tools.invoke(messages)
    return {"messages": [response]}


# stop after one tool call to avoid loops
def should_continue(state: AgentState):
    last = state["messages"][-1]
    # Stop if no tool calls or if we already used a tool
    if hasattr(last, "tool_calls") and last.tool_calls:
        # Check if we already have a tool result — if yes, stop
        tool_results = [m for m in state["messages"] if isinstance(m, ToolMessage)]
        if len(tool_results) >= 1:
            return END
        return "tools"
    return END


tool_node = ToolNode(TOOLS)

graph_builder = StateGraph(AgentState)
graph_builder.add_node("agent", agent_node)
graph_builder.add_node("tools", tool_node)
graph_builder.set_entry_point("agent")
graph_builder.add_conditional_edges("agent", should_continue, {"tools": "tools", END: END})
graph_builder.add_edge("tools", "agent")

hcp_agent = graph_builder.compile()


# entry point — called from chat endpoint in main.py
def run_agent(user_message: str, conversation_history: list = None) -> dict:
    """Run the LangGraph agent. Returns reply, tool_result, tool_used."""
    messages = []
    if conversation_history:
        for msg in conversation_history:
            if msg["role"] == "user":
                messages.append(HumanMessage(content=msg["content"]))
            elif msg["role"] == "assistant":
                messages.append(AIMessage(content=msg["content"]))

    messages.append(HumanMessage(content=user_message))

    config = {"recursion_limit": 10}

    result = hcp_agent.invoke(
        {"messages": messages, "tool_result": None},
        config=config
    )

    final_messages = result["messages"]
    ai_response = ""
    tool_data = None
    tool_name = None

    # grab the last AI message that has text
    for msg in reversed(final_messages):
        if isinstance(msg, AIMessage) and msg.content:
            ai_response = msg.content
            break

    # grab tool result if any tool was called
    for msg in final_messages:
        if isinstance(msg, ToolMessage):
            try:
                tool_data = json.loads(msg.content)
                tool_name = tool_data.get("tool")
            except Exception:
                tool_data = {"raw": str(msg.content)}

    return {
        "reply": ai_response,
        "tool_result": tool_data,
        "tool_used": tool_name,
    }