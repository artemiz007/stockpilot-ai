import { describe, expect, it } from "vitest";
import { generateToken, hashPassword, passwordProblem, verifyPassword } from "@/lib/password";

describe("password hashing", () => {
  it("verifies the correct password", () => {
    const hash = hashPassword("CorrectHorse9");
    expect(hash.startsWith("scrypt:")).toBe(true);
    expect(verifyPassword("CorrectHorse9", hash)).toBe(true);
  });

  it("rejects a wrong password", () => {
    const hash = hashPassword("CorrectHorse9");
    expect(verifyPassword("correcthorse9", hash)).toBe(false);
    expect(verifyPassword("", hash)).toBe(false);
  });

  it("salts every hash", () => {
    expect(hashPassword("SamePass1")).not.toBe(hashPassword("SamePass1"));
  });

  it("rejects malformed hashes instead of throwing", () => {
    expect(verifyPassword("anything", "not-a-hash")).toBe(false);
    expect(verifyPassword("anything", "bcrypt:abc:def")).toBe(false);
  });

  it("enforces the password policy", () => {
    expect(passwordProblem("short1")).toMatch(/8 characters/);
    expect(passwordProblem("allletters")).toMatch(/number/);
    expect(passwordProblem("12345678")).toMatch(/letter/);
    expect(passwordProblem("GoodPass1")).toBeNull();
  });

  it("generates unique high-entropy tokens", () => {
    const a = generateToken(24);
    const b = generateToken(24);
    expect(a).not.toBe(b);
    expect(a).toHaveLength(48);
  });
});
