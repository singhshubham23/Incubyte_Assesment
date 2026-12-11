import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { AuthPage } from "./AuthPage";

describe("AuthPage", () => {
  it("submits a new account with the selected registration mode", async () => {
    const user = userEvent.setup();
    const authenticate = vi.fn().mockResolvedValue(undefined);
    render(<AuthPage onAuthenticated={authenticate} />);

    await user.click(screen.getByRole("button", { name: /create an account/i }));
    await user.type(screen.getByLabelText(/your name/i), "Taylor");
    await user.type(screen.getByLabelText(/email address/i), "taylor@example.com");
    await user.type(screen.getByLabelText(/password/i), "A secure password 123!");
    await user.click(screen.getByRole("button", { name: /create account/i }));

    expect(authenticate).toHaveBeenCalledWith({
      mode: "register",
      name: "Taylor",
      email: "taylor@example.com",
      password: "A secure password 123!",
    });
  });

  it("shows API failures without losing the form", async () => {
    const user = userEvent.setup();
    const authenticate = vi.fn().mockRejectedValue(new Error("Invalid email or password."));
    render(<AuthPage onAuthenticated={authenticate} />);
    await user.type(screen.getByLabelText(/email address/i), "taylor@example.com");
    await user.type(screen.getByLabelText(/password/i), "wrong-password");
    fireEvent.click(screen.getByRole("button", { name: /sign in/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid email or password.");
    expect(screen.getByLabelText(/email address/i)).toHaveValue("taylor@example.com");
  });
});
