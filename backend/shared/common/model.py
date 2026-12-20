"""All Bedrock calls live here."""
import os

from .recipe import parse_json


def ask_agent(system, prompt):
    """Text task, run through a Strands agent."""
    from strands import Agent
    from strands.models import BedrockModel

    agent = Agent(model=BedrockModel(model_id=os.environ["MODEL_ID"]),
                  system_prompt=system, callback_handler=None)
    return str(agent(prompt))


def ask_vision(prompt, images, tokens=500):
    """images: list of (label, jpeg bytes). Returns the parsed JSON reply."""
    import boto3

    content = []
    for label, data in images:
        content.append({"text": label})
        content.append({"image": {"format": "jpeg", "source": {"bytes": data}}})
    content.append({"text": prompt})
    reply = boto3.client("bedrock-runtime").converse(
        modelId=os.environ["MODEL_ID"],
        messages=[{"role": "user", "content": content}],
        inferenceConfig={"maxTokens": tokens, "temperature": 0})
    return parse_json(reply["output"]["message"]["content"][0]["text"])
