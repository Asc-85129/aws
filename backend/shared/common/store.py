"""S3 and DynamoDB helpers."""
import json
import os
import time


def _s3():
    import boto3
    from botocore.config import Config
    region = os.environ.get("AWS_REGION", "ap-south-1")
    return boto3.client("s3", region_name=region,
                        endpoint_url="https://s3.%s.amazonaws.com" % region,
                        config=Config(signature_version="s3v4"))


def _table():
    import boto3
    return boto3.resource("dynamodb").Table(os.environ["TABLE"])


def read_bytes(key):
    return _s3().get_object(Bucket=os.environ["BUCKET"], Key=key)["Body"].read()


def read_json(key):
    return json.loads(read_bytes(key))


def write_json(key, value):
    _s3().put_object(Bucket=os.environ["BUCKET"], Key=key,
                     Body=json.dumps(value, ensure_ascii=False).encode(),
                     ContentType="application/json")


def download(key, path):
    _s3().download_file(os.environ["BUCKET"], key, path)


def upload(path, key, content_type):
    _s3().upload_file(path, os.environ["BUCKET"], key,
                      ExtraArgs={"ContentType": content_type})


def link(key):
    return _s3().generate_presigned_url(
        "get_object", Params={"Bucket": os.environ["BUCKET"], "Key": key}, ExpiresIn=3600)


def upload_form(key, max_bytes):
    return _s3().generate_presigned_post(
        os.environ["BUCKET"], key,
        Conditions=[["content-length-range", 1, max_bytes]], ExpiresIn=900)


def set_status(recipe_id, status, recipe=None):
    item = {"id": recipe_id, "status": status}
    if recipe_id.startswith("u-"):
        item["expires"] = int(time.time()) + 7 * 86400
    if recipe is not None:
        item["recipe"] = json.dumps(recipe, ensure_ascii=False)
    _table().put_item(Item=item)


def get_item(recipe_id):
    return _table().get_item(Key={"id": recipe_id}).get("Item")
