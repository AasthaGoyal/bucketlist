import { describe, expect, it } from "vitest";
import { cleanCode, friendlyAuthError, isEmail, passwordProblem, validateSignup, type SignupInput } from "@/lib/auth-validation";

const good: SignupInput = {
  name: "Aasha", email: "a@example.com", password: "travel123", confirm: "travel123",
  homeCountry: "New Zealand", currency: "NZD", acceptTerms: true,
};

describe("sign-up validation", () => {
  it("accepts a complete form", () => {
    expect(validateSignup(good)).toEqual({});
  });
  it("requires every detail", () => {
    const e = validateSignup({ ...good, name: " ", homeCountry: "", acceptTerms: false });
    expect(Object.keys(e).sort()).toEqual(["acceptTerms", "homeCountry", "name"]);
  });
  it("checks email, password strength and match", () => {
    expect(isEmail("nope")).toBe(false);
    expect(isEmail("you+test1@gmail.com")).toBe(true);
    expect(passwordProblem("short1")).toMatch(/8 characters/);
    expect(passwordProblem("onlyletters")).toMatch(/number/);
    expect(validateSignup({ ...good, confirm: "different1" }).confirm).toMatch(/match/);
  });
});

describe("codes and errors", () => {
  it("keeps digits only", () => {
    expect(cleanCode(" 12-34 56 ")).toBe("123456");
  });
  it("translates Supabase errors", () => {
    expect(friendlyAuthError("Invalid login credentials")).toBe("Wrong email or password.");
    expect(friendlyAuthError("Token has expired or is invalid")).toMatch(/didn.t work.*newest email/);
    expect(friendlyAuthError("OTP expired")).toMatch(/expired/);
    expect(friendlyAuthError("Email not confirmed")).toMatch(/new code/);
    expect(friendlyAuthError("email rate limit exceeded")).toMatch(/email limit/);
    expect(friendlyAuthError("For security purposes, you can only request this after 60 seconds.")).toMatch(/wait/);
  });
});
