"""Stop using AI before the AWS credits run low. Reading the balance is free."""
import os

FLOOR = float(os.environ.get("CREDIT_FLOOR", "50"))


def read_state():
    import boto3
    return boto3.client("freetier", region_name="us-east-1").get_account_plan_state()


def allowed(state=read_state):
    """True only if the balance is known and above the floor."""
    try:
        return float(state()["accountPlanRemainingCredits"]["amount"]) > FLOOR
    except Exception as problem:  # if we cannot check, we do not spend
        print("credit check failed:", problem)
        return False
