from common import store


def handler(event, _context):
    recipe_id = event["id"]
    result = store.read_json("media/%s/draft.json" % recipe_id)
    for i, cue in enumerate(result["cues"]):
        cue.update(store.read_json("media/%s/cue_%d.json" % (recipe_id, i)))
        cue["clip"] = "media/%s/cues_%d.mp4" % (recipe_id, i)
    for i, step in enumerate(result["steps"]):
        step["clip"] = "media/%s/steps_%d.mp4" % (recipe_id, i)
        step["frame"] = "media/%s/steps_%d_1.jpg" % (recipe_id, i)
    for i, stage in enumerate(result["stages"]):
        stage["frame"] = "media/%s/stages_%d_1.jpg" % (recipe_id, i)
    result["video"] = event["videoKey"]
    store.set_status(recipe_id, "ready", result)
    return {"id": recipe_id}


def failed(event, _context):
    store.set_status(event.get("id", "unknown"), "failed")
    return event
