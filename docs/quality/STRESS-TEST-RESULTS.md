# Stress Test Results

## Test Configuration

- Date: December 1, 2026
- Environment: Render staging (Free tier)
- Endpoint: `/api/posts`
- Tool: Grafana k6
- Maximum virtual users: 300
- Duration: 2 minutes
- Stages: 20 -> 100 -> 300 -> 0 VUs
- Image SHA: `92e40b6d99ab2faea9db7e89f24fcad211eb1e1b`

The staging service was warmed up using the health endpoint before the test.

## Results

| Metric | Result |
|---|---:|
| Total HTTP requests | 7,543 |
| Successful checks | 7,541 (99.97%) |
| Failed checks | 2 |
| HTTP failure rate (k6 reported) | 0.02% |
| Average response time | 714.45 ms |
| Median response time | 281.32 ms |
| P95 response time | 2.23 s |
| Maximum response time | 3.19 s |
| Throughput | 61.10 requests/sec |

## Breaking Point and Observations

The first request failure (EOF) occurred at approximately 91-94 concurrent virtual users. A second failure (connection refused) occurred at approximately 239-246 virtual users.

The service continued processing requests and reached 300 virtual users. However, the overall P95 response time increased from 116.14 ms in the staging load test to 2.23 seconds in the stress test.

After the stress test, both the health and posts endpoints temporarily returned connection reset errors. Both endpoints subsequently responded successfully without manual intervention or redeployment.

## Limitations

The Render Free instance has 0.15 CPU and 512 MB of memory. Actual CPU and memory usage metrics were unavailable on the free plan.

No explicit out-of-memory or server crash errors were found in the available logs. Therefore, the exact bottleneck and cause of the connection failures could not be confirmed.

## Conclusion

The first observed request failure occurred at approximately 90 concurrent virtual users. Although most requests succeeded at higher loads, response times increased substantially, and temporary connection failures occurred after the test.

The exact breaking point was not established. The results demonstrate the importance of performance testing and continuous monitoring when planning for increased traffic.
