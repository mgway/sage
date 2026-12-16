#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib';
import {SageStack} from '../lib/sage-stack';
import {SageProdFrontendStack} from '../lib/sage-prod-frontend-stack';

const app = new cdk.App();

const account = process.env.CDK_DEFAULT_ACCOUNT;
const region = process.env.CDK_DEFAULT_REGION;
const SILVERBOTTLE_HOSTED_ZONE_ID = 'Z1QLWKW874YH4P';
const SILVERBOTTLE_ZONE_NAME = 'silverbottle.net';

new SageStack(app, 'sage-prod', {
    env: {account, region},
    hostedZoneName: SILVERBOTTLE_ZONE_NAME,
    hostedZoneId: SILVERBOTTLE_HOSTED_ZONE_ID,
});

new SageProdFrontendStack(app, 'sage-prod-frontend', {
    env: {account, region},
    hostedZoneName: SILVERBOTTLE_ZONE_NAME,
    hostedZoneId: SILVERBOTTLE_HOSTED_ZONE_ID,
});
