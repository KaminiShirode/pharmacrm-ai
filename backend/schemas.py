from pydantic import BaseModel
from typing import Optional
from datetime import datetime

# used when creating a new interaction via form or chat
class InteractionCreate(BaseModel):
    hcp_name: str
    interaction_type: Optional[str] = "Meeting"
    date: Optional[str] = None
    time: Optional[str] = None
    attendees: Optional[str] = None
    topics_discussed: Optional[str] = None
    materials_shared: Optional[str] = None
    samples_distributed: Optional[str] = None
    sentiment: Optional[str] = "neutral"
    outcomes: Optional[str] = None
    follow_up_actions: Optional[str] = None
    raw_chat_input: Optional[str] = None

# all fields optional — only send what changed
class InteractionUpdate(BaseModel):
    hcp_name: Optional[str] = None
    interaction_type: Optional[str] = None
    date: Optional[str] = None
    time: Optional[str] = None
    attendees: Optional[str] = None
    topics_discussed: Optional[str] = None
    materials_shared: Optional[str] = None
    samples_distributed: Optional[str] = None
    sentiment: Optional[str] = None
    outcomes: Optional[str] = None
    follow_up_actions: Optional[str] = None

# returned to frontend after save
class InteractionResponse(BaseModel):
    id: int
    hcp_name: str
    interaction_type: Optional[str]
    date: Optional[str]
    time: Optional[str]
    attendees: Optional[str]
    topics_discussed: Optional[str]
    materials_shared: Optional[str]
    samples_distributed: Optional[str]
    sentiment: Optional[str]
    outcomes: Optional[str]
    follow_up_actions: Optional[str]
    ai_suggested_followups: Optional[str]
    raw_chat_input: Optional[str]
    created_at: Optional[datetime]

    class Config:
        from_attributes = True

# incoming chat message from user
class ChatRequest(BaseModel):
    message: str
    interaction_id: Optional[int] = None

# what we send back after agent runs
class ChatResponse(BaseModel):
    reply: str
    extracted_data: Optional[dict] = None
    interaction_id: Optional[int] = None
    tool_used: Optional[str] = None

class HCPCreate(BaseModel):
    name: str
    specialty: Optional[str] = None
    hospital: Optional[str] = None

class HCPResponse(BaseModel):
    id: int
    name: str
    specialty: Optional[str]
    hospital: Optional[str]

    class Config:
        from_attributes = True
