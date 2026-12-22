import { test } from "node:test";
import assert from "node:assert/strict";
import { classify } from "../scripts/lib/castnews-classify.mjs";

test("cast news headlines are sorted correctly", () => {
  const cases = [
    ["Jane Doe Will Play Elphaba in Wicked Beginning March 3", "joining"],
    ["John Smith Joins the Cast of Hamilton", "joining"],
    ["Jane Doe Plays Her Final Performance in Chicago", "leaving"],
    ["John Smith to Depart Hadestown in February", "leaving"],
    ["Understudies Go On for Both Leads at Saturday's Matinee", "understudy"],
    ["Standby Steps Into the Title Role Tonight", "understudy"],
    ["Wicked Joins the $1 Million Club", null],
    ["Broadway Grosses: Hamilton Tops the Week", null],
    ["Tickets on Sale Now for New Musical", null],
  ];
  for (const [headline, kind] of cases) assert.equal(classify(headline), kind, headline);
});
