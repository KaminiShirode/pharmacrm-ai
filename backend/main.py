from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from sqlalchemy.orm import Session
from typing import List, Optional
import json
from datetime import datetime, timedelta
from collections import defaultdict

import models
import schemas
from database import get_db, init_db
from agent import run_agent


# create db tables on server startup
@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        init_db()
        print("✅ Database tables created/verified.")
    except Exception as e:
        print(f"⚠️  DB init warning: {e}")
    yield


app = FastAPI(
    title="HCP CRM API",
    description="AI-first CRM for Healthcare Professional interaction logging",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def root():
    return {"status": "HCP CRM API is running", "version": "1.0.0"}


# hcp routes
@app.get("/hcps", response_model=List[schemas.HCPResponse])
def list_hcps(db: Session = Depends(get_db)):
    return db.query(models.HCP).all()

@app.post("/hcps", response_model=schemas.HCPResponse)
def create_hcp(hcp: schemas.HCPCreate, db: Session = Depends(get_db)):
    db_hcp = models.HCP(**hcp.model_dump())
    db.add(db_hcp)
    db.commit()
    db.refresh(db_hcp)
    return db_hcp

@app.get("/hcps/search")
def search_hcps(q: str, db: Session = Depends(get_db)):
    hcps = db.query(models.HCP).filter(
        models.HCP.name.ilike(f"%{q}%")
    ).limit(10).all()
    return [{"id": h.id, "name": h.name, "specialty": h.specialty} for h in hcps]


# interaction routes
@app.get("/interactions", response_model=List[schemas.InteractionResponse])
def list_interactions(db: Session = Depends(get_db)):
    return db.query(models.Interaction).order_by(
        models.Interaction.created_at.desc()
    ).all()

@app.get("/interactions/{interaction_id}", response_model=schemas.InteractionResponse)
def get_interaction(interaction_id: int, db: Session = Depends(get_db)):
    interaction = db.query(models.Interaction).filter(
        models.Interaction.id == interaction_id
    ).first()
    if not interaction:
        raise HTTPException(status_code=404, detail="Interaction not found")
    return interaction

@app.post("/interactions", response_model=schemas.InteractionResponse)
def create_interaction(interaction: schemas.InteractionCreate, db: Session = Depends(get_db)):
    db_interaction = models.Interaction(**interaction.model_dump())
    db.add(db_interaction)
    db.commit()
    db.refresh(db_interaction)
    return db_interaction

@app.patch("/interactions/{interaction_id}", response_model=schemas.InteractionResponse)
def update_interaction(interaction_id: int, update: schemas.InteractionUpdate, db: Session = Depends(get_db)):
    interaction = db.query(models.Interaction).filter(models.Interaction.id == interaction_id).first()
    if not interaction:
        raise HTTPException(status_code=404, detail="Interaction not found")
    for field, value in update.model_dump(exclude_unset=True).items():
        setattr(interaction, field, value)
    db.commit()
    db.refresh(interaction)
    return interaction

@app.delete("/interactions/{interaction_id}")
def delete_interaction(interaction_id: int, db: Session = Depends(get_db)):
    interaction = db.query(models.Interaction).filter(models.Interaction.id == interaction_id).first()
    if not interaction:
        raise HTTPException(status_code=404, detail="Interaction not found")
    db.delete(interaction)
    db.commit()
    return {"message": "Interaction deleted"}

@app.get("/interactions/hcp/{hcp_name}")
def get_interactions_by_hcp(hcp_name: str, db: Session = Depends(get_db)):
    return db.query(models.Interaction).filter(
        models.Interaction.hcp_name.ilike(f"%{hcp_name}%")
    ).order_by(models.Interaction.created_at.desc()).all()


# dashboard numbers for the stats page
@app.get("/dashboard/stats")
def get_dashboard_stats(db: Session = Depends(get_db)):
    all_interactions = db.query(models.Interaction).all()
    total = len(all_interactions)

    sentiment_counts = defaultdict(int)   # count per sentiment type
    type_counts = defaultdict(int)
    hcp_counts = defaultdict(int)

    for i in all_interactions:
        sentiment_counts[i.sentiment or "neutral"] += 1
        type_counts[i.interaction_type or "Meeting"] += 1
        if i.hcp_name:
            hcp_counts[i.hcp_name] += 1

    top_hcps = sorted(hcp_counts.items(), key=lambda x: x[1], reverse=True)[:5]

    week_ago = datetime.now() - timedelta(days=7)  # only last 7 days
    this_week = [i for i in all_interactions if i.created_at and i.created_at.replace(tzinfo=None) > week_ago]

    daily_counts = defaultdict(int)
    for i in this_week:
        day = i.created_at.strftime("%a") if i.created_at else "N/A"
        daily_counts[day] += 1

    return {
        "total_interactions": total,
        "this_week": len(this_week),
        "sentiment_breakdown": dict(sentiment_counts),
        "type_breakdown": dict(type_counts),
        "top_hcps": [{"name": k, "count": v} for k, v in top_hcps],
        "daily_counts": dict(daily_counts),
        "positive_rate": round((sentiment_counts.get("positive", 0) / total * 100) if total > 0 else 0, 1),
    }


# main chat endpoint — triggers langgraph agent
@app.post("/chat", response_model=schemas.ChatResponse)
async def chat_with_agent(request: schemas.ChatRequest, db: Session = Depends(get_db)):
    try:
        agent_result = run_agent(request.message)
    except Exception as e:
        return schemas.ChatResponse(
            reply=f"⚠️ AI agent error: {str(e)}. Please check your GROQ_API_KEY in the .env file.",
            extracted_data=None, interaction_id=None, tool_used=None,
        )

    reply = agent_result.get("reply", "")
    tool_result = agent_result.get("tool_result")
    tool_used = agent_result.get("tool_used")
    saved_interaction_id = None

    # log_interaction fired — save to db
    if tool_result and tool_result.get("status") == "ready_to_save":
        data = tool_result.get("data", {})
        try:
            followup_result = run_agent(       # get ai suggestions before saving
                f"Suggest 3 specific follow-up actions for this pharma sales interaction. "
                f"HCP: {data.get('hcp_name')}, Topics: {data.get('topics_discussed')}, "
                f"Sentiment: {data.get('sentiment')}, Outcomes: {data.get('outcomes')}. "
                f"Give bullet points only, no intro text."
            )
            ai_suggestions = followup_result.get("reply", "")
        except Exception:
            ai_suggestions = ""

        db_interaction = models.Interaction(
            hcp_name=data.get("hcp_name", "Unknown"),
            interaction_type=data.get("interaction_type", "Meeting"),
            date=data.get("date", datetime.now().strftime("%Y-%m-%d")),
            time=data.get("time", datetime.now().strftime("%H:%M")),
            attendees=data.get("attendees", ""),
            topics_discussed=data.get("topics_discussed", ""),
            materials_shared=data.get("materials_shared", ""),
            samples_distributed=data.get("samples_distributed", ""),
            sentiment=data.get("sentiment", "neutral"),
            outcomes=data.get("outcomes", ""),
            follow_up_actions=data.get("follow_up_actions", ""),
            ai_suggested_followups=ai_suggestions,
            raw_chat_input=request.message,
        )
        db.add(db_interaction)
        db.commit()
        db.refresh(db_interaction)
        saved_interaction_id = db_interaction.id
        reply = (
            f"✅ Interaction logged! (ID: #{saved_interaction_id})\n\n"
            f"• HCP: {data.get('hcp_name')}\n"
            f"• Type: {data.get('interaction_type')}\n"
            f"• Topics: {data.get('topics_discussed')}\n"
            f"• Sentiment: {data.get('sentiment')}\n"
        )
        if ai_suggestions:
            reply += f"\n💡 AI Follow-up Suggestions:\n{ai_suggestions}"

    # edit_interaction fired — update one field
    elif tool_result and tool_result.get("status") == "ready_to_update":
        interaction_id = tool_result.get("interaction_id")
        field = tool_result.get("field")
        new_value = tool_result.get("new_value")
        interaction = db.query(models.Interaction).filter(
            models.Interaction.id == interaction_id
        ).first()
        if interaction:
            setattr(interaction, field, new_value)
            db.commit()
            reply = f"✅ Updated {field} to '{new_value}' for interaction #{interaction_id}"
        else:
            reply = f"❌ Interaction #{interaction_id} not found."

    # get_hcp_history fired — fetch from db
    elif tool_result and tool_result.get("status") == "ready_to_fetch":
        hcp_name = tool_result.get("hcp_name", "")
        interactions = db.query(models.Interaction).filter(
            models.Interaction.hcp_name.ilike(f"%{hcp_name}%")
        ).order_by(models.Interaction.created_at.desc()).limit(5).all()
        if interactions:
            history_text = f"📋 Last {len(interactions)} interactions with {hcp_name}:\n\n"
            for i in interactions:
                history_text += (
                    f"• {i.date or 'N/A'} — {i.interaction_type} | "
                    f"Sentiment: {i.sentiment} | "
                    f"{(i.topics_discussed or '')[:60]}...\n"
                )
            reply = history_text
        else:
            reply = f"No past interactions found for {hcp_name}."

    # suggest_followup fired — call llm for suggestions
    elif tool_result and tool_result.get("status") == "generating":
        context = tool_result.get("context", {})
        prompt = (
            f"You are a pharma sales coach. Suggest exactly 3 specific follow-up actions "
            f"for a medical representative after this HCP interaction:\n"
            f"HCP: {context.get('hcp_name')}\n"
            f"Topics discussed: {context.get('topics')}\n"
            f"HCP Sentiment: {context.get('sentiment')}\n"
            f"Outcomes: {context.get('outcomes')}\n"
            f"Give exactly 3 bullet points starting with •. No intro text."
        )
        try:
            followup_result = run_agent(prompt)
            suggestions = followup_result.get("reply", "No suggestions generated.")
            reply = f"💡 Suggested follow-ups for Dr. {context.get('hcp_name')}:\n\n{suggestions}"
        except Exception as e:
            reply = f"Could not generate suggestions: {str(e)}"

    # analyze_sentiment fired — format the result
    elif tool_result and tool_result.get("status") == "complete":
        detected = tool_result.get("detected_sentiment", "neutral")
        notes = tool_result.get("notes_analyzed", "")
        emoji = {"positive": "😊", "neutral": "😐", "negative": "😞"}.get(detected, "😐")
        reply = (
            f"🔍 Sentiment Analysis Result:\n\n"
            f"{emoji} Detected Sentiment: {detected.upper()}\n\n"
            f"Based on: \"{notes[:150]}...\"\n\n"
            f"Reasoning: The language used indicates a {detected} reception from the HCP."
        )

    return schemas.ChatResponse(
        reply=reply,
        extracted_data=tool_result.get("data") if tool_result else None,
        interaction_id=saved_interaction_id,
        tool_used=tool_used,
    )


#  refresh ai suggestions for an existing interaction
@app.get("/interactions/{interaction_id}/suggest-followup")
async def suggest_followup_for_interaction(interaction_id: int, db: Session = Depends(get_db)):
    interaction = db.query(models.Interaction).filter(
        models.Interaction.id == interaction_id
    ).first()
    if not interaction:
        raise HTTPException(status_code=404, detail="Interaction not found")

    prompt = (
        f"You are an expert pharma sales coach. Suggest 3 specific, actionable follow-up steps:\n"
        f"HCP: Dr. {interaction.hcp_name}\n"
        f"Topics: {interaction.topics_discussed}\n"
        f"Sentiment: {interaction.sentiment}\n"
        f"Outcomes: {interaction.outcomes}\n"
        f"Format as bullet points only."
    )
    try:
        result = run_agent(prompt)
        suggestions = result.get("reply", "No suggestions available.")
    except Exception as e:
        suggestions = f"Could not generate suggestions: {str(e)}"

    interaction.ai_suggested_followups = suggestions
    db.commit()
    return {"interaction_id": interaction_id, "suggestions": suggestions}