import { createHash } from "node:crypto";
import * as fs from "node:fs";
import * as path from "node:path";
import * as cdk from "aws-cdk-lib";
import * as iam from "aws-cdk-lib/aws-iam";
import * as lambda from "aws-cdk-lib/aws-lambda";
import * as ses from "aws-cdk-lib/aws-ses";
import * as cr from "aws-cdk-lib/custom-resources";
import { Construct } from "constructs";
import {
  CROSS_ACCOUNT_DNS_ROLE_ARN,
  CROSS_ACCOUNT_EXTERNAL_ID,
  HOSTED_ZONE_ID,
  ZONE_NAME,
} from "./cross-account-dns";

export const COGNITO_FROM_ADDRESS = `Subband <noreply@${ZONE_NAME}>`;

const EMAIL_ASSET_DIR = path.join(__dirname, "../email");

interface CognitoEmailResourcesProps {
  readonly userPoolId: string;
}

/**
 * Verifies stephenparsons.dev in SES (us-west-1) and points the imported
 * Cognito pool at that identity with the branded verification template.
 */
export class CognitoEmailResources extends Construct {
  public readonly identity: ses.EmailIdentity;

  constructor(scope: Construct, id: string, props: CognitoEmailResourcesProps) {
    super(scope, id);

    this.identity = new ses.EmailIdentity(this, "DomainIdentity", {
      identity: ses.Identity.domain(ZONE_NAME),
    });

    const dkimReady = this.createDkimRecords();
    this.attachPoolEmail(props.userPoolId, dkimReady);

    new cdk.CfnOutput(this, "SesIdentityName", {
      value: this.identity.emailIdentityName,
    });
    new cdk.CfnOutput(this, "CognitoFromAddress", {
      value: COGNITO_FROM_ADDRESS,
    });
  }

  private createDkimRecords(): Construct {
    const handler = new lambda.Function(this, "DkimHandler", {
      runtime: lambda.Runtime.PYTHON_3_12,
      handler: "index.on_event",
      code: lambda.Code.fromAsset(
        path.join(__dirname, "../lambda/cross-account-dns"),
      ),
      timeout: cdk.Duration.minutes(2),
      description: "Cross-account SES DKIM records for Subband",
    });

    const isComplete = new lambda.Function(this, "DkimIsComplete", {
      runtime: lambda.Runtime.PYTHON_3_12,
      handler: "index.is_complete",
      code: lambda.Code.fromAsset(
        path.join(__dirname, "../lambda/cross-account-dns"),
      ),
      timeout: cdk.Duration.minutes(2),
      description: "Poll SES identity verification for Subband",
    });

    handler.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ["sts:AssumeRole"],
        resources: [CROSS_ACCOUNT_DNS_ROLE_ARN],
      }),
    );
    isComplete.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ["ses:GetEmailIdentity"],
        resources: [this.identity.emailIdentityArn],
      }),
    );

    const provider = new cr.Provider(this, "DkimProvider", {
      onEventHandler: handler,
      isCompleteHandler: isComplete,
      queryInterval: cdk.Duration.seconds(30),
      totalTimeout: cdk.Duration.hours(1),
    });

    const resource = new cdk.CustomResource(this, "DkimRecords", {
      serviceToken: provider.serviceToken,
      properties: {
        ResourceKind: "SesDkim",
        IdentityName: this.identity.emailIdentityName,
        HostedZoneId: HOSTED_ZONE_ID,
        RoleArn: CROSS_ACCOUNT_DNS_ROLE_ARN,
        ExternalId: CROSS_ACCOUNT_EXTERNAL_ID,
        RecordName1: this.identity.dkimDnsTokenName1,
        RecordName2: this.identity.dkimDnsTokenName2,
        RecordName3: this.identity.dkimDnsTokenName3,
        RecordValue1: this.identity.dkimDnsTokenValue1,
        RecordValue2: this.identity.dkimDnsTokenValue2,
        RecordValue3: this.identity.dkimDnsTokenValue3,
      },
    });
    resource.node.addDependency(this.identity);
    return resource;
  }

  private attachPoolEmail(userPoolId: string, dkimReady: Construct): void {
    const html = fs.readFileSync(
      path.join(EMAIL_ASSET_DIR, "verification.html"),
      "utf8",
    );
    const subject = fs.readFileSync(
      path.join(EMAIL_ASSET_DIR, "subject.txt"),
      "utf8",
    );
    const templateHash = createHash("sha256")
      .update(html)
      .update(subject)
      .digest("hex");

    const handler = new lambda.Function(this, "PoolEmailHandler", {
      runtime: lambda.Runtime.PYTHON_3_12,
      handler: "index.on_event",
      code: lambda.Code.fromAsset(EMAIL_ASSET_DIR),
      timeout: cdk.Duration.seconds(30),
      description:
        "Attach SES verification email template to imported Cognito pool",
    });

    const poolArn = cdk.Stack.of(this).formatArn({
      service: "cognito-idp",
      resource: "userpool",
      resourceName: userPoolId,
    });

    handler.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ["cognito-idp:DescribeUserPool", "cognito-idp:UpdateUserPool"],
        resources: [poolArn],
      }),
    );
    handler.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ["iam:CreateServiceLinkedRole"],
        resources: ["*"],
        conditions: {
          StringEquals: {
            "iam:AWSServiceName": "email.cognito-idp.amazonaws.com",
          },
        },
      }),
    );
    // UpdateUserPool re-sends SmsConfiguration, which requires PassRole
    // on the pool's existing Cognito SNS caller role.
    handler.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ["iam:PassRole"],
        resources: [
          cdk.Stack.of(this).formatArn({
            service: "iam",
            region: "",
            resource: "role",
            resourceName: "service-role/CognitoIdpSNSServiceRole",
          }),
        ],
      }),
    );

    const provider = new cr.Provider(this, "PoolEmailProvider", {
      onEventHandler: handler,
    });

    const resource = new cdk.CustomResource(this, "PoolEmailConfig", {
      serviceToken: provider.serviceToken,
      properties: {
        UserPoolId: userPoolId,
        SourceArn: this.identity.emailIdentityArn,
        FromAddress: COGNITO_FROM_ADDRESS,
        TemplateHash: templateHash,
      },
    });
    resource.node.addDependency(dkimReady);
    resource.node.addDependency(this.identity);
  }
}
