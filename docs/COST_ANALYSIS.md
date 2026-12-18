# AWS Cost Analysis

## Deployment Configuration

Measurement date: December 18, 2026.
Region: us-east-1 (Northern Virginia).
Pricing model: Linux On-Demand.

## Measured Resources

| Resource | Observed Configuration |
|---|---|
| EC2 | t3.small, 2 vCPUs, 2 GiB RAM |
| Root EBS | 20 GiB gp3, encrypted |
| Data EBS | 10 GiB gp3, encrypted |
| EBS IOPS | 3000 per volume |
| EBS throughput | 125 MiB/s per volume |
| S3 current objects | 20 |
| S3 object versions | 21 |
| S3 total version bytes | 153059 |
| EBS snapshot | Completed, encrypted |
| Snapshot source volume | 10 GiB |
| Public IPv4 | One dynamic address |
| NAT Gateway | None |
| Load Balancer | Not deployed |

## Estimated Monthly Cost

Assuming 730 running hours and one month of storage.

| Resource | Unit Price | Monthly Cost |
|---|---|---:|
| EC2 t3.small | $0.0208/hour | $15.184 |
| Public IPv4 | $0.005/hour | $3.650 |
| Root EBS | $0.08/GB-month | $1.600 |
| Data EBS | $0.08/GB-month | $0.800 |
| Additional IOPS | Baseline included | $0 |
| Additional throughput | Baseline included | $0 |
| S3 Standard storage | $0.023/GB-month | $0.0000033 |
| EBS snapshot scenario | $0.05/GB-month | $0.500 |
| NAT Gateway | Not deployed | $0 |
| Load Balancer | Not deployed | $0 |

Estimated monthly total: $21.73.

The snapshot calculation assumes 10 GB of billed
snapshot storage for a conservative planning scenario.
Actual billed snapshot storage was not measured.

The S3 estimate uses the observed object-version bytes
and assumes that storage remains constant for a month.

## Operating Schedule Comparison

| Scenario | Running Hours | Estimated Monthly Cost |
|---|---:|---:|
| Continuous operation | 730 | $21.73 |
| Eight hours daily for 30 days | 240 | $9.09 |
| Four hours daily for 30 days | 120 | $6.00 |

Estimated savings from four-hour daily operation:
approximately 72.4 percent.

The scenarios retain EBS, S3 and snapshot storage
for the full month and assume that the dynamic public
IPv4 address is released when the instance stops.

## Cost Optimization Decisions

- Use a small burstable EC2 instance.
- Use gp3 volumes with included baseline performance.
- Stop EC2 when the application is not required.
- Avoid unnecessary NAT Gateway deployment.
- Avoid unnecessary Load Balancer deployment.
- Use compressed database backups.
- Configure S3 backup lifecycle retention.
- Remove temporary EBS recovery volumes after testing.
- Use multi-stage Docker builds to reduce image size.

## Trade-offs

A single EC2 instance reduces infrastructure cost
but introduces a single point of failure.

Avoiding NAT Gateway and Load Balancer deployment
reduces cost but limits production architecture options.

Stopping the instance reduces compute costs but
makes the application unavailable until restarted.

EBS volumes, snapshots and S3 storage continue
to incur applicable charges while EC2 is stopped.

## AWS Academy Budget

The educational environment provides a 50 USD lab budget.

Observed AWS Academy budget on December 18, 2026:

| Metric | Observed Value |
|---|---:|
| Total lab budget | $50.00 |
| Recorded expenditure | $0.10 |
| Remaining budget | $49.90 |
| Budget utilization | 0.2% |

The observed expenditure is based on the AWS Academy
Learner Lab dashboard at the time of measurement.

Budget reporting may be delayed. This value is not
a final invoice or an isolated project billing statement.

The monthly estimates are not an actual AWS invoice.

## Estimate Limitations

Excluded costs:

- S3 API request charges.
- Internet data transfer.
- Future storage growth.
- Taxes and support charges.
- Additional services not deployed.

Pricing may change over time.
No reserved-instance or educational-credit discounts
are included in this estimate.

## References

- https://aws.amazon.com/ec2/pricing/on-demand/
- https://aws.amazon.com/ebs/pricing/
- https://aws.amazon.com/s3/pricing/
- https://aws.amazon.com/vpc/pricing/
- https://calculator.aws/
