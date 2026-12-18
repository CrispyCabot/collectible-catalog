import { Duration, RemovalPolicy, Tags } from 'aws-cdk-lib';
import * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import * as origins from 'aws-cdk-lib/aws-cloudfront-origins';
import * as s3 from 'aws-cdk-lib/aws-s3';
import { Construct } from 'constructs';
import type { WebConstructProps } from './WebConstructProps.js';

// Matches IMAGES_PATH in @cc/shared.
const IMAGES_PATH = '/images';

export class WebConstruct extends Construct {
  readonly webBucket: s3.Bucket;
  readonly imagesBucket: s3.Bucket;
  readonly distribution: cloudfront.Distribution;

  constructor(scope: Construct, id: string, props: WebConstructProps) {
    super(scope, id);
    Tags.of(this).add('component', 'web');
    const isProduction = props.environment.name === 'prd';

    const bucketDefaults = {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
    } as const;

    this.webBucket = new s3.Bucket(this, 'WebBucket', {
      ...bucketDefaults,
      removalPolicy: RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    this.imagesBucket = new s3.Bucket(this, 'ImagesBucket', {
      ...bucketDefaults,
      bucketName: props.environment.names.imagesBucket,
      ...(isProduction ? { removalPolicy: RemovalPolicy.RETAIN } : { removalPolicy: RemovalPolicy.DESTROY, autoDeleteObjects: true }),
      versioned: true,
      cors: [{ allowedMethods: [s3.HttpMethods.POST], allowedOrigins: props.uploadOrigins, allowedHeaders: ['*'], maxAge: 3000 }],
      lifecycleRules: [
        // Originals wait here only until the API shrinks them.
        { id: 'expire-incoming-uploads', prefix: 'incoming/', expiration: Duration.days(1) },
        { id: 'abort-incomplete-uploads', abortIncompleteMultipartUploadAfter: Duration.days(1) },
        // Versioning is only a short undo window for deleted or overwritten photos.
        { id: 'expire-old-versions', noncurrentVersionExpiration: Duration.days(7) },
        { id: 'clear-delete-markers', expiredObjectDeleteMarker: true },
      ],
    });
    Tags.of(this.imagesBucket).add('component', 'media', { priority: 200 });

    const customDomain =
      props.domainName !== undefined && props.certificate !== undefined
        ? {
            domainNames: [props.domainName],
            certificate: props.certificate,
            minimumProtocolVersion: cloudfront.SecurityPolicyProtocol.TLS_V1_2_2021,
          }
        : {};

    const stripImagesPath = new cloudfront.Function(this, 'StripImagesPath', {
      runtime: cloudfront.FunctionRuntime.JS_2_0,
      code: cloudfront.FunctionCode.fromInline(
        `function handler(event) { event.request.uri = event.request.uri.slice(${IMAGES_PATH.length}); return event.request; }`,
      ),
    });

    // Prerendered pages live at <path>/index.html; every other route falls back to the app shell.
    const prerenderedPages = new cloudfront.Function(this, 'PrerenderedPages', {
      runtime: cloudfront.FunctionRuntime.JS_2_0,
      code: cloudfront.FunctionCode.fromInline(
        `function handler(event) { var uri = event.request.uri; if (uri !== '/' && uri.indexOf('.') === -1) event.request.uri = uri.replace(/\\/$/, '') + '/index.html'; return event.request; }`,
      ),
    });

    const spaFallback = (httpStatus: number): cloudfront.ErrorResponse => ({
      httpStatus,
      responseHttpStatus: 200,
      responsePagePath: '/app.html',
      ttl: Duration.minutes(5),
    });

    const noIndex = isProduction
      ? {}
      : {
          responseHeadersPolicy: new cloudfront.ResponseHeadersPolicy(this, 'NoIndex', {
            customHeadersBehavior: {
              customHeaders: [{ header: 'X-Robots-Tag', value: 'noindex, nofollow', override: true }],
            },
          }),
        };

    this.distribution = new cloudfront.Distribution(this, 'Distribution', {
      ...customDomain,
      defaultRootObject: 'index.html',
      defaultBehavior: {
        origin: origins.S3BucketOrigin.withOriginAccessControl(this.webBucket as s3.IBucket),
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        functionAssociations: [{ function: prerenderedPages, eventType: cloudfront.FunctionEventType.VIEWER_REQUEST }],
        ...noIndex,
      },
      additionalBehaviors: {
        [`${IMAGES_PATH}/*`]: {
          origin: origins.S3BucketOrigin.withOriginAccessControl(this.imagesBucket as s3.IBucket),
          viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
          cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
          functionAssociations: [{ function: stripImagesPath, eventType: cloudfront.FunctionEventType.VIEWER_REQUEST }],
        },
      },
      errorResponses: [spaFallback(403), spaFallback(404)],
    });
  }
}
