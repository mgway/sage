import * as path from 'node:path';
import * as cdk from 'aws-cdk-lib';
import * as apigwv2 from 'aws-cdk-lib/aws-apigatewayv2';
import * as appsync from 'aws-cdk-lib/aws-appsync';
import * as integrations from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import * as cognito from 'aws-cdk-lib/aws-cognito';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as eventsources from 'aws-cdk-lib/aws-lambda-event-sources';
import * as nodejs from 'aws-cdk-lib/aws-lambda-nodejs';
import * as acm from 'aws-cdk-lib/aws-certificatemanager';
import * as route53 from 'aws-cdk-lib/aws-route53';
import * as route53targets from 'aws-cdk-lib/aws-route53-targets';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as s3n from 'aws-cdk-lib/aws-s3-notifications';
import * as secretsmanager from 'aws-cdk-lib/aws-secretsmanager';
import * as sqs from 'aws-cdk-lib/aws-sqs';
import * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import * as origins from 'aws-cdk-lib/aws-cloudfront-origins';
import type {Construct} from 'constructs';

// In-region id. This model has no geo or global inference profile.
const DEFAULT_BEDROCK_MODEL_ID = 'qwen.qwen3-vl-235b-a22b';

export interface SageStackProps extends cdk.StackProps {
    readonly hostedZoneName: string;
    readonly hostedZoneId: string;
}

export class SageStack extends cdk.Stack {
    constructor(scope: Construct, id: string, props: SageStackProps) {
        super(scope, id, props);

        const hostedZone = route53.HostedZone.fromHostedZoneAttributes(this, 'SilverbottleHostedZone', {
            hostedZoneId: props.hostedZoneId,
            zoneName: props.hostedZoneName,
        });

        const sageBaseUrl = `sage.${props.hostedZoneName}`;
        const cognitoDnsLabel = `${this.stackName.toLowerCase()}.auth`;
        const cognitoCustomDomainHost = `${cognitoDnsLabel}.${props.hostedZoneName}`;

        const certificate = new acm.Certificate(this, 'EdgeCertificate', {
            domainName: sageBaseUrl,
            subjectAlternativeNames: [`*.${sageBaseUrl}`, cognitoCustomDomainHost],
            validation: acm.CertificateValidation.fromDns(hostedZone),
        });

        const graphqlCertificate = new acm.Certificate(this, 'GraphqlApiCertificate', {
            domainName: `api.${sageBaseUrl}`,
            validation: acm.CertificateValidation.fromDns(hostedZone),
        });

        // Cognito rejects `sage-prod.auth.example.com` unless `auth.example.com` has an A record.
        // That parent record is shared by every app in the zone. Collector already publishes it.
        // Pass `-c createAuthParent=true` only when this account does not have the record yet.
        if (this.node.tryGetContext('createAuthParent') === 'true') {
            new route53.ARecord(this, 'CognitoAuthParentPlaceholder', {
                zone: hostedZone,
                recordName: 'auth',
                target: route53.RecordTarget.fromIpAddresses('192.0.2.1'),
                ttl: cdk.Duration.minutes(5),
            });
        }

        const table = new dynamodb.Table(this, 'AppTable', {
            partitionKey: {name: 'pk', type: dynamodb.AttributeType.STRING},
            sortKey: {name: 'sk', type: dynamodb.AttributeType.STRING},
            billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
            removalPolicy: cdk.RemovalPolicy.DESTROY,
            pointInTimeRecoverySpecification: {pointInTimeRecoveryEnabled: true},
        });
        for (const indexName of ['gs1', 'gs2', 'gs3', 'gs4', 'gs5']) {
            table.addGlobalSecondaryIndex({
                indexName,
                partitionKey: {name: `${indexName}pk`, type: dynamodb.AttributeType.STRING},
                sortKey: {name: `${indexName}sk`, type: dynamodb.AttributeType.STRING},
            });
        }

        const tableKey = new secretsmanager.Secret(this, 'TableEncryptionKey', {
            description: 'OneTable encryption key for Sage',
            generateSecretString: {
                excludePunctuation: true,
                passwordLength: 32,
            },
        });
        const encryptionKey = tableKey.secretValue.unsafeUnwrap();

        const repoRoot = path.join(__dirname, '../..');
        const serverRoot = path.join(repoRoot, 'server');
        const serverSrc = path.join(serverRoot, 'src');

        const localDevPorts = [3000, 4000, 5173, 8080, 4200];
        const localDevOrigins = localDevPorts.flatMap((port) => [
            `http://localhost:${port}`,
            `http://127.0.0.1:${port}`,
        ]);
        const extraWebOrigins = splitContext(this, 'webOrigins');
        const extraCallbackUrls = splitContext(this, 'webCallbackUrls');
        const extraLogoutUrls = splitContext(this, 'webLogoutUrls');
        const graphqlAllowedOrigins = [
            ...localDevOrigins,
            ...extraWebOrigins,
            `https://${sageBaseUrl}`,
        ];

        const userPool = new cognito.UserPool(this, 'UserPool', {
            selfSignUpEnabled: true,
            signInAliases: {email: true},
            standardAttributes: {
                familyName: {required: true, mutable: true},
                givenName: {required: true, mutable: true},
            },
            accountRecovery: cognito.AccountRecovery.EMAIL_ONLY,
            removalPolicy: cdk.RemovalPolicy.DESTROY,
        });

        const userPoolDomain = new cognito.UserPoolDomain(this, 'UserPoolDomain', {
            userPool,
            customDomain: {
                domainName: cognitoCustomDomainHost,
                certificate,
            },
        });

        new route53.CnameRecord(this, 'CognitoCustomDomainDns', {
            zone: hostedZone,
            recordName: cognitoDnsLabel,
            domainName: userPoolDomain.cloudFrontEndpoint,
        });

        const resourceServerIdentifier = 'sage-api';
        const graphqlScope = new cognito.ResourceServerScope({
            scopeName: 'graphql',
            scopeDescription: 'Access to the Sage GraphQL API',
        });
        const resourceServer = new cognito.UserPoolResourceServer(this, 'UserPoolResourceServer', {
            identifier: resourceServerIdentifier,
            userPool,
            scopes: [graphqlScope],
        });

        const webClient = new cognito.UserPoolClient(this, 'UserPoolWebClient', {
            userPool,
            generateSecret: false,
            authFlows: {
                userPassword: false,
                userSrp: false,
                adminUserPassword: false,
                custom: false,
            },
            oAuth: {
                flows: {authorizationCodeGrant: true},
                scopes: [
                    cognito.OAuthScope.OPENID,
                    cognito.OAuthScope.EMAIL,
                    cognito.OAuthScope.PROFILE,
                    cognito.OAuthScope.resourceServer(resourceServer, graphqlScope),
                ],
                callbackUrls: [
                    'http://localhost:3000/callback',
                    `https://${sageBaseUrl}/callback`,
                    ...extraCallbackUrls,
                ],
                logoutUrls: [
                    'http://localhost:3000/',
                    `https://${sageBaseUrl}/`,
                    ...extraLogoutUrls,
                ],
            },
            supportedIdentityProviders: [cognito.UserPoolClientIdentityProvider.COGNITO],
        });
        webClient.node.addDependency(resourceServer);

        const mediaHost = `media.${sageBaseUrl}`;
        const mediaPublicBaseUrl = `https://${mediaHost}`;
        const mediaBucket = new s3.Bucket(this, 'RecipeMediaBucket', {
            blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
            enforceSSL: true,
            removalPolicy: cdk.RemovalPolicy.DESTROY,
            cors: [
                {
                    allowedMethods: [s3.HttpMethods.PUT, s3.HttpMethods.GET, s3.HttpMethods.HEAD],
                    allowedOrigins: graphqlAllowedOrigins,
                    allowedHeaders: ['*'],
                    exposedHeaders: ['ETag'],
                    maxAge: 3600,
                },
            ],
        });
        mediaBucket.addLifecycleRule({
            id: 'ExpireRemovedRecipeMedia',
            enabled: true,
            tagFilters: {removed: 'true'},
            expiration: cdk.Duration.days(3),
        });

        const mediaDistribution = new cloudfront.Distribution(this, 'RecipeMediaDistribution', {
            comment: 'Sage recipe photos (S3 + OAC)',
            domainNames: [mediaHost],
            certificate,
            minimumProtocolVersion: cloudfront.SecurityPolicyProtocol.TLS_V1_2_2021,
            defaultBehavior: {
                origin: origins.S3BucketOrigin.withOriginAccessControl(mediaBucket),
                viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
                allowedMethods: cloudfront.AllowedMethods.ALLOW_GET_HEAD_OPTIONS,
                cachedMethods: cloudfront.CachedMethods.CACHE_GET_HEAD,
            },
            priceClass: cloudfront.PriceClass.PRICE_CLASS_100,
        });

        new route53.ARecord(this, 'RecipeMediaDns', {
            zone: hostedZone,
            recordName: 'media.sage',
            target: route53.RecordTarget.fromAlias(new route53targets.CloudFrontTarget(mediaDistribution)),
        });

        const sharpLayerArn = this.node.tryGetContext('sharpLayerArn') as string | undefined;
        const sharpLayer = sharpLayerArn
            ? lambda.LayerVersion.fromLayerVersionArn(this, 'SharpLayer', sharpLayerArn)
            : new lambda.LayerVersion(this, 'SharpLayer', {
                code: lambda.Code.fromAsset(path.join(repoRoot, 'infra', 'lambda', 'layers', 'sharp-x64.zip')),
                compatibleArchitectures: [lambda.Architecture.X86_64],
                compatibleRuntimes: [lambda.Runtime.NODEJS_22_X],
                description: 'Sharp for Node.js on x86_64 (pH200/sharp-layer). See infra/scripts/ensure-sharp-layer-zip.mjs.',
            });

        const sharpBundling: nodejs.BundlingOptions = {
            format: nodejs.OutputFormat.CJS,
            forceDockerBundling: false,
            externalModules: ['sharp'],
        };

        const photoThumbFn = new nodejs.NodejsFunction(this, 'PhotoThumbFn', {
            projectRoot: serverRoot,
            depsLockFilePath: path.join(serverRoot, 'package-lock.json'),
            runtime: lambda.Runtime.NODEJS_22_X,
            architecture: lambda.Architecture.X86_64,
            entry: path.join(serverSrc, 'photoThumb.ts'),
            handler: 'handler',
            timeout: cdk.Duration.seconds(60),
            memorySize: 512,
            layers: [sharpLayer],
            bundling: sharpBundling,
        });
        mediaBucket.grantReadWrite(photoThumbFn);
        for (const ext of ['jpg', 'jpeg', 'png', 'webp']) {
            mediaBucket.addEventNotification(s3.EventType.OBJECT_CREATED, new s3n.LambdaDestination(photoThumbFn), {
                prefix: 'spaces/',
                suffix: `original.${ext}`,
            });
        }

        const bedrockModelId = (this.node.tryGetContext('bedrockModelId') as string | undefined)?.trim()
            || DEFAULT_BEDROCK_MODEL_ID;

        const recipeImportQueue = new sqs.Queue(this, 'RecipeImportQueue', {
            visibilityTimeout: cdk.Duration.seconds(180),
            retentionPeriod: cdk.Duration.days(4),
        });

        const importFn = new nodejs.NodejsFunction(this, 'RecipeImportFn', {
            projectRoot: serverRoot,
            depsLockFilePath: path.join(serverRoot, 'package-lock.json'),
            runtime: lambda.Runtime.NODEJS_22_X,
            architecture: lambda.Architecture.X86_64,
            entry: path.join(serverSrc, 'recipeImportHandler.ts'),
            handler: 'handler',
            timeout: cdk.Duration.seconds(120),
            memorySize: 1024,
            layers: [sharpLayer],
            environment: {
                TABLE_NAME: table.tableName,
                ENCRYPTION_KEY: encryptionKey,
                MEDIA_BUCKET_NAME: mediaBucket.bucketName,
                MEDIA_PUBLIC_BASE_URL: mediaPublicBaseUrl,
                BEDROCK_MODEL_ID: bedrockModelId,
            },
            bundling: sharpBundling,
        });
        table.grantReadWriteData(importFn);
        mediaBucket.grantRead(importFn);
        importFn.addToRolePolicy(new iam.PolicyStatement({
            sid: 'InvokeRecipeImportModel',
            effect: iam.Effect.ALLOW,
            actions: ['bedrock:InvokeModel'],
            resources: [
                `arn:${this.partition}:bedrock:${this.region}:${this.account}:inference-profile/*`,
                'arn:aws:bedrock:*::foundation-model/*',
            ],
        }));
        importFn.addEventSource(new eventsources.SqsEventSource(recipeImportQueue, {
            batchSize: 1,
            maxConcurrency: 2,
        }));

        const grocerySubscribeFn = new nodejs.NodejsFunction(this, 'GrocerySubscribeHandler', {
            projectRoot: serverRoot,
            depsLockFilePath: path.join(serverRoot, 'package-lock.json'),
            runtime: lambda.Runtime.NODEJS_22_X,
            entry: path.join(serverSrc, 'grocerySubscribe.ts'),
            handler: 'handler',
            timeout: cdk.Duration.seconds(10),
            memorySize: 256,
            environment: {
                TABLE_NAME: table.tableName,
                ENCRYPTION_KEY: encryptionKey,
            },
            bundling: {
                format: nodejs.OutputFormat.CJS,
                forceDockerBundling: false,
            },
        });
        table.grantReadData(grocerySubscribeFn);

        const groceryEventsApi = new appsync.EventApi(this, 'GroceryEventsApi', {
            apiName: 'sage-grocery-events',
            authorizationConfig: {
                authProviders: [
                    {
                        authorizationType: appsync.AppSyncAuthorizationType.USER_POOL,
                        cognitoConfig: {userPool},
                    },
                    {authorizationType: appsync.AppSyncAuthorizationType.IAM},
                ],
                connectionAuthModeTypes: [appsync.AppSyncAuthorizationType.USER_POOL],
                defaultPublishAuthModeTypes: [appsync.AppSyncAuthorizationType.IAM],
                defaultSubscribeAuthModeTypes: [appsync.AppSyncAuthorizationType.USER_POOL],
            },
        });
        const grocerySubscribeSource = groceryEventsApi.addLambdaDataSource('GrocerySubscribeSource', grocerySubscribeFn);
        groceryEventsApi.addChannelNamespace('grocery', {
            channelNamespaceName: 'grocery',
            authorizationConfig: {
                publishAuthModeTypes: [appsync.AppSyncAuthorizationType.IAM],
                subscribeAuthModeTypes: [appsync.AppSyncAuthorizationType.USER_POOL],
            },
            subscribeHandlerConfig: {
                dataSource: grocerySubscribeSource,
                direct: true,
            },
        });

        const graphqlFn = new nodejs.NodejsFunction(this, 'GraphqlHandler', {
            projectRoot: serverRoot,
            depsLockFilePath: path.join(serverRoot, 'package-lock.json'),
            runtime: lambda.Runtime.NODEJS_22_X,
            entry: path.join(serverSrc, 'lambda.ts'),
            handler: 'graphqlHandler',
            timeout: cdk.Duration.seconds(30),
            memorySize: 1024,
            environment: {
                TABLE_NAME: table.tableName,
                ENCRYPTION_KEY: encryptionKey,
                COGNITO_USER_POOL_ID: userPool.userPoolId,
                MEDIA_BUCKET_NAME: mediaBucket.bucketName,
                MEDIA_PUBLIC_BASE_URL: mediaPublicBaseUrl,
                RECIPE_IMPORT_FUNCTION_NAME: importFn.functionName,
                RECIPE_IMPORT_QUEUE_URL: recipeImportQueue.queueUrl,
                GROCERY_EVENTS_HTTP_ENDPOINT: `https://${groceryEventsApi.httpDns}/event`,
            },
            bundling: {
                format: nodejs.OutputFormat.CJS,
                forceDockerBundling: false,
                commandHooks: {
                    beforeBundling(): string[] {
                        return [];
                    },
                    beforeInstall(): string[] {
                        return [];
                    },
                    afterBundling(_inputDir: string, outputDir: string): string[] {
                        const schema = path.join(serverSrc, 'schema.graphql');
                        return [`cp "${schema}" "${outputDir}/"`];
                    },
                },
            },
        });
        table.grantReadWriteData(graphqlFn);
        groceryEventsApi.grantPublish(graphqlFn);
        recipeImportQueue.grantSendMessages(graphqlFn);
        importFn.grantInvoke(graphqlFn);
        graphqlFn.addToRolePolicy(new iam.PolicyStatement({
            sid: 'RecipeMediaPresignAndConfirm',
            effect: iam.Effect.ALLOW,
            actions: ['s3:PutObject', 's3:GetObject', 's3:PutObjectTagging'],
            resources: [mediaBucket.arnForObjects('spaces/*')],
        }));

        const postConfirmationFn = new nodejs.NodejsFunction(this, 'PostConfirmationHandler', {
            projectRoot: serverRoot,
            depsLockFilePath: path.join(serverRoot, 'package-lock.json'),
            runtime: lambda.Runtime.NODEJS_22_X,
            entry: path.join(serverSrc, 'cognitoPostConfirmation.ts'),
            handler: 'postConfirmationHandler',
            timeout: cdk.Duration.seconds(30),
            memorySize: 256,
            environment: {
                TABLE_NAME: table.tableName,
                ENCRYPTION_KEY: encryptionKey,
            },
            bundling: {
                format: nodejs.OutputFormat.CJS,
                forceDockerBundling: false,
            },
        });
        table.grantReadWriteData(postConfirmationFn);
        userPool.addTrigger(cognito.UserPoolOperation.POST_CONFIRMATION, postConfirmationFn);

        const httpApi = new apigwv2.HttpApi(this, 'GraphqlHttpApi', {
            apiName: 'sage-graphql',
            corsPreflight: {
                allowOrigins: graphqlAllowedOrigins,
                allowMethods: [apigwv2.CorsHttpMethod.ANY],
                allowHeaders: [
                    'content-type',
                    'authorization',
                    'x-apollo-operation-name',
                    'apollo-require-preflight',
                ],
                maxAge: cdk.Duration.hours(1),
            },
        });
        httpApi.addRoutes({
            path: '/{proxy+}',
            methods: [apigwv2.HttpMethod.ANY],
            integration: new integrations.HttpLambdaIntegration('GraphqlIntegration', graphqlFn),
        });

        const graphqlCustomDomain = new apigwv2.DomainName(this, 'GraphqlApiDomain', {
            domainName: `api.${sageBaseUrl}`,
            certificate: graphqlCertificate,
        });
        new apigwv2.ApiMapping(this, 'GraphqlApiMapping', {
            api: httpApi,
            domainName: graphqlCustomDomain,
        });
        new route53.ARecord(this, 'GraphqlApiDns', {
            zone: hostedZone,
            recordName: 'api.sage',
            target: route53.RecordTarget.fromAlias(
                new route53targets.ApiGatewayv2DomainProperties(
                    graphqlCustomDomain.regionalDomainName,
                    graphqlCustomDomain.regionalHostedZoneId,
                ),
            ),
        });

        new cdk.CfnOutput(this, 'RecipeMediaBaseUrl', {
            value: mediaPublicBaseUrl,
            description: 'Public base URL for recipe photos (CloudFront → S3 media bucket)',
        });
        new cdk.CfnOutput(this, 'HttpApiUrl', {
            value: `https://api.${sageBaseUrl}`,
            description: 'Public GraphQL API base URL (custom domain → HTTP API)',
        });
        new cdk.CfnOutput(this, 'UserPoolId', {
            value: userPool.userPoolId,
            description: 'Cognito user pool id',
        });
        new cdk.CfnOutput(this, 'UserPoolRegion', {
            value: cdk.Stack.of(this).region,
            description: 'Region for the Cognito user pool',
        });
        new cdk.CfnOutput(this, 'UserPoolDomainBaseUrl', {
            value: `https://${userPoolDomain.domainName}`,
            description: 'Base URL for Cognito hosted UI and OAuth endpoints (custom domain)',
        });
        new cdk.CfnOutput(this, 'ResourceServerIdentifier', {
            value: resourceServer.userPoolResourceServerId,
            description: 'Identifier for the Cognito resource server',
        });
        new cdk.CfnOutput(this, 'UserPoolWebClientId', {
            value: webClient.userPoolClientId,
            description: 'Cognito user pool app client id for interactive users',
        });
        new cdk.CfnOutput(this, 'GroceryEventsHttpEndpoint', {
            value: `https://${groceryEventsApi.httpDns}/event`,
            description: 'AppSync Events HTTP endpoint for grocery list change signals',
        });
    }
}

function splitContext(stack: cdk.Stack, name: string): string[] {
    return ((stack.node.tryGetContext(name) as string | undefined) ?? '')
        .split(',')
        .map((value) => value.trim())
        .filter((value) => value.length > 0);
}
