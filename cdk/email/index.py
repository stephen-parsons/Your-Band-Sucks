"""Custom resource: attach SES + branded verification template to an imported Cognito pool."""

from __future__ import annotations

import logging
from pathlib import Path
from typing import Any

import boto3
from botocore.exceptions import ClientError

logger = logging.getLogger()
logger.setLevel(logging.INFO)

cognito = boto3.client("cognito-idp")

ASSET_DIR = Path(__file__).resolve().parent
HTML_PATH = ASSET_DIR / "verification.html"
SUBJECT_PATH = ASSET_DIR / "subject.txt"

# DescribeUserPool fields that UpdateUserPool accepts. Omitting any of these
# resets them to Cognito defaults, so they must be copied from the live pool.
UPDATABLE_FIELDS = (
    "Policies",
    "DeletionProtection",
    "LambdaConfig",
    "AutoVerifiedAttributes",
    "SmsVerificationMessage",
    "EmailVerificationMessage",
    "EmailVerificationSubject",
    "VerificationMessageTemplate",
    "SmsAuthenticationMessage",
    "UserAttributeUpdateSettings",
    "MfaConfiguration",
    "DeviceConfiguration",
    "EmailConfiguration",
    "SmsConfiguration",
    "AdminCreateUserConfig",
    "UserPoolAddOns",
    "AccountRecoverySetting",
    "UserPoolTier",
)


def _read_template() -> tuple[str, str]:
    html = HTML_PATH.read_text(encoding="utf-8").strip()
    subject = SUBJECT_PATH.read_text(encoding="utf-8").strip()
    if "{####}" not in html:
        raise RuntimeError("Verification HTML must include the {####} code placeholder")
    if not subject:
        raise RuntimeError("Verification email subject is empty")
    if len(html) > 20000:
        raise RuntimeError("Verification HTML exceeds Cognito's 20,000 character limit")
    return html, subject


def _update_payload(pool: dict[str, Any], email_configuration: dict[str, str], html: str, subject: str) -> dict[str, Any]:
    payload: dict[str, Any] = {"UserPoolId": pool["Id"]}
    for field in UPDATABLE_FIELDS:
        if field in pool and pool[field] is not None:
            payload[field] = pool[field]

    payload["EmailConfiguration"] = email_configuration
    payload["VerificationMessageTemplate"] = {
        "DefaultEmailOption": "CONFIRM_WITH_CODE",
        "EmailMessage": html,
        "EmailSubject": subject,
    }
    return payload


def _apply_email_config(user_pool_id: str, email_configuration: dict[str, str]) -> None:
    html, subject = _read_template()
    described = cognito.describe_user_pool(UserPoolId=user_pool_id)
    pool = described["UserPool"]
    payload = _update_payload(pool, email_configuration, html, subject)
    logger.info(
        "Updating user pool email config for %s (from=%s)",
        user_pool_id,
        email_configuration.get("From"),
    )
    cognito.update_user_pool(**payload)


def on_event(event: dict[str, Any], _context: Any) -> dict[str, Any]:
    logger.info("on_event request type: %s", event.get("RequestType"))
    props = event["ResourceProperties"]
    user_pool_id = props["UserPoolId"]
    physical_id = f"cognito-email:{user_pool_id}"

    if event["RequestType"] == "Delete":
        # Pool is imported and must survive stack deletes.
        return {"PhysicalResourceId": physical_id}

    email_configuration = {
        "EmailSendingAccount": "DEVELOPER",
        "SourceArn": props["SourceArn"],
        "From": props["FromAddress"],
    }
    try:
        _apply_email_config(user_pool_id, email_configuration)
    except ClientError:
        logger.exception("Failed to update Cognito email configuration")
        raise

    return {
        "PhysicalResourceId": physical_id,
        "Data": {"UserPoolId": user_pool_id},
    }
