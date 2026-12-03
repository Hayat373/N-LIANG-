from fastapi import APIRouter
from pydantic import BaseModel

from ..routing import SERVICES, recommend

router = APIRouter(prefix="/services", tags=["routing"])


@router.get("")
def directory():
    return SERVICES


class RouteIn(BaseModel):
    abuse_types: list[str] = []
    urgency: str = "normal"
    city: str = "Addis Ababa"
    language: str = "am"
    avoid_police: bool = False
    limit: int = 3


@router.post("/recommend")
def route(body: RouteIn):
    return recommend(body.abuse_types, body.urgency, body.city, body.language, body.avoid_police, body.limit)
