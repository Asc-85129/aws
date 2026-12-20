import os

from common import budget, store


def handler(event, _context):
    key = event["detail"]["object"]["key"]
    recipe_id = os.path.splitext(os.path.basename(key))[0]
    if not budget.allowed():
        store.set_status(recipe_id, "failed")
        raise RuntimeError("stopped to protect AWS credits")
    store.set_status(recipe_id, "listening")
    return {"id": recipe_id, "videoKey": key}
