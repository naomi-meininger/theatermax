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

test("interviews and show news get their own kinds", () => {
  const cases = [
    ["Galileo Delays Broadway Closing With 2-Week Extension, Free Educator Tickets", "show"],
    ["Galileo, Starring Raúl Esparza, Sets New Broadway Closing Date", "show"],
    ["Hadestown Extends Through 2028", "show"],
    ["Wicked Launches New Digital Lottery", "show"],
    ["Maybe Happy Ending Recoups Its Investment", "show"],
    ["Raúl Esparza on Why Galileo Brought Him Back to Broadway", "interview"],
    ["Joy Woods Talks Playing Virginia in Galileo", "interview"],
    ["Backstage With the Company of Hamilton", "interview"],
    ["Q&A: The Outsiders Star on Finding Ponyboy", "interview"],
    // Cast changes still win where they apply.
    ["Jane Doe Will Play Elphaba in Wicked Beginning March 3", "joining"],
    ["John Smith Plays His Final Performance in Chicago", "leaving"],
    // Grosses are still not news we show.
    ["Galileo Grosses Climb After Extension", null],
  ];
  for (const [headline, kind] of cases) assert.equal(classify(headline), kind, headline);
});
