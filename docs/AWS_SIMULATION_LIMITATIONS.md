# AWS Simulation Limitations

## Environment

- Moto Server: 5.0.28
- AWS CLI v2
- Region: us-east-1

## IMDSv2 Validation

The EC2 provisioning script explicitly requests:

- HttpTokens: required
- HttpEndpoint: enabled
- HttpPutResponseHopLimit: 2

However, the simulator returns null for MetadataOptions.
The ModifyInstanceMetadataOptions API also returns HTTP 500.

The original integration test recorded 21 passed and
1 failed test.

The IMDSv2 runtime check is therefore classified as
skipped when the simulator returns no metadata options.

The security configuration remains in the provisioning
script and must be verified during real AWS deployment.

## Other Limitations

- EC2 instances are simulated, not actual virtual machines.
- VPC routing and security group configurations are tested,
  but real network traffic enforcement is not verified.
- EBS attachment is simulated without a physical filesystem.
- IAM configuration is verified, but actual permission
  enforcement and instance credentials require AWS testing.
- Moto resources may be lost when the simulator stops.
