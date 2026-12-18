import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { canOpenTeamPersonCard } from "../src/lib/team-ui";

describe("canOpenTeamPersonCard", () => {
  it("allows opening another teammate", () => {
    assert.equal(
      canOpenTeamPersonCard({
        personUserId: "staff-1",
        viewerUserId: "owner-1",
      }),
      true,
    );
  });

  it("allows opening self so owners can see hours worked", () => {
    assert.equal(
      canOpenTeamPersonCard({
        personUserId: "owner-1",
        viewerUserId: "owner-1",
      }),
      true,
    );
  });

  it("rejects empty ids", () => {
    assert.equal(
      canOpenTeamPersonCard({ personUserId: "", viewerUserId: "owner-1" }),
      false,
    );
    assert.equal(
      canOpenTeamPersonCard({ personUserId: "owner-1", viewerUserId: "  " }),
      false,
    );
  });
});
