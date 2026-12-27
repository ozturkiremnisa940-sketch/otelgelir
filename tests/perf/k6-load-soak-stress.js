/* global __ENV */
import http from "k6/http";
import { check, sleep } from "k6";

/**
 * Faz 14: OtelOS k6 Yük (Load), Dayanıklılık (Soak) ve Stres (Stress) Testi
 * SLO Hedefleri:
 * - Kritik API p95 < 500 ms
 * - Erişilebilirlik >= %99,9 (hata oranı < 0.001)
 */
export const options = {
  scenarios: {
    load_test: {
      executor: "ramping-vus",
      startVUs: 5,
      stages: [
        { duration: "1m", target: 50 },
        { duration: "3m", target: 50 },
        { duration: "1m", target: 0 }
      ]
    },
    stress_test: {
      executor: "ramping-vus",
      startTime: "5m",
      startVUs: 10,
      stages: [
        { duration: "1m", target: 100 },
        { duration: "2m", target: 200 },
        { duration: "1m", target: 0 }
      ]
    },
    soak_test: {
      executor: "constant-vus",
      startTime: "9m",
      vus: 30,
      duration: "15m"
    }
  },
  thresholds: {
    http_req_duration: ["p(95)<500"],
    http_req_failed: ["rate<0.001"]
  }
};

const BASE_URL = __ENV.BASE_URL || "http://localhost:3000";

export default function () {
  const healthRes = http.get(`${BASE_URL}/api/health`);
  check(healthRes, {
    "health status 200": (r) => r.status === 200,
    "health p95 budget": (r) => r.timings.duration < 500
  });

  const dashboardRes = http.get(`${BASE_URL}/dashboard`);
  check(dashboardRes, {
    "dashboard status 200": (r) => r.status === 200
  });

  sleep(1);
}
