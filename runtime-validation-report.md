# Runtime Validation Report

**Generated**: 2026-10-10T10:53:00+02:00  
**Target**: `C:\work\projects\deneb`

## Summary

| Step | Status | Exit Code | Details |
| --- | --- | ---: | --- |
| Backend clean verification | PASS | 0 | `backend\mvnw.cmd -B clean verify`; one Spring integration-test class, 1 test, no failures/errors/skips. |
| Frontend unit tests | PASS | 0 | `npm test -- --watch=false`; 2 files, 5 tests passed. |
| Frontend production build | PASS | 0 | `npm run build`; Angular build succeeded. Existing build budget reports the new initial bundle at 686.63 kB versus its 600 kB warning budget. |
| Isolated application startup | PASS | n/a | Spring Boot test profile, Java 21, H2 in-memory, random JWT key held in process memory; `/actuator/health` returned `UP`; startup took about 4.2 seconds. |
| Browser E2E | PASS | 0 | `npm run test:e2e`; 3 real Chromium flows passed against the running Spring application and Angular dev server. |

**Overall**: PASS — real registration, authentication, profile/password changes, and tenant-scoped user management were exercised. H2 was used instead of MySQL; production database configuration and data were not used or changed.

## Final repeat validation

After the final login field-error mapping change, the Angular unit suite was rerun serially and passed (2 files, 5 tests), the production build passed, and all three Playwright browser E2E flows passed again (3 passed, 0 failed). The clean Maven reactor verification also completed with exit code 0. The isolated H2 backend returned `UP` before browser testing and was stopped afterward; port 8080 was confirmed free. Production-only dependency audit reported 0 vulnerabilities.

One concurrent validation attempt caused Vitest's forks runner to time out while the Maven clean verification and production Angular build were running. No tests ran in that attempt; rerunning the frontend suite without concurrent builds passed all 5 tests.

## Test environment and capability decisions

- **Docker**: UNAVAILABLE — `docker` command not found. Infrastructure tier used the existing test profile's isolated in-memory H2 database. H2 validates the real Flyway migration and application behavior but is not a MySQL migration/fidelity test.
- **Node.js**: AVAILABLE — `v22.19.0`.
- **Playwright**: AVAILABLE — `npx playwright install chromium` completed successfully; browser flows ran in installed system Google Chrome/Chromium. The Angular SPA was checked at 1440×900 and 390×844.
- **Dependency audit**: `npm audit --omit=dev --audit-level=critical --json` reported 0 production advisories. The full development-tree audit returned exit code 1 for one critical and one moderate advisory in the pre-existing Vitest 4.0.8 development dependency graph; no unrelated framework/package upgrades were made.
- **Startup**: PASS — `backend\main\..\mvnw.cmd -B spring-boot:run -Dspring-boot.run.profiles=test -Dspring-boot.run.useTestClasspath=true` from `backend\main`; `/actuator/health` returned HTTP 200 with status `UP`. A random JWT key existed only in the process environment. CI starts the same test-profile application after installing the Maven reactor.
- **Secrets and traces**: no actual secrets were displayed or logged. Playwright trace recording is disabled. Browser screenshots contain only generated, ephemeral test identities.

## Browser journeys

1. **Registration and login** (`e2e/auth-registration.spec.ts`): created a real company and first administrator; verified rejected credentials return 401; logged out; confirmed invalid credentials display an error; signed in successfully and read the persisted user profile. Browser screenshots: `frontend/test-results/auth-registration-registro-13e86-nválidas-e-inicio-de-sesión/deneb-users-desktop.png` (1440×900).
2. **Profile and password persistence** (`e2e/profile-persistence.spec.ts`): updated first name, surname, and email through the UI; verified the values through the protected API and a page reload; changed the password; confirmed the old password returns 401 and the new password authenticates.
3. **Tenant administration and mobile paging** (`e2e/tenant-users-pagination.spec.ts`): created ten real users through the authenticated API; confirmed a regular account is denied administrator access (403); registered an isolated second company and verified it sees only its own administrator; checked cross-company detail access returns 404; paged between the server-returned user pages at 390×844, checked no horizontal overflow, opened/deleted a user, and confirmed the deleted record returns 404. Browser screenshot: `frontend/test-results/tenant-users-pagination-pa-9ef12-añías-y-borrado-desde-móvil/deneb-users-mobile.png` (390×844).

## Existing integration coverage

The pre-existing `DenebSecurityIntegrationTest` ran successfully on the relocated Maven reactor. It covers health, registration validation, missing/invalid authentication, tenant isolation, administrator-only access, page-size validation, password changes, uniqueness conflicts, and transactional rollback through Spring HTTP integration tests.

## Protected-file integrity

SHA-256 fingerprints before and after the migration matched for `.env.example`, `V1__init_core.sql`, and `application.yml`, `application-dev.yml`, `application-prod.yml`, and `application-test.yml` under `backend/main/src/main/resources`. No real credentials were requested, printed, or modified; no external database or existing user data was accessed or deleted.

## Known limitations

- Docker was unavailable, so MySQL itself was not started and MySQL-specific migration behavior is unverified. The isolated H2 run does not replace staging/production MySQL verification.
- The Angular production build passes but reports its initial bundle exceeds the existing 600 kB warning budget (686.63 kB); this is non-fatal and no dependency upgrades were made to mask it.

## Verdict

```yaml
environment:
  docker: UNAVAILABLE — docker command not found
  node: AVAILABLE — v22.19.0
  playwright: AVAILABLE — npx playwright install chromium succeeded; system Chrome used
  infra-tier: FALLBACK(embedded/in-memory) — isolated H2, Docker unavailable
  browser-tier: PRIMARY(Playwright) — real Chromium against the running Angular SPA and Spring API
startup: PASS — isolated Spring Boot test profile; /actuator/health HTTP 200; approximately 4.2 seconds
integration: PASS — exit_code: 0, passed: 1, failed: 0, skipped: 0; Maven clean verify / H2-backed MockMvc
e2e: PASS — exit_code: 0, passed: 3, failed: 0; registration/auth, profile/password persistence, tenant authorization/pagination/delete; desktop 1440x900 and mobile 390x844
overall: PASS — no production database, credentials, or persistent existing application data were used
```
