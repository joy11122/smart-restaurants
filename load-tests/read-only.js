/* global __ENV */
import http from "k6/http";
import { check, sleep } from "k6";

const baseUrl = (__ENV.BASE_URL || "").replace(/\/$/, "");
const targetPath = __ENV.LOAD_TEST_PATH || "/api/health";

if (!baseUrl || !/^https?:\/\//.test(baseUrl)) {
  throw new Error("Set BASE_URL to an isolated staging origin, for example https://staging.example.com");
}
if (!targetPath.startsWith("/") || targetPath.startsWith("//")) {
  throw new Error("LOAD_TEST_PATH must be a same-origin path beginning with one slash");
}

export const options = {
  stages: [
    { duration: "1m", target: 5 },
    { duration: "2m", target: 10 },
    { duration: "2m", target: 25 },
    { duration: "1m", target: 0 },
  ],
  thresholds: {
    http_req_failed: ["rate<0.01"],
    http_req_duration: ["p(95)<1000"],
  },
};

export default function () {
  const response = http.get(baseUrl + targetPath, {
    headers: { Accept: "application/json" },
    tags: { endpoint: targetPath },
    timeout: "10s",
  });
  check(response, {
    "responds successfully": (result) => result.status === 200,
    "returns JSON": (result) => (result.headers["Content-Type"] || "").includes("application/json"),
  });
  sleep(1);
}
