# Senior DevSecOps release review

**Decision: keep these public-source projects as private-runtime training labs. Do not promote them to a production cluster.** The assessment covers the eleven industry repositories and the first hosted application and security runs on December 16, 2026. The run links below are an audit snapshot, not permanent CI status.

## Evidence

- All eleven application-verification workflows passed in the audited runs. Across the baseline, 37 local application tests and 22 Helm profile lints passed.
- That is not a release approval. The first security gate blocked all eleven repositories, before all required image checks completed.
- Dispatch's Argo CD commit passed the new GitOps manifest tests, both Helm checks, Trivy secrets and rendered-manifest checks, and Python static checks. [Security run](https://github.com/ambreesh-nayak/dispatch-capacity-desk/actions/runs/49798677989). Argo CD generation was tested locally; no Argo CD controller, AWS/Azure/GCP deployment, or 54–108-pod workload was tested.
- The Dispatch AIOps panel passed six Node tests, a React production build, and two local app integration tests. It analyzes local aggregate metrics only. Its flags are hypotheses, not incident diagnoses.

## Release blockers

| Priority | Verified finding | Required follow-up |
|---|---|---|
| P1 | **Four logistics repos:** the image step could not resolve the pinned NGINX tag from the original registry. [Example](https://github.com/ambreesh-nayak/dark-store-allocation/actions/runs/49797838994). | Resolve an official image by digest, rebuild both tiers, and verify the HTTP smoke test and complete runtime scan. Do not bypass the scanner. |
| P1 | **Four travel/entertainment repos:** Trivy flagged high and critical findings in the shared Python runtime image, including Python tooling dependencies and OS packages. [Example](https://github.com/ambreesh-nayak/venue-ticketing-desk/actions/runs/49798014533). | Rebuild on a patched minimal digest; keep build tools out of the runtime and scan the final image again. Verify the image by digest before promotion. |
| P1 | **Three pharma/retail repos:** static checks flagged a hardcoded all-network API bind; their local Compose baseline also uses the PostgreSQL bootstrap role as the API identity. [Example](https://github.com/ambreesh-nayak/pharma-expiry-ledger/actions/runs/49797948719). | Default to loopback outside containers. Constrain the runtime principal to the table and identity sequence; separate bootstrap/migration credentials. Verify negative permissions in a disposable database. |
| P1 before wider access | The portfolio apps use synthetic data and do not implement production actor authentication, tenant authorization, or ingress rate limits. | Establish identity and server-side roles, add negative authorization tests, apply edge quotas, and prohibit live records until reviewed. |
| P1 before scaling | Profile limits are replica counts, not capacity evidence. A coarse transaction lock is deliberate in the logistics demo and can limit throughput. | Validate database connection capacity and contention. Measure offered throughput, p95 latency, timeouts and errors during normal load, rolling update and rollback. Rehearse restore and failover separately. |
| P2 | An ingress-only NetworkPolicy is not end-to-end network segmentation. | Test policy enforcement on the target CNI; add DB egress rules and verify the PostgreSQL server certificate. Use signed image provenance and protected GitOps review for production. |

## Hands-on exercise

Start Dispatch locally. Submit a shipment that fits, then try another that exceeds the remaining capacity. Open **AIOps observation**, load the degraded sample, and explain why the flags alone cannot prove a cause. Render the lab Helm profile and manual Argo CD manifests with approved image digests only when security checks are green. In a disposable cluster, test rollout and rollback under continuous requests. Record evidence instead of claiming zero downtime.
