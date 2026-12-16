const {
  S3Client,
  PutObjectCommand,
  GetObjectCommand
} = require('@aws-sdk/client-s3');

const {
  getSignedUrl
} = require('@aws-sdk/s3-request-presigner');

const config = {
  region: process.env.AWS_REGION || 'us-east-1'
};

if (process.env.S3_ENDPOINT) {
  config.endpoint = process.env.S3_ENDPOINT;
  config.forcePathStyle = true;
}

const s3Client = new S3Client(config);

const signingClient = process.env.S3_PUBLIC_ENDPOINT
  ? new S3Client({
      ...config,
      endpoint: process.env.S3_PUBLIC_ENDPOINT
    })
  : s3Client;

module.exports = {
  s3Client,
  PutObjectCommand,
  GetObjectCommand,
  getSignedUrl: (client, command, options) =>
    getSignedUrl(signingClient, command, options)
};
