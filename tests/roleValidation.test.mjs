import test from "node:test";
import assert from "node:assert/strict";
import { isStaffRole, STAFF_ROLES } from "../lib/userRoles.js";

test("isStaffRole correctly identifies staff roles", () => {
  assert.equal(isStaffRole("ADMIN"), true);
  assert.equal(isStaffRole("LIBRARIAN"), true);
  assert.equal(isStaffRole("USER"), false);
  assert.equal(isStaffRole(null), false);
  assert.equal(isStaffRole(undefined), false);
  assert.equal(isStaffRole("OTHER"), false);
});

test("STAFF_ROLES contains ADMIN and LIBRARIAN", () => {
  assert.deepEqual(STAFF_ROLES, ["ADMIN", "LIBRARIAN"]);
});

test("role validation allows ADMIN, LIBRARIAN, USER", () => {
  const validRoles = ["ADMIN", "LIBRARIAN", "USER"];
  const validateRole = (role) => Boolean(role && validRoles.includes(role));

  assert.equal(validateRole("ADMIN"), true);
  assert.equal(validateRole("LIBRARIAN"), true);
  assert.equal(validateRole("USER"), true);
  assert.equal(validateRole("SUPERADMIN"), false);
  assert.equal(validateRole(""), false);
  assert.equal(validateRole(null), false);
});
