import assert from "node:assert/strict";
import testCase from "node:test";
import { candidateMatchesJobGeography, mergeCandidatePreferences, parseCandidateGeographyPreferences } from "../lib/matching/candidate-geography";

testCase("candidate geographic preferences round-trip structured zones", () => {
  const saved = mergeCandidatePreferences(["Finance", "Management"], {
    destinations: ["Lille, France", "Bruxelles, Belgique"],
    workModes: ["HYBRID", "REMOTE"],
    mobility: ["INTERNATIONAL"],
    travel: true,
    radiusKm: 50,
    maxTravelMinutes: 45,
    relocation: "MAYBE",
  });
  assert.deepEqual(saved.filter((item) => !item.startsWith("__RP_GEO__:")), ["Finance", "Management"]);
  assert.deepEqual(parseCandidateGeographyPreferences(saved), {
    destinations: ["Lille, France", "Bruxelles, Belgique"],
    workModes: ["HYBRID", "REMOTE"],
    mobility: ["INTERNATIONAL"],
    travel: true,
    radiusKm: 50,
    maxTravelMinutes: 45,
    relocation: "MAYBE",
  });
});

testCase("geographic matching recognizes one of several declared destinations", () => {
  const preferences = parseCandidateGeographyPreferences([
    '__RP_GEO__:{"destinations":["Lille, France","Bruxelles, Belgique"],"workModes":["HYBRID"],"mobility":[],"travel":false}',
  ]);
  assert.equal(candidateMatchesJobGeography(preferences, "Bruxelles, Belgique"), true);
  assert.equal(candidateMatchesJobGeography(preferences, "Lyon, France"), false);
});

testCase("empty geographic preferences do not constrain matching", () => {
  assert.equal(candidateMatchesJobGeography(parseCandidateGeographyPreferences([]), "Lyon, France"), null);
});
