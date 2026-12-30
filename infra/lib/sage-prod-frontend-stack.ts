import * as path from 'node:path';
import * as cdk from 'aws-cdk-lib';
import * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import * as origins from 'aws-cdk-lib/aws-cloudfront-origins';
import * as acm from 'aws-cdk-lib/aws-certificatemanager';
import * as route53 from 'aws-cdk-lib/aws-route53';
import * as route53targets from 'aws-cdk-lib/aws-route53-targets';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as s3deploy from 'aws-cdk-lib/aws-s3-deployment';
import type {Construct} from 'constructs';

const WEB_APP_DOMAIN = 'sage.silverbottle.net';

export interface SageProdFrontendStackProps extends cdk.StackProps {
    readonly hostedZoneName: string;
    readonly hostedZoneId: string;
}

/**
 * Static site: S3 + CloudFront + Route 53 for {@link WEB_APP_DOMAIN}.
 * Deploy after `sage-prod` when using outputs for a production web `.env` build.
 */
export class SageProdFrontendStack extends cdk.Stack {
    constructor(scope: Construct, id: string, props: SageProdFrontendStackProps) {
        super(scope, id, props);

        const hostedZone = route53.HostedZone.fromHostedZoneAttributes(this, 'SilverbottleHostedZone', {
            hostedZoneId: props.hostedZoneId,
            zoneName: props.hostedZoneName,
        });

        const certificate = new acm.Certificate(this, 'EdgeCertificate', {
            domainName: WEB_APP_DOMAIN,
            validation: acm.CertificateValidation.fromDns(hostedZone),
        });

        const repoRoot = path.join(__dirname, '../..');
        const webOut = path.join(repoRoot, 'web', 'out');

        const webBucket = new s3.Bucket(this, 'WebBucket', {
            blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
            enforceSSL: true,
            removalPolicy: cdk.RemovalPolicy.DESTROY,
            autoDeleteObjects: true,
        });

        // Next `output: 'export'` + `trailingSlash` emits `out/recipes/index.html`, but a viewer
        // request to `/recipes/` maps to S3 key `recipes/` (missing). Custom errors that return
        // `/index.html` serve the home document while the URL stays `/recipes/`, which breaks
        // Next's embedded route payload. Rewrite extension-less paths to `…/index.html` instead.
        const urlRewrite = new cloudfront.Function(this, 'StaticExportUriRewrite', {
            comment: 'Map SPA paths to Next static export objects (…/index.html)',
            code: cloudfront.FunctionCode.fromInline(`function rewriteStaticId(uri, prefix) {
  if (uri.indexOf(prefix) !== 0) {
    return uri;
  }
  var rest = uri.slice(prefix.length);
  if (!rest) {
    return uri;
  }
  var slash = rest.indexOf('/');
  var id = slash === -1 ? rest : rest.slice(0, slash);
  var tail = slash === -1 ? '' : rest.slice(slash);
  var flight = '';
  if (id.length > 4 && id.slice(-4) === '.txt') {
    flight = '.txt';
    id = id.slice(0, -4);
  }
  if (!id || id === '_' || id.indexOf('.') !== -1) {
    return uri;
  }
  return prefix + '_' + flight + tail;
}
function handler(event) {
  var request = event.request;
  var uri = request.uri;
  if (uri.startsWith('/_next/')) {
    return request;
  }
  uri = rewriteStaticId(uri, '/recipes/view/');
  uri = rewriteStaticId(uri, '/recipes/edit/');
  uri = rewriteStaticId(uri, '/grocery/list/');
  uri = rewriteStaticId(uri, '/recipes/print/');
  uri = rewriteStaticId(uri, '/recipes/share/');
  if (uri.endsWith('.txt') && !uri.endsWith('/index.txt')) {
    uri = uri.slice(0, -4) + '/index.txt';
  }
  request.uri = uri;
  var parts = uri.split('/').filter(function (s) { return s.length > 0; });
  var last = parts.length > 0 ? parts[parts.length - 1] : '';
  if (last.indexOf('.') !== -1) {
    return request;
  }
  if (!uri.endsWith('/')) {
    uri += '/';
  }
  request.uri = uri + 'index.html';
  return request;
}`),
        });

        const webDistribution = new cloudfront.Distribution(this, 'WebDistribution', {
            domainNames: [WEB_APP_DOMAIN],
            certificate,
            minimumProtocolVersion: cloudfront.SecurityPolicyProtocol.TLS_V1_2_2021,
            defaultBehavior: {
                origin: origins.S3BucketOrigin.withOriginAccessControl(webBucket),
                viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
                functionAssociations: [
                    {
                        function: urlRewrite,
                        eventType: cloudfront.FunctionEventType.VIEWER_REQUEST,
                    },
                ],
            },
            defaultRootObject: 'index.html',
            errorResponses: [
                {
                    httpStatus: 403,
                    responseHttpStatus: 200,
                    responsePagePath: '/index.html',
                    ttl: cdk.Duration.minutes(5),
                },
                {
                    httpStatus: 404,
                    responseHttpStatus: 200,
                    responsePagePath: '/index.html',
                    ttl: cdk.Duration.minutes(5),
                },
            ],
        });

        new s3deploy.BucketDeployment(this, 'WebDeployment', {
            sources: [s3deploy.Source.asset(webOut)],
            destinationBucket: webBucket,
            distribution: webDistribution,
            distributionPaths: ['/*'],
        });

        new route53.ARecord(this, 'WebAppDns', {
            zone: hostedZone,
            recordName: 'sage',
            target: route53.RecordTarget.fromAlias(new route53targets.CloudFrontTarget(webDistribution)),
        });

        new cdk.CfnOutput(this, 'WebAppUrl', {
            value: `https://${WEB_APP_DOMAIN}`,
            description: 'Public URL for the static site (Route 53 → CloudFront)',
        });
    }
}
