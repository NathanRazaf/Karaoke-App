"""The real backend for the browser tests, with its own database and a pretend YouTube.
Started by playwright.config.js. Needs MongoDB on this computer; never touches YouTube or your .env settings."""
import os
import sys
from pathlib import Path
from unittest.mock import Mock, patch

BACKEND = Path(__file__).resolve().parents[2] / "Karaoke-App-Backend-V2"
DATABASE = "kk_e2e"
os.environ.update(MONGO_URI=f"mongodb://127.0.0.1:27017/{DATABASE}", API_KEY_1="pretend")
sys.path.insert(0, str(BACKEND))
sys.dont_write_bytecode = True

from bson import ObjectId
from flask import request
from app import app, mongo
from init_db import create_indexes
from utilities import security
from utilities.models import create_karaoke_session

PIAF = "Édith Piaf - Non, je ne regrette rien | Karaoké HD | Paroles à l'écran"
# ID, title, channel, seconds
VIDEOS = [
    ("piafpiaf001", PIAF, "Karaoké du Plateau", 148),
    ("piafpiaf002", "Non, je ne regrette rien (Karaoke Version) in the style of Édith Piaf", "Sing Along Room", 151),
    ("piafpiaf003", "Non, je ne regrette rien - Piano karaoké, ton plus bas", "Piano et voix", 160),
    ("piafpiaf004", "Édith Piaf - Non, je ne regrette rien (Karaoké avec chœurs)", "Studio Rive-Sud", 142),
    ("piafpiaf005", "Medley Édith Piaf | 4 chansons | Karaoké avec paroles", "Karaoké du Plateau", 587),
    ("garougarou1", "Garou - Je n'attendais que vous (Karaoké)", "Karaoké du Plateau", 238),
    ("brelbrel001", "Jacques Brel - Ne me quitte pas | Karaoké avec paroles", "Piano et voix", 230),
]
searches = []


def pretend_youtube(url, params=None, timeout=None):
    if url.endswith("/search"):
        searches.append(params["q"])
        if "quota" in params["q"]:
            return Mock(status_code=403, json=lambda: {"error": {"errors": [{"reason": "quotaExceeded"}]}})
        found = [] if "piaff" in params["q"] else VIDEOS[:params["maxResults"]]
        items = [{"id": {"videoId": v[0]}, "snippet": {"title": v[1], "channelTitle": v[2]}} for v in found]
    else:
        items = [{"id": v[0], "snippet": {"title": v[1], "channelTitle": v[2]}, "status": {"privacyStatus": "public"},
                  "contentDetails": {"duration": f"PT{v[3]}S"}} for v in VIDEOS if v[0] in params["id"].split(",")]
    return Mock(status_code=200, json=lambda: {"items": items})


@app.route("/test/session", methods=["POST"])
def make_session():
    """A session in any state. Songs: [title, singer, "mine" | "sung" | "now" | None]"""
    security._windows.clear()
    sent = request.get_json()
    items, now = [], None
    for title, singer, state in sent["songs"]:
        item = {"id": str(ObjectId()), "username": singer, "title": title, "is_completed": state == "sung",
                "video_url": f"https://www.youtube.com/watch?v={ObjectId().binary.hex()[-11:]}"}
        if state == "mine":
            item["guest_id"] = sent["guest"]
        if state == "now":
            now = item["id"]
        items.append(item)
    mongo.db.karaoke.delete_many({"access_code": sent["code"]})
    session = create_karaoke_session(sent["title"], "sesame", mongo.db, access_code=sent["code"], items=items)
    mongo.db.karaoke.insert_one({**session, "now_singing": now})
    with app.test_request_context():
        token, _ = security.issue_admin_token(session)
    return {"id": str(session["_id"]), "token": token}


@app.route("/test/searches")
def count_searches():
    return {"searches": searches}


@app.route("/test/reset", methods=["POST"])
def reset():
    security._windows.clear()
    return {}


if __name__ == "__main__":
    mongo.cx.drop_database(DATABASE)
    create_indexes(mongo.db)
    from utilities.youtube import get_video
    with patch("utilities.youtube.requests.get", side_effect=pretend_youtube), \
            patch("utilities.youtube.api_key_manager.get_key", return_value="pretend"):
        with app.app_context():
            for video in (VIDEOS[0], VIDEOS[5], VIDEOS[6]):  # songs that people added before
                get_video(video[0])
        app.run(port=int(os.getenv("PORT", 5055)), threaded=True)
