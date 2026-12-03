from fastapi import APIRouter
from pydantic import BaseModel

from .. import economic

router = APIRouter(prefix="/economic", tags=["financial independence"])


@router.get("/questions")
def questions():
    return economic.INTERVIEW_QUESTIONS


class InterviewIn(BaseModel):
    name: str = ""
    answers: dict[str, str]


@router.post("/cv")
def cv(body: InterviewIn):
    built = economic.build_cv(body.answers, body.name)
    return {"cv": built, "matches": economic.match(built)}
